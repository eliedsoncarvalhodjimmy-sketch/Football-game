// Desempenho da época de treinadores, seleccionadores e staff (26/12/2026): dá a variação da reputação e entra na revisão do
// OVR (Prompt 30, EVOLUCAO_STAFF em staffOvr.ts).
export const EVOLUCAO_PESSOAS = {
  /** Desempenho da época, de −8 a +8 (treinador: posição face ao esperado e títulos, como na reputação). */
  limite: 8,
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
