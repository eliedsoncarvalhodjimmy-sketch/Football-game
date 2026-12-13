// Prompt 13, Bloco 2: nacionalidades do FM27 (nomes em inglês) → países do jogo (códigos FIFA de 3 letras).
// Editável: um nome que falte aqui fica com o país do clube e marcado "por confirmar" (como os "id N" do ficheiro).
// Inglaterra, Escócia, País de Gales e Irlanda do Norte são países distintos (como no futebol).

export const PAIS_FM: Record<string, string> = {
  Afghanistan: 'AFG', Albania: 'ALB', Algeria: 'ALG', Andorra: 'AND', Angola: 'ANG', 'Antigua and Barbuda': 'ATG',
  Argentina: 'ARG', Armenia: 'ARM', Aruba: 'ARU', Australia: 'AUS', Austria: 'AUT', Azerbaijan: 'AZE', Bangladesh: 'BAN',
  Belarus: 'BLR', Belgium: 'BEL', Benin: 'BEN', Bolivia: 'BOL', Bonaire: 'BOE', 'Bosnia-Herzegovina': 'BIH', Brazil: 'BRA',
  Bulgaria: 'BUL', 'Burkina Faso': 'BFA', Burundi: 'BDI', Cameroon: 'CMR', Canada: 'CAN', 'Cape Verde': 'CPV',
  'Central African Republic': 'CTA', Chad: 'CHA', Chile: 'CHI', China: 'CHN', Colombia: 'COL', Comoros: 'COM', Congo: 'CGO',
  'Costa Rica': 'CRC', "Cote d'Ivoire": 'CIV', Croatia: 'CRO', Cuba: 'CUB', Curacao: 'CUW', Cyprus: 'CYP', 'Czech Republic': 'CZE',
  'DR Congo': 'COD', Denmark: 'DEN', 'Dominican Republic': 'DOM', Ecuador: 'ECU', Egypt: 'EGY', 'El Salvador': 'SLV',
  England: 'ENG', 'Equatorial Guinea': 'EQG', Estonia: 'EST', Ethiopia: 'ETH', 'Faroe Islands': 'FRO', Fiji: 'FIJ', Finland: 'FIN',
  France: 'FRA', 'French Guiana': 'GUF', Gabon: 'GAB', Georgia: 'GEO', Germany: 'GER', Ghana: 'GHA', Gibraltar: 'GIB',
  Greece: 'GRE', Grenada: 'GRN', Guadeloupe: 'GLP', Guatemala: 'GUA', Guinea: 'GUI', 'Guinea-Bissau': 'GNB', Guyana: 'GUY',
  Haiti: 'HAI', Honduras: 'HON', Hungary: 'HUN', Iceland: 'ISL', Indonesia: 'IDN', Iran: 'IRN', Iraq: 'IRQ', Ireland: 'IRL',
  Israel: 'ISR', Italy: 'ITA', Jamaica: 'JAM', Japan: 'JPN', Jordan: 'JOR', Kazakhstan: 'KAZ', Kenya: 'KEN', 'Korea, South': 'KOR',
  Kosovo: 'KOS', Kyrgyzstan: 'KGZ', Latvia: 'LVA', Lebanon: 'LBN', Liberia: 'LBR', Libya: 'LBY', Lithuania: 'LTU',
  Luxembourg: 'LUX', Madagascar: 'MAD', Malaysia: 'MAS', Mali: 'MLI', Malta: 'MLT', Martinique: 'MTQ', Mauritania: 'MTN',
  Mexico: 'MEX', Moldova: 'MDA', Montenegro: 'MNE', Montserrat: 'MSR', Morocco: 'MAR', Mozambique: 'MOZ', Myanmar: 'MYA',
  Netherlands: 'NED', 'New Caledonia': 'NCL', 'New Zealand': 'NZL', Niger: 'NIG', Nigeria: 'NGA', 'North Macedonia': 'MKD',
  'Northern Ireland': 'NIR', Norway: 'NOR', Oman: 'OMA', Palestine: 'PLE', Panama: 'PAN', Paraguay: 'PAR', Peru: 'PER',
  Philippines: 'PHI', Poland: 'POL', Portugal: 'POR', 'Puerto Rico': 'PUR', Qatar: 'QAT', Romania: 'ROU', Russia: 'RUS',
  Rwanda: 'RWA', 'San Marino': 'SMR', 'Sao Tome and Principe': 'STP', 'Saudi Arabia': 'KSA', Scotland: 'SCO', Senegal: 'SEN',
  Serbia: 'SRB', 'Sierra Leone': 'SLE', Singapore: 'SGP', Slovakia: 'SVK', Slovenia: 'SVN', Somalia: 'SOM', 'South Africa': 'RSA',
  Spain: 'ESP', 'Sri Lanka': 'SRI', 'St. Lucia': 'LCA', Suriname: 'SUR', Sweden: 'SWE', Switzerland: 'SUI', Syria: 'SYR',
  Tanzania: 'TAN', Thailand: 'THA', 'The Gambia': 'GAM', Togo: 'TOG', 'Trinidad and Tobago': 'TRI', Tunisia: 'TUN',
  'Türkiye': 'TUR', Uganda: 'UGA', Ukraine: 'UKR', 'United Arab Emirates': 'UAE', 'United States': 'USA', Uruguay: 'URU',
  Uzbekistan: 'UZB', Venezuela: 'VEN', Vietnam: 'VIE', Wales: 'WAL', Zambia: 'ZAM', Zimbabwe: 'ZIM',
};

/** Confederação dos países que só aparecem pelo FM27 (os do jogo estão em config/paises.ts). */
export const CONFEDERACAO_FM: Record<string, string> = {
  AFG: 'AFC', AND: 'UEFA', ATG: 'CONCACAF', ARM: 'UEFA', ARU: 'CONCACAF', BAN: 'AFC', BLR: 'UEFA', BEN: 'CAF', BOE: 'CONCACAF',
  BFA: 'CAF', BDI: 'CAF', CPV: 'CAF', CTA: 'CAF', CHA: 'CAF', COM: 'CAF', CGO: 'CAF', CRC: 'CONCACAF', CUB: 'CONCACAF',
  CUW: 'CONCACAF', DOM: 'CONCACAF', SLV: 'CONCACAF', EQG: 'CAF', ETH: 'CAF', FRO: 'UEFA', FIJ: 'OFC', GUF: 'CONCACAF', GAB: 'CAF',
  GEO: 'UEFA', GIB: 'UEFA', GRN: 'CONCACAF', GLP: 'CONCACAF', GUA: 'CONCACAF', GUI: 'CAF', GNB: 'CAF', GUY: 'CONCACAF',
  HAI: 'CONCACAF', HON: 'CONCACAF', IDN: 'AFC', IRN: 'AFC', IRQ: 'AFC', JAM: 'CONCACAF', JOR: 'AFC', KAZ: 'UEFA', KEN: 'CAF',
  KGZ: 'AFC', LBN: 'AFC', LBR: 'CAF', LBY: 'CAF', MAD: 'CAF', MAS: 'AFC', MLI: 'CAF', MLT: 'UEFA', MTQ: 'CONCACAF', MTN: 'CAF',
  MSR: 'CONCACAF', MOZ: 'CAF', MYA: 'AFC', NCL: 'OFC', NIG: 'CAF', NIR: 'UEFA', OMA: 'AFC', PLE: 'AFC', PAN: 'CONCACAF',
  PHI: 'AFC', PUR: 'CONCACAF', QAT: 'AFC', RWA: 'CAF', SMR: 'UEFA', STP: 'CAF', SLE: 'CAF', SGP: 'AFC', SOM: 'CAF', SRI: 'AFC',
  LCA: 'CONCACAF', SUR: 'CONCACAF', SYR: 'AFC', TAN: 'CAF', THA: 'AFC', GAM: 'CAF', TOG: 'CAF', TRI: 'CONCACAF', UGA: 'CAF',
  UZB: 'AFC', VIE: 'AFC', WAL: 'UEFA', ZAM: 'CAF', ZIM: 'CAF', SUD: 'CAF',
};

/** País dos clubes reais das ligas regionais: AFR1 traz o país entre parênteses (em português); EUR1 só a cidade. */
export const PAIS_NOME_PT: Record<string, string> = {
  Egito: 'EGY', Marrocos: 'MAR', 'Argélia': 'ALG', 'África do Sul': 'RSA', 'Tanzânia': 'TAN', 'Tunísia': 'TUN', 'Sudão': 'SUD',
  Angola: 'ANG', 'Costa do Marfim': 'CIV', Mali: 'MLI', 'RD Congo': 'COD', Nigéria: 'NGA', Senegal: 'SEN', Gana: 'GHA',
};
export const PAIS_CIDADE_REGIONAL: Record<string, string> = {
  'Nicósia': 'CYP', Limassol: 'CYP', Larnaca: 'CYP', Solna: 'SWE', Estocolmo: 'SWE', 'Malmö': 'SWE', 'Gotemburgo': 'SWE',
  'Cluj-Napoca': 'ROU', Bucareste: 'ROU', Craiova: 'ROU', Kiev: 'UKR', Lviv: 'UKR', Zhytomyr: 'UKR', Donetsk: 'UKR',
  Budapeste: 'HUN', Paks: 'HUN', 'Felcsút': 'HUN', "Be'er Sheva": 'ISR', Haifa: 'ISR', 'Tel Aviv': 'ISR', Baku: 'AZE', 'Ağdam': 'AZE',
};
