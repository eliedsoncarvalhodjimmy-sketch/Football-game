// Números das camisolas (17/12/2026, pedido do utilizador: "tem de aparecer sempre o número da camisola; opção de mudar
// número; estrelas pedem números específicos e retirar um número a um jogador pode afectar a moral").

export const NUMEROS = {
  /** Números clássicos por posição, por ordem de preferência (o melhor da posição fica com o primeiro livre). */
  por_posicao: {
    GR: [1, 13, 12, 31, 99], DD: [2, 22, 20, 12], DE: [3, 15, 25, 12], DC: [4, 5, 14, 24, 6, 15], ALD: [2, 22, 20], ALE: [3, 15, 25],
    MDC: [6, 16, 8, 21], MC: [8, 18, 16, 6, 23], MO: [10, 20, 21, 14], ED: [7, 17, 11, 77], EE: [11, 19, 17, 7], PL: [9, 19, 21, 99],
  } as Record<string, number[]>,
  /** Sem número clássico livre: o primeiro livre a partir daqui (equipa principal) ou da academia. */
  livre_desde: 12,
  livre_academia: 30,
  /** Estrela (pede o número que usava): entre os x melhores OVR da equipa principal. */
  estrela_ordem: 3,
  /** Moral (1–20) de quem perde o número: pela importância (ordem de OVR no plantel) e mais `antiguidade` se o usava há
   *  `antiguidade_anos` ou mais. Quem recebe o número que pediu ganha `ganho_pedido`. */
  perda_moral: { estrela: 4, importante: 3, outro: 1 },
  importante_ordem: 11,
  antiguidade: 1, antiguidade_anos: 2,
  ganho_pedido: 2,
  /** 25/12/2026 (pedido do utilizador): os números só mudam com a janela aberta (utilizador e IA). Na IA, todos os anos, na
   *  primeira semana de `mes` (0 = Janeiro), um dos `herdeiros` melhores do plantel fica com o melhor número clássico da
   *  posição que tenha ficado livre, com esta probabilidade. */
  heranca: { mes: 7, herdeiros: 5, prob: 0.5 },
};
