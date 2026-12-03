// Gestos técnicos do Anexo E (fase 2): dribles base D1–D4 e passes/remates R1–R4, com a tabela E5
// (atributos → probabilidade de sucesso). p = clamp(base + Σ w_i·(attr_i − 10)/10 + modificadores, 0,02, 0,98).
// Os nomes dos atributos do anexo estão traduzidos para os ids do jogo: drible = dri, controlo = tec (técnica),
// agilidade = agi, velocidade = vel, primeiro_toque = ptq, antecipação = ant, força = for, equilíbrio = equ,
// finalização = fin, remate_força = rld (remate de longe), compostura = cmp, passe = pas, visão = vis.

export type IdGesto = 'D1' | 'D2' | 'D3' | 'D4' | 'R1' | 'R2' | 'R3' | 'R4';
export interface DefGesto { nome: string; base: number; pesos: Partial<Record<string, number>> }

export const GESTOS: Record<IdGesto, DefGesto> = {
  D1: { nome: 'Condução curta', base: 0.85, pesos: { dri: 0.15, tec: 0.10, agi: 0.05 } },
  D2: { nome: 'Condução rápida', base: 0.80, pesos: { dri: 0.10, vel: 0.10, tec: 0.05 } },
  D3: { nome: 'Controlo orientado', base: 0.75, pesos: { ptq: 0.15, tec: 0.10, ant: 0.05 } },
  D4: { nome: 'Protecção', base: 0.60, pesos: { for: 0.12, equ: 0.10, tec: 0.08 } },
  R1: { nome: 'Remate rasteiro', base: 0.55, pesos: { fin: 0.15, rld: 0.10, cmp: 0.10 } },
  R2: { nome: 'Remate colocado', base: 0.45, pesos: { fin: 0.18, cmp: 0.12, tec: 0.08 } },
  R3: { nome: 'Passe de primeira', base: 0.70, pesos: { pas: 0.15, ptq: 0.10, vis: 0.05 } },
  R4: { nome: 'Passe longo', base: 0.55, pesos: { pas: 0.15, vis: 0.10, rld: 0.05 } },
};

/** Modificadores da tabela E5. */
export const MOD_GESTO = {
  d1_pressao_m: 1.5, d1_pressao: -0.10, pe_fraco: -0.05,
  d3_alta_rapida: -0.15, d3_pressao: -0.10, d3_rapida_ms: 15, d3_alta_m: 0.5,
  /** D4: + peso relativo ao adversário (diferença de Força, por ponto de 10). */
  d4_peso: 0.10,
  r_pressao: -0.10, r_pe_fraco: -0.10,
  r3_pressao: -0.10,
  /** R4: −0,0025 por metro acima de 40. */
  r4_por_metro: -0.0025, r4_metros: 40,
  /** Pressão nos gestos: um adversário a menos disto (m). */
  pressao_m: 2,
};

/**
 * Como o sucesso se traduz no gesto (E3). A média do erro de cada jogador fica a do modelo calibrado (o erro é uma
 * mistura: um toque limpo erra `limpo_vs_falha` vezes menos do que um falhado, com o peso de p e 1 − p) — muda a forma,
 * não a média: os golos e os passes certos das faixas de validação não se mexem.
 */
export const EXECUCAO = {
  limpo_vs_falha: 3,
  /** R2: velocidade 15–22 m/s (fracção da do R1) e o alvo mais junto ao poste (m da margem normal). */
  r2_v: [15, 22] as [number, number], r2_margem_poste: 0.25,
  /** R2 limpo: "direcção ± 3° com precisão elevada" (E3.4) — o erro angular não passa disto (rad). */
  r2_erro_limpo: 0.052,
  /** R2: distância de remate e GR fora da linha bola–centro da baliza ou adiantado para o escolher (m). */
  r2_dist: [8, 22] as [number, number], r2_gr_lado: 1.0, r2_gr_adiantado: 3.5,
};

/** Condução (E3.1): D1 curta, D2 em velocidade. */
export const CONDUCAO = {
  /** D1 com um adversário entre 1,5 e 4 m e a ≤ 4 m/s; D2 em espaço aberto a partir de 6 m/s (entre 4 e 6, a mais próxima). */
  d1_adv_m: 4, d1_vmax: 4, d2_vmin: 6,
  /** Espaço aberto (nenhum adversário a menos disto, m): condução em velocidade. */
  d2_espaco_m: 7,
  /** Cadência (s entre toques): melhor Drible e Técnica tocam mais vezes. */
  d1_periodo: [0.30, 0.40] as [number, number], d2_periodo: [0.60, 0.90] as [number, number],
  /** Distância da bola ao corpo (m): mínima (no toque) e máxima (depois do deslize). */
  d1_bola: [0.35, 0.65] as [number, number], d2_bola: [0.9, 1.6] as [number, number],
  /** Toque pesado (falha): a bola sai a estes m/s a mais do que o jogador; D2 perde 10–20 % da velocidade a recuperar. */
  d1_pesado_ms: 2.5, d2_pesado_ms: 4.5, d2_perda: [0.1, 0.2] as [number, number],
  /** Na D2 a bola está longe do pé: um defensor a menos disto da bola pode intercepá-la. */
  d2_intercepta_m: 1.0,
};

/** Controlo orientado (D3) e protecção (D4). */
export const RECEPCAO_GESTO = {
  /** D3 só com pressão (adversário a menos disto, m). Falhado: perde 0,4–0,8 s. */
  d3_pressao_m: 4, d3_perda_s: [0.4, 0.8] as [number, number],
  /** D4: tempo máximo de protecção (s, pelo Equilíbrio e Resistência) e falta sofrida numa protecção perdida. */
  d4_max_s: [2, 4] as [number, number], d4_falta: 0.15,
};

/** Passe de primeira (R3): com um adversário a menos disto e um colega com linha limpa (sucesso estimado ≥). */
export const PRIMEIRA = { pressao_m: 2.5, sucesso_min: 0.72, prep_s: 0.1 };
