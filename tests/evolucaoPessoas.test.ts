// Evolução rara de treinadores, seleccionadores e staff pelos resultados, e reputação (26/12/2026).
import { expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { Rng } from '../src/core/rng.ts';
import { EVOLUCAO_PESSOAS as EV } from '../src/config/evolucaoPessoas.ts';
import { evoluirAtributos, novaReputacao, probabilidades } from '../src/pessoas/evolucaoPessoas.ts';
import { comPrestigioSeleccao, ovrTreinador, reputacaoClubeReal } from '../src/coaches/ovr.ts';

it('os atributos mudam raramente e no sentido dos resultados', () => {
  const conta = (s: number, idade: number) => {
    let sobe = 0, desce = 0;
    for (let i = 0; i < 4000; i++) {
      const ev = evoluirAtributos({ a: 12, b: 12, c: 12, d: 12, e: 12, f: 12, g: 12 }, s, idade, Rng.de(1, 'x', s, idade, i));
      if (ev.length) { if (ev[0][1] > 0) sobe++; else desce++; expect(ev.every((x) => x[1] === ev[0][1])).toBe(true); }
    }
    return [sobe / 4000, desce / 4000];
  };
  const [s0, d0] = conta(0, 55), [s8, d8] = conta(8, 55), [sm, dm] = conta(-8, 55);
  expect(s0 + d0).toBeLessThan(0.04); // época normal: quase nunca
  expect(s8).toBeGreaterThan(5 * d8); expect(s8).toBeLessThan(0.15);
  expect(dm).toBeGreaterThan(5 * sm); expect(dm).toBeLessThan(0.15);
  expect(probabilidades(8, 40).sobe).toBeGreaterThan(probabilidades(8, 55).sobe);
  expect(probabilidades(0, 70).desce).toBeGreaterThan(probabilidades(0, 55).desce);
  // Determinístico; limites 1–20.
  const f = () => { const a = { a: 20, b: 20 }; for (let i = 0; i < 300; i++) evoluirAtributos(a, 8, 40, Rng.de(2, i)); return a; };
  expect(f()).toEqual(f()); expect(Math.max(...Object.values(f()))).toBeLessThanOrEqual(20);
});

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

it('uma época: poucos treinadores e staff mudam, os seleccionadores envelhecem e a reputação deles mexe', async () => {
  const w = await mundo(11), sim = new Simulador(w), e = w.economia!;
  const ts = w.motor!.treinadores.map((t) => ({ t, a: { ...t.atributos }, o: ovrTreinador(t) }));
  const ms = e.staff.porClube.flat().filter(Boolean).map((m) => ({ m, a: JSON.stringify(m.atributos), n: m.nivel }));
  const sel = [...((w.selecoes as unknown as { treinadores: Map<string, (typeof ts)[0]['t']> }).treinadores.values())].map((t) => ({ t, i: t.idade!, r: t.reputacao! }));
  sim.simularEpocas(1);
  const mt = ts.filter((x) => JSON.stringify(x.t.atributos) !== JSON.stringify(x.a)), mo = ts.filter((x) => ovrTreinador(x.t) !== x.o);
  const mm = ms.filter((x) => JSON.stringify(x.m.atributos) !== x.a), mn = ms.filter((x) => x.m.nivel !== x.n);
  console.log(`treinadores ${ts.length}: atributos ${mt.length}, OVR ${mo.length} | staff ${ms.length}: atributos ${mm.length}, nível ${mn.length} | seleccionadores com reputação diferente ${sel.filter((x) => x.t.reputacao !== x.r).length}/${sel.length}`);
  expect(mt.length).toBeGreaterThan(0); expect(mt.length / ts.length).toBeLessThan(0.12);
  expect(mo.length / ts.length).toBeLessThan(0.04);
  expect(mm.length).toBeGreaterThan(0); expect(mm.length / ms.length).toBeLessThan(0.12);
  expect(mn.length / ms.length).toBeLessThan(0.04);
  const ficou = sel.filter((x) => x.t.selecao);
  expect(ficou.every((x) => x.t.idade === x.i + 1)).toBe(true);
  expect(ficou.some((x) => x.t.reputacao !== x.r)).toBe(true);
  expect(EV.limite).toBe(8);
}, 400000);
