// 15/12/2026: promover o adjunto ou os treinadores do Sub-21/Sub-18 a treinador principal; Sub-21/Sub-18 a adjunto.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';

describe('Promoções na equipa técnica', () => {
  it('Sub-21 → adjunto troca de cargo; adjunto → principal substitui o treinador; a gravação reconstrói-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, c = a.clube, sm = w.economia!.staff;
    const s21 = sm.porClube[c].find((m) => m.cargo === 'treinador_sub21')!;
    const adj0 = sm.porClube[c].find((m) => m.cargo === 'treinador_assistente');
    const fis = sm.porClube[c].find((m) => m.cargo === 'fisioterapeuta')!;
    expect(() => a.comando({ tipo: 'promoverStaff', membro: fis.id, para: 'principal' })).toThrow();
    // Perfil do staff: cada membro abre, com painéis do cargo; o fisioterapeuta mostra condição e lesionados.
    for (const m of sm.porClube[c]) {
      const p = a.vista({ ecra: 'membroStaff', id: m.id });
      if (p.ecra !== 'membroStaff') throw new Error();
      expect(p.dados.m.nome).toBe(m.nome);
      expect(p.dados.ficha!.grupos.flatMap((g) => g.atributos)).toHaveLength(22);
    }
    const pf = a.vista({ ecra: 'membroStaff', id: fis.id });
    if (pf.ecra !== 'membroStaff') throw new Error();
    expect(pf.dados.paineis.map((x) => x.titulo).join(' ')).toMatch(/Lesionados.*Condição física/);
    expect(pf.dados.paineis.find((x) => x.titulo.startsWith('Condição'))!.linhas!.length).toBeGreaterThan(15);
    a.comando({ tipo: 'promoverStaff', membro: s21.id, para: 'assistente' });
    expect(s21.cargo).toBe('treinador_assistente');
    if (adj0) expect(adj0.cargo).toBe('treinador_sub21');
    expect(() => a.comando({ tipo: 'promoverStaff', membro: s21.id, para: 'assistente' })).toThrow();
    const linha = w.fichas.linha(s21.id), velho = w.motor!.treinadores[c], caixa0 = w.economia!.clubes.caixa[c];
    a.comando({ tipo: 'promoverStaff', membro: s21.id, para: 'principal' });
    const t = w.motor!.treinadores[c];
    expect(t.id).toBe(s21.id);
    expect(t.nome).toBe(s21.nome);
    expect(w.fichas.ovrDe(t.id)).toBeGreaterThan(0); // a mesma ficha, agora como treinador principal
    expect(w.fichas.linha(t.id)).toBe(linha);
    expect(velho.clube).toBe(-1);
    expect(sm.porClube[c].some((m) => m.id === s21.id)).toBe(false);
    expect(w.economia!.clubes.caixa[c]).toBeLessThanOrEqual(caixa0);
    const v = a.vista({ ecra: 'staff' });
    if (v.ecra !== 'staff') throw new Error();
    expect(v.dados.treinador.nome).toBe(s21.nome);
    a.avancar();
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.w!.motor!.treinadores[c].id).toBe(s21.id);
    expect(b.w!.economia!.clubes.caixa[c]).toBe(w.economia!.clubes.caixa[c]);
  }, 300_000);
});
