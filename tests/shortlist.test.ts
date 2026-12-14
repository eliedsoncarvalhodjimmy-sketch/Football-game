// 14/12/2026: o conhecimento dos jogadores da shortlist cresce 5–10% por dia, pela qualidade dos olheiros.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { SHORTLIST } from '../src/config/negociacaoUtilizador.ts';

describe('Shortlist', () => {
  it('ganho diário entre 5 e 10 pontos, maior com melhores olheiros; uma semana soma 7 dias', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, u = w.mercado!.util!, st = w.jogadores!, c = a.clube, dia = a.sim!.segunda;
    const g = u.ganhoDiarioShortlist();
    expect(g).toBeGreaterThanOrEqual(SHORTLIST.diario[0]);
    expect(g).toBeLessThanOrEqual(SHORTLIST.diario[1]);
    const ol = w.economia!.staff.porClube[c].filter((m) => m.cargo === 'olheiro');
    if (ol.length) {
      const antes = ol.map((o) => o.atributos.avaliacao);
      for (const o of ol) o.atributos.avaliacao = 20;
      expect(u.ganhoDiarioShortlist()).toBe(SHORTLIST.diario[1]);
      for (const o of ol) o.atributos.avaliacao = 1;
      expect(u.ganhoDiarioShortlist()).toBeLessThan(SHORTLIST.diario[0] + SHORTLIST.por_olheiro_extra * ol.length);
      ol.forEach((o, i) => { o.atributos.avaliacao = antes[i]; });
    }
    // Um desconhecido de outro país: em 7 dias ganha 7 × o ganho diário (± arredondamento).
    let j = -1;
    for (let k = 0; k < st.n && j < 0; k++) if (st.clube[k] >= 0 && st.clube[k] !== c && w.mercado!.scouting.nivel(c, k, dia) === 0) j = k;
    a.comando({ tipo: 'shortlist', jogador: st.ids[j], marcar: true });
    u.observarShortlist(dia, 7);
    const n = w.mercado!.scouting.nivel(c, j, dia + 6);
    expect(Math.abs(n - 7 * u.ganhoDiarioShortlist())).toBeLessThanOrEqual(1);
  }, 120_000);
});
