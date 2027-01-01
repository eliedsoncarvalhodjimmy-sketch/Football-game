// Liquidação antecipada de dívidas (Prompt 12, Bloco 4): total ou parcial (baixar a prestação ou encurtar o prazo),
// com a caixa do clube ou a carteira pessoal do Presidente (como empréstimo ao clube ou doação). Paga o capital em falta
// e poupa os juros futuros; o banco cobra uma penalização de 0–3 %. Nunca paga com saldo insuficiente.
import { LIQUIDACAO as L, CARTEIRA as KC, DEF_CREDOR } from '../config/dividas.ts';
import { amortizarContrato, totalAPagar, type ContratoDivida } from './dividas.ts';
import { doacaoMaxima, emprestarAoClube, doarAoClube } from './carteira.ts';
import type { Economia } from './motorEconomico.ts';

export type ModoLiquidacao = 'total' | 'prestacao' | 'prazo';
export type FonteLiquidacao = 'caixa' | 'emprestimo' | 'doacao';

export interface PedidoLiquidacao {
  contrato: string;
  /** Capital a liquidar (€); ignorado no modo "total". */
  valor: number;
  modo: ModoLiquidacao;
  fonte: FonteLiquidacao;
  /** Só com fonte "emprestimo": juro mensal e prazo do empréstimo do Presidente ao clube. */
  juro?: number;
  meses?: number;
}

export interface SimLiquidacao {
  contrato: string;
  capital: number;
  penalizacao: number;
  /** Capital + penalização: o que sai da fonte. */
  custo: number;
  /** Juros futuros que deixam de se pagar. */
  jurosPoupados: number;
  prestacaoAntes: number;
  prestacaoDepois: number;
  mesesAntes: number;
  mesesDepois: number;
  /** Saldo disponível na fonte escolhida e quanto falta (0 se chega). */
  disponivel: number;
  falta: number;
  /** Motivo para não poder liquidar ('' se pode). */
  erro: string;
}

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);

/** Penalização por liquidação antecipada: só o banco cobra, 0,5 % por ano de prazo que faltava, até 3 %. */
export function penalizacaoLiquidacao(k: ContratoDivida, capital: number): number {
  if (k.credor !== 'banco') return 0;
  return capital * Math.min(L.pen_banco_max, (L.pen_banco_ano * k.meses) / 12);
}

/** Saldo disponível numa fonte. */
export function disponivel(e: Economia, c: number, fonte: FonteLiquidacao): number {
  if (fonte === 'caixa') return Math.max(0, e.clubes.paraPagar(c));
  const w = e.carteira && e.carteira.clube === c ? e.carteira : null;
  if (!w) return 0;
  return fonte === 'doacao' ? Math.min(w.saldo, doacaoMaxima(e, c)) : w.saldo;
}

/** Simula uma liquidação (não mexe em nada). */
export function simularLiquidacao(e: Economia, c: number, p: PedidoLiquidacao): SimLiquidacao {
  const k = e.dividas.de(c).find((x) => x.id === p.contrato);
  const vazio = { contrato: p.contrato, capital: 0, penalizacao: 0, custo: 0, jurosPoupados: 0, prestacaoAntes: 0, prestacaoDepois: 0, mesesAntes: 0, mesesDepois: 0, disponivel: 0, falta: 0 };
  if (!k) return { ...vazio, erro: 'contrato inexistente' };
  const capital = p.modo === 'total' ? k.capital : Math.min(k.capital, Math.max(0, p.valor));
  const penalizacao = penalizacaoLiquidacao(k, capital);
  const custo = capital + penalizacao;
  const depois: ContratoDivida = { ...k, garantias: [...k.garantias] };
  amortizarContrato(depois, capital, p.modo === 'prazo' ? 'prazo' : 'prestacao');
  const jurosPoupados = Math.max(0, totalAPagar(k) - totalAPagar(depois) - capital);
  const disp = disponivel(e, c, p.fonte);
  const falta = Math.max(0, custo - disp);
  let erro = '';
  if (!(capital > 0)) erro = 'valor inválido';
  else if (p.fonte !== 'caixa' && !(e.carteira && e.carteira.clube === c)) erro = 'só o Presidente do clube pode usar a carteira pessoal';
  else if (p.fonte === 'doacao' && custo > doacaoMaxima(e, c) + 0.5) erro = `a doação passa o limite de injecções desta época (25% da receita): máximo ${M(doacaoMaxima(e, c))}`;
  else if (falta > 0.5) erro = `saldo insuficiente (${p.fonte === 'caixa' ? 'caixa do clube' : 'carteira pessoal'}): faltam ${M(falta)}`;
  else if (k.origem === 'carteira' && p.fonte !== 'caixa') erro = 'um empréstimo do Presidente liquida-se com a caixa do clube';
  else if (e.gestaoDividas.pendente(c, k.id)) erro = 'há uma renegociação em curso deste contrato';
  return { contrato: k.id, capital, penalizacao, custo, jurosPoupados, prestacaoAntes: k.prestacao, prestacaoDepois: depois.meses > 0 ? depois.prestacao : 0, mesesAntes: k.meses, mesesDepois: depois.meses, disponivel: disp, falta, erro };
}

/** Liquida (total ou parcial). Devolve '' ou o motivo da recusa (nada muda). */
export function liquidar(e: Economia, c: number, p: PedidoLiquidacao, dia: number, quem: 'utilizador' | 'director' | 'ia' = 'utilizador'): string {
  const sim = simularLiquidacao(e, c, p);
  if (sim.erro) return sim.erro;
  const s = e.clubes, k = e.dividas.de(c).find((x) => x.id === p.contrato)!;
  // A fonte paga o custo; com a carteira o dinheiro passa pelo clube (empréstimo ou doação) e vai direito ao credor.
  if (p.fonte === 'caixa') s.mover(c, -sim.capital, 'amortizacao', `liquidação antecipada — ${DEF_CREDOR[k.credor].nome}`);
  else if (p.fonte === 'emprestimo') {
    const r = emprestarAoClube(e, c, sim.custo, p.juro ?? 0, p.meses ?? KC.meses_omissao, dia, false);
    if (r) return r;
  } else {
    const r = doarAoClube(e, c, sim.custo, dia, false);
    if (r) return r;
  }
  if (p.fonte !== 'caixa') s.mover(c, sim.penalizacao, p.fonte === 'doacao' ? 'capital' : 'emprestimos', 'carteira do Presidente: penalização da liquidação'); // o dinheiro da carteira cobre a penalização lançada a seguir
  if (sim.penalizacao > 0) s.lancar(c, 'juros', sim.penalizacao);
  // Liquidar um empréstimo do Presidente devolve o capital à carteira.
  if (k.origem === 'carteira' && e.carteira?.clube === c) e.carteira.mover(dia, 'reembolso', sim.capital, 'liquidação do empréstimo ao clube');
  e.dividas.amortizar(s, c, k, sim.capital, p.modo === 'prazo' ? 'prazo' : 'prestacao');
  const nome = DEF_CREDOR[k.credor].nome;
  const como = p.modo === 'total' ? 'liquidação total' : p.modo === 'prazo' ? 'liquidação parcial (prazo mais curto)' : 'liquidação parcial (prestação mais baixa)';
  const fonte = { caixa: 'caixa do clube', emprestimo: 'empréstimo do Presidente', doacao: 'doação do Presidente' }[p.fonte];
  if (quem !== 'ia') e.eventos.push({ dia, clube: c, tipo: 'divida', texto: `${nome}: ${como} de ${M(sim.capital)} (${fonte}${sim.penalizacao ? `, penalização ${M(sim.penalizacao)}` : ''}); poupa ${M(sim.jurosPoupados)} de juros${quem === 'director' ? ' — Director Financeiro' : ''}`, valor: sim.capital });
  return '';
}

export interface ConselhoLiquidacao { compensa: boolean; texto: string; sim: SimLiquidacao; reservaDepois: number }

/**
 * Conselho do director sobre uma liquidação: compensa se poupar mais juros do que a penalização, se o juro for alto
 * (≥ 0,4 %/mês) e se a caixa ficar acima da reserva de 2 meses de despesa. Um director fraco (nível ≤ 5) esquece a reserva.
 */
export function aconselharLiquidacao(e: Economia, c: number, p: PedidoLiquidacao): ConselhoLiquidacao | null {
  const dir = e.gestaoDividas.director(c);
  const sim = simularLiquidacao(e, c, p);
  if (!dir) return null;
  const k = e.dividas.de(c).find((x) => x.id === p.contrato);
  if (!k) return { compensa: false, texto: 'contrato inexistente', sim, reservaDepois: 0 };
  const reserva = (L.reserva_meses * e.despesaAnual(c)) / 12;
  const caixaDepois = e.clubes.paraPagar(c) - (p.fonte === 'caixa' ? sim.custo : 0);
  const motivos: string[] = [];
  if (sim.jurosPoupados <= sim.penalizacao) motivos.push(`a penalização (${M(sim.penalizacao)}) come a poupança (${M(sim.jurosPoupados)})`);
  if (k.juro < L.juro_minimo) motivos.push(`o juro é baixo (${(100 * k.juro).toFixed(2).replace('.', ',')}%/mês): compensa mais guardar o dinheiro`);
  if (dir.nivel > 5 && p.fonte === 'caixa' && caixaDepois < reserva) motivos.push(`a caixa ficaria em ${M(caixaDepois)}, abaixo da reserva de ${M(reserva)}`);
  if (sim.erro) motivos.push(sim.erro);
  const compensa = !motivos.length;
  const texto = compensa
    ? `Compensa: pagas ${M(sim.custo)} e poupas ${M(sim.jurosPoupados)} de juros${sim.prestacaoDepois ? `; a prestação passa de ${M(sim.prestacaoAntes)} para ${M(sim.prestacaoDepois)} (${sim.mesesDepois} meses)` : ''}.`
    : `Não compensa: ${motivos.join('; ')}.`;
  return { compensa, texto, sim, reservaDepois: caixaDepois - reserva };
}

/**
 * Delegação: com folga e o mandato a permitir (liquidarMax > 0), o director liquida com a caixa do clube a dívida mais
 * cara que compense, sem descer abaixo da reserva, no máximo uma vez a cada 90 dias. Se só a carteira pessoal chegasse,
 * pede aprovação (nunca a usa sozinho).
 */
export function liquidarDelegado(e: Economia, c: number, dia: number): boolean {
  const g = e.gestaoDividas, m = g.mandato(c), s = e.clubes;
  if (!(m.liquidarMax > 0) || !g.director(c)) return false;
  if (dia - (g.ultimaLiquidacao.get(c) ?? -1e9) < L.delegado_intervalo) return false;
  const reserva = (L.reserva_meses * e.despesaAnual(c)) / 12;
  const livre = s.caixa[c] - reserva;
  const modo: ModoLiquidacao = m.objectivo === 'total' ? 'prazo' : 'prestacao';
  const cands = e.dividas.de(c).filter((k) => k.juro >= L.juro_minimo && k.origem !== 'carteira' && g.modoContrato(c, k.id) === 'delegar' && !g.pendente(c, k.id)).sort((a, b) => b.juro - a.juro);
  for (const k of cands) {
    const v = Math.min(m.liquidarMax, k.capital, livre / (1 + L.pen_banco_max));
    if (v >= L.delegado_minimo) {
      const p: PedidoLiquidacao = { contrato: k.id, valor: v, modo: v >= k.capital - 1 ? 'total' : modo, fonte: 'caixa' };
      const cons = aconselharLiquidacao(e, c, p);
      if (!cons?.compensa) continue;
      if (liquidar(e, c, p, dia, 'director')) continue;
      g.ultimaLiquidacao.set(c, dia);
      g.relatorio({ clube: c, dia, titulo: `Liquidação: ${DEF_CREDOR[k.credor].nome}`, texto: `Liquidei ${M(cons.sim.capital)} com a caixa do clube (mandato: até ${M(m.liquidarMax)}). ${cons.texto}`, custo: -cons.sim.jurosPoupados });
      return true;
    }
    // A caixa não chega: se a carteira do Presidente chegasse, pede aprovação (empréstimo ao clube, sem juro).
    const w = e.carteira && e.carteira.clube === c ? e.carteira : null;
    const vw = Math.min(m.liquidarMax, k.capital);
    if (w && vw >= L.delegado_minimo && w.saldo >= vw * (1 + L.pen_banco_max)) {
      const p: PedidoLiquidacao = { contrato: k.id, valor: vw, modo: vw >= k.capital - 1 ? 'total' : modo, fonte: 'emprestimo', juro: 0, meses: KC.meses_omissao };
      const cons = aconselharLiquidacao(e, c, p);
      if (!cons?.compensa) continue;
      if (g.pedirAprovacaoLiquidacao(c, p, `a caixa não chega; liquidar ${M(vw)} com um empréstimo teu ao clube (0%, ${KC.meses_omissao} meses)`, dia)) {
        g.ultimaLiquidacao.set(c, dia);
        g.relatorio({ clube: c, dia, titulo: `Pedido de aprovação: liquidar ${DEF_CREDOR[k.credor].nome}`, texto: `Compensava liquidar ${M(vw)} (${cons.texto}) mas a caixa não chega. Só uso a tua carteira com a tua aprovação.`, custo: 0 });
      }
      return false;
    }
  }
  return false;
}
