// Motor 2D táctico, Fase 3 (docs/tactics/MOTOR_2D.md, secções 6, 7, 9 e 10.3): decisão completa do portador, acções sem
// bola com pesos de papel × estilo × fase, defesa (pressão, desarmes, faltas, linha, fora de jogo), bola no ar, remates e
// guarda-redes. Valores de partida, para afinar.
import type { Estilo2D } from './estilos.ts';
import type { AccaoSemBola, Fase } from '../../engine/match2d/tipos.ts';

/** Opções do portador (secção 7.1). */
export type OpcaoPortador = 'PASSE_CURTO' | 'PASSE_PROGRESSIVO' | 'PASSE_LONGO' | 'MUDANCA_FLANCO' | 'CRUZAMENTO' | 'CONDUZIR' | 'DRIBLAR' | 'REMATAR' | 'PROTEGER' | 'ALIVIAR';

export const PORTADOR = {
  /** A pontuação da secção 7.2 em "pontos de ameaça × 10" (V vai de 0,005 a ~0,6), para o ruído das Decisões
   *  (σ = 0,25 × (21 − Decisões) ÷ 20) ter uma escala comparável. */
  escala: 25,
  /** Valor de manter a posse (por unidade de sucesso, na escala de V): um passe seguro para o lado vale um pouco. */
  valor_posse: 0.05,
  /** Escolha: softmax com temperatura baixa só entre as 3 melhores. */
  softmax_top: 3, temperatura: 0.12,
  /** Tipos de passe pela geometria (m, no referencial da equipa). */
  curto_max: 20, longo_min: 30, progressivo_ganho: 9, flanco_dy: 28, max_passe: 60,
  /** Passes pelo ar: altura máxima (m) e o factor de recepção (mais difícil de controlar). */
  altura_longo: 6, altura_flanco: 7, altura_cruzamento: 3.6, altura_alivio: 13, recepcao_ar: 0.72,
  /** Ganhar o duelo aéreo não é ficar com a bola: x da vitória no ar acaba em posse (segunda bola). */
  duelo_aereo_controlo: 0.5,
  /** Erro de execução na previsão: a bola tem de cair a menos de x m do receptor (pelo chão / pelo ar). */
  tolerancia_m: 2.0, tolerancia_ar_m: 3.0,
  /** Inclinação aditiva do estilo por unidade de peso acima/abaixo de 1 (em unidades de V). */
  inclinacao_estilo: 0.005,
  /** Paciência: o valor de circular cai até um quarto ao fim de x × paciência passes seguidos. */
  paciencia_passes: 25,
  /** Zona de cruzamento: último terço e corredor lateral (|y − 34| acima de x m). */
  cruzamento_x: 72, cruzamento_corredor: 14,
  /** Conduzir: distância do alvo (m), velocidade (fracção da máxima, 70–85%), toques (a bola afasta-se 0,6–1,8 m, a cada x s). */
  conduzir_m: 7, conduzir_min_m: 3, conduzir_vel: 0.78, toque_min: 0.6, toque_max: 1.8, toque_periodo_s: 0.6,
  /** Revisão da decisão durante a condução ou o drible (s). */
  revisao_s: 0.5,
  /** Driblar: só com um adversário a menos de x m à frente; o alvo fica y m para lá dele. */
  driblar_m: 4.5, driblar_alem_m: 5,
  /** Rematar: só a menos de x m da baliza. */
  remate_max_m: 35,
  /** Leitura do fora de jogo: o portador erra a linha em ~x m × (21 − Visão)/20. */
  erro_fora_m: 3.5,
  /** Proteger: no máximo x s seguidos (ganha tempo para o apoio chegar, não é uma solução). */
  proteger_max_s: 2,
  /** Remate: valor = xG − x × V(origem) (decisão 190). Com 0,75 havia ~5 remates de pé por equipa (reais: ~10);
   *  DECISIONS 247. */
  /** Passe para o ponta-de-lança perto da área (a mais de `ponta_x`), com a equipa já instalada (portador a mais de
   *  `ponta_origem_x`; a bola longa não conta): os centrais vigiam-no, por isso o portador conta só com esta fracção da
   *  ameaça ganha (29/12/2026: recebia quase todas as bolas de golo). */
  ponta_x: 75, ponta_origem_x: 60, ponta_valor: 0.45,
  remate_desconto_v: 0.41, // 29/12/2026: 0,45 → 0,41 (extremos na área); 25/12/2026: 0,66 → 0,45 (havia ~8 remates por equipa; reais 12)
  /** Cruzamento rasteiro (atraso, tenso ao primeiro poste): com a linha pelo chão livre (folga ≥ x s) e a menos de y m,
   *  sai rasteiro; DECISIONS 247. */
  cruz_rasteiro_folga: 0.25, cruz_rasteiro_m: 22,
  /** Cabeceamento na área: a mais de x m da baliza, com um colega melhor colocado a menos de y m, amortece para ele
   *  (não é remate); DECISIONS 247. */
  cab_remate_m: 11, cab_amortece_m: 9,
  /** Bola a vir do lado da baliza (alívio, cabeçada do defesa): cabecear de volta à baliza só com esta probabilidade;
   *  senão amortece/prolonga. */
  cab_contra_p: 0.3,
  /** Erro de execução do cruzamento (× o do passe): reais ~23% chegam a um colega. */
  cruz_erro: 1.8,
  /** Aliviar: só no próprio terço e pressionado. */
  aliviar_x: 30, aliviar_pressao_m: 2.5, aliviar_perigo: 0.3,
};

/** Duelo (Prompt 2): P(vence o defensor) = 0,5 + K × (defesa − ataque) ÷ 20, limitado. */
export const DUELO = {
  K: 0.6, min: 0.1, max: 0.9,
  /** Desarme só a menos de 1,5 m (secção 9.2); uma tentativa a cada x s; vontade de tentar pela Agressividade. */
  desarme_m: 1.5, intervalo_s: 0.8, tentar_base: 0.08, tentar_agr: 0.01, tentar_pressao: 0.08,
  /** Desarme certo: o defensor fica com a bola (x) ou ela fica solta (resto). */
  fica_com_bola: 0.55,
  /** Na própria área: tentativa a cada x s e vontade extra; colado ao rematador (a menos de x m) bloqueia sem reagir. */
  intervalo_area_s: 0.4, tentar_area: 0.3, bloqueio_perto_m: 2.5,
  /** Falhar deixa o defensor ultrapassado durante 0,5–1 s. */
  ultrapassado_s: [0.5, 1.0] as [number, number],
  /** Falta: base + por ponto de Agressividade acima de 10, mais se falhou o desarme. */
  falta_base: 0.58, falta_agr: 0.008, falta_falhou: 0.06,
  /** Um desarme certo também pode ser falta (entrada por trás, de lado). */
  falta_desarme_certo: 0.28,
  /** Proteger a bola (de costas, com força e equilíbrio) dá ao portador este bónus no duelo. */
  proteger_bonus: 2.5, costas_bonus: 1.5,
  /** O defensor entre o atacante e a baliza tem vantagem no duelo de drible e de desarme. */
  lado_baliza_bonus: 2,
};

/** Bola no ar e cabeceamento. */
export const AEREO = {
  /** Cabeceamento: alcance (m), velocidade da bola (m/s) e subida (m/s); duelo por Cabeceamento, Impulsão e Força. */
  alcance: 1.2, v: [10, 15] as [number, number], vz: [1, 2.5], ruido_duelo: 2,
  /** Na própria área o defensor tem vantagem no duelo aéreo (do lado da baliza, ataca a bola de frente); DECISIONS 247. */
  defesa_area: 3.5,
  /** Recepção de bola alta (abaixo de 1 m, com o pé/peito): a qualidade desce x por m/s acima de 10. */
  ar_penalidade: 0.05,
  /**
   * Salto (DECISIONS 243): altura do salto = base + Impulsão × k (m; Impulsão 10 → 0,55 m, 20 → 0,8 m); a cabeça chega a
   * `cabeca_em_pe` + salto (Impulsão 10: 2,5 m, como antes para todos). O jogador salta quando a bola vai passar ao alcance
   * à altura da cabeça e o tempo até lá é o da subida do salto (√(2h/g)); no ecrã sobe e cai.
   */
  salto_base: 0.3, salto_imp: 0.025, cabeca_em_pe: 1.95,
};

/**
 * Recepção orientada e preparação do remate (DECISIONS 243).
 * Recepção: quem recebe um passe quer ficar virado para a baliza adversária. Com um bom primeiro toque (qualidade acima de
 * `orientada_q0`), o toque já o vira (orientado); o que falta virar leva tempo — ângulo ÷ viragem parado × k — antes de
 * poder decidir (de costas, mal recebido e pressionado, até 0,6 s; sem ninguém perto, nada).
 * Remate: armar o remate leva base + (20 − Técnica) × k + ângulo entre o corpo e o remate ÷ π × a (s); durante a
 * preparação o portador abranda e os adversários podem chegar (desarme, bloqueio).
 */
export const GESTO = {
  orientada_q0: 0.35, orientada_q1: 0.85, virar_k: 0.7, virar_max_s: 0.6,
  /** O tempo de virar só conta com pressão: um adversário a menos de x m (todo a menos de y m). */
  pressao_m: 6, pressao_cheia_m: 2,
  prep_base: 0.12, prep_tec: 0.008, prep_angulo: 0.25, prep_vel: 0.5,
  /** Armar o passe (DECISIONS 248): o pé tem de chegar à bola — curto/progressivo base + por ponto de Passe abaixo de 20;
   *  longo, mudança de flanco, cruzamento e alívio mais (o gesto é maior). A correr, abranda pouco (x da velocidade). */
  passe_base: 0.1, passe_pas: 0.004, passe_longo_base: 0.2, passe_longo_ponto: 0.005, passe_vel: 0.85,
  /** No toque, uma linha de passe rasteiro com folga abaixo de x s (fechou durante a preparação) faz abortar e decidir de novo. */
  passe_aborta_folga: -0.15,
};

/** Remate (base; afinação na Fase 5) e guarda-redes. */
export const REMATE = {
  /** Velocidade: 18 + 0,7 × Finalização (ou Remate de longe a mais de 20 m), até 32 m/s; subida 0,5–4 m/s. */
  v_base: 18, v_ponto: 0.7, v_max: 32,
  /** Altura pretendida na linha de golo (m, uniforme) e erro vertical (m por rad de erro e por m de distância). Antes
   *  a subida era aleatória (0,5–4 m/s) e todos os remates cruzavam a linha abaixo de 1 m (decisão 229). */
  z_alvo: [0.15, 1.9] as [number, number], erro_vertical: 0.35,
  /** Um remate que entra até x ticks depois, desviado pelo guarda-redes, pelo poste ou por um defesa, é de quem rematou. */
  desvio_ticks: 15,
  /** Erro do ângulo (rad): (base + por ponto abaixo de 20) × (1 + d ÷ 30) × (1 + pressão). */
  erro_base: 0.075, erro_ponto: 0.009, pressao: 0.7,
  /** O erro do remate cresce com a distância: × (1 + d / erro_dist_m). */
  erro_dist_m: 27,
  /** Aponta a x m para dentro do poste do lado oposto ao guarda-redes. */
  margem_poste: 0.7,
  /** Baliza (m): meia largura e altura da barra. */
  meia_baliza: 3.66, barra: 2.44,
  /** xG estimado (para a decisão): e^(−d/k) × ângulo, com pressão e bloqueios. */
  /** Pressão no remate: por defensor encostado (< 2 m), por corpo na linha de remate, e máximo. */
  pressao_linha: 0.4, pressao_max: 1.6,
  /** No cabeceamento a um cruzamento de bola parada a pressão pesa menos (o atacante chega em corrida e já ganhou o
   *  duelo aéreo; Anexo C, cantos 3–6%). */
  pressao_cabeca: 0.5,
  /** Cabeceamento à baliza: para baixo (m/s), como se cabeceia — à altura da cabeça atravessava a área cheia e era
   *  cabeceado outra vez pelos defesas em 63% dos casos. */
  vz_cabeca: -1.5,
  /** Velocidade do cabeceamento (m/s); ao cruzamento de bola parada, em corrida, sai com mais força. */
  v_cabeca: 13, v_cabeca_bp: 19,
  xg_k: 9, xg_escala: 0.6, xg_pressao: 0.35, xg_bloqueio: 0.4,
};

export const GR = {
  /** Alcance a mergulhar (m) = base + por ponto de Agilidade; reacção (s) = base − por ponto de Reflexos. */
  alcance_base: 1.7, alcance_agi: 0.05, reaccao_base: 0.25, reaccao_ref: 0.01, z_max: 2.9,
  /** Antes de reagir, só o corpo chega à bola (m); o mergulho leva x s a chegar ao alcance máximo. */
  corpo_m: 0.6, mergulho_s: 0.27,
  /** P(defender um remate que passa ao alcance) = base − 0,75 × d/alcance − (v − 20)/35 + (Reflexos − 10)/40. */
  defesa_base: 1.12, // 25/12/2026: 1,3 → 1,12 (defendia 72% dos remates à baliza; reais 67%)
  /** Defesa: qualidade = (Reflexos + Pega) ÷ 40 − (velocidade − 20) ÷ 40; agarra se passar o sorteio, senão desvia. */
  agarrar_folga: 0.25,
  /** Ao desviar, a bola vai para trás da linha de fundo (canto) nesta fracção das vezes. */
  desvio_canto: 0.75,
  /** Sai aos cruzamentos dentro da pequena área (+ x m) se lá chegar. */
  sai_cruzamento_m: 3,
  /** Cabeceamento de bola parada (vem de perto e de cima, desviado no último instante): P(defender) × (1 − x) — com
   *  a subtracção não mudava nada (a fórmula satura em 0,97). Anexo C, cantos 3–6%. */
  cabeca_penal: 0.12,
};

/** Linha defensiva (secção 9.1). */
export const LINHA = {
  /** Bola descoberta (portador sem ninguém a x m, de frente para a baliza): a linha recua y m. */
  descoberta_livre_m: 5, descoberta_recua: 7,
  /** Passe adversário para trás: a linha sobe x m durante y s. */
  passe_atras_sobe: 5, passe_atras_s: 2.5,
};

export const FORA_DE_JOGO = { margem: 0.3 };

/** Acções sem bola (secção 6.2): pesos e limites. */
export const SEM_BOLA = {
  /** Profundidade: no máximo 2 ao mesmo tempo; o portador tem de ter tempo, estar de frente e ter Visão ≥ x. */
  profundidade_max: 2, profundidade_visao: 11, profundidade_tempo_m: 5, profundidade_alem_m: [8, 14] as [number, number],
  /** Pressionar: activação pela distância do estilo; na contrapressão, × factor + extra. */
  /** Contrapressão (decisão 191): a distância de activação do estilo + x m (antes × 1,6 + 5 m: 40 m na Gegenpressen). */
  contrapressao_factor: 1, contrapressao_extra: 8, pressao_aproximacao_m: 1.2,
  /** Perto da própria baliza (bola a menos de x m) a distância de activação cresce até +y m. */
  perigo_x: 35, perigo_extra: 14,
  /** Perto da própria baliza a vontade de pressionar cresce até × x (o mais próximo sai sempre ao portador). */
  perigo_pressao: 4,
  /** Gatilhos (secção 9.2): cada um soma à utilidade. */
  gatilho: { passe_atras: 0.4, de_costas: 0.35, mau_toque: 0.5, linha_lateral: 0.3, fraco_tecnica: 0.25 },
  /** Cobrir: 5–8 m atrás e ao lado de quem pressiona. */
  cobrir_m: 6.5,
  /** Fechar linha de passe: 2–3 perto da bola; o ponto fica a x da linha (fracção a partir do receptor). */
  fechar_max: 3, fechar_fraccao: 0.4, fechar_raio_m: 22,
  /** Marcar: a 1,5 m, entre o adversário e a baliza; na marcação individual, a trela à zona estica 1,5×. */
  marcar_m: 1.0, marcar_trela: 1.5,
  /** Marcação na área: com a bola nos últimos x m, cada atacante na área a menos de y m tem um marcador; o marcador puxa
   *  uma fracção z para o lado da bola. */
  marcar_area_bola_x: 45, marcar_area_raio_m: 10, marcar_lado_bola: 0.6,
  /** Ocupar a área: as 5 zonas (no referencial da equipa) e o máximo de jogadores. */
  zonas_area: [[99, 30.5], [98, 39], [94, 34], [86, 34], [90, 26]] as [number, number][], area_max: 4,
  /** Utilidade de ocupar a área (antes 1,3: com a bola no flanco ficavam 1–2 na área; com 1,7 os cruzamentos passavam a faixa e os cantos caíam). */
  area_util: 1.35,
  /** Extremos no último terço (29/12/2026): com a bola para lá de `bola_x`, o extremo do lado contrário (a mais de `lado_m` da bola, ao
   *  través) ataca a área ao segundo poste, a `dy` m do eixo e em linha com o último defensor, até `x_max`; o lateral dá a largura. Antes
   *  ficava colado à linha e o ponta-de-lança fazia quase metade dos remates. */
  extremo: { bola_x: 66, lado_m: 12, dy: 9, x_max: 96, util: 1.7 },
  /** Largura: a x m da linha lateral. */
  largura_m: 4,
  /** Equilíbrio defensivo: fica pelo menos x m atrás da bola. */
  equilibrio_atras_m: 18,
  /** Apoio frontal: entre as linhas de médios e defesas adversárias; no máximo 2 e não no ponto de um colega (m). */
  frontal_max: 2, frontal_colega_m: 8,
  /** Equilíbrio defensivo: só com a bola para lá de x m (no nosso referencial) e sem recuar mais de y m da âncora. */
  equilibrio_bola_x: 45, equilibrio_recuo_max: 10,
};

type Pesos = Partial<Record<AccaoSemBola, number>>;

/** Peso do papel (secção 6.4). Por omissão 1; 0 = o papel não faz essa acção. */
export const PESO_PAPEL: Record<string, Pesos> = {
  gr_cla: { MANTER_POSICAO: 1, OFERECER_APOIO: 0.4 },
  gr_lib: { MANTER_POSICAO: 1, OFERECER_APOIO: 0.8 },
  dc_def: { MANTER_POSICAO: 1.1, OFERECER_APOIO: 0.6, EQUILIBRIO_DEFENSIVO: 1.4, ATACAR_PROFUNDIDADE: 0, APOIO_FRONTAL: 0, SOBREPOSICAO: 0, OCUPAR_AREA: 0, DAR_LARGURA: 0, PRESSIONAR: 0.7, MARCAR: 1.2, COBRIR: 1.2, FECHAR_LINHA_PASSE: 0.8 },
  dc_con: { MANTER_POSICAO: 1, OFERECER_APOIO: 1.0, EQUILIBRIO_DEFENSIVO: 1.2, ATACAR_PROFUNDIDADE: 0, APOIO_FRONTAL: 0, SOBREPOSICAO: 0, OCUPAR_AREA: 0, DAR_LARGURA: 0, PRESSIONAR: 0.8, MARCAR: 1.1, COBRIR: 1.2 },
  lat_def: { OFERECER_APOIO: 1.1, DAR_LARGURA: 0.6, SOBREPOSICAO: 0.4, ATACAR_PROFUNDIDADE: 0.2, OCUPAR_AREA: 0, EQUILIBRIO_DEFENSIVO: 1.0, MARCAR: 1.1, COBRIR: 1.1 },
  lat_ofe: { OFERECER_APOIO: 1.0, DAR_LARGURA: 1.3, SOBREPOSICAO: 1.4, ATACAR_PROFUNDIDADE: 0.6, OCUPAR_AREA: 0.3, EQUILIBRIO_DEFENSIVO: 0.6, RECUPERAR: 1.3 },
  ala: { DAR_LARGURA: 1.5, SOBREPOSICAO: 1.2, ATACAR_PROFUNDIDADE: 0.8, OCUPAR_AREA: 0.6, EQUILIBRIO_DEFENSIVO: 0.5, RECUPERAR: 1.3 },
  mdc_tri: { OFERECER_APOIO: 1.0, EQUILIBRIO_DEFENSIVO: 1.4, ATACAR_PROFUNDIDADE: 0.1, OCUPAR_AREA: 0.1, PRESSIONAR: 1.2, FECHAR_LINHA_PASSE: 1.3, COBRIR: 1.2 },
  mdc_con: { OFERECER_APOIO: 1.4, EQUILIBRIO_DEFENSIVO: 1.2, ATACAR_PROFUNDIDADE: 0.1, OCUPAR_AREA: 0.1, PRESSIONAR: 0.6, FECHAR_LINHA_PASSE: 1.2 },
  mc_b2b: { OFERECER_APOIO: 1.2, ATACAR_PROFUNDIDADE: 0.8, OCUPAR_AREA: 1.0, SOBREPOSICAO: 0.6, PRESSIONAR: 1.2, RECUPERAR: 1.2 },
  mc_cri: { OFERECER_APOIO: 1.2, APOIO_FRONTAL: 1.3, ATACAR_PROFUNDIDADE: 0.5, OCUPAR_AREA: 0.6, PRESSIONAR: 0.6 },
  mc_cob: { OFERECER_APOIO: 1.1, EQUILIBRIO_DEFENSIVO: 1.2, COBRIR: 1.3, ATACAR_PROFUNDIDADE: 0.3, OCUPAR_AREA: 0.4 },
  mo_10: { APOIO_FRONTAL: 1.5, OFERECER_APOIO: 1.0, ATACAR_PROFUNDIDADE: 0.6, OCUPAR_AREA: 0.8, PRESSIONAR: 0.5, RECUPERAR: 0.6 },
  mo_che: { ATACAR_PROFUNDIDADE: 1.1, OCUPAR_AREA: 1.4, APOIO_FRONTAL: 1.0, OFERECER_APOIO: 0.8 },
  ext_cla: { DAR_LARGURA: 1.5, ATACAR_PROFUNDIDADE: 1.0, OCUPAR_AREA: 0.8, MARCAR: 1.0, OFERECER_APOIO: 0.8 },
  ext_inv: { APOIO_FRONTAL: 1.2, ATACAR_PROFUNDIDADE: 1.1, OCUPAR_AREA: 1.0, DAR_LARGURA: 0.7, FECHAR_LINHA_PASSE: 1.0 },
  pl_fin: { ATACAR_PROFUNDIDADE: 1.3, OCUPAR_AREA: 1.5, OFERECER_APOIO: 0.6, APOIO_FRONTAL: 0.5, PRESSIONAR: 0.7 },
  pl_f9: { APOIO_FRONTAL: 1.5, OFERECER_APOIO: 1.2, ATACAR_PROFUNDIDADE: 0.5, OCUPAR_AREA: 0.9, FECHAR_LINHA_PASSE: 1.1 },
  pl_piv: { OFERECER_APOIO: 1.0, OCUPAR_AREA: 1.5, ATACAR_PROFUNDIDADE: 0.4, PRESSIONAR: 0.5 },
  pl_pre: { ATACAR_PROFUNDIDADE: 1.3, OCUPAR_AREA: 1.2, PRESSIONAR: 1.5 },
};

/** Peso do estilo por acção (secção 8.2: o que tem de se ver no ecrã). */
export const PESO_ESTILO: Record<Estilo2D, Pesos> = {
  neutro: {},
  tiki_taka: { OFERECER_APOIO: 1.5, APOIO_FRONTAL: 1.2, ATACAR_PROFUNDIDADE: 0.7, DAR_LARGURA: 1.1, PRESSIONAR: 1.2 },
  gegenpressen: { PRESSIONAR: 1.5, FECHAR_LINHA_PASSE: 1.3, COBRIR: 1.2, ATACAR_PROFUNDIDADE: 1.2 },
  contra_ataque: { ATACAR_PROFUNDIDADE: 1.5, OFERECER_APOIO: 0.8, EQUILIBRIO_DEFENSIVO: 1.3, PRESSIONAR: 0.7 },
  catenaccio: { MARCAR: 1.7, EQUILIBRIO_DEFENSIVO: 1.6, OFERECER_APOIO: 0.7, ATACAR_PROFUNDIDADE: 0.8, PRESSIONAR: 0.6 },
  jogo_direto: { ATACAR_PROFUNDIDADE: 1.3, OCUPAR_AREA: 1.4, OFERECER_APOIO: 0.7 },
  pelas_alas: { DAR_LARGURA: 1.6, SOBREPOSICAO: 1.6, OCUPAR_AREA: 1.4, APOIO_FRONTAL: 0.8 },
  futebol_total: { OFERECER_APOIO: 1.2, APOIO_FRONTAL: 1.3, SOBREPOSICAO: 1.3, ATACAR_PROFUNDIDADE: 1.1, PRESSIONAR: 1.2 },
  bloco_medio_baixo: { FECHAR_LINHA_PASSE: 1.4, PRESSIONAR: 0.7, EQUILIBRIO_DEFENSIVO: 1.3, ATACAR_PROFUNDIDADE: 1.1 },
};

/** Peso da fase por acção (secção 3: a fase muda os pesos das acções). */
export const PESO_FASE: Record<Fase, Pesos> = {
  ATQ_CONSTRUCAO: { OFERECER_APOIO: 1.4, DAR_LARGURA: 1.1, ATACAR_PROFUNDIDADE: 0.6, APOIO_FRONTAL: 0.9, SOBREPOSICAO: 0.4, OCUPAR_AREA: 0, EQUILIBRIO_DEFENSIVO: 1.2 },
  ATQ_CRIACAO: { OFERECER_APOIO: 1.1, DAR_LARGURA: 1.2, ATACAR_PROFUNDIDADE: 1.1, APOIO_FRONTAL: 1.3, SOBREPOSICAO: 1.2, OCUPAR_AREA: 0.5, EQUILIBRIO_DEFENSIVO: 1.0 },
  ATQ_FINALIZACAO: { OFERECER_APOIO: 0.9, DAR_LARGURA: 0.9, ATACAR_PROFUNDIDADE: 1.3, APOIO_FRONTAL: 1.1, SOBREPOSICAO: 1.2, OCUPAR_AREA: 1.6, EQUILIBRIO_DEFENSIVO: 1.0 },
  TRANS_DEF_ATQ: { OFERECER_APOIO: 1.0, ATACAR_PROFUNDIDADE: 1.5, APOIO_FRONTAL: 1.0, DAR_LARGURA: 0.9, OCUPAR_AREA: 0.6, EQUILIBRIO_DEFENSIVO: 0.8 },
  TRANS_ATQ_DEF: { PRESSIONAR: 1.4, COBRIR: 1.2, FECHAR_LINHA_PASSE: 1.2, RECUPERAR: 1.5, MARCAR: 0.8 },
  DEF_ORGANIZADA: { MANTER_POSICAO: 1.2, PRESSIONAR: 1.0, COBRIR: 1.0, FECHAR_LINHA_PASSE: 1.0, MARCAR: 1.0 },
  BOLA_PARADA: { MANTER_POSICAO: 1 },
};

/** Atributos de cada acção (atributoFactor = 0,7 + 0,03 × média). */
export const ATRIBUTOS_SEM_BOLA: Record<AccaoSemBola, string[]> = {
  MANTER_POSICAO: ['pos', 'con'], OFERECER_APOIO: ['teq', 'pos'], DAR_LARGURA: ['teq', 'msb'], ATACAR_PROFUNDIDADE: ['msb', 'ant'],
  APOIO_FRONTAL: ['msb', 'vis'], SOBREPOSICAO: ['ctr', 'msb'], OCUPAR_AREA: ['msb', 'cab'], EQUILIBRIO_DEFENSIVO: ['pos', 'con'],
  PRESSIONAR: ['agr', 'ctr'], COBRIR: ['pos', 'teq'], FECHAR_LINHA_PASSE: ['ant', 'pos'], MARCAR: ['mar', 'con'], RECUPERAR: ['ctr', 'vel'],
};

/** Peso do estilo por opção do portador (secção 8.1). */
export function pesoOpcaoEstilo(P: { pesoPasseCurto: number; pesoPasseLongo: number; pesoCruzamento: number; pesoDrible: number; pesoRemateLonge: number }, o: OpcaoPortador, longe = false): number {
  switch (o) {
    case 'PASSE_CURTO': case 'PASSE_PROGRESSIVO': return P.pesoPasseCurto;
    case 'PASSE_LONGO': case 'MUDANCA_FLANCO': case 'ALIVIAR': return P.pesoPasseLongo;
    // × 0,8 (DECISIONS 247): havia ~22 cruzamentos por equipa (reais 16–18) e remates de cabeça a mais.
    case 'CRUZAMENTO': return P.pesoCruzamento * 0.8;
    case 'DRIBLAR': case 'CONDUZIR': return P.pesoDrible;
    case 'REMATAR': return longe ? P.pesoRemateLonge : 1;
    default: return 1;
  }
}

/**
 * Estado do jogo (Fase 4, decisão 191): a mentalidade (−1 a +1) muda com o resultado e o tempo, a cada minuto.
 * A ganhar (negativa): fecha-se — linha e bloco mais baixos, mais jogadores atrás da bola, mais aversão ao risco e
 * mais paciência; vive dos contra-ataques ("estacionar o autocarro"). A perder (positiva): sobe, arrisca, mais gente no
 * ataque, mais remates de longe.
 */
export const ESTADO_JOGO = {
  /** A perder: a pressão activa-se até x m mais longe (× mentalidade) e, acima de 0,5, com mais um pressionante. */
  pressao_m: 16, pressionantes_extra: 1, pressao_util: 1.2,
  periodo_s: 60,
  /** A ganhar: −(diferença) × (base + tempo × minuto/90), até −1; a perder: +(diferença) × (base + tempo × minuto/90). */
  ganhar_base: 0.25, ganhar_tempo: 0.75, perder_base: 0.15, perder_tempo: 0.85,
  /** Efeitos por unidade de mentalidade. */
  linha_m: 9, comprimento_m: 4, equilibrio: 3, aversao: 0.5, paciencia: 0.6, profundidade_extra: 1, remate_longe: 0.5,
};

/** Transição defesa→ataque (Fase 4): as opções para a frente valem (1 + atacarJá) vezes mais; até x atacam a profundidade. */
export const TRANSICAO = { profundidade_max: 4, profundidade_util: 1, sem_avanco_s: 2, avanco_m: 10 };

/** Marcas dos estilos (secção 8.2, Fase 4). */
export const MARCAS = {
  /** Marcação individual: os x defensores mais recuados marcam os atacantes que estejam a menos de y m da nossa baliza. */
  individual_n: 5, individual_x: 45,
  /** Futebol Total: reatribuição das posições a cada (base + (20 − média de Decisões e Posicionamento) ÷ 10) s; troca se
   *  ganhar mais de x m × (1,2 − liberdade); penalização por sector diferente (m por sector × (1 − liberdade)). */
  troca_base_s: 2, troca_ganho_m: 6, troca_sector_m: 10,
  /** Tiki-Taka: saída a 3 (o trinco baixa entre os centrais, que abrem 1,5×) com a bola até x m. */
  saida3_bola_x: 40, saida3_abre: 1.5,
  /** Catenaccio: o líbero fica x m atrás da linha. */
  libero_atras_m: 3,
  /** Jogo Directo: segunda bola — os médios a 8–12 m da queda da bola longa. */
  segunda_bola_m: 9,
  /** Gegenpressen: depois do minuto x a pressão perde alcance (× y) e um pressionante. */
  fadiga_min: 70, fadiga_alcance: 0.75,
};

/**
 * Linhas vivas (DECISIONS 241): as linhas não são robóticas. Um defesa sai da linha para marcar um avançado livre na sua
 * zona e os colegas reorganizam-se (fecham o espaço; se sai um central, o trinco baixa). O Posicionamento de cada um diz
 * quão certinho está na linha e quão depressa se reorganiza; o número que ataca a área ao cruzamento depende do estilo, do
 * momento do jogo, do CT do treinador na fase e dos atributos (Movimentação sem bola, Cabeceamento, Impulsão).
 */
export const LINHAS_VIVAS = {
  /** Sair da linha: avançado sem ninguém a menos de x m, à frente da linha até y m, a menos de z m da âncora (lado). */
  livre_m: 5, frente_max_m: 12, zona_m: 12,
  /** Só para avançados do lado da bola (a menos de x m dela): longe da bola ninguém deixa a linha. */
  bola_max_m: 35,
  /** Utilidade de sair a marcar (+ ameaça da posição do avançado × k). Só um da linha fora de cada vez (dois com 5 atrás). */
  sair_util: 0.95, sair_ameaca: 1.5,
  /** Reorganização: quem está fora da linha (a mais de x m da âncora) abre um espaço que os colegas fecham. */
  fora_m: 4,
  /** Fracção do espaço que fecha o vizinho do lado e os outros; máximo (m). Multiplica por 0,5 + 0,025 × Posicionamento. */
  fecha_vizinho: 0.55, fecha_outros: 0.3, fecha_max_m: 8,
  /** Atraso a reagir (s): base + (20 − Posicionamento) × k. */
  reage_base_s: 0.3, reage_pos_s: 0.07,
  /** Sai um central: o médio defensivo mais perto baixa para o espaço (fracção). */
  trinco_baixa: 0.65,
  /** Erro de posição pelo Posicionamento (m com Posicionamento 1; 0 com 20) e período do erro (s). */
  erro_pos_m: 2.2, erro_periodo_s: 7,
  /** Jogadores na área ao cruzamento: base + k × jogadores de ataque do estilo + peso do cruzamento + mentalidade × m − défice de CT × c; 1–5. */
  area_base: 1.5, area_por_atacante: 0.45, area_mentalidade: 1.3, area_ct: 1.5,
  /** Quem cruza muito leva mais gente à área: + (peso do cruzamento do estilo − 1) × x. */
  area_cruzamento: 1.5,
};

/**
 * Fintas (DECISIONS 245). Cada finta tem requisitos mínimos (Drible, Técnica, Agilidade, Equilíbrio), um bónus no duelo
 * de drible (pontos de força, como os atributos), o desvio lateral do portador (m), a duração do gesto (s) e o risco:
 * falhar uma finta arriscada perde a bola de vez (desarme limpo). A qualidade da execução vem da folga acima dos
 * requisitos; a Antecipação e a Concentração do defensor tiram-lhe parte do efeito ("não compra"). Quem compra a finta
 * fica batido mais tempo e desequilibrado (desloca-se para o lado errado).
 */
export interface Finta { nome: string; req: Partial<Record<'dri' | 'tec' | 'agi' | 'equ' | 'vel' | 'cmp', number>>; bonus: number; lateral: number; gesto_s: number; risco: number; peso: number }
export const FINTAS: Record<string, Finta> = {
  PUXETA: { nome: 'puxeta', req: { dri: 7, tec: 8 }, bonus: 0.75, lateral: 1.2, gesto_s: 0.35, risco: 0, peso: 0.6 },
  PEDALADA: { nome: 'pedalada', req: { dri: 12, tec: 11, agi: 10 }, bonus: 1.88, lateral: 2.0, gesto_s: 0.5, risco: 0.15, peso: 0.8 },
  VIRGULA: { nome: 'vírgula', req: { dri: 15, tec: 15, agi: 13 }, bonus: 2.62, lateral: 2.4, gesto_s: 0.35, risco: 0.35, peso: 0.5 },
  ROLETA: { nome: 'roleta', req: { dri: 14, agi: 14, equ: 13 }, bonus: 2.25, lateral: 1.8, gesto_s: 0.6, risco: 0.25, peso: 0.4 },
  ARRANCADA: { nome: 'toque e arrancada', req: { dri: 9, vel: 14 }, bonus: 0.75, lateral: 0.6, gesto_s: 0, risco: 0, peso: 0.7 },
  FAKE_REMATE: { nome: 'amago de remate', req: { tec: 11, cmp: 11, dri: 10 }, bonus: 2.25, lateral: 2.2, gesto_s: 0.4, risco: 0.1, peso: 0 },
};
export const FINTA = {
  /** Folga acima dos requisitos que dá a execução plena (pontos); abaixo de 0 não se tenta. */
  folga_plena: 5,
  /** A finta começa (gesto visível) a esta distância do defensor (m). */
  inicio_m: 3.2,
  /** O defensor lê a finta: por ponto de (Antecipação + Concentração)/2 acima de 10, tira x do bónus. */
  leitura: 0.05,
  /** Quem compra a finta (o portador ganhou por margem): batido mais x s e empurrado y m para o lado errado. */
  comprou_s: 0.4, comprou_m: 0.8, comprou_margem: 0.3,
  /** Batido pela finta, o defensor derruba-o (falta) com esta probabilidade (× Agressividade/10): quem finta bem
   *  sofre faltas. */
  falta_batido: 0.08,
  /** Amago de remate: com a preparação do remate e um defensor a menos de x m à frente a fechar o remate, um jogador
   *  com os requisitos simula em vez de rematar com probabilidade p (× qualidade). */
  fake_m: 2.2, fake_p: 0.3,
  /** Recepção que tira o adversário: com um adversário a menos de x m e boa qualidade de recepção, chance base × factor. */
  rec_m: 2, rec_p: 0.25,
  /** Condução: velocidade com bola = base + por ponto de Drible (fracção da máxima). */
  conduzir_base: 0.68, conduzir_dri: 0.012,
};
