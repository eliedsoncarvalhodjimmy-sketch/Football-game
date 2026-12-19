// Obrigação de compra (19/12/2026, pedido do utilizador): o valor fica fixado na negociação do empréstimo e a compra
// faz-se quando abre a janela de transferências seguinte ao fim do empréstimo; até lá o jogador fica no clube que o recebeu.
import { expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { baseEmprestimo } from '../src/mercado/emprestados.ts';

type Priv = { mover(j: number, de: number, para: number, dia: number): void; acabarEmprestimo(j: number, c: number, em: unknown, dia: number, limite: number): void };

it('obrigação de compra: espera pela janela seguinte e cumpre-se pelo valor acordado, sem olhar ao caixa', async () => {
  const w = await mundo();
  const m = w.mercado!, st = w.jogadores!, e = w.economia!;
  const L = w.ligaPorId('POR1').clubes, dono = L[1], para = L[9];
  const segunda = new Simulador(w).segunda;
  // Um dia de Março (janela fechada em Portugal) e o dia em que a janela seguinte abre.
  let fim = segunda;
  while (new Date(fim * 864e5).getUTCMonth() !== 2) fim++;
  expect(m.janelaAberta(para, fim)).toBe(false);
  const abre = m.proximaAbertura(para, fim);
  expect(abre).toBeGreaterThan(fim);
  expect(m.janelaAberta(para, abre)).toBe(true);
  const j = m.plantel(dono).filter((x) => !m.contratos.emprestimo.has(x)).at(-1)!;
  (m as unknown as Priv).mover(j, dono, para, segunda);
  const valor = 3_250_000;
  m.contratos.emprestimo.set(j, { dono, ate: fim, salarioReceptor: 1, opcao: valor, obrigacao: true, minutos: 0, base: baseEmprestimo(w, j), ovr0: st.ovrNat(j) });
  st.fimContrato[j] = fim - 10; // o contrato com o dono acabaria antes da compra
  e.clubes.caixa[para] = 0; // sem dinheiro: a obrigação cumpre-se na mesma
  const caixaDono = e.clubes.caixa[dono];
  (m as unknown as Priv).acabarEmprestimo(j, para, m.contratos.emprestimo.get(j)!, fim, fim);
  // Fica no clube que o recebeu, à espera da janela, com o contrato a cobrir até lá.
  expect(st.clube[j]).toBe(para);
  expect(m.contratos.emprestimo.get(j)?.aguardaObrigacao).toBe(true);
  expect(st.fimContrato[j]).toBeGreaterThanOrEqual(abre);
  expect(() => m.devolverEmprestado(j, fim)).toThrow(/obrigação/);
  // Dias de janela fechada: nada muda. No dia em que abre: compra pelo valor acordado.
  const seg = (d: number) => d - ((new Date(d * 864e5).getUTCDay() + 6) % 7);
  m.dia(seg(abre - 1), abre - 1);
  expect(m.contratos.emprestimo.has(j)).toBe(true);
  m.dia(seg(abre), abre);
  expect(m.contratos.emprestimo.has(j)).toBe(false);
  expect(st.clube[j]).toBe(para);
  expect(m.plantel(para)).toContain(j);
  expect(m.plantel(dono)).not.toContain(j);
  const r = m.registo.filter((x) => x.jogador === j).at(-1)!;
  expect(r).toMatchObject({ tipo: 'transferencia', de: dono, para, fee: valor });
  expect(st.fimContrato[j]).toBeGreaterThan(abre + 300);
  expect(e.clubes.caixa[dono]).toBeGreaterThan(caixaDono);
}, 300000);
