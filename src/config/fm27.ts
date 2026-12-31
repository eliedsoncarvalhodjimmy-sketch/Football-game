// Dados do FM27 (Prompt 13). Uso pessoal: os ficheiros ficam em data/fm27/ (fora do repositório).
// Aqui só ficam as regras de leitura: origem dos dados, correspondência de atributos e posições,
// potencial a partir do PA e os ocultos que o CSV não traz.
import type { IdAtributo, IdOculto } from './atributos.ts';
import type { Posicao } from './papeis.ts';
import { dadosReaisActivos } from '../dadosReais/runtime.ts';

export type FonteDados = 'fm27' | 'gerado';

/**
 * Origem dos jogadores e dos clubes. Com `gerado` o jogo corre sem nenhum dado do FM e sem mudar código.
 * Pode trocar-se sem editar este ficheiro com a variável de ambiente FUTCEO_FONTE (fm27 | gerado).
 * No modo `fm27` o OVR usa a fórmula calibrada contra o CA (config/ovr.ts) e os jogadores gerados desse modo
 * (academias, clubes sem dados) seguem o perfil do FM27; no modo `gerado` fica a fórmula aprovada antes
 * (adequação aos papéis) e nenhum número derivado do FM entra no jogo.
 * Por omissão `fm27` (Bloco 2). Sem a importação feita (`npm run fm27:importar`, pasta packs-fm27/) o modo fm27 corre
 * exactamente como o `gerado` (Bloco 4), com um aviso; o modo publicável é sempre `gerado`.
 */
type ProcessoNode = { env?: Record<string, string | undefined>; getBuiltinModule?: (m: string) => { existsSync?: (p: URL) => boolean } | undefined };
const processo = (globalThis as { process?: ProcessoNode }).process;
const doAmbiente = processo?.env?.FUTCEO_FONTE;
/** Fonte pedida (FUTCEO_FONTE; por omissão fm27). */
export const FONTE_PEDIDA: FonteDados = doAmbiente === 'gerado' || doAmbiente === 'fm27' ? doAmbiente : 'fm27';
declare const __FUTCEO_FM27_IMPORTADO__: boolean | undefined;
/**
 * Há importação do FM27 (packs-fm27/_fm27/assinatura.json)? No browser e nos testes vem do Vite (vite.config.ts, no arranque);
 * em Node sem Vite (CLI) lê o disco. Sem forma de saber, assume que sim.
 */
function haImportacaoFm27(): boolean {
  // Importação feita no próprio aparelho (botão "Importar dados reais", DECISIONS 290): vale também no pacote publicado.
  if (dadosReaisActivos()) return true;
  if (typeof __FUTCEO_FM27_IMPORTADO__ === 'boolean') return __FUTCEO_FM27_IMPORTADO__;
  const fs = processo?.getBuiltinModule?.('node:fs');
  if (fs?.existsSync) return fs.existsSync(new URL('../../packs-fm27/_fm27/assinatura.json', import.meta.url));
  return true;
}
/**
 * Fonte efectiva. Prompt 13, Bloco 4 (decisão do utilizador): sem a importação, o modo fm27 é o gerado — fórmula do OVR,
 * perfil dos gerados e tudo o resto como no jogo publicável (com o aviso de que falta a importação).
 */
export const DATA_SOURCE: FonteDados = FONTE_PEDIDA === 'fm27' && haImportacaoFm27() ? 'fm27' : 'gerado';
/** OVR calibrado contra o CA (só no modo fm27). */
export const OVR_FM = DATA_SOURCE === 'fm27';

export const FICHEIROS_FM27 = {
  pasta: 'data/fm27',
  jogadores: 'futceo_jogadores_fm27.csv',
  mapa_clubes: 'fm27_mapa_clubes.csv',
  clubes_reais: 'clubes_reais_folhas.csv',
  /** Staff do save, já ligado aos clubes das folhas (id_clube); privado, opcional (DECISIONS 263). */
  staff: 'futceo_staff_import.csv',
  /** Correspondências por confirmar (liga,nome_no_jogo); privado, opcional. */
  por_confirmar: 'por_confirmar.csv',
  /** Livres do save (sem contrato com clube ou selecção): lista própria, privada, opcional. Não entram na camada de jogo. */
  livres: 'livres_fm27.json',
  /** Seleccionadores das selecções nacionais (lista do utilizador ligada ao save); privado, opcional (DECISIONS 282). */
  selecoes: 'selecoes_fm27.json',
  /** Arranque realista da 1.ª época (relatório do utilizador com tabelas, esquemas e goleadores); privado, opcional. */
  arranque: 'arranque_real.json',
  /** Carreira real dos treinadores e seleccionadores mais conhecidos (31/12/2026); privado, opcional. Vai junto com o arranque. */
  carreiras: 'carreiras_treinadores.json',
  /** Títulos reais dos clubes (Prompt 29) e a lista de clubes do save, que liga o fm_uid ao clube; privados, opcionais. */
  titulos: 'titulos_clubes.csv',
  /** Palmarés de 2026/27 (Prompt 33): o texto com as listas e o ficheiro de dados que sai dele; privados, opcionais. */
  palmares_fonte: 'palmares_2026_27.md',
  palmares: 'palmares_2026_27.json',
  clubes_fm27: 'futceo_clubes_fm27.csv',
  /** Bilhetes de época reais por fm_uid (Prompt 35): lugares, tecto e preço; editável, privado, opcional. */
  bilhetes: 'bilhetes_epoca_reais.csv',
  /** OVR e POT dos treinadores de topo (Prompt 30): fm_uid,nome,ovr,pot; editável, privado, opcional. */
  staff_topo: 'staff_topo.csv',
  /** Pacotes gerados pelo importador (sobrepõem-se a packs/ no modo fm27). Fora do repositório. */
  overlay: 'packs-fm27',
  /** Pasta (dentro do overlay) com a assinatura dos ficheiros e os donos externos. */
  meta: '_fm27',
};

/** Números do ficheiro verificados no Prompt 13 (o importador avisa se a leitura der outra coisa). */
export const ESPERADO_FM27 = { jogadores: 46297, ligas: 46, clubes: 818, colunas: 76, principal: 21425, secundarios: 24872, emprestimos: 2614 };

/** Salário do CSV: semanal, em euros → anual. */
export const SEMANAS_ANO = 52;

/** Estatuto do FM → estatuto do contrato no jogo (titular, rotação, promessa, suplente). Os "surplus" ficam listados. */
export const ESTATUTO_FM: Record<string, 'titular' | 'rotacao' | 'promessa' | 'suplente'> = {
  star_player: 'titular', important_player: 'titular', regular_starter: 'titular', first_choice_goalkeeper: 'titular',
  squad_player: 'rotacao', cup_goalkeeper: 'rotacao', domestic_cup_goalkeeper: 'rotacao',
  youngster: 'promessa', future_prospect: 'promessa', breakthrough_prospect: 'promessa',
  fringe_player: 'suplente', backup: 'suplente', emergency_backup: 'suplente', goalkeeper_emergency_backup: 'suplente',
  surplus_to_requirements: 'suplente',
};
export const ESTATUTO_FM_LISTADO = ['surplus_to_requirements'];

/** Contrato em falta (estimado): anos até ao fim, pela idade (1–3); as promessas ficam com o máximo. */
export const CONTRATO_ESTIMADO = { anos: (idade: number): number => (idade <= 23 ? 3 : idade <= 30 ? 2 : 1), promessa: 3 };

/** Plantel principal a partir do FM27 (2.2). */
export const PLANTEL_FM = {
  /** Abaixo disto completa-se com os melhores secundários desta idade ou mais. */
  minimo: 22, idade_completar: 19,
  /** Acima disto os excedentes de menor pontuação com esta idade ou menos descem ao sub-21; os outros ficam listados. */
  maximo: 35, idade_descer: 21,
};

/** Academia a partir dos secundários do FM27 (2.3). Só no modo fm27 (no gerado ficam os escalões do plano juvenil). */
export const ACADEMIA_FM = {
  minimo: 18,
  pontuacao: { sub18: { ovr: 0.35, pot: 0.65 }, sub21: { ovr: 0.6, pot: 0.4 } },
  /** Garantidos primeiro (se existirem), por grupo de posições; depois por pontuação. */
  quotas: { GR: 3, DEF: 6, MED: 6, AVA: 3 } as Record<string, number>,
};

/** Texto das cores (folhas) → cor. As que faltam ficam cinzentas; a segunda cor em falta é o branco (ou o preto, se a 1.ª for branca). */
/** Cores das folhas → hex: passaram para config/logos.ts (Prompt 15, uma tabela só). */
export { CORES_TEXTO } from './logos.ts';

/** Arquétipo (folhas; "X e Y" fica o primeiro) → arquétipo do jogo. */
export const ARQUETIPO_TEXTO: Record<string, string> = {
  Tradicional: 'tradicional', 'Clube-vendedor': 'vendedor', 'Comprador de estrelas': 'comprador_estrelas', Formador: 'formador',
  'Analítico': 'analitico', 'Magnata impaciente': 'magnata_impaciente',
};

/** Tipo de dono (folhas) → tipo do jogo. */
export const TIPO_DONO_TEXTO: Record<string, string> = {
  'Família local': 'familia', 'Adeptos (50+1)': 'adeptos', 'Grupo de Investimentos': 'investimento', 'Fundo estatal': 'estado',
  'Bilionário': 'bilionario', 'Grupo multi-clube': 'multiclube',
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

/**
 * Staff real do FM27 (DECISIONS 263): funções do FM → cargos do jogo e atributos do FM (1–20) → atributos do jogo.
 * Cada cargo do jogo fica com o melhor do clube nessas funções (por CA), na equipa indicada; os olheiros, até ao número de
 * olheiros que o jogo gera para o clube. Funções sem cargo no jogo (analistas, directores desportivos, presidentes) e cargos
 * sem função no FM (director financeiro, director comercial, olheiros de jovens) ficam como estão (o jogo gera-os).
 * O treinador principal da equipa principal substitui o treinador gerado (nome, país, idade, atributos, salário, contrato);
 * o perfil táctico (estilo, formações) continua o gerado.
 */
export const STAFF_FM = {
  /** cargo do jogo → funções do FM (por ordem de preferência) e equipa ('principal', 'secundaria' ou qualquer). */
  cargos: {
    treinador_assistente: { funcoes: ['treinador adjunto'], equipa: 'principal' },
    coach: { funcoes: ['treinador'], equipa: 'principal' },
    treinador_gr: { funcoes: ['treinador de guarda-redes'], equipa: 'principal' },
    preparador_fisico: { funcoes: ['preparador físico'], equipa: 'principal' },
    fisioterapeuta: { funcoes: ['fisioterapeuta-chefe', 'fisioterapeuta'], equipa: 'principal' },
    // Prompt 30: funções com cargo próprio.
    analista: { funcoes: ['analista de desempenho-chefe', 'analista de desempenho', 'analista de recrutamento'], equipa: 'principal' },
    medico: { funcoes: ['médico-chefe', 'médico'], equipa: 'principal' },
    cientista: { funcoes: ['director de ciência do desporto', 'cientista do desporto'], equipa: 'principal' },
    treinador_bolas_paradas: { funcoes: ['treinador de bolas paradas'], equipa: 'principal' },
    chefe_juvenil: { funcoes: ['director da formação'], equipa: 'qualquer' },
    chefe_recrutamento: { funcoes: ['olheiro-chefe'], equipa: 'qualquer' },
    olheiro: { funcoes: ['olheiro', 'olheiro-chefe'], equipa: 'qualquer' },
    /** Os dois melhores treinadores principais das equipas secundárias: o 1.º é o Sub-21, o 2.º o Sub-18. */
    treinador_sub21: { funcoes: ['treinador principal'], equipa: 'secundaria' },
    treinador_sub18: { funcoes: ['treinador principal'], equipa: 'secundaria' },
  } as Record<string, { funcoes: string[]; equipa: 'principal' | 'secundaria' | 'qualquer' }>,
  /** Atributo do jogo → média destas colunas do FM (já na escala 1–20). */
  atributos: {
    conhecimento_tactico: ['conhecimento_tatico'],
    trabalho_jovens: ['trabalho_jovens'],
    gestao_pessoas: ['gestao_pessoas'],
    motivacao: ['motivacao'],
    flexibilidade: ['adaptabilidade'],
    treino: ['ataque', 'defesa', 'fisico', 'posse', 'tecnico', 'tatico'],
    treino_area: ['ataque', 'defesa', 'posse', 'tatico'],
    bolas_paradas: ['bolas_paradas'],
    treino_gr: ['guarda_redes'],
    condicao_fisica: ['fisico'],
    prevencao_lesoes: ['ciencia_desporto', 'fisioterapia'],
    fisioterapia: ['fisioterapia'],
    recuperacao_lesoes: ['fisioterapia', 'ciencia_desporto'],
    avaliacao_potencial: ['avaliar_potencial'],
    avaliacao_habilidade: ['avaliar_capacidade'],
    avaliacao: ['avaliar_capacidade', 'avaliar_potencial'],
    adaptabilidade: ['adaptabilidade'],
    determinacao: ['determinacao'],
    /** O fmsave não lê a disciplina do FM: usa-se a autoridade. */
    disciplina: ['autoridade', 'determinacao'],
    negociacao: ['negociacao'],
    analise_dados: ['analysing_data'],
  } as Record<string, string[]>,
  /** Treinador principal: atributo do jogo → colunas do FM. */
  treinador: {
    tactica: ['conhecimento_tatico'],
    motivacao: ['motivacao'],
    desenvolvimento: ['ataque', 'defesa', 'fisico', 'posse', 'tecnico', 'tatico'],
    disciplina: ['autoridade'],
    adaptabilidade: ['adaptabilidade'],
    gestao: ['gestao_pessoas'],
    jovens: ['trabalho_jovens'],
  } as Record<string, string[]>,
  /** Área do coach: a maior destas colunas. */
  areas: { ataque: 'ataque', defesa: 'defesa', posse: 'posse', tactica: 'tatico' } as Record<string, string>,
  /** Staff tal como sai do fmsave (`futceo_staff_fm27.csv`): colunas em inglês → os nomes acima (DECISIONS 290). */
  colunasSave: {
    tactical_knowledge: 'conhecimento_tatico', working_with_youngsters: 'trabalho_jovens', people_management: 'gestao_pessoas',
    motivating: 'motivacao', adaptability: 'adaptabilidade', attacking: 'ataque', defending: 'defesa', fitness: 'fisico',
    possession: 'posse', technical: 'tecnico', tactical: 'tatico', set_pieces: 'bolas_paradas', goalkeeping: 'guarda_redes',
    sports_science: 'ciencia_desporto', physiotherapy: 'fisioterapia', judging_player_potential: 'avaliar_potencial',
    judging_player_ability: 'avaliar_capacidade', determination: 'determinacao', authority: 'autoridade', negotiating: 'negociacao',
  } as Record<string, string>,
};
