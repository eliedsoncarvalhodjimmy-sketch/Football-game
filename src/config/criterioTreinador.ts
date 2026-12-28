// Critérios do treinador além da qualidade e da condição física (25/12/2026, pedido do utilizador): no onze contam também a
// forma, a moral, o lugar prometido e a continuidade; no banco há sempre um guarda-redes; as substituições seguem o resultado.
export const CRITERIO_ONZE = {
  /** Forma (média das últimas notas): (nota − referência) × por_ponto, até ±limite do valor do jogador no lugar. */
  forma: { referencia: 6.6, por_ponto: 0.03, limite: 0.03 },
  /** Moral (0–20): idem. */
  moral: { referencia: 13, por_ponto: 0.004, limite: 0.02 },
  /** Lugar prometido no contrato: o titular ganha x; a quem não se cumpre a promessa de minutos soma-se y. Quem pediu para sair perde z. */
  titular: 0.015, promessa: 0.015, quer_sair: 0.025,
  /** Continuidade: quem foi titular em pelo menos `minimo` dos jogos em que entrou, com `jogos` ou mais, ganha x (× importância do jogo). */
  continuidade: { minimo: 0.6, jogos: 3, valor: 0.03 },
} as const;

/** Banco: lugares, guarda-redes, mínimos por sector e lugar para um jovem promissor (potencial ≥ OVR do pior titular + x). */
export const BANCO = { lugares: 9, gr: 1, minimos: { D: 2, M: 2, A: 2 } as Record<string, number>, jovem_idade: 21, jovem_margem: 2 } as const;

/** Jovens chamados para um jogo (25/12/2026, pedido do utilizador): quando lesões, castigos ou outra falta deixam a equipa
 *  principal com menos de `total` disponíveis (11 + banco) ou abaixo do mínimo de um sector, sobem os melhores juniores do
 *  Sub-21 e do Sub-18 (com `idade_min` anos ou mais) só para esse jogo; continuam no escalão deles. */
export const CHAMADA = { total: 11 + BANCO.lugares, minimos: { G: 2, D: 6, M: 5, A: 4 } as Record<string, number>, idade_min: 16,
  /** Prompt 32: em taças e jogos menores juntam-se até `maximo` Sub-21 a menos de `margem` pontos do 11.º melhor. */
  taca: { maximo: 2, margem: 6 } } as const;

/** Substituições pelo resultado. A perder: até `atacar` entradas de um avançado por um médio; a ganhar por um depois
 *  de `minuto_fechar`: até `fechar` entradas de um médio por um avançado; jogo decidido (diferença ≥
 *  `decidido`, ou ≥ `decidido_perder` a perder): entram primeiro os jovens (≤ `idade_jovem`) e quem joga menos. */
export const SUBSTITUICOES = { atacar: 1, fechar: 1, minuto_fechar: 65, minuto_atacar: 55, decidido: 2, decidido_perder: 3, idade_jovem: 21 } as const;
