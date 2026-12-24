// Calendário: a contar da semana (segunda-feira) que contém o 1 de Julho (semana 0). Desde 24/12/2026 a época fecha ao
// fim de 51 semanas: a transição é na segunda-feira da semana de 23–24 de Junho (21/6/2027) e a semana 0 da época
// seguinte continua a ser a de 1 de Julho (os dias de permeio são da época nova, sem jogos oficiais). Cada semana tem duas ranhuras:
// fim-de-semana (sábado/domingo) e meio da semana (terça a quinta).
// As paragens de selecções batem com as janelas FIFA de 2026/27 (config/competicoesSelecoes.ts JANELAS_FIFA).

export type Ranhura = 'fds' | 'meio';

export interface ModeloCalendario {
  /** Dia (mês-dia) em que a época começa; a semana 0 é a segunda-feira dessa semana. */
  inicio: string;
  /** 1.ª e última semana com jornadas de liga ao fim-de-semana. */
  primeira_semana: number;
  ultima_semana: number;
  /** Fins-de-semana sem clubes (janelas de selecções). O meio da semana dessas semanas também fica livre. */
  paragens_selecoes: number[];
  /** Semanas de meio da semana reservadas às competições continentais. */
  continentais: {
    /** Play-offs de acesso UEFA (ida e volta), antes da fase de liga. */
    acesso: number[];
    fase_liga: number[];
    playoff: number[];
    oitavos: number[];
    quartos: number[];
    meias: number[];
    /** Semana das finais: Liga Europa e Conferência a meio da semana; Champions, Libertadores e Ásia no fim-de-semana. */
    final: number;
    grupos: number[]; // Libertadores e Ásia (6 jornadas)
    quartos_grupos: number[];
    meias_grupos: number[];
  };
  /** Fim-de-semana da final da taça principal (jogo único). As outras rondas usam as semanas de meio da semana livres. */
  final_taca: number;
  /** Fins-de-semana para play-offs de subida, barragens e play-off de campeão. */
  playoffs: number[];
}

export const CALENDARIO = {
  /** Dia (mês-dia) em que começa cada época. */
  inicio_epoca: '07-01',
  semanas_por_epoca: 51,
  /** Época de gestão (24/12/2026): a partir de 21 de Junho (mês 0-based) já se planeia a época seguinte — a transição é
   *  na semana de 23 de Junho; reunião de objectivos a 28, planeamento de mercado a 30, mercado a 1 de Julho. */
  inicio_gestao: { mes: 5, dia: 21 },
  dias: {
    fds: [5, 6], // sábado, domingo (0 = segunda)
    meio: [1, 2], // terça, quarta (liga e taça)
    continental: { UCL: [1, 2], UCL_PO: [1, 2], UEL: [3], UEL_PO: [3], UECL: [3], CLI: [1, 2], ACLE: [1, 2] } as Record<string, number[]>,
  },
  modelos: {
    ago_mai: {
      inicio: '07-01',
      primeira_semana: 5, // sábado 8 Ago 2026
      ultima_semana: 46, // sábado 22 Mai 2027
      paragens_selecoes: [12, 13, 19, 38], // 21/9–4/10, 9–15/11, 22–28/3 (a janela de Junho cai nos play-offs, semana 49)
      continentais: {
        acesso: [7, 8],
        fase_liga: [11, 15, 16, 18, 21, 23, 29, 30],
        playoff: [33, 34],
        oitavos: [36, 37],
        quartos: [40, 41],
        meias: [43, 44],
        final: 48,
        grupos: [11, 15, 16, 18, 21, 23],
        quartos_grupos: [33, 34],
        meias_grupos: [40, 41],
      },
      final_taca: 47,
      // Play-offs (subida, barragem, campeão) até 20 de Junho (24/12/2026: a época fecha a 21/6). O play-off de campeão
      // não usa o fim-de-semana das finais continentais (há clubes nas duas).
      playoffs: [48, 49, 50],
    } as ModeloCalendario,
    // Ligas de ano civil (NOR1, URU1, BRA1, BRA2, ARG1, USA1, KOR1, COL1, ECU1) e a Libertadores (CLI) jogaram aqui
    // Fevereiro–Novembro (decisão do utilizador, 13/11/2026). Migradas para "ago_mai" (decisão do utilizador,
    // 27/11/2026: calendário único); o modelo ficou sem ligas e foi removido. Ver DECISIONS.md, entradas 206 e 210.
  } as Record<string, ModeloCalendario>,
};

/**
 * Sorteios das provas continentais (pedido do utilizador, 17/12/2026): cada eliminatória é sorteada logo que se conhecem os
 * apurados (logo a seguir ao último jogo da ronda anterior, como nas datas reais), e a fase de liga logo a seguir ao play-off
 * de acesso; os jogos aparecem no calendário nesse momento. `false` volta ao sorteio na semana da 1.ª mão.
 */
export const SORTEIOS = { continentais_antecipados: true };

/**
 * Descanso entre jogos da mesma equipa (pedido do utilizador, DECISIONS 268): dias sem jogo entre dois jogos seguidos.
 * Mínimo obrigatório 2 (ex.: sábado → terça; domingo → quarta; quinta → domingo); o ideal é 3 (sábado → quarta).
 * O dia de cada jogo escolhe-se dentro dos dias da sua ranhura (`CALENDARIO.dias`), no início da semana.
 */
export const DESCANSO = {
  minimo_dias: 2,
  ideal_dias: 3,
};
