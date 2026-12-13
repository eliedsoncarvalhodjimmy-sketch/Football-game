/**
 * Limites de desempenho verificados pelos testes (decisão do utilizador depois do Prompt 14: não optimizar agora,
 * relaxar os testes de tempo que falhavam por ruído da máquina; DECISIONS 262).
 */
export const DESEMPENHO = {
  /** Semana mundial: alvo para a mediana das N corridas (a semana mais lenta de cada corrida). */
  semana_alvo_ms: 2000,
  /** Semana mundial: teto para qualquer semana de qualquer corrida (incl. as 10 épocas do teste de estabilidade). */
  semana_teto_ms: 3500,
  /** Número de corridas da mesma época (mesma semente) para a mediana. */
  semana_corridas: 3,
  /** Geração de 100 rostos. */
  rostos_100_ms: 250,
  /** Teste de determinismo das 10 épocas (tempo limite do teste). */
  epocas_determinismo_ms: 240000,
};
