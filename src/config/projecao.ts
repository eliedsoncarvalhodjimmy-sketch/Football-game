// Projecção da classificação (24/12/2026, vista "Plantel e projecção" das tabelas). A nota de cada clube é a média
// pesada das suas três ordens dentro da competição (1 = melhor); a posição projectada é a ordem dessa nota.
export const PROJECAO = {
  /** Pesos: força do plantel e do treinador, última posição, folha salarial. */
  pesos: { forca: 0.4, ultima: 0.3, folha: 0.3 },
  /** Data da fotografia: ligas nacionais e fases de liga europeias (mês 1–12, dia). */
  data_ligas: { mes: 8, dia: 1 },
  data_europa: { mes: 9, dia: 1 },
  /** Dias depois da data em que ainda se tira a fotografia (competição sorteada mais tarde). */
  tolerancia_dias: 30,
  /** Força do plantel: média do OVR dos N melhores da equipa principal. */
  top_plantel: 18,
  /** Treinador: pontos de OVR do plantel por ponto do OVR do treinador (1–20) acima ou abaixo do neutro. */
  treinador_por_ponto: 0.5,
  treinador_neutro: 10,
} as const;
