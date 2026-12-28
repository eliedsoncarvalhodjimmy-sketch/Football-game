// Profundidade do plantel (Prompt 32, secção 5): titular, alternativa pronta e jovem por posição, e jogadores de campo prontos conforme os
// jogos previstos na época. A IA planeia com isto (src/mercado/planoPlantel.ts); no clube do utilizador dá os avisos.
export const PROFUNDIDADE = {
  /** Alternativa pronta: até tantos pontos de OVR abaixo do titular. */
  margem: 6,
  /** Pontos a favor de quem joga na posição natural, ao distribuir os titulares pelos lugares. */
  natural: 2,
  /** «Pronto» para jogar (contagem do ecrã): até tantos pontos abaixo da média do onze. */
  margem_onze: 10,
  /** Jogos previstos na época → jogadores de campo prontos [mínimo, máximo]. */
  campo: [[42, 17, 19], [52, 20, 22], [Infinity, 22, 24]] as [number, number, number][],
  /** Jogos previstos: liga (duas voltas, com tecto), taças e provas continentais [fraco, forte], pela reputação do clube. */
  jogos: { liga_max: 46, liga_media: 34, taca: [2, 6] as const, continental: [8, 13] as const, reputacao: [50, 90] as const, minimo: 30, faixa_final: 8 },
  /** Alternativa que não está pronta: urgência do reforço (a de quem joga pouco não conta) e jogos a partir dos quais pesa. */
  alternativa: { jogos: 43, urgencia: 0.45 },
  /** Janeiro: média de fadiga dos dois mais usados da posição (e lesões longas) a partir da qual se reforça. */
  janeiro: { fadiga: 55, lesao_dias: 45, bonus: 0.35 },
  /** Necessidade: quem se lesiona muito (propensão acima de `les`) ou recupera mal (forma natural abaixo de `ffn`) vale menos para quem joga
   *  muito (a partir de `jogos` na época); só na pontuação de necessidade do clube (pontos de OVR), nunca no valor de mercado. */
  desconto: { jogos: 50, les: 12, por_les: 0.4, ffn: 11, por_ffn: 0.4, max: 3 },
  /** Um jovem da academia chega para alternativa se estiver a tantos pontos do titular. */
  jovem_margem: 9,
} as const;

/** Avisos ao presidente (secção 6): jogos seguidos com menos de `dias` entre eles, jogos na época a que alguém se encaminha (a partir de `parte` da
 *  época), nomes por aviso e dias até repetir o mesmo aviso. */
export const AVISOS_CARGA = { seguidos: 6, dias: 5, jogos_epoca: 55, parte: 0.3, epoca_dias: 300, intervalo_dias: 28, nomes: 3 } as const;
