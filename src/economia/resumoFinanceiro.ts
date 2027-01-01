// Resumo do exercício (01/01/2027): lê o balanço final guardado a 10 de Junho (e o do ano antes) e diz o que correu bem e mal, as receitas
// extraordinárias, os impostos e o saldo. Puro: os números são os do balanço do Escritório, nunca outros.
import { RESUMO_FIN as R } from '../config/resumoFinanceiro.ts';
import { DIA_DE_JOGO } from '../club/store.ts';
import type { BalancoAnual } from './balanco.ts';

type Chave = 'resultado' | 'vendas' | 'caixa' | 'salarios' | 'receita' | 'divida' | 'mercado' | 'premios' | 'juros' | 'despesa' | 'tv' | 'multas';
export interface ResumoFinanceiro {
  epoca: string; fortes: string[]; fracos: string[];
  /** Receitas que não se repetem todos os anos e a soma; `fora` = dinheiro que não conta para o resultado (capital dos accionistas). */
  extra: { nome: string; valor: number }[]; extraTotal: number; fora: number;
  antesImpostos: number; impostos: number; resultado: number; caixa: number | null; divida: number | null;
  conselho: string;
}

const CONSELHO: Record<Chave, string> = {
  resultado: 'Na próxima época temos de gastar menos do que recebemos: convém rever salários e compras antes de o mercado abrir.',
  vendas: 'As vendas não se repetem todos os anos: o ideal é que os salários e os custos fixos caibam na receita corrente.',
  caixa: 'Aconselho a guardar o que entrar até termos pelo menos três meses de despesas em caixa.',
  salarios: 'Antes de renovar ou contratar, convém baixar a folha salarial.',
  receita: 'Temos de recuperar receita: bilhética, patrocínios e melhor campanha desportiva.',
  divida: 'Aconselho a amortizar ou renegociar a dívida mais cara.',
  mercado: 'No próximo mercado convém vender antes de comprar.',
  premios: '', tv: 'Depender tanto da televisão é um risco: convém fazer crescer a parte comercial e o dia de jogo.',
  juros: 'Vale a pena renegociar os juros ou liquidar já os contratos mais caros.',
  despesa: 'Os custos estão a crescer mais depressa do que a receita: temos de os travar.',
  multas: 'Multas e indemnizações são dinheiro deitado fora: atenção às rescisões e às regras.',
};

const M = (v: number) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? `${s}${(a / 1e6).toFixed(1).replace('.', ',')} M€` : `${s}${Math.round(a / 1e3).toLocaleString('pt-PT')} mil €`; };
const pct = (x: number) => `${Math.round(100 * Math.abs(x))}%`;

/** Valores de um balanço por rubrica, com a receita e a despesa correntes. */
function contas(b: BalancoAnual) {
  const v = (id: string) => b.linhas.find((x) => x.id === id && !x.sub)?.valor ?? 0;
  const jogadores = v('transferencias') + v('venda_futura');
  return { v, jogadores, corrente: b.receitas - jogadores, despesa: b.despesas - v('aquisicoes') - v('agentes') - v('obras'), jogo: DIA_DE_JOGO.reduce((a, k) => a + v(k), 0) };
}

export function resumoFinanceiro(b: BalancoAnual, antes?: BalancoAnual): ResumoFinanceiro {
  const k = contas(b), a = antes ? contas(antes) : null, rec = Math.max(1, k.corrente), subtotal = b.receitas - b.despesas;
  const fortes: [Chave, string][] = [], fracos: [Chave, string][] = [];
  const bom = (c: Chave, t: string) => fortes.push([c, t]), mau = (c: Chave, t: string) => fracos.push([c, t]);
  if (b.total >= 0) bom('resultado', `Lucro de ${M(b.total)} depois de impostos.`); else mau('resultado', `Prejuízo de ${M(-b.total)}.`);
  const sem = subtotal - k.jogadores;
  if (sem >= 0) bom('vendas', `O clube paga-se sozinho: mesmo sem vender jogadores, sobravam ${M(sem)} antes de impostos.`);
  else if (subtotal >= 0) mau('vendas', `Só há lucro por causa das vendas: sem elas, o exercício dava ${M(sem)}.`);
  if (b.caixa !== undefined) {
    const meses = b.caixa / Math.max(1, k.despesa / 12), n = Math.round(meses);
    if (b.caixa < 0) mau('caixa', `A caixa está negativa: ${M(b.caixa)}.`);
    else if (meses < R.caixa.fraco) mau('caixa', `Pouca margem: os ${M(b.caixa)} em caixa não chegam para um mês de despesas.`);
    else if (meses >= R.caixa.forte) bom('caixa', `Boa reserva: ${M(b.caixa)} em caixa, cerca de ${n} meses de despesas.`);
  }
  const sal = (k.v('salarios') + k.v('bonus')) / rec;
  if (sal >= R.salarios.fraco) mau('salarios', `Os jogadores custam ${pct(sal)} da receita corrente em salários e prémios; o saudável é até ${pct(R.salarios.fraco)}.`);
  else if (sal <= R.salarios.forte) bom('salarios', `Salários controlados: ${pct(sal)} da receita corrente.`);
  const cresce = a && a.corrente > 0 ? k.corrente / a.corrente - 1 : 0;
  if (a && (cresce >= R.receita.forte || cresce <= R.receita.fraco)) {
    const partes = ([['a televisão', k.v('tv') - a.v('tv')], ['o dia de jogo', k.jogo - a.jogo], ['os patrocínios e o comercial', k.v('comercial') - a.v('comercial')], ['os prémios', k.v('premios') - a.v('premios')]] as [string, number][]).sort((x, y) => (cresce > 0 ? y[1] - x[1] : x[1] - y[1]))[0];
    const t = `A receita corrente ${cresce > 0 ? 'subiu' : 'caiu'} ${pct(cresce)}, sobretudo com ${partes[0]} (${partes[1] > 0 ? '+' : ''}${M(partes[1])}).`;
    if (cresce > 0) bom('receita', t); else mau('receita', t);
  }
  if (b.divida !== undefined) {
    const d = b.divida / rec;
    if (d >= R.divida.fraco) mau('divida', `A dívida (${M(b.divida)}) é maior do que um ano de receita corrente.`);
    else if (d <= R.divida.forte) bom('divida', b.divida < 1e3 ? 'Não temos dívidas.' : `Dívida baixa: ${M(b.divida)}, ${pct(d)} da receita corrente.`);
  }
  const merc = k.jogadores - k.v('aquisicoes');
  if (merc / rec >= R.mercado.forte) bom('mercado', `Saldo positivo com jogadores: recebemos mais ${M(merc)} do que gastámos.`);
  else if (merc / rec <= R.mercado.fraco) mau('mercado', `Gastámos mais ${M(-merc)} em jogadores do que recebemos.`);
  if (k.v('premios') / rec >= R.premios.forte) {
    const top = b.linhas.filter((x) => x.id.startsWith('premios:')).sort((x, y) => y.valor - x.valor)[0];
    bom('premios', `As provas renderam ${M(k.v('premios'))}${top ? `, com destaque para: ${top.nome} (${M(top.valor)})` : ''}.`);
  }
  if (k.v('juros') / rec >= R.juros.fraco) mau('juros', `Pagámos ${M(k.v('juros'))} só em juros.`);
  const custos = a && a.despesa > 0 ? k.despesa / a.despesa - 1 : 0;
  if (custos >= R.despesa.fraco && custos > cresce) mau('despesa', `A despesa corrente subiu ${pct(custos)}, mais do que a receita.`);
  if (k.v('tv') / rec >= R.tv.fraco) mau('tv', `Dependemos muito da televisão: ${pct(k.v('tv') / rec)} da receita corrente.`);
  const perdas = k.v('multas') + k.v('indemnizacoes');
  if (perdas / rec >= R.multas.fraco) mau('multas', `Perdemos ${M(perdas)} em multas e indemnizações.`);
  const extra = [
    { nome: 'Venda de jogadores', valor: k.v('transferencias') },
    ...b.linhas.filter((x) => x.id.startsWith('venda_futura:')).map((x) => ({ nome: `% Venda de Jogador: ${x.nome}`, valor: x.valor })),
    ...b.linhas.filter((x) => x.id === 'premios:Bónus de subida').map((x) => ({ nome: x.nome, valor: x.valor })),
  ].filter((x) => x.valor > 0);
  const mostra = fracos.slice(0, R.maximo);
  return {
    epoca: b.epoca, fortes: fortes.slice(0, R.maximo).map(([, t]) => t), fracos: mostra.map(([, t]) => t), extra, extraTotal: extra.reduce((s, x) => s + x.valor, 0), fora: b.capital ?? 0,
    antesImpostos: subtotal, impostos: b.impostos, resultado: b.total, caixa: b.caixa ?? null, divida: b.divida ?? null,
    conselho: mostra.length ? CONSELHO[mostra[0][0]] : 'As contas estão sólidas: há margem para investir sem pôr o clube em risco.',
  };
}
