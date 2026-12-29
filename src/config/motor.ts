// Motor de jogo (Fase 2, Bloco B): parâmetros do modo rápido e do modo detalhado.

export const MOTOR = {
  /** 'onze': força a partir dos ratings do onze (Fase 2). 'reputacao': cálculo da Fase 1 (para comparar). */
  modo_forca: 'onze' as 'onze' | 'reputacao',
};

/** Peso de marcador por papel no modo rápido (× finalização e minutos). 22/12/2026: os pontas-de-lança e os extremos
 *  marcavam demais (Itália com 9 jogadores ≥ 20 golos de liga numa época; real 2–4). Antes: dc 0,07/0,06; mc_b2b 0,3;
 *  mc_cri 0,22; mo_che 0,6; ext_cla 0,45; ext_inv 0,65; pl_fin 1,2; pl_f9 0,75; pl_piv 1; pl_pre 0,9. */
export const PESO_MARCADOR_PAPEL: Record<string, number> = {
  gr_cla: 0.001, gr_lib: 0.001, dc_def: 0.09, dc_con: 0.08, lat_def: 0.06, lat_ofe: 0.12, ala: 0.15, mdc_tri: 0.08, mdc_con: 0.1,
  mc_b2b: 0.32, mc_cri: 0.24, mc_cob: 0.12, mo_10: 0.45, mo_che: 0.55, ext_cla: 0.45, ext_inv: 0.5, pl_fin: 0.8, pl_f9: 0.55, pl_piv: 0.7, pl_pre: 0.65,
};

/** Peso de cada papel nas assistências (de um jogador típico desse papel). */
export const PESO_ASSIST_PAPEL: Record<string, number> = {
  gr_cla: 0.01, gr_lib: 0.03, dc_def: 0.06, dc_con: 0.12, lat_def: 0.18, lat_ofe: 0.4, ala: 0.45, mdc_tri: 0.12, mdc_con: 0.35,
  mc_b2b: 0.35, mc_cri: 0.6, mc_cob: 0.2, mo_10: 0.8, mo_che: 0.4, ext_cla: 0.7, ext_inv: 0.55, pl_fin: 0.3, pl_f9: 0.6, pl_piv: 0.35, pl_pre: 0.3,
};

/**
 * Quem marca e quem assiste (29/12/2026; o utilizador: os foras de série marcam pouco e os melhores marcadores são iguais em
 * todas as ligas). O peso do papel multiplica-se por (nota do jogador ÷ nota típica do papel) ^ expoente: um jogador normal fica
 * como estava e um fora de série pesa duas a três vezes mais do que um ponta-de-lança normal.
 */
export const AUTORES = {
  /** Nota típica (0–20) de finalização e de criação por papel (a primeira parte do nome). */
  golo: { expoente: 3.7, tipica: { gr: 6, dc: 10.2, lat: 10.6, ala: 10.8, mdc: 11.3, mc: 12, mo: 12.2, ext: 12.2, pl: 13.2 } as Record<string, number> },
  assist: { expoente: 3.3, tipica: { gr: 8, dc: 11.7, lat: 12.8, ala: 13, mdc: 12.6, mc: 13.3, mo: 13.9, ext: 13.8, pl: 12.3 } as Record<string, number> },
  /** Golos de penálti: a fracção dos golos da equipa que é do marcador de serviço (o melhor em campo pelo atributo Penáltis). */
  penaltis: 0.09,
  /** Assistências de bola parada: a fracção que é de quem bate os cantos (o melhor em campo pelo atributo Cantos). */
  cantos: 0.12,
  /** Época inspirada ou apagada de cada jogador (desvio do logaritmo; sorteio próprio por jogador e época). */
  inspiracao: 0.14,
  /** Foras de série (29/12/2026; pedido do utilizador: 40–60 golos em todas as provas numa equipa de topo, mais de 60 só em épocas raras):
   *  avançados e extremos com a nota de finalização `nota` vezes a típica (por inteiro a partir de `cheia`). São regulares: a época varia
   *  só `inspiracao`; pesam mais `peso`; e com a probabilidade `rara` têm uma época excepcional (× `peso_raro`). */
  fora_de_serie: { nota: 1.22, cheia: 1.36, inspiracao: 0.07, peso: 1.1, rara: 0.05, peso_raro: 1.3 },
  /** Revelação de uma época («one season wonder»): um avançado comum, entre as idades e os OVR dados (a perder efeito nas pontas,
   *  `rampa` pontos), a quem numa época tudo sai bem. `chance` por jogador e época. Marca e assiste mais, a equipa cria mais com ele
   *  em campo (`equipa`), o treinador não o tira (`onze`) e no motor 2D tem mais `atributos` nos atributos de quem marca. */
  revelacao: { idade: [18, 29] as [number, number], ovr: [68, 81] as [number, number], rampa: 6, chance: 0.012, golo: 3, assist: 1.6, equipa: 0.14, onze: 0.12,
    atributos: { fin: 4, msb: 3, cmp: 3, dec: 2, pen: 3 } as Record<string, number> },
};

export const RAPIDO = {
  /** Conversão de remates em golos (para o número de remates). */
  conversao: 0.11,
  autogolos: 0.03,
  golos_com_assistencia: 0.78,
  /** 18/12/2026: ~3,4 por jogo (era 3,7; o utilizador achou demasiados). */
  amarelos_por_equipa: 1.7,
  vermelhos_por_equipa: 0.06,
  // 25/12/2026 (realismo): média 3 → 4 por equipa (mais ou menos uma com estas probabilidades), algumas ao intervalo.
  substituicoes_media: 4, sub_mais: 0.35, sub_menos: 0.2, sub_intervalo: 0.1,
  substituicoes_max: 5,
  minuto_sub: [56, 86] as [number, number],
  penalti_base: 0.76,
};

/**
 * Modo detalhado (só no jogo do utilizador): posses e duelos encadeados.
 *   P(duelo) = 0,5 + K × diferença, diferença limitada a ±10 (19 contra 11 → ~70%).
 *   Cada remate é golo com probabilidade igual ao seu xG (sem Poisson por cima).
 */
export const DETALHADO = {
  K: 0.025,
  diferenca_max: 10,
  /** Posses por jogo (as duas equipas) e divisão da posse: 0,5 + k_posse × (construção − pressão adversária). */
  posses_por_jogo: 150,
  k_posse: 0.02,
  /** Fracção das posses que chegam a ataque (antes dos duelos). */
  inicio_ataque: 0.79,
  /** Base de cada duelo (sem diferença): a progressão e a criação passam com esta probabilidade. */
  base_progressao: 0.62,
  // Prompt 13, Bloco 3: recalibradas com as acções (o pé fraco baixa os passes e remates de quem ataca): 0,5 → 0,555 e 0,6 → 0,62.
  // Prompt 13, Bloco 4: com os duelos centrados no par médio do mundo (centroDuelos) a criação baixa para 0,502 (o centro
  // entre os dois modos: no gerado o detalhado fica 0,03–0,14 abaixo do rápido nas ligas fortes, no fm27 até 0,12 acima).
  base_criacao: 0.502,
  base_penetracao: 0.62,
  /** Empatados a partir deste minuto, as duas equipas atacam menos (fracção). */
  cautela_empate: { minuto: 58, reducao: 0.25 }, // Prompt 13: 0,2 → 0,3 (Bloco 3) → 0,25 com os duelos centrados (Bloco 4)
  /** A partir de 4 golos no jogo, as duas equipas atacam menos (por golo a mais). */
  amortecimento_golos: 0.22,
  /** Ritmo do jogo partilhado pelas duas equipas (lognormal, média 1): jogos mais abertos ou mais fechados. */
  ritmo_jogo_desvio: 0.36,
  /** Estado do jogo: por golo de vantagem, a equipa que ganha ataca menos; a que perde ataca mais. */
  estado_jogo: { lider: 0.32, perdedor: 0.02 },
  /** Vantagem da equipa da casa na divisão da posse. */
  posse_casa: 0.02,
  /** Termo de equipa somado à diferença de cada duelo de ataque: peso × (força de ataque − força de defesa adversária) / 10,
   *  com as forças dos ratings do onze (as mesmas do modo rápido). Alinha a sensibilidade dos dois modos. */
  peso_forca_equipa: 0.6,
  /** Tipos de ocasião depois de uma criação bem-sucedida (probabilidades) e xG (intervalo). */
  ocasioes: {
    grande: { p: 0.18, xg: [0.35, 0.45] as [number, number] },
    normal: { p: 0.57, xg: [0.065, 0.125] as [number, number] },
    longe: { p: 0.25, xg: [0.03, 0.05] as [number, number] },
  },
  /** Remates de longe quando a progressão falha mas a equipa ainda remata. */
  remate_apos_falha: 0.08,
  penalti_xg: 0.76,
  /** Faltas por duelo defensivo ganho; fracção na área (penálti); cartões. */
  falta_por_duelo: 0.12,
  falta_na_area: 0.035,
  amarelo_por_falta: 0.135, // 18/12/2026: era 0,16 (amarelos a mais).
  /** Bolas paradas: livres perigosos e cantos por ataque falhado. */
  canto_por_ataque_falhado: 0.18,
  /** Prompt 13: lançamento longo para a área por ataque falhado (só com um especialista; ver config/accoes.ts). */
  lancamento_longo_por_ataque_falhado: 0.06,
  xg_canto: [0.03, 0.08] as [number, number],
  /** O duelo finalizador contra o GR ajusta o xG no máximo ±30%. */
  ajuste_gr_max: 0.3,
  /** Vantagem da equipa da casa nos duelos (pontos de atributo). */
  casa_pontos: 1.0,
};
