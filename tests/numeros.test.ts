// Números das camisolas (17/12/2026): únicos por clube, clássicos por posição, mudança pelo utilizador (quem o tinha
// perde moral), estrela que chega pede o número (IA: fica com ele; utilizador: fica o pedido) e o filme 2D usa-os.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { numerosDoClube, fixarNumeros, mudarNumero, numeroDe } from '../src/players/numeros.ts';
import { vistaJogador, vistaPlantel } from '../src/jogo/vistas.ts';
import { POSICOES } from '../src/config/papeis.ts';

let w: World, c: number, dia: number;
type Priv = { mover(j: number, de: number, para: number, dia: number): void };

beforeAll(async () => {
  w = await mundo();
  c = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(c);
  dia = new Simulador(w).segunda;
  w.mercado!.util = new MercadoUtilizador(w, w.mercado!, c);
  const t0 = performance.now();
  for (let k = 0; k < w.clubes.length; k++) fixarNumeros(w, k, dia);
  console.log(`fixarNumeros em ${w.clubes.length} clubes: ${(performance.now() - t0).toFixed(0)} ms`);
}, 120000);

describe('números das camisolas', () => {
  it('únicos em cada clube, 1–99, e o melhor GR tem o 1', () => {
    for (const k of [c, w.ligaPorId('ENG1').clubes[3], w.ligaPorId('AFR1').clubes[2]]) {
      const ns = [...numerosDoClube(w, k).values()];
      expect(new Set(ns).size).toBe(ns.length);
      expect(ns.every((n) => n >= 1 && n <= 99)).toBe(true);
      const st = w.jogadores!;
      const gr = w.plantel[k].filter((j) => st.clube[j] === k && POSICOES[st.posNat[j]] === 'GR').sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
      expect(numeroDe(w, gr)).toBe(1);
    }
    expect(vistaPlantel(w, c, dia).principal.every((p) => (p.numero ?? 0) > 0)).toBe(true);
  });

  it('o utilizador muda o número: troca com quem o tinha, que perde moral', () => {
    const st = w.jogadores!, nums = numerosDoClube(w, c);
    const [a, b] = [...nums.keys()].slice(0, 2);
    const na = nums.get(a)!, nb = nums.get(b)!, moralB = st.moral[b];
    st.moral[b] = Math.max(moralB, 10);
    const m0 = st.moral[b];
    w.mercado!.util!.mudarNumero(a, nb, dia);
    expect(numeroDe(w, a)).toBe(nb);
    expect(numeroDe(w, b)).toBe(na);
    expect(st.moral[b]).toBeLessThan(m0);
    const v = vistaJogador(w, a, dia, c);
    expect(v.numero).toBe(nb);
    expect(v.numeros!.ocupados.some((o) => o.n === na)).toBe(true);
  });

  it('estrela que chega pede o número que usava: a IA dá-lho; no clube do utilizador fica o pedido', () => {
    const st = w.jogadores!, m = w.mercado!;
    const ia = w.ligaPorId('POR1').clubes[3], origem = w.ligaPorId('ENG1').clubes[0];
    const estrela = w.plantel[origem].filter((j) => st.clube[j] === origem).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[0];
    // IA: o número que a estrela usava está ocupado no clube novo.
    const nIa = numerosDoClube(w, ia);
    const [alvoN, dono] = [...nIa].map(([j, n]) => [n, j] as const).find(([n]) => n !== st.numero[estrela])!;
    st.numero[estrela] = alvoN;
    (m as unknown as Priv).mover(estrela, origem, ia, dia);
    const moralDono = st.moral[dono];
    fixarNumeros(w, ia, dia);
    expect(numeroDe(w, estrela)).toBe(alvoN);
    expect(numeroDe(w, dono)).not.toBe(alvoN);
    expect(st.moral[dono]).toBeLessThanOrEqual(moralDono);
    // Utilizador: fica o pedido e um aviso; o número não muda sozinho.
    const nU = numerosDoClube(w, c);
    const [pedN, donoU] = [...nU].map(([j, n]) => [n, j] as const)[0];
    st.numero[estrela] = pedN;
    (m as unknown as Priv).mover(estrela, ia, c, dia);
    fixarNumeros(w, c, dia, (j, n, d) => m.util!.pedidoNumero(j, n, d, dia));
    expect(m.util!.pedidosNumero.get(estrela)).toBe(pedN);
    expect(numeroDe(w, donoU)).toBe(pedN);
    expect(vistaJogador(w, estrela, dia, c).numeros!.pedido).toBe(pedN);
  });
});
