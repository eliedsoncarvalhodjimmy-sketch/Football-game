// Treino para mudar de posição (pedido do utilizador, 15/12/2026): o jogador treina uma posição nova durante 8 a 24
// semanas; a familiaridade com ela sobe até natural e, no fim, os atributos ajustam-se ao que a posição pede (sobem os
// que ela valoriza mais do que a antiga, descem os que deixa de usar), por isso o OVR pode subir ou descer.
export const TREINO_POSICAO = {
  /** Semanas: de `semanas[0]` (já natural na posição nova) a `semanas[1]` (familiaridade 1). */
  semanas: [8, 24] as [number, number],
  /** Versatilidade (oculto 1–20): cada ponto acima/abaixo de 10 tira/põe x semanas. */
  versatilidade_semanas: 0.3,
  /** Depois dos 30 anos, cada ano a mais soma x semanas. */
  idade_limite: 30,
  idade_semanas: 0.5,
  /** Variação máxima de um atributo (pontos) no atributo que mais muda entre as duas posições. */
  amplitude: 3,
  /** Ganhos × (0,5 + versatilidade/20); perdas × (1,5 − versatilidade/20). */
  /** Depois dos 30, os ganhos multiplicam por x. */
  ganho_veterano: 0.6,
  /** Familiaridade final na posição nova; a antiga fica pelo menos em `antiga_minima`. */
  final: 18,
  antiga_minima: 15,
};
