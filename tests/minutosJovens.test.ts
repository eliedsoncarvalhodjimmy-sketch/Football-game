// Prompt 18, Bloco 2: tempo de jogo dos jogadores, sobretudo sub-21 (necessidade, expectativa, défice, empréstimos).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { pontuarProposta } from '../src/mercado/decisaoJogador.ts';
import { MINUTOS } from '../src/config/minutos.ts';

const GRANDE = 70;
const mesDe = (d: number) => new Date(d * 864e5).getUTCMonth(), diaDe = (d: number) => new Date(d * 864e5).getUTCDate();
type Seg = { j: number; c0: number; ovr0: number; pot: number; titular: boolean; min: number; meses: number; fora: number; ovr1: number };
let w: World;
const amostra: Seg[] = [];
const saidas: { minO: number; minD: number }[] = [];
let minutosDia8 = 0, regularesDia8 = 0;

beforeAll(async () => {
  w = await mundo();
  const sim = new Simulador(w), m = w.mercado!, st = w.jogadores!, mn = m.minutos;
  let seg = new Map<number, Seg>(), epocas = 0;
  const vistos = new Set<number>();
  while (epocas < 3) {
    const s0 = sim.segunda;
    sim.simularSemana();
    for (let d = s0; d < s0 + 7; d++) {
      if (mesDe(d) === 6 && diaDe(d) === 1) {
        seg = new Map();
        for (let c = 0; c < w.clubes.length; c++) {
          if (w.liga[c] < 0 || w.reputacao[c] < GRANDE) continue;
          const plano = m.planos.porClube.get(c);
          for (const j of m.plantel(c)) if (st.idade(j, d) <= 21 && st.pot[j] >= st.ovrNat(j) + 5 && !m.contratos.emprestimo.has(j))
            seg.set(j, { j, c0: c, ovr0: st.ovrNat(j), pot: st.pot[j], titular: !!plano?.lugar.get(j)?.titular, min: 0, meses: 0, fora: 0, ovr1: 0 });
        }
      }
      if (diaDe(d) === 2 && seg.size && [8, 9, 10, 11, 0, 1, 2, 3, 4].includes(mesDe(d))) for (const x of seg.values()) {
        x.min += mn.parteUltimo(x.j); x.meses++;
        if (m.contratos.emprestimo.has(x.j) || st.clube[x.j] !== x.c0) x.fora++;
      }
      // Bug corrigido: no dia 8 o mercado vê os minutos do mês inteiro (antes só via os da primeira semana).
      if (diaDe(d) === 9 && mesDe(d) === 10) for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && w.reputacao[c] >= GRANDE) {
        const pl = m.plantel(c).filter((j) => m.planos.porClube.get(c)?.lugar.get(j)?.titular);
        regularesDia8 += pl.length; minutosDia8 += pl.reduce((a, j) => a + mn.ultimo[j], 0);
      }
      if (mesDe(d) === 5 && diaDe(d) === 1 && seg.size) { for (const x of seg.values()) { x.ovr1 = st.ovrNat(x.j); amostra.push(x); } seg = new Map(); epocas++; }
    }
    for (const n of m.concluidos) {
      if (vistos.has(n.id) || n.estado !== 'concluido' || (n.tipo !== 'emprestimo' && n.tipo !== 'transferencia') || n.vendedor < 0) continue;
      vistos.add(n.id);
      if (w.reputacao[n.vendedor] >= GRANDE && st.idade(n.jogador, n.dia) <= 21) saidas.push({ minO: n.minOrigem ?? 0, minD: n.minDestino ?? 0 });
    }
  }
}, 1_800_000);

describe('tempo de jogo dos jovens (3 épocas)', () => {
  it('o mercado lê no dia 8 os minutos do mês fechado (titulares com mais de 200 min por mês em média)', () => {
    expect(regularesDia8).toBeGreaterThan(50);
    expect(minutosDia8 / regularesDia8).toBeGreaterThan(200);
  });

  it('necessidade de minutos: máxima nos sub-21, baixa nos veteranos', () => {
    const st = w.jogadores!, mn = w.mercado!.minutos, dia = w.mercado!['hoje'] as number;
    const por = (f: (i: number) => boolean) => { const a: number[] = []; for (let j = 0; j < st.n && a.length < 400; j++) if (st.clube[j] >= 0 && f(st.idade(j, dia))) a.push(mn.necessidade(j, dia)); return a.reduce((s, x) => s + x, 0) / a.length; };
    expect(por((i) => i <= 21)).toBeGreaterThan(0.75);
    expect(por((i) => i >= 33)).toBeLessThan(0.4);
  });

  it('sub-21 de potencial sem lugar nos grandes: 25% a 75% saem por época (empréstimo ou venda)', () => {
    const sem = amostra.filter((x) => !x.titular);
    expect(sem.length).toBeGreaterThan(50);
    const f = sem.filter((x) => x.fora > 0).length / sem.length;
    expect(f).toBeGreaterThanOrEqual(0.25);
    expect(f).toBeLessThanOrEqual(0.75);
  });

  it('a maioria vai para onde terá muitos minutos; ninguém sai para menos minutos', () => {
    expect(saidas.length).toBeGreaterThan(50);
    expect(saidas.filter((x) => x.minD >= 0.8).length / saidas.length).toBeGreaterThan(0.6);
    expect(saidas.filter((x) => x.minD < x.minO - 0.05).length / saidas.length).toBeLessThanOrEqual(0.02);
  });

  it('os jovens fora com minutos evoluem mais do que os que ficam sem jogar, sem passar o potencial', () => {
    const med = (a: Seg[]) => a.reduce((s, x) => s + x.ovr1 - x.ovr0, 0) / a.length;
    const com = amostra.filter((x) => x.fora > 0 && x.meses && x.min / x.meses >= 0.5), sem = amostra.filter((x) => !x.fora && x.meses && x.min / x.meses < 0.15);
    expect(com.length).toBeGreaterThan(10);
    expect(sem.length).toBeGreaterThan(10);
    expect(med(com)).toBeGreaterThan(med(sem));
    for (const x of amostra) expect(x.ovr1).toBeLessThanOrEqual(Math.max(x.pot, x.ovr0));
  });

  it('condição: um sub-21 recusa um destino sem minutos mesmo com o dobro do salário; aceita jogar a titular mais abaixo', () => {
    const st = w.jogadores!, m = w.mercado!, dia = m['hoje'] as number;
    const j = [...Array(st.n).keys()].find((x) => st.clube[x] >= 0 && st.idade(x, dia) <= 20 && m.minutos.necessidade(x, dia) >= MINUTOS.condicao_necessidade && m.minutos.expectativa[x] >= 0.3 && m.minutos.expectativa[x] <= 0.6 && !m.contratos.emprestimo.has(x))!;
    expect(j).toBeDefined();
    const outro = (st.clube[j] + 1) % w.clubes.length;
    const sem = pontuarProposta(w, m, j, { clube: outro, salario: st.salario[j] * 2, minutos: 0.1 }, dia);
    expect(sem.parcelas.condicao).toBeLessThan(0);
    expect(sem.total).toBeLessThan(0);
    const com = pontuarProposta(w, m, j, { clube: outro, salario: st.salario[j], minutos: 0.9, emprestimo: true }, dia);
    expect(com.parcelas.minutos).toBeGreaterThan(0);
    expect(com.parcelas.condicao).toBe(0);
  });
});
