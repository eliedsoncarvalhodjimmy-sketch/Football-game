// Prompt 23, secção 2: instalações com blocos de Qualidade (1–10) e Condição (0–100%). [C] a calibrar.

export const BLOCOS = ['campos_treino', 'ginasio', 'clinica', 'reabilitacao', 'campos_juvenis', 'residencia'] as const;
export type Bloco = (typeof BLOCOS)[number];
/** Instalação de cada bloco (tipo do Prompt 3). */
export const INSTALACAO_DO_BLOCO: Record<Bloco, 'treino' | 'medico' | 'academia'> = {
  campos_treino: 'treino', ginasio: 'treino', clinica: 'medico', reabilitacao: 'medico', campos_juvenis: 'academia', residencia: 'academia',
};
export const NOME_BLOCO: Record<Bloco, string> = {
  campos_treino: 'Campos de treino', ginasio: 'Ginásio e recuperação', clinica: 'Clínica', reabilitacao: 'Reabilitação', campos_juvenis: 'Campos juvenis', residencia: 'Residência',
};

export const INSTALACOES = {
  /** Retornos decrescentes: f(Q) = (1 − e^(−a·Q)) / (1 − e^(−10a)). */
  retorno: 0.25,
  /** Condição: g(C) = min(1, piso + (1 − piso)·C/referência). */
  condicao: { piso: 0.4, referencia: 85 },
  /** Nível efectivo = 1 + 9·f(Q)·g(C); efeito centrado = (nível efectivo − 5)/5 (neutro num clube típico). */
  /** Efeitos máximos (nível efectivo 10). Campos de treino: pontos de desenvolvimento (≈ +8% na evolução);
   *  ginásio: recuperação da condição; clínica: dias de lesão; reabilitação: recaídas (fracção das lesões que são
   *  recaídas × redução); campos juvenis: pontos de desenvolvimento dos jovens (≈ +10%); residência: fracção de jovens de
   *  países próximos (10% em média, até `residencia_max`). */
  efeito: { campos_treino: 2, ginasio: 0.1, clinica: 0.2, reabilitacao: 0.25, fraccao_recaidas: 0.2, campos_juvenis: 1, residencia_max: 0.2 },
  /** Desgaste anual da condição (pontos), + extra × falta de manutenção. */
  desgaste: { min: 3, max: 5, extra_sem_manutencao: 8 },
  /** Condição inicial (gerada) e após obra. */
  condicao_inicial: { media: 75, desvio: 10, min: 40, max: 98 },
  condicao_obra: 95,
  /** Renovação: sobe a condição para `condicao_obra`, custo = fracção do custo de melhorar. */
  renovar_fraccao: 0.25,
  /** Prazos (meses) por instalação: médicas 6–12, treino e academia 12–24. */
  prazo_meses: { treino: [12, 24], medico: [6, 12], academia: [12, 24] } as Record<'treino' | 'medico' | 'academia', [number, number]>,
  /** Riscos: probabilidade de derrapagem (média) e de atraso (meses). */
  risco: { derrapagem_prob: 0.25, derrapagem_media: 0.08, atraso_prob: 0.15, atraso_max_meses: 4 },
  /** Cancelar uma obra (Prompt 35): perde-se o já pago e indemniza-se o empreiteiro nesta fracção do que faltava. [C] */
  cancelar: { obra: 0.1, estadio_planeamento: 0.01 },
};
