// Arranque realista da 1.ª época (18/12/2026; só no modo fm27, com o ficheiro privado arranque.json do utilizador).
// A época começa normalmente (sem jogos simulados): o "momento" de cada clube listado substitui a forma da época
// sorteada até à data do relatório e depois desvanece até voltar à forma sorteada. Os goleadores listados marcam mais.

export const ARRANQUE_REAL = {
  /** Data a partir da qual o momento começa a desvanecer (a data do relatório vem do ficheiro; esta é a de reserva). */
  data_reserva: '2026-12-18',
  /** Até quando desvanece (depois disto, só a forma sorteada da época). 25/12/2026: 31/3 → 31/1 (pesava quase a época toda). */
  fim: '2027-01-31',
  /** Limite do momento (fracção da força; a forma sorteada fica em ±0,2). */
  limite: 0.32,
  /** Multiplicador do peso de marcador dos goleadores listados (limites). */
  marcador_min: 1,
  marcador_max: 2.5, // 22/12/2026: 4 → 2,5 (goleadores de liga a mais na 1.ª época)
  /** Multiplicador inicial dos goleadores, por golo por jogo real (antes de calibrar). */
  marcador_por_golo_jogo: 1.2,
  /** Calibração (scripts/arranque-real.ts): passo sobre a diferença de pontos por jogo e expoente nos goleadores. */
  calib_passo: 0.15,
  calib_expoente_marcador: 0.7,
} as const;
