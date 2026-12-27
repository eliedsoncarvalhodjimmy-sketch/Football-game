// Ratings de equipa (Fase 2, Bloco B), calculados a partir do onze, dos papéis e da táctica.
// Cada rating está na escala 1–20 (como os atributos). O motor não lê o OVR.
//
//   pontuação do jogador num rating = média dos seus atributos com os pesos desse rating
//   rating da equipa = Σ (contribuição do papel × pontuação × factor do jogador) / referência do rating
//   factor do jogador = familiaridade com a posição × adequação ao papel (face ao seu melhor papel na posição)
//
// Depois: índices de ataque e de defesa (combinações dos ratings) → escala de força da Fase 1
// (para os golos esperados usarem a mesma fórmula e a mesma calibração) → modificadores (±15% no total).

export const RATINGS = ['construcao', 'criacao', 'finalizacao', 'pressao', 'defesa_area', 'transicao', 'aereo', 'bolas_paradas', 'gr'] as const;
export type Rating = (typeof RATINGS)[number];

export const NOME_RATING: Record<Rating, string> = {
  construcao: 'Construção', criacao: 'Criação', finalizacao: 'Finalização', pressao: 'Pressão', defesa_area: 'Defesa da área',
  transicao: 'Transição defensiva', aereo: 'Jogo aéreo', bolas_paradas: 'Bolas paradas', gr: 'Guarda-redes',
};

/**
 * Cada rating é uma combinação das acções de config/accoes.ts (Prompt 13, Bloco 3): o modo rápido usa os
 * mesmos pesos que o detalhado e o 2D, sem fórmulas duplicadas. 'at' = executar a acção, 'def' = opor-se.
 * Os pesos de cada rating são normalizados; o pé fraco entra nas acções com pé (passes, cruzamentos, remates).
 */
export const COMPOSICAO_RATING: Record<Exclude<Rating, 'bolas_paradas'>, Record<string, number>> = {
  construcao: { 'passe_curto.at': 0.4, 'recepcao.at': 0.25, 'passe_longo.at': 0.15, 'pressao.def': 0.2 },
  criacao: { 'passe_curto.at': 0.2, 'passe_longo.at': 0.15, 'drible.at': 0.25, 'cruzamento.at': 0.2, 'corrida.at': 0.2 },
  finalizacao: { 'finalizacao.at': 0.55, 'isolado.at': 0.15, 'remate_longe.at': 0.15, 'aereo.at': 0.15 },
  pressao: { 'pressao.at': 0.7, 'recepcao.def': 0.3 },
  defesa_area: { 'drible.def': 0.3, 'cruzamento.def': 0.25, 'aereo.def': 0.25, 'corrida.def': 0.2 },
  transicao: { 'corrida.def': 0.45, 'passe_curto.def': 0.35, 'choque.def': 0.2 },
  aereo: { 'aereo.at': 0.5, 'aereo.def': 0.5 },
  /** Guarda-redes: as acções em que se opõe (remates, isolados, cruzamentos, saídas) e as reposições. */
  gr: { 'finalizacao.def': 0.35, 'isolado.def': 0.15, 'remate_longe.def': 0.15, 'cruzamento_gr.def': 0.15, 'saida_gr.def': 0.1, 'reposicao_longa.at': 0.05, 'reposicao_curta.at': 0.05 },
};

/** Bolas paradas: o melhor marcador (média das acções canto e livre) e o jogo aéreo da equipa. */
export const BOLAS_PARADAS_RATING = { marcador: 0.5, aereo: 0.5, accoes: ['canto', 'livre'] as const };

/** Soma das contribuições de cada papel de campo, depois de normalizadas (os valores abaixo dão as proporções). */
export const SOMA_CONTRIBUICAO = 2.2;

/** Contribuição de cada papel para cada rating (0 = não contribui); normalizadas para somar SOMA_CONTRIBUICAO. */
export const CONTRIBUICAO: Record<string, Partial<Record<Rating, number>>> = {
  gr_cla: { gr: 1, construcao: 0.1 },
  gr_lib: { gr: 1, construcao: 0.35, transicao: 0.3 },
  dc_def: { defesa_area: 1.2, aereo: 1, transicao: 0.6, construcao: 0.15 },
  dc_con: { defesa_area: 1.0, aereo: 0.8, transicao: 0.5, construcao: 0.6 },
  lat_def: { defesa_area: 0.7, transicao: 0.7, pressao: 0.3, construcao: 0.2, criacao: 0.1 },
  lat_ofe: { defesa_area: 0.4, transicao: 0.4, criacao: 0.5, construcao: 0.3, pressao: 0.4 },
  ala: { criacao: 0.6, transicao: 0.4, pressao: 0.5, defesa_area: 0.35, construcao: 0.3 },
  mdc_tri: { defesa_area: 0.6, pressao: 0.6, transicao: 0.8, construcao: 0.3, aereo: 0.3 },
  mdc_con: { construcao: 1.0, criacao: 0.4, transicao: 0.5, pressao: 0.3, defesa_area: 0.3 },
  mc_b2b: { pressao: 0.8, construcao: 0.5, criacao: 0.4, finalizacao: 0.25, transicao: 0.5, defesa_area: 0.2 },
  mc_cri: { construcao: 0.8, criacao: 0.9, finalizacao: 0.15, pressao: 0.3 },
  mc_cob: { transicao: 0.7, pressao: 0.6, defesa_area: 0.4, construcao: 0.6, criacao: 0.2 },
  mo_10: { criacao: 1.2, construcao: 0.5, finalizacao: 0.35, pressao: 0.25 },
  mo_che: { finalizacao: 0.7, criacao: 0.6, pressao: 0.4 },
  ext_cla: { criacao: 0.9, finalizacao: 0.3, pressao: 0.35 },
  ext_inv: { criacao: 0.6, finalizacao: 0.65, pressao: 0.35 },
  pl_fin: { finalizacao: 1.3, aereo: 0.3, pressao: 0.2 },
  pl_f9: { criacao: 0.9, construcao: 0.5, finalizacao: 0.6, pressao: 0.3 },
  pl_piv: { finalizacao: 0.9, aereo: 0.8, criacao: 0.3 },
  pl_pre: { pressao: 1.0, finalizacao: 0.8, transicao: 0.2 },
};

/**
 * Sinergia do falso 9: com um falso 9 adequado, os médios interiores (box-to-box, segundo médio)
 * aparecem mais na área. A contribuição deles para a finalização sobe na proporção da adequação do 9.
 */
export const SINERGIA_FALSO9 = {
  finalizacao_interiores: 0.35,
  /** Combinações (tabelinhas com o 9 que recua): criação extra dos interiores. */
  criacao_combinacao: 0.3,
  /** Modo detalhado: probabilidade (× sinergia) de uma criação falhada ser repetida numa tabelinha com o falso 9. */
  tabelinha: 0.35,
  /** A sinergia vai de 0 (adequação ao papel de falso 9 ≤ mínima) a 1 (adequação = referência), até 1,2. */
  adequacao_minima: 13,
  adequacao_referencia: 17,
};

/** Penalização por jogar num papel para o qual é menos adequado do que ao seu melhor papel da posição (por ponto 1–20). */
export const PENALIZACAO_PAPEL = { por_ponto: 0.08, maximo: 0.4 };

/** Índices de ataque e de defesa: pesos dos ratings (somam 1). */
export const INDICE_ATAQUE: Partial<Record<Rating, number>> = { construcao: 0.18, criacao: 0.27, finalizacao: 0.45, bolas_paradas: 0.05, aereo: 0.05 };
export const INDICE_DEFESA: Partial<Record<Rating, number>> = { pressao: 0.2, defesa_area: 0.35, transicao: 0.2, gr: 0.2, aereo: 0.05 };

/**
 * Conversão índice (1–20) → força (escala da Fase 1): força = a + b × índice.
 * Calibrada com `scripts/calibrar-ratings.ts` (regressão entre os onzes gerados e a força da Fase 1).
 */
export const CONVERSAO_FORCA = {
  // Prompt 13, Bloco 3: ratings a partir das acções; a conversão anterior transporta-se pelas duas regressões
  // (antes/depois, semente 2026, modo gerado) para cada clube manter a sua força: r 0,743→0,757 (ataque), 0,813→0,813 (defesa).
  ataque: { a: -36.537, b: 6.998 },
  defesa: { a: -52.609, b: 8.206 },
  /** Assimetria ataque/defesa conservada (0 = iguais à média da equipa; 1 = tal como saem dos índices).
   *  Os índices dependem de atributos concretos e a conversão amplifica a diferença entre eles. */
  assimetria: 0.5,
};

/** Modificadores (fracção da força). Cada um tem o seu limite; o total é limitado a ±15%. */
export const MODIFICADORES = {
  limite_total: 0.15,
  moral: { limite: 0.05, referencia: 13, por_ponto: 0.0075 },
  forma: { limite: 0.04, referencia: 6.6, por_ponto: 0.04 },
  /** Cansaço: média da condição do onze abaixo do limiar tira rendimento (18/12/2026: 80 → 90, 0,004 → 0,006 por ponto,
   *  limite 8% → 10%, para a condição pesar a sério). */
  cansaco: { limiar: 90, por_ponto: 0.006, limite: 0.1 },
  /** Entrosamento (0–100) do onze com a táctica. */
  /** 25/12/2026: referência = média do mundo no novo modelo (src/config/entrosamento.ts); 10 pontos valem 2% da força. */
  entrosamento: { referencia: 66, por_ponto: 0.002, limite: 0.05 },
  /** Treinador: adequação da táctica ao plantel. O que ele e o staff sabem entra por src/config/staffEfeitos.ts (Prompt 31). */
  treinador: { adequacao: 0.03, limite: 0.05 },
  /** Forma da época do clube (o "choque de forma" da Fase 1, σ em fracção da força). Fica fora do limite total:
   *  é o nível do clube na época, não um modificador do jogo. */
  // 25/12/2026: desvio 0,108 → 0,055 (metade): a sorte da época mandava mais do que o plantel nos campeões.
  forma_epoca: { desvio: 0.055, limite: 0.11 },
  /** Rivalidade: mais variância nos golos esperados (sem mudar a média) e mais cartões. */
  rivalidade: { desvio_xg: 0.15, cartoes: 1.3 },
  /** Factor casa extra: estádio cheio (até) e adversário de outra confederação. */
  casa: { estadio_cheio: 0.02, outra_confederacao: 0.04 },
};
