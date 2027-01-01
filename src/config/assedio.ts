// Mercado de treinadores mais vivo (pedido do utilizador, 01/01/2027): cláusulas realistas, treinadores em destaque que
// outros clubes tentam levar e treinadores que pedem para sair.

/** Cláusula de rescisão de um treinador. Referências: quase todas as saídas pagas custam de 1 a 12 M€; as mais caras da
 *  história ficaram entre 20 e 25 M€. O tecto vale também para indemnizações e compensações de qualquer membro do staff. */
export const CLAUSULA_TREINADOR = {
  tecto: 30_000_000,
  /** Base = salário × (fixo + por_ano × anos de contrato), × (1 + destaque × x); aproxima-se do tecto sem lá chegar. */
  fixo: 0.6, por_ano: 0.35, destaque: 0.6, arredonda: 10_000,
};

/** Destaque (0–1): épocas seguidas acima do que o clube esperava. */
export const DESTAQUE_TREINADOR = {
  /** Épocas guardadas e as precisas; cada uma das últimas tem de valer pelo menos `cada` (posições acima do esperado e títulos). */
  guarda: 3, minimas: 2, cada: 0.8,
  /** Média das últimas épocas: 0 com x, 1 com y. */
  media: [1, 5] as [number, number],
  /** Até esta idade o destaque conta todo; daí para cima conta `velho`. */
  jovem: 45, velho: 0.4,
};

export const ASSEDIO = {
  /** IA, no fim da época: probabilidade de um treinador em destaque ser cobiçado (× destaque), e clubes que tentam. */
  prob: 0.55, tentativas: 3,
  /** Quem o quer: reputação entre +a e +b acima da do clube dele, a contar pagar até x da receita prevista. */
  salto: [4, 32] as [number, number], receita: 0.12,
  /** E com o lugar em aberto: confiança no treinador actual abaixo de x, contrato a acabar em y dias (com confiança até z), ou
   *  treinador com reputação n pontos abaixo da do cobiçado. */
  lugar: { confianca: 58, dias: 400, confianca_contrato: 75, abaixo: 10 },
  /** Tem de ser melhor do que o actual por esta margem na pontuação; ser do mesmo país ajuda; para outro continente (sem ser o país dele) só por um
   *  salário x vezes maior. Quem chegou há menos de `casa_dias` não é cobiçado. */
  margem: 0.25, mesmo_pais: 0.5, outro_continente: 1.3, casa_dias: 300,
  /** Clubes de cada confederação que vão buscar um empregado de outro continente (fracção dos casos): na Europa e no Golfo é
   *  normal; na América do Sul e em África os de fora são a excepção. */
  de_fora: { UEFA: 1, AFC: 0.8, CONCACAF: 0.5, CONMEBOL: 0.08, CAF: 0.2 } as Record<string, number>,
  /** Num clube sem treinador: diferença mínima de reputação para ir buscar um treinador em destaque e o que o destaque soma à pontuação. */
  vaga: { diferenca: 5, soma: 0.7, maximo: 25, epoca: 0.3 },
  /** Vontade de sair (0–1): σ((diferença de reputação − neutro) ÷ escala + moral + lealdade + ambição + já pediu para sair). */
  vontade: { neutro: 7, escala: 7, moral: 0.03, traco: 0.07, pediu: 1.5 },
  /** Clube do utilizador: por mês, interesse × x no Verão (Maio a Julho) ou × y no resto do ano; abaixo de `minimo` ninguém
   *  aparece. Sem destaque, também conta um treinador com reputação muito acima da do clube. */
  utilizador: { verao: 0.45, resto: 0.07, minimo: 0.15, prazo_dias: 7, intervalo_dias: 60, excesso: [8, 30] as [number, number], excesso_peso: 0.5,
    /** Proposta para o segurar: aumento (fracção do salário), até x do que o outro clube lhe paga, e anos. */
    aumento: 0.25, ate: 0.8, anos: 3,
    /** Probabilidade de ficar = base − vontade × peso (mais o que a proposta vale), entre limites. */
    fica: { base: 1.05, peso: 0.75 }, limites: [0.08, 0.95] as [number, number],
    /** Moral e relação: se o seguramos com um contrato melhor sobe; se fica contra vontade desce. */
    moral_fica: 8, moral_contra: -12, conflito_contra: 10 },
  /** Pede para sair porque já não acredita no projecto. Cada motivo soma; por mês, soma × `prob`; só volta a falar disto passados N dias. */
  descrenca: { prob: 0.07, intervalo_dias: 240, casa_dias: 240,
    moral: [45, 15] as [number, number], moral_peso: 1, conflito: [40, 75] as [number, number], conflito_peso: 1,
    /** Cresceu mais do que o clube: destaque acima de x com a reputação do clube abaixo de y. */
    cresceu: 0.45, cresceu_reputacao: 82, cresceu_peso: 0.35,
    /** Clube em crise financeira e clube muito abaixo do esperado (confiança da direcção). */
    crise_peso: 0.3, minimo: 0.3,
    /** IA: probabilidade de a direcção o deixar sair logo; senão fica à espera de quem pague a cláusula. */
    deixa: 0.4 },
  /** Treinador que a direcção arranja depois de uma saída: o utilizador pode trocá-lo sem indemnização durante N dias. */
  provisorio_dias: 45,
  /** Decisões guardadas para as mensagens. */
  registo: 12,
};
