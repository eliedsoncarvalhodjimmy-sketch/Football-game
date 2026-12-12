// Prompt 20, Bloco 1: receitas recorrentes dos clubes (âncoras reais, classes e crescimento). Valores em euros.
// Os números das ligas estão em ligas_economia.json; as âncoras em receitas_reais.csv.

export const RECEITAS_CLUBE = {
  /** Classes dos clubes sem âncora (Bloco 1.4): receita = receita média da liga × multiplicador (normalizado na liga). */
  classes: { cauda: 0.6, meio: 0.9, topo: 1.3, candidato: 2.0, gigante: 3.5 } as Record<string, number>,
  /** Classe pela ordem de reputação na liga: os 2 primeiros "candidato", até 1/3 "topo", os últimos 30% "cauda".
   *  "gigante": 1.º da liga com reputação ≥ isto e ≥ 4 pontos acima do 2.º, ou qualquer clube com reputação ≥ gigante_absoluto. */
  candidatos: 2,
  topo_fraccao: 1 / 3,
  cauda_fraccao: 0.3,
  gigante_reputacao: 85,
  gigante_vantagem: 4,
  gigante_absoluto: 92,
  /** Piso de receita por divisão (fracção da receita média da liga). */
  piso_fraccao_media: 0.35,
  /** Crescimento do comercial (por ano; a TV das ligas não tem inflação anual: só as renegociações). */
  g_comercial: 0.04,
  /** Calibração: tolerância e iterações. */
  tolerancia: 0.1,
  iteracoes: 8,
  /** Ligação por reputação (só os clubes não identificados pelo nome; anexo ao Prompt 20, regra 3): a âncora só se aplica
   *  se a classe implícita da âncora (âncora ÷ receita média da liga, classe de multiplicador mais próximo) e a classe do
   *  clube distarem no máximo isto (em escalões: cauda, meio, topo, candidato, gigante). */
  coerencia_passos: 1,
  /** Receita europeia esperada (média) por escalão do coeficiente de 10 anos, para separar a parte da âncora que vem
   *  de prémios continentais (que o motor paga à parte): ordem no ranking → euros/época. */
  europa_esperada: [{ ate: 5, eur: 95e6 }, { ate: 15, eur: 60e6 }, { ate: 30, eur: 35e6 }, { ate: 60, eur: 15e6 }] as { ate: number; eur: number }[],
  /** Jogos europeus em casa esperados (bilheteira continental) dos clubes com âncora e receita europeia esperada. */
  jogos_europa_casa: 5,
  /** Clubes sul-americanos com âncora: prémios continentais/taças esperados (média). */
  america_esperada_eur: 6e6,
  /** Peso do matchday na receita sem âncora de componentes (fracção do alvo, limita o preço do bilhete). */
  matchday_max_fraccao: 0.35,
  /** Factor do bilhete por clube (calibração do matchday quando a âncora traz matchday_eur): limites. */
  factor_bilhete: [0.4, 3] as [number, number],
};
