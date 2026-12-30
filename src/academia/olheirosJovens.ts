// Prompt 36 (núcleo puro): como nasce um relatório de jovens. A mesma função serve o clube do utilizador e os da IA:
// quantos jovens o olheiro vê (nível, familiaridade, departamento), com que erro, e quem entra no relatório (os melhores
// pelo potencial PERCEBIDO, acima da mediana dos sub-18 do clube). Nunca cria jovens: escolhe na lista que recebe.
import type { Rng } from '../core/rng.ts';
import S from '../config/juventude/scouting_jovens.json';
import { ruidoPercebido, type PaisJuv } from './classeNacional.ts';
import { precisaoScout } from '../economia/infra23.ts';

export const CFG36 = S;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Interpolação linear por nós [x, y] (constante fora deles). */
export function porNos(nos: readonly (readonly number[])[], x: number): number {
  if (x <= nos[0][0]) return nos[0][1];
  for (let i = 1; i < nos.length; i++) if (x <= nos[i][0]) { const [a, p] = nos[i - 1], [b, q] = nos[i]; return p + ((q - p) * (x - a)) / (b - a); }
  return nos[nos.length - 1][1];
}

/** Futebol organizado do país (0–1): clubes no jogo e índice de qualidade juvenil. */
export function organizacao(p: PaisJuv, clubes: number): number {
  const O = S.livres.organizacao;
  return clamp(O.liga * Math.min(1, clubes / O.clubes_referencia) + (O.indice * p.qualidade) / 100, 0, 1);
}
/** Fracção sem clube do jogo (secção 4), com ±20% pela organização do país. */
export function fraccaoLivre(pa: number, org: number): number {
  return clamp(porNos(S.livres.nos, pa) * (1 + S.livres.variacao_organizacao * (1 - 2 * org)), 0, 0.95);
}

export interface Olheiro36 {
  /** Média de avaliar capacidade e potencial (1–20). */
  nivel: number;
  /** Familiaridade com o país (0–1). */
  fam: number;
  /** Departamento de Scouting (1–10) e a sua cobertura (0–1). */
  dep: number;
  cob: number;
}
/** F (0–1): 0,40 nível + 0,30 familiaridade + 0,30 departamento. */
export function qualidadeObservacao(o: Olheiro36): number {
  const P = S.observados.pesos;
  return P.nivel * clamp(o.nivel / 20, 0, 1) + P.familiaridade * clamp(o.fam, 0, 1) + P.departamento * clamp(o.dep / 10, 0, 1);
}
/** Jovens observados num relatório: base + por_f × F, com o rendimento do 2.º e 3.º olheiro no mesmo país, torneio e filtro. */
export function observados(o: Olheiro36, x: { ordem?: number; torneio?: boolean; filtro?: boolean } = {}): number {
  const O = S.observados, rend = !x.ordem ? 1 : x.ordem === 1 ? O.segundo_olheiro : O.terceiro_olheiro;
  return Math.max(1, Math.round((O.base + O.por_f * qualidadeObservacao(o)) * rend * (x.torneio ? O.torneio : 1) * (x.filtro ? O.com_filtro : 1)));
}
/** «±» do potencial percebido (fórmula de precisão dos Prompts 23 e 31): ~4 na melhor estrutura, ~11 na pior. */
export function erroPercebido(o: Olheiro36): number { return ruidoPercebido(precisaoScout(o.nivel, o.cob, o.fam, true)); }
export const sigmaPercebido = (o: Olheiro36) => S.erro.sigma_por_ruido * erroPercebido(o);

/** Familiaridade depois de `meses` de trabalho no país, a partir da inicial. */
export function subirFamiliaridade(f: number, adaptabilidade: number, meses = 1): number {
  const K = S.familiaridade, [a, b] = K.por_adaptabilidade;
  return clamp(f + (((1 - K.inicio) / K.meses_ate_1) * (a + (b * clamp(adaptabilidade, 1, 20)) / 20) * meses) / (a + b * 0.5), 0, 1);
}

/** Observa `n` jovens ao acaso de `pool` (índices; troca-os para a cabeça da lista) e devolve quantos. */
export function amostrar(pool: Int32Array | number[], tam: number, n: number, rng: Rng): number {
  const k = Math.min(n, tam);
  for (let i = 0; i < k; i++) { const j = rng.int(i, tam - 1), t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  return k;
}
export interface Escolhido { i: number; vista: number }
/** Os melhores observados pelo potencial percebido, acima da fasquia (mediana dos sub-18), até `max`. */
export function escolher(pool: Int32Array | number[], k: number, paDe: (i: number) => number, sigma: number, fasquia: number, max: number, rng: Rng): Escolhido[] {
  const out: Escolhido[] = [];
  for (let q = 0; q < k; q++) { const i = pool[q], vista = paDe(i) + rng.normal(0, sigma); if (vista > fasquia) out.push({ i, vista }); }
  return out.sort((a, b) => b.vista - a.vista || a.i - b.i).slice(0, max);
}

export interface FactoresAceitar { campos: number; residencia: number; reputacao: number; caminho: number; minutos: number; salario: number; /** 0 = na terra; 1 = noutro continente. */ distancia: number }
/** Hipótese de o jovem aceitar (secção 5.4): tudo fraco 25–45%, tudo forte 75–90%; a residência pesa mais para quem vem de longe. */
export function probAceitar(f: FactoresAceitar, rivais = 0): number {
  const A = S.aceitar, P = A.pesos, c = (x: number) => clamp(x, 0, 1);
  const longe = c(f.distancia), pr = P.residencia * (0.5 + longe), total = P.campos + pr + P.reputacao + P.caminho + P.minutos + P.salario + P.distancia;
  const s = (P.campos * c(f.campos) + pr * c(f.residencia) + P.reputacao * c(f.reputacao) + P.caminho * c(f.caminho) + P.minutos * c(f.minutos) + P.salario * c(f.salario) + P.distancia * (1 - longe)) / total;
  return clamp((A.base + A.escala * s) * Math.pow(1 - A.rival, Math.min(3, rivais)), A.min, A.max);
}

// ---------------------------------------------------------------- captação mensal (IA), por país

/** Um relatório de um clube da IA num país, num mês. */
export interface PedidoIA { c: number; n: number; sigma: number; fasquia: number; /** Fasquia para avançar (a da captação de Junho e a mediana). */ avanca: number; aceita: number; atraccao: number }
/** Os relatórios de um mês num país: devolve quem assina (índice do jovem → clube) e quem viu cada um dos `seguidos`. */
export function mesPais(pool: Int32Array, tam: number, paDe: (i: number) => number, pedidos: PedidoIA[], rng: Rng, seguidos?: Set<number>): { assinam: Map<number, number>; viram: Map<number, number[]> } {
  const assinam = new Map<number, number>(), viram = new Map<number, number[]>(), pr = new Map<number, PedidoIA[]>(), I = S.ia;
  for (const p of pedidos) {
    if (tam < 1) break;
    const esc = escolher(pool, amostrar(pool, tam, p.n, rng), paDe, p.sigma, p.fasquia, S.relatorio.livres_max, rng);
    if (seguidos) for (const e of esc) if (seguidos.has(e.i)) (viram.get(e.i) ?? viram.set(e.i, []).get(e.i)!).push(p.c);
    const b = esc[0];
    if (!b || b.vista < p.avanca || !rng.chance(I.prob_avancar + I.prob_por_ponto * Math.max(0, b.vista - I.prob_a_partir))) continue;
    (pr.get(b.i) ?? pr.set(b.i, []).get(b.i)!).push(p);
  }
  // O jovem com vários clubes atrás compara: o mais atraente primeiro; se o recusa, ouve o seguinte.
  for (const [i, ps] of [...pr].sort((a, b) => a[0] - b[0])) {
    ps.sort((a, b) => b.atraccao - a.atraccao || a.c - b.c);
    for (const p of ps.slice(0, I.tentativas)) if (rng.chance(p.aceita)) { assinam.set(i, p.c); break; }
  }
  return { assinam, viram };
}
