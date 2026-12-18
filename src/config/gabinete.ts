// Gabinete do presidente (14/12/2026): o treinador e o chefe de recrutamento participam (antevisões, análises,
// pedidos, reuniões, alvos, jovens e alertas). Só leitura do mundo: nada aqui muda a simulação.
// Interpretações em DECISIONS.md (entrada 290).

export const GABINETE = {
  /** Mensagens guardadas (as mais antigas saem). */
  maximo_mensagens: 80,
  /** Reuniões (16/12/2026): mensagens com mais de N dias passam sozinhas para "Arquivadas". */
  arquivar_apos_dias: 21,
  /** 18/12/2026: mensagens e reunião de pré-temporada arquivam-se sempre neste dia (mês 0-11). */
  arquivo_pretemporada: { mes: 7, dia: 1 },
  /** 18/12/2026: as arquivadas (à mão ou sozinhas) são eliminadas N dias depois do arquivamento. */
  eliminar_arquivadas_dias: 45,
  /** Antevisão do treinador: N dias antes do jogo (ou logo, se o jogo já estiver mais perto). */
  antevisao_dias: 3,
  /** Zonas do campo (por posição natural) e quantos titulares de cada a formação pede. */
  zonas: { GR: ['GR'], DC: ['DC'], LAT: ['DD', 'DE', 'ALD', 'ALE'], MED: ['MDC', 'MC', 'MO'], EXT: ['ED', 'EE'], PL: ['PL'] } as Record<string, string[]>,
  nome_zona: { GR: 'guarda-redes', DC: 'central', LAT: 'lateral', MED: 'médio', EXT: 'extremo', PL: 'ponta-de-lança' } as Record<string, string>,
  plural_zona: { GR: 'guarda-redes', DC: 'centrais', LAT: 'laterais', MED: 'médios', EXT: 'extremos', PL: 'pontas-de-lança' } as Record<string, string>,
  /** Necessidades: qualidade (titulares da zona abaixo da média do onze por mais de `qualidade` pontos), profundidade
   *  (menos de titulares × `profundidade` jogadores, mínimo +1) e sucessão (melhor da zona com `sucessao_idade`+ anos). */
  necessidades: { qualidade: 3, profundidade: 1.6, sucessao_idade: 32, maximo: 3 },
  /** Alvos do recrutamento: 3 por necessidade, idade até `idade_max`, nível ≥ titular actual + `ganho_min` (qualidade
   *  e sucessão) ou ≥ média do onze − `margem_profundidade`; preço até `orcamento_mult` × orçamento de transferências
   *  (mínimo `preco_minimo`); sem ninguém, até `acima_orcamento` × esse valor, com aviso. */
  alvos: { por_necessidade: 3, idade_max: 30, ganho_min: 2, margem_profundidade: 4, orcamento_mult: 1.1, preco_minimo: 2_000_000, acima_orcamento: 3 },
  /** Erro do chefe de recrutamento a estimar o nível (± pontos), com o atributo de avaliação 1 → 20. */
  erro_estimativa: [6, 1],
  /** Relatório de jovens (dia 15 de cada mês): 3 jovens até `idade` anos com potencial ≥ média do onze + `margem_pot`. */
  jovens: { n: 3, idade: 19, margem_pot: 0 },
  /** Alertas (dia 8): contratos a acabar (nível ≥ média do onze − margem), clubes em crise com jogadores úteis e
   *  interesse nos nossos jogadores. */
  alertas: { margem_nivel: 2, por_tipo: 3 },
  /** Treinador: moral baixa (1–20) e poucos minutos para as queixas; vender quem tem idade e nível abaixo do onze. */
  treinador: { moral_baixa: 8, cansado: 80, vender_idade: 31, vender_margem: 6 },
} as const;
