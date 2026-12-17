// Termos negociáveis dos empréstimos (17/12/2026): duração (6 meses a 2 anos), % do salário paga por quem recebe e
// cláusula de compra opcional ou obrigatória, nos pedidos do utilizador e nas contra-propostas a pedidos recebidos.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import type { Negocio } from '../src/mercado/mercado.ts';
import { NEG_EMPRESTIMO as NE } from '../src/config/negociacaoUtilizador.ts';
import { fimEmprestimo, emprestimoAMeio } from '../src/economia/contratos.ts';
import { valorMercado } from '../src/mercado/valor.ts';

const d = (a: number, m: number, dd: number) => Math.floor(Date.UTC(a, m - 1, dd) / 864e5);
let w: World, c: number, dia: number;

beforeAll(async () => {
  w = await mundo();
  c = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(c);
  dia = new Simulador(w).segunda;
  while (!w.mercado!.janelaAberta(c, dia)) dia++;
  w.mercado!.util = new MercadoUtilizador(w, w.mercado!, c);
}, 120000);

/** Jovens de outros clubes da liga que o dono empresta, com contrato para 2 anos de empréstimo. */
function jovens(n: number): number[] {
  const m = w.mercado!, st = w.jogadores!, u = m.util!, out: number[] = [];
  for (const o of w.ligaPorId('POR1').clubes) for (const j of m.plantel(o)) {
    if (o === c || out.length >= n || m.contratos.emprestimo.has(j) || u.recusaEmprestimo(j, dia) !== null || m.podeInscrever(j, c)) continue;
    st.fimContrato[j] = Math.max(st.fimContrato[j], d(2030, 6, 30));
    out.push(j);
  }
  return out;
}

describe('termos dos empréstimos', () => {
  it('a duração dá o fim certo: 1 e 2 anos no fim da época, 6 e 18 meses a meio (ou no fim, se calhar perto)', () => {
    expect(fimEmprestimo(w, c, d(2026, 8, 1), 12)).toBe(d(2027, 6, 30));
    expect(fimEmprestimo(w, c, d(2026, 8, 1), 24)).toBe(d(2028, 6, 30));
    const seis = fimEmprestimo(w, c, d(2026, 8, 1), 6);
    expect(seis).toBeGreaterThan(d(2027, 1, 20)); expect(seis).toBeLessThan(d(2027, 2, 10));
    expect(emprestimoAMeio(w, c, seis)).toBe(true);
    expect(fimEmprestimo(w, c, d(2027, 1, 15), 6)).toBe(d(2027, 6, 30));
    expect(emprestimoAMeio(w, c, d(2027, 6, 30))).toBe(false);
    // Sem duração (IA ↔ IA): como antes, até ao fim da época.
    expect(fimEmprestimo(w, c, d(2027, 1, 15))).toBe(d(2027, 6, 30));
  });

  it('pedido do utilizador: mais tempo custa mais salário; a obrigação de compra aceita-se mais barata do que a opção', () => {
    const m = w.mercado!, u = m.util!;
    const [a, b, e] = jovens(3);
    expect(e).toBeDefined();
    // 2 anos: o dono pede +10% do salário.
    const na = u.abrir(a, 'emprestimo', dia);
    expect(na.fase).toBe('clube');
    const base = Number(/(\d+)%/.exec(na.fala)![1]) / 100;
    u.propostaEmprestimo(na.id, { salario: base, opcao: 0, meses: 24, obrigacao: false }, dia);
    expect(na.fase).toBe('clube');
    expect(na.fala).toMatch(new RegExp(`${Math.round((base + NE.salario_por_ano_extra) * 100)}%`));
    u.propostaEmprestimo(na.id, { salario: Math.min(1, base + NE.salario_por_ano_extra), opcao: 0, meses: 24, obrigacao: false }, dia);
    expect(na.fase).toBe('registo');
    expect(m.negocios.find((x) => x.id === na.negocio)!.emprestimo).toMatchObject({ meses: 24, obrigacao: false });
    // Cláusula a 1,1 × o valor: obrigatória aceita-se, opcional não.
    const valor = valorMercado(w, b, dia, w.economia!.inflacao);
    const nb = u.abrir(b, 'emprestimo', dia);
    u.propostaEmprestimo(nb.id, { salario: 1, opcao: Math.round(1.1 * valor), meses: 6, obrigacao: false }, dia);
    expect(nb.fase).toBe('clube');
    u.propostaEmprestimo(nb.id, { salario: 1, opcao: Math.round(1.1 * valor), meses: 6, obrigacao: true }, dia);
    expect(nb.fase).toBe('registo');
    expect(m.negocios.find((x) => x.id === nb.negocio)!.emprestimo).toMatchObject({ meses: 6, obrigacao: true });
  });

  it('contra-proposta a um pedido recebido: o clube que pede aceita dentro das margens', () => {
    const u = w.mercado!.util!, st = w.jogadores!;
    const j = w.mercado!.plantel(c)[0], outro = w.ligaPorId('POR1').clubes[1];
    const valor = valorMercado(w, j, dia, w.economia!.inflacao);
    const n = { id: 1, tipo: 'emprestimo', jogador: j, vendedor: c, comprador: outro, dia, emprestimo: { salario: 0.5, opcao: 0, obrigacao: false } } as unknown as Negocio;
    expect(u.recusaContraEmprestimo(n, { salario: 0.5 + NE.contra_salario_margem, opcao: 0, meses: 18 })).toBeNull();
    expect(u.recusaContraEmprestimo(n, { salario: 0.9, opcao: 0, meses: 12 })).toMatch(/75%/);
    expect(u.recusaContraEmprestimo(n, { salario: 0.5, opcao: Math.round(1.6 * valor), meses: 12 })).toMatch(/opção/);
    w.economia!.clubes.caixa[outro] = 10 * valor;
    expect(u.recusaContraEmprestimo(n, { salario: 0.5, opcao: Math.round(1.1 * valor), obrigacao: true, meses: 12 })).toBeNull();
    expect(u.recusaContraEmprestimo(n, { salario: 0.5, opcao: Math.round(1.3 * valor), obrigacao: true, meses: 12 })).toMatch(/obrigação/);
    void st;
  });

  it('um empréstimo que acaba a meio da época volta ao dono nessa semana', () => {
    const m = w.mercado!, st = w.jogadores!;
    const [dono, rec] = w.ligaPorId('POR1').clubes.slice(2, 4);
    const j = m.plantel(dono).find((x) => !m.contratos.emprestimo.has(x))!;
    const ate = d(2027, 1, 31);
    (m as unknown as { mover(j: number, de: number, para: number, dia: number): void }).mover(j, dono, rec, dia);
    m.contratos.emprestimo.set(j, { dono, ate, salarioReceptor: 1, opcao: 0, obrigacao: false, minutos: 0 });
    expect(st.clube[j]).toBe(rec);
    (m as unknown as { emprestimosAMeio(s: number): void }).emprestimosAMeio(ate - 7);
    expect(st.clube[j]).toBe(rec);
    (m as unknown as { emprestimosAMeio(s: number): void }).emprestimosAMeio(ate + 1);
    expect(st.clube[j]).toBe(dono);
    expect(m.contratos.emprestimo.has(j)).toBe(false);
  });
});
