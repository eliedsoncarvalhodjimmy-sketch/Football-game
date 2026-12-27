// Reputação de treinadores e seleccionadores (26/12/2026) e uma época de evolução do staff (Prompt 30).
import { expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { EVOLUCAO_PESSOAS as EV } from '../src/config/evolucaoPessoas.ts';
import { novaReputacao } from '../src/pessoas/evolucaoPessoas.ts';
import { comPrestigioSeleccao, reputacaoClubeReal } from '../src/coaches/ovr.ts';

it('reputação: perto do topo sobe devagar, desce por inteiro; o cargo de seleccionador dá prestígio', () => {
  expect(novaReputacao(50, 6)).toBe(56);
  expect(novaReputacao(90, 6)).toBeLessThan(93);
  expect(novaReputacao(90, -6)).toBe(84);
  expect(comPrestigioSeleccao(40, 80)).toBeGreaterThan(comPrestigioSeleccao(40, 60));
  expect(comPrestigioSeleccao(40, 60)).toBeGreaterThan(40);
  expect(comPrestigioSeleccao(95, 85)).toBeLessThanOrEqual(97);
  // Clube: o valor do treinador pesa tanto como o clube.
  expect(reputacaoClubeReal({ ca: 165 }, 75)).toBeGreaterThan(reputacaoClubeReal({ ca: 120 }, 90));
});

it('uma época: o OVR mexe pouco e nunca passa do potencial; os seleccionadores envelhecem e a reputação deles mexe', async () => {
  const w = await mundo(11), sim = new Simulador(w), F = w.fichas;
  const ids = [...F.todas()].map(([id, i]) => ({ id, o: F.ovr[i] }));
  const sel = [...((w.selecoes as unknown as { treinadores: Map<string, object> }).treinadores.values())] as unknown as { id: string; selecao?: string; idade?: number; reputacao?: number }[];
  const s0 = sel.map((t) => ({ t, i: t.idade!, r: t.reputacao! }));
  sim.simularEpocas(1);
  const d = ids.filter((x) => F.tem(x.id)).map((x) => F.ovrDe(x.id) - x.o), media = d.reduce((s, x) => s + x, 0) / d.length;
  console.log(`fichas ${ids.length} → ${F.pessoas}; variação média ${media.toFixed(2)}; sobem ${d.filter((x) => x > 0).length}, descem ${d.filter((x) => x < 0).length}, > 3: ${d.filter((x) => Math.abs(x) > 3).length}`);
  expect(Math.abs(media)).toBeLessThan(1);
  expect(Math.max(...d.map(Math.abs))).toBeLessThanOrEqual(5); // ±4 na época mais o arredondamento
  expect(d.filter((x) => Math.abs(x) > 3).length / d.length).toBeLessThan(0.02);
  for (const [, i] of F.todas()) expect(F.ovr[i]).toBeLessThanOrEqual(F.pot[i]);
  const ficou = s0.filter((x) => x.t.selecao);
  expect(ficou.every((x) => x.t.idade === x.i + 1)).toBe(true);
  expect(ficou.some((x) => x.t.reputacao !== x.r)).toBe(true);
  expect(EV.limite).toBe(8);
}, 400000);
