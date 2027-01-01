// Arranque realista da 1.ª época (18/12/2026; só no modo fm27, com o ficheiro privado arranque.json do utilizador).
// A época começa normalmente (sem jogos simulados): o "momento" de cada clube listado substitui a forma da época
// sorteada até à data do relatório e depois desvanece até voltar à forma sorteada. Os goleadores listados marcam mais.

export const ARRANQUE_REAL = {
  /** Data a partir da qual o momento começa a desvanecer (a data do relatório vem do ficheiro; esta é a de reserva). */
  data_reserva: '2026-12-18',
  /** Até quando desvanece (depois disto, só a forma sorteada da época). 25/12/2026: 31/3 → 31/1 (pesava quase a época toda). */
  fim: '2027-01-31',
  /** Numa carreira com sorteio próprio (01/01/2027), parte do momento que conta; o resto é a forma sorteada. */
  peso_sorteio: 0.6,
  /** ... e do momento mínimo dos gigantes (em baixo): continuam favoritos, mas não ganham todas as épocas. */
  piso_sorteio: 0.3,
  /** Limite do momento (fracção da força; a forma sorteada fica em ±0,2). */
  limite: 0.32,
  /** Multiplicador do peso de marcador dos goleadores listados (limites). */
  marcador_min: 1,
  marcador_max: 1.5, // 22/12/2026: 4 → 2,5; 29/12/2026: 2,5 → 1,5 (a qualidade já pesa muito mais: AUTORES em motor.ts)
  /** Multiplicador inicial dos goleadores, por golo por jogo real (antes de calibrar). */
  marcador_por_golo_jogo: 1.2,
  /** Calibração (scripts/arranque-real.ts): passo sobre a diferença de pontos por jogo e expoente nos goleadores. */
  calib_passo: 0.15,
  calib_expoente_marcador: 0.7,
  /** Gigantes na 1.ª época (29/12/2026; pedido do utilizador: cinco grandes clubes pareciam fracos): os clubes com esta
   *  reputação e com o melhor plantel da sua liga (média dos 14 melhores a menos de `margem` pontos do melhor) nunca jogam abaixo
   *  deste momento, seja pela má fase do relatório ou pela forma sorteada. Numa liga muito igual ganham até `extra`: o líder (maior
   *  reputação e melhor plantel) com menos de `vantagem` pontos sobre o segundo plantel; os outros gigantes, com menos de `vantagem`
   *  sobre o melhor plantel que não é de um gigante (`extra_outros`). Os que estão a menos de `margem` do melhor plantel do mundo têm `mundial`. */
  gigantes: { reputacao: 84, top: 14, margem: 1.5, piso: 0.055, extra: 0.055, extra_outros: 0.03, vantagem: 3, mundial: 0.1 },
} as const;
