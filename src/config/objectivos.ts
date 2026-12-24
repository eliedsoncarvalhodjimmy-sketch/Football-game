// Reunião de objectivos (19/12/2026; 24/12/2026: a 28 de Junho, prazo de 7 dias): todos os anos o presidente fixa os objectivos da época com o
// treinador, o chefe de recrutamento, o director financeiro e o director comercial. Desportivos (liga, taça, prova
// continental), financeiros e comerciais (facturação, orçamentos, camisolas, sócios) e de infraestruturas. Os números
// recomendados dependem da ambição desportiva escolhida; o plano de recrutamento sai da reunião (orçamento e perfil).

export const OBJECTIVOS_EPOCA = {
  /** Dia da reunião (mês 0-based) e até quando ainda se faz, se a carreira começar depois. */
  reuniao: { mes: 5, dia: 28 },
  ate: { mes: 7, dia: 31 },
  /** Sem decisão do presidente em x dias, ficam as recomendações da equipa. */
  prazo_dias: 7,
  /** Posição esperada na liga: mistura do lugar pela força do onze e pela reputação. */
  peso_forca: 0.6,
  /** Realismo de um alvo de liga: lugares acima do esperado (≤0 realista; 1–2 ambicioso; ≥3 irrealista); abaixo do
   *  esperado por `conservador` ou mais, conservador. */
  liga: { ambicioso: 1, irrealista: 3, conservador: 4 },
  /** Taça: lugar do clube pela força entre os da taça → fase esperada (0 nada, 1 quartos, 2 meia, 3 final, 4 título). */
  taca_lugar: [[1, 3], [3, 2], [8, 1]] as [number, number][],
  /** Prova continental: percentil pela reputação → fase esperada (1 fase de liga … 7 título). */
  cont_percentil: [[0.06, 5], [0.15, 4], [0.3, 3], [0.6, 2]] as [number, number][],
  /** Facturação: + por lugar de ambição na liga (alvo acima do esperado; abaixo conta o esperado), + por fase
   *  continental e de taça. */
  receita: { por_lugar: 0.012, cont: [0, 0.03, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16], taca: [0, 0.005, 0.01, 0.015, 0.02] },
  /** Salários: + por lugar de ambição (limite do fair play por cima). Transferências: + por lugar; o chefe pede
   *  necessidades × valor de um reforço; o financeiro deixa até à caixa acima de `reserva_meses` de receita. */
  salarios_por_lugar: 0.03,
  transf_por_lugar: 0.12,
  reforco_fraccao_valor: 0.6,
  reserva_meses: 2,
  /** Camisolas e sócios: crescimento base e por ambição. */
  camisolas: { por_lugar: 0.02, cont: 0.015 },
  socios: { base: 2, por_lugar: 0.6, cont: 0.5, maximo: 25 },
  /** Infraestrutura: obra recomendada se couber no orçamento de infraestruturas mais esta fracção da caixa livre
   *  depois das transferências. */
  infra_fraccao_caixa: 0.5,
  /** Tolerâncias das aprovações (fracção acima da recomendação ainda aceite). */
  tolerancia: { faturacao: 0.1, salarios: 0.05, camisolas: 0.1, socios: 1, transf_minimo: 0.8 },
} as const;
