// Desgaste, recuperação, fadiga e ritmo de jogo (Prompt 32). Três medidas por jogador:
//  - condição (0–100): frescura para o próximo jogo, muda em dias;
//  - fadiga acumulada (0–100, 0 é bom): carga das últimas semanas;
//  - ritmo de jogo (0–100): hábito competitivo, perde-se sem jogar.
// Substitui o antigo CONDICAO (24/12/2026), a condição do Prompt 2 (1.3) e a rotação do Prompt 7 (3.1). As viagens estão em viagens.ts.

/** Tabelas: pares [valor, resultado], interpolados. */
export type Tabela = readonly (readonly [number, number])[];

/** 2.1 Desgaste num jogo: condição perdida em 90 minutos por posição e o que a multiplica. */
export const DESGASTE = {
  posicao: { GR: 10, DC: 26, PL: 30, MO: 31, DD: 32, DE: 32, ALD: 32, ALE: 32, MDC: 32, MC: 33, ED: 33, EE: 33 } as Record<string, number>,
  /** Referência da fadiga (médio-centro). */
  referencia: 33,
  resistencia: { neutro: 13, por_ponto: 0.025 },
  /** Capacidade de trabalho: ±5% (quem trabalha mais gasta mais). */
  trabalho: { neutro: 13, por_ponto: 0.05 / 7, limite: 0.05 },
  /** Estilo: 1 + pressão × x + ritmo × y das instruções da equipa, entre `limites`; o Gegenpressen (as duas no máximo) fica em 1,12. */
  estilo: { pressao: 0.06, ritmo: 0.02, limites: [0.93, 1.08] as [number, number], gegenpressen: 1.12 },
  /** Pouco ritmo de jogo: +10%. */
  sem_ritmo: { abaixo: 60, extra: 0.1 },
  /** Dentro do jogo: a partir do minuto `minuto` gasta-se × `factor` (o total de 90 minutos não muda). */
  fim_de_jogo: { minuto: 70, factor: 1.25 },
  /** Com dez, os restantes gastam mais. */
  com_dez: 0.08,
  minutos_max: 120,
} as const;

/** 2.2 Recuperação diária: fracção do que falta até 100. */
export const RECUPERACAO = {
  base: 0.42, fisico: { neutro: 12, por_ponto: 0.012 }, idade: { acima: 30, por_ano: 0.01 }, jovem: { ate: 21, bonus: 0.02 }, fadiga: { acima: 35, por_ponto: 0.0015 },
  limites: [0.2, 0.55] as [number, number],
  dia: { folga: 1.1, leve: 1, normal: 0.9, forte: 0.7 },
} as const;
export type TipoDia = keyof typeof RECUPERACAO.dia;

/** 2.3 Fadiga acumulada. */
export const FADIGA = {
  por_jogo: 6, menos_de_dias: 5, factor_curto: 1.4, treino_forte: 1.5, desce_dia: 0.035,
  /** Abaixo destes minutos a entrada não conta como «jogo anterior» para os dias de descanso. */
  minutos_jogo: 30,
} as const;

/** 2.4 Ritmo de jogo (por 90 minutos) e perda sem jogar. */
export const RITMO = {
  jogo: 12, amigavel: 8, sub21: 6, folga_dias: 7, perda_dia: 1.5,
  /** O treino segura-o aqui; nas férias não desce de 35; lesionado, pode ir mais abaixo. */
  chao: { treino: 20, ferias: 35, lesao: 10 },
  /** Pré-época: os dias antes da 1.ª jornada em que se treina para competir; aproxima-se de `tecto` a esta fracção por dia (75–85 em 4 a 6 semanas). */
  pre_epoca: { dias: 35, tecto: 85, por_dia: 0.055 },
  /** O clube do utilizador faz os amigáveis jogo a jogo: o treino dá esta parte, os amigáveis o resto. */
  pre_epoca_utilizador: 0.6,
  /** Férias: do fim da época à pré-época, sem jogar há pelo menos `sem_jogar` dias. Torneio de Verão: mínimo de dias de férias depois do último jogo. */
  ferias: { dias_antes: 50, sem_jogar: 7, torneio: 21 },
} as const;

/** Tipo de cada dia da semana de treino, a contar do último jogo (1.º dia = o seguinte), por intensidade. O padrão repete-se de 7 em 7 dias: com
 *  jogos de 3 em 3 dias nunca se chega ao treino forte; quem não joga treina mais forte. */
export const SEMANA_TREINO: Record<'leve' | 'normal' | 'intensa', readonly TipoDia[]> = {
  leve: ['leve', 'folga', 'leve', 'normal', 'leve', 'leve', 'leve'],
  normal: ['leve', 'leve', 'normal', 'forte', 'folga', 'normal', 'leve'],
  intensa: ['leve', 'normal', 'forte', 'forte', 'folga', 'forte', 'leve'],
};

/** 2.5 Efeito no rendimento (fracção). A condição abaixo de 70 continua a recta até ao máximo por jogador. */
export const EFEITO_CARGA = {
  condicao: [[60, -0.12], [70, -0.09], [80, -0.045], [85, -0.025], [90, -0.01], [95, 0]] as Tabela,
  fadiga: [[35, 0], [50, -0.01], [70, -0.03], [85, -0.05]] as Tabela,
  ritmo: [[20, -0.08], [40, -0.05], [60, -0.02], [80, 0]] as Tabela,
  jogador_max: 0.12, equipa_max: 0.06,
  /** Motor 2D: quanto do efeito cai em cada atributo (média próxima de 1). */
  atributos: { vel: 1.6, ace: 1.6, res: 1.8, ctr: 1.5, agr: 1.2, dec: 1.4, con: 1.5, ant: 1.2, pos: 1.1, tec: 0.3, pas: 0.4, ptq: 0.4, plo: 0.4, vis: 0.6, bpa: 0.2, can: 0.2, liv: 0.2, pen: 0.2 } as Record<string, number>,
  atributo_padrao: 0.8,
  /** O motor 2D já faz o cansaço dentro do jogo: a condição de partida não desce daqui (senão contava duas vezes). */
  minimo_2d: 0.8,
} as const;

/** 2.6 Lesões. Parte muscular e de contacto (esta quase não depende do cansaço). */
export const LESOES_CARGA = {
  /** Parte das lesões que são musculares num jogador descansado. */
  muscular: 0.45,
  descanso: [{ ate: 4, x: 1.32 }, { ate: 5, x: 1.15 }],
  condicao: [{ abaixo: 70, x: 1.6 }, { abaixo: 80, x: 1.25 }],
  fadiga: [{ acima: 80, x: 1.5 }, { acima: 60, x: 1.2 }],
  /** Depois de uma lesão muscular: a mesma zona, nos primeiros dias. */
  recaida: { dias: 60, x: 1.5 },
  ritmo: { abaixo: 40, x: 1.2 },
  idade: { acima: 28, por_ano: 0.015, max: 0.15 },
  /** Contacto: só esta parte do excesso da carga. */
  contacto: 0.1,
  limites: [0.5, 3] as [number, number],
  /** Acerto da taxa base para o total mundial ficar onde estava (medido em duas fontes, uma época). */
  normalizacao: 0.89,
  /** Zonas musculares (peso) e das lesões de contacto. */
  zonas: [['isquiotibiais', 37], ['adutores', 23], ['gémeos', 19], ['quadricípites', 21]] as [string, number][],
  contacto_zonas: [['tornozelo', 38], ['joelho', 32], ['pé', 14], ['ombro', 8], ['cabeça', 8]] as [string, number][],
  /** Regresso de uma lesão longa: a partir de `dias`, tantos jogos com minutos limitados (o último número é o jogo mais próximo do normal). */
  regresso: { dias: 21, jogos: [[120, 5], [60, 4], [21, 3]] as [number, number][], minutos: [90, 60, 45, 30, 30] },
} as const;

/** Estado inicial: mundo novo (de férias, a caminho da pré-época) e gravações antigas. */
export const CARGA_INICIAL = {
  mundo: { condicao: 100, fadiga: 12, ritmo: 45, sem_jogar: 25 },
  gravacao: { condicao: 95, fadiga: 25, ritmo: 75, dias: 30 },
  /** Quem não joga há mais de tantos dias fica com o estado do dia guardado (na segunda-feira), para não se recalcular desde longe. */
  guardar_dias: 28,
} as const;

/** Leitura do estado: cores (condição) e risco. */
export const LEITURA = {
  verde: 90, amarelo: 80, alvo: 95,
  /** Ícone de fadiga acumulada. */
  fadiga_alta: 50, fadiga_muito_alta: 65,
  /** Risco vermelho: multiplicador muscular. */
  risco_vermelho: 1.9, risco_amarelo: 1.3,
} as const;
