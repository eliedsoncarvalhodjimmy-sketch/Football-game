// Intensidade do treino de cada clube (18/12/2026). A carga física está em cargaFisica.ts e a rotação em rotacao.ts (Prompt 32).

/** Intensidade do treino escolhida por clube: 0 = o treinador decide (por defeito), depois as três intensidades. */
export const ESCOLHAS_TREINO = ['auto', 'leve', 'normal', 'intensa'] as const;
export type EscolhaTreino = (typeof ESCOLHAS_TREINO)[number];
export type IntensidadeTreino = Exclude<EscolhaTreino, 'auto'>;

/** Efeitos de cada intensidade: pontos de desenvolvimento (somam ao "desenvolvimento" do treinador na evolução mensal). A recuperação e
 *  a fadiga saem dos dias de treino (SEMANA_TREINO, Prompt 32); as lesões, da carga. */
export const INTENSIDADE_TREINO: Record<IntensidadeTreino, { nome: string; desenvolvimento: number; texto: string }> = {
  leve: { nome: 'Leve', desenvolvimento: -1, texto: 'recuperam mais depressa e lesionam-se menos, mas evoluem menos' },
  normal: { nome: 'Normal', desenvolvimento: 0, texto: 'equilíbrio entre recuperação e evolução' },
  intensa: { nome: 'Intensa', desenvolvimento: 1, texto: 'evoluem mais, mas recuperam mais devagar e lesionam-se mais' },
};

/** O treinador decide (clubes da IA e "o treinador decide"): treino leve com o plantel cansado (condição média dos 16
 *  mais usados abaixo de `cansado`), intenso na pré-temporada (meses) ou com o plantel fresco e um treinador formador. */
export const TREINO_AUTO = { cansado: 88, fresco: 97, desenvolvimento_intenso: 14, meses_intenso: [7] as number[], plantel: 16 };
