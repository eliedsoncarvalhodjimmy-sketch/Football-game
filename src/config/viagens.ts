// Viagens para países distantes (Prompt 32, secção 3). Só conta a viagem para OUTRO país a `minimo_km` ou mais; dentro do país e
// para países próximos não há efeito nenhum. Pontos de referência em data/geo/paises.csv.
export const VIAGENS = {
  minimo_km: 2500,
  /** Efeito por distância de cada viagem: recuperação nesse dia (×) e fadiga acumulada (+). */
  classes: [
    { ate: 2500, recuperacao: 1, fadiga: 0 },
    { ate: 4500, recuperacao: 0.85, fadiga: 1 },
    { ate: 8000, recuperacao: 0.65, fadiga: 2 },
    { ate: Infinity, recuperacao: 0.4, fadiga: 3.5 },
  ],
  /** Ida na véspera; a partir desta distância, dois dias antes, se o calendário deixar. Volta no dia a seguir ao jogo. */
  dois_dias_km: 4500,
  /** Fusos: até `livres` não contam; cada um a mais tira `por_fuso` de rendimento (até `maximo`) e passa um por dia.
   *  Leste e oeste iguais por omissão (os estudos não concordam): factor de cada sentido. */
  fusos: { livres: 2, por_fuso: 0.005, maximo: 0.03, leste: 1, oeste: 1 },
  /** Menos de estes dias entre a chegada e o jogo: raramente é titular (peso na escolha). */
  chegada: { dias: 2, peso: 0.8 },
} as const;

/** Como se viaja (só nas viagens distantes): `penalizacao` multiplica o que a viagem custa ao corpo; `custo` multiplica o preço. */
export const NIVEIS_VIAGEM = {
  economico: { nome: 'Económico', penalizacao: 1.15, custo: 0.6, texto: 'voo de linha com escalas: poupa dinheiro, cansa mais 15%' },
  normal: { nome: 'Normal', penalizacao: 1, custo: 1, texto: 'voo directo, hotel na véspera' },
  fretado: { nome: 'Voo fretado', penalizacao: 0.7, custo: 2.2, texto: 'avião próprio com equipa de recuperação: corta 30% do cansaço da viagem' },
} as const;
export type NivelViagem = keyof typeof NIVEIS_VIAGEM;
export const NIVEIS_VIAGEM_IDS = ['economico', 'normal', 'fretado'] as const;

/** Preço de uma viagem distante (ida e volta da comitiva, €) = fixo + por km, × nível × riqueza do país. */
export const CUSTO_VIAGEM = { fixo: 60_000, por_km: 18 } as const;

/** A IA escolhe pela receita prevista (€) e pela importância do jogo (0–1). */
export const VIAGEM_IA = { fretado: { receita: 150e6, importancia: 0.6 }, fretado_sempre: 400e6, economico: { receita: 12e6, importancia: 0.75 } } as const;

/** País onde se joga cada torneio de selecções em campo neutro. Os anunciados; os outros sorteiam-se (por semente) entre as
 *  selecções mais fortes da prova. */
export const SEDES_TORNEIOS: Record<string, string> = { 'CAN-2027': 'KEN', 'ASIA-2027': 'KSA', 'GOLD-2027': 'USA', 'EURO-2028': 'ENG', 'MUNDIAL-2030': 'ESP', 'GOLD-2029': 'USA', 'EURO-2032': 'ITA', 'MUNDIAL-2034': 'KSA' };
/** Quantas das mais fortes entram no sorteio da sede. */
export const SEDE_CANDIDATAS = 6;

/** Destinos das digressões de pré-temporada (um por época e por clube, pela semente; nunca o próprio país). */
export const DESTINOS_DIGRESSAO = ['USA', 'JPN', 'UAE', 'AUS', 'CHN', 'KOR'] as const;
