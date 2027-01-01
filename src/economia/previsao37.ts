// Prompt 37: previsão da caixa do clube com as datas reais (o que entra e o que sai, dia a dia), para «Próximos pagamentos», o gráfico
// de 12 meses e o aviso do director financeiro. Só lê: nada aqui muda as contas. As decisões e as consequências do jogo não usam isto;
// seguem a caixa ajustada (`projectar` em projeccao.ts).
import { CALENDARIO_PAGAMENTOS as D, PREVISAO37 } from '../config/custos37.ts';
import { CUSTOS_CLUBE } from '../config/economia.ts';
import { ESTADIO } from '../config/infraestruturas/estadio.ts';
import { BILHETES } from '../config/bilhetesEpoca.ts';
import { receitaJogadores } from '../club/store.ts';
import { F, N_F } from './adeptos22.ts';
import { bonusPrevisto, custosPrevistos, previstaSemVendas, tecnicosAno, viagensPrevistas } from './custos37.ts';
import { diaPorExtenso, fechosEntre, fimDoMes, nomeMes, parteTV, patrociniosAno, proximaTV } from './calendario37.ts';
import type { ContratoDivida } from './dividas.ts';
import { G as G23, N23 } from './infra23.ts';
import { obrasEmCurso } from './infra23Motor.ts';
import type { Economia } from './motorEconomico.ts';
import { N37, P } from './p37.ts';

const DIA = 864e5;
export type TipoItem = 'tv' | 'patrocinios' | 'bilhetes' | 'premios' | 'jogos' | 'vendas' | 'parcelas' | 'salarios' | 'custos' | 'divida' | 'obras' | 'imposto' | 'outros';
export interface ItemPrevisto { dia: number; valor: number; texto: string; tipo: TipoItem; /** Valor repartido pelo mês: sem dia certo. */ mes?: true }
export interface LinhaPrevista extends ItemPrevisto { saldo: number }
/** O que muda nos cenários do ecrã. */
export interface AjustesPrevisao { contratos: ContratoDivida[]; receitaAno?: number; salariosAno?: number; semEuropa?: boolean; /** Conta com metade das vendas de jogadores da última época, como a receita prevista. */ vendas?: boolean }

/** Caixa depois de cada movimento, por ordem de data (no mesmo dia, primeiro o que entra). */
export function acumular(caixa: number, itens: readonly ItemPrevisto[]): LinhaPrevista[] {
  let s = caixa;
  return [...itens].sort((a, b) => a.dia - b.dia || b.valor - a.valor).map((x) => ({ ...x, saldo: (s += x.valor) }));
}

const partes = (d: number) => { const x = new Date(d * DIA); return { a: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() }; };
const em = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / DIA;
/** Dias [mês, dia] entre `dia` (exclusive) e `ate` (inclusive). */
function datas(dia: number, ate: number, m: number, d: number): number[] {
  const out: number[] = [];
  for (let a = partes(dia).a; a <= partes(ate).a; a++) { const x = em(a, m, d); if (x > dia && x <= ate) out.push(x); }
  return out;
}

/** Prestação de um mês de um contrato, sobre uma cópia (como em `Dividas.pagarMes`). */
export function pagarPrestacoes(ks: ContratoDivida[]): number {
  let t = 0;
  for (const k of ks) {
    if (k.meses <= 0) continue;
    const juros = k.capital * k.juro;
    let pago: number;
    if (k.carencia > 0) { pago = juros; k.carencia--; }
    else if (k.meses === 1) pago = k.capital + juros;
    else pago = k.prestacao;
    k.capital = Math.max(0, k.capital - (pago - juros));
    k.meses--;
    if (k.meses === 0) { k.capital = 0; k.final = 0; }
    t += pago;
  }
  return t;
}

/** Receitas e custos de um ano, nas regras em vigor, com a receita prevista da época. */
export function anoPrevisto(e: Economia, c: number) {
  const s = e.clubes, x = s.p22, o = c * N_F, q = custosPrevistos(e, c), x23 = s.p23, o23 = c * N23, u = s.balancos[c]?.at(-1);
  const fora = Math.max(0, s.dividaBanco[c] - e.dividas.soma(c, (k) => k.credor === 'banco')) * s.juroBanco[c];
  const receita = previstaSemVendas(e, c), vendas = u ? 0.5 * receitaJogadores(u.receitas) : 0, europa = e.europaUltima.get(c) ?? 0;
  const lote = Math.min(receita, x[o + F.LA] * x[o + F.P_LA] + x[o + F.SOC] * x[o + F.QUOTA]);
  const tvPos = Math.max(0, e.tvPrevistaTotal(c) - e.tvFixa[c]), pat = patrociniosAno(e, c);
  return {
    receita, vendas, europa, lote, tvFixa: e.tvFixa[c], tvPos, pat,
    resto: receita - lote - tvPos - e.tvFixa[c] - pat - s.paraquedas[c],
    salarios: s.folha[c] + tecnicosAno(e, c) + q.outros + q.encargos, fixos: q.funcionamento + q.comercial,
    jogos: q.diaDeJogo + q.antigos + viagensPrevistas(e, c) + bonusPrevisto(e, c),
    manutencao: (x23[o23 + G23.RENDA] || ESTADIO.manutencao * x23[o23 + G23.REPOS]) + fora + (e.carteira?.clube === c ? e.carteira.salarioAnual : 0),
  };
}

/** Meses com jogos em casa (1–12). */
const comJogos = (m: number) => m >= 8 || m <= 5;

/** O que entra e sai do clube entre `dia` (exclusive) e `ate` (inclusive), com as datas marcadas. */
export function preverItens(e: Economia, c: number, dia: number, ate: number, aj: AjustesPrevisao = { contratos: e.dividas.de(c).map((k) => ({ ...k, garantias: [...k.garantias] })) }): ItemPrevisto[] {
  const w = e.w, s = e.clubes, p37 = s.p37, o = c * N37, l: ItemPrevisto[] = [];
  const pôr = (d: number, valor: number, tipo: TipoItem, texto: string, mes?: true) => { if (Math.abs(valor) >= 1) l.push({ dia: d, valor, tipo, texto, ...(mes ? { mes } : {}) }); };
  if (w.liga[c] < 0) return l;
  const A = anoPrevisto(e, c), sal = A.salarios + (aj.salariosAno ?? 0), resto = A.resto + (aj.receitaAno ?? 0), europa = aj.semEuropa ? 0 : A.europa;
  // TV: o que falta da época pelas partes que faltam; nas épocas seguintes, um quarto do valor anual.
  const recebida = p37[o + P.TV_REC] >= 0.99 * A.tvFixa;
  for (let d = proximaTV(dia), novo = recebida, rec = p37[o + P.TV_REC]; d <= ate; d = proximaTV(d)) {
    const v = novo ? A.tvFixa / D.tv.length : parteTV(e, c, d, rec);
    rec += v;
    pôr(d, v, 'tv', 'Parte da TV da liga');
    if (partes(d).m === D.tv_fecho.ago_mai) novo = true;
  }
  for (const [m, x] of D.patrocinios) for (const d of datas(dia, ate, m, x)) pôr(d, A.pat / D.patrocinios.length, 'patrocinios', 'Patrocínios: meio ano, pago adiantado');
  for (const d of datas(dia, ate, ...BILHETES.datas.resultado)) pôr(d, A.lote, 'bilhetes', 'Bilhetes de época e quotas dos sócios');
  // Fecho da época: TV da classificação, prémios continentais e imposto sobre o lucro.
  const I = CUSTOS_CLUBE.imposto, [mf, df] = [I.mes + 1, I.dia], taxa = I.por_pais[w.clubes[c].pais] ?? I.padrao;
  const juros = e.dividas.jurosAnuais(c), corrente = resto - sal - A.fixos - A.jogos - A.manutencao - juros + A.tvFixa + A.pat + s.paraquedas[c];
  datas(dia, ate, mf, df).forEach((d, i) => {
    pôr(d, A.tvPos, 'tv', 'TV da liga pela classificação (previsão)');
    pôr(d, europa, 'premios', 'Prémios europeus (como na última época)');
    const falta = i ? 1 : Math.min(1, (d - dia) / 365), lote = i || datas(dia, d, ...BILHETES.datas.resultado).length ? A.lote : 0;
    const lucro = (i ? 0 : s.receitaEpoca(c) - s.despesaEpoca(c)) + falta * corrente + lote + A.tvPos + europa;
    pôr(d, -taxa * Math.max(0, lucro), 'imposto', 'Imposto sobre o lucro (previsão)');
  });
  if (aj.vendas) for (const d of datas(dia, ate, 9, 1)) pôr(d, A.vendas, 'vendas', 'Vendas de jogadores (metade da última época)');
  // Mês a mês: dia 1, a dívida; a meio, os jogos e o resto; no último dia, salários e custos fixos.
  for (let ini = dia, n = 0; ini < ate; n++) {
    const fim = fimDoMes(ini + 1), { a, m } = partes(fim), um = em(a, m, 1), parte = (fim - ini) / (fim - um + 1), meio = Math.min(fim, Math.max(ini + 1, Math.round((ini + 1 + fim) / 2)));
    if (um > dia) {
      pôr(um, -pagarPrestacoes(aj.contratos), 'divida', 'Prestações da dívida');
      if ([9, 12, 3, 6].includes(m) && s.paraquedasAnos[c]) pôr(um, s.paraquedas[c] / 4, 'tv', 'Pára-quedas da descida');
    }
    if (comJogos(m)) { pôr(meio, (parte * resto) / 10, 'jogos', 'Jogos em casa, loja e outras receitas', true); pôr(meio, (-parte * A.jogos) / 10, 'custos', 'Dias de jogo, viagens e prémios de jogo', true); }
    pôr(meio, (-parte * A.manutencao) / 12, 'custos', 'Manutenção', true);
    const fechos = fechosEntre(Math.max(dia, um - 1), fim), ap = (...k: number[]) => (n ? 0 : k.reduce((t, x) => t + p37[o + x], 0));
    pôr(fim, -(ap(P.AP_JOG, P.AP_TEC, P.AP_OUT, P.AP_ENC) + (sal * fechos) / 52), 'salarios', 'Salários, equipa técnica e encargos do mês');
    pôr(fim, -(ap(P.AP_FUN, P.AP_COM) + (A.fixos * fechos) / 52), 'custos', 'Funcionamento, comercial e marketing do mês');
    ini = fim;
  }
  // O que já está assinado: parcelas de transferências e obras em curso.
  for (const q of w.mercado?.parcelas ?? []) {
    const sai = q.pagador === c, entra = q.recebedor === c;
    if (!sai && !entra) continue;
    const outro = sai ? q.recebedor : q.pagador;
    pôr(Math.max(dia + 1, q.dia), sai ? -q.valor : q.valor, 'parcelas', q.vf ? `Parte da venda de ${q.vf.nome}` : `Parcela de transferência${outro >= 0 ? ` (${w.clubes[outro].nome})` : ''}`);
  }
  const obras = new Map<number, number>();
  for (const q of obrasEmCurso(e, c, dia)) {
    let falta = Math.max(0, q.custo - q.pago);
    for (let ini = Math.max(dia, q.primeira); ini < ate && falta > 1;) {
      const fim = fimDoMes(ini + 1), v = Math.min(falta, ((fim - ini) / 7) * q.semanal);
      if (v <= 0) break;
      const d = Math.round((Math.max(dia, fimDoMes(fim) - 31) + 1 + fim) / 2); obras.set(d, (obras.get(d) ?? 0) + v); falta -= v; ini = fim;
    }
  }
  for (const [d, v] of obras) pôr(d, -v, 'obras', 'Obras em curso', true);
  return l.filter((x) => x.dia <= ate);
}

/** Próximos pagamentos (Finanças): 90 dias, com a caixa prevista, o que há a receber e a pagar e o ponto mais baixo. */
export interface ProximosPagamentos { linhas: LinhaPrevista[]; caixa: number; aReceber: number; aPagar: number; min: number; diaMin: number; entra: number; sai: number }
export function proximosPagamentos(e: Economia, c: number, dia: number, dias: number = PREVISAO37.dias): ProximosPagamentos {
  const s = e.clubes, x = s.p37, o = c * N37, caixa = s.caixaReal(c), linhas = acumular(caixa, preverItens(e, c, dia, dia + dias));
  let min = caixa, diaMin = dia;
  // No mesmo dia conta o saldo depois de tudo.
  linhas.forEach((q, i) => { if (linhas[i + 1]?.dia !== q.dia && q.saldo < min) { min = q.saldo; diaMin = q.dia; } });
  const ap = [P.AP_JOG, P.AP_TEC, P.AP_OUT, P.AP_ENC, P.AP_FUN, P.AP_COM].reduce<number>((t, k) => t + x[o + k], 0);
  return { linhas, caixa, aReceber: Math.max(0, -x[o + P.TV_SALDO]) + Math.max(0, -x[o + P.PAT_SALDO]), aPagar: ap, min, diaMin, entra: linhas.reduce((t, q) => t + Math.max(0, q.valor), 0), sai: linhas.reduce((t, q) => t - Math.min(0, q.valor), 0) };
}

const M = (v: number) => { const a = Math.abs(v), t = a >= 1e7 ? `${Math.round(a / 1e6)} M€` : a >= 1e6 ? `${(a / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(a / 1e3)} mil €`; return v < 0 ? `−${t}` : t; };
/** Aviso do director financeiro: só quando a caixa prevista desce abaixo de um mês de salários. Diz se há perigo (pela caixa ajustada, a
 *  que conta para as consequências), quanto falta e duas soluções. */
export function avisoCaixa(e: Economia, c: number, dia: number, ajustada: (dia: number) => number, solucoes: (falta: number) => string[]): { texto: string; perigo: boolean; mes: number } | null {
  const s = e.clubes, p = proximosPagamentos(e, c, dia), mes = (s.folha[c] + tecnicosAno(e, c)) / 12;
  if (p.min >= PREVISAO37.aviso_meses_salarios * mes || p.diaMin === dia) return null;
  const tv = proximaTV(p.diaMin), falta = -ajustada(dia + PREVISAO37.dias);
  const base = `Em ${nomeMes(p.diaMin)} a caixa desce para ${M(p.min)}. O próximo pagamento da TV é em ${nomeMes(tv)}.`;
  const chave = partes(p.diaMin).a * 12 + partes(p.diaMin).m;
  if (falta <= 0) return { texto: `${base} Não precisas de vender ninguém: é só a data dos pagamentos.`, perigo: false, mes: chave };
  return { texto: `${base} Aqui há um problema a sério: faltam ${M(falta)} para as contas do clube ficarem positivas. ${solucoes(falta).map((x, i) => `${i + 1}) ${x}`).join(' ')}`, perigo: true, mes: chave };
}
export { diaPorExtenso };
