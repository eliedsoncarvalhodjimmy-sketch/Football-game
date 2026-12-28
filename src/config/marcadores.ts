// Marcador do centro de jogo por competição (28/12/2026, pedido do utilizador com imagens de referência): o desenho e as cores
// das transmissões. Os logos são os da pasta privada logos/ (só no modo fm27); sem logo, ficam as iniciais da prova.

export type DesenhoTv = 'laliga' | 'seriea' | 'bundesliga' | 'ligue1' | 'premier' | 'copa' | 'uefa' | 'padrao';

export interface TemaTv {
  desenho: DesenhoTv;
  /** Bloco do logo, painel das siglas, painel dos golos, relógio e etiqueta extra: [fundo, letra]. */
  marca: [string, string]; painel: [string, string]; golos: [string, string]; relogio: [string, string]; extra: [string, string];
  /** Id do logo (por omissão, o da prova) e tratamento: `branco` pinta-o de branco sobre o bloco da marca; `simbolo` mostra
   *  só esta fracção de cima da imagem (sem o nome escrito por baixo). */
  logo?: string; branco?: boolean; simbolo?: number;
}

const BRANCO = '#ffffff', PRETO = '#101014';
const tema = (desenho: DesenhoTv, marca: TemaTv['marca'], painel: TemaTv['painel'], golos: TemaTv['golos'], relogio: TemaTv['relogio'], extra: TemaTv['extra'], x: Pick<TemaTv, 'logo' | 'branco' | 'simbolo'> = {}): TemaTv => ({ desenho, marca, painel, golos, relogio, extra, ...x });
/** Provas sem imagem de referência: uma barra com a cor da prova. */
const barra = (cor: string, x: Pick<TemaTv, 'logo' | 'branco' | 'simbolo'> = {}, letra = BRANCO) => tema('padrao', [cor, letra], ['#15161d', BRANCO], [BRANCO, PRETO], [cor, letra], [BRANCO, PRETO], x);
const copa = (centro: string, painel = '#1b1a30') => tema('copa', [centro, BRANCO], [painel, BRANCO], [centro, BRANCO], [BRANCO, PRETO], [centro, BRANCO]);
const uefa = (cor: string, barraC: string, extra: string, x: Pick<TemaTv, 'branco'> = {}, marcaC = cor) => tema('uefa', [marcaC, BRANCO], [barraC, BRANCO], [barraC, BRANCO], [BRANCO, PRETO], [extra, BRANCO], x);

export const MARCADORES: Record<string, TemaTv> = {
  ESP1: tema('laliga', ['#ff4b44', BRANCO], ['#000000', BRANCO], [BRANCO, PRETO], [BRANCO, PRETO], ['#ff4b44', BRANCO], { branco: true, simbolo: 0.74 }),
  ESP2: tema('laliga', ['#000000', BRANCO], ['#12cfd3', '#04282a'], [BRANCO, PRETO], [BRANCO, PRETO], ['#12cfd3', '#04282a'], { branco: true, simbolo: 0.74 }),
  ITA1: tema('seriea', [BRANCO, '#18135e'], ['#18135e', BRANCO], [BRANCO, '#18135e'], [BRANCO, '#18135e'], ['#0a8cff', BRANCO], { simbolo: 0.76 }),
  ITA2: tema('seriea', [BRANCO, '#0a5c37'], ['#0a5c37', BRANCO], [BRANCO, '#0a5c37'], [BRANCO, '#0a5c37'], ['#8cc63f', '#0b2a18']),
  GER1: tema('bundesliga', ['#e2e2e4', '#28272b'], ['#28272b', BRANCO], [BRANCO, PRETO], ['#b5b5b7', PRETO], ['#d20515', BRANCO], { simbolo: 0.8 }),
  GER2: tema('bundesliga', ['#e2e2e4', '#28272b'], ['#28272b', BRANCO], [BRANCO, PRETO], ['#b5b5b7', PRETO], ['#d20515', BRANCO], { simbolo: 0.8 }),
  GER3: tema('bundesliga', ['#f1f1f1', '#0b1f33'], ['#0b1f33', BRANCO], [BRANCO, '#0b1f33'], ['#c9ced4', PRETO], ['#f0c300', PRETO], { simbolo: 0.82 }),
  FRA1: tema('ligue1', ['#085fff', BRANCO], ['#28272b', BRANCO], ['#28272b', BRANCO], [BRANCO, PRETO], ['#085fff', BRANCO], { branco: true, simbolo: 0.68 }),
  FRA2: tema('ligue1', ['#00b26f', BRANCO], ['#28272b', BRANCO], ['#28272b', BRANCO], [BRANCO, PRETO], ['#00b26f', BRANCO], { branco: true, simbolo: 0.68 }),
  FRA3: tema('ligue1', ['#7a3cff', BRANCO], ['#28272b', BRANCO], ['#28272b', BRANCO], [BRANCO, PRETO], ['#7a3cff', BRANCO]),
  ENG1: tema('premier', ['#38003d', BRANCO], ['#f0f0f0', '#38003d'], ['#f0f0f0', '#38003d'], ['#38003d', BRANCO], ['#00ff85', '#38003d']),
  ENG2: tema('premier', ['#1d2c66', BRANCO], ['#f0f0f0', '#1d2c66'], ['#f0f0f0', '#1d2c66'], ['#1d2c66', BRANCO], ['#c9a227', PRETO]),
  ENG3: tema('premier', ['#0b4d3a', BRANCO], ['#f0f0f0', '#0b4d3a'], ['#f0f0f0', '#0b4d3a'], ['#0b4d3a', BRANCO], ['#f2c230', PRETO]),
  ENG4: tema('premier', ['#7a1f1f', BRANCO], ['#f0f0f0', '#7a1f1f'], ['#f0f0f0', '#7a1f1f'], ['#7a1f1f', BRANCO], ['#f2c230', PRETO]),
  'ESP-CDR': copa('#e4123f'), 'ESP-SUP': copa('#f0380f'),
  UCL: uefa('#0a2be0', '#0f12a8', '#1c4dff', { branco: true }), UESC: { ...uefa('#0a2be0', '#0f12a8', '#1c4dff', { branco: true }), logo: 'UCL' },
  UEL: uefa('#ff6a00', '#16110d', '#ff6a00', {}, BRANCO), UECL: uefa('#00a651', '#0c1510', '#00a651', {}, BRANCO),
  POR1: barra('#002a5c', { branco: true }), POR2: barra('#0a7d5f', { branco: true }),
  CLI: barra('#0f0f12', {}), BRA1: barra('#0a6b2f'), ARG1: barra('#1c5fa8'), NED1: barra('#0b2a6f'), BEL1: barra('#1a1a2e'), TUR1: barra('#c8102e'), SCO1: barra('#3b1d78'),
  AUT1: barra('#b5121b'), SUI1: barra('#b5121b'), GRE1: barra('#0f4fa8'), KSA1: barra('#0f7a4f'), USA1: barra('#0b1f3f'), MEX1: barra('#0f5c3f'),
  'ENG-FAC': copa('#c8102e', '#14213d'), 'ENG-EFL': copa('#00954c', '#0f1f17'), 'ENG-SUP': copa('#1f3fbf', '#14213d'),
  'POR-TDP': copa('#0a7d3c', '#6b0f1a'), 'POR-TDL': copa('#1a56c4', '#101a33'), 'POR-SUP': copa('#c99a2e', '#14233f'),
  'ITA-COI': copa('#0a8f4c', '#13264d'), 'ITA-SUP': copa('#c99a2e', '#13264d'), 'GER-DFB': copa('#0f8a4a', '#1d1d20'), 'GER-SUP': copa('#d20515', '#1d1d20'),
  'FRA-CDF': copa('#d61f2c', '#122a6b'), 'FRA-SUP': copa('#c99a2e', '#122a6b'),
};

/** Taças e supertaças sem tema próprio, e as restantes provas. */
export const MARCADOR_TACA = copa('#a8842c', '#2a1220');
export const MARCADOR_PADRAO = barra('#2b3350');

/** Tema de uma prova: pelo id e, nas fases («UCL_ko», «ENG2_pos», «GER1_bar»), pelo id sem a fase. */
export function temaMarcador(comp: string): TemaTv {
  const base = comp.split('_')[0];
  return MARCADORES[base] ?? (/^[A-Z]{3}-/.test(base) ? MARCADOR_TACA : MARCADOR_PADRAO);
}

/** Siglas das transmissões: nome do clube → [sigla automática do jogo, sigla da televisão]. Só troca a automática: um nome
 *  curto mudado no editor fica sempre. */
export const SIGLAS_TV: Record<string, [string, string]> = {
  'FC Porto': ['POR', 'FCP'], 'Sporting CP': ['SPO', 'SCP'], 'SC Braga': ['BRA', 'SCB'], 'Vitória SC de Guimarães': ['VIT', 'VSC'], 'SL Benfica': ['BEN', 'SLB'],
  'Manchester City': ['MAN', 'MCI'], 'Aston Villa': ['AST', 'AVL'], 'Brighton & Hove Albion': ['BRI', 'BHA'], 'AFC Bournemouth': ['AFC', 'BOU'], 'Nottingham Forest': ['NOT', 'NFO'],
  'Real Madrid': ['REA', 'RMA'], 'Atlético de Madrid': ['ATL', 'ATM'], 'Real Betis': ['RBE', 'BET'], 'RCD Espanyol': ['RCD', 'ESP'], 'Deportivo Alavés': ['DAL', 'ALA'],
  'RCD Mallorca': ['RCD', 'MLL'], 'Bayern de Munique': ['BAY', 'FCB'], 'Borussia Dortmund': ['BOR', 'BVB'], 'Bayer Leverkusen': ['BLE', 'B04'], 'RB Leipzig': ['LEI', 'RBL'],
  'Eintracht Frankfurt': ['EIN', 'SGE'], 'Hamburger SV': ['HAM', 'HSV'], 'Schalke 04': ['SCH', 'S04'], 'Borussia Mönchengladbach': ['BMO', 'BMG'], 'SC Freiburg': ['FRE', 'SCF'],
  'Werder Bremen': ['WER', 'SVW'], 'Union Berlin': ['UNI', 'FCU'], 'FC Augsburg': ['AUG', 'FCA'], 'Mainz 05': ['MAI', 'M05'], 'SC Paderborn 07': ['PAD', 'SCP'],
  'Paris Saint-Germain': ['PAR', 'PSG'], 'Olympique de Marseille': ['OLY', 'OM'], 'Olympique Lyonnais': ['OLM', 'OL'], 'AS Monaco': ['MON', 'ASM'], 'OGC Nice': ['OGC', 'NIC'],
  'Stade Rennais': ['STA', 'REN'], 'Paris FC': ['PAS', 'PFC'], 'Stade Brestois 29': ['SBR', 'BRE'], 'Le Mans FC': ['MAN', 'LEM'],
};
export const siglaTv = (nome: string, curto: string) => { const x = SIGLAS_TV[nome]; return x && x[0] === curto ? x[1] : curto; };
