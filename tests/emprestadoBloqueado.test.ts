// Emprestados (19/12/2026, pedido do utilizador): ninguém faz ofertas por um jogador emprestado (nem o utilizador, que
// recebe o aviso «O jogador está emprestado», nem a IA); no fim do empréstimo volta ao clube dono; a ficha diz quem o emprestou.
import { expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { baseEmprestimo } from '../src/mercado/emprestados.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';

type Priv = { mover(j: number, de: number, para: number, dia: number): void; acabarEmprestimo(j: number, c: number, em: unknown, dia: number, limite: number): void };

it('emprestado: sem ofertas do utilizador nem da IA, ficha com o dono e regresso ao dono no fim', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  const w = a.w!, m = w.mercado!, st = w.jogadores!, dia = a.hoje;
  const L = w.ligaPorId('POR1').clubes.filter((c) => c !== a.clube), dono = L[0], para = L[8], outro = L[3];
  const j = m.plantel(dono).filter((x) => !m.contratos.emprestimo.has(x)).at(-1)!;
  // Negócio da IA já aberto antes do empréstimo: cai na ronda seguinte.
  const antes = m.abrir('transferencia', j, outro, dia, 1e6, 2e6, Rng.de(1, 'x'))!;
  expect(antes).not.toBeNull();
  (m as unknown as Priv).mover(j, dono, para, dia);
  const ate = dia + 30;
  st.fimContrato[j] = Math.max(st.fimContrato[j], dia + 800);
  m.contratos.clausula[j] = 5e6;
  m.contratos.emprestimo.set(j, { dono, ate, salarioReceptor: 1, opcao: 0, obrigacao: false, minutos: 0, base: baseEmprestimo(w, j), ovr0: st.ovrNat(j) });
  m.ronda(antes, Rng.de(1, 'y'));
  expect(antes.estado).toBe('falhou');
  // A IA não abre nada (compra, empréstimo, cláusula); o pré-contrato é com o jogador e continua possível.
  for (const t of ['transferencia', 'emprestimo', 'clausula'] as const) expect(m.abrir(t, j, outro, dia, 1e6, 2e6, Rng.de(2, t))).toBeNull();
  // O utilizador recebe o aviso, em todos os tipos de negócio.
  for (const negocio of ['transferencia', 'emprestimo', 'clausula'] as const)
    expect(() => a.comando({ tipo: 'negociar', jogador: st.ids[j], negocio })).toThrow(/O jogador está emprestado/);
  // Ficha: emprestado pelo dono.
  const v = vistaJogador(w, j, dia, a.clube);
  expect(v.emprestimo?.dono).toBe(w.clubes[dono].nome);
  expect(v.mercado?.emprestado).toBe(true);
  // Fim do empréstimo (sem cláusula): volta ao dono, sai do plantel de quem o recebeu.
  (m as unknown as Priv).acabarEmprestimo(j, para, m.contratos.emprestimo.get(j)!, ate, ate);
  expect(m.contratos.emprestimo.has(j)).toBe(false);
  expect(st.clube[j]).toBe(dono);
  expect(m.plantel(dono)).toContain(j);
  expect(m.plantel(para)).not.toContain(j);
  expect(vistaJogador(w, j, ate, a.clube).emprestimo).toBeUndefined();
  // Depois de voltar, já se pode negociar outra vez.
  expect(m.abrir('transferencia', j, L[4], ate, 1e6, 2e6, Rng.de(3, 'z'))).not.toBeNull();
}, 300000);
