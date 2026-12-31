// Prompt 29: histórico de títulos dos clubes (palmarés) e cartões do ecrã "Escolhe o teu clube". Só números e textos.

export type TipoTitulo = 'liga' | 'liga_historica' | 'taca' | 'taca_liga' | 'taca_historica' | 'taca_secundaria' | 'europeia' | 'supertaca_europeia' | 'mundial' | 'supertaca';

/**
 * Competição do ficheiro (titulos_clubes.csv) → competição do jogo que a continua. `principal`: é a esta que se somam os
 * títulos ganhos no jogo (as outras são antecessoras: contam no histórico da mesma competição, em grupo próprio no palmarés).
 * As que não existem no jogo ficam com um id próprio, só para o histórico de campeões.
 */
export const COMPETICOES_TITULOS: Record<string, { id: string; principal?: boolean; ordem?: number; parcial?: boolean }> = {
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
  // Prompt 33: provas que só vêm do palmarés de 2026/27. `parcial`: só se conhecem os vencedores que estão nessas divisões.
  'Taça das Cidades com Feiras': { id: 'UEFA-FEI', ordem: 5, parcial: true },
  'EFL Trophy': { id: 'ENG-TRO', parcial: true },
  'Community Shield': { id: 'ENG-SUP', principal: true, parcial: true },
  'Supertaça de Espanha': { id: 'ESP-SUP', principal: true, parcial: true },
  'Taça da Liga espanhola': { id: 'ESP-TDL', parcial: true },
  'Supertaça de Itália': { id: 'ITA-SUP', principal: true, parcial: true },
  'Supertaça da Alemanha': { id: 'GER-SUP', principal: true, parcial: true },
  'Taça da Liga alemã': { id: 'GER-TDL', parcial: true },
  'Campeonato da RDA (DDR-Oberliga)': { id: 'GER-RDA', parcial: true },
  'Taça da RDA (FDGB-Pokal)': { id: 'GER-FDG', parcial: true },
  'Supertaça de França': { id: 'FRA-SUP', principal: true, parcial: true },
  'Supertaça Cândido de Oliveira': { id: 'POR-SUP', principal: true, parcial: true },
  'Supertaça dos Países Baixos (Johan Cruijff Schaal)': { id: 'NED-SUP', principal: true, parcial: true },
  'Campeonato Belga / Pro League': { id: 'BEL1', principal: true, parcial: true },
  'Segunda Divisão Belga / Challenger Pro League': { id: 'BEL2', principal: true, parcial: true },
  'Taça da Bélgica': { id: 'BEL-BEC', principal: true, parcial: true },
  'Supertaça da Bélgica': { id: 'BEL-SUP', principal: true, parcial: true },
  'Campeonato Escocês / Premiership': { id: 'SCO1', principal: true, parcial: true },
  'Segunda Divisão Escocesa / Championship': { id: 'SCO2', principal: true, parcial: true },
  'Taça da Escócia': { id: 'SCO-SFA', principal: true, parcial: true },
  'Taça da Liga escocesa': { id: 'SCO-SLC', principal: true, parcial: true },
  'Campeonato Grego / Super League': { id: 'GRE1', principal: true, parcial: true },
  'Taça da Grécia': { id: 'GRE-GRC', principal: true, parcial: true },
  'Supertaça da Grécia': { id: 'GRE-SUP', principal: true, parcial: true },
};

/**
 * Prompt 33: nome da prova no palmarés de 2026/27 → competição de COMPETICOES_TITULOS e tipo. As ligas vão pelo nível
 * ("2.ª divisão"); as provas internacionais são as mesmas em todos os países. Na junção compara-se o id, não o nome:
 * "DFB-Pokal" e "Tschammerpokal" são a mesma Taça da Alemanha.
 */
export const PROVAS_PALMARES: { ligas: Record<string, string[]>; internacionais: Record<string, [string, TipoTitulo]>; nacionais: Record<string, Record<string, [string, TipoTitulo]>> } = {
  ligas: {
    Inglaterra: ['Primeira Divisão (First Division / Premier League)', 'Segunda Divisão (Second Division / Championship)', 'Terceira Divisão (Third Division / League One)', 'Quarta Divisão (Fourth Division / League Two)'],
    Espanha: ['La Liga', 'Segunda División'],
    Itália: ['Campeonato Italiano / Serie A', 'Serie B'],
    Alemanha: ['Bundesliga', '2. Bundesliga', '3. Liga'],
    França: ['Division 1 / Ligue 1', 'Division 2 / Ligue 2', 'National 1 / National'],
    Portugal: ['Primeira Liga', 'Liga Portugal 2'],
    'Países Baixos': ['Campeonato Neerlandês / Eredivisie', 'Eerste Divisie'],
    Bélgica: ['Campeonato Belga / Pro League', 'Segunda Divisão Belga / Challenger Pro League'],
    Escócia: ['Campeonato Escocês / Premiership', 'Segunda Divisão Escocesa / Championship'],
    Grécia: ['Campeonato Grego / Super League'],
  },
  internacionais: {
    'Mundial de Clubes FIFA': ['Mundial de Clubes FIFA', 'mundial'],
    'Taça Intercontinental (1960-2004)': ['Taça Intercontinental', 'mundial'],
    'Taça Intercontinental FIFA (desde 2024)': ['Taça Intercontinental FIFA', 'mundial'],
    'Taça/Liga dos Campeões': ['Taça dos Campeões / Liga dos Campeões', 'europeia'],
    'Taça UEFA/Liga Europa': ['Taça UEFA / Liga Europa', 'europeia'],
    'Taça das Taças': ['Taça das Taças', 'europeia'],
    'Taça das Cidades com Feiras': ['Taça das Cidades com Feiras', 'europeia'],
    'Liga Conferência': ['Liga Conferência', 'europeia'],
    'Supertaça Europeia': ['Supertaça Europeia', 'supertaca_europeia'],
  },
  nacionais: {
    Inglaterra: { 'FA Cup': ['Taça de Inglaterra (FA Cup)', 'taca'], 'Taça da Liga (EFL Cup)': ['Taça da Liga Inglesa (EFL Cup)', 'taca_liga'], 'Community Shield': ['Community Shield', 'supertaca'], 'EFL Trophy': ['EFL Trophy', 'taca_secundaria'] },
    Espanha: { 'Taça do Rei': ['Copa del Rey', 'taca'], 'Taça da Liga espanhola': ['Taça da Liga espanhola', 'taca_liga'], 'Supertaça de Espanha': ['Supertaça de Espanha', 'supertaca'] },
    Itália: { 'Taça de Itália': ['Coppa Italia', 'taca'], 'Supertaça de Itália (ano da edição)': ['Supertaça de Itália', 'supertaca'] },
    Alemanha: { 'Taça da Alemanha': ['DFB-Pokal', 'taca'], 'Taça da Liga alemã': ['Taça da Liga alemã', 'taca_liga'], 'Supertaça da Alemanha': ['Supertaça da Alemanha', 'supertaca'], 'Campeonato da RDA (DDR-Oberliga)': ['Campeonato da RDA (DDR-Oberliga)', 'liga_historica'], 'Taça da RDA (FDGB-Pokal)': ['Taça da RDA (FDGB-Pokal)', 'taca_historica'] },
    França: { 'Taça de França': ['Coupe de France', 'taca'], 'Taça da Liga francesa': ['Coupe de la Ligue', 'taca_liga'], 'Supertaça de França': ['Supertaça de França', 'supertaca'] },
    Portugal: { 'Taça de Portugal': ['Taça de Portugal', 'taca'], 'Taça da Liga': ['Taça da Liga', 'taca_liga'], 'Campeonato de Portugal': ['Campeonato de Portugal (1922-38)', 'taca_historica'], 'Supertaça Cândido de Oliveira': ['Supertaça Cândido de Oliveira', 'supertaca'] },
    'Países Baixos': { 'Taça dos Países Baixos': ['Taça dos Países Baixos (KNVB Beker)', 'taca'], 'Supertaça (Johan Cruijff Schaal)': ['Supertaça dos Países Baixos (Johan Cruijff Schaal)', 'supertaca'] },
    Bélgica: { 'Taça da Bélgica': ['Taça da Bélgica', 'taca'], 'Supertaça da Bélgica': ['Supertaça da Bélgica', 'supertaca'] },
    Escócia: { 'Taça da Escócia': ['Taça da Escócia', 'taca'], 'Taça da Liga escocesa': ['Taça da Liga escocesa', 'taca_liga'] },
    Grécia: { 'Taça da Grécia': ['Taça da Grécia', 'taca'], 'Supertaça da Grécia': ['Supertaça da Grécia', 'supertaca'] },
  },
};
/** País do palmarés → prefixo das ligas do jogo e países do FM27 onde se procura o clube. */
export const PAISES_PALMARES: Record<string, { liga: string; fm: string[] }> = {
  Inglaterra: { liga: 'ENG', fm: ['England', 'Wales'] }, Espanha: { liga: 'ESP', fm: ['Spain', 'Andorra'] }, Itália: { liga: 'ITA', fm: ['Italy'] }, Alemanha: { liga: 'GER', fm: ['Germany'] },
  França: { liga: 'FRA', fm: ['France', 'Monaco'] }, Portugal: { liga: 'POR', fm: ['Portugal'] }, 'Países Baixos': { liga: 'NED', fm: ['Netherlands'] }, Bélgica: { liga: 'BEL', fm: ['Belgium'] },
  Escócia: { liga: 'SCO', fm: ['Scotland'] }, Grécia: { liga: 'GRE', fm: ['Greece'] },
};
/** Supertaças em que conta o ano em que se jogaram; nas outras conta o da edição (o do início da época). */
export const SUPERTACAS_ANO_JOGADO = ['ESP-SUP'];

/** Altura do ano (mês, dia) em que cada tipo de prova se decide: serve para saber se um treinador que chegou nesse ano já lá estava. */
export const DECIDE = { inicio_do_ano: [1, 15], taca_liga: [2, 25], primavera: [5, 10], verao: [8, 5], fim_do_ano: [12, 1] } as const;

/** Taças do jogo que são taças da liga (não contam nas "taças nacionais"). */
export const TACAS_DA_LIGA = ['ENG-EFL', 'POR-TDL', 'SCO-SLC', 'JPN-JLC'];

export const PALMARES = {
  /** Pacotes (países) cobertos por inteiro pelo ficheiro do Prompt 29: um clube sem linhas tem 0. Os outros só têm 0 se o
   *  palmarés de 2026/27 (Prompt 33) os listar; senão mostram "—". */
  paises: ['eng', 'esp', 'ita', 'ger', 'fra', 'por', 'ned'],
  /** Contador "Liga dos Campeões". */
  liga_dos_campeoes: 'UCL',
  /** Ordem dos grupos no palmarés (Prompt 33): mundiais, europeias, liga principal, taças, taça da liga, supertaças e
   *  divisões inferiores; os títulos de clubes antecessores ficam no fim, fora dos totais. */
  ordem: { mundial: 0, europeia: 1, supertaca_europeia: 2, liga: 3, liga_historica: 4, taca: 5, taca_historica: 6, taca_secundaria: 7, taca_liga: 8, supertaca: 9, inferior: 10 },
  nomes: { mundial: 'Mundiais', europeia: 'Competições europeias', supertaca_europeia: 'Competições europeias', liga: 'Liga principal', liga_historica: 'Liga principal', taca: 'Taças', taca_historica: 'Taças', taca_secundaria: 'Taças', taca_liga: 'Taça da liga', supertaca: 'Supertaças', inferior: 'Divisões inferiores' },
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
