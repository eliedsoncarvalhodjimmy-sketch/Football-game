// Motor 2D táctico — Fase 6 (docs/tactics/MOTOR_2D.md, secção 13): integração no jogo do utilizador.

/** O jogo do utilizador no modo detalhado (motor 2D). Os modificadores do modo rápido (moral, forma, treinador, forma
 *  da época) multiplicam os atributos com este peso; a equipa da casa tem uma vantagem (fracção dos atributos). */
export const JOGO_2D = {
  /** Liga o motor 2D aos jogos do clube do utilizador (os outros jogos continuam no modo rápido). */
  activo: true,
  peso_modificadores: 1,
  /** Força relativa: os atributos multiplicam por (2 × força / (força + força do adversário)) ^ amplificacao. */
  amplificacao: 0.1,
  vantagem_casa: 0.13,
  /** Atributos de finalização no motor 2D = base + por_ponto × atributo (29/12/2026; antes × 1,38 até 20: qualquer ponta-de-lança razoável
   *  chegava ao máximo, o comum marcava como o fora de série e o ponta fazia metade dos golos da equipa). Os clubes reais têm finalização mais
   *  baixa do que os plantéis de teste do motor; a base acerta as médias de golos; o ponta-de-lança (que já remata de mais perto) soma `ponta` (negativo). */
  finalizacao: { base: 11.7, por_ponto: 0.4, ponta: -0.8 }, atributos_finalizacao: ['fin', 'cmp', 'rld', 'cab'] as string[],
  atributo_max: 20,
};

/** Golos do motor 2D acertados aos golos esperados do modelo calibrado (29/12/2026). Medido em 221 jogos com dados reais: o que uma equipa cria no
 *  2D é ≈ e^(base + ataque[estilo] + contra[estilo do adversário]) × esperados^expoente — o tiki-taka criava metade do devido, o gegenpressing
 *  mais do que devia e as equipas muito superiores ficavam aquém. O factor = esperados ÷ isso (entre os limites) fixa-se antes do jogo: o que o
 *  utilizador muda durante o jogo continua a contar. Uma parte vai para a vontade de rematar, outra para a qualidade do remate (erro e defesas). */
export const AJUSTE_GOLOS = {
  base: -0.06, expoente: 0.42, limites: [0.45, 4] as [number, number],
  ataque: { bloco_medio_baixo: 0.06, catenaccio: -0.33, contra_ataque: 0.2, futebol_total: -0.25, gegenpressen: 0.52, jogo_direto: -0.1, pelas_alas: 0.3, tiki_taka: -0.85 } as Record<string, number>,
  contra: { bloco_medio_baixo: 0.24, catenaccio: 0.49, contra_ataque: 0.32, futebol_total: -0.28, gegenpressen: -0.49, jogo_direto: 0.03, pelas_alas: 0.08, tiki_taka: -0.39 } as Record<string, number>,
  /** Expoentes do factor: na decisão de rematar, no erro do remate, nas defesas do guarda-redes e no xG mostrado. */
  decisao: 0.7, erro: 0.35, defesa: 0.55, xg: 0.7,
};

/** Centro de jogo (17/12/2026): o ecrã reproduz o filme do jogo (jogado uma vez, no worker). A 1×, um minuto de jogo
 *  passa num segundo (90 s o jogo todo). Bateria: no máximo 30 imagens por segundo. */
/** 17/12/2026 (o utilizador achou a animação muito corrida): a 1×, 30 s de jogo por segundo fora dos lances; nos lances
 *  (remates, cabeceamentos, penáltis e golos) abranda para `lances.segundos_por_segundo`, de `antes_s` antes a `depois_s`
 *  depois do lance. As velocidades multiplicam os dois ritmos. */
export const CENTRO_JOGO = {
  // 18/12/2026: sem o campo animado, o jogo corre mais depressa (90 s a 1×; era 30).
  segundos_por_segundo: 60, velocidades: [1, 2, 4, 8], velocidade_inicial: 0, fps_max: 30,
  /** 28/12/2026 (pedido do utilizador): pausa ao intervalo, em segundos reais, igual em todas as velocidades. */
  intervalo_s: 7,
  lances: { tipos: ['remate', 'cabeceamento', 'penalti', 'golo'], antes_s: 10, depois_s: 4, segundos_por_segundo: 2.5 },
};

/** Notas do jogo 2D ao vivo (17/12/2026, centro de jogo): base e quanto cada acontecimento mexe na nota de quem o fez.
 *  No fim: resultado (± para todos) e baliza a zero (GR e defesas que jogaram pelo menos `zero_minutos`). Calibradas para
 *  uma média perto de 6,7 e um desvio de ~0,6, como a nota do modo rápido. */
export const NOTAS_2D = {
  base: 6.45,
  passe_certo: 0.008, passe_cortado: -0.04, intercepcao: 0.06, remate: 0.03, remate_xg: 0.4, defesa: 0.2,
  desarme: 0.07, desarmado: -0.03, drible: 0.05, driblado: -0.04, falta: -0.05, amarelo: -0.3, expulsao: -1.2,
  bloqueio: 0.07, mau_toque: -0.04, fora_de_jogo: -0.04, poste: 0.1, penalti_sofrido: 0.2, penalti_cometido: -0.4,
  golo: 1.0, assistencia: 0.6, sofrido_gr: -0.3, sofrido_def: -0.12,
  resultado: 0.2, zero_gr: 0.5, zero_def: 0.3, zero_minutos: 60,
};

/** Treinador no jogo 2D (17/12/2026, centro de jogo): substituições planeadas (como no modo rápido: média, máximo e
 *  minutos) mais as forçadas por lesão; espera-se pela bola parada. Quem se lesiona sem substituições disponíveis
 *  continua, com a condição × `lesao_continua_condicao`. */
export const TREINADOR_2D = { lesao_continua_condicao: 0.6 };

/** Centro de jogo: amostra das posições a cada x ticks (10 = 1 s de jogo) e pedaços enviados à página a cada y minutos. */
/** Pedaços de 1 minuto (17/12/2026): o ecrã começa e segue sem esperar por blocos grandes. */
export const FILME_2D = { passo_ticks: 10, pedaco_minutos: 1 };

/** Mudanças tácticas do treinador durante o jogo (18/12/2026). Com um expulso, reage logo (perde um avançado). A perder
 *  depois de `minuto_atacar`, passa a uma formação mais atacante; a ganhar por 1–2 depois de `minuto_defender`, fecha.
 *  Probabilidade por minuto = `prob_minuto` × adaptabilidade/20, ×`perfil` quando a mudança combina com o estilo do
 *  treinador (ofensivo a atacar, defensivo a fechar). No máximo `max_mudancas` por equipa. */
export const TACTICA_JOGO = {
  minuto_atacar: 60, minuto_defender: 70, prob_minuto: 0.08, perfil: 1.8, max_mudancas: 2,
  /** Formações: com 10 (da actual), para atacar (da actual) e para fechar (pelo estilo: defensivo / outros). */
  com_dez: { '4-3-3': '4-4-2', '4-2-3-1': '4-4-2', '4-1-4-1': '4-4-2', '3-4-3': '3-5-2', '3-4-3L': '3-5-2', '4-4-2L': '4-4-2' } as Record<string, string>,
  atacar: { '4-1-4-1': '4-3-3', '4-2-3-1': '4-4-2', '4-3-3': '3-4-3', '4-4-2': '3-4-3', '4-4-2L': '4-4-2', '5-4-1': '4-4-2', '5-3-2': '3-5-2', '3-5-2': '3-4-3' } as Record<string, string>,
  fechar: { defensivo: '5-4-1', outros: '4-1-4-1' },
  estilos_ofensivos: ['gegenpressen', 'tiki_taka', 'futebol_total', 'pelas_alas', 'jogo_direto'],
  estilos_defensivos: ['catenaccio', 'bloco_medio_baixo', 'contra_ataque'],
};

/** «Saltar para o fim» (19/12/2026): o resto do jogo sem o motor 2D. Golos ~ Poisson com λ = fracção que falta ×
 *  ((1−peso)·prior + peso·ritmo de xG observado), peso = fracção jogada (até `peso_jogo_max`); prior =
 *  golos_base × (força/força adversária)^expoente (a vantagem de casa já vem nos atributos). Força = média dos `atributos` dos que estão em campo. */
export const SALTAR_2D = {
  /** Um golo até isto depois de um canto ou livre conta como nascido da bola parada (Prompt 31). */
  bola_parada_ticks: 120,
  /** Golos esperados sem base do modelo rápido; tecto por equipa (jogo inteiro); com menos jogadores, (n/adv)^expoente. */
  golos_base: 1.35, xg_max: 3.2, expoente_inferioridade: 1.5, peso_jogo_max: 0.7, minimo_jogado: 0.05,
  /** Estatísticas do resto do jogo (19/12/2026): ritmo típico de uma equipa por 90 minutos no motor 2D (medido em jogos
   *  completos), misturado com o do próprio jogo; passes pela posse esperada. */
  tipico: { passes: 370, certos: 285, faltas: 12, cantos: 5.4, forasDeJogo: 1.6 } as Record<string, number>,
  posse_por_xg: 0.6, posse_limites: [0.3, 0.7] as [number, number], a_baliza: 0.35,
  amarelos_90: 1.9, peso_cartao: { GR: 0.2, DC: 1.3, DD: 1.2, DE: 1.2, ALD: 1.1, ALE: 1.1, MDC: 1.4, MC: 1.0, MO: 0.8, ED: 0.7, EE: 0.7, PL: 0.7 } as Record<string, number>,
  peso_marcador: { PL: 6, EE: 3, ED: 3, MO: 3, MC: 1.5, MDC: 0.7, ALD: 0.6, ALE: 0.6, DE: 0.5, DD: 0.5, DC: 0.6, GR: 0 } as Record<string, number>,
  peso_marcador_outros: 1,
  /** Um golo até x ticks depois do remate de penálti é golo de penálti. */
  penalti_ticks: 40,
  prob_assistencia: 0.7, xg_golo: 0.3, xg_por_remate: 0.16, xg_sem_golo: 0.6,
  /** Ticks por bloco no worker (entre blocos, o worker ouve o «Saltar»). */
  bloco_ticks: 900,
} as const;
