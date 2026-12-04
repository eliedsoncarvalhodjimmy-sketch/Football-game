// Dados do FM27 (Prompt 13). Uso pessoal: os ficheiros ficam em data/fm27/ (fora do repositório).
// Aqui só ficam as regras de leitura: origem dos dados, correspondência de atributos e posições,
// potencial a partir do PA e os ocultos que o CSV não traz.
import type { IdAtributo, IdOculto } from './atributos.ts';
import type { Posicao } from './papeis.ts';

export type FonteDados = 'fm27' | 'gerado';

/**
 * Origem dos jogadores e dos clubes. Com `gerado` o jogo corre sem nenhum dado do FM e sem mudar código.
 * Pode trocar-se sem editar este ficheiro com a variável de ambiente FUTCEO_FONTE (fm27 | gerado).
 * No modo `fm27` o OVR usa a fórmula calibrada contra o CA (config/ovr.ts) e os jogadores gerados desse modo
 * (academias, clubes sem dados) seguem o perfil do FM27; no modo `gerado` fica a fórmula aprovada antes
 * (adequação aos papéis) e nenhum número derivado do FM entra no jogo.
 * Por omissão `gerado` até o importador do Bloco 2 existir; passa então a `fm27`.
 */
const doAmbiente = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.FUTCEO_FONTE;
export const DATA_SOURCE: FonteDados = doAmbiente === 'gerado' || doAmbiente === 'fm27' ? doAmbiente : 'gerado';
/** OVR calibrado contra o CA (só no modo fm27). */
export const OVR_FM = DATA_SOURCE === 'fm27';

export const FICHEIROS_FM27 = {
  pasta: 'data/fm27',
  jogadores: 'futceo_jogadores_fm27.csv',
  mapa_clubes: 'fm27_mapa_clubes.csv',
  clubes_reais: 'clubes_reais_folhas.csv',
};

/** Coluna do CSV → atributo visível do jogo (escala 1–20 sem conversão). */
export const MAPA_ATRIBUTOS: Record<string, IdAtributo> = {
  crossing: 'cru', dribbling: 'dri', finishing: 'fin', heading: 'cab', long_shots: 'rld', marking: 'mar',
  off_the_ball: 'msb', passing: 'pas', penalty_taking: 'pen', tackling: 'des', vision: 'vis',
  handling: 'peg', aerial_reach: 'jae', command_of_area: 'cma', communication: 'com', kicking: 'pon',
  throwing: 'lmo', anticipation: 'ant', decisions: 'dec', one_on_ones: 'uco', positioning: 'pos',
  reflexes: 'ref', first_touch: 'ptq', technique: 'tec', flair: 'cri', corners: 'can', teamwork: 'teq',
  work_rate: 'ctr', long_throws: 'llo', eccentricity: 'exc', rushing_out: 'sai', punching: 'soc',
  acceleration: 'ace', free_kick_taking: 'liv', strength: 'for', stamina: 'res', pace: 'vel',
  jumping_reach: 'imp', leadership: 'lid', balance: 'equ', bravery: 'cor', aggression: 'agr',
  agility: 'agi', natural_fitness: 'ffn', determination: 'det', composure: 'cmp', concentration: 'con',
};

/** Coluna do CSV → atributo oculto. */
export const MAPA_OCULTOS: Record<string, IdOculto> = {
  consistency: 'cst', dirtiness: 'jsu', important_matches: 'jim', injury_proneness: 'les', versatility: 'ver',
};

/**
 * Ocultos que o CSV não traz: gerados com semente = fm_uid (o mesmo jogador tem sempre os mesmos).
 * valor = média + correlação × (base − média_base) + ruído normal (desvio), arredondado a 1–20.
 */
export const OCULTOS_GERADOS: Record<'prof' | 'amb' | 'adp' | 'pre', { media: number; desvio: number; base?: IdAtributo | IdOculto; correlacao?: number; media_base?: number }> = {
  prof: { media: 11, desvio: 3.2, base: 'det', correlacao: 0.35, media_base: 12.3 },
  amb: { media: 11, desvio: 3.2, base: 'det', correlacao: 0.25, media_base: 12.3 },
  adp: { media: 11, desvio: 3.5 },
  pre: { media: 11, desvio: 3.0, base: 'jim', correlacao: 0.4, media_base: 10.6 },
};

/** Posições do FM → posições do jogo. WBR/WBL são alas (ALD/ALE), como principal e como secundária. */
export const MAPA_POSICOES: Record<string, Posicao> = {
  GK: 'GR', DC: 'DC', DR: 'DD', DL: 'DE', WBR: 'ALD', WBL: 'ALE', DM: 'MDC', MC: 'MC', AMC: 'MO',
  AMR: 'ED', MR: 'ED', AML: 'EE', ML: 'EE', STC: 'PL',
};

/** Potencial = função monótona do PA na mesma escala do OVR, nunca abaixo do OVR, máximo 95. */
export const POTENCIAL_FM = { maximo: 95 };

/** Pé preferido a partir dos dois pés (1–20): ambos quando o mais fraco chega a este valor. */
export const PE_AMBOS_MIN = 15;
