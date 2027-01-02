import { DERIVA_PLANTEL as DV } from '../config/geracaoJogadores.ts';
import type { World } from '../engine/world.ts';

/** Correcção da deriva do plantel (pontos de força). Com os dados reais não há (02/01/2027): a força é a do plantel. Também nas
 *  gravações antigas, que a trazem guardada. */
export const correcaoDeriva = (w: World, c: number) => (DV.modos.includes(w.fonte) ? w.motor!.correcao[c] ?? 0 : 0);
