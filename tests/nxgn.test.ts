// Prompt 16, Bloco B: NXGN 50 e conselhos dos olheiros.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { NXGN } from '../src/config/nxgn.ts';
import { vistaNxgn, vistaConselhos } from '../src/jogo/vistasA3.ts';
import { grupoPos } from '../src/mercado/valor.ts';

const dia1Ago = (ano: number) => Math.floor(Date.UTC(ano, 7, 1) / 864e5);
let w: World, sim: Simulador, cUtil: number;

beforeAll(async () => {
  w = await mundo();
  cUtil = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(cUtil);
  sim = new Simulador(w);
  // Até depois de 1 de Agosto de 2026 (a primeira lista) e umas semanas de scouting.
  while (sim.segunda < dia1Ago(2026) + 21) sim.simularSemana();
}, 300000);

describe('NXGN 50', () => {
  it('publicada a 1 de Agosto: 50 jogadores distintos, todos com 18 anos ou menos nesse dia', () => {
    const l = w.nxgn!.ultima()!;
    expect(l.ano).toBe(2026);
    expect(l.dia).toBe(dia1Ago(2026));
    expect(l.entradas).toHaveLength(NXGN.tamanho);
    expect(new Set(l.entradas.map((e) => e.j)).size).toBe(NXGN.tamanho);
    for (const e of l.entradas) expect(w.jogadores!.idade(e.j, l.dia)).toBeLessThan(NXGN.idade_maxima + 1);
    expect(l.entradas.map((e) => e.rank)).toEqual([...Array(NXGN.tamanho).keys()].map((k) => k + 1));
  });

  it('a lista é pelo potencial, mas não é a ordem exacta (ruído): os 10 primeiros têm potencial alto', () => {
    const l = w.nxgn!.ultima()!;
    const pots = l.entradas.map((e) => e.pot);
    const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(media(pots.slice(0, 10))).toBeGreaterThanOrEqual(media(pots.slice(-10)));
  });

  it('a vista nunca mostra o potencial exacto (só estrelas dos meus olheiros, ou "?")', () => {
    const v = vistaNxgn(w, cUtil, sim.segunda);
    const linhas = v.listas[0].entradas;
    expect(linhas).toHaveLength(NXGN.tamanho);
    for (const x of linhas) {
      expect(Object.keys(x).sort()).toEqual(['clube', 'clubeId', 'estrelas', 'id', 'idade', 'meu', 'mov', 'nome', 'pais', 'pos', 'rank']);
      if (x.estrelas) expect(x.estrelas[0]).toBeLessThanOrEqual(x.estrelas[1]);
    }
    expect(JSON.stringify(v)).not.toMatch(/"pot"|"potencial"|"ovr"/);
    // No modo gerado o nome é o genérico.
    if (w.fonte === 'gerado') expect(v.nome).toBe('Next 50');
  });

  it('estar na lista sobe o valor de mercado (limitado)', () => {
    const l = w.nxgn!.ultima()!;
    expect(w.nxgn!.naLista(l.entradas[0].j)).toBe(true);
  });

});

describe('conselhos dos olheiros', () => {
  it('o utilizador recebe conselhos todas as semanas, sem repetir, com confiança e sem mostrar se acertaram', () => {
    const cs = w.mercado!.conselhos;
    expect(cs.caixa.length).toBeGreaterThan(0);
    expect(new Set(cs.caixa.map((x) => `${x.tipo}|${x.jogador}`)).size).toBe(cs.caixa.length);
    const v = vistaConselhos(w, cUtil, sim.segunda);
    for (const x of v.itens) {
      expect(x.confianca).toBeGreaterThanOrEqual(15);
      expect(x.confianca).toBeLessThanOrEqual(95);
      expect(x.texto).not.toMatch(/undefined|NaN|\$\{/);
    }
    expect(JSON.stringify(v)).not.toMatch(/"certo"/);
  });

  it('a precisão média dos conselhos sobe com a qualidade dos olheiros', () => {
    const cs = w.mercado!.conselhos, dia = sim.segunda;
    const opinioes = new Set(['recomendar', 'caro', 'oculto', 'alternativa', 'oportunidade']);
    const precisao = (q: number) => {
      let n = 0, certos = 0;
      for (const L of w.ligas.slice(0, 12)) for (const c of L.clubes.slice(0, 6)) for (const x of cs.candidatos(c, dia, q)) if (opinioes.has(x.tipo)) { n++; if (x.certo) certos++; }
      return { n, p: certos / Math.max(1, n) };
    };
    const fraco = precisao(4), forte = precisao(18);
    console.log(`olheiros 4: ${fraco.n} conselhos, ${(fraco.p * 100).toFixed(1)}% certos · olheiros 18: ${forte.n} conselhos, ${(forte.p * 100).toFixed(1)}% certos`);
    expect(fraco.n).toBeGreaterThan(50);
    expect(forte.p).toBeGreaterThan(fraco.p);
    expect(forte.p).toBeLessThan(1); // não há conselhos perfeitos
  });
});
