/** Dividir o orçamento de salários e transferências (28/12/2026): valores dos botões − e +, conforme o total a dividir. */
export const DIVISAO_ORCAMENTO = {
  passos: [
    { ate: 3e6, valores: [1e4, 5e4, 2.5e5] },
    { ate: 3e7, valores: [1e5, 5e5, 2e6] },
    { ate: Infinity, valores: [1e5, 1e6, 5e6] },
  ],
  /** Passo escolhido ao abrir (posição na lista). */
  passo_inicial: 1,
  /** Um número escrito sem unidade a partir daqui é lido em euros; abaixo, em milhões. */
  euros_desde: 1e4,
};
