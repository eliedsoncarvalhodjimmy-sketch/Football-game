// Mensagens do director financeiro do clube do utilizador (01/01/2027): a % que recebemos quando um ex-jogador nosso é vendido (e cada parcela
// dela) e o resumo do exercício, no fecho de 10 de Junho. Só lê o mundo; os números do resumo saem do balanço guardado.
import type { World } from '../engine/world.ts';
import type { BalancoAnual } from '../economia/balanco.ts';
import { PREVISAO37 } from '../config/custos37.ts';
import { custosPrevistos } from '../economia/custos37.ts';
import { diaPorExtenso } from '../economia/calendario37.ts';
import { avisoCaixa } from '../economia/previsao37.ts';
import { projectarAjustada } from '../economia/projeccao.ts';
import { capacidadeRestante } from '../club/financas.ts';
import { valorMercado } from '../mercado/valor.ts';

const M = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(v < 1e7 ? 2 : 1).replace('.', ',')} M€` : `${Math.round(v / 1e3).toLocaleString('pt-PT')} mil €`);
const ONDE = 'No Balanço está em «% Venda de Jogador».';

export interface VendaComPercentagem { j: number; de: number; para: number; preco: number; /** Fracção a que temos direito. */ pct: number; /** O que entra já; o resto em `parcelas`, de `dias` em `dias`. */ vista: number; parcelas: number; dias: number }

/** Um clube vendeu um jogador de cuja venda futura tínhamos uma percentagem. */
export function avisarVendaFutura(w: World, dia: number, v: VendaComPercentagem) {
  const nome = w.jogadores!.nomes[v.j], total = v.pct * v.preco, resto = total - v.vista;
  w.gabinete?.publicar({ dia, autor: 'financeiro', tipo: 'vendaFutura', titulo: `Recebemos ${M(total)} da venda de ${nome}`, linhas: [
    `O ${w.clubes[v.de].nome} vendeu ${nome} ao ${w.clubes[v.para].nome} por ${M(v.preco)}. Tínhamos direito a ${Math.round(100 * v.pct)}% dessa venda: ${M(total)}.`,
    v.parcelas ? `Entram já ${M(v.vista)}; o resto chega em ${v.parcelas} parcelas ${v.dias >= 365 ? 'anuais' : 'semestrais'} de ${M(resto / v.parcelas)}, e aviso a cada uma.` : 'O dinheiro já está na caixa do clube.',
    `${ONDE} O direito fica cumprido: não voltamos a receber por vendas dele.`,
  ], jogadores: [{ j: v.j, texto: `${Math.round(100 * v.pct)}% de ${M(v.preco)}` }] });
}

/** Vendemos um jogador de quem outros clubes tinham uma percentagem: o que lhes cabe, o que fica, e como se reparte cada parcela. */
export function avisarParteDeOutros(w: World, dia: number, v: { j: number; para: number; preco: number; partes: { clube: number; fraccao: number }[]; vista: number; parcelas: number; dias: number }) {
  const nome = w.jogadores!.nomes[v.j], f = v.partes.reduce((a, p) => a + p.fraccao, 0), cada = v.parcelas ? (v.preco - v.vista) / v.parcelas : 0;
  w.gabinete?.publicar({ dia, autor: 'financeiro', tipo: 'vendaFutura', titulo: `Venda de ${nome}: ficamos com ${M(v.preco * (1 - f))}`, linhas: [
    `Vendemos ${nome} ao ${w.clubes[v.para].nome} por ${M(v.preco)}. ${v.partes.map((p) => `${Math.round(100 * p.fraccao)}% da venda é do ${w.clubes[p.clube].nome}: ${M(v.preco * p.fraccao)}`).join('. ')}.`,
    v.parcelas ? `Recebemos já ${M(v.vista)}, dos quais ${M(v.vista * f)} vão para ${v.partes.length > 1 ? 'esses clubes' : 'esse clube'}. Faltam ${v.parcelas} parcelas ${v.dias >= 365 ? 'anuais' : 'semestrais'} de ${M(cada)}: em cada uma saem ${M(cada * f)} e ficam ${M(cada * (1 - f))}.` : 'O pagamento foi à vista, e essa parte já saiu.',
    'No Balanço, «Transferências de jogadores» mostra só o que fica connosco.',
  ], jogadores: [{ j: v.j, texto: `${Math.round(100 * f)}% de ${M(v.preco)}` }] });
}

/** Chegou mais uma parcela dessa percentagem. */
export function avisarParcelaVenda(w: World, dia: number, vf: { nome: string; k: number; n: number }, pagador: number, valor: number) {
  w.gabinete?.publicar({ dia, autor: 'financeiro', tipo: 'vendaFutura', titulo: `Recebemos ${M(valor)} da venda de ${vf.nome}`, linhas: [
    `O ${w.clubes[pagador].nome} pagou a parcela ${vf.k} de ${vf.n} da nossa percentagem na venda de ${vf.nome}: ${M(valor)}.${vf.k === vf.n ? ' Foi a última.' : ''}`, ONDE] });
}

/** Fecho do exercício: o texto de abertura; o resumo completo sai do balanço guardado (`contas`). */
export function mensagemExercicio(w: World, dia: number, b: BalancoAnual) {
  w.gabinete?.publicar({ dia, autor: 'financeiro', tipo: 'contas', contas: b.epoca, titulo: `Resumo financeiro de ${b.epoca}`, linhas: [
    `Presidente, fechámos o exercício de ${b.epoca} com ${b.total >= 0 ? 'lucro' : 'prejuízo'} de ${M(Math.abs(b.total))}${b.impostos > 0 ? `, já pagos ${M(b.impostos)} de impostos` : ''}${b.caixa !== undefined ? `. Em caixa ficam ${b.caixa < 0 ? '−' : ''}${M(Math.abs(b.caixa))}` : ''}.`] });
}

/** Duas maneiras de arranjar `falta`: vender quem chega para isso e menos conta, e o accionista ou o banco. */
function solucoes(w: World, c: number, dia: number, falta: number): string[] {
  const e = w.economia!, st = w.jogadores!, l = w.plantel[c].filter((j) => st.clube[j] === c).map((j) => ({ j, v: valorMercado(w, j, dia), o: st.ovrNat(j) }));
  const meio = [...l].sort((a, b) => b.o - a.o).slice(11), q = meio.filter((x) => 0.9 * x.v >= falta).sort((a, b) => a.v - b.v)[0];
  const cap = e.verbaPedida.get(c) === w.epoca ? 0 : capacidadeRestante(e, c);
  return [q ? `vender ${st.nomes[q.j]}, que não é dos onze melhores e vale ${M(q.v)}.` : `vender jogadores por ${M(falta)} no total.`,
    cap >= 0.3 * falta ? `pedir ${M(Math.min(falta, cap))} ao accionista, em Finanças.` : e.dividas.de(c).length ? 'renegociar a dívida, em Finanças, para pagar menos por mês.' : 'adiar obras e contratações até as contas equilibrarem.'];
}

/** Prompt 37: a mudança para as datas de pagamento (gravações de antes, uma vez) e, no dia 1, o aviso de caixa baixa nos 90 dias seguintes. */
export function avisosCaixa37(w: World, c: number, dia: number) {
  const e = w.economia;
  if (!e || !w.gabinete || w.liga[c] < 0) return;
  if (e.migracao37) {
    e.migracao37 = 0;
    const a = custosPrevistos(e, c), n = custosPrevistos(e, c, true), soma = (q: typeof a) => q.funcionamento + q.comercial + q.diaDeJogo + q.antigos + q.outros + q.encargos, dif = soma(n) - soma(a);
    w.gabinete.publicar({ dia, autor: 'financeiro', tipo: 'caixa', titulo: 'Novas datas de pagamento e custos do clube', linhas: [
      `Presidente, a partir de ${diaPorExtenso(e.calendarioDesde)} a TV paga em quatro partes (Setembro, Dezembro, Março e Junho), os patrocínios em duas (Julho e Janeiro), e nós pagamos salários e custos fixos no fim do mês. Os totais do ano não mudam.`,
      `A 1 de Julho os custos do clube passam a valores fixos por época e juntam-se os encargos sociais dos salários. Entram em três épocas: 60%, 80% e 100%. Para nós são cerca de ${M(Math.abs(dif))} ${dif >= 0 ? 'a mais' : 'a menos'} por ano no fim.`,
      'Em Finanças, «Próximos pagamentos» mostra o que entra e sai nos próximos 90 dias.'] });
  }
  if (new Date(dia * 864e5).getUTCDate() !== PREVISAO37.dia_aviso) return;
  const av = avisoCaixa(e, c, dia, () => Math.min(...projectarAjustada(e, c, dia).slice(0, Math.round(PREVISAO37.dias / 30))), (x) => solucoes(w, c, dia, x));
  // Sem perigo, o mesmo mês só se avisa uma vez.
  if (!av || (!av.perigo && av.mes === e.aviso37)) return;
  e.aviso37 = av.mes;
  w.gabinete.publicar({ dia, autor: 'financeiro', tipo: 'caixa', titulo: av.perigo ? 'Vai faltar dinheiro em caixa' : 'A caixa vai descer, mas está tudo bem', linhas: [...av.texto.split(/ (?=[12]\) )/), 'O detalhe está em Finanças, «Próximos pagamentos».'] });
}
