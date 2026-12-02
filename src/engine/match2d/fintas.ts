// Fintas (DECISIONS 245): escolha da finta pelo jogador e pelo contexto, qualidade da execução, efeito no duelo.
import { FINTAS, FINTA, type Finta } from '../../config/match2d/fase3.ts';
import { aleatorio } from '../decision/rng.ts';
import type { Jogador2D } from './tipos.ts';

const at = (j: Jogador2D, k: string) => (j.attrs as Record<string, number | undefined>)[k] ?? 10;

/** Folga do jogador acima dos requisitos da finta (o pior atributo manda); negativa = não a sabe fazer. */
export function folgaFinta(j: Jogador2D, f: Finta): number {
  let m = Infinity;
  for (const [k, v] of Object.entries(f.req)) m = Math.min(m, at(j, k) - (v as number));
  return m === Infinity ? 0 : m;
}

/** Qualidade da execução (0–1): plena com `folga_plena` pontos acima dos requisitos. */
export const qualidadeFinta = (j: Jogador2D, f: Finta) => Math.max(0, Math.min(1, 0.5 + folgaFinta(j, f) / (2 * FINTA.folga_plena)));

/** Bónus efectivo no duelo contra o defensor d (a leitura do defensor tira parte). */
export function bonusFinta(j: Jogador2D, d: Jogador2D, id: string): number {
  const f = FINTAS[id];
  const leitura = Math.max(0, Math.min(0.6, FINTA.leitura * ((at(d, 'ant') + at(d, 'con')) / 2 - 10)));
  return f.bonus * qualidadeFinta(j, f) * (1 - leitura);
}

/**
 * Escolhe a finta para driblar d (ou null se não sabe nenhuma): ao acaso com semente, pesada pela finta, pela qualidade e
 * pelo contexto — colado ao defensor, a roleta; com espaço e velocidade, o toque e arrancada.
 */
export function escolherFinta(j: Jogador2D, d: Jogador2D, semente: string): string | null {
  const dd = Math.hypot(d.p.x - j.p.x, d.p.y - j.p.y);
  const cands: [string, number][] = [];
  for (const [id, f] of Object.entries(FINTAS)) {
    if (f.peso <= 0 || folgaFinta(j, f) < 0) continue;
    let w = f.peso * (0.4 + qualidadeFinta(j, f));
    if (id === 'ROLETA') w *= dd < 2 ? 1.8 : 0.5;
    if (id === 'ARRANCADA') w *= 1 + Math.max(0, (at(j, 'vel') - at(d, 'vel')) / 5);
    cands.push([id, w]);
  }
  if (!cands.length) return null;
  const tot = cands.reduce((a, c) => a + c[1], 0);
  let r = aleatorio(semente) * tot;
  for (const [id, w] of cands) { r -= w; if (r <= 0) return id; }
  return cands[cands.length - 1][0];
}

/** Melhor bónus esperado (para o portador decidir se dribla): média ponderada simples — a melhor finta que sabe. */
export function bonusEsperado(j: Jogador2D, d: Jogador2D): number {
  let m = 0;
  for (const [id, f] of Object.entries(FINTAS)) if (f.peso > 0 && folgaFinta(j, f) >= 0) m = Math.max(m, bonusFinta(j, d, id) * (1 - f.risco * 0.5));
  return m * 0.2;
}
