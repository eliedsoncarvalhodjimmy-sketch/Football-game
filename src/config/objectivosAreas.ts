// Objectivos por áreas (24/12/2026; só de curto prazo desde 27/12/2026): Resumo (confiança do dono), Categorias de base,
// Infraestruturas, Financeiro e Comercial, Sucesso nacional e Sucesso continental. O presidente dá a cada área uma
// prioridade (1 Crítica … 5 Muito baixa) que orienta o staff e o Planeamento de Mercado (30 de Junho). Todos os
// objectivos são da época que se planeia.

export const AREAS = ['base', 'infra', 'financeiro', 'nacional', 'continental'] as const;
export type Area = (typeof AREAS)[number];

export const OBJ_AREAS = {
  nome: { base: 'Categorias de base', infra: 'Infraestruturas', financeiro: 'Financeiro e Comercial', nacional: 'Sucesso nacional', continental: 'Sucesso continental' } as Record<Area, string>,
  /** Ordem das áreas no ecrã. */
  ordem: ['nacional', 'continental', 'financeiro', 'base', 'infra'] as Area[],
  prioridade: ['Crítica', 'Alta', 'Média', 'Baixa', 'Muito baixa'],
  /** Peso de cada prioridade (1–5) na confiança do dono. */
  peso_prioridade: [5, 4, 3, 2, 1],
  /** Prioridades recomendadas pelo arquétipo do dono (ordem das áreas em AREAS); sem arquétipo, `padrao`. */
  prioridade_arquetipo: {
    formador: [1, 3, 2, 2, 4], vendedor: [1, 4, 1, 3, 4], magnata_impaciente: [4, 3, 3, 1, 1], tradicional: [2, 3, 2, 1, 3],
    comprador_estrelas: [5, 3, 3, 1, 1], analitico: [2, 3, 1, 2, 3],
  } as Record<string, number[]>,
  padrao: [3, 3, 2, 2, 3],
  /** Categorias de base: nomes por olheiro de jovens na época; venda de formados (fracção do valor dos formados no
   *  plantel; ×`mult_formador` nos donos formador/vendedor); opções em fracções da recomendação. */
  base: { nomes_por_olheiro: 10, vendas_fraccao: 0.2, mult_formador: 1.5, opcoes: [0.6, 1, 1.5], sub21_top: [1, 4, 8], minimo_vendas: 250_000 },
  /** Financeiro: lucro no fecho (fracção da receita). */
  financeiro: { lucro: [0, 0.03, 0.08] },
  /** Planeamento de Mercado (30 de Junho): sem decisão em `prazo_dias`, fica o plano do chefe de recrutamento.
   *  Prioridade de cada posição pelo motivo (1 Crítica … 5 Muito baixa); uma área crítica sobe um nível, uma de
   *  prioridade baixa desce um. */
  planeamento: { mes: 5, dia: 30, prazo_dias: 7, max_posicoes: 9, prioridade_motivo: { profundidade: 2, qualidade: 3, sucessao: 4 } as Record<string, number> },
  /** Confiança (0–100): faixas para o texto do Resumo. */
  confianca: { alta: 75, estavel: 50 },
} as const;
