// Direcção dos clubes (Prompt 16, Bloco A; DECISIONS 269): Presidente (arquétipo) e Director Desportivo (atributos 1–20)
// em todos os clubes. Todos os números afináveis aqui.

export const ARQUETIPOS_PRESIDENTE = ['ambicioso', 'prudente', 'tradicionalista', 'mediatico', 'formador'] as const;
export type ArquetipoPresidente = (typeof ARQUETIPOS_PRESIDENTE)[number];

export const NOME_ARQ_PRESIDENTE: Record<ArquetipoPresidente, string> = {
  ambicioso: 'Ambicioso', prudente: 'Financeiro prudente', tradicionalista: 'Tradicionalista', mediatico: 'Vaidoso / mediático', formador: 'Formador',
};

/**
 * Efeitos do arquétipo do presidente:
 * - orcamento: multiplica o orçamento de transferências de cada janela;
 * - divida: soma à tolerância à dívida (fracção da receita) do dono (Prompt 12);
 * - paciencia: multiplica a paciência com o treinador (mais alto = despede menos);
 * - idolo: multiplica o preço pedido por um ídolo do clube (titular dos 5 melhores há anos no clube);
 * - objectivo: lugares que o objectivo da época sobe (+) ou desce (−) face ao esperado pela reputação;
 * - pressao: soma à pressão da época (0–1).
 */
export const EFEITO_PRESIDENTE: Record<ArquetipoPresidente, { orcamento: number; divida: number; paciencia: number; idolo: number; objectivo: number; pressao: number }> = {
  ambicioso: { orcamento: 1.15, divida: 0.1, paciencia: 0.85, idolo: 1.1, objectivo: 2, pressao: 0.1 },
  prudente: { orcamento: 0.85, divida: -0.15, paciencia: 1.1, idolo: 0.95, objectivo: -1, pressao: -0.05 },
  tradicionalista: { orcamento: 0.95, divida: -0.05, paciencia: 1.2, idolo: 1.3, objectivo: 0, pressao: 0 },
  mediatico: { orcamento: 1.1, divida: 0.05, paciencia: 0.75, idolo: 0.9, objectivo: 1, pressao: 0.15 },
  formador: { orcamento: 0.9, divida: -0.05, paciencia: 1.25, idolo: 1.1, objectivo: 0, pressao: -0.05 },
};

/** Ídolo: um dos 5 melhores do plantel, no clube há pelo menos x anos (o mesmo critério do arquétipo tradicional). */
export const IDOLO = { top: 5, anos: 4 };

/** Pesos do arquétipo do presidente gerado, pelo tipo de dono (o resto: 1). */
export const PESOS_ARQ_PRESIDENTE: Record<string, Partial<Record<ArquetipoPresidente, number>>> = {
  familia: { tradicionalista: 2, prudente: 1.5, formador: 1.2 },
  bilionario: { ambicioso: 2.5, mediatico: 2 },
  estado: { ambicioso: 3, mediatico: 1.5, prudente: 0.4 },
  adeptos: { tradicionalista: 2, formador: 1.8, prudente: 1.2, mediatico: 1.2 },
  investimento: { prudente: 2.5, formador: 1.2 },
  multiclube: { prudente: 1.8, formador: 2 },
};

/** Arquétipo de um presidente real a partir da personalidade e dos atributos do FM (1–20): o maior destes sinais. */
export const SINAIS_PRESIDENTE_FM: Record<ArquetipoPresidente, string[]> = {
  ambicioso: ['personalidade_ambition'],
  prudente: ['personalidade_professionalism', 'personalidade_pressure'],
  tradicionalista: ['personalidade_loyalty'],
  mediatico: ['personalidade_controversy', 'personalidade_temperament'],
  formador: ['trabalho_jovens', 'avaliar_potencial'],
};

export const ATRIBUTOS_DD = ['negociacao', 'rede', 'jovens', 'planeamento', 'adaptacao'] as const;
export type AtributoDD = (typeof ATRIBUTOS_DD)[number];
export const NOME_ATR_DD: Record<AtributoDD, string> = {
  negociacao: 'Negociação', rede: 'Rede de scouting', jovens: 'Olho para jovens', planeamento: 'Planeamento', adaptacao: 'Adaptação ao treinador',
};

/** Atributo do DD → colunas do FM27 (média, já em 1–20). */
export const DD_FM: Record<AtributoDD, string[]> = {
  negociacao: ['negociacao'],
  rede: ['avaliar_capacidade', 'analise_dados'],
  jovens: ['avaliar_potencial', 'trabalho_jovens'],
  planeamento: ['gestao_pessoas', 'avaliar_staff', 'determinacao'],
  adaptacao: ['adaptabilidade', 'conhecimento_tatico'],
};

/** Funções do FM27 aceites como presidente e como DD (por ordem de preferência). */
export const FUNCOES_FM = {
  presidente: ['presidente', 'presidente do conselho'],
  dd: ['director desportivo', 'director técnico'],
};

/**
 * Efeitos do DD no mercado da IA (por ponto acima/abaixo de 10, numa escala de 10 pontos: (atributo − 10) / 10):
 * - negociacao: oferta inicial (−) e lance máximo (−) do comprador; preço pedido (+) do vendedor;
 * - rede: candidatos vistos por necessidade (base ± x) e bónus às pechinchas (preço abaixo do valor);
 * - jovens: bónus aos candidatos até x anos;
 * - planeamento: probabilidade de abordagem por semana fora da última semana da janela (os maus deixam para o fim);
 * - adaptacao: peso da posição natural (servir mesmo a necessidade, no estilo do treinador).
 */
export const EFEITO_DD = {
  oferta_inicial: 0.08,
  lance_maximo: 0.08,
  preco_pedido: 0.06,
  /** Prompt 20: o DD reduz (ou aumenta) o desconto dos excedentes à venda em x × nível (−1..1). */
  excedente_desconto: 0.4,
  candidatos_base: 15,
  candidatos_por_ponto: 6,
  pechincha_bonus: 3,
  jovens_idade: 21,
  jovens_bonus: 2,
  planeamento_prob: 0.25,
  adaptacao_natural: 0.6,
};

/** Geração (σ à volta da média por reputação) e reputação (1–100). */
export const GERACAO_DIRECCAO = {
  /** Média dos atributos do DD = base + reputação do clube × x. */
  dd_base: 7, dd_por_reputacao: 0.08, dd_sigma: 2.5,
  idade_presidente: [42, 76] as [number, number],
  idade_dd: [34, 66] as [number, number],
};

/** Um DD livre só aceita clubes com reputação de pelo menos a dele − x. */
export const DD_ACEITA = 15;

/** Mudanças (fim de época). */
export const MUDANCAS_DIRECCAO = {
  /** DD: despedido pelo presidente quando o objectivo falha, com x anos de casa, probabilidade p (× (2 − paciência)). */
  dd_despede_anos: 2, dd_despede_prob: 0.35,
  /** Reforma do DD: a partir de x anos, probabilidade por ano. */
  dd_reforma: 67, dd_reforma_prob: 0.4,
  /** Presidente: reforma/saída a partir de x anos; eleições nos clubes de sócios a cada n anos (perde com probabilidade p se falhou). */
  presidente_reforma: 78, presidente_reforma_prob: 0.3,
  eleicoes_anos: 4, eleicoes_perde: 0.5,
  /** DD livres no mercado: quantos por época. */
  dd_livres: 24,
};
