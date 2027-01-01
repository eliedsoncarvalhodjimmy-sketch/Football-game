// Prompt 37: custos operacionais (funcionamento, dia de jogo, comercial e marketing), pessoal administrativo e encargos sociais. O
// funcionamento, o comercial e os outros salários ficam fixos na abertura da época: um prémio, uma venda ou um cheque não trazem custos.
import { CUSTOS37 as K, CUSTOS_ANTIGOS as V } from '../config/custos37.ts';
import { CORTES_CRISE } from '../config/divida.ts';
import { CUSTOS_CLUBE } from '../config/economia.ts';
import { STAFF } from '../config/staff.ts';
import { ESTADIO } from '../config/infraestruturas/estadio.ts';
import { factorCustoInfra } from '../club/controlador.ts';
import { N_RUB, IDX_RUBRICA, receitaJogadores, type Rubrica } from '../club/store.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { F, N_F, comercialAno } from './adeptos22.ts';
import { partesJogo } from './bilhetes35Motor.ts';
import { indiceRiqueza } from './contratos.ts';
import { encargo, sobreReceita } from './encargos.ts';
import { G as G23, N23, factorCapacidade } from './infra23.ts';
import type { Economia } from './motorEconomico.ts';
import { N37, P } from './p37.ts';
import { ehCompeticaoUEFA } from './premiosCompeticoes.ts';

/** Percentagem da receita-base que custa o funcionamento (interpolada). */
export function pctFuncionamento(base: number): number {
  const T = K.funcionamento;
  if (base <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (base <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (base - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
  return T[T.length - 1][1];
}

/** Valor de uma época para a outra, dentro dos limites de subida e descida (sem valor anterior não há limite). */
export function comLimites(novo: number, antes: number, desceu: boolean): number {
  const L = K.limites;
  return antes > 0 ? Math.max(antes * (1 - (desceu ? L.despromocao : L.descida)), Math.min(antes * (1 + L.subida), novo)) : novo;
}

const nivelLiga = (e: Economia, c: number) => e.w.ligas[e.w.liga[c]]?.regras.nivel ?? 1;
export const primeiraDivisao = (e: Economia, c: number) => nivelLiga(e, c) <= 1;

/** Média dos prémios continentais das últimas épocas (as que houver). */
export function mediaEuropa(e: Economia, c: number): number {
  const x = e.clubes.p37, o = c * N37, n = x[o + P.EUR_N];
  let s = 0;
  for (let k = 0; k < n; k++) s += x[o + P.EUR + k];
  return n ? s / n : 0;
}
/** Guarda os prémios continentais da época que acabou. */
export function registarEuropa(e: Economia, c: number, valor: number) {
  const x = e.clubes.p37, o = c * N37;
  for (let k = K.epocas_europa - 1; k > 0; k--) x[o + P.EUR + k] = x[o + P.EUR + k - 1];
  x[o + P.EUR] = valor; x[o + P.EUR_N] = Math.min(K.epocas_europa, x[o + P.EUR_N] + 1);
}

/** Receita prevista da época sem vendas de jogadores (a prevista leva metade das da última época). */
export function previstaSemVendas(e: Economia, c: number): number {
  const s = e.clubes, u = s.balancos[c]?.at(-1);
  return Math.max(0, s.receitaPrevista[c] - (u ? 0.5 * receitaJogadores(u.receitas) : 0));
}

/** Fixa os custos da época (abertura da época, ou criação do clube), depois da receita prevista. */
export function fixarCustos(e: Economia, c: number) {
  const s = e.clubes, x = s.p37, o = c * N37, nivel = nivelLiga(e, c), desceu = x[o + P.NIVEL] > 0 && nivel > x[o + P.NIVEL];
  const base = previstaSemVendas(e, c) + mediaEuropa(e, c);
  x[o + P.BASE] = base;
  x[o + P.FUNC] = comLimites(pctFuncionamento(base) * base, x[o + P.FUNC], desceu);
  x[o + P.OUT] = comLimites((nivel <= 1 ? K.outros_salarios.primeira : K.outros_salarios.outras) * base, x[o + P.OUT], desceu);
  x[o + P.COM] = K.comercial * (s.p22[c * N_F + F.INICIADO] ? comercialAno(s.p22, c * N_F) : s.patrocinio[c]) + K.comercial * s.p23[c * N23 + G23.NAMING];
  x[o + P.NIVEL] = nivel;
  x[o + P.DJ] = diaDeJogoPrevisto(e, c);
}

/** Custo de um dia de jogo em casa: espectadores, lugares e hospitalidade. `total` 0 = porta fechada. */
export function custoDiaDeJogo(x: { total: number; lugares: number; hospitalidade: number; riqueza: number; uefa: boolean; derbi: boolean; primeira: boolean }): number {
  const D = K.dia_de_jogo, mult = Math.max(x.uefa ? D.uefa : 1, x.derbi ? D.derbi : 1) * (x.primeira ? 1 : D.fora_da_primeira);
  return ((D.espectador * x.total + D.lugar * x.lugares) * x.riqueza + D.hospitalidade * x.hospitalidade) * mult;
}
export function custoDoJogo(e: Economia, j: JogoR, total: number, lugares: number, hospitalidade: number): number {
  const w = e.w, c = j.casa;
  return custoDiaDeJogo({ total, lugares, hospitalidade, riqueza: factorCustoInfra(indiceRiqueza(w, c)), uefa: ehCompeticaoUEFA(j.comp.replace(/_(PO|pe|ko)$/, '')), derbi: w.clubes[c].rivais.includes(w.clubes[j.fora].id), primeira: primeiraDivisao(e, c) });
}
/** Ano médio: jogos em casa da liga e da taça (e quatro da Europa, se lá tem andado). */
function diaDeJogoPrevisto(e: Economia, c: number): number {
  const s = e.clubes, w = e.w;
  if (w.liga[c] < 0) return 0;
  const lug = s.capacidade[c] * factorCapacidade(s.p23, c * N23), total = lug * e.ocupacaoJogo(c, -1, 'liga');
  const r = partesJogo(e, c, 'liga', total, s.p22[c * N_F + F.LA]), um = (uefa: boolean) => custoDiaDeJogo({ total, lugares: lug, hospitalidade: r.hospitalidade, riqueza: factorCustoInfra(indiceRiqueza(w, c)), uefa, derbi: false, primeira: primeiraDivisao(e, c) });
  return e.jogosCasaPrevistos(c) * um(false) + (mediaEuropa(e, c) > 0 ? 4 * um(true) : 0);
}

// ---------------------------------------------------------------- encargos sociais

/** Encargos anuais do plantel (cada clube paga sobre a parte do salário que lhe cabe nos emprestados). */
export function encargosPlantel(e: Economia, c: number): number {
  const w = e.w, st = w.jogadores, pais = w.clubes[c].pais, emp = w.mercado?.contratos.emprestimo;
  if (!st || sobreReceita(pais)) return 0;
  let f = 0;
  for (const j of w.plantel[c]) { if (st.clube[j] !== c) continue; const em = emp?.get(j); f += encargo(pais, st.salario[j] * (em ? em.salarioReceptor : 1)); }
  emp?.forEach((em, j) => { if (em.dono === c) f += encargo(pais, st.salario[j] * (1 - em.salarioReceptor)); });
  return f;
}
/** Encargos anuais do treinador e da equipa técnica. */
export function encargosTecnicos(e: Economia, c: number): number {
  const pais = e.w.clubes[c].pais;
  if (sobreReceita(pais)) return 0;
  let f = encargo(pais, e.custoTreinador(c), 'tecnico');
  for (const m of e.staff?.porClube[c] ?? []) f += encargo(pais, m.salario, 'tecnico');
  return f;
}
/** Encargos anuais actuais; só se refazem quando a folha ou o custo da equipa técnica mudam. */
export function encargosAno(e: Economia, c: number): number {
  const s = e.clubes, x = s.p37, o = c * N37, tec = e.w.motor && e.staff?.porClube[c] ? e.custoTreinador(c) + e.staff.custo(c) : 0;
  if (x[o + P.ENC_FOLHA] !== s.folha[c]) { x[o + P.ENC_JOG] = encargosPlantel(e, c); x[o + P.ENC_FOLHA] = s.folha[c]; }
  if (x[o + P.ENC_CUSTO] !== tec) { x[o + P.ENC_TEC] = tec ? encargosTecnicos(e, c) : 0; x[o + P.ENC_CUSTO] = tec; }
  return x[o + P.ENC_JOG] + x[o + P.ENC_TEC];
}
/** Brasil e Argentina: encargos sobre a receita que entrou desde a última vez. */
export function encargosDaReceita(e: Economia, c: number): number {
  const r = sobreReceita(e.w.clubes[c].pais);
  if (!r) return 0;
  const s = e.clubes, o = c * N37 + P.ENC_REC;
  let t = 0;
  for (const k of r.rubricas) t += s.contas[c * N_RUB + IDX_RUBRICA[k as Rubrica]];
  const d = t - s.p37[o];
  s.p37[o] = t;
  return d * r.taxa;
}
/** Encargos previstos para um ano (com os que são sobre a receita). */
export function encargosPrevistos(e: Economia, c: number): number {
  const r = sobreReceita(e.w.clubes[c].pais);
  if (!r) return encargosAno(e, c);
  const u = e.clubes.balancos[c]?.at(-1);
  return r.taxa * (r.rubricas.includes('premios') ? e.clubes.p37[c * N37 + P.BASE] : previstaSemVendas(e, c) - e.quotasAno(c) + (u ? receitaJogadores(u.receitas) : 0));
}

// ---------------------------------------------------------------- lançamentos da semana

/** Custos fixos de uma semana: vão para «a pagar» até ao fim do mês. Nas gravações de antes, mistura com a regra antiga (`fase37`). */
export function semanaCustos(e: Economia, c: number) {
  const s = e.clubes, x = s.p37, o = c * N37, p = e.fase37;
  if (p > 0) {
    s.lancarAdiado(c, 'operacionais', (p * x[o + P.FUNC]) / 52, P.AP_FUN, 'Funcionamento');
    s.lancarAdiado(c, 'operacionais', (p * x[o + P.COM]) / 52, P.AP_COM, 'Comercial e marketing');
  }
  const enc = encargosDaReceita(e, c) + encargosAno(e, c) / 52;
  if (p > 0) s.lancarAdiado(c, 'encargos', p * enc, P.AP_ENC);
  s.lancarAdiado(c, 'outros_salarios', ((s.emFaltaCaixa(c) ? CORTES_CRISE.staff : 1) * outrosSalariosAno(e, c)) / 52, P.AP_OUT);
}
/** Pessoal administrativo por ano, sem os cortes de crise (regra nova e, na transição, a antiga). */
export function outrosSalariosAno(e: Economia, c: number): number {
  const p = e.fase37;
  return p * e.clubes.p37[c * N37 + P.OUT] + (1 - p) * V.pessoal * e.clubes.receitaPrevista[c];
}
/** Regra antiga: percentagem de cada receita (só na transição das gravações de antes). */
export function custosAntigos(e: Economia, c: number, valor: number) {
  const q = 1 - e.fase37;
  if (q <= 0) return;
  const s = e.clubes, f = q * valor * (V.por_pais[e.w.clubes[c].pais] ?? V.padrao);
  s.lancar(c, 'operacionais', f * V.operacionais * porteAntigo(s.receitaPrevista[c]));
  s.lancar(c, 'outros_salarios', f * V.outros_salarios);
}
const porteAntigo = (receita: number) => { const [a, b] = V.porte.receita; return 1 + (V.porte.mult - 1) * Math.min(1, Math.max(0, (receita - a) / (b - a))); };

/** Custos operacionais e encargos previstos para um ano, na regra em vigor (projecção, sustentabilidade, mensagens). `cheia`: a regra nova. */
export function custosPrevistos(e: Economia, c: number, cheia = false): { funcionamento: number; comercial: number; diaDeJogo: number; outros: number; encargos: number; antigos: number } {
  const x = e.clubes.p37, o = c * N37, p = cheia ? 1 : e.fase37, r = previstaSemVendas(e, c), f = (1 - p) * r * (V.por_pais[e.w.clubes[c].pais] ?? V.padrao);
  return { funcionamento: p * x[o + P.FUNC], comercial: p * x[o + P.COM], diaDeJogo: p * x[o + P.DJ], outros: p * x[o + P.OUT] + (1 - p) * V.pessoal * e.clubes.receitaPrevista[c] + f * V.outros_salarios,
    encargos: p * encargosPrevistos(e, c), antigos: f * V.operacionais * porteAntigo(e.clubes.receitaPrevista[c]) };
}

/** Treinador e equipa técnica por ano: os salários reais ou, sem equipa gerada, a parte deles no orçamento. */
export const tecnicosAno = (e: Economia, c: number) => (e.w.motor && e.staff?.porClube[c] ? e.custoTreinador(c) + e.staff.custo(c) : Math.max(0, e.clubes.orcStaff[c] - outrosSalariosAno(e, c)));
/** Orçamento só para o treinador e a equipa técnica, com a folga para melhorar um cargo. */
export const orcTecnicos = (e: Economia, c: number) => e.clubes.orcStaff[c] - outrosSalariosAno(e, c) + STAFF.folga_fraccao * e.clubes.receitaPrevista[c];

/** Custos correntes previstos sem os salários dos jogadores, antes de haver um balanço fechado (1.ª época). */
export function correntesPrevistos(e: Economia, c: number): number {
  const q = custosPrevistos(e, c), s = e.clubes, x = s.p23, o = c * N23;
  return q.funcionamento + q.comercial + q.diaDeJogo + q.antigos + q.outros + q.encargos + tecnicosAno(e, c) + (x[o + G23.RENDA] || ESTADIO.manutencao * x[o + G23.REPOS]) + e.dividas.jurosAnuais(c) + viagensPrevistas(e, c) + bonusPrevisto(e, c);
}
/** Viagens de um ano: as da última época fechada ou, sem balanço, uma deslocação nacional por cada jogo em casa. */
export function viagensPrevistas(e: Economia, c: number): number {
  const u = e.clubes.balancos[c]?.at(-1)?.despesas.viagens;
  if (u) return u;
  const VG = CUSTOS_CLUBE.viagens, r = e.clubes.receitaPrevista[c], n = r >= VG.conforto.alto.receita ? VG.conforto.alto : r >= VG.conforto.medio.receita ? VG.conforto.medio : VG.conforto.baixo, pais = e.w.clubes[c].pais;
  return e.jogosCasaPrevistos(c) * VG.nacional * (VG.paises_grandes.includes(pais) ? VG.factor_pais_grande : 1) * n.custo * factorCustoInfra(indiceRiqueza(e.w, c));
}
/** Prémios de jogo de um ano: os da última época ou cerca de 40% dos jogos ganhos. */
export function bonusPrevisto(e: Economia, c: number): number {
  return e.clubes.balancos[c]?.at(-1)?.despesas.bonus || 0.8 * e.jogosCasaPrevistos(c) * (e.clubes.folha[c] / 52) * CUSTOS_CLUBE.bonus.vitoria.liga;
}

/** Gravações de antes do Prompt 37: o calendário começa no dia 1 do mês seguinte e os custos novos a 1 de Julho, em três passos. Até lá conta
 *  a regra antiga. Os valores novos ficam já calculados, para as previsões e para a estimativa da mensagem. Devolve se migrou. */
export function migrar37(e: Economia, dia: number): boolean {
  const s = e.clubes;
  if (e.fase37 !== undefined && s.p37?.length === s.n * N37) return false;
  const d = new Date(dia * 864e5);
  s.p37 = new Float64Array(s.n * N37); s.calendario = false;
  e.fase37 = 0; e.calendarioDesde = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 864e5; e.migracao37 = dia;
  for (let c = 0; c < s.n; c++) {
    if (e.europaUltima.size) registarEuropa(e, c, e.europaUltima.get(c) ?? 0);
    if (e.w.liga[c] < 0) continue;
    fixarCustos(e, c); encargosDaReceita(e, c);
  }
  return true;
}
