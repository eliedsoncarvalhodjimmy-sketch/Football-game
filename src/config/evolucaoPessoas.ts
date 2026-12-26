// Evolução dos treinadores, seleccionadores e staff (26/12/2026, pedido do utilizador): os atributos e o nível sobem ou
// descem raramente, uma vez por época, conforme os resultados e o desempenho. Código em src/pessoas/evolucaoPessoas.ts.
export const EVOLUCAO_PESSOAS = {
  /** Desempenho da época, de −8 a +8 (treinador: posição face ao esperado e títulos, como na reputação). */
  limite: 8,
  /** Probabilidade de subir (ou descer) numa época = base + por_ponto × desempenho a favor (ou contra). */
  base: 0.01,
  por_ponto: 0.012,
  /** Até esta idade aprende-se mais; a partir da outra há um risco extra de descer. */
  idade_aprende: 45,
  factor_aprende: 1.4,
  idade_declinio: 66,
  declinio: 0.02,
  /** Quando muda: quase sempre um só atributo (±1); com esta probabilidade, metade dos atributos (o nível também se mexe). */
  prob_varios: 0.25,
  /** Subir um atributo que já está neste valor só acontece com esta probabilidade. */
  atributo_alto: 18,
  prob_atributo_alto: 0.25,
  /** Staff: quanto do desempenho do clube conta para cada área. */
  staff: { tecnico: 0.8, medico: 0.4, recrutamento: 0.5 },
  /** Formação: pontos de desempenho por ponto de evolução média dos jovens do clube acima da média do mundo. */
  jovens_por_ponto: 3,
  /** Director financeiro: pela saúde financeira (saudável, apertado, crise, administração). */
  saude: [1.5, -2, -5, -8] as readonly number[],
  /** Director comercial: pontos por cada 1% de crescimento da receita da época acima (ou abaixo) do normal. */
  receita_normal: 0.03,
  receita_por_1pc: 0.25,
  /** Reputação: perto do topo sobe-se mais devagar: ganho × (100 − reputação) / isto (no máximo 1). */
  reputacao_escala: 45,
  /** Seleccionadores: pontos por jogo acima do esperado × isto; cada ponto de título ou falhanço × `extra`. */
  seleccao: { por_ponto: 6, jogos_cheios: 8, extra: 4 },
};
