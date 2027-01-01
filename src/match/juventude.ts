// Onze muito jovem sem líderes experientes: quanto pesa (0–1) e quantos são. Puro (só leitura).
import { IDX, N_ATR } from '../config/atributos.ts';
import { JUVENTUDE_ONZE as J } from '../config/juventudeOnze.ts';
import type { PlayerStore } from '../players/store.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Quanto um jogador experiente ampara os mais novos, pela Liderança. */
export function amparo(lid: number): number {
  const P = J.lideranca;
  if (lid <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (lid <= P[i][0]) return P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * (lid - P[i - 1][0])) / (P[i][0] - P[i - 1][0]);
  return P[P.length - 1][1];
}

export interface PesoJuventude { /** 0 = sem efeito; 1 = onze muito jovem e sem ninguém a guiá-lo. */ peso: number; jovens: number; /** Líder experiente mais forte do onze (−1 = ninguém). */ lider: number }

export function pesoJuventude(st: PlayerStore, onze: readonly number[], dia: number): PesoJuventude {
  let jovens = 0, soma = 0, lider = -1, melhor = -1;
  for (const j of onze) {
    const id = st.idade(j, dia);
    if (Math.floor(id) <= J.idade) jovens++;
    else if (id >= J.experiente) { const l = st.atr[j * N_ATR + IDX.lid]; soma += amparo(l); if (l > melhor) { melhor = l; lider = j; } }
  }
  const x = clamp((jovens - J.desde) / (J.pleno - J.desde), 0, 1);
  return { peso: x * (1 - J.protege * Math.min(1, soma / J.amparo)), jovens, lider };
}
