// Pré-temporada do clube do utilizador (14/12/2026): reunião com o treinador no início de Julho, amigáveis e os seus
// efeitos. Interpretações em DECISIONS.md (entrada 290).

export const PRETEMPORADA = {
  /** Semanas da época (contadas desde a segunda-feira da semana de 1 de Julho) em que se jogam amigáveis: 1 até à
   *  semana antes da 1.ª jornada (`primeira_semana` do calendário). */
  primeira_semana_amigaveis: 1,
  /** Dias da semana dos amigáveis (0 = segunda): quarta e sábado. */
  dias_semana: [2, 5],
  /** Folga mínima (dias) entre um amigável e um jogo oficial do clube. */
  folga_oficial: 2,
  /** Proposta do treinador: 4 jogos, +1 com reputação ≥ 55 e +1 com reputação ≥ 75. */
  proposta: { base: 4, reputacao_mais_um: [55, 75] },
  /** Máximo de amigáveis que o utilizador pode marcar. */
  maximo: 8,
  /** Digressão: só clubes com reputação ≥ isto; 2 jogos em campo neutro no estrangeiro. */
  digressao: { reputacao_minima: 70, jogos: 2 },
  /** Adversários: "da casa" (mesmo país, reputação 35–85% da nossa), "à medida" (±12 pontos) e "forte" (+8 a +30). */
  adversarios: { casa: [0.35, 0.85], medida: 12, forte: [8, 30], candidatos: 8 },
  /** Efeito na força (parcela "pretemporada" dos modificadores, só no clube do utilizador): (amigáveis − referência)
   *  × por_jogo; acima de `sem_fadiga` jogos, cada um a mais tira `fadiga_por_jogo`; a digressão tira `fadiga_digressao`.
   *  Limitado a ±limite e decresce até zero nas `semanas_efeito` semanas a seguir à 1.ª jornada. */
  efeito: { referencia: 4, por_jogo: 0.005, sem_fadiga: 6, fadiga_por_jogo: 0.006, fadiga_digressao: 0.004, limite: 0.02, semanas_efeito: 8 },
  /** Entrosamento ganho por amigável (× factor de adaptabilidade; o jogo oficial dá 3). */
  entrosamento_por_jogo: 2,
  /** Minutos de cada participante (duas equipas, uma por parte). */
  minutos: 45,
  /** 18/12/2026: jovens dos Sub-21/Sub-18 chamados à pré-temporada (os de maior potencial): `alvo_plantel` − tamanho do
   *  plantel principal, entre `minimo` e `maximo` (plantel de 25 → 10; de 22 → 12). Todos rodam pelos amigáveis. */
  jovens: { minimo: 10, maximo: 12, alvo_plantel: 34 },
  /** Receitas: em casa, uma fracção da bilheteira de um jogo de liga; fora, um cachet pela reputação (€ por ponto
   *  acima de 20), multiplicado na digressão. */
  receitas: { bilheteira_casa: 0.35, cachet_base: 40_000, cachet_por_ponto: 6_000, mult_digressao: 3 },
  /** Avaliação (nota média nos amigáveis) para as recomendações do treinador. */
  avaliacao: { promover: 6.9, emprestar: 5.9, idade_jovem: 21 },
} as const;
