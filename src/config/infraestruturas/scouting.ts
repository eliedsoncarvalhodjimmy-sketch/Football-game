// Prompt 23, secção 5: Departamento de Scouting (substitui o nível de "recrutamento" do Prompt 3).

export const SCOUTING_DEP = {
  /** Olheiros (seniores) no máximo: round(base + por_qualidade × Q), 4 a 14. */
  max_base: 3, max_por_qualidade: 1.1,
  /** Tecto do nível (1–20) dos olheiros que o departamento atrai: base + por_qualidade × Q (máx. 20), ±2 pela reputação
   *  do clube e pelo orçamento de staff. */
  tecto_base: 4, tecto_por_qualidade: 1.5, tecto_desvio: 2,
  /** Precisão: jovens 0,25 × nível + 0,75 × cobertura/familiaridade; seniores 0,70 × nível + 0,30 × cobertura. */
  jovens: { nivel: 0.25, cobertura: 0.75 },
  seniores: { nivel: 0.7, cobertura: 0.3 },
  /** Cobertura (regiões cobertas, 0–1) = base + por_q × Q do departamento (Q 10 → 1; Q 5 → 0,65, a referência: um
   *  departamento típico dá o ganho de conhecimento de sempre). */
  cobertura_base: 0.3, cobertura_por_q: 0.07, cobertura_ref_q: 5,
  /** Obras: 3–6 meses. */
  prazo_meses: [3, 6] as [number, number],
};
