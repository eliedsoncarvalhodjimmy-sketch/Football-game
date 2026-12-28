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
  /** Digressão: só clubes com reputação ≥ isto; 2 jogos em campo neutro no estrangeiro. `dias`: jogos da digressão a esta distância ou menos fazem-se na mesma viagem. */
  digressao: { reputacao_minima: 70, jogos: 2, dias: 10 },
  /** Adversários: "da casa" (mesmo país, reputação 35–85% da nossa), "à medida" (±12 pontos) e "forte" (+8 a +30). */
  adversarios: { casa: [0.35, 0.85], medida: 12, forte: [8, 30], candidatos: 8 },
  /** Conselho do treinador sobre o número de jogos: menos do que `minimo`, chega-se curto de ritmo; mais do que `maximo_bom`, cansado. O efeito
   *  sai da carga física (Prompt 32). */
  conselho: { minimo: 4, maximo_bom: 6 },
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
