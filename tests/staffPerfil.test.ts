// Perfil de staff e treinadores de qualquer clube, propostas, OVR 1–20 dos treinadores e nível dos treinadores reais (21/12/2026).
import { describe, expect, it, beforeAll } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ovrTreinador, aplicarNivelReal } from '../src/coaches/ovr.ts';
import type { VistaMembroStaff, VistaStaff } from '../src/jogo/vistasA4.ts';
import type { World } from '../src/engine/world.ts';

let a: Sessao, w: World, c: number;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  a.avancar();
  w = a.w!;
  c = w.motor!.clubeUtilizador;
}, 120000);

const vista = (id: string) => (a.vista({ ecra: 'membroStaff', id }) as { dados: VistaMembroStaff }).dados;

describe('treinadores: OVR 1–20 e nível dos reais', () => {
  it('OVR entre 1 e 20 em todos os treinadores; aparece no staff', () => {
    for (const t of w.motor!.treinadores) { const o = ovrTreinador(t); expect(o).toBeGreaterThanOrEqual(1); expect(o).toBeLessThanOrEqual(20); }
    const v = (a.vista({ ecra: 'staff' }) as { dados: VistaStaff }).dados;
    expect(v.treinador.ovr).toBe(ovrTreinador(w.motor!.treinadores[c]));
    expect(v.treinadoresLivres.every((x) => x.ovr >= 1 && x.ovr <= 20)).toBe(true);
  });

  it('um treinador real de topo (CA 190) fica com atributos de elite; o nível segue a escala dos treinadores de clube', () => {
    const t = structuredClone(w.motor!.treinadores[c]);
    for (const k of Object.keys(t.atributos) as (keyof typeof t.atributos)[]) t.atributos[k] = 9;
    t.reputacao = 60;
    aplicarNivelReal(t, 190, true, w.semente);
    expect(ovrTreinador(t)).toBeGreaterThanOrEqual(17);
    expect(t.reputacao).toBeGreaterThanOrEqual(90);
    // 26/12/2026 (pedido do utilizador): um seleccionador mediano fica com nível mediano, também se antes estava inflacionado.
    const mediano = structuredClone(t);
    aplicarNivelReal(mediano, 120, true, w.semente);
    expect(ovrTreinador(mediano)).toBeGreaterThanOrEqual(11);
    expect(ovrTreinador(mediano)).toBeLessThanOrEqual(13);
    expect(mediano.reputacao).toBeLessThanOrEqual(40);
    const bom = structuredClone(t);
    aplicarNivelReal(bom, 150, true, w.semente);
    expect(ovrTreinador(bom)).toBeGreaterThan(ovrTreinador(mediano));
    expect(ovrTreinador(bom)).toBeLessThanOrEqual(15);
    // Gravação antiga: a reputação que já desceu na carreira não volta a subir.
    bom.reputacao = 30;
    aplicarNivelReal(bom, 150, true, w.semente, true);
    expect(bom.reputacao).toBe(30);
  });
});

describe('perfil de staff e treinadores de fora', () => {
  it('staff de outro clube: perfil com nacionalidade, clube e proposta; contratar paga a compensação e o clube repõe o cargo', () => {
    const sm = w.economia!.staff;
    // Um membro de um clube mais pequeno, num cargo em que o utilizador tem vaga (despede-se o do cargo).
    const pequenos = w.clubes.map((_, k) => k).filter((k) => k !== c && w.liga[k] >= 0 && w.reputacao[k] < w.reputacao[c] - 10);
    let alvo: { o: number; id: string; cargo: string } | null = null;
    for (const o of pequenos) {
      const m = (sm.porClube[o] ?? []).find((x) => x.cargo === 'fisioterapeuta');
      if (m) { alvo = { o, id: m.id, cargo: m.cargo }; break; }
    }
    expect(alvo).not.toBeNull();
    const v = vista(alvo!.id);
    expect(v.dono?.nome).toBe(w.clubes[alvo!.o].nome);
    expect(v.pais).toBeTruthy();
    expect(v.proposta?.tipo).toBe('staff');
    expect(v.atributos.length).toBeGreaterThan(0);
    for (const m of (sm.porClube[c] ?? []).filter((x) => x.cargo === alvo!.cargo)) a.comando({ tipo: 'despedirStaff', membro: m.id });
    const antes = (sm.porClube[alvo!.o] ?? []).length;
    const p = vista(alvo!.id).proposta!;
    expect(p.impedimento).toBeNull();
    a.comando({ tipo: 'contratarStaffFora', membro: alvo!.id });
    expect(sm.porClube[c].some((x) => x.id === alvo!.id)).toBe(true);
    expect(sm.porClube[alvo!.o].some((x) => x.id === alvo!.id)).toBe(false);
    expect(sm.porClube[alvo!.o].length).toBe(antes);
    // Agora é do clube: perfil normal (sem proposta).
    expect(vista(alvo!.id).proposta).toBeUndefined();
  });

  it('treinador de outro clube: perfil (OVR, carreira, proposta) e contratação pela cláusula; o clube de origem fica com outro', () => {
    const ts = w.motor!.treinadores, mt = w.economia!.mercadoT;
    const o = w.clubes.map((_, k) => k).filter((k) => k !== c && w.liga[k] >= 0 && mt.probAceitar(ts[k], c) >= 0.5 && (ts[k].clausula ?? 0) < w.economia!.clubes.caixa[c])
      .sort((x, y) => w.reputacao[y] - w.reputacao[x])[0];
    expect(o).toBeDefined();
    const t = ts[o];
    const v = vista(`tr:${t.id}`);
    expect(v.treinador!.ovr).toBe(ovrTreinador(t));
    expect(v.dono?.nome).toBe(w.clubes[o].nome);
    expect(v.proposta?.tipo).toBe('treinador');
    expect(v.proposta!.impedimento).toBeNull();
    a.comando({ tipo: 'despedirTreinador', motivo: 'mutuo_acordo', novo: t.id });
    expect(ts[c].id).toBe(t.id);
    expect(ts[o].id).not.toBe(t.id);
    expect(ts[o].clube).toBe(o);
    // Seleccionador: também tem perfil.
    const sel = [...(w.selecoes?.treinadores.values() ?? [])][0];
    if (sel) expect(vista(`tr:${sel.id}`).dono?.selecao).toBe(true);
  });
});
