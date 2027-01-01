// Prompt 37, secções 8 e 10: o mundo aguenta os custos novos durante 10 épocas, sem espiral de crises, e a semana continua rápida.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';

const mediana = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

describe('prompt 37: mundo', () => {
  it('determinístico por semente, também na caixa real', async () => {
    const corre = async () => { const w = await mundo(31), s = new Simulador(w), k = w.economia!.clubes; for (let i = 0; i < 8; i++) s.simularSemana(); return Array.from({ length: k.n }, (_, c) => [k.caixa[c], k.caixaReal(c)]).flat(); };
    expect(await corre()).toEqual(await corre());
  }, 120_000);

  it('10 épocas: salários, prejuízos e crises nas primeiras divisões; semana mundial abaixo de 2 s', async () => {
    const w = await mundo(2026), sim = new Simulador(w), e = w.economia!, s = e.clubes, crise: number[] = [], admin: number[] = [], tempos: number[] = [];
    const primeira = () => Array.from({ length: s.n }, (_, c) => c).filter((c) => w.liga[c] >= 0 && w.ligas[w.liga[c]].regras.nivel === 1);
    const grupos = [...sim.temporadas.keys()], fechadas = () => Math.min(...grupos.map((g) => sim.historico.filter((r) => r.grupo === g).length));
    for (let ep = 0; ep < 10; ep++) {
      while (fechadas() <= ep) { const t = performance.now(); sim.simularSemana(); tempos.push(performance.now() - t); }
      const l = primeira();
      crise.push(l.filter((c) => e.calcularSaude(c) >= 2).length / l.length); admin.push(l.filter((c) => s.administracaoAte[c] > 0).length);
      if (ep === 4) {
        // Um clube criado de novo ainda não tem balanço: fica de fora.
        const b = l.map((c) => s.balancos[c].at(-1)!).filter((x) => x?.receita > 0), corr = (x: (typeof b)[number]) => x.receita - (x.receitas.transferencias ?? 0) - (x.receitas.venda_futura ?? 0);
        const sal = mediana(b.map((x) => x.despesas.salarios / corr(x))), perda = b.filter((x) => x.resultado < 0).length / b.length;
        const custos = mediana(b.map((x) => (x.despesas.operacionais + x.despesas.manutencao + x.despesas.viagens) / corr(x)));
        console.log('[p37 5 épocas]', `salários ${(100 * sal).toFixed(1)}%`, `prejuízo ${(100 * perda).toFixed(0)}%`, `custos ${(100 * custos).toFixed(1)}%`);
        expect(sal).toBeGreaterThanOrEqual(0.45); expect(sal).toBeLessThanOrEqual(0.58);
      }
    }
    console.log('[p37 10 épocas] crise', crise.map((x) => (100 * x).toFixed(1)).join(' '), '| administrações', admin.join(' '), '| semana', mediana(tempos).toFixed(0), 'ms');
    const media = (a: number[]) => a.reduce((t, x) => t + x, 0) / a.length;
    expect(media(crise.slice(7))).toBeLessThan(media(crise.slice(3, 6)) + 0.05); expect(Math.max(...crise)).toBeLessThan(0.15);
    expect(mediana(tempos)).toBeLessThan(2000);
  }, 1_800_000);
});
