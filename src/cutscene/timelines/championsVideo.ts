// Prompt 11B: linha de tempo da Champions com o vídeo de abertura, portada tal como está de
// `cutscene-realista/index.html` (`TL_BASE.champions`). O vídeo corre de 0 a 31,28 s; a gráfica do jogo só entra a
// partir de `fase` (27,6 s); depois do fim do vídeo fica o último fotograma parado até ao `fade`. A animada
// (`TL_CHAMPIONS`, em `champions.ts` = `TL_BASE.championsAnimada`) fica só como reserva, sem vídeo.
import type { LinhaTempo } from '../tipos.ts';

export const TL_CHAMPIONS_VIDEO: LinhaTempo = {
  dur: 35,
  actos: {
    video: [0, 31.28],
    zoomFinal: [26.3, 27.6], // só no ecrã vertical
    fase: [27.6, 28.6],
    home: [28, 29],
    away: [28.4, 29.4],
    vs: [28.8, 29.6], // só no ecrã vertical
    estadio: [29.4, 30.4],
    fade: [34.4, 35],
  },
};
