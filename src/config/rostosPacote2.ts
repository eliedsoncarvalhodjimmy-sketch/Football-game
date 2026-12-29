// Pacote 2 de rostos (Prompt 34; 384 rostos do utilizador). Etiquetas e famílias em src/players/rostosPacote2.json.
export const ROSTOS_PACOTE2 = {
  /** Versão da marca guardada na gravação (uma vez por gravação). */
  versao: 1,
  pasta: 'rostos2',
  /** Tons (1–6) aceites para cada tom de pele 0–7 do gerador de rostos (medido nos rostos antigos, que têm as duas escalas). */
  tons: [[1], [1, 2], [2], [3], [4], [5], [5, 6], [6]] as number[][],
  /** Cores de cabelo aceites para a cor sorteada pela nacionalidade. */
  cores: {
    preto: ['preto'], castanho_escuro: ['castanho', 'preto'], castanho_claro: ['castanho'], loiro: ['louro'], loiro_platinado: ['louro', 'descolorado'],
    ruivo: ['ruivo'], grisalho: ['grisalho'],
  } as Record<string, string[]>,
  /** Países com perfis próprios (código do jogo → perfis aceites). Os outros nunca recebem um rosto asiático ou árabe. */
  perfis_por_pais: [
    [['JPN', 'KOR', 'CHN', 'PRK', 'TPE', 'HKG', 'MAC', 'MGL'], ['asia_oriental']],
    [['THA', 'VIE', 'IDN', 'MAS', 'PHI', 'MYA', 'SGP', 'LAO', 'CAM', 'TLS', 'BRU'], ['sudeste_asiatico']],
    [['IND', 'BAN', 'SRI', 'NEP', 'PAK', 'MDV', 'BHU'], ['sul_asiatico']],
    [['MAR', 'ALG', 'TUN', 'EGY', 'LBY', 'KSA', 'IRQ', 'IRN', 'JOR', 'LBN', 'SYR', 'QAT', 'UAE', 'KUW', 'OMA', 'BHR', 'YEM', 'PLE', 'TUR', 'AFG'], ['arabe_magrebino', 'misto']],
  ] as [string[], string[]][],
  perfis_gerais: ['claro_louro_ruivo', 'claro_moreno', 'latino_mediterranico', 'misto', 'negro'],
  /** Diferença máxima entre a idade aparente e a do jogador quando entrou (ou no início do jogo). */
  idade_max: 6,
  /** Idade de referência mínima: quem ainda não tinha idade de sénior conta como 18. */
  idade_min_ref: 18,
  /** Peso dos rostos antigos na sorte entre um antigo e um novo (os de staff antigos são rostos de jogador: contam menos). */
  peso_antigos: { j: 1, s: 0.3 },
  /** Tatuagem na cara e cabelo de cor fantasia: raros e só para quem tem 18–30 anos quando o jogo começa. */
  raros: { probabilidade: 0.03, idade: [18, 30] as [number, number] },
  /** Rostos corpulentos: nunca treinadores de campo nem preparadores físicos (só estes cargos). */
  cargos_corpulento: ['olheiro', 'olheiro_jovens', 'chefe_recrutamento', 'diretor_financeiro', 'diretor_comercial', 'analista', 'medico', 'dd'],
};
