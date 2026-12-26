// Código do jogo (FIFA) → ISO alfa-2, só para a bandeira. Separado de ISO2_DE_FIFA (players/nationalityPresets.ts), que
// escolhe o perfil do rosto e por isso aproxima países (Chipre → Grécia) e não os tem todos. Inglaterra, Escócia e País
// de Gales têm bandeira própria (jogo/vistaCerimonia.ts).
export const ISO2_BANDEIRA: Record<string, string> = {
  AFG: 'AF', AIA: 'AI', ALB: 'AL', ALG: 'DZ', AND: 'AD', ANG: 'AO', ARG: 'AR', ARM: 'AM', ARU: 'AW', ASA: 'AS', ATG: 'AG', AUS: 'AU', AUT: 'AT', AZE: 'AZ', BAH: 'BS', BAN: 'BD', BDI: 'BI', BEL: 'BE',
  BEN: 'BJ', BER: 'BM', BFA: 'BF', BHR: 'BH', BHU: 'BT', BIH: 'BA', BLR: 'BY', BLZ: 'BZ', BOE: 'BQ', BOL: 'BO', BOT: 'BW', BRA: 'BR', BRB: 'BB', BRU: 'BN', BUL: 'BG', CAM: 'KH', CAN: 'CA', CAY: 'KY',
  CGO: 'CG', CHA: 'TD', CHI: 'CL', CHN: 'CN', CIV: 'CI', CMR: 'CM', COD: 'CD', COK: 'CK', COL: 'CO', COM: 'KM', CPV: 'CV', CRC: 'CR', CRO: 'HR', CTA: 'CF', CUB: 'CU', CUW: 'CW', CYP: 'CY', CZE: 'CZ',
  DEN: 'DK', DJI: 'DJ', DMA: 'DM', DOM: 'DO', ECU: 'EC', EGY: 'EG', EQG: 'GQ', ERI: 'ER', ESP: 'ES', EST: 'EE', ETH: 'ET', FIJ: 'FJ', FIN: 'FI', FRA: 'FR', FRO: 'FO', GAB: 'GA', GAM: 'GM', GEO: 'GE',
  GER: 'DE', GHA: 'GH', GIB: 'GI', GLP: 'GP', GNB: 'GW', GRE: 'GR', GRN: 'GD', GUA: 'GT', GUF: 'GF', GUI: 'GN', GUM: 'GU', GUY: 'GY', HAI: 'HT', HKG: 'HK', HON: 'HN', HUN: 'HU', IDN: 'ID', IND: 'IN',
  IRL: 'IE', IRN: 'IR', IRQ: 'IQ', ISL: 'IS', ISR: 'IL', ITA: 'IT', JAM: 'JM', JOR: 'JO', JPN: 'JP', KAZ: 'KZ', KEN: 'KE', KGZ: 'KG', KOR: 'KR', KOS: 'XK', KSA: 'SA', KUW: 'KW', LAO: 'LA', LBN: 'LB',
  LBR: 'LR', LBY: 'LY', LCA: 'LC', LES: 'LS', LIE: 'LI', LTU: 'LT', LUX: 'LU', LVA: 'LV', MAC: 'MO', MAD: 'MG', MAR: 'MA', MAS: 'MY', MDA: 'MD', MDV: 'MV', MEX: 'MX', MGL: 'MN', MNG: 'MN', MKD: 'MK', MLI: 'ML',
  MLT: 'MT', MNE: 'ME', MOZ: 'MZ', MRI: 'MU', MSR: 'MS', MTN: 'MR', MTQ: 'MQ', MWI: 'MW', MYA: 'MM', NAM: 'NA', NCA: 'NI', NCL: 'NC', NED: 'NL', NEP: 'NP', NGA: 'NG', NIG: 'NE', NIR: 'GB', NOR: 'NO',
  NZL: 'NZ', OMA: 'OM', PAK: 'PK', PAN: 'PA', PAR: 'PY', PER: 'PE', PHI: 'PH', PLE: 'PS', PNG: 'PG', POL: 'PL', POR: 'PT', PRK: 'KP', PUR: 'PR', QAT: 'QA', REU: 'RE', ROU: 'RO', RSA: 'ZA', RUS: 'RU',
  RWA: 'RW', SAM: 'WS', SDN: 'SD', SEN: 'SN', SEY: 'SC', SGP: 'SG', SKN: 'KN', SLE: 'SL', SLV: 'SV', SMR: 'SM', SOL: 'SB', SOM: 'SO', SRB: 'RS', SRI: 'LK', SSD: 'SS', STP: 'ST', SUD: 'SD', SUI: 'CH',
  SUR: 'SR', SVK: 'SK', SVN: 'SI', SWE: 'SE', SWZ: 'SZ', SXM: 'SX', SYR: 'SY', TAH: 'PF', TAN: 'TZ', TCA: 'TC', TGA: 'TO', THA: 'TH', TJK: 'TJ', TKM: 'TM', TLS: 'TL', TOG: 'TG', TPE: 'TW', TRI: 'TT', TUN: 'TN',
  TUR: 'TR', UAE: 'AE', UGA: 'UG', UKR: 'UA', URU: 'UY', USA: 'US', UZB: 'UZ', VAN: 'VU', VEN: 'VE', VGB: 'VG', VIE: 'VN', VIN: 'VC', VIR: 'VI', YEM: 'YE', ZAM: 'ZM', ZIM: 'ZW',
};
