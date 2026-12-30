// Prompt 22: estados lentos (adeptos em 3 camadas, satisfação, sócios, lugares anuais, lista de espera, prestígio,
// estrelas, camisolas) e contratos comerciais; as receitas saem dos estados. Puro e determinístico: cada clube é um
// bloco de N_F números num Float64Array (ClubStore.p22); o motor (motorEconomico.ts) chama `passoMes` uma vez por mês
// de jogo e `fechoAno` no fecho da época. Os testes de cenário usam estas funções sobre um único clube.
import { E22, CHOQUES_22, PAIS_MACRO } from '../config/economia22.ts';
import { MACRO_22, type Macro22 } from './ligasEconomia.ts';

/** Índices dos campos de cada clube no bloco p22. */
export const F = {
  N: 0, C: 1, G: 2, N_INI: 3, C_INI: 4, G_INI: 5, BL: 6, BR: 7, BG: 8,
  SAT: 9, SAT_ANT: 10, SAT_SOMA: 11, SAT_N: 12,
  SOC: 13, SOC_K: 14, QUOTA: 15, LA: 16, FILA: 17, AVULSA0: 18, C_REF: 19, FDIV: 20, PRECO: 21, INFL: 22, ESG: 23, JOGOS: 24, OCUP_SOMA: 25,
  UNID0: 26, FANS0: 27, CAM: 28, CAM_INI: 29, EST: 30, EST_PICO: 31, EST0: 32, MKIT: 33, MFORMA: 34,
  TIT_NAC: 35, TIT_EUR: 36, POS_MED: 37, EUROPA: 38, EUROPA_ANT: 39, EUR_REF: 40, FORMA_ESP: 41,
  PRINC: 42, PRINC_FIM: 43, SEC: 44, SEC_FIM: 45, KIT: 46, KIT_FIM: 47, OUTROS: 48, F0: 49, PRINC0: 50, SEC0: 51, KIT0: 52, COM_INI: 53,
  ROY: 54, PRECO_CAM: 55, NOVO_EST: 56, BOICOTE: 57, CLAUS_DESC: 58, CLAUS_EUR: 59, RARO: 60, HOSP: 61, SOC_INI: 62, SOC_MAX: 63,
  CAM_EPOCA: 64, ROY_EPOCA: 65, EST_ALVO: 66, LA_REF: 67, LOC0: 68, TV0: 69, INICIADO: 70, CHEGOU: 71,
  REP0: 72, B_REP: 73, GLOBAL: 74, FAS_ANT: 75,
  // Prompt 35: procura média do ano 0 (corrente e de base), fracção com bilhete de época, tecto à mão, factores do bilhete
  // avulso e da hospitalidade (calibração do dia de jogo), preços em vigor e do ano anterior, venda da época, estado para a
  // próxima venda e público da época (média, melhor e pior casa).
  DEM0: 76, DEMB: 77, LAFRAC: 78, TECTO: 79, KA: 80, KH: 81, P_LA: 82, P_LA_ANT: 83, REF_LA: 84, LA_ANT: 85, SOC_ANT: 86, QUOTA_ANT: 87, QREF: 88,
  VENDA_ANO: 89, RENOV: 90, MENSAL: 91, MUDOU: 92, CLASS: 93, OCUP0: 94, OCUP_ANT: 95, PUB_N: 96, PUB_SOMA: 97, PUB_MAX: 98, PUB_MIN: 99, PUB_ANT: 100, SOC_EPOCA: 101, PUB_LOT: 102,
} as const;
export const N_F = 103;

/** Eventos (bits) devolvidos pelas actualizações; o motor regista-os e a imprensa noticia-os. */
export const EV = {
  PROTESTO: 1, BOICOTE: 2, CRISE: 4, ESGOTADAS: 8, RECORDE_SOCIOS: 16, ESTRELA_CHEGA: 32, ESTRELA_SAI: 64,
  REN_PRINCIPAL: 128, REN_SECUNDARIOS: 256, REN_EQUIPAMENTO: 512, CLAUSULA_DESCIDA: 1024, CLAUSULA_EUROPA: 2048, ESCANDALO: 4096, NOVO_ESTADIO: 8192,
} as const;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const passo = (k: number) => 1 - Math.exp(-k / 12);
const SAZ = (() => { const s = E22.camisolas.sazonalidade, t = s.reduce((a, b) => a + b, 0); return s.map((x) => x / t); })();

/** Gerador aleatório mínimo (o motor passa o seu Rng). */
export interface Aleatorio { next(): number; normal(m: number, d: number): number; int(a: number, b: number): number; chance(p: number): boolean }
const unif = (r: Aleatorio, [a, b]: readonly number[] | number[]) => a + (b - a) * r.next();

// ---------------------------------------------------------------- macro (Bloco 2)

export function macroDe(pais: string, porOmissao = 'EUR'): Macro22 {
  return MACRO_22[PAIS_MACRO[pais] ?? pais] ?? MACRO_22[porOmissao] ?? MACRO_22.EUR;
}

/** Inflação efectiva em € (fracção) do ano: 2026, 2027, 2028+; moedas fracas já vêm capadas na tabela (6% + 10% do excesso, tecto 9%). */
export function inflacao22(m: Macro22, ano: number): number {
  const v = m.infl_efetiva[clamp(ano - 2026, 0, 2)] / 100, M = E22.macro;
  return v > M.infl_base ? Math.min(M.infl_tecto, M.infl_base + M.infl_excesso * (v - M.infl_base)) : v;
}

export function crescimento22(pais: string, m: Macro22, ano: number): number {
  const esp = CHOQUES_22.crescimento[PAIS_MACRO[pais] ?? pais]?.[ano];
  if (esp !== undefined) return esp;
  return (ano <= 2026 ? m.cresc_real_2026 : m.cresc_real_27_30) / 100;
}

/** Índice de poder de compra do mercado: clamp((PIB pc / 50 000)^0,5; 0,35; 1,6). */
export function ipcMercado(m: Macro22): number {
  const M = E22.macro;
  return clamp(Math.sqrt(m.pib_pc_eur / M.ipc_ref), M.ipc_min, M.ipc_max);
}

/** m_patroc(país, ano) = m_patroc(ano−1)·(1 + infl + 0,6·cresc + choque). */
export function proximoMPatroc(anterior: number, pais: string, m: Macro22, ano: number, choque: number): number {
  return anterior * (1 + inflacao22(m, ano) + E22.macro.peso_crescimento * crescimento22(pais, m, ano) + choque);
}

// ---------------------------------------------------------------- medidas derivadas

export function fasActivos(x: Float64Array, o: number): number {
  const P = E22.camisolas.peso;
  return P.nucleo * x[o + F.N] + P.casuais * x[o + F.C] + P.globais * x[o + F.G];
}

export function sPrestigio(x: Float64Array, o: number): number {
  const P = E22.prestigio;
  return clamp(P.peso_nac * Math.min(1, x[o + F.TIT_NAC] / P.sat_nac) + P.peso_eur * Math.min(1, x[o + F.TIT_EUR] / P.sat_eur) + P.peso_pos * x[o + F.POS_MED], 0, 1);
}

export function sForma(forma: number, esperada: number): number {
  return clamp(0.5 + (0.5 * (forma - esperada)) / E22.forma.escala, 0, 1);
}

/** Preço médio realizado de uma camisola (€): (lista + authentic)·0,78, com a inflação acumulada. */
export function precoRealCamisola(x: Float64Array, o: number): number {
  const K = E22.camisolas;
  return (x[o + F.PRECO_CAM] + K.authentic_peso * K.authentic_extra) * x[o + F.INFL] * K.preco_realizado;
}

/** Royalties anuais (€) ao ritmo actual de vendas: unidades·preço realizado/0,35·royalty. */
export function royaltiesAno(x: Float64Array, o: number, unidades = x[o + F.CAM]): number {
  return (unidades * precoRealCamisola(x, o) * x[o + F.ROY]) / E22.camisolas.quota_retalho;
}

/** Receita comercial recorrente anual (€): contratos + royalties ao ritmo actual (sem bónus pontuais). */
export function comercialAno(x: Float64Array, o: number): number {
  return x[o + F.PRINC] + x[o + F.SEC] + x[o + F.KIT] + x[o + F.OUTROS] + royaltiesAno(x, o);
}

/** Tecto mundial de um contrato comercial no ano (22/12/2026): principal, secundários ou equipamento. */
export function tectoContrato(tipo: 'principal' | 'secundarios' | 'equipamento', ano: number): number {
  const T = E22.comercial.tecto;
  return T[tipo] * Math.pow(1 + T.crescimento, Math.max(0, ano - T.ano_base));
}

/** Factor de renovação dos contratos: (rep/100)^1,4·(1 + 0,35·S)·m_patroc·factor da liga (TV)·sectores. */
export function factorRenovacao(rep: number, S: number, mPatroc: number, fTV: number, sector = 1): number {
  const K = E22.comercial;
  return Math.pow(Math.max(1, rep) / 100, K.expoente_rep) * (1 + K.peso_prestigio * S) * mPatroc * fTV * sector;
}

/** Score de estrela de um jogador pelo OVR (0 abaixo de 84; máximo 0,6 a partir de 92). */
export function scoreEstrela(ovr: number): number {
  const K = E22.estrela;
  return K.maximo * Math.pow(clamp((ovr - K.ovr0) / K.amplitude, 0, 1), K.expoente);
}

/** Efeito de estrelas do plantel: a melhor + metade da segunda, com tecto (40% das camisolas numa estrela). */
export function efeitoEstrelas(ovrs: number[]): number {
  let a = 0, b = 0;
  for (const v of ovrs) { const s = scoreEstrela(v); if (s > a) { b = a; a = s; } else if (s > b) b = s; }
  return Math.min(E22.estrela.tecto, a + E22.estrela.segundo * b);
}

/** Unidades anuais de camisolas pelos estados (antes do limite anual). */
export function unidadesEstado(x: Float64Array, o: number, rep: number): number {
  const K = E22.camisolas;
  // Clubes globais: (fãs activos / ano 0)^0,8. Os outros: a base da liga pela reputação actual (interpolação geométrica
  // entre cauda, meio e topo: declive em log por ponto de reputação), com a razão limitada.
  const base = x[o + F.GLOBAL]
    ? Math.pow(Math.max(1e-6, fasActivos(x, o)) / Math.max(1e-6, x[o + F.FANS0]), K.expoente_fas)
    : clamp(Math.exp(x[o + F.B_REP] * (rep - x[o + F.REP0])), K.base_razao[0], K.base_razao[1]);
  return x[o + F.UNID0] * base * ((1 + x[o + F.EST]) / (1 + x[o + F.EST0])) * x[o + F.MKIT] * x[o + F.MFORMA];
}

/** Ocupação de um jogo (0–1). f = factores do jogo (forma, adversário, dia, importância) sobre a procura avulsa;
 *  precoRel = preço relativo ao de referência (utilizador × índice real); os lugares anuais são o chão. */
export function ocupacao22(x: Float64Array, o: number, capacidade: number, f: number, precoRel: number, elasticidade: number, obra: boolean | number): number {
  const K = E22.ocupacao;
  // Prompt 23: a obra passa a ser a fracção de lugares disponíveis (sectores fechados, estádio alugado); `true` = o antigo.
  const fc = typeof obra === 'number' ? obra : obra ? K.obra_capacidade : 1;
  const cap = Math.max(1, capacidade * fc);
  return clamp(procura22(x, o, { f, preco: precoRel, el: elasticidade }) / cap, K.minimo, 1);
}

/** Procura de um jogo (pessoas) antes do limite da lotação: lugares anuais + avulsa (Prompt 23: pressão de lotação). */
export function procura22(x: Float64Array, o: number, j: { f: number; preco: number; el: number }): number {
  const K = E22.ocupacao;
  const boic = x[o + F.BOICOTE] > 0 ? E22.satisfacao.boicote_assistencia : 1;
  const novo = 1 + (K.novo_estadio * x[o + F.NOVO_EST]) / K.novo_estadio_anos;
  const cRef = Math.max(1e-6, x[o + F.C_REF]);
  const avulsa = x[o + F.AVULSA0] * (x[o + F.C] / cRef) * x[o + F.FDIV] * novo * j.f * Math.pow(Math.max(0.05, j.preco), -j.el);
  return (x[o + F.LA] + avulsa) * boic;
}

/** Bisecção do parâmetro de procura de uma liga (ano 0): `media(a)` devolve a ocupação média com procura e^(a+b·z). */
export function calibrarProcura(media: (a: number) => number, alvo: number): number {
  let lo = -4, hi = 3;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (media(m) < alvo) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------- mês

export interface CtxMes {
  mes: number; ano: number; rep: number; forma: number; saude: number; estrelaAlvo: number; precoRel: number;
}

/** Um mês de jogo: satisfação, camadas, estrela, camisolas. Devolve os eventos e os royalties do mês (€). */
export function passoMes(x: Float64Array, o: number, c: CtxMes): { eventos: number; royalties: number; unidades: number } {
  const S = E22.satisfacao, L = E22.limites, K = E22.k, R = E22.reputacao;
  let ev = 0;
  // Satisfação dos adeptos.
  const sF = sForma(c.forma, x[o + F.FORMA_ESP]);
  const alvoSat = clamp(50 + S.forma * (sF - 0.5) + S.europa * x[o + F.EUROPA] - S.preco * Math.max(0, c.precoRel - 1)
    - (c.saude === 2 ? S.crise : 0) - (c.saude >= 3 ? S.administracao : 0), 0, 100);
  const sat0 = x[o + F.SAT];
  const sat = (x[o + F.SAT] = clamp(sat0 + (alvoSat - sat0) * S.mensal, 0, 100));
  x[o + F.SAT_SOMA] += sat; x[o + F.SAT_N]++;
  if (sat0 >= S.protesto && sat < S.protesto) ev |= EV.PROTESTO;
  if (x[o + F.BOICOTE] > 0) x[o + F.BOICOTE]--;
  else if (sat < S.boicote && sat0 >= S.boicote) { x[o + F.BOICOTE] = S.boicote_meses; ev |= EV.BOICOTE; }
  if (sat0 >= S.crise_adeptos && sat < S.crise_adeptos) ev |= EV.CRISE;
  // Estrelas: sobem em 1–2 meses; à saída fica metade do pico.
  const E = E22.estrela, eAnt = x[o + F.EST], alvoAnt = x[o + F.EST_ALVO];
  const alvoE = Math.max(Math.min(E.tecto, c.estrelaAlvo), E.retencao * x[o + F.EST_PICO]);
  x[o + F.EST] = eAnt + (alvoE - eAnt) * E.subida;
  x[o + F.EST_PICO] = Math.max(x[o + F.EST_PICO], x[o + F.EST]);
  x[o + F.EST_ALVO] = c.estrelaAlvo;
  if (c.estrelaAlvo - alvoAnt >= E.salto_esgotado) { ev |= EV.ESTRELA_CHEGA; x[o + F.CHEGOU] = 1; }
  if (x[o + F.EST] - eAnt >= E.salto_esgotado) ev |= EV.ESGOTADAS;
  if (alvoAnt - c.estrelaAlvo >= E.salto_esgotado) ev |= EV.ESTRELA_SAI;
  // Camadas: alvos, velocidades assimétricas e limites anuais.
  const mover = (i: number, alvo: number, k: { sobe: number; desce: number }, ini: number, lim: readonly number[]) => {
    const v = x[o + i];
    x[o + i] = clamp(v + (alvo - v) * passo(alvo > v ? k.sobe : k.desce), x[o + ini] * (1 + lim[0]), x[o + ini] * (1 + lim[1]));
  };
  mover(F.N, x[o + F.BL] * (0.9 + (0.2 * sat) / 100), K.nucleo, F.N_INI, L.nucleo);
  mover(F.C, x[o + F.BR] * (0.6 + 0.4 * sF), K.casuais, F.C_INI, L.casuais);
  const limG = c.rep >= R.gigante ? L.globais_gigante : c.rep < R.pequeno ? L.globais_pequeno : L.globais_medio;
  mover(F.G, x[o + F.BG] * (0.5 + 0.5 * sPrestigio(x, o)) * (1 + x[o + F.EST]) * (1 + 0.25 * x[o + F.EUROPA]), K.globais, F.G_INI, limG);
  // Camisolas: unidades/ano pelos estados, com o limite anual (+120% com uma superestrela, −50% na descida).
  const ini = x[o + F.CAM_INI], u = unidadesEstado(x, o, c.rep);
  const sobe = x[o + F.EST] > x[o + F.EST0] + 0.1 ? L.camisolas_estrela : L.camisolas[1];
  const desce = x[o + F.CLAUS_DESC] ? L.camisolas_descida : L.camisolas[0];
  x[o + F.CAM] = ini > 0 ? clamp(u, ini * (1 + desce), ini * (1 + sobe)) : u;
  const unidades = x[o + F.CAM] * SAZ[c.mes] * (1 + E22.camisolas.desempenho * (sF - 0.5));
  const royalties = royaltiesAno(x, o, unidades);
  x[o + F.CAM_EPOCA] += unidades; x[o + F.ROY_EPOCA] += royalties;
  return { eventos: ev, royalties, unidades };
}

// ---------------------------------------------------------------- ano

export interface CtxAno {
  /** Ano da época que fecha (2026 = 2026/27). */
  ano: number; rep: number; capacidade: number;
  campeao: boolean; europa: number; tituloEuropeu: number; finalEuropeia: boolean; ucl: boolean;
  desceu: boolean; subiu: boolean; posScore: number; crise: boolean;
  /** Mercado de patrocínio do país (renovações), choque de renovação do ano, factor da liga (TV) e dos sectores. */
  mPatroc: number; choqueRenovacao: number; fTV: number; sector: number; inflacao: number;
  /** Clube do utilizador (21/12/2026): contratos com propostas do director comercial (bits 1 principal, 2 secundários,
   *  4 equipamento: não renovam aqui) e bónus próprios do principal/equipamento (sem os bónus genéricos). */
  naoRenovar?: number; semBonusPrincipal?: boolean; semBonusKit?: boolean;
  /** Prompt 35: sócios, quotas e lugares anuais decidem-se na venda de Julho (bilhetes35.ts), não aqui. */
  vendaJulho?: boolean;
}

export interface FechoAno { eventos: number; bonus: number; renovado: { tipo: 'principal' | 'secundarios' | 'equipamento'; valor: number; anos: number }[] }

/** Dimensão da base de adeptos: aproxima-se todos os anos do que a reputação actual do clube permite (E22.base). As bases do
 *  ano 0 recompõem-se dos valores de referência guardados (C_REF, LOC0 e FANS0), por isso vale também nas gravações antigas. */
export function crescerBase(x: Float64Array, o: number, rep: number) {
  const B = E22.base, P = E22.camisolas.peso, d = rep - x[o + F.REP0];
  const c0 = x[o + F.C_REF], n0 = Math.max(0, x[o + F.LOC0] - 0.3 * c0), g0 = Math.max(0, x[o + F.FANS0] - P.nucleo * n0 - P.casuais * c0);
  if (!(c0 > 0) || !(x[o + F.REP0] > 0)) return;
  const andar = (i: number, ini: number, b: { declive: number; k: number }) => {
    const alvo = ini * clamp(Math.exp(b.declive * d), B.razao[0], B.razao[1]);
    x[o + i] += (alvo - x[o + i]) * b.k;
  };
  andar(F.BR, c0 / 0.8, B.casuais);
  andar(F.BL, n0 / (0.9 + (0.2 * E22.satisfacao.inicial) / 100), B.nucleo);
  // Globais: o prestígio, as estrelas e a Europa já mexem no alvo mensal; a base recompõe-se do prestígio do ano 0 (F0).
  const s0 = clamp((x[o + F.F0] / factorRenovacao(x[o + F.REP0], 0, 1, 1) - 1) / E22.comercial.peso_prestigio, 0, 1);
  andar(F.BG, g0 / ((0.5 + 0.5 * s0) * (1 + x[o + F.EST0]) * (1 + 0.25 * x[o + F.EUR_REF])), B.globais);
}

/** Fecho da época de um clube: prestígio, satisfação, sócios, lugares anuais, fila, preços, camisolas, contratos. */
export function fechoAno(x: Float64Array, o: number, c: CtxAno, rng: Aleatorio): FechoAno {
  const S = E22.satisfacao, P = E22.prestigio, Sc = E22.socios, LG = E22.lugares, Oc = E22.ocupacao, Cm = E22.comercial, Ca = E22.camisolas, L = E22.limites;
  let ev = 0, bonus = 0;
  const renovado: FechoAno['renovado'] = [];
  // Satisfação média da época (atraso de 1 ano na renovação dos sócios e dos lugares anuais).
  x[o + F.SAT_ANT] = x[o + F.SAT_N] ? x[o + F.SAT_SOMA] / x[o + F.SAT_N] : x[o + F.SAT];
  x[o + F.SAT_SOMA] = 0; x[o + F.SAT_N] = 0;
  // Prestígio.
  x[o + F.TIT_NAC] = x[o + F.TIT_NAC] * P.decai_nac + (c.campeao ? 1 : 0);
  x[o + F.TIT_EUR] = x[o + F.TIT_EUR] * P.decai_eur + c.tituloEuropeu;
  x[o + F.CLASS] = c.posScore - x[o + F.POS_MED];
  x[o + F.MUDOU] = c.desceu ? -1 : c.subiu ? 1 : 0;
  x[o + F.POS_MED] = (1 - P.media_pos) * x[o + F.POS_MED] + P.media_pos * c.posScore;
  // Choques de satisfação.
  let sat = x[o + F.SAT];
  if (c.campeao) sat += S.titulo;
  if (c.tituloEuropeu >= 1) sat += S.titulo_europeu;
  if (c.desceu) sat += S.descida;
  if (c.subiu) sat += S.subida;
  // Escândalo (raro): satisfação e contratos secundários (rescisão com multa paga ao clube).
  if (rng.chance(Cm.escandalo_prob)) {
    sat += S.escandalo;
    const corte = x[o + F.SEC] * Cm.escandalo_secundarios;
    x[o + F.SEC] -= corte; bonus += corte * Cm.escandalo_multa; ev |= EV.ESCANDALO;
  }
  x[o + F.SAT] = clamp(sat, 0, 100);
  // Camisolas da próxima época: forma (título, final/título europeu, descida) e novidade do equipamento.
  let mf = 1;
  if (c.campeao) mf = Math.max(mf, Ca.forma.titulo);
  if (c.finalEuropeia) mf = Math.max(mf, Ca.forma.final_europeia);
  if (c.tituloEuropeu >= 1) mf = Math.max(mf, Ca.forma.titulo_europeu);
  if (c.desceu) mf = unif(rng, Ca.forma.descida);
  x[o + F.MFORMA] = mf;
  x[o + F.MKIT] = unif(rng, Ca.kit) * (rng.chance(Ca.retro_prob) ? unif(rng, Ca.retro) : 1);
  // Europa: presença da época que acabou (alvo dos globais na época seguinte).
  x[o + F.EUROPA_ANT] = x[o + F.EUROPA];
  x[o + F.EUROPA] = c.europa;
  if (c.vendaJulho) x[o + F.QREF] *= 1 + c.inflacao;
  else {
    // Sócios: renovação pela satisfação da época (atraso), adesões para o alvo, quota indexada à inflação.
    const renov = clamp(Sc.renovacao + (Sc.renovacao_satisf * (x[o + F.SAT_ANT] - 50)) / 50 - (c.crise ? Sc.crise : 0), 0.75, 0.99);
    const local = x[o + F.N] + 0.3 * x[o + F.C];
    const alvoSoc = x[o + F.SOC_K] * local;
    const soc0 = x[o + F.SOC];
    let soc = soc0 * renov + (1 - Sc.renovacao) * alvoSoc + Sc.adesao * Math.max(0, alvoSoc - soc0 * renov - (1 - Sc.renovacao) * alvoSoc);
    if (c.desceu) soc *= 1 - unif(rng, Sc.choque_descida);
    soc = clamp(soc, soc0 * (1 + (c.crise ? L.socios_crise : L.socios[0])), soc0 * (1 + L.socios[1]));
    x[o + F.SOC] = Math.max(0, soc);
    if (soc > x[o + F.SOC_MAX] + Sc.recorde_minimo) { if (x[o + F.SOC_MAX] > 0) ev |= EV.RECORDE_SOCIOS; x[o + F.SOC_MAX] = soc; }
    x[o + F.QUOTA] *= 1 + c.inflacao;
    // Lugares anuais (chão da ocupação; reagem com 1 ano de atraso) e lista de espera.
    const cap = Math.max(1, c.capacidade);
    const procura = x[o + F.LA] + x[o + F.AVULSA0] * (x[o + F.C] / Math.max(1e-6, x[o + F.C_REF])) * x[o + F.FDIV];
    if (procura > cap) x[o + F.FILA] += LG.fila_entrada * (procura - cap);
    x[o + F.FILA] = Math.min(cap, x[o + F.FILA] * LG.fila_decai);
    const laAlvo = Math.min(LG.tecto * cap, x[o + F.LA_REF] * (local / Math.max(1e-6, x[o + F.LOC0])) * x[o + F.FDIV]);
    const renovLA = clamp(renov - (c.desceu ? LG.descida : 0), 0.6, 0.99);
    const fica = x[o + F.LA] * renovLA, gap = laAlvo - fica;
    let novos = 0;
    if (gap > 0) {
      const daFila = Math.min(x[o + F.FILA], LG.fila_uso * x[o + F.FILA]);
      novos = Math.min(gap, (1 - Sc.renovacao) * laAlvo + LG.adesao * gap + daFila);
      x[o + F.FILA] = Math.max(0, x[o + F.FILA] - Math.max(0, novos - (1 - Sc.renovacao) * laAlvo - LG.adesao * gap));
    }
    x[o + F.LA] = Math.min(cap, fica + novos);
  }
  // Preço dos bilhetes: esgotado várias semanas → sobe (máx. +8% acima da inflação); vazio → desconto.
  const jogos = x[o + F.JOGOS], fracEsg = jogos ? x[o + F.ESG] / jogos : 0, ocMed = jogos ? x[o + F.OCUP_SOMA] / jogos : 1;
  let real = 1;
  if (fracEsg >= Oc.esgotado_fraccao) real = 1 + Oc.subida_preco * Math.min(1, (fracEsg - Oc.esgotado_fraccao) / (1 - Oc.esgotado_fraccao) + 0.25);
  else if (ocMed < Oc.vazio) real = 1 - Oc.desconto;
  x[o + F.INFL] *= 1 + c.inflacao;
  x[o + F.PRECO] = Math.max(Oc.preco_min * x[o + F.INFL], x[o + F.PRECO] * (1 + c.inflacao) * real);
  if (jogos) x[o + F.OCUP_ANT] = ocMed;
  if (x[o + F.PUB_N]) x[o + F.PUB_ANT] = x[o + F.PUB_SOMA] / x[o + F.PUB_N];
  x[o + F.ESG] = 0; x[o + F.JOGOS] = 0; x[o + F.OCUP_SOMA] = 0;
  x[o + F.PUB_N] = x[o + F.PUB_SOMA] = x[o + F.PUB_MAX] = x[o + F.PUB_MIN] = x[o + F.PUB_LOT] = 0;
  // Descida/subida: procura avulsa (mediana −22% → ocupação ≈ −12%: os lugares anuais reagem com 1 ano de atraso).
  if (c.desceu) x[o + F.FDIV] *= clamp(Math.exp(rng.normal(Math.log(Oc.descida.mediana), Oc.descida.desvio)), Oc.descida.min, Oc.descida.max);
  if (c.subiu) x[o + F.FDIV] = Math.min(Oc.subida_max, x[o + F.FDIV] * unif(rng, Oc.subida));
  if (x[o + F.NOVO_EST] > 0) x[o + F.NOVO_EST]--;
  x[o + F.EST_PICO] *= 1 - E22.estrela.decai_pico;
  // Contratos: cláusulas, bónus, renovações (valor fixado na renovação), indexação e limite anual.
  const comIni = x[o + F.COM_INI];
  if (c.desceu) {
    x[o + F.PRINC] *= 1 - unif(rng, Cm.descida);
    x[o + F.KIT] *= 1 - unif(rng, Cm.descida);
    x[o + F.SEC] *= 1 - Cm.descida_secundarios;
    x[o + F.CLAUS_DESC] = 1; ev |= EV.CLAUSULA_DESCIDA;
  }
  if (c.subiu) x[o + F.CLAUS_DESC] = 0;
  if (x[o + F.EUROPA_ANT] > 0 && c.europa === 0 && !x[o + F.CLAUS_EUR] && !c.desceu) { x[o + F.PRINC] *= 1 - Cm.sem_europa; x[o + F.CLAUS_EUR] = 1; ev |= EV.CLAUSULA_EUROPA; }
  if (c.ucl && !c.semBonusPrincipal) bonus += x[o + F.PRINC] * unif(rng, Cm.champions);
  if (c.campeao && !c.semBonusPrincipal) bonus += x[o + F.PRINC] * unif(rng, Cm.titulo);
  if ((c.campeao || c.ucl || c.tituloEuropeu >= 1) && !c.semBonusKit) bonus += x[o + F.KIT] * unif(rng, Cm.kit_exito);
  const fr = factorRenovacao(c.rep, sPrestigio(x, o), c.mPatroc * (1 + c.choqueRenovacao), c.fTV, c.sector) / Math.max(1e-9, x[o + F.F0]);
  const ruido = () => Math.exp(rng.normal(0, Cm.ruido));
  const renovados: number[] = [];
  if (x[o + F.PRINC_FIM] <= c.ano && !((c.naoRenovar ?? 0) & 1)) {
    const anos = rng.int(Cm.anos_principal[0], Cm.anos_principal[1]);
    x[o + F.PRINC] = Math.min(tectoContrato('principal', c.ano + 1), x[o + F.PRINC0] * fr * ruido()); x[o + F.PRINC_FIM] = c.ano + anos; x[o + F.CLAUS_EUR] = 0; x[o + F.CLAUS_DESC] = 0;
    renovados.push(F.PRINC); renovado.push({ tipo: 'principal', valor: 0, anos }); ev |= EV.REN_PRINCIPAL;
  }
  if (x[o + F.SEC_FIM] <= c.ano && !((c.naoRenovar ?? 0) & 2)) {
    const anos = rng.int(Cm.anos_secundarios[0], Cm.anos_secundarios[1]);
    x[o + F.SEC] = Math.min(tectoContrato('secundarios', c.ano + 1), x[o + F.SEC0] * fr * ruido()); x[o + F.SEC_FIM] = c.ano + anos;
    renovados.push(F.SEC); renovado.push({ tipo: 'secundarios', valor: 0, anos }); ev |= EV.REN_SECUNDARIOS;
  }
  if (x[o + F.KIT_FIM] <= c.ano && !((c.naoRenovar ?? 0) & 4)) {
    const anos = rng.int(Cm.anos_equipamento[0], Cm.anos_equipamento[1]);
    const vendas = Math.sqrt(Math.max(0.05, x[o + F.CAM]) / Math.max(1, x[o + F.UNID0]));
    x[o + F.KIT] = Math.min(tectoContrato('equipamento', c.ano + 1), x[o + F.KIT0] * Math.sqrt(fr) * vendas * ruido()); x[o + F.KIT_FIM] = c.ano + anos;
    renovados.push(F.KIT); renovado.push({ tipo: 'equipamento', valor: 0, anos }); ev |= EV.REN_EQUIPAMENTO;
  }
  // Outros (museu, tours, digital, naming): inflação e os fãs activos (elasticidade 0,5) — sem contrato fixo.
  const fas = fasActivos(x, o);
  x[o + F.OUTROS] *= (1 + c.inflacao) * (x[o + F.FAS_ANT] > 0 ? Math.pow(fas / x[o + F.FAS_ANT], Cm.outros_fas) : 1);
  x[o + F.FAS_ANT] = fas;
  // Camisolas da próxima época (início do limite anual).
  x[o + F.CAM] = Math.max(0, x[o + F.CAM_INI] > 0 ? clamp(unidadesEstado(x, o, c.rep), x[o + F.CAM_INI] * (1 + (c.desceu ? L.camisolas_descida : L.camisolas[0])), x[o + F.CAM_INI] * (1 + L.camisolas[1])) : unidadesEstado(x, o, c.rep));
  // Limite anual da receita comercial (+25% / −20%; −30% na descida), excepto um evento raro em 5 anos.
  if (comIni > 0) {
    const tot = comercialAno(x, o);
    const hi = comIni * (1 + L.comercial[1]), lo = comIni * (1 + (c.desceu ? L.comercial_descida : L.comercial[0]));
    const fixo = x[o + F.OUTROS] + royaltiesAno(x, o);
    // Só se mexe nos contratos renovados agora (a meio do contrato o valor não muda; as royalties têm o limite das camisolas).
    const mex = renovados;
    const parte = mex.reduce((a, i) => a + x[o + i], 0);
    // Evento raro (ex.: Messi no Inter Miami): chegada de uma superestrela na época, uma vez em 5 anos.
    const raro = x[o + F.CHEGOU] > 0 && c.ano - x[o + F.RARO] >= L.raro_anos;
    let alvo = tot;
    if (tot > hi && !raro) alvo = hi; else if (tot < lo) alvo = lo;
    if (tot > hi && raro) x[o + F.RARO] = c.ano;
    if (alvo !== tot && parte > 0) {
      const k = Math.max(0, (alvo - fixo - (x[o + F.PRINC] + x[o + F.SEC] + x[o + F.KIT] - parte)) / parte);
      for (const i of mex) x[o + i] *= k;
    }
  }
  for (const r of renovado) r.valor = x[o + (r.tipo === 'principal' ? F.PRINC : r.tipo === 'secundarios' ? F.SEC : F.KIT)];
  crescerBase(x, o, c.rep);
  // Início da época seguinte (limites anuais).
  x[o + F.N_INI] = x[o + F.N]; x[o + F.C_INI] = x[o + F.C]; x[o + F.G_INI] = x[o + F.G];
  x[o + F.CAM_INI] = x[o + F.CAM]; if (!c.vendaJulho) x[o + F.SOC_INI] = x[o + F.SOC];
  x[o + F.COM_INI] = comercialAno(x, o);
  x[o + F.CAM_EPOCA] = 0; x[o + F.ROY_EPOCA] = 0; x[o + F.CHEGOU] = 0;
  return { eventos: ev, bonus, renovado };
}
