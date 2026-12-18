// Plano de recrutamento por época (18/12/2026): na reunião de início de época (Julho), o treinador e o chefe de
// recrutamento de cada clube (IA e utilizador) fixam as posições prioritárias, o perfil de jogador para cada uma
// (jovem ou rendimento imediato), o horizonte (curto, médio ou longo prazo), o orçamento e as ligas a observar. Em
// Janeiro o chefe revê o plano e as ligas.

export const PLANO_RECRUTAMENTO = {
  /** Prioridades no máximo. */
  maximo: 3,
  /** Idades-alvo por perfil. */
  idade: { jovem: [17, 23], rendimento: [24, 31] } as Record<'jovem' | 'rendimento', [number, number]>,
  /** Perfil de base pelo arquétipo (o resto decide-se pelo contexto). */
  perfil_arquetipo: { formador: 'jovem', vendedor: 'jovem', analitico: 'jovem', comprador_estrelas: 'rendimento', magnata_impaciente: 'rendimento' } as Record<string, 'jovem' | 'rendimento'>,
  /** Tradicional: idade média do onze acima disto → renovar (jovem); abaixo → rendimento. */
  idade_onze_renovar: 28,
  /** Mês (0 = Janeiro) da revisão a meio da época. */
  mes_revisao: 0,
} as const;
