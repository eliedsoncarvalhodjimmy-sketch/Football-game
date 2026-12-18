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
