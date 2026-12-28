// 14/12/2026: o conhecimento dos jogadores da shortlist cresce 5–10% por dia, pela qualidade dos olheiros.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { IFM, N_FM } from '../src/config/staffOvr.ts';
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
      // Prompt 31 (27/12/2026): conta o "avaliar capacidade" da ficha do olheiro.
      const f = w.fichas!, K = IFM.avaliar_capacidade, L = ol.map((o) => f.linha(o.id)), antes = L.map((i) => f.a(i, 'avaliar_capacidade'));
      for (const i of L) f.atr[i * N_FM + K] = 20;
      expect(u.ganhoDiarioShortlist()).toBe(SHORTLIST.diario[1]);
      for (const i of L) f.atr[i * N_FM + K] = 1;
      expect(u.ganhoDiarioShortlist()).toBeLessThan(SHORTLIST.diario[0] + SHORTLIST.por_olheiro_extra * ol.length);
      L.forEach((i, k) => { f.atr[i * N_FM + K] = antes[k]; });
    }
    // Um desconhecido de outro país: em 7 dias ganha 7 × o ganho diário (± arredondamento).
    let j = -1;
    for (let k = 0; k < st.n && j < 0; k++) if (st.clube[k] >= 0 && st.clube[k] !== c && w.mercado!.scouting.nivel(c, k, dia) === 0) j = k;
    a.comando({ tipo: 'shortlist', jogador: st.ids[j], marcar: true });
    u.observarShortlist(dia, 7);
    const n = w.mercado!.scouting.nivel(c, j, dia + 6);
    expect(Math.abs(n - 7 * u.ganhoDiarioShortlist())).toBeLessThanOrEqual(1);
    // 15/12/2026: na simulação dia a dia o conhecimento sobe todos os dias (antes só subia no fecho da semana).
    let j2 = -1;
    for (let k = st.n - 1; k >= 0 && j2 < 0; k--) if (st.clube[k] >= 0 && st.clube[k] !== c && w.mercado!.scouting.nivel(c, k, a.hoje) === 0) j2 = k;
    a.comando({ tipo: 'shortlist', jogador: st.ids[j2], marcar: true });
    let ant = 0;
    for (let d = 0; d < 3; d++) {
      a.avancarDia();
      const agora = w.mercado!.scouting.nivel(c, j2, a.hoje);
      expect(agora).toBeGreaterThanOrEqual(ant + SHORTLIST.diario[0]);
      ant = agora;
    }
  }, 120_000);

  it('um jogador da shortlist que fica livre não estraga os conselhos do recrutamento (erro de 5 de Julho)', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, c = a.clube;
    let j = -1;
    for (let k = 0; k < st.n && j < 0; k++) if (st.clube[k] >= 0 && st.clube[k] !== c) j = k;
    a.comando({ tipo: 'shortlist', jogador: st.ids[j], marcar: true });
    st.clube[j] = -3; // ficou livre (contrato acabou)
    expect(() => w.mercado!.conselhos.candidatos(c, a.hoje, 20)).not.toThrow();
  }, 120_000);
});
