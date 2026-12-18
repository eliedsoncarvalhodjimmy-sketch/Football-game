// Carreira dos jogadores (18/12/2026): jogos, golos e assistências pelo clube e pela selecção A, por época e no total.
// O CSV do FM27 não traz jogos nem golos de carreira: contam-se a partir de zero, desde o início do jogo.

/** Limite dos contadores (Uint16). */
export const MAXIMO_CARREIRA = 65535;

/** Marcos que a imprensa noticia (só números redondos e recordes). */
export const MARCOS_CARREIRA = {
  internacionalizacoes: [50, 100, 150],
  golos_carreira: [100, 200, 300, 400, 500],
  golos_selecao: [25, 50, 75, 100],
  /** O recorde de golos de uma selecção só se noticia a partir deste número (evita recordes de selecções sem dados). */
  recorde_minimo: 10,
  /** Notícias de marcos por semana (no máximo). */
  por_semana: 3,
};

/** Rankings: quantas linhas cada tabela mostra. */
export const RANKINGS_CARREIRA = { linhas: 25 };
