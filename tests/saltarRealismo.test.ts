// «Saltar para o fim» realista (19/12/2026, pedido do utilizador: um 14–0 ao saltar). Os golos do resto do jogo vêm do
// modelo rápido calibrado (com tecto), as substituições trocam mesmo de jogador e as estatísticas chegam ao fim.
import { expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { prepararLados } from '../src/match/rapido.ts';
import { configJogo2D, iniciarJogoCompleto, type PedacoFilme } from '../src/match/jogo2d.ts';
import { Rng } from '../src/core/rng.ts';
import { diaInicioMundo } from '../src/engine/world.ts';

it('saltar logo no início: resultados realistas, substituições válidas e estatísticas completas', async () => {
  const s = new Sessao(fontePacotes()); await s.novoMundo(2026);
  const w = s.w!, dia = diaInicioMundo() + 40, liga = w.ligaPorId('POR1');
  // O mais forte contra o mais fraco, nos dois sentidos, e um jogo equilibrado.
  const forca = (c: number) => w.reputacao[c];
  const ord = [...liga.clubes].sort((a, b) => forca(b) - forca(a));
  const pares: [number, number][] = [[ord[0], ord.at(-1)!], [ord.at(-1)!, ord[0]], [ord[4], ord[5]]];
  let golos = 0, jogos = 0, max = 0;
  for (const [c, f] of pares) for (let k = 0; k < 8; k++) {
    const [casa, fora] = prepararLados(w, c, f, dia, Rng.de(1, 'sr', c, k));
    const cfg = configJogo2D(w, casa, fora, false, dia, `sr|${c}|${k}`);
    expect(cfg.xgEsperado?.[0]).toBeGreaterThan(0);
    const ped: PedacoFilme[] = [];
    const jg = iniciarJogoCompleto(cfg, { cabecalho: () => {}, pedaco: (p) => ped.push(p) });
    jg.avancar(600);
    jg.terminarRapido();
    const r = jg.resumo();
    golos += r.golos[0] + r.golos[1]; jogos++; max = Math.max(max, r.golos[0], r.golos[1]);
    // Substituições: quem entra nunca é quem sai.
    for (const x of ped.flatMap((p) => p.eventos)) if (x[1] === 'substituicao') expect(x[3]).not.toBe(x[4]);
    // Estatísticas do jogo inteiro (não só do minuto jogado).
    const fim = ped.flatMap((p) => p.estat).at(-1)!.e;
    for (const e of [0, 1]) {
      expect(fim.passes[e]).toBeGreaterThan(150);
      expect(fim.certos[e]).toBeLessThanOrEqual(fim.passes[e]);
      expect(fim.faltas[e]).toBeGreaterThan(5);
    }
    expect(fim.posse[0] + fim.posse[1]).toBe(100);
  }
  // Média de golos de um campeonato (≈ 2,5–3,2) com folga para os desequilíbrios; nunca goleadas absurdas.
  expect(golos / jogos).toBeGreaterThan(1.5);
  expect(golos / jogos).toBeLessThan(4.5);
  expect(max).toBeLessThanOrEqual(8);
}, 600000);
