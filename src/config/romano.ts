// Mercado em directo (Prompt 16, Bloco D; DECISIONS 272): o jornalista de mercado, o Top 50 da janela e o Deadline Day.
// Todos os números afináveis aqui. O nome real do jornalista está em config/nomes_reais.json (gerado: nome genérico).

export const ROMANO = {
  /** Que negócios cobre: jogador com OVR ≥ x, ou preço/valor ≥ y, ou que toca a liga do utilizador (OVR ≥ z). */
  ovr_cobertura: 80, valor_cobertura: 20e6, ovr_minha_liga: 68,
  /** Rumores errados: fracção dos rumores de interesse que não correspondem a um negócio real (marcados depois como "caiu"). */
  taxa_errados: 0.12,
  /** Dias até um rumor errado ser dado como "caiu" (mínimo, máximo; determinístico pelo id). */
  cai_dias: [10, 24] as [number, number],
  /** "Here we go!": OVR acima de x; ou jovem (idade ≤ y) com potencial real ≥ z que vai para um clube com reputação ≥ r. */
  hwg_ovr: 84, hwg_jovem_idade: 21, hwg_jovem_pot: 86, hwg_reputacao: 78,
  /** Máximo de "Here we go!" por semana (os maiores primeiro; os outros ficam como "acordo total"). */
  hwg_max_semana: 4,
  /** As negociações do utilizador: o jornalista "descobre" com atraso (dias mínimos) e com probabilidade por semana. */
  descobre_dias: 7, descobre_prob: 0.35,
  /** Fuga de informação: quando descobre, o clube vendedor sobe o pedido (fracção). */
  fuga_subida: 0.06,
  /** Itens guardados no feed. */
  guardar: 600,
};

export const DEADLINE = {
  /** Horas do Deadline Day (o dia corre das 9h à meia-noite; cada negócio do dia recebe uma hora determinística). */
  hora_inicio: 9, hora_fim: 24,
  /** Fatia da janela (negócios com preço, sem empréstimos) que se espera fechar no último dia: faixa de referência. */
  fatia_min: 0.08, fatia_max: 0.3,
  /** Pânico: paga acima do valor em pelo menos x (preço ÷ valor de mercado antes do negócio). */
  panico: 1.25,
  /** Deixar para o fim: negócios da IA (transferências e empréstimos) que chegam ao registo nos últimos x dias da janela
   *  ficam para o último dia com probabilidade p (determinística pelo id do negócio). */
  adiar_dias: 30, adiar_prob: 0.55,
  /** No último dia, um negócio que ficou para o fim cai com probabilidade p (os papéis não chegam a tempo). */
  colapso: 0.08,
  /** Lances de pânico: abordagens da IA nos últimos x dias da janela oferecem e aceitam pagar mais (factor). */
  panico_dias: 6, panico_lance: 1.2,
};

export const TOP50 = {
  tamanho: 50,
  /** Janelas (mês de início e de fim, inclusive): Verão e Inverno. */
  verao: [6, 9] as [number, number], inverno: [12, 2] as [number, number],
  /** Primeira época do histórico. */
  inicio: 2026,
};
