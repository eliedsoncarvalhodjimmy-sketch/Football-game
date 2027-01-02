// Montra (02/01/2027, pedido do utilizador): as figuras dos clubes fortes de fora das cinco ligas principais jogam na Europa e são
// seguidas por toda a gente. Quando um clube dessas ligas precisa da posição, olha primeiro para elas. Só leitura do estado; a lista
// faz-se uma vez por dia e fica fora da gravação.
import { ESTATUTO } from '../config/atractividade.ts';
import { CONHECIMENTO } from '../config/scouting.ts';
import type { World } from '../engine/world.ts';

const memoria = new WeakMap<World, { dia: number; lista: number[] }>();
const forca = (w: World, c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.forca_desportiva : 0);

/** O clube joga numa das cinco ligas principais? */
export const grandeLiga = (w: World, c: number) => forca(w, c) >= ESTATUTO.liga;

/** As figuras (os melhores de cada clube forte de fora das cinco ligas), por ordem dos clubes. */
export function montra(w: World, dia: number): readonly number[] {
  const x = memoria.get(w);
  if (x && x.dia === dia) return x.lista;
  const st = w.jogadores!, M = CONHECIMENTO.montra, lista: number[] = [];
  for (let c = 0; c < w.clubes.length; c++) {
    if (w.liga[c] < 0 || w.reputacao[c] < M.reputacao || grandeLiga(w, c)) continue;
    lista.push(...w.plantel[c].filter((j) => st.clube[j] === c && st.idade(j, dia) <= M.idade).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, M.por_clube));
  }
  memoria.set(w, { dia, lista });
  return lista;
}
