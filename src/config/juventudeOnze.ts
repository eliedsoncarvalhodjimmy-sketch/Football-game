// Onze muito jovem sem jogadores experientes (pedido do utilizador, 01/01/2027): os jovens têm mais dificuldade em ser
// consistentes. Metade dos onzes do mundo não tem ninguém até aos 21 anos e só 5% têm 4 ou mais: abaixo de 3 não há efeito.
export const JUVENTUDE_ONZE = {
  /** Jovem: até x anos. Peso 0 com `desde` jovens no onze e 1 com `pleno`. */
  idade: 21, desde: 2, pleno: 6,
  /** Experiente: x anos ou mais. Quanto ampara, pela Liderança (1–20): interpolado entre os pontos. */
  experiente: 27, lideranca: [[8, 0.1], [12, 0.35], [14, 0.65], [17, 1]] as [number, number][],
  /** Soma dos amparos que protege o grupo por completo, e o máximo que se pode anular do efeito. */
  amparo: 2.2, protege: 0.85,
  /** Com peso 1: o desvio de cada jovem × (1 + x), um desvio do colectivo (todos no mesmo dia mau ou bom), o rendimento
   *  médio do onze desce y, e as notas dos jovens variam × (1 + z). */
  desvio_jovem: 1.5, desvio_grupo: 0.04, rendimento: 0.025, nota: 0.6,
  /** A partir deste peso o treinador avisa na antevisão e explica-o depois de um jogo que corra mal. */
  avisa: 0.3,
};
