// Imprensa no jogo (Prompt 16, Bloco C; DECISIONS 271): feed, rumores, relatório semanal e destaques da jornada.
// Todos os números afináveis aqui. A imprensa só fala do que o motor guardou; os rumores vêm marcados como rumores.

export const IMPRENSA_FEED = {
  /** Destaques da jornada. */
  goleada_margem: 4,
  hat_trick: 3,
  /** Resultado surpresa: o vencedor tem pelo menos x pontos de reputação a menos do que o vencido. */
  surpresa_reputacao: 12,
  /** Lesão grave: dias de paragem no momento da notícia. */
  lesao_grave_dias: 28,
  /** Transferência noticiada fora da minha liga: fee mínimo (euros). */
  transferencia_minima: 25e6,
  /** Treinador em risco: derrotas nos últimos 5 jogos da liga. */
  risco_derrotas: 4,
  /** Máximo de notícias de "treinador em risco" por semana (os piores primeiro). */
  crises_max: 2,
  /** Prompt 18: decisões fora do habitual (desvios) por relatório semanal. */
  desvios_max: 2,
  /** Prompt 22: notícias de adeptos e comercial por semana (clubes da liga). */
  economia22_max: 2,
  /** Luta pelo título: diferença máxima de pontos entre 1.º e 2.º para ser notícia. */
  titulo_diferenca: 3,
  /** Rumores por semana (negócios em curso) e itens guardados no feed. */
  rumores_semana: 3,
  guardar_itens: 400,
  guardar_relatorios: 60,
  /** Fora de época ou semana sem jornada (paragem): o relatório fica com no máximo x itens. */
  fora_epoca_itens: 3,
  /**
   * Tom sobre o meu clube (Prompt 5, secção 3): pontuação = forma + posição contra a expectativa.
   * forma: pontos dos últimos 5 jogos (0–15) menos `forma_neutra`; posição: lugares acima (+) da posição esperada × `peso_posicao`.
   * Acima de `elogio` = elogio; abaixo de `critica` = crítica; abaixo de `pressao` = pressão (treinador/direcção sob fogo).
   */
  forma_neutra: 7, peso_posicao: 0.8, elogio: 4, critica: -3, pressao: -7,
};

/** Posição esperada pelo objectivo da época (fracção da tabela; o 1.º = 0). */
export const POSICAO_OBJECTIVO: Record<string, number> = {
  'título': 0, 'competições europeias': 0.2, 'metade de cima': 0.4, 'manutenção': 0.7, 'subida': 0.1,
};

/**
 * Notícias por âmbito (24/12/2026, pedido do utilizador): Nacionais (o meu clube, a minha liga e as taças do país,
 * treinadores despedidos e contratados), Internacionais (top 7 da Europa, competições continentais — o grosso —, jogos
 * das selecções) e Mercado (transferências e rumores nacionais e do top 7, com a posição no top 50 mundial da janela).
 */
export const IMPRENSA_AMBITOS = {
  top7: ['ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED'],
  /** Competições continentais: resumos por semana (máx.), jogos em cada resumo e destaques por competição. */
  continentais_max: 5, resultados_por_resumo: 6, destaques_continentais: 2,
  /** Ligas do top 7: liderança muda só depois desta jornada; surpresas por semana. */
  lideranca_jornada: 5, surpresas_top7: 2,
  selecoes_resultados: 6, selecoes_noticias: 3,
  taca_destaques: 3,
  mercado_fee_min: 15e6, mercado_max: 5, rumor_ovr: 80, rumores_internacionais: 2,
};
