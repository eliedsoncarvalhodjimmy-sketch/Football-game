// Selecções nacionais (DECISIONS 282). Só a lista das selecções e as regras da convocatória; os seleccionadores reais
// e os treinadores livres vêm de ficheiros privados (data/fm27/), só no modo fm27.
// O código é o código FIFA de 3 letras com que o mundo guarda a nacionalidade dos jogadores (`st.paises`).

export interface DefSelecao {
  codigo: string;
  /** Nome em português (igual ao `nacao` de data/fm27/selecoes_fm27.json). */
  nome: string;
  grupo: 'mundial2026' | 'principal';
}

/** As 48 selecções do Mundial 2026, pela ordem da lista do utilizador. */
const MUNDIAL_2026: [string, string][] = [
  ['CAN', 'Canadá'], ['USA', 'EUA'], ['ARG', 'Argentina'], ['BRA', 'Brasil'], ['COL', 'Colômbia'], ['PAR', 'Paraguai'],
  ['CUW', 'Curaçau'], ['HAI', 'Haiti'], ['PAN', 'Panamá'], ['NZL', 'Nova Zelândia'], ['AUT', 'Áustria'], ['BIH', 'Bósnia'],
  ['ENG', 'Inglaterra'], ['NOR', 'Noruega'], ['ESP', 'Espanha'], ['SWE', 'Suécia'], ['SUI', 'Suíça'], ['TUR', 'Turquia'],
  ['CPV', 'Cabo Verde'], ['COD', 'RD Congo'], ['EGY', 'Egipto'], ['MAR', 'Marrocos'], ['RSA', 'África do Sul'], ['AUS', 'Austrália'],
  ['IRQ', 'Iraque'], ['IRN', 'Irão'], ['JPN', 'Japão'], ['QAT', 'Catar'], ['KSA', 'Arábia Saudita'], ['UZB', 'Usbequistão'],
  ['FRA', 'França'], ['GER', 'Alemanha'], ['NED', 'Países Baixos'], ['POR', 'Portugal'], ['BEL', 'Bélgica'], ['CRO', 'Croácia'],
  ['SCO', 'Escócia'], ['MEX', 'México'], ['URU', 'Uruguai'], ['SEN', 'Senegal'], ['CIV', 'Costa do Marfim'], ['TUN', 'Tunísia'],
  ['ECU', 'Equador'], ['CZE', 'Chéquia'], ['GHA', 'Gana'], ['KOR', 'Coreia do Sul'], ['JOR', 'Jordânia'], ['ALG', 'Argélia'],
];

/** Outras selecções principais (fora do Mundial 2026), por confederação. */
const PRINCIPAIS: [string, string][] = [
  // UEFA
  ['ITA', 'Itália'], ['DEN', 'Dinamarca'], ['POL', 'Polónia'], ['SRB', 'Sérvia'], ['UKR', 'Ucrânia'], ['GRE', 'Grécia'],
  ['HUN', 'Hungria'], ['ROU', 'Roménia'], ['SVK', 'Eslováquia'], ['SVN', 'Eslovénia'], ['WAL', 'País de Gales'], ['IRL', 'Irlanda'],
  ['NIR', 'Irlanda do Norte'], ['ISL', 'Islândia'], ['FIN', 'Finlândia'], ['ALB', 'Albânia'], ['GEO', 'Geórgia'], ['ISR', 'Israel'],
  ['RUS', 'Rússia'], ['BUL', 'Bulgária'], ['MKD', 'Macedónia do Norte'], ['MNE', 'Montenegro'], ['KOS', 'Kosovo'],
  // CONMEBOL
  ['CHI', 'Chile'], ['PER', 'Peru'], ['VEN', 'Venezuela'], ['BOL', 'Bolívia'],
  // CONCACAF
  ['CRC', 'Costa Rica'], ['JAM', 'Jamaica'], ['HON', 'Honduras'],
  // CAF
  ['NGA', 'Nigéria'], ['CMR', 'Camarões'], ['MLI', 'Mali'], ['BFA', 'Burkina Faso'], ['GUI', 'Guiné'], ['ANG', 'Angola'],
  // AFC
  ['CHN', 'China'], ['UAE', 'Emirados Árabes Unidos'],
];

export const SELECOES_NACIONAIS: readonly DefSelecao[] = [
  ...MUNDIAL_2026.map(([codigo, nome]) => ({ codigo, nome, grupo: 'mundial2026' as const })),
  ...PRINCIPAIS.map(([codigo, nome]) => ({ codigo, nome, grupo: 'principal' as const })),
];

export const CONVOCATORIA = {
  /** Convocados por selecção (o máximo do Mundial 2026). */
  tamanho: 26,
  /** Guarda-redes entre os convocados. */
  guarda_redes: 3,
  /** Idade mínima (como nas internacionalizações, config/valorMercado.ts SELECOES). */
  idade_minima: 17,
};

/** Fonte da convocatória enquanto não houver as listas oficiais (o projecto futceo-mundial2026 não está disponível). */
export const FONTE_CONVOCATORIA = 'convocatória do jogo: os melhores do país com clube, por OVR (lista oficial a confirmar)';
