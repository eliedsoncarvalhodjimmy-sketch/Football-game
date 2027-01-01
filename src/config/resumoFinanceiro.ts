// Resumo financeiro do fim do exercício (01/01/2027): limites com que o director financeiro classifica cada ponto como forte ou fraco.
// «Corrente» = receitas sem jogadores (vendas e % de vendas); despesa corrente = sem compras, agentes e obras.
export const RESUMO_FIN = {
  /** Salários e prémios aos jogadores ÷ receita corrente. */
  salarios: { forte: 0.55, fraco: 0.7 },
  /** Variação da receita e da despesa correntes face ao exercício anterior (a despesa só é fraca se crescer mais do que a receita). */
  receita: { forte: 0.05, fraco: -0.05 },
  despesa: { fraco: 0.1 },
  /** Meses de despesa corrente que a caixa aguenta. */
  caixa: { forte: 3, fraco: 1 },
  /** Dívida ÷ receita corrente. */
  divida: { forte: 0.2, fraco: 1 },
  /** Recebido menos pago em jogadores ÷ receita corrente. */
  mercado: { forte: 0.05, fraco: -0.25 },
  premios: { forte: 0.15 }, tv: { fraco: 0.5 }, juros: { fraco: 0.03 }, multas: { fraco: 0.015 },
  /** Pontos fortes e fracos mostrados, no máximo. */
  maximo: 4,
  /** A mensagem chega no dia do fecho; com uma gravação aberta depois dele, até tantos dias. */
  prazo_dias: 10,
} as const;
