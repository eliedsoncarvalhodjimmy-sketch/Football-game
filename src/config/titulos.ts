// Prompt 29: histórico de títulos dos clubes (palmarés) e cartões do ecrã "Escolhe o teu clube". Só números e textos.

export type TipoTitulo = 'liga' | 'taca' | 'taca_liga' | 'taca_historica' | 'europeia' | 'supertaca_europeia' | 'mundial' | 'supertaca';

/**
 * Competição do ficheiro (titulos_clubes.csv) → competição do jogo que a continua. `principal`: é a esta que se somam os
 * títulos ganhos no jogo (as outras são antecessoras: contam no histórico da mesma competição, em grupo próprio no palmarés).
 * As que não existem no jogo ficam com um id próprio, só para o histórico de campeões.
 */
export const COMPETICOES_TITULOS: Record<string, { id: string; principal?: boolean; ordem?: number }> = {
  'Primeira Divisão (First Division / Premier League)': { id: 'ENG1', principal: true },
  'Segunda Divisão (Second Division / Championship)': { id: 'ENG2', principal: true },
  'Terceira Divisão (Third Division / League One)': { id: 'ENG3', principal: true },
  'Quarta Divisão (Fourth Division / League Two)': { id: 'ENG4', principal: true },
  'Taça de Inglaterra (FA Cup)': { id: 'ENG-FAC', principal: true },
  'Taça da Liga Inglesa (EFL Cup)': { id: 'ENG-EFL', principal: true },
  'La Liga': { id: 'ESP1', principal: true },
  'Segunda División': { id: 'ESP2', principal: true },
  'Segunda División B / Primera Federación': { id: 'ESP3' },
  'Copa del Rey': { id: 'ESP-CDR', principal: true },
  'Campeonato Italiano / Serie A': { id: 'ITA1', principal: true },
  'Campeonato Italiano (pré-1909)': { id: 'ITA1', ordem: 1 },
  'Serie B': { id: 'ITA2', principal: true },
  'Serie C / C1': { id: 'ITA3' },
  'Serie C2 / Seconda Divisione': { id: 'ITA4' },
  'Coppa Italia': { id: 'ITA-COI', principal: true },
  Bundesliga: { id: 'GER1', principal: true },
  'Campeonato Alemão (pré-Bundesliga)': { id: 'GER1', ordem: 1 },
  '2. Bundesliga': { id: 'GER2', principal: true },
  'Regionalliga (2.º nível, 1963-74)': { id: 'GER2', ordem: 1 },
  '3. Liga': { id: 'GER3', principal: true },
  'Regionalliga (3.º nível, 1994-2000)': { id: 'GER3', ordem: 1 },
  'Regionalliga (3.º nível, 2000-08)': { id: 'GER3', ordem: 1 },
  'Regionalliga (4.º nível)': { id: 'GER4' },
  'Regionalliga (4.º nível, 2008-12)': { id: 'GER4', ordem: 1 },
  'DFB-Pokal': { id: 'GER-DFB', principal: true },
  'Taça da Alemanha (Tschammerpokal)': { id: 'GER-DFB', ordem: 1 },
  'Division 1 / Ligue 1': { id: 'FRA1', principal: true },
  'Campeonato Francês (era amadora)': { id: 'FRA1', ordem: 1 },
  'Division 2 / Ligue 2': { id: 'FRA2', principal: true },
  'National 1 / National': { id: 'FRA3', principal: true },
  'Division 3': { id: 'FRA3', ordem: 1 },
  'Campeonato de França Amador (CFA)': { id: 'FRA3', ordem: 1 },
  'National 2 / CFA': { id: 'FRA4' },
  'Coupe de France': { id: 'FRA-CDF', principal: true },
  'Coupe de la Ligue': { id: 'FRA-CDL' },
  'Campeonato Neerlandês / Eredivisie': { id: 'NED1', principal: true },
  'Eerste Divisie': { id: 'NED2', principal: true },
  'Tweede Divisie': { id: 'NED3' },
  'Tweede Divisie (1956-71)': { id: 'NED3', ordem: 1 },
  'Taça dos Países Baixos (KNVB Beker)': { id: 'NED-KNV', principal: true },
  'Primeira Liga': { id: 'POR1', principal: true },
  'Liga Portugal 2': { id: 'POR2', principal: true },
  'Segunda Divisão (2.º nível)': { id: 'POR2', ordem: 1 },
  'Segunda Divisão B / Campeonato de Portugal / Liga 3': { id: 'POR3' },
  'Terceira Divisão (3.º nível)': { id: 'POR3', ordem: 1 },
  'Campeonato de Portugal (4.º nível)': { id: 'POR4' },
  'Taça de Portugal': { id: 'POR-TDP', principal: true },
  'Taça da Liga': { id: 'POR-TDL', principal: true },
  'Campeonato de Portugal (1922-38)': { id: 'POR-CDP' },
  'Taça dos Campeões / Liga dos Campeões': { id: 'UCL', principal: true, ordem: 0 },
  'Taça UEFA / Liga Europa': { id: 'UEL', principal: true, ordem: 1 },
  'Liga Conferência': { id: 'UECL', principal: true, ordem: 3 },
  'Taça das Taças': { id: 'UEFA-TDT', ordem: 2 },
  'Supertaça Europeia': { id: 'UESC', principal: true, ordem: 4 },
  'Mundial de Clubes FIFA': { id: 'FIFA-MDC', ordem: 0 },
  'Taça Intercontinental': { id: 'FIFA-INT', ordem: 1 },
  'Taça Intercontinental FIFA': { id: 'FIFA-TIF', ordem: 2 },
};

/** Taças do jogo que são taças da liga (não contam nas "taças nacionais"). */
export const TACAS_DA_LIGA = ['ENG-EFL', 'POR-TDL', 'SCO-SLC', 'JPN-JLC'];

export const PALMARES = {
  /** Pacotes (países) com títulos no ficheiro: um clube sem linhas tem 0; os dos outros países mostram "—". */
  paises: ['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'ned'],
  /** Contador "Liga dos Campeões". */
  liga_dos_campeoes: 'UCL',
  /** Ordem dos grupos no palmarés: mundiais, europeias, liga principal, taças e divisões inferiores. */
  ordem: { mundial: 0, europeia: 1, supertaca_europeia: 2, liga: 3, taca: 4, taca_liga: 5, taca_historica: 6, supertaca: 7, inferior: 8 },
  nomes: { mundial: 'Mundiais', europeia: 'Competições europeias', supertaca_europeia: 'Competições europeias', liga: 'Liga principal', taca: 'Taças', taca_liga: 'Taças', taca_historica: 'Taças', supertaca: 'Taças', inferior: 'Divisões inferiores' },
  /** Ganhos no próprio ano do início da carreira só contam os que se decidem até Junho (ligas, taças e finais europeias). */
  tipos_depois_do_inicio: ['supertaca_europeia', 'mundial'] as string[],
};

/** Notícias de marcos do palmarés (imprensa): só os títulos com relevo para o utilizador e poucos por semana. */
export const MARCOS_PALMARES = {
  por_semana: 3,
  /** Jejum (anos sem ganhar a competição) a partir do qual é notícia. */
  jejum_minimo: 10,
  /** Recorde: só com este número de títulos ou mais. */
  recorde_minimo: 3,
};

/** Ecrã "Escolhe o teu clube". */
export const ESCOLHA_CLUBE = {
  /** Estrelas pela reputação mundial: a partir de x, y estrelas. */
  estrelas: [[90, 5], [85, 4.5], [79, 4], [72, 3.5], [64, 3], [55, 2.5], [46, 2], [37, 1.5], [28, 1], [0, 0.5]] as [number, number][],
  /** Indicadores: percentis no mundo onde começa cada grau da escala. */
  percentis: [0, 10, 35, 65, 90],
  graus: ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'],
  /** Estabilidade financeira: a caixa e a dívida (sem a do dono) em anos de receita, e a saúde do clube (0 saudável, 1 apertada, 2 crise). */
  estabilidade: { caixa: 1, divida: 0.6, saude: 0.75 },
  /** Filtros: reputação mínima e finanças (graus da estabilidade). */
  reputacoes: [0, 40, 55, 70, 80],
  pesquisa_max: 30,
  /** Expectativa da direcção (o objectivo que o dono fixa), numa frase. */
  expectativa: {
    tudo_reputacao: 90,
    tudo: 'Vencer tudo, em casa e na Europa',
    'título': 'Ser campeão nacional',
    'título_inferior': 'Ser campeão e subir de divisão',
    'competições europeias': 'Chegar às competições europeias',
    continentais: 'Chegar às competições continentais',
    'metade de cima': 'Acabar na metade de cima da tabela',
    'manutenção': 'Garantir a permanência',
    subida: 'Lutar pela subida de divisão',
  } as Record<string, string | number>,
  /** Transição ao mudar de clube (ms) e distância mínima do gesto (px). */
  transicao_ms: 160, gesto_px: 45,
};
