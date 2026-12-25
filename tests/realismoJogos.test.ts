// Realismo dos resultados (25/12/2026, aprovado pelo utilizador): substituições, goleadas, golos por liga e autoria no 2D.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Rng } from '../src/core/rng.ts';
import { planoSubstituicoes, prepararLados, xgJogo } from '../src/match/rapido.ts';
import { sortearGolos } from '../src/engine/match/quickSim.ts';
import { GOLOS_LIGA, SIMULACAO_ONZE } from '../src/config/simulacao.ts';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import type { Evento2D } from '../src/engine/match2d/tipos.ts';

describe('realismo dos jogos', () => {
  it('cerca de 4 substituições por equipa, algumas ao intervalo, nunca mais de 5 nem do que o banco', () => {
    const rng = new Rng(5), ps = Array.from({ length: 4000 }, () => planoSubstituicoes(rng, 9)), t = ps.flat();
    expect(t.length / ps.length).toBeGreaterThan(3.8); expect(t.length / ps.length).toBeLessThan(4.5);
    expect(Math.max(...ps.map((p) => p.length))).toBe(5); expect(Math.min(...t)).toBe(46);
    expect(t.filter((x) => x === 46).length / t.length).toBeGreaterThan(0.06);
    expect(planoSubstituicoes(rng, 2)).toHaveLength(2);
  });
  it('vitórias por 4 ou mais: menos, sem mudar quem ganha', () => {
    const S0 = { ...SIMULACAO_ONZE, margem_fator: 1 }, conta = (S: typeof S0) => {
      const rng = new Rng(7); let g4 = 0, casa = 0; const N = 40000;
      for (let k = 0; k < N; k++) { const [a, b] = sortearGolos(2.1, 0.9, rng, S.rho, S); if (Math.abs(a - b) >= 4) g4++; if (a > b) casa++; }
      return [g4 / N, casa / N];
    };
    const antes = conta(S0), agora = conta(SIMULACAO_ONZE);
    expect(agora[0]).toBeLessThan(antes[0] * 0.85); expect(Math.abs(agora[1] - antes[1])).toBeLessThan(0.03);
  });
  it('a liga alemã marca mais do que a espanhola (só entre clubes da mesma liga)', async () => {
    expect(GOLOS_LIGA.GER1).toBeGreaterThan(GOLOS_LIGA.ESP1);
    const w = await mundo(2026), dia = Math.floor(Date.UTC(2026, 8, 1) / 864e5), cs = w.ligaPorId('GER1').clubes, fora = w.ligaPorId('ESP1').clubes[0];
    const xg = (a: number, b: number) => { const [x, y] = prepararLados(w, a, b, dia, new Rng(3)); return xgJogo(w, x, y, true, new Rng(4)); };
    const com = xg(cs[2], cs[9]), g = GOLOS_LIGA.GER1; GOLOS_LIGA.GER1 = 1;
    const sem = xg(cs[2], cs[9]), inter = xg(cs[2], fora); GOLOS_LIGA.GER1 = g;
    expect(com[0] / sem[0]).toBeCloseTo(g, 6); expect(xg(cs[2], fora)[0]).toBeCloseTo(inter[0], 9);
  }, 60000);
  it('2D: remate desviado pelo guarda-redes é golo de quem rematou; autogolo só sem remate', () => {
    const autor = (Motor2D.prototype as unknown as { rematadorDesviado(m: number): string | undefined }).rematadorDesviado;
    const ev = (tick: number, tipo: string, equipa: 0 | 1, jogador: string) => ({ tick, tipo, equipa, jogador }) as unknown as Evento2D;
    const com = (registo: Evento2D[]) => autor.call({ registo, estado: { tick: 110 } } as never, 0);
    expect(com([ev(100, 'remate', 0, 'a9'), ev(105, 'defesa', 1, 'b1')])).toBe('a9');
    expect(com([ev(20, 'remate', 0, 'a9'), ev(105, 'defesa', 1, 'b1')])).toBeFalsy();
    expect(com([ev(100, 'remate', 0, 'a9'), ev(103, 'passe', 1, 'b1')])).toBeFalsy();
  });
});
