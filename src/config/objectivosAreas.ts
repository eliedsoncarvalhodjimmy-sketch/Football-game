// Objectivos por áreas (24/12/2026, protótipo aprovado): Resumo (confiança do dono), Categorias de base, Infraestruturais,
// Financeiro e Comercial, Sucesso nacional e Sucesso continental. O presidente dá a cada área uma prioridade (1 Crítica …
// 5 Muito baixa) que orienta o staff e o Planeamento de Mercado (30 de Junho). Cada área tem objectivos de curto (1 ano),
// médio (2–3 anos) e longo prazo (4–5 anos); na época seguinte os de médio passam a curto e os de longo a médio.

export const AREAS = ['base', 'infra', 'financeiro', 'nacional', 'continental'] as const;
export type Area = (typeof AREAS)[number];
export type HorizonteObj = 'curto' | 'medio' | 'longo';

export const OBJ_AREAS = {
  nome: { resumo: 'Resumo', base: 'Categorias de base', infra: 'Infraestruturais', financeiro: 'Financeiro e Comercial', nacional: 'Sucesso nacional', continental: 'Sucesso continental' } as Record<Area | 'resumo', string>,
  desc: {
    resumo: 'A confiança do dono depende de quanto cumpres de cada objectivo, pesado pela prioridade.',
    base: 'Captação dos olheiros de jovens, Sub-21 e Sub-18, e facturação com a venda de jovens formados no clube.',
    infra: 'Estádio, centro de treino, academia, departamento médico e rede de recrutamento.',
    financeiro: 'Facturação, folha salarial, lucro no fecho do ano (10 de Junho), camisolas, adeptos, sócios e dívida.',
    nacional: 'O desempenho na liga e na taça do país.',
    continental: 'O desempenho nas competições continentais.',
  } as Record<Area | 'resumo', string>,
  prioridade: ['Crítica', 'Alta', 'Média', 'Baixa', 'Muito baixa'],
  /** Peso de cada prioridade (1–5) na confiança do dono. */
  peso_prioridade: [5, 4, 3, 2, 1],
  /** Peso de cada horizonte na confiança: conta sobretudo o curto prazo. */
  peso_horizonte: { curto: 1, medio: 0.5, longo: 0.25 } as Record<HorizonteObj, number>,
  /** Anos até ao fim do prazo (contando a época que se planeia): curto 1, médio 3, longo 5. */
  anos: { curto: 1, medio: 3, longo: 5 } as Record<HorizonteObj, number>,
  /** Prioridades recomendadas pelo arquétipo do dono (ordem das áreas em AREAS); sem arquétipo, `padrao`. */
  prioridade_arquetipo: {
    formador: [1, 3, 2, 2, 4], vendedor: [1, 4, 1, 3, 4], magnata_impaciente: [4, 3, 3, 1, 1], tradicional: [2, 3, 2, 1, 3],
    comprador_estrelas: [5, 3, 3, 1, 1], analitico: [2, 3, 1, 2, 3],
  } as Record<string, number[]>,
  padrao: [3, 3, 2, 2, 3],
  /** Categorias de base: nomes por olheiro de jovens na época; venda de formados (fracção do valor dos formados no
   *  plantel; ×`mult_formador` nos donos formador/vendedor); opções em fracções da recomendação. */
  base: { nomes_por_olheiro: 10, vendas_fraccao: 0.2, mult_formador: 1.5, opcoes: [0.6, 1, 1.5], sub21_top: [1, 4, 8], minimo_vendas: 250_000 },
  /** Infraestruturais: níveis a subir no médio prazo; capacidade do estádio no longo (fracções da actual). */
  infra: { capacidade: [1.1, 1.25, 1.5], nivel_max: 10 },
  /** Financeiro: lucro no fecho (fracção da receita); dívida (redução %); adeptos (%); facturação no longo prazo. */
  financeiro: { lucro: [0, 0.03, 0.08], divida: [10, 20, 35], adeptos: [5, 10, 15], faturacao_longo: [1.2, 1.35, 1.55] },
  /** Planeamento de Mercado (30 de Junho): sem decisão em `prazo_dias`, fica o plano do chefe de recrutamento. */
  planeamento: { mes: 5, dia: 30, prazo_dias: 7, max_posicoes: 9, max_vendas: 6, idade_venda: 31, valor_fraccao: 0.5 },
  /** Confiança (0–100): faixas para o texto do Resumo. */
  confianca: { alta: 75, estavel: 50 },
} as const;
