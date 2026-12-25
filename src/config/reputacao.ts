// Actualização anual da reputação (1–100). A reputação aproxima-se devagar de
// um "alvo" que depende da posição final e das conquistas, com inércia,
// reversão à média e limite anual de variação.
//   alvo = (1 - reversao) × banda da liga na posição final + reversao × média da banda + bónus
//   nova = antiga + limita(alfa * (alvo - antiga), ±max_variacao)
export const REPUTACAO = {
  alfa: 0.2,
  /** Reversão à média: fracção do alvo que puxa para a reputação média da banda da liga. */
  reversao_media: 0.4,
  max_variacao: 5,
  /** Somado ao alvo. */
  bonus: {
    campeao: 2,
    subida: 3,
    descida: -3,
    taca_vencedor: 2,
    taca_finalista: 1,
  },
  /** Património (25/12/2026): se o alvo do desempenho ficar abaixo do património do clube, sobe uma fracção da
   *  diferença — `peso_max` a partir de património `ate`, nada abaixo de `de`, linear entre os dois. O património
   *  aproxima-se `memoria` por ano da reputação (uma década má acaba por o baixar; a subida não é travada). */
  historia: { peso_max: 0.8, de: 65, ate: 88, memoria: 0.05 },
  /** Topo do mundo (25/12/2026): os `clubes` com mais reputação no início da carreira guardam sempre um património quase
   *  inteiro, seja qual for a liga (Boca, Ajax, Benfica... aguentam como o Real Madrid): amortecem `peso` da queda e o
   *  património desce `memoria` por ano. */
  topo_mundo: { clubes: 20, peso: 0.93, memoria: 0.02 },
  /** Bónus continental = pontos da fase × prestígio da competição. */
  continental_fase: { liga: 0.5, grupos: 0.5, playoff: 1, oitavos: 1.5, quartos: 2, meias: 3, final: 4, vencedor: 5 } as Record<string, number>,
  continental_prestigio: { UCL: 1, UEL: 0.6, UECL: 0.4, CLI: 0.9, ACLE: 0.7 } as Record<string, number>,
};
