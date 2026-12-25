// Condição física, intensidade do treino e recuperação (18/12/2026).

/** Intensidade do treino escolhida por clube: 0 = o treinador decide (por defeito), depois as três intensidades. */
export const ESCOLHAS_TREINO = ['auto', 'leve', 'normal', 'intensa'] as const;
export type EscolhaTreino = (typeof ESCOLHAS_TREINO)[number];
export type IntensidadeTreino = Exclude<EscolhaTreino, 'auto'>;

/** Efeitos de cada intensidade: recuperação da condição (×), pontos de desenvolvimento (somam ao "desenvolvimento" do
 *  treinador na evolução mensal) e taxa de lesões (×). */
export const INTENSIDADE_TREINO: Record<IntensidadeTreino, { nome: string; recuperacao: number; desenvolvimento: number; lesoes: number; texto: string }> = {
  leve: { nome: 'Leve', recuperacao: 1.3, desenvolvimento: -1, lesoes: 0.85, texto: 'recuperam mais depressa e lesionam-se menos, mas evoluem menos' },
  normal: { nome: 'Normal', recuperacao: 1, desenvolvimento: 0, lesoes: 1, texto: 'equilíbrio entre recuperação e evolução' },
  intensa: { nome: 'Intensa', recuperacao: 0.75, desenvolvimento: 1, lesoes: 1.2, texto: 'evoluem mais, mas recuperam mais devagar e lesionam-se mais' },
};

/** O treinador decide (clubes da IA e "o treinador decide"): treino leve com o plantel cansado (condição média dos 16
 *  mais usados abaixo de `cansado`), intenso na pré-temporada (meses) ou com o plantel fresco e um treinador formador. */
export const TREINO_AUTO = { cansado: 88, fresco: 97, desenvolvimento_intenso: 14, meses_intenso: [7] as number[], plantel: 16 };

/** Recuperação da condição pelo clube: factor = 1 + fisioterapia × (fisioterapia do fisioterapeuta − 10)
 *  + condicao_fisica × (condição física do preparador físico − 10), limitado a ±limite; × (1 + medico × (nível médico − 5)). */
export const RECUPERACAO_CLUBE = { fisioterapia: 0.025, condicao_fisica: 0.012, limite: 0.3, medico: 0.02 };

/** Condição física (24/12/2026, pedido do utilizador: os jogadores quase não se cansavam). Além da perda por jogo e da
 *  recuperação diária (ESTADO), há:
 *  - fadiga acumulada (0–100): sobe `fadiga_por_jogo` por 90 minutos (× intensidade, × cansaço do jogador) e desce
 *    exponencialmente (constante de `fadiga_tau` dias); a condição máxima fica em 100 − fadiga × `fadiga_tecto`;
 *  - ritmo de jogo (0–100): sobe `ritmo_por_jogo` por 90 minutos, desce `ritmo_perda_dia` por dia ao fim de
 *    `ritmo_folga` dias sem jogar (o treino segura-o em `ritmo_treino`); abaixo de `ritmo_tecto.abaixo` tira (abaixo − ritmo) × por_ponto à condição máxima;
 *  - moral: recuperação × (1 + `moral` × (moral − 13));
 *  - regresso de lesão: a condição recomeça em `retorno_lesao.base` − dias de lesão × por_dia (mínimo `minimo`) e o
 *    ritmo perde `ritmo_perda_dia` por dia de lesão;
 *  - intensidade do jogo: jogos decisivos, dérbis e prolongamento cansam mais. */
export const CONDICAO = {
  fadiga_por_jogo: 9, fadiga_tau: 16, fadiga_tecto: 0.3,
  ritmo_por_jogo: 14, ritmo_perda_dia: 1.5, ritmo_folga: 6, ritmo_treino: 40, ritmo_tecto: { abaixo: 55, por_ponto: 0.35 },
  moral: 0.012,
  retorno_lesao: { base: 78, por_dia: 0.12, minimo: 55 },
  intensidade: { decisivo: 1.08, rival: 1.06 },
};

/** Gestão do plantel pelo treinador (24/12/2026): importância de cada jogo (0–1) e rotação.
 *  - base por tipo: liga, taça (por fase: rondas iniciais menos), supertaça, continental (fase de liga / eliminatórias);
 *  - adversário muito mais fraco (força < `fraco` × a nossa) tira `menos_fraco`; muito mais forte soma `mais_forte`;
 *  - liga no fim (≥ `liga_fim` das jornadas): objectivo praticamente garantido ou perdido tira `liga_decidida`;
 *    luta apertada (título, Europa, descida) soma `liga_luta`; 2 derrotas nos últimos 3 jogos somam `forma_ma`;
 *  - jogo mais importante dentro de `proximo_dias` dias tira `proximo_importante`;
 *  - limiar de rotação = limiar do treinador + (`referencia` − importância) × `limiar_por_importancia`; com importância
 *    abaixo de `baixa`, os jovens (≤ `idade_jovem`) e quem tem pouco ritmo ganham `bonus_ritmo` e, com probabilidade
 *    `formacao_teste`, o treinador testa a 2.ª formação. */
export const GESTAO_PLANTEL = {
  base: { liga: 0.7, taca: 0.35, taca_final: 1, taca_meias: 0.75, supertaca: 0.7, continental: 0.8, continental_ko: 0.95, outra: 0.5 },
  decisivo: 0.08,
  fraco: 0.82, menos_fraco: 0.2, forte: 1.15, mais_forte: 0.08,
  liga_fim: 0.7, liga_decidida: 0.25, liga_luta: 0.12, forma_ma: 0.08,
  proximo_dias: 4, proximo_importante: 0.15,
  referencia: 0.7, limiar_por_importancia: 22,
  baixa: 0.5, idade_jovem: 21, bonus_ritmo: 0.1, ritmo_baixo: 50, formacao_teste: 0.25,
  /** Poupar os mais usados (25/12/2026: menos na liga, mais nas taças — a parte da importância vai ao quadrado): peso × (1 − poupar × (1 − importância)² × min(1, fadiga ÷ fadiga_ref)) (não no guarda-redes). */
  poupar: 0.5, fadiga_ref: 30,
};
