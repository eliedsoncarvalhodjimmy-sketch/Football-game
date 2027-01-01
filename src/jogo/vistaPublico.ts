// Prompt 35: público dos jogos para os ecrãs (resultado, previsão, receita do jogo em casa) e as médias por clube.
import type { World } from '../engine/world.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { F, N_F } from '../economia/adeptos22.ts';
import { custoDoJogo } from '../economia/custos37.ts';
import { partesJogo } from '../economia/bilhetes35Motor.ts';
import { previsaoPublico, publicoDoJogo, tipoDoJogo } from '../economia/publicoJogo.ts';

/** [bilhetes, lotação desse dia]; 0 bilhetes = porta fechada. */
export type Pub = [number, number];
export interface PublicoVista {
  pub: Pub | null; portaFechada: boolean;
  /** Antes do jogo: o intervalo do director comercial. */
  previsao: Pub | null; lotacao: number;
  /** Jogo em casa do utilizador: receita do dia (os titulares do bilhete de época já pagaram em Julho). */
  receita: { avulsos: number; hospitalidade: number; /** Custo do dia de jogo (Prompt 37); nulo nos jogos de antes. */ custo: number | null } | null;
}

export function publicoVista(w: World, t: Temporada, j: JogoR, c: number): PublicoVista | null {
  const p = publicoDoJogo(w, t, j);
  if (!p) return null;
  const chave = `${t.ano}|${j.comp}|${j.ronda}|${j.casa}|${j.fora}`;
  if (!j.r) return { pub: null, portaFechada: p.portaFechada, previsao: previsaoPublico(w, p, chave), lotacao: p.lotacao, receita: null };
  const e = w.economia!, meu = j.casa === c && !j.neutro;
  const q: (number | undefined)[] | null = meu ? j.rec ?? ((r) => [r.avulsos, r.hospitalidade, ...(e.fase37 > 0 ? [e.fase37 * custoDoJogo(e, j, p.total, p.lotacao, r.hospitalidade)] : [])])(partesJogo(e, c, tipoDoJogo(t, j.comp) as 'liga', p.total, p.titulares)) : null;
  return { pub: [p.total, p.lotacao], portaFechada: p.portaFechada, previsao: null, lotacao: p.lotacao, receita: q ? { avulsos: Math.round(q[0]!), hospitalidade: Math.round(q[1]!), custo: q[2] ? Math.round(q[2]) : null } : null };
}

export interface PublicoClube { id: string; clube: string; cores: [string, string]; meu: boolean; jogos: number; media: number | null; ocupacao: number | null; melhor: number | null; pior: number | null; anterior: number | null; titulares: number }
/** Público do clube nos jogos em casa da liga desta época (a semana em curso entra quando fecha). */
export function publicoClube(w: World, c: number, meu = false): PublicoClube | null {
  const e = w.economia;
  if (!e || c < 0 || c >= e.clubes.n) return null;
  const x = e.clubes.p22, o = c * N_F, n = x[o + F.PUB_N];
  return { id: w.clubes[c].id, clube: w.clubes[c].nome, cores: w.clubes[c].cores, meu, jogos: n, media: n ? Math.round(x[o + F.PUB_SOMA] / n) : null, ocupacao: n ? Math.round((100 * x[o + F.PUB_SOMA]) / Math.max(1, x[o + F.PUB_LOT])) : null,
    melhor: n ? Math.round(x[o + F.PUB_MAX]) : null, pior: n ? Math.round(x[o + F.PUB_MIN]) : null, anterior: x[o + F.PUB_ANT] ? Math.round(x[o + F.PUB_ANT]) : null, titulares: Math.round(x[o + F.LA]) };
}
