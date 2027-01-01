// Prompt 37: calendário de pagamentos. As contas e a caixa ajustada continuam à semana; aqui mexe-se só na caixa real, nas datas marcadas:
// TV fixa em 4 partes, patrocínios em 2 pagos adiantados, salários e custos fixos no último dia do mês. Nenhum total do ano muda.
import { CALENDARIO_PAGAMENTOS as D } from '../config/custos37.ts';
import { baseDias } from '../engine/calendar/datas.ts';
import { F, N_F } from './adeptos22.ts';
import { G as G23, N23 } from './infra23.ts';
import type { Economia } from './motorEconomico.ts';
import { A_PAGAR, N37, P } from './p37.ts';

const DIA = 864e5;
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const nomeMes = (d: number) => MESES[new Date(d * DIA).getUTCMonth()];
/** «5 de Dezembro». */
export const diaPorExtenso = (d: number) => `${new Date(d * DIA).getUTCDate()} de ${nomeMes(d)}`;
const mesDia = (d: number): [number, number] => { const x = new Date(d * DIA); return [x.getUTCMonth() + 1, x.getUTCDate()]; };
export const fimDoMes = (d: number) => { const x = new Date(d * DIA); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0) / DIA; };
const eData = (l: readonly (readonly [number, number])[], d: number) => { const [m, x] = mesDia(d); return l.some(([a, b]) => a === m && b === x); };
/** Próxima data da lista depois do dia `d`. */
export function proximaData(l: readonly (readonly [number, number])[], d: number): number {
  const a = new Date(d * DIA).getUTCFullYear();
  return Math.min(...[a, a + 1].flatMap((y) => l.map(([m, x]) => Date.UTC(y, m - 1, x) / DIA)).filter((x) => x > d));
}
export const proximaTV = (d: number) => proximaData(D.tv, d);
export const proximoPatrocinio = (d: number) => proximaData(D.patrocinios, d);

const mesFecho = (e: Economia, c: number) => D.tv_fecho[e.w.ligas[e.w.liga[c]]?.regras.epoca.calendario as 'ago_mai'] ?? D.tv_fecho.ago_mai;
/** Partes da TV que faltam na época, contando a do dia `d`. */
export function partesTV(fecho: number, d: number): number {
  const falta = (m: number) => (fecho - m + 12) % 12, x = falta(mesDia(d)[0]);
  return D.tv.filter(([m]) => falta(m) <= x).length;
}
/** Valor da parte da TV de um dia marcado: o que falta receber da época pelas partes que faltam (a última acerta ao cêntimo). */
export const parteTV = (e: Economia, c: number, d: number, recebido = e.clubes.p37[c * N37 + P.TV_REC]) => Math.max(0, (e.tvFixa[c] - recebido) / partesTV(mesFecho(e, c), d));
/** Contratos comerciais pagos em duas partes, por ano. */
export function patrociniosAno(e: Economia, c: number): number {
  const s = e.clubes, x = s.p22, o = c * N_F;
  return s.patrocinio[c] + x[o + F.SEC] + x[o + F.KIT] + x[o + F.OUTROS] + s.p23[c * N23 + G23.NAMING];
}

function receberTV(e: Economia, c: number, v: number, dia: number) {
  if (v <= 0) return;
  e.clubes.p37[c * N37 + P.TV_REC] += v;
  e.clubes.acertar(c, v, P.TV_SALDO, `TV da liga: parte de ${diaPorExtenso(dia)}`);
}
/** Paga tudo o que está por pagar (fim do mês). */
function pagarMes(e: Economia, c: number) {
  const s = e.clubes, x = s.p37, o = c * N37;
  const sal = x[o + P.AP_JOG] + x[o + P.AP_TEC] + x[o + P.AP_OUT] + x[o + P.AP_ENC];
  for (const [k, t] of [[P.AP_JOG, 'Salários dos jogadores do mês'], [P.AP_TEC, 'Salários do treinador e da equipa técnica do mês'], [P.AP_OUT, 'Outros salários do mês'], [P.AP_ENC, 'Encargos sociais do mês'], [P.AP_FUN, 'Funcionamento do mês'], [P.AP_COM, 'Comercial e marketing do mês']] as [number, string][]) {
    s.acertar(c, -x[o + k], k, t); x[o + k] = 0;
  }
  return sal;
}
/** Saldar tudo de um clube que sai das ligas: a caixa real volta a ser a ajustada. */
function saldar(e: Economia, c: number) {
  const s = e.clubes, x = s.p37, o = c * N37;
  if (!s.diferido(c) && !x[o + P.PAT_ANO] && !x[o + P.TV_REC]) return;
  for (const k of A_PAGAR) x[o + k] = 0;
  if (c === s.livroClube && s.diferido(c)) s.acertar(c, -s.diferido(c), P.TV_SALDO, 'Acerto de contas à saída da liga');
  x[o + P.TV_SALDO] = x[o + P.PAT_SALDO] = x[o + P.PAT_ANO] = x[o + P.TV_REC] = 0;
}

/** Semanas que fecham entre o dia `d` (exclusive) e a data `ate` (exclusive); a semana fecha ao domingo. */
export const fechosEntre = (d: number, ate: number) => { const dom = d + ((7 - new Date(d * DIA).getUTCDay()) % 7 || 7); return dom >= ate ? 0 : Math.floor((ate - 1 - dom) / 7) + 1; };

/** Depois dos lançamentos da semana: contrato novo, mudado ou acabado a meio do período paga (ou devolve) a parte até à data seguinte. */
export function acertarPatrocinios(e: Economia, c: number, fecho: number) {
  const s = e.clubes, x = s.p37, o = c * N37;
  if (!s.calendario) return;
  const a = patrociniosAno(e, c), dif = a - x[o + P.PAT_ANO];
  if (Math.abs(dif) < 0.005) return;
  x[o + P.PAT_ANO] = a;
  s.acertar(c, (dif * fechosEntre(fecho, proximoPatrocinio(fecho))) / 52, P.PAT_SALDO, dif > 0 ? 'Patrocínios: contrato novo, parte até à data seguinte' : 'Patrocínios: parte não usada, devolvida');
}

/** Abertura da época: a TV recomeça (o que ficou a mais ou a menos passa para as partes novas). */
export function abrirTV(e: Economia, c: number) { const x = e.clubes.p37, o = c * N37; x[o + P.TV_REC] = x[o + P.TV_SALDO]; }

/** Gravações de antes: o calendário começa com tudo a zero. Da TV falta receber o que ainda não entrou à semana. */
function comecar(e: Economia, dia: number) {
  const s = e.clubes, w = e.w;
  s.calendario = true;
  for (let c = 0; c < s.n; c++) {
    const o = c * N37;
    for (const k of [...A_PAGAR, P.TV_REC, P.TV_SALDO, P.PAT_SALDO, P.PAT_ANO]) s.p37[o + k] = 0;
    if (w.liga[c] < 0) continue;
    const cal = w.ligas[w.liga[c]].regras.epoca.calendario, abertura = baseDias(w.epocaPorGrupo[cal] ?? w.epoca, cal) - 8;
    s.p37[o + P.TV_REC] = e.tvFixa[c] * Math.min(1, Math.max(0, fechosEntre(abertura - 1, dia)) / 52);
    acertarPatrocinios(e, c, dia - 1);
  }
}

/** Pagamentos do dia `dia` (o dia que começa), para todos os clubes. */
export function pagamentosDia(e: Economia, dia: number) {
  e.hoje37 = dia;
  const s = e.clubes, w = e.w;
  if (!s.calendario) { if (dia < e.calendarioDesde) return; e.clubes.diaLivro = dia; comecar(e, dia); }
  const tv = eData(D.tv, dia), pat = eData(D.patrocinios, dia), fim = fimDoMes(dia) === dia;
  if (!tv && !pat && !fim) return;
  s.diaLivro = dia;
  const acerto = mesDia(dia)[0] === D.patrocinios_acerto;
  for (let c = 0; c < s.n; c++) {
    if (w.liga[c] < 0) { saldar(e, c); continue; }
    const o = c * N37;
    if (tv) receberTV(e, c, parteTV(e, c, dia), dia);
    if (pat) {
      const a = patrociniosAno(e, c);
      s.acertar(c, a / 2 - (acerto ? s.p37[o + P.PAT_SALDO] : 0), P.PAT_SALDO, `Patrocínios: parte de ${diaPorExtenso(dia)}`);
      s.p37[o + P.PAT_ANO] = a;
    }
    if (fim) pagarMes(e, c);
  }
}

const M1 = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
/** O próximo dinheiro certo que entra: «A próxima parte da TV, 13,0 M€, entra a 5 de Dezembro.» */
export function proximaEntrada(e: Economia, c: number, dia: number): string {
  const s = e.clubes;
  if (!s.calendario || e.w.liga[c] < 0) return '';
  const a = proximaTV(dia), b = proximoPatrocinio(dia), vT = parteTV(e, c, a, a > baseDias((e.w.epocaPorGrupo.ago_mai ?? e.w.epoca) + 1) ? 0 : undefined), vP = patrociniosAno(e, c) / 2;
  const l = [{ d: a, v: vT, t: 'da TV' }, { d: b, v: vP, t: 'dos patrocínios' }].filter((x) => x.v >= 5e4).sort((x, y) => x.d - y.d)[0];
  return l ? ` A próxima parte ${l.t}, ${M1(l.v)}, entra a ${diaPorExtenso(l.d)}.` : '';
}
/** Mensagem de falta de dinheiro para pagar na hora, com a data da próxima entrada. */
export const semCaixa = (e: Economia, c: number, texto = 'Não há caixa.', dia = Math.max(e.hoje37, e.clubes.diaLivro)) => `${texto}${proximaEntrada(e, c, dia)}`;
