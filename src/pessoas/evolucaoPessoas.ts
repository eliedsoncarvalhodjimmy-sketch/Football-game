// Evolução rara dos atributos e da reputação de treinadores, seleccionadores e staff, no fecho da época (26/12/2026).
// Geradores próprios (Rng.de): não mudam a sequência do resto do mundo.
import { EVOLUCAO_PESSOAS as EV } from '../config/evolucaoPessoas.ts';
import { NOME_ATRIBUTO_TREINADOR } from '../config/treinadores.ts';
import { ATRIBUTOS_STAFF } from '../config/cargos.ts';
import type { Rng } from '../core/rng.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const limitar = (s: number) => clamp(s, -EV.limite, EV.limite);

/** Prob. de subir e de descer numa época com o desempenho `s` (−8 a +8). */
export function probabilidades(s: number, idade: number): { sobe: number; desce: number } {
  return {
    sobe: (EV.base + EV.por_ponto * Math.max(0, s)) * (idade <= EV.idade_aprende ? EV.factor_aprende : 1),
    desce: EV.base + EV.por_ponto * Math.max(0, -s) + (idade >= EV.idade_declinio ? EV.declinio : 0),
  };
}

/** Muda (raramente) os atributos conforme o desempenho. Devolve o que mudou (vazio: nada). */
export function evoluirAtributos<K extends string>(atr: Partial<Record<K, number>>, s: number, idade: number, rng: Rng): [K, number][] {
  const p = probabilidades(limitar(s), idade), u = rng.next();
  const d = u < p.sobe ? 1 : u < p.sobe + p.desce ? -1 : 0;
  if (!d) return [];
  const ks = (Object.keys(atr) as K[]).filter((k) => typeof atr[k] === 'number');
  for (let i = ks.length - 1; i > 0; i--) { const o = rng.int(0, i); [ks[i], ks[o]] = [ks[o], ks[i]]; }
  const n = rng.chance(EV.prob_varios) ? Math.ceil(ks.length / 2) : 1, out: [K, number][] = [];
  for (const k of ks) {
    if (out.length >= n) break;
    const v = atr[k]!, novo = clamp(v + d, 1, 20);
    if (novo === v || (d > 0 && v >= EV.atributo_alto && !rng.chance(EV.prob_atributo_alto))) continue;
    atr[k] = novo; out.push([k, d]);
  }
  return out;
}

/** Reputação depois da época: a variação `d` já limitada; perto do topo sobe mais devagar. */
export function novaReputacao(rep: number, d: number): number {
  return clamp(Math.round(rep + (d > 0 ? d * Math.min(1, (100 - rep) / EV.reputacao_escala) : d)), 1, 100);
}

const nomes: Record<string, string> = { ...ATRIBUTOS_STAFF, ...NOME_ATRIBUTO_TREINADOR };
/** "Treino +1, Motivação +1" */
export const textoEvolucao = (m: [string, number][]) => m.map(([k, d]) => `${nomes[k] ?? k} ${d > 0 ? '+' : '−'}1`).join(', ');
