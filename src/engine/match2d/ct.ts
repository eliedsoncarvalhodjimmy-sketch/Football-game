// Conhecimento Táctico do treinador no motor (docs/tactics/estilos, secção 0.4): abaixo do mínimo da fase, a fase degrada
// em proporção — os parâmetros do estilo misturam-se com o neutro, as posições sem bola ganham erro (a linha perde
// sincronia) e a equipa demora mais a reconhecer a mudança de fase (Motor2D.mudarFase).
import { CT, CT_MINIMO } from '../../config/match2d/ct.ts';
import { ESTILOS_2D, type Estilo2D, type ParametrosEstilo } from '../../config/match2d/estilos.ts';
import { sorteiosDeslize } from '../decision/rng.ts';
import type { EstadoEquipa, Fase, Jogador2D, V2 } from './tipos.ts';
import { grupo } from './jogadas.ts';
import { TICK_S } from '../../config/match2d/fisica.ts';

/** Défice (0–1) de CT na fase: 0 sem CT dado, no neutro ou com CT ≥ mínimo. */
export function deficeCt(estilo: Estilo2D, ct: Partial<Record<Fase, number>> | undefined, fase: Fase): number {
  if (!ct || estilo === 'neutro') return 0;
  const min = CT_MINIMO[estilo][fase], v = ct[fase];
  if (v === undefined) return 0;
  return Math.max(0, Math.min(1, (min - v) / CT.escala_queda));
}

const NUM = (Object.keys(ESTILOS_2D.neutro) as (keyof ParametrosEstilo)[]).filter((k) => typeof ESTILOS_2D.neutro[k] === 'number');
const PARES = (Object.keys(ESTILOS_2D.neutro) as (keyof ParametrosEstilo)[]).filter((k) => Array.isArray(ESTILOS_2D.neutro[k]));

/** Parâmetros do estilo na fase actual, misturados com o neutro pelo défice (o estilo não desaparece: degrada). */
export function aplicarCt(eq: EstadoEquipa) {
  const P = ESTILOS_2D[eq.estilo];
  eq.defice = deficeCt(eq.estilo, eq.ct, eq.fase);
  if (eq.defice <= 0) { eq.param = P; return; }
  const N = ESTILOS_2D.neutro, w = eq.defice * CT.mistura_max, out = { ...P } as Record<string, unknown>;
  for (const k of NUM) out[k] = (P[k] as number) * (1 - w) + (N[k] as number) * w;
  for (const k of PARES) { const a = P[k] as [number, number], b = N[k] as [number, number]; out[k] = [Math.round(a[0] * (1 - w) + b[0] * w), Math.round(a[1] * (1 - w) + b[1] * w)]; }
  eq.param = out as unknown as ParametrosEstilo;
}

/** Atributos efectivos dos jogadores da equipa (guarda os de base na primeira vez): os mentais descem com o défice de
 *  CT da fase; durante uma jogada ensaiada, os atributos-chave dos executantes mudam `delta` pontos (eficácia). */
export function aplicarAtributos(jogadores: Jogador2D[], defice: number, jogada: { atributos: Partial<Record<string, string[]>>; delta: number } | null = null, mult = 1) {
  for (const j of jogadores) {
    const base = (j.attrsBase ??= j.attrs);
    if (defice <= 0 && !jogada && mult === 1) { j.attrs = base; continue; }
    const a = { ...base } as Record<string, number | undefined>;
    // Prompt 31: preparação da semana, análise, palestra e reacções do momento (fracção de todos os atributos).
    if (mult !== 1) for (const k in a) a[k] = Math.max(1, Math.min(20, a[k]! * mult));
    if (defice > 0) for (const k of CT.mentais) a[k] = Math.max(1, (a[k] ?? 10) - defice * CT.penal_mental);
    if (jogada) {
      const g = grupo(j.chave), ks = new Set([...(jogada.atributos.TODOS && j.chave !== 'GR' ? jogada.atributos.TODOS : []), ...((g && jogada.atributos[g]) || [])]);
      for (const k of ks) a[k] = Math.max(1, Math.min(20, (a[k] ?? 10) + jogada.delta));
    }
    j.attrs = a as typeof j.attrs;
  }
}

/** Erro de posição sem bola (m) do jogador: muda devagar e cresce com o défice da fase da equipa. */
export function desvioPosicao(semente: string, tick: number, j: Jogador2D, defice: number): V2 {
  if (defice <= 0 || j.chave === 'GR') return { x: 0, y: 0 };
  const per = Math.round(CT.desvio_periodo_s / TICK_S), k = Math.floor(tick / per), f = (tick % per) / per;
  const [x0, x1, y0, y1] = sorteiosDeslize(j, `ct|${semente}|${j.id}`, `${semente}|ct|${j.id}`, k);
  const m = defice * CT.desvio_posicao_m;
  // Interpolação entre dois sorteios seguidos: o erro desliza, não salta.
  return { x: m * (x0 * (1 - f) + x1 * f), y: m * (y0 * (1 - f) + y1 * f) };
}
