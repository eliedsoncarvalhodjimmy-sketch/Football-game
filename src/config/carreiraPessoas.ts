// Idade, reforma de treinadores e staff, e jogadores que passam a treinadores ou staff ao reformar-se (DECISIONS 278).

/** Reforma de treinadores e staff (empregados e livres), avaliada uma vez por época. */
export const REFORMA_PESSOAS = {
  /** Janela normal: a partir dos 70, probabilidade anual (idade − início + 1)/(fim − início + 1), obrigatória aos 75. */
  inicio: 70,
  fim: 75,
  /** Casos especiais (longevos): fracção das pessoas, fixa pelo id e pela semente, com a janela adiada estes anos (75–80). */
  especial_prob: 0.04,
  especial_adiamento: 5,
  /** Treinadores de topo (reputação ≥ x) também contam como caso especial. */
  especial_reputacao: 88,
};

/** Jogadores reformados que entram no mercado como treinador ou staff (ficam livres; os clubes contratam-nos). */
export const EX_JOGADORES = {
  /** P(continuar no futebol) = base + por_ovr × max(0, OVR − ovr_ref) + por_lideranca × (liderança − 10), limitada a [0, máximo]. */
  base: 0.12,
  ovr_ref: 55,
  por_ovr: 0.006,
  por_lideranca: 0.015,
  maximo: 0.6,
  /** Dos que continuam: P(treinador principal) = treinador_base + treinador_lideranca × (liderança − 10), em [0,05; 0,7]. */
  treinador_base: 0.3,
  treinador_lideranca: 0.03,
  /** Staff: pesos dos cargos (guarda-redes vão sobretudo para treinador de GR). */
  cargos: { treinador_assistente: 3, coach: 3, treinador_sub21: 2, treinador_sub18: 2, olheiro: 2, olheiro_jovens: 1, chefe_juvenil: 1, preparador_fisico: 1 } as Record<string, number>,
  gr_treinador_gr: 0.7,
  /** Atributos do novo cargo: mistura com o gerado ao nível do clube onde acabou (peso do jogador), menos a falta de experiência. */
  peso_jogador: 0.5,
  inexperiencia: 1.5,
  /** Reputação inicial do treinador: base + por_ovr × (OVR − 50). */
  reputacao_base: 20,
  reputacao_por_ovr: 0.6,
  /** Limite das reservas de livres (× o tamanho-alvo): acima disso, os de menor reputação/nível deixam a profissão. */
  limite_livres: 1.3,
};
