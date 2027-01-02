// Modo rápido de jogo (Fase 1): golos esperados a partir de ataque, defesa e
// factor casa; golos sorteados com Poisson, com correcção de Dixon-Coles para
// os resultados baixos (0-0, 1-0, 0-1, 1-1).
// Alvos de calibração: 2,6 golos/jogo; casa 45%, empate 26%, fora 29%;
// 0-0 7–8%; 5+ golos 10–12%; 7+ golos < 1,5%.
export const SIMULACAO = {
  /** Golos esperados de cada equipa entre forças iguais em campo neutro. */
  base: 1.24,
  /** Multiplicador dos golos esperados da equipa da casa (e divisor da visitante). */
  casa: 1.17,
  /** Efeito de cada ponto de diferença (ataque - defesa adversária) nos golos esperados:
   *  xG = base * exp(gama * (ataque - defesa)) * casa. Usa a diferença (e não a razão) para
   *  que uma liga fraca não seja mais desigual do que uma forte com a mesma dispersão. */
  gama: 0.03,
  /** Parâmetro de Dixon-Coles (negativo aumenta 0-0 e 1-1). */
  rho: -0.05,
  /** Peso extra dos empates com golos (1-1, 2-2, ...): o Poisson independente dá poucos empates. */
  empate_fator: 1.25,
  /** Amortecimento de goleadas: um resultado com T > limiar golos é aceite com probabilidade fator^(T - limiar). */
  goleada_limiar: 5,
  goleada_fator: 0.6,
  /** Amortecimento das diferenças grandes: |casa − fora| > limiar é aceite com probabilidade fator^(diferença − limiar). */
  margem_limiar: 99,
  margem_fator: 1,
  /** Limites de segurança dos golos esperados. */
  xg_min: 0.15,
  xg_max: 5,
  /** Prolongamento: fracção dos golos esperados de 90 minutos. */
  prolongamento: 1 / 3,
  /** Penáltis: probabilidade base de vitória da equipa mais forte (0,5 = moeda ao ar), por cada 10 pontos de diferença. */
  penaltis_vantagem_por_10: 0.02,
};

/**
 * Parâmetros do modo rápido com jogadores (Fase 2). Partem dos da Fase 1 e são afinados à parte, para o
 * modo 'reputacao' (alternativa da Fase 1) manter a sua calibração.
 */
// Prompt 6 (fecho): rho −0,02 → −0,01. O mercado novo deixou o 0-0 em 8,51% (3 sementes, faixa até 8,5%); com −0,01
// fica em 8,35%, com os golos (2,545), a casa (45,2%), os empates (24,8%) e os 5+ (11,9%) nas faixas.
// Prompt 13, Bloco 4: empate_fator 1,12 → 1,19 (10 000 jogos nas primeiras divisões, nos dois modos de dados); a base fica
// em 1,278 (com 1,31 o gerado passava os 12,5 % de jogos com 5+ golos nas épocas). rho −0,01 → 0: as ligas do fm27, mais
// equilibradas, deixavam o 0-0 em 8,71 % nas 6 sementes (faixa até 8,7 %).
// 25/12/2026 (realismo): as vitórias por 4 ou mais eram 10% (reais: 6,3%) e as duas marcavam em 47% (reais: 55%).
// Base 1,278 → 1,32 (e GOLOS_LIGA ÷ 1,033, para as cinco grandes ligas ficarem iguais): o corte das goleadas tirava golos às outras ligas (2,48 por jogo; reais ~2,6).
export const SIMULACAO_ONZE = { ...SIMULACAO, base: 1.32, casa: 1.17, rho: 0, empate_fator: 1.19, margem_limiar: 3, margem_fator: 0.75, goleada_fator: 0.65 };

/** Golos por liga (25/12/2026): a Bundesliga tem mais golos do que as outras e a LaLiga menos (10 697 jogos reais das cinco
 *  grandes ligas, 2019/20 a 2024/25). Multiplica os golos esperados dos jogos entre dois clubes da mesma liga. */
export const GOLOS_LIGA: Record<string, number> = { ENG1: 1.007, ESP1: 0.93, ITA1: 0.997, GER1: 1.21, FRA1: 0.997 };

/** Ritmo competitivo (02/01/2027, pedido do utilizador): num jogo entre clubes de países diferentes, quem joga o ano todo numa liga
 *  menos exigente rende um pouco menos. Os primeiros `folga` pontos de diferença entre as ligas (força desportiva, 0–100) não contam;
 *  daí para cima, a força desce `por_10` por cada 10 pontos, até `maximo`. Calibrado com a fase de liga da UEFA de 2024/25 e 2025/26. */
export const RITMO_LIGAS = { folga: 15, por_10: 0.02, maximo: 0.06 };
