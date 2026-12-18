// Carteira pessoal do Presidente (Prompt 12, Bloco 4): a conta do utilizador, separada da caixa do clube. Começa com a
// fortuna do perfil de partida (ou a do dono do clube, se o perfil não a tiver) e recebe um salário configurável, pago
// pelo clube. Pode emprestar ao clube (o Presidente passa a credor "Dono", a 0–0,3 %/mês) ou doar (conta como injecção
// de capital, dentro do limite de 25 % da receita por época).
import { CARTEIRA as K } from '../config/dividas.ts';
import { INJECCAO_MAXIMA } from '../config/divida.ts';
import { novoContrato, prestacao } from './dividas.ts';
import type { Economia } from './motorEconomico.ts';

export interface MovimentoCarteira { dia: number; tipo: 'abertura' | 'salario' | 'emprestimo' | 'doacao' | 'reembolso'; valor: number; texto: string }

export class Carteira {
  movimentos: MovimentoCarteira[] = [];
  constructor(public clube: number, public saldo: number, public salarioAnual: number) {}

  mover(dia: number, tipo: MovimentoCarteira['tipo'], valor: number, texto: string) {
    this.saldo += valor;
    this.movimentos.push({ dia, tipo, valor, texto });
    if (this.movimentos.length > 400) this.movimentos.splice(0, this.movimentos.length - 400);
  }
}

/** Dívida ao Presidente (18/12/2026): conta no balanço das dívidas, mas não na insolvência nem no tamanho da dívida. */
export function dividaPresidente(e: Economia, c: number): number {
  return e.carteira && e.carteira.clube === c ? e.dividas.soma(c, (k) => k.credor === 'dono' && k.origem === 'carteira') : 0;
}

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);

/** Abre a carteira do Presidente no clube do utilizador. As prestações dos empréstimos dele passam a entrar nela. */
export function abrirCarteira(e: Economia, c: number, fortuna: number, dia: number): Carteira {
  const w = new Carteira(c, 0, Math.round(K.salario_omissao * Math.max(0, e.clubes.receitaPrevista[c])));
  w.mover(dia, 'abertura', Math.max(0, fortuna), 'património inicial');
  e.carteira = w;
  ligarCarteira(e);
  return w;
}

/** As prestações dos empréstimos do Presidente entram na carteira (também ao restaurar um estado gravado). */
export function ligarCarteira(e: Economia) {
  e.dividas.aoPagarCarteira = (cc, v) => { if (e.carteira && cc === e.carteira.clube) e.carteira.mover(e.diaActual, 'reembolso', v, 'prestação do empréstimo ao clube'); };
}

function carteiraDe(e: Economia, c: number): Carteira | string {
  return e.carteira && e.carteira.clube === c ? e.carteira : 'só o Presidente do clube tem carteira pessoal';
}

/** Salário anual do Presidente (pago pelo clube): entre 0 e o máximo da receita prevista. */
export function definirSalario(e: Economia, c: number, anual: number): string {
  const w = carteiraDe(e, c);
  if (typeof w === 'string') return w;
  const max = K.salario_max * Math.max(0, e.clubes.receitaPrevista[c]);
  if (!(anual >= 0) || anual > max + 1) return `o salário tem de estar entre 0 e ${M(max)} por ano`;
  w.salarioAnual = Math.round(anual);
  return '';
}

/** Quanto o Presidente ainda pode doar nesta época (limite das injecções: 25 % da receita). */
export function doacaoMaxima(e: Economia, c: number): number {
  return Math.max(0, INJECCAO_MAXIMA * Math.max(1, e.clubes.receitaPrevista[c]) - e.clubes.injeccoes[c]);
}

/** Prazo (meses) que dá a prestação mensal pedida pelo Presidente (18/12/2026), ao juro dado; null se não chegar a pagar o juro. */
export function mesesPorPrestacao(valor: number, juro: number, mensal: number): number | null {
  if (!(mensal > 0) || !(valor > 0)) return null;
  if (juro <= 0) return Math.max(1, Math.ceil(valor / mensal - 1e-9));
  const x = 1 - (juro * valor) / mensal;
  return x <= 0 ? null : Math.max(1, Math.ceil(-Math.log(x) / Math.log(1 + juro) - 1e-9));
}

/** O Presidente muda o prazo de um empréstimo seu ao clube (18/12/2026): a prestação recalcula-se para o que falta. */
export function alterarPrazoPresidente(e: Economia, c: number, id: string, meses: number): string {
  if (!(e.carteira && e.carteira.clube === c)) return 'só o Presidente do clube tem carteira pessoal';
  const k = e.dividas.de(c).find((x) => x.id === id);
  if (!k || k.credor !== 'dono' || k.origem !== 'carteira') return 'esse empréstimo não é do Presidente';
  if (!(meses >= 1) || meses > K.meses_max) return `o prazo tem de estar entre 1 e ${K.meses_max} meses`;
  k.meses = Math.round(meses); k.carencia = 0; k.final = 0;
  k.prestacao = Math.max(0, prestacao(k.capital, k.juro, k.meses));
  return '';
}

/** Empréstimo do Presidente ao clube: sai da carteira, entra na caixa, cria um contrato do credor "Dono". Com
 *  `orcamento`, o valor soma-se também ao orçamento de transferências (18/12/2026). */
export function emprestarAoClube(e: Economia, c: number, valor: number, juro: number, meses: number, dia: number, paraCaixa = true, orcamento = false): string {
  const w = carteiraDe(e, c);
  if (typeof w === 'string') return w;
  if (!(valor > 0)) return 'valor inválido';
  if (!(juro >= 0) || juro > K.juro_max + 1e-12) return `o juro tem de estar entre 0 e ${(100 * K.juro_max).toFixed(1).replace('.', ',')}% ao mês`;
  if (!(meses >= 1) || meses > K.meses_max) return `o prazo tem de estar entre 1 e ${K.meses_max} meses`;
  if (valor > w.saldo + 0.5) return `saldo insuficiente na carteira: faltam ${M(valor - w.saldo)}`;
  w.mover(dia, 'emprestimo', -valor, `empréstimo ao clube (${(100 * juro).toFixed(2).replace('.', ',')}%/mês, ${meses} meses)`);
  if (paraCaixa) e.clubes.mover(c, valor, 'emprestimos', 'empréstimo do Presidente');
  if (orcamento) e.clubes.orcTransferencias[c] += valor;
  e.dividas.de(c).push(novoContrato(e.dividas.novoId(c), 'dono', valor, juro, Math.round(meses), dia, 'carteira'));
  e.dividas.sincronizar(e.clubes, c);
  e.eventos.push({ dia, clube: c, tipo: 'emprestimo_dono', texto: `o Presidente empresta ${M(valor)} ao clube`, valor });
  return '';
}

/** Doação do Presidente ao clube: sai da carteira, entra na caixa, conta como injecção de capital (limite de 25 %). */
export function doarAoClube(e: Economia, c: number, valor: number, dia: number, paraCaixa = true, orcamento = false): string {
  const w = carteiraDe(e, c);
  if (typeof w === 'string') return w;
  if (!(valor > 0)) return 'valor inválido';
  if (valor > w.saldo + 0.5) return `saldo insuficiente na carteira: faltam ${M(valor - w.saldo)}`;
  const max = doacaoMaxima(e, c);
  if (valor > max + 0.5) return `a doação passa o limite de injecções desta época (25% da receita): máximo ${M(max)}`;
  w.mover(dia, 'doacao', -valor, 'doação ao clube');
  if (paraCaixa) e.clubes.mover(c, valor, 'capital', 'doação do Presidente');
  e.clubes.injeccoes[c] += valor;
  if (orcamento) e.clubes.orcTransferencias[c] += valor;
  e.eventos.push({ dia, clube: c, tipo: 'capital_dono', texto: `o Presidente doa ${M(valor)} ao clube`, valor });
  return '';
}

/** Mês: o clube paga o salário do Presidente (rubrica staff) e a carteira recebe-o. */
export function carteiraMes(e: Economia, dia: number) {
  const w = e.carteira;
  if (!w || w.salarioAnual <= 0) return;
  const v = w.salarioAnual / 12;
  e.clubes.lancar(w.clube, 'staff', v);
  w.mover(dia, 'salario', v, 'salário de Presidente');
}
