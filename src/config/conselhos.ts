// Conselhos dos olheiros ao utilizador (Prompt 16, Bloco B; DECISIONS 270). Todos os números afináveis aqui.

export const CONSELHOS = {
  /** Conselhos novos por semana (no máximo) e guardados na caixa. */
  por_semana: 4, caixa: 60,
  /** Conhecimento mínimo do jogador para o olheiro opinar. */
  conhecimento_minimo: 35,
  /**
   * Erro do olheiro: σ do OVR que ele "vê" = base × (1,25 − qualidade/20) + conhecimento em falta × k.
   * Qualidade = média da avaliação dos olheiros e do chefe de recrutamento (1–20).
   */
  erro_base: 5, erro_conhecimento: 0.05,
  /** Recomendar: OVR visto ≥ o pior titular da posição + x, e preço dentro do orçamento. */
  recomendar_margem: 2,
  /** Caro demais: preço pedido ≥ x × o valor que o olheiro estima. */
  caro: 1.4,
  /** Alternativa: OVR visto ≥ alvo − x e preço ≤ y × o do alvo. */
  alternativa_margem: 2, alternativa_preco: 0.6,
  /** Perfil parecido (18/12/2026): mesma posição natural, idade a ± x anos e adequação ao papel preferido do alvo ≥ a do
   *  alvo − y (escala 1–20). */
  alternativa_idade: 2, alternativa_adequacao: 2,
  /** Plantel a perder valor: a partir desta idade, ou contrato a acabar em x meses sem renovação. */
  perder_idade: 30, perder_meses: 12,
  /** Oportunidade: contrato a acabar em x meses, ou clube em crise (saúde 2). */
  oportunidade_meses: 6,
  /** Atributo oculto preocupante: estimativa abaixo de x (1–20). */
  oculto_mau: 7,
  /** Lesões: dias de lesão nas últimas épocas acima disto. */
  lesoes_jogos: 3,
};
