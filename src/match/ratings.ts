// Ratings de equipa a partir do onze, dos papéis e da táctica (Fase 2, Bloco B).
// Calculados uma vez por onze e guardados em cache: só se recalculam quando mudam o
// onze, os papéis, a táctica ou o entrosamento (os modificadores do jogo ficam à parte).
import { N_ATR, N_OCU } from '../config/atributos.ts';
import { ACCOES, type IdAccao, type PesosAccao } from '../config/accoes.ts';
import { pesosDensos, factorPeFraco, CacheAccoes } from './accoes.ts';
import { factorVersatilidade } from './efeitos.ts';
import { PAPEIS, IDX_PAPEL, IDX_POS, factorFamiliaridade, N_POS, N_PAPEIS } from '../config/papeis.ts';
import { RATINGS, COMPOSICAO_RATING, BOLAS_PARADAS_RATING, CONTRIBUICAO, SOMA_CONTRIBUICAO, SINERGIA_FALSO9, PENALIZACAO_PAPEL, INDICE_ATAQUE, INDICE_DEFESA, CONVERSAO_FORCA, type Rating } from '../config/ratings.ts';
import { FORMACOES, EFEITO_INSTRUCOES, type Instrucoes, type Formacao } from '../config/tacticas.ts';
import type { PlayerStore } from '../players/store.ts';

export interface Onze {
  formacao: Formacao;
  /** Papel (índice) de cada lugar. */
  papeis: number[];
  /** Jogador de cada lugar (11). */
  jogadores: number[];
  instrucoes: Instrucoes;
}

export type ValoresRatings = Record<Rating, number>;

export interface RatingsEquipa {
  r: ValoresRatings;
  /** Índices de ataque e de defesa (1–20) e a sua conversão para a escala de força da Fase 1. */
  indiceAtaque: number;
  indiceDefesa: number;
  forcaAtaque: number;
  forcaDefesa: number;
  /** Factor de cada jogador no seu lugar (familiaridade × adequação ao papel). */
  factores: number[];
}

/**
 * Pesos densos (atributos + ocultos) de cada rating, a partir das acções que o compõem (config/ratings.ts).
 * Duas partes: a das acções sem pé e a das acções com pé (passes, cruzamentos, remates), multiplicada pelo
 * factor do pé fraco do jogador — o mesmo valor que o motor detalhado e o 2D usam em cada acção.
 */
interface PesoRating { semPe: PesosEsparsos; comPe: PesosEsparsos }
/** Só os pesos positivos (atributos em `ka`/`wa`, ocultos em `ko`/`wo`), pela ordem original: a mesma soma sem percorrer os zeros. */
interface PesosEsparsos { ka: Int32Array; wa: Float64Array; ko: Int32Array; wo: Float64Array }
const esparsos = (w: ArrayLike<number>): PesosEsparsos => {
  const ks = Array.from(w, (_, k) => k).filter((k) => w[k] > 0), a = ks.filter((k) => k < N_ATR), o = ks.filter((k) => k >= N_ATR);
  return { ka: Int32Array.from(a), wa: Float64Array.from(a, (k) => w[k]), ko: Int32Array.from(o, (k) => k - N_ATR), wo: Float64Array.from(o, (k) => w[k]) };
};
const PESOS_DENSOS: Record<string, PesoRating> = Object.fromEntries(
  Object.entries(COMPOSICAO_RATING).map(([k, comp]) => {
    const semPe = new Float32Array(N_ATR + N_OCU), comPe = new Float32Array(N_ATR + N_OCU);
    const total = Object.values(comp).reduce((a, b) => a + b, 0);
    for (const [chave, p] of Object.entries(comp)) {
      const [a, lado] = chave.split('.') as [IdAccao, 'at' | 'def'];
      const def = ACCOES[a] as { ataque: PesosAccao; defesa?: PesosAccao; pe?: boolean };
      const w = pesosDensos(lado === 'at' ? def.ataque : def.defesa!);
      const alvo = lado === 'at' && def.pe ? comPe : semPe;
      for (let i = 0; i < w.length; i++) alvo[i] += (w[i] * p) / total;
    }
    return [k, { semPe: esparsos(semPe), comPe: esparsos(comPe) }];
  }),
);
const SEM_PE_BP = BOLAS_PARADAS_RATING.accoes.map((a) => esparsos(pesosDensos(ACCOES[a].ataque)));
const COM_PE_BP = BOLAS_PARADAS_RATING.accoes.map((a) => !!(ACCOES[a] as { pe?: boolean }).pe);
/** Contribuições normalizadas: todos os papéis de campo somam o mesmo (o papel distribui a influência, não a aumenta). */
const CONTRIB_NORM: Record<string, Partial<Record<Rating, number>>> = Object.fromEntries(
  Object.entries(CONTRIBUICAO).map(([id, c]) => {
    if (c.gr) return [id, c];
    const soma = Object.values(c).reduce((s, x) => s + x!, 0);
    return [id, Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v! * SOMA_CONTRIBUICAO) / soma]))];
  }),
);
const CONTRIB_IDX: Partial<Record<Rating, number>>[] = PAPEIS.map((p) => CONTRIB_NORM[p.id] ?? {});
/** Contribuição de um papel para um rating: índice do rating, nome e peso. */
type Contribuicao = readonly [number, Rating, number];
const contribuicoes = (c: Partial<Record<Rating, number>>): Contribuicao[] => (Object.entries(c) as [Rating, number][]).filter(([k]) => k !== 'bolas_paradas').map(([k, v]) => [RATINGS.indexOf(k), k, v]);
const CONTRIB_LISTA = CONTRIB_IDX.map(contribuicoes);
const INSTRUCOES = Object.entries(EFEITO_INSTRUCOES).map(([ins, ef]) => [ins as keyof Instrucoes, Object.entries(ef) as [Rating, number][]] as const);
const LISTA_ATAQUE = Object.entries(INDICE_ATAQUE) as [Rating, number][], LISTA_DEFESA = Object.entries(INDICE_DEFESA) as [Rating, number][];
const F9 = IDX_PAPEL.pl_f9;
const INTERIORES = new Set([IDX_PAPEL.mc_b2b, IDX_PAPEL.mo_che, IDX_PAPEL.mc_cri]);

/** Referência de cada rating: Σ das contribuições média das formações (com os papéis por defeito). */
const REFERENCIA: Record<Rating, number> = (() => {
  const ref = Object.fromEntries(RATINGS.map((r) => [r, 0])) as Record<Rating, number>;
  const refs = FORMACOES.filter((f) => !f.semReferencia);
  for (const f of refs) for (const l of f.lugares) for (const [k, v] of Object.entries(CONTRIB_NORM[l.papel] ?? {})) ref[k as Rating] += v! / refs.length;
  ref.gr = 1;
  return ref;
})();

function produto(st: PlayerStore, j: number, w: PesosEsparsos): number {
  const a = j * N_ATR, o = j * N_OCU;
  const { ka, wa, ko, wo } = w, atr = st.atr, ocu = st.ocu;
  let s = 0;
  for (let k = 0; k < ka.length; k++) s += wa[k] * atr[a + ka[k]];
  for (let k = 0; k < ko.length; k++) s += wo[k] * ocu[o + ko[k]];
  return s;
}

/** Pontuação (1–20) de um jogador num rating (combinação das acções). */
export function pontuacao(st: PlayerStore, j: number, rating: string): number {
  const w = PESOS_DENSOS[rating];
  return produto(st, j, w.semPe) + factorPeFraco(st, j) * produto(st, j, w.comPe);
}

/** Marcador de bolas paradas: média das acções canto e livre. */
export function pontuacaoBolasParadas(st: PlayerStore, j: number): number {
  let s = 0;
  SEM_PE_BP.forEach((w, i) => { s += produto(st, j, w) * (COM_PE_BP[i] ? factorPeFraco(st, j) : 1); });
  return s / SEM_PE_BP.length;
}

/** Factor de um jogador num lugar: familiaridade com a posição × adequação ao papel (face ao seu melhor papel na posição). */
/** Factor de rendimento por familiaridade (1–20). */
export const TAB_FAM = Float32Array.from({ length: 21 }, (_, f) => factorFamiliaridade(Math.max(1, f)));

export function factorLugar(st: PlayerStore, j: number, pos: number, papel: number): number {
  // Versatilidade (Prompt 13): a penalização por jogar fora da posição encolhe ou cresce.
  const fam = 1 - (1 - TAB_FAM[st.fam[j * N_POS + pos]]) * factorVersatilidade(st.oculto(j, 'ver'));
  const dif = (st.adeqMaxPos[j * N_POS + pos] - st.adeq[j * N_PAPEIS + papel]) / 10;
  if (dif <= 0) return fam;
  return fam * (1 - Math.min(PENALIZACAO_PAPEL.maximo, PENALIZACAO_PAPEL.por_ponto * dif));
}

/** Pontuações já feitas de cada jogador (uma por rating e, no fim, a das bolas paradas), para comparar vários planos com os mesmos
 *  jogadores. Só vale enquanto os atributos não mudam (uma escolha do onze). */
export type MemoPontuacao = Map<number, Float64Array>;

const BANCO: Float64Array[] = [];
let tomadas = 0;
/** Listas de pontuações reaproveitadas entre escolhas do onze (uma por jogador e escolha): `libertar` devolve as tomadas desde `marca`. */
export const pontuacoes = { marca: () => tomadas, libertar: (n: number) => { tomadas = n; } };
function listaPontuacao(emprestada: boolean): Float64Array {
  if (!emprestada) return new Float64Array(RATINGS.length + 1).fill(-1);
  return (BANCO[tomadas++] ??= new Float64Array(RATINGS.length + 1)).fill(-1);
}
const ZEROS = Object.fromEntries(RATINGS.map((k) => [k, 0])) as ValoresRatings;

export function calcularRatings(st: PlayerStore, onze: Onze, partilhado?: MemoPontuacao): RatingsEquipa {
  const r: ValoresRatings = { ...ZEROS }, memo: MemoPontuacao = partilhado ?? new Map();
  const factores: number[] = [];
  // Sinergia do falso 9: adequação do jogador no papel de falso 9 (se existir).
  let sinergia = 0;
  onze.papeis.forEach((p, s) => {
    if (p !== F9) return;
    const a = st.adequacao(onze.jogadores[s], F9);
    sinergia = Math.max(sinergia, Math.min(1.2, Math.max(0, (a - SINERGIA_FALSO9.adequacao_minima) / (SINERGIA_FALSO9.adequacao_referencia - SINERGIA_FALSO9.adequacao_minima))));
  });
  let maxBpa = 0;
  onze.jogadores.forEach((j, s) => {
    const papel = onze.papeis[s];
    const pos = IDX_POS[onze.formacao.lugares[s].pos];
    const f = factorLugar(st, j, pos, papel);
    factores.push(f);
    let lista = CONTRIB_LISTA[papel];
    if (sinergia > 0 && INTERIORES.has(papel)) {
      const c = { ...CONTRIB_IDX[papel] };
      c.finalizacao = (c.finalizacao ?? 0) + SINERGIA_FALSO9.finalizacao_interiores * sinergia;
      c.criacao = (c.criacao ?? 0) + SINERGIA_FALSO9.criacao_combinacao * sinergia;
      lista = contribuicoes(c);
    }
    let pt = memo.get(j);
    if (!pt) memo.set(j, (pt = listaPontuacao(!!partilhado)));
    for (const [i, k, v] of lista) { if (pt[i] < 0) pt[i] = pontuacao(st, j, k); r[k] += v * pt[i] * f; }
    if (onze.formacao.lugares[s].pos !== 'GR') { const i = RATINGS.length; if (pt[i] < 0) pt[i] = pontuacaoBolasParadas(st, j); maxBpa = Math.max(maxBpa, pt[i] * f); }
  });
  for (const k of RATINGS) if (k !== 'bolas_paradas') r[k] /= REFERENCIA[k];
  r.bolas_paradas = BOLAS_PARADAS_RATING.marcador * maxBpa + BOLAS_PARADAS_RATING.aereo * r.aereo;
  // Instruções de equipa.
  for (const [ins, efeitos] of INSTRUCOES) {
    const v = onze.instrucoes[ins];
    if (!v) continue;
    for (const [k, e] of efeitos) r[k] *= 1 + v * e;
  }
  let ia = 0, id = 0;
  for (const [k, p] of LISTA_ATAQUE) ia += p * r[k];
  for (const [k, p] of LISTA_DEFESA) id += p * r[k];
  const fa = CONVERSAO_FORCA.ataque.a + CONVERSAO_FORCA.ataque.b * ia;
  const fd = CONVERSAO_FORCA.defesa.a + CONVERSAO_FORCA.defesa.b * id;
  const media = (fa + fd) / 2;
  const k = CONVERSAO_FORCA.assimetria;
  return { r, indiceAtaque: ia, indiceDefesa: id, factores, forcaAtaque: media + k * (fa - media), forcaDefesa: media + k * (fd - media) };
}

/** Cache dos ratings por equipa: chave = formação + papéis + jogadores + instruções. Guarda os últimos planos de cada clube. */
export class CacheRatings {
  private mapa = new Map<number, Map<string, RatingsEquipa>>();
  private acc: CacheAccoes | null = null;
  calculos = 0;

  /** Valores das acções por jogador (Prompt 13, Bloco 3), limpos com os ratings. */
  accoes(st: PlayerStore): CacheAccoes {
    return (this.acc ??= new CacheAccoes(st));
  }
  pedidos = 0;

  obter(clube: number, st: PlayerStore, onze: Onze, memo?: MemoPontuacao): RatingsEquipa {
    this.pedidos++;
    const i = onze.instrucoes;
    const chave = `${onze.formacao.id}|${onze.papeis.join(',')}|${onze.jogadores.join(',')}|${i.mentalidade}${i.pressao}${i.linha}${i.largura}${i.ritmo}${i.passe ?? 0}`;
    let m = this.mapa.get(clube);
    if (!m) { m = new Map(); this.mapa.set(clube, m); }
    const c = m.get(chave);
    if (c) return c;
    this.calculos++;
    const v = calcularRatings(st, onze, memo);
    if (m.size >= 8) m.delete(m.keys().next().value!);
    m.set(chave, v);
    return v;
  }

  /** Invalida (ex.: atributos mudaram na evolução mensal). */
  limpar() {
    this.mapa.clear();
    this.acc?.limpar();
  }
}
