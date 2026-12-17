// Caras fotográficas do pack FM27 (uso pessoal; src/players/rostosFm27.ts e scripts/rostos/pack-fm27-indice.ts).
export const ROSTOS_FM27 = {
  /** Ordem de procura do tom de pele quando o próprio tem poucas caras. */
  vizinhos_pele: [0, 1, -1, 2, -2],
  /** Mínimo de caras num tom (ou numa cor de cabelo) para não alargar a procura. */
  minimo_por_tom: 12,
  /** Tom de pele 0–7 (escala dos rostos) pelo tom do FM no nome do ficheiro (1–18; índice = tom do FM). Conferido à vista:
   *  a luz das fotos muda muito a cor medida, o tom do FM não. */
  tom_fm_para_pele: [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 4, 4, 5, 6, 6, 7, 7, 7],
  /** Retratos com menos detalhe (desvio das arestas na cara) do que isto são renderizações 3D antigas do FM, ainda não
   *  convertidas pelo autor do pack: ficam de fora. */
  detalhe_minimo: 32,
  /** Barba (último campo do nome do ficheiro): com barba → staff; sem barba → jogadores. */
  barba_staff: 1,
  /** Nacionalidades sem perfil próprio nos rostos (iam para o perfil global, com qualquer tom de pele): o perfil de um país
   *  da mesma região, só para escolher a cara do pack (os rostos ilustrados não mudam). Códigos do jogo → ISO do perfil. */
  regiao_por_pais: {
    // África subsariana.
    BEN: 'GH', BFA: 'GH', BDI: 'GH', CTA: 'GH', CHA: 'GH', COM: 'GH', CGO: 'CM', COD: 'CM', EQG: 'CM', ETH: 'GH', GAB: 'CM', GUI: 'SN',
    KEN: 'GH', LBR: 'GH', MLI: 'SN', MOZ: 'AO', NIG: 'GH', RWA: 'GH', STP: 'AO', SLE: 'GH', SOM: 'GH', TAN: 'GH', GAM: 'SN', TOG: 'GH',
    UGA: 'GH', ZAM: 'GH', ZIM: 'GH', MAD: 'AO', CPV: 'AO', GNB: 'AO', SUD: 'SN', SSD: 'SN', MTN: 'EG',
    // Caraíbas e Guianas.
    JAM: 'GH', HAI: 'GH', TRI: 'GH', GRN: 'GH', GLP: 'GH', MTQ: 'GH', ATG: 'GH', MSR: 'GH', LCA: 'GH',
    CUW: 'BR', SUR: 'BR', GUY: 'BR', GUF: 'BR', ARU: 'BR', BOE: 'BR',
    // América Central.
    CRC: 'CO', CUB: 'CO', DOM: 'CO', SLV: 'MX', GUA: 'MX', HON: 'CO', PAN: 'CO', PUR: 'CO',
    // Médio Oriente e Norte de África.
    IRN: 'TR', IRQ: 'SA', JOR: 'SA', LBN: 'TR', LBY: 'TN', OMA: 'SA', PLE: 'SA', QAT: 'SA', SYR: 'TR',
    // Europa.
    BLR: 'PL', EST: 'PL', LVA: 'PL', LTU: 'PL', MDA: 'RO', ARM: 'TR', AZE: 'TR', GEO: 'TR', AND: 'ES', SMR: 'IT', GIB: 'ES', MLT: 'IT', FRO: 'IS', LUX: 'BE',
    // Ásia e Oceânia.
    KAZ: 'TR', KGZ: 'TR', UZB: 'TR', AFG: 'IN', BAN: 'IN', SRI: 'IN', IDN: 'IN', MAS: 'IN', PHI: 'IN', MYA: 'CN', SGP: 'CN', THA: 'CN', VIE: 'CN',
    FIJ: 'GH', NCL: 'GH',
  } as Record<string, string>,
} as const;
