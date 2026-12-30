// Prompt 35, secção 2: público de todos os jogos de uma época (exacto, determinístico, dentro da lotação) e média por liga.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { F, N_F } from '../src/economia/adeptos22.ts';
import { LIGAS_ECONOMIA } from '../src/economia/ligasEconomia.ts';
import { PUBLICO as P } from '../src/config/bilhetesEpoca.ts';
import { publicoDe, publicoDoJogo, tipoDoJogo } from '../src/economia/publicoJogo.ts';
import { publicoClube, publicoVista } from '../src/jogo/vistaPublico.ts';
import { textoPrevisao, textoPublico } from '../src/ui/publico.ts';
import type { World } from '../src/engine/world.ts';
import type { JogoR } from '../src/engine/competitions/base.ts';
import type { Temporada } from '../src/engine/season/temporada.ts';

let w: World, t: Temporada, jogos: JogoR[] = [];
beforeAll(async () => {
  w = await mundo(2026);
  const sim = new Simulador(w);
  for (let k = 0; k < 47; k++) sim.simularSemana();
  t = [...sim.temporadas.values()][0];
  jogos = t.jogos.filter((j) => j.r);
}, 300000);

describe('prompt 35: público', () => {
  it('todos os jogos têm público, inteiro, nunca negativo nem acima da lotação', () => {
    expect(jogos.length).toBeGreaterThan(10000);
    for (const j of jogos) {
      const p = j.pub!;
      expect(p, `${j.comp} ${j.ronda}`).toBeTruthy();
      if (!Number.isInteger(p[0]) || !Number.isInteger(p[1]) || p[0] < 0 || p[0] > p[1]) throw new Error(`${j.comp} ${p}`);
    }
    // Números exactos: só se repetem quando o jogo esgota.
    const vistos = new Map<number, Set<number>>(); let iguais = 0, abertos = 0;
    for (const j of jogos) if (j.pub![0] < j.pub![1] && j.pub![1] > 20000 && !j.neutro) { const v = vistos.get(j.casa) ?? new Set(); if (v.has(j.pub![0])) iguais++; v.add(j.pub![0]); vistos.set(j.casa, v); abertos++; }
    expect(iguais / abertos).toBeLessThan(0.02);
  });

  it('média por liga dentro de ±10% das âncoras; os clubes grandes variam menos do que os pequenos', () => {
    const x = w.economia!.clubes.p22;
    for (const L of w.ligas) {
      const alvo = LIGAS_ECONOMIA[L.regras.id]?.economia_v22?.ocupacao_media_alvo;
      if (!alvo) continue;
      const v = L.clubes.filter((c) => x[c * N_F + F.PUB_N] > 0).map((c) => x[c * N_F + F.PUB_SOMA] / x[c * N_F + F.PUB_LOT]);
      expect(Math.abs(v.reduce((a, b) => a + b, 0) / v.length / alvo - 1), L.regras.id).toBeLessThanOrEqual(0.1);
    }
    const varia = (grande: boolean) => {
      const v: number[] = [];
      for (let c = 0; c < w.economia!.clubes.n; c++) {
        const o = c * N_F, cap = w.economia!.clubes.capacidade[c];
        if (x[o + F.PUB_N] > 10 && (grande ? cap > 40000 : cap < 8000)) v.push((x[o + F.PUB_MAX] - x[o + F.PUB_MIN]) / (x[o + F.PUB_SOMA] / x[o + F.PUB_N]));
      }
      return v.sort((a, b) => a - b)[Math.floor(v.length / 2)];
    };
    expect(varia(true)).toBeLessThan(varia(false));
  });

  it('o mesmo jogo dá sempre o mesmo número; titulares, avulsos e visitantes somam o total', () => {
    for (const j of jogos.slice(0, 400)) {
      const p = publicoDoJogo(w, t, j)!;
      expect(p.titulares + p.avulsos + p.visitantes).toBe(p.total);
      const q = { casa: j.casa, fora: j.fora, tipo: tipoDoJogo(t, j.comp), dia: j.diaAbs!, chave: 'x', neutro: j.neutro };
      expect(publicoDe(w, q)).toEqual(publicoDe(w, q));
    }
  });

  it('taça contra equipas pequenas 0,35–0,70 da média da liga; amigáveis 0,15–0,60; porta fechada = 0', () => {
    const e = w.economia!, c = [...w.ligas[0].clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0], cap = e.clubes.capacidade[c], base = Math.min(1, e.ocupacaoJogo(c, -1, 'liga')) * cap;
    const f = w.clubes.findIndex((_, k) => w.liga[k] >= 0 && w.clubes[k].pais === w.clubes[c].pais && w.reputacao[k] < w.reputacao[c] - P.taca.pequeno_rep - 5);
    for (let k = 0; k < 20; k++) {
      const p = publicoDe(w, { casa: c, fora: f, tipo: 'taca', dia: 20800, chave: `t${k}`, faltam: 6 }).total / base;
      expect(p).toBeGreaterThanOrEqual(0.349); expect(p).toBeLessThanOrEqual(0.701);
      const a = publicoDe(w, { casa: c, fora: f, tipo: 'amigavel', dia: 20800, chave: `a${k}` });
      expect(a.total / a.lotacao).toBeLessThanOrEqual(0.61); expect(a.total / cap).toBeGreaterThan(0.1);
    }
    e.portaFechada.set(c, 1);
    const p = publicoDe(w, { casa: c, fora: f, tipo: 'liga', dia: 20800, chave: 'pf' });
    e.portaFechada.delete(c);
    expect(p.total).toBe(0); expect(p.portaFechada).toBe(true); expect(textoPublico([0, cap])).toContain('porta fechada');
  });

  it('textos: público, esgotado, previsão num intervalo que contém o número e médias do clube', () => {
    expect(textoPublico([48317, 50095]).replace(/\u00a0/g, ' ')).toBe('Adeptos: 48 317 de 50 095 (96%)');
    expect(textoPublico([50095, 50095])).toContain('ESGOTADO');
    const j = jogos.find((q) => t.ligas.has(q.comp))!, { r, ...resto } = j, antes = { ...resto, r: null } as unknown as JogoR;
    void r;
    const v = publicoVista(w, t, antes, j.casa)!;
    expect(v.previsao![0]).toBeLessThanOrEqual(j.pub![0]); expect(v.previsao![1]).toBeGreaterThanOrEqual(j.pub![0]);
    expect(textoPrevisao(v)).toContain('Previsão');
    const k = publicoClube(w, j.casa)!;
    expect(k.pior!).toBeLessThanOrEqual(k.media!); expect(k.melhor!).toBeGreaterThanOrEqual(k.media!);
  });
});
