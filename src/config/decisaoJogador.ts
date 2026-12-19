// Decisão do jogador (Prompt 4, Bloco A): aceita ou recusa por pontuação; descontentamento.
export const DECISAO = {
  /** Pesos da pontuação (mudança face a ficar). */
  salario: 1.2,
  projecto: 0.8,
  prestigio: 1.0,
  minutos: 0.9,
  ligacao: 0.6,
  agente: 0.3,
  /** Aceita se pontuação > limiar (+ ruído). */
  limiar: 0.15,
  ruido: 0.25,
  /** Ambição (oculto 1–20): pesa o prestígio e o projecto; profissionalismo pesa a ligação e reduz o descontentamento. */
  ambicao: 0.06,
  profissionalismo: 0.04,
  /** Descontentamento (0–100): sobe com falta de minutos (abaixo do prometido), promessas quebradas e ambição falhada; acima de x pede para sair. */
  falta_minutos: 6,
  pede_saida: 70,
  moral_por_descontentamento: 0.05,
};

/** Interesse do jogador numa venda (19/12/2026, pedido do utilizador): o clube vendedor recusa quando o jogador não quer ir
 *  (destino que não o atrai, sem espaço no plantel principal ou contratado para o Sub-21/Sub-18); quem quer sair pressiona. */
export const INTERESSE_VENDA = {
  /** O vendedor recusa se o que o comprador desperta (soma das `parcelas_clube` da decisão do jogador) + ruído < −margem.
   *  O salário e a ligação ao clube actual ficam de fora: decidem-se nos termos pessoais, como antes. */
  margem_recusa: 1.0,
  parcelas_clube: ['prestigio', 'projecto', 'europa', 'regiao', 'minutos', 'descida'] as readonly string[],
  /** Penalização do interesse quando entra num escalão jovem do comprador (Sub-21/Sub-18): sem lugar na equipa principal. */
  escalao_jovem: 0.35,
  /** Quer sair: descontentamento ≥ DECISAO.pede_saida, pedido de saída, ou interesse ≥ limiar + margem (mudança de sonho). */
  margem_quer_ir: 1.0,
  /** Pressão sobre o vendedor (IA): o pedido desce esta fracção e o clube não trava a venda por contexto (título, euforia, rival). */
  desconto_pressao: 0.15,
  /** O utilizador recusa a venda de quem quer sair: o descontentamento sobe e a moral desce. */
  descontentamento_recusa: 20,
  moral_recusa: 2,
};
