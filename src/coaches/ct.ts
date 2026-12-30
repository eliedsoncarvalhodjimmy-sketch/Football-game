// Conhecimento Táctico (CT) do treinador por fase (docs/tactics/estilos, secção 0.2). O atributo `tactica` que já existia
// passa a ser a média dos 7 valores (decisão do utilizador). Os treinadores sem os 7 guardados (todos os gerados e os saves
// antigos) recebem-nos de forma determinística a partir do id, à volta do `tactica`, sem mexer em nenhuma semente do mundo.
import { Rng } from '../core/rng.ts';
import { CT, CT_MINIMO, FASES_CT } from '../config/match2d/ct.ts';
import type { IdEstilo } from '../config/estilos.ts';
import { CT_ATRIBUTOS as CA } from '../config/staffEfeitos.ts';
import type { AtributoFM } from '../config/staffOvr.ts';
import type { Fase } from '../engine/match2d/tipos.ts';
import type { World } from '../engine/world.ts';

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

/** Os mesmos 7 valores subidos ou descidos por igual até a média ser `m`. */
export function comMedia(ct: CtFases, m: number): CtFases {
  const v = FASES_CT.map((f) => ct[f]);
  for (let k = 0, falta = Math.round(m * v.length - v.reduce((s, x) => s + x, 0)); falta && k < 200; k++) { const i = k % v.length, d = Math.sign(falta); if (v[i] + d >= 1 && v[i] + d <= 20) { v[i] += d; falta -= d; } }
  return Object.fromEntries(FASES_CT.map((f, i) => [f, v[i]])) as CtFases;
}

// ---------------------------------------------------------------- CT pelos atributos da ficha (Prompt 31, 3.1)

/** O que a pessoa sabe em cada fase, sem estilo: 60% conhecimento táctico e treino táctico, 40% os atributos da fase. */
export function saberPorFase(a: (id: AtributoFM) => number): CtFases {
  const med = (l: readonly AtributoFM[]) => { let s = 0; for (const x of l) s += a(x); return s / l.length; };
  const geral = med(CA.geral), r = {} as CtFases;
  for (const f of FASES_CT) r[f] = CA.peso_geral * geral + CA.peso_fase * med(CA.fase[f]);
  return r;
}
/** Fase-chave de um estilo: a do mínimo mais alto. */
export const faseChave = (e: string): Fase | null => { const m = CT_MINIMO[e as IdEstilo]; return m ? FASES_CT.reduce((a, f) => (m[f] > m[a] ? f : a)) : null; };
/** Estilo secundário: o que melhor se serve com o que o treinador sabe (menos pontos abaixo dos mínimos; em empate, o mais exigente). */
export function estiloSecundario(saber: CtFases, principal: string): IdEstilo {
  const falta = (e: IdEstilo) => FASES_CT.reduce((s, f) => s + Math.max(0, CT_MINIMO[e][f] - saber[f]), 0), exige = (e: IdEstilo) => FASES_CT.reduce((s, f) => s + CT_MINIMO[e][f], 0);
  return (Object.keys(CT_MINIMO) as IdEstilo[]).filter((e) => e !== principal).sort((a, b) => falta(a) - falta(b) || exige(b) - exige(a) || a.localeCompare(b))[0];
}
/** CT de um treinador com ficha a jogar num estilo (o dele, se não se disser). `adjunto`: o melhor adjunto cobre uma parte
 *  da diferença nas fases em que é melhor. Os valores editados à mão ganham sempre (fase a fase). */
export function ctDaFicha(w: World, t: TreinadorCt, adjunto: string | null = null, estilo: string = t.perfil): CtFases {
  if (t.ct && FASES_CT.every((f) => typeof t.ct![f] === 'number')) return t.ct as CtFases;
  const F = w.fichas, i = F?.linha(t.id) ?? -1;
  if (i < 0) return ctTreinador(t);
  const saber = saberPorFase((a) => F.a(i, a)), chave = faseChave(estilo), k = adjunto ? F.linha(adjunto) : -1, adj = k >= 0 ? saberPorFase((a) => F.a(k, a)) : null;
  const mais = estilo === t.perfil ? CA.principal : estilo === estiloSecundario(saber, t.perfil) ? CA.secundario : 0;
  return Object.fromEntries(FASES_CT.map((f) => {
    if (typeof t.ct?.[f] === 'number') return [f, t.ct[f]!];
    const v = saber[f] + (mais === CA.principal && f === chave ? CA.chave : mais);
    return [f, lim(Math.round(adj && adj[f] > v ? v + CA.adjunto * (adj[f] - v) : v))];
  })) as CtFases;
}
