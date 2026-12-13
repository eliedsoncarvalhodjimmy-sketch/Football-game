// Acções do jogo (Prompt 13, Bloco 3). Valor da acção = soma ponderada dos atributos (escala 1–20).
// Duelo: P(ganha quem executa) = 0,5 + K × (ataque − defesa), diferença limitada a ±10
// (K e o limite são os já aprovados: DETALHADO.K e DETALHADO.diferenca_max em config/motor.ts).
//
// Os três motores (rápido, detalhado, 2D) lêem estes pesos: o detalhado e o 2D resolvem as acções;
// o rápido usa ratings de equipa que são combinações destas mesmas acções (config/ratings.ts,
// COMPOSICAO_RATING), sem fórmulas duplicadas.
// Pesos de cada lado somam 1. Os ids dos atributos são os de config/atributos.ts (e 'pre' = pressão, oculto).

export type PesosAccao = Readonly<Record<string, number>>;

export interface DefAccao {
  nome: string;
  /** Quem executa / ataca. */
  ataque: PesosAccao;
  /** Quem se opõe (ausente: a acção segue para outra, p. ex. o canto segue para o duelo aéreo). */
  defesa?: PesosAccao;
  /** A defesa é do guarda-redes (o resto: do defensor de campo mais próximo). */
  defesaGr?: boolean;
  /** O executante usa um pé: entra a penalização do pé fraco. */
  pe?: boolean;
  /** Para onde segue quando não tem duelo próprio. */
  segue?: string;
}

export const ACCOES = {
  passe_curto: {
    nome: 'Passe curto', pe: true,
    ataque: { pas: 0.45, dec: 0.2, tec: 0.15, vis: 0.1, teq: 0.1 },
    defesa: { ant: 0.4, pos: 0.4, con: 0.2 },
  },
  passe_longo: {
    nome: 'Passe longo', pe: true,
    ataque: { plo: 0.5, vis: 0.3, tec: 0.2 },
    defesa: { ant: 0.4, pos: 0.4, imp: 0.2 },
  },
  recepcao: {
    nome: 'Recepção',
    ataque: { ptq: 0.6, cmp: 0.2, equ: 0.2 },
    defesa: { agr: 0.3, mar: 0.4, ctr: 0.3 },
  },
  drible: {
    nome: 'Drible',
    ataque: { dri: 0.35, agi: 0.2, ace: 0.15, equ: 0.1, tec: 0.1, cri: 0.1 },
    defesa: { des: 0.45, pos: 0.2, agi: 0.15, ant: 0.1, for: 0.1 },
  },
  corrida: {
    nome: 'Corrida em profundidade',
    ataque: { msb: 0.35, vel: 0.3, ace: 0.25, ant: 0.1 },
    defesa: { pos: 0.35, vel: 0.3, con: 0.2, mar: 0.15 },
  },
  cruzamento: {
    nome: 'Cruzamento', pe: true,
    ataque: { cru: 0.65, tec: 0.2, dec: 0.15 },
    defesa: { pos: 0.4, mar: 0.35, ant: 0.25 },
  },
  aereo: {
    nome: 'Duelo aéreo',
    ataque: { cab: 0.35, imp: 0.35, for: 0.15, cor: 0.15 },
    defesa: { imp: 0.35, cab: 0.25, mar: 0.2, cor: 0.1, for: 0.1 },
  },
  choque: {
    nome: 'Choque / proteger a bola',
    ataque: { for: 0.45, equ: 0.35, cor: 0.2 },
    defesa: { for: 0.4, agr: 0.3, des: 0.3 },
  },
  finalizacao: {
    // "um-contra-um ou posicionamento .35": metade de cada (o isolado tem a sua acção, com o um-contra-um a 0,5).
    nome: 'Finalização', pe: true, defesaGr: true,
    ataque: { fin: 0.5, cmp: 0.25, tec: 0.15, msb: 0.1 },
    defesa: { ref: 0.4, uco: 0.175, pos: 0.175, peg: 0.15, con: 0.1 },
  },
  remate_longe: {
    nome: 'Remate de longe', pe: true, defesaGr: true,
    ataque: { rld: 0.65, tec: 0.25, cri: 0.1 },
    defesa: { ref: 0.45, pos: 0.35, peg: 0.2 },
  },
  isolado: {
    nome: 'Isolado', pe: true, defesaGr: true,
    ataque: { fin: 0.4, cmp: 0.35, dri: 0.15, dec: 0.1 },
    defesa: { uco: 0.5, sai: 0.2, ref: 0.2, dec: 0.1 },
  },
  penalti: {
    nome: 'Penálti', defesaGr: true,
    ataque: { pen: 0.6, cmp: 0.3, pre: 0.1 },
    defesa: { ref: 0.5, ant: 0.3, agi: 0.2 },
  },
  livre: {
    nome: 'Livre directo', pe: true, defesaGr: true,
    ataque: { liv: 0.7, tec: 0.2, cmp: 0.1 },
    defesa: { pos: 0.4, ref: 0.4, com: 0.2 },
  },
  canto: {
    nome: 'Canto', segue: 'aereo',
    ataque: { can: 0.75, tec: 0.25 },
  },
  lancamento_longo: {
    nome: 'Lançamento longo', segue: 'aereo',
    ataque: { llo: 0.85, for: 0.15 },
  },
  cruzamento_gr: {
    // Cruzamento sobre o GR: o lado do GR (o atacante é o cruzamento).
    nome: 'Cruzamento sobre o GR', defesaGr: true,
    ataque: { cru: 0.65, tec: 0.2, dec: 0.15 },
    defesa: { jae: 0.4, cma: 0.35, cor: 0.1, com: 0.15 },
  },
  saida_gr: {
    // Saída em profundidade: o GR contra a corrida do avançado.
    nome: 'Saída em profundidade', defesaGr: true,
    ataque: { msb: 0.35, vel: 0.3, ace: 0.25, ant: 0.1 },
    defesa: { sai: 0.5, ace: 0.25, dec: 0.25 },
  },
  reposicao_longa: {
    nome: 'Reposição do GR (longa)',
    ataque: { pon: 0.7, dec: 0.3 },
    defesa: { ctr: 0.35, res: 0.25, teq: 0.2, agr: 0.2 }, // pressão adversária
  },
  reposicao_curta: {
    nome: 'Reposição do GR (curta)',
    ataque: { lmo: 0.7, dec: 0.3 },
    defesa: { ctr: 0.35, res: 0.25, teq: 0.2, agr: 0.2 },
  },
  pressao: {
    nome: 'Pressão',
    ataque: { ctr: 0.35, res: 0.25, teq: 0.2, agr: 0.2 },
    defesa: { cmp: 0.4, ptq: 0.3, dec: 0.3 },
  },
} as const satisfies Record<string, DefAccao>;

export type IdAccao = keyof typeof ACCOES;
export const IDS_ACCOES = Object.keys(ACCOES) as IdAccao[];

/**
 * Modo detalhado: os valores que cada fase do ataque usa, como combinações das acções ('at' executa, 'def' opõe-se).
 * Progressão (passe, recepção, drible) contra a pressão; penetração (drible, corrida) contra a marcação; criação
 * (passe longo, cruzamento, passe curto, corrida) contra a marcação.
 */
export const COMPOSICAO_DETALHADO = {
  progressao: { 'passe_curto.at': 0.4, 'recepcao.at': 0.3, 'drible.at': 0.3 },
  penetracao: { 'drible.at': 0.5, 'corrida.at': 0.5 },
  pressao: { 'passe_curto.def': 0.3, 'drible.def': 0.3, 'pressao.at': 0.25, 'recepcao.def': 0.15 },
  criacao: { 'passe_longo.at': 0.25, 'cruzamento.at': 0.25, 'passe_curto.at': 0.3, 'corrida.at': 0.2 },
  marcacao: { 'cruzamento.def': 0.35, 'corrida.def': 0.35, 'passe_longo.def': 0.3 },
} as const;

/** Pé fraco: fracção dos passes, cruzamentos e remates feitos com o pé mais fraco, e perda máxima (pé fraco 1 contra 20). */
export const PE_FRACO = { uso: 0.25, perda_maxima: 0.3 };

/** Lançamento longo como arma: só a partir deste valor de "lançamentos longos" (o treinador usa-o nos lançamentos do último terço). */
export const LANCAMENTO_LONGO_MINIMO = 14;

/**
 * Efeitos que não são duelos. Cada atributo actua em torno de 10 (neutro) e sempre limitado.
 * Valores pequenos de propósito: mexem na margem, a calibração (Bloco 4) confirma que nada salta das bandas.
 */
export const EFEITOS = {
  /** Guarda-redes: socar alto aumenta a tendência de socar; pega decide se a defesa dá ressalto. */
  gr: {
    socar_base: 0.3, socar_por_ponto: 0.025, // P(socar em vez de agarrar) = base + por_ponto × (socar − pega)
    ressalto_base: 0.35, ressalto_por_ponto: 0.02, // P(defesa dá ressalto) = base − por_ponto × (pega − 10)
    /** Excentricidade: mais acções de risco (saídas, fintas, passes arriscados), boas e más. */
    risco_por_ponto_exc: 0.03,
  },
  /** Criatividade: mais jogadas imprevistas (passes de risco, fintas); com decisões baixas, mais perdas. */
  criatividade: { tentativa_por_ponto: 0.025, perda_decisoes_baixas: 0.02, decisoes_referencia: 12 },
  /** Faltas e cartões: agressividade e jogo sujo sobem, desarme alto desce. Multiplicador limitado. */
  faltas: { agr: 0.03, jsu: 0.03, des: -0.03, limites: [0.6, 1.6] as [number, number] },
  /** Consistência: desvio do rendimento de jogo para jogo (fracção do rating do jogador). */
  consistencia: { desvio_base: 0.06, por_ponto: -0.004, minimo: 0.01 },
  /** Jogos importantes (finais, derbies, decisões) e pressão (penáltis): ±5% no máximo. */
  importantes: { por_ponto: 0.005, limite: 0.05 },
  /** Determinação: reacção em desvantagem (fracção do ataque por ponto acima de 10). */
  determinacao: { por_ponto: 0.006, limite: 0.05 },
  /** Liderança (capitão) e comunicação (GR): moral do onze e erros colectivos. */
  lideranca: { moral_por_ponto: 0.004, limite: 0.03 },
  comunicacao: { erros_por_ponto: -0.01, limite: 0.1 },
  /** Concentração e decisões: erros, sobretudo nos últimos 15 minutos. */
  concentracao: { erro_base: 0.02, por_ponto: -0.0015, fim_jogo_minuto: 75, fim_jogo_factor: 1.8 },
  /** Cansaço e recuperação: resistência gasta menos, capacidade de trabalho gasta mais, forma física natural recupera mais. */
  cansaco: { res: -0.02, ctr: 0.01, limites: [0.75, 1.25] as [number, number] },
  recuperacao: { ffn: 0.02, limites: [0.8, 1.2] as [number, number] },
  /** Lesões: risco e duração (propensão a lesões sobe, forma física natural desce). */
  lesoes: { risco_les: 0.06, risco_ffn: -0.025, duracao_ffn: -0.02, limites: [0.5, 2] as [number, number] },
  /** Versatilidade: menos penalização fora de posição; adaptabilidade: aprende posições e tácticas mais depressa. */
  versatilidade: { penalizacao_por_ponto: -0.03, limites: [0.6, 1.3] as [number, number] },
  adaptabilidade: { aprendizagem_por_ponto: 0.04, limites: [0.6, 1.4] as [number, number] },
};

/** Marcadores de bolas paradas: valor da acção de cada um (o treinador escolhe o melhor; o utilizador pode trocar no seu clube). */
export const MARCADORES = {
  penaltis: 'penalti',
  livres: 'livre',
  cantos: 'canto',
  lancamentos: 'lancamento_longo',
} as const satisfies Record<string, IdAccao>;
export type TipoMarcador = keyof typeof MARCADORES;
