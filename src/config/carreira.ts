// Carreira dos jogadores (18/12/2026): jogos, golos e assistências pelo clube e pela selecção A, por época e no total.
// O CSV do FM27 não traz jogos nem golos de carreira: os números iniciais estimam-se (e ficam marcados "estimado").

/** Estimativa inicial (só para quem já existe no arranque; os recém-gerados começam a zero). */
export const ESTIMATIVA_CARREIRA = {
  /** Idade a partir da qual se contam épocas de sénior. */
  idade_inicio: 18,
  /** Jogos oficiais por época de sénior pelo OVR natural: [ovr, jogos] (interpolado). */
  jogos_por_epoca: [[40, 12], [55, 22], [70, 32], [85, 40]] as [number, number][],
  /** Golos por jogo pela posição natural (multiplicado pela finalização / 14). */
  golos_por_jogo: { GR: 0, DC: 0.04, DD: 0.03, DE: 0.03, ALD: 0.05, ALE: 0.05, MDC: 0.05, MC: 0.1, MO: 0.2, ED: 0.25, EE: 0.25, PL: 0.45 } as Record<string, number>,
  /** Assistências por jogo pela posição natural (multiplicado pelo passe / 14). */
  assist_por_jogo: { GR: 0, DC: 0.02, DD: 0.08, DE: 0.08, ALD: 0.1, ALE: 0.1, MDC: 0.06, MC: 0.12, MO: 0.2, ED: 0.18, EE: 0.18, PL: 0.15 } as Record<string, number>,
  /** Golos pela selecção: a mesma taxa por jogo, vezes este factor (adversários mais fortes, menos minutos). */
  factor_selecao: 0.8,
  /** Limites (Uint16). */
  maximo: 65535,
};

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
