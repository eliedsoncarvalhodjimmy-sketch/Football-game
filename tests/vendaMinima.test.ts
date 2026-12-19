// Recém-contratado (19/12/2026, pedido do utilizador): só pode ser vendido depois de cumprir 6 meses de contrato
// (CONTRATO.venda_minima_dias), pela IA ou pelo utilizador; o empréstimo continua possível.
import { expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { CONTRATO } from '../src/config/contratosJogador.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';

it('recém-contratado: sem vendas antes de 6 meses, depois volta a poder ser vendido', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  const w = a.w!, m = w.mercado!, st = w.jogadores!, dia = a.hoje;
  const L = w.ligaPorId('POR1').clubes.filter((c) => c !== a.clube), de = L[0], para = L[8], outro = L[3];
  const j = m.plantel(de).filter((x) => !m.contratos.emprestimo.has(x)).at(-1)!;
  // Contratação concluída: o comprador da IA leva-o.
  const n = m.abrir('transferencia', j, para, dia, 1e6, 2e6, Rng.de(1, 'x'))!;
  n.salario = st.salario[j];
  m.concluir(n, Rng.de(1, 'c'));
  expect(st.clube[j]).toBe(para);
  expect(m.vendivelEm(j)).toBe(dia + CONTRATO.venda_minima_dias);
  // Antes dos 6 meses: a IA não abre compra nem cláusula; o utilizador recebe o aviso.
  m.contratos.clausula[j] = 5e6;
  for (const t of ['transferencia', 'clausula'] as const) expect(m.abrir(t, j, outro, dia + 30, 1e6, 2e6, Rng.de(2, t))).toBeNull();
  for (const negocio of ['transferencia', 'clausula'] as const)
    expect(() => a.comando({ tipo: 'negociar', jogador: st.ids[j], negocio })).toThrow(/contratado há menos de 6 meses/);
  expect(vistaJogador(w, j, dia + 30, a.clube).mercado?.vendivelEm).toBeTruthy();
  // Depois dos 6 meses: já se negoceia.
  expect(vistaJogador(w, j, dia + CONTRATO.venda_minima_dias, a.clube).mercado?.vendivelEm).toBeUndefined();
  expect(m.abrir('transferencia', j, outro, dia + CONTRATO.venda_minima_dias, 1e6, 2e6, Rng.de(3, 'z'))).not.toBeNull();
}, 300000);

it('recém-contratado do utilizador: não o pode pôr à venda antes de 6 meses', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  const w = a.w!, m = w.mercado!, st = w.jogadores!, dia = a.hoje;
  const de = w.ligaPorId('POR1').clubes.filter((c) => c !== a.clube)[0];
  const j = m.plantel(de).filter((x) => !m.contratos.emprestimo.has(x)).at(-1)!;
  const n = m.abrir('transferencia', j, a.clube, dia, 1e6, 2e6, Rng.de(1, 'x'))!;
  n.salario = st.salario[j];
  m.concluir(n, Rng.de(1, 'c'));
  expect(st.clube[j]).toBe(a.clube);
  expect(() => a.comando({ tipo: 'listar', jogador: st.ids[j], listado: true })).toThrow(/menos de 6 meses/);
  expect(m.contratos.listado[j]).toBe(0);
}, 300000);
