// Prompt 37, secção 8: os clubes da IA olham para as contas do ano antes de faltar o dinheiro. Se o que gastam por ano passa do que recebem
// e a caixa (com o que ainda conseguem do dono e do banco) não chega para muito tempo, compram menos, renovam menos suplentes e põem à venda
// quem pesa na folha, como já faziam quando a crise chegava. O clube do utilizador nunca é tocado.
import type { Economia } from './motorEconomico.ts';
import { APERTO37 as K } from '../config/custos37.ts';
import { correntesPrevistos, previstaSemVendas } from './custos37.ts';
import { folgaFinanciamento } from '../club/financas.ts';
import { N37, P } from './p37.ts';

/** Quanto falta por ano para fechar as contas, com a folha de hoje e metade das vendas da última época (0 = fecham). */
export function deficePrevisto(e: Economia, c: number): number {
  if (e.w.liga[c] < 0 || c === e.w.motor?.clubeUtilizador) return 0;
  const R = previstaSemVendas(e, c);
  return Math.max(0, e.clubes.folha[c] + correntesPrevistos(e, c) - R - K.conta_vendas * Math.max(0, e.clubes.receitaPrevista[c] - R));
}

/** 0 = as contas fecham ou há folga; 1 = aperto à vista; 2 = o dinheiro acaba em menos de `anos[0]` anos. */
export function apertoPrevisto(e: Economia, c: number, defice = deficePrevisto(e, c)): number {
  const R = previstaSemVendas(e, c);
  if (R <= 0 || defice < K.defice_minimo * R) return 0;
  const anos = Math.max(0, e.clubes.caixa[c] + folgaFinanciamento(e, c)) / defice;
  return anos < K.anos[0] ? 2 : anos < K.anos[1] ? 1 : 0;
}

/** Uma vez por mês, com a saúde do clube. */
export function actualizarAperto(e: Economia, c: number) {
  const x = e.clubes.p37, o = c * N37, d = deficePrevisto(e, c);
  x[o + P.DEFICE] = d; x[o + P.APERTO] = d > 0 ? apertoPrevisto(e, c, d) : 0;
}

export const aperto = (e: Economia, c: number) => e.clubes.p37[c * N37 + P.APERTO];
/** O que a IA guarda para fechar as contas do ano antes de gastar em jogadores ou obras. */
export const reservaDefice = (e: Economia, c: number) => K.reserva * e.clubes.p37[c * N37 + P.DEFICE];
/** Saúde com que a IA planeia compras e plantel: a de hoje ou a que se adivinha, a pior das duas. */
export const saudePlano = (e: Economia, c: number) => Math.min(3, Math.max(e.clubes.saude[c], K.saude[aperto(e, c)]));
