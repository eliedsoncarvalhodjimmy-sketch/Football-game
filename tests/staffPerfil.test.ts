// Perfil de staff e treinadores de qualquer clube e propostas (21/12/2026); OVR e POT 1–100 (Prompt 30).
import { describe, expect, it, beforeAll } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ovrTreinador, potTreinador } from '../src/staff/ligacao.ts';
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

describe('treinadores: OVR e potencial 1–100', () => {
  it('todos com OVR e POT entre 1 e 100 e POT ≥ OVR; no staff do clube os valores são exactos', () => {
    for (const t of w.motor!.treinadores) {
      const o = ovrTreinador(w, t), p = potTreinador(w, t);
      expect(o).toBeGreaterThanOrEqual(1); expect(p).toBeLessThanOrEqual(100); expect(p).toBeGreaterThanOrEqual(o);
      for (const a of Object.values(t.atributos)) { expect(a).toBeGreaterThanOrEqual(1); expect(a).toBeLessThanOrEqual(20); }
    }
    const v = (a.vista({ ecra: 'staff' }) as { dados: VistaStaff }).dados, o = ovrTreinador(w, w.motor!.treinadores[c]);
    expect(v.treinador.val.ovr).toEqual([o, o]);
    expect(v.treinadoresLivres.every((x) => x.val.ovr[0] >= 1 && x.val.ovr[1] <= 100 && x.val.pot[1] >= x.val.ovr[0])).toBe(true);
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
    expect(v.ficha!.grupos.flatMap((g) => g.atributos)).toHaveLength(22);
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
    const o30 = ovrTreinador(w, t);
    expect(v.ficha!.ovr[0]).toBeLessThanOrEqual(o30); expect(v.ficha!.ovr[1]).toBeGreaterThanOrEqual(o30);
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
