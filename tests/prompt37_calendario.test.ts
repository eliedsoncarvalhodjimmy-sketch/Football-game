// Prompt 37: o calendário só muda as datas, e as gravações de antes.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { migrar37 } from '../src/economia/custos37.ts';
import { N37, P } from '../src/economia/p37.ts';
import { N_RUB, RECEITAS } from '../src/club/store.ts';
import type { World } from '../src/engine/world.ts';

const DIA = 864e5;

describe('prompt 37: calendário', () => {
  it('o calendário só muda as datas: caixa ajustada e totais por rubrica iguais aos do sistema semanal, também com transferências e troca de patrocinador', async () => {
    const A = await mundo(9), B = await mundo(9), sa = new Simulador(A), sb = new Simulador(B), ea = A.economia!, eb = B.economia!;
    eb.clubes.calendario = false; eb.calendarioDesde = Infinity;
    let pior = 0, difere = 0, menor = 0;
    for (let k = 0; k < 53; k++) {
      if (k === 20) for (const e of [ea, eb]) for (let c = 0; c < 40; c++) e.clubes.patrocinio[c] *= c % 2 ? 1.5 : 0.4;
      sa.simularSemana(); sb.simularSemana();
      for (let c = 0; c < ea.clubes.n; c++) { pior = Math.max(pior, Math.abs(ea.clubes.caixa[c] - eb.clubes.caixa[c])); if (Math.abs(ea.clubes.diferido(c)) > 1e4) difere++; if (A.liga[c] >= 0) menor = Math.max(menor, Math.abs(eb.clubes.diferido(c))); }
    }
    expect(pior).toBeLessThanOrEqual(1); expect(difere).toBeGreaterThan(1000); expect(menor).toBe(0);
    for (let c = 0; c < ea.clubes.n; c++) { const a = ea.clubes.balancos[c]?.at(-1), b = eb.clubes.balancos[c]?.at(-1); for (const q of ['receitas', 'despesas'] as const) for (const r in a?.[q]) expect(Math.abs(a![q][r] - b![q][r])).toBeLessThanOrEqual(1); }
    // Depois do acerto de 1 de Julho, o que entrou adiantado e o que falta pagar cabem numa fracção do ano.
    for (let c = 0; c < ea.clubes.n; c++) if (A.liga[c] >= 0) expect(Math.abs(ea.clubes.diferido(c))).toBeLessThan(0.75 * ea.clubes.receitaPrevista[c] + 1e6);
  }, 600000);
});

describe('prompt 37: gravações de antes', () => {
  /** Tira a um mundo tudo o que é do Prompt 37, como uma gravação da versão anterior. */
  const antigo = (w: World) => {
    const e = w.economia!, s = e.clubes, v = N_RUB - 1, b = new Float64Array(s.n * v);
    for (let c = 0; c < s.n; c++) for (let k = 0; k < v; k++) b[c * v + k] = s.contas[c * N_RUB + k];
    s.contas = b; Object.assign(s, { p37: undefined, calendario: undefined }); Object.assign(e, { fase37: undefined, calendarioDesde: undefined });
  };
  it('calendário a partir do dia 1 do mês seguinte, sem ninguém ganhar nem perder; custos novos em 60%, 80% e 100%', async () => {
    const w = await mundo(5), sim = new Simulador(w), e = w.economia!, s = e.clubes;
    for (let k = 0; k < 18; k++) sim.simularSemana();
    const h = e.hoje37; antigo(w); s.migrarRubricas();
    expect(s.contas.length).toBe(s.n * N_RUB); expect(migrar37(e, h)).toBe(true); expect(migrar37(e, h)).toBe(false);
    expect([e.fase37, s.calendario, new Date(e.calendarioDesde * DIA).getUTCDate()]).toEqual([0, false, 1]);
    while (!s.calendario) { const a = Array.from(s.p37.slice(0, 9)); sim.simularSemana(); if (!s.calendario) expect(a.every((x, i) => i === 6 || x === 0)).toBe(true); }
    const grupo = () => sim.historico.filter((r) => r.grupo === 'ago_mai').length, n0 = grupo();
    // Até ao fim da época: a TV por receber reparte-se pelas datas que restam, e no fim bate certo.
    let saldo = 0;
    while (new Date(e.hoje37 * DIA).getUTCMonth() !== 5 || new Date(e.hoje37 * DIA).getUTCDate() < 6) sim.simularSemana();
    for (let c = 0; c < s.n; c++) if (w.liga[c] >= 0) { const o = c * N37; expect(Math.abs(s.p37[o + P.TV_REC] - e.tvFixa[c])).toBeLessThan(1); saldo = Math.max(saldo, Math.abs(s.p37[o + P.TV_SALDO]) / Math.max(1, e.tvFixa[c])); }
    expect(saldo).toBeLessThan(0.08); // uma a três semanas de TV por ganhar
    expect(s.conta(0, 'encargos')).toBe(0);
    const fases: number[] = [];
    for (let k = 0; k < 3; k++) { while (grupo() === n0 + k) sim.simularSemana(); sim.simularSemana(); fases.push(e.fase37); }
    expect(fases).toEqual([0.6, 0.8, 1]);
    expect(RECEITAS.length + 15).toBe(N_RUB);
  }, 900000);
});
