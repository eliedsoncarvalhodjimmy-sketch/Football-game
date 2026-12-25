// Física dos jogadores (DECISIONS 243): arrancada, salto, recepção orientada e preparação do remate.
import { describe, expect, it } from 'vitest';
import { moverJogador, limitesFisicos, acelEm } from '../src/engine/match2d/fisica.ts';
import { tempoChegada } from '../src/engine/match2d/bola.ts';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { AEREO } from '../src/config/match2d/fase3.ts';

const corredor = (ace: number): any => ({ id: `c${ace}`, p: { x: 0, y: 34 }, v: { x: 0, y: 0 }, corpo: 0, attrs: { vel: 10, ace, agi: 10, equ: 10 }, intencao: null, condicao: 1 });
const sprint = (j: any, m: number) => { let t = 0; while (j.p.x < m && t < 20) { moverJogador(j, { x: 200, y: 34 }, { x: 0, y: 0 }, 'sprint', [], { x: 200, y: 34 }, 0.1); t += 0.1; } return t; };

describe('física dos jogadores', () => {
  it('arrancada: explosiva parada, a aceleração desce com a velocidade; mais Aceleração chega antes aos 10 m', () => {
    const L = limitesFisicos(corredor(10));
    expect(acelEm(L, 0)).toBeGreaterThan(6);
    expect(acelEm(L, L.velMax * 0.8)).toBeLessThan(acelEm(L, 0) * 0.3);
    expect(sprint(corredor(18), 10)).toBeLessThan(sprint(corredor(4), 10));
  });

  it('a previsão de chegada (quem vai à bola) bate com a corrida simulada (±0,3 s a 30 m)', () => {
    const j = corredor(10), prev = tempoChegada(j, { x: 31, y: 34 }, false);
    expect(Math.abs(sprint(corredor(10), 30) - prev)).toBeLessThan(0.3);
  });

  it('salto: a cabeça chega mais alto com mais Impulsão (Impulsão 10: 2,5 m, como antes)', () => {
    expect(AEREO.cabeca_em_pe + AEREO.salto_base + AEREO.salto_imp * 10).toBeCloseTo(2.5, 6);
    expect(AEREO.salto_imp).toBeGreaterThan(0);
  });

  it('em jogo: saltos aos cabeceamentos, remates armados antes de partir', () => {
    let cab = 0, noAr = 0, alturaMax = 0;
    const registo: { tipo: string; tick: number; jogador?: string; outro?: string; subtipo?: string }[] = [];
    for (const sem of ['jf', 'jf2']) {
    const m = new Motor2D({ semente: sem, equipas: [{ nome: 'A', formacao: '4-3-3', estilo: 'neutro' as never, jogadores: gerarEquipa2D('a' + sem, 70, '4-3-3') }, { nome: 'B', formacao: '4-4-2', estilo: 'neutro' as never, jogadores: gerarEquipa2D('b' + sem, 70, '4-4-2') }] });
    while (m.estado.tick < 54000) {
      m.passo();
      for (const j of m.estado.jogadores) if (j.salto) alturaMax = Math.max(alturaMax, j.salto.h);
      for (const e of m.estado.eventos) if (e.tick === m.estado.tick && e.tipo === 'cabeceamento') { cab++; if (m.estado.jogadores.find((o) => o.id === e.jogador)?.salto) noAr++; }
    }
    // Os ticks de cada jogo ficam separados (o segundo jogo soma 10⁶).
    registo.push(...m.registo.map((e) => ({ tipo: e.tipo, tick: e.tick + (sem === 'jf' ? 0 : 1e6), jogador: e.jogador, outro: e.outro, subtipo: e.subtipo })));
    }
    expect(cab).toBeGreaterThan(10);
    expect(noAr / cab).toBeGreaterThan(0.6);
    expect(alturaMax).toBeLessThanOrEqual(AEREO.salto_base + AEREO.salto_imp * 20 + 1e-9);
    // Cada remate de pé em jogo corrido é armado: há uma preparação antes, do mesmo jogador, 0,1–0,8 s antes.
    const ev = registo;
    const prep = ev.filter((e) => e.tipo === 'preparacao' && (e.subtipo ?? '').startsWith('REMATAR'));
    expect(prep.length).toBeGreaterThanOrEqual(3);
    // Passes armados (DECISIONS 248): a bola parte (ou o armar acaba) no máximo 0,4 s depois. O armar também acaba numa
    // finta ou num novo armar (o portador muda de ideias: passe curto → cruzamento).
    const prepPasse = ev.filter((e) => e.tipo === 'preparacao' && !(e.subtipo ?? '').startsWith('REMATAR'));
    expect(prepPasse.length).toBeGreaterThan(200);
    for (const p of prepPasse.slice(0, 300)) {
      // O desarme pode chegar no próprio tick em que arma (como nos remates, em baixo).
      const r = ev.find((e) => (e.tick > p.tick || (e.tick === p.tick && e.tipo === 'desarme' && e.outro === p.jogador)) && (e.jogador === p.jogador || e.outro === p.jogador) && ['passe', 'cruzamento', 'alivio', 'desarme', 'falta', 'reposicao', 'intervalo', 'finta', 'preparacao'].includes(e.tipo));
      if (r && (r.tipo === 'passe' || r.tipo === 'cruzamento' || r.tipo === 'alivio')) expect((r.tick - p.tick) * 0.1).toBeLessThanOrEqual(0.41);
    }
    for (const p of prep) {
      // O primeiro desfecho: remate, ou o armar acabou (desarme, falta, bloqueio, amago de remate — DECISIONS 245).
      // O desarme regista o rematador em "outro" (o tackle pode chegar no próprio tick em que arma: Prompt 13, Bloco 3).
      const r = ev.find((e) => e.tick >= p.tick && e !== p && (e.jogador === p.jogador || (e.tipo === 'desarme' && e.outro === p.jogador)) && (e.tipo === 'remate' || e.tipo === 'desarme' || e.tipo === 'falta' || e.tipo === 'bloqueio' || e.tipo === 'finta'));
      if (r?.tipo === 'remate') expect((r.tick - p.tick) * 0.1).toBeLessThanOrEqual(0.85);
    }
  });
});
