// Prompt 23, secção 4: licenciamento por liga/divisão e UEFA. Valores "gerado" por escalão salvo indicação ([B]).

export interface Licenca { capacidade: number; estado: number; proibe_sintetico: boolean; condicao_instalacoes: number; confianca: string }

/** Por omissão, pelo nível da divisão (1, 2, 3+). */
export const LICENCA_ESCALAO: Record<number, Licenca> = {
  1: { capacidade: 5000, estado: 40, proibe_sintetico: false, condicao_instalacoes: 0, confianca: 'gerado' },
  2: { capacidade: 3000, estado: 30, proibe_sintetico: false, condicao_instalacoes: 0, confianca: 'gerado' },
  3: { capacidade: 1500, estado: 25, proibe_sintetico: false, condicao_instalacoes: 0, confianca: 'gerado' },
};

/** Ligas com valores próprios (parciais sobre o escalão). */
export const LICENCA_LIGA: Record<string, Partial<Licenca>> = {
  GER1: { capacidade: 15000, proibe_sintetico: true, condicao_instalacoes: 40, confianca: 'B' },
  GER2: { capacidade: 15000, proibe_sintetico: true, confianca: 'C' },
  GER3: { capacidade: 10000, confianca: 'C' },
  ITA1: { capacidade: 16000, proibe_sintetico: true, confianca: 'B' },
  ENG1: { capacidade: 10000, proibe_sintetico: true, condicao_instalacoes: 40, confianca: 'C' },
  ENG2: { capacidade: 10000, proibe_sintetico: true, confianca: 'C' },
  ESP1: { capacidade: 15000, proibe_sintetico: true, condicao_instalacoes: 30, confianca: 'C' },
  FRA1: { capacidade: 15000, proibe_sintetico: true, confianca: 'C' },
  POR1: { capacidade: 5000, confianca: 'C' },
  NED1: { capacidade: 8000, confianca: 'C' },
  USA1: { capacidade: 15000, confianca: 'C' },
  KSA1: { capacidade: 10000, confianca: 'C' },
};

/** UEFA: categoria mínima para a fase de liga (UCL/UEL) e para a UECL/pré-eliminatórias. [C] */
export const LICENCA_UEFA = { fase_liga: 4, conference: 3 };

/** Derrogação de capacidade: o mínimo exigido nunca passa do percentil 10 das capacidades dos clubes da liga
 *  (a maioria cumpre; quem sobe com um estádio abaixo disso tem de ampliar). */
export const DERROGACAO_CAPACIDADE = { percentil: 0.1 };

/** Processo de incumprimento: aviso (meses), obras obrigatórias (meses), jogar noutro estádio, multa (fracção da
 *  receita), pontos na reincidência. Um projecto aprovado e em curso dá tolerância. */

export const PROCESSO_LICENCA = {
  aviso_meses: [6, 12] as [number, number],
  obras_meses: 6,
  outro_estadio_meses: 6,
  /** Tolerância de um projecto em curso só se a capacidade já for ≥ 80% do mínimo; abaixo, joga noutro estádio durante a obra. */
  folga_capacidade: 0.8,
  /** Probabilidade de a IA tratar logo do aviso (senão espera pelas obras obrigatórias). */
  ia_corrige_aviso: 0.85,
  outro_estadio_custo: 0.1, outro_estadio_capacidade: 0.7,
  multa: 0.01,
  pontos_reincidencia: 3,
};
