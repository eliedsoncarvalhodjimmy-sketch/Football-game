// Conhecimento Táctico (CT) do treinador por fase (docs/tactics/estilos, secção 0.2). O atributo `tactica` que já existia
// passa a ser a média dos 7 valores (decisão do utilizador). Os treinadores sem os 7 guardados (todos os gerados e os saves
// antigos) recebem-nos de forma determinística a partir do id, à volta do `tactica`, sem mexer em nenhuma semente do mundo.
import { Rng } from '../core/rng.ts';
import { CT, CT_MINIMO, FASES_CT } from '../config/match2d/ct.ts';
import type { IdEstilo } from '../config/estilos.ts';
import type { Fase } from '../engine/match2d/tipos.ts';

export type CtFases = Record<Fase, number>;
interface TreinadorCt { id: string; perfil: string; atributos: { tactica: number }; ct?: Partial<CtFases> }

const lim = (x: number) => Math.max(1, Math.min(20, x));
const semente = (id: string) => { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; };

/** Os 7 valores de CT do treinador (guardados, ou derivados do id e do Conhecimento táctico). */
export function ctTreinador(t: TreinadorCt): CtFases {
  if (t.ct && FASES_CT.every((f) => typeof t.ct![f] === 'number')) return t.ct as CtFases;
  const rng = Rng.de(semente(t.id), 'ct');
  const mins = CT_MINIMO[t.perfil as IdEstilo];
  // A fase-chave do estilo do treinador (o mínimo mais alto) é a que ele mais trabalhou.
  const chave = mins ? FASES_CT.reduce((a, f) => (mins[f] > mins[a] ? f : a)) : null;
  const bruto = FASES_CT.map((f) => rng.normal(0, CT.desvio_derivado) + (f === chave ? CT.bonus_chave : 0));
  const media = bruto.reduce((s, x) => s + x, 0) / bruto.length;
  // Re-centra para a média bater com o atributo; depois arredonda e corrige o arredondamento numa fase.
  const v = bruto.map((x) => lim(Math.round(t.atributos.tactica + x - media)));
  for (let k = 0; k < 20; k++) {
    const dif = t.atributos.tactica * v.length - v.reduce((s, x) => s + x, 0);
    if (Math.abs(dif) < 1) break;
    const i = k % v.length, n = lim(v[i] + Math.sign(dif));
    v[i] = n;
  }
  return Object.fromEntries(FASES_CT.map((f, i) => [f, v[i]])) as CtFases;
}

/** Conhecimento táctico (o atributo `tactica`) = média dos 7 valores. */
export const mediaCt = (ct: CtFases) => FASES_CT.reduce((s, f) => s + ct[f], 0) / FASES_CT.length;
