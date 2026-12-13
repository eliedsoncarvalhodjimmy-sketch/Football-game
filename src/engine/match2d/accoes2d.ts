// Acções no Motor2D (Prompt 13, Bloco 3): os mesmos pesos de config/accoes.ts que o modo rápido e o detalhado,
// calculados a partir dos atributos efectivos do jogador no jogo (que descem com o défice de CT ou mudam numa jogada
// ensaiada). Guardados por objecto de atributos: só se recalculam quando os atributos mudam.
import { ACCOES, PE_FRACO, type IdAccao, type PesosAccao } from '../../config/accoes.ts';
import type { JogadorBase2D } from './tipos.ts';

const IDS = Object.keys(ACCOES) as IdAccao[];
const IDX = Object.fromEntries(IDS.map((a, i) => [a, i])) as Record<IdAccao, number>;
const memo = new WeakMap<object, Float32Array>();

function soma(j: JogadorBase2D, p: PesosAccao | undefined): number {
  if (!p) return 0;
  const a = j.attrs as Record<string, number | undefined>, o = (j.ocultos ?? {}) as Record<string, number | undefined>;
  let s = 0;
  for (const [k, w] of Object.entries(p)) s += w * (a[k] ?? o[k] ?? 10);
  return s;
}

/** Factor do pé fraco (1 = ambidestro): sem dados, o pé fraco mediano (8 contra 20). */
export function factorPe2D(j: JogadorBase2D): number {
  const fraco = j.peFraco ?? 8, forte = j.peForte ?? 20;
  return 1 - PE_FRACO.uso * PE_FRACO.perda_maxima * Math.max(0, forte - fraco) / 19;
}

/** Valor (1–20) da acção para o jogador, a executar ('at') ou a opor-se ('def'). */
export function accao(j: JogadorBase2D, a: IdAccao, lado: 'at' | 'def' = 'at'): number {
  let v = memo.get(j.attrs);
  if (!v) {
    v = new Float32Array(IDS.length * 2).fill(NaN);
    memo.set(j.attrs, v);
  }
  const i = 2 * IDX[a] + (lado === 'at' ? 0 : 1);
  if (Number.isNaN(v[i])) {
    const def = ACCOES[a] as { ataque: PesosAccao; defesa?: PesosAccao; pe?: boolean };
    v[i] = lado === 'at' ? soma(j, def.ataque) * (def.pe ? factorPe2D(j) : 1) : soma(j, def.defesa);
  }
  return v[i];
}

/** Atributo oculto (1–20; 10 sem dados). */
export const oculto2D = (j: JogadorBase2D, k: string) => ((j.ocultos ?? {}) as Record<string, number | undefined>)[k] ?? 10;
