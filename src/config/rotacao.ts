// Importância dos jogos e rotação do plantel (Prompt 32, secção 4). Substitui GESTAO_PLANTEL (24/12/2026) e TREINADORES.rotacao.

/** 4.1 Importância de cada jogo (0–1, mostrada em 0–100):
 *  - base por prova e fase; decisivo; adversário muito mais fraco ou muito mais forte;
 *  - liga no fim (≥ `liga_fim` das jornadas): objectivo decidido tira, luta apertada soma; duas derrotas nos últimos três jogos somam;
 *  - 2.ª mão: eliminatória quase resolvida (diferença ≥ `resolvida` golos) tira, apertada soma;
 *  - rivalidade; objectivos da direcção e ambição (a taça e a Europa valem mais para quem as tem como objectivo). */
export const IMPORTANCIA = {
  base: { liga: 0.7, taca: 0.35, taca_final: 1, taca_meias: 0.75, supertaca: 0.7, continental: 0.8, continental_ko: 0.95, outra: 0.5 },
  decisivo: 0.08,
  fraco: 0.82, menos_fraco: 0.2, forte: 1.15, mais_forte: 0.08,
  liga_fim: 0.7, liga_decidida: 0.25, liga_luta: 0.12, forma_ma: 0.08,
  segunda_mao: { resolvida: 3, tira: 0.3, apertada: 0.03 },
  rivalidade: 0.1,
  /** Fase de liga europeia já decidida (apurado ou sem hipóteses nas últimas jornadas). */
  objectivo: 0.08,
  prioridade: { sobe: 0.12, desce: 0.08 },
} as const;

/** 4.2 Escolha do onze: rendimento previsto hoje − custo de o usar + necessidade de minutos. */
export const ROTACAO = {
  /** Jogos à frente que contam no custo (dias e quantos). */
  dias: 10, jogos: 2,
  /** Peso do custo (× a tendência do treinador) e de cada ponto a mais no risco muscular; peso máximo do jogo seguinte face ao de hoje. */
  escala: 10, risco: 0.02, peso_max: 1.5,
  /** Tendência para rodar 0–100 → multiplicador do custo. */
  tendencia: { minimo: 0.75, maximo: 1.2 },
  /** Alterações ao onze-tipo e quantos do eixo central (GR, DC, DC, médio, PL) ficam, em jogos de importância acima de `importante` (o documento
   *  pede no máximo 6 acima de 60; aqui 4 e também nos jogos de liga normais, para nenhum clube passar de 3,5 alterações por jogo). */
  importante: 0.3, max_alteracoes: 4, eixo_minimo: 3,
  /** Condição abaixo disto ou risco vermelho: só joga de início com importância acima de `sempre` ou sem alternativa. */
  condicao_minima: 75, sempre: 0.9, peso_vermelho: 0.5,
  /** Necessidade de minutos: quem precisa de ritmo (abaixo de `ritmo`) e os jovens; × (1 − importância + `base`), mais nos jogos pouco importantes. */
  minutos: { base: 0.15, ritmo: 80, ritmo_amplitude: 40, bonus_ritmo: 0.27, idade_jovem: 21, bonus_jovem: 0.05, moral: 9, bonus_moral: 0.02 },
  /** Regresso de lesão: com este limite de minutos (ou menos) vale menos de início. */
  regresso: { minutos: 60, peso: 0.82 },
  /** Ciência do desporto fraca: erro até tantos pontos na condição que o treinador vê. */
  erro_condicao: 6,
  /** Guarda-redes: roda por taça e estatuto; o n.º 2 joga nas primeiras rondas se o treinador rodar e não for muito pior. */
  gr: { importancia: 0.6, tendencia: 40, diferenca: 14, peso: 0.7 },
  /** Jogo de baixa importância: às vezes testa a 2.ª formação. */
  baixa: 0.5, formacao_teste: 0.25,
} as const;

/** 4.3 Tendência de cada treinador para rodar (0–100): 50 + atributos (1–20, neutro 10) + estilo + acaso estável. */
export const TENDENCIA = {
  base: 50, adaptabilidade: 1.6, gestao: 1.2, jovens: 1.0, ruido: 12,
  estilo: { gegenpressen: 8, futebol_total: 5, tiki_taka: 3, pelas_alas: 0, contra_ataque: 0, jogo_direto: -4, bloco_medio_baixo: -5, catenaccio: -8 } as Record<string, number>,
  /** Política pedida pelo presidente (aceite; em parte vale metade). */
  politica: { pouca: -30, equilibrada: 0, muita: 30 } as Record<string, number>,
} as const;

/** 4.4 Substituições: sai primeiro quem chega mais cansado ao minuto 90 e tem jogo importante a seguir. */
export const SUBS_CARGA = { proximo_importante: 8, dias_proximo: 4, poupar: { diferenca: 2, minuto: 60, bonus: 14 }, limite_minutos: 100 } as const;

/** 4.5 Reacção das pessoas (moral, 1–20). Estrela: entre os `estrelas` melhores do plantel, apta e sem jogar. */
export const REACCAO = {
  estrelas: 3, menor: 0.55, grande: 0.75,
  /** Poupada num jogo menor: aceita, salvo com má gestão de pessoas (probabilidade de cair 1); num jogo grande cai. */
  menor_queda: { base: 0.3, por_gestao: 0.3 }, grande_queda: 0.75,
  /** Suplentes com minutos regulares: hipótese de +1 de moral quando entram e estão abaixo da referência. */
  suplente: 0.25,
  /** Crítica da imprensa e dos adeptos (pontos de satisfação): alterações a partir das quais uma derrota é culpa da rotação. */
  critica: { alteracoes: 5, importancia: 0.45, satisfacao: 1 },
} as const;

/** Registo para os ecrãs: 6 semanas por jogador, jogos e épocas guardados; a partir de que peso um motivo ou uma frase conta. */
export const REGISTO_CARGA = {
  dias: 42, viagens: 12, jogos: 70, epocas: 5,
  motivo: { cansaco: 0.02, custo: 0.02, minutos: 0.015, /** Um jogo seguinte que não vale mais só é razão até tantos dias. */ dias: 5 },
  frases: { maximo: 2, minimo: 0.01, diferenca: 0.01 },
} as const;
