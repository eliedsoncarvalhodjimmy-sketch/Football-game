import { ESTATUTO as E } from '../config/atractividade.ts';
import type { World } from '../engine/world.ts';

/** O clube visto por quem pode mudar para lá (jogadores e treinadores): a reputação, menos o que a liga tira. Um grande de uma liga
 *  fora das cinco principais tem mais nome do que um bom clube delas, mas é lá que a carreira sobe. */
export function estatutoClube(w: World, c: number): number {
  const l = w.liga[c];
  return w.reputacao[c] - (l >= 0 ? Math.min(E.maximo, E.por_ponto * Math.max(0, E.liga - w.ligas[l].regras.forca_desportiva)) : 0);
}
