// Mundo das selecções (pedido do utilizador, 15/12/2026): janelas FIFA, competições internacionais, jogos,
// peso nos prémios individuais e mercado de seleccionadores. Ver DECISIONS.md (selecções).

/** Janelas FIFA de cada época, pela semana da época (semana 0 = segunda-feira da semana de 1 de Julho).
 *  Em 2026/27 batem com as datas do utilizador: 21/9–6/10 (4 jogos), 9–17/11 (2), 22–30/3 (2), 7–15/6 (2).
 *  `jogos`: dias dos jogos, a contar da segunda-feira em que a janela abre. */
export const JANELAS_FIFA = [
  { id: 'set_out', nome: 'Setembro–Outubro', semana: 12, dias: 16, jogos: [3, 6, 10, 13] },
  { id: 'nov', nome: 'Novembro', semana: 19, dias: 9, jogos: [3, 6] },
  { id: 'mar', nome: 'Março', semana: 38, dias: 9, jogos: [3, 6] },
  // Em Junho há play-offs de clubes aos fins-de-semana: os jogos das selecções são à quinta e à segunda.
  { id: 'jun', nome: 'Junho', semana: 49, dias: 9, jogos: [3, 7] },
] as const;

/** Torneios de Verão (no fim da época, entre Junho e Julho): começam na sexta-feira da semana 50;
 *  `rondas`: dias de cada ronda a contar do início (grupos, depois eliminatórias). */
export const TORNEIO_VERAO = { semana: 50, dia: 4, rondas: [0, 4, 8, 12, 16, 20, 24, 28] };

/** Confederações (as selecções do jogo; config/selecoesNacionais.ts). */
export const CONFEDERACAO: Record<string, 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'CAF' | 'AFC' | 'OFC'> = Object.fromEntries([
  ...['AUT', 'BIH', 'ENG', 'NOR', 'ESP', 'SWE', 'SUI', 'TUR', 'FRA', 'GER', 'NED', 'POR', 'BEL', 'CRO', 'SCO', 'CZE', 'ITA', 'DEN', 'POL', 'SRB', 'UKR', 'GRE', 'HUN', 'ROU', 'SVK', 'SVN', 'WAL', 'IRL', 'NIR', 'ISL', 'FIN', 'ALB', 'GEO', 'ISR', 'RUS', 'BUL', 'MKD', 'MNE', 'KOS'].map((c) => [c, 'UEFA']),
  ...['ARG', 'BRA', 'COL', 'PAR', 'URU', 'ECU', 'CHI', 'PER', 'VEN', 'BOL'].map((c) => [c, 'CONMEBOL']),
  ...['CAN', 'USA', 'CUW', 'HAI', 'PAN', 'MEX', 'CRC', 'JAM', 'HON'].map((c) => [c, 'CONCACAF']),
  ...['CPV', 'COD', 'EGY', 'MAR', 'RSA', 'SEN', 'CIV', 'TUN', 'GHA', 'ALG', 'NGA', 'CMR', 'MLI', 'BFA', 'GUI', 'ANG'].map((c) => [c, 'CAF']),
  ...['AUS', 'IRQ', 'IRN', 'JPN', 'QAT', 'KSA', 'UZB', 'KOR', 'JOR', 'CHN', 'UAE'].map((c) => [c, 'AFC']),
  ['NZL', 'OFC'],
]);

/** Selecções suspensas das competições oficiais (só jogam amigáveis). */
export const SUSPENSAS = ['RUS'];

/** Ciclo de 4 épocas: fase = (ano de início da época − 2026) mod 4. */
export const CICLO = {
  /** Liga das Nações (UEFA): épocas de fase 0 e 2. Liga A e B com grupos de 4, a C com o resto; a Liga A tem quartos
   *  (Março, ida e volta) e Final Four (Junho). */
  nacoes: { fases: [0, 2], ligas: [16, 16] },
  /** Qualificação do Euro: fase 1; grupos de 5 e 4 (ida e volta); apuram os 2 primeiros e os melhores 3.os até 24. */
  qualif_euro: { fases: [1], vagas: 24, grupo: 5 },
  /** Qualificação do Mundial: a UEFA na fase 3 (grupos de 5 e 4; vencedores e melhores 2.os até 16 vagas); as outras
   *  confederações em duas épocas (fases 2 e 3), em liga ou grupos. */
  qualif_mundial: { vagas: { UEFA: 16, CAF: 9, AFC: 8, CONMEBOL: 7, CONCACAF: 7, OFC: 1 } as Record<string, number>, grupo_caf: 4, grupos_afc: 2 },
  /** Torneios de Verão por fase do ciclo. */
  verao: {
    0: ['CAN', 'ASIA', 'GOLD'],
    1: ['EURO', 'COPA'],
    2: ['CAN', 'GOLD'],
    3: ['MUNDIAL'],
  } as Record<number, string[]>,
  /** Copa América: as 10 da CONMEBOL e as 6 melhores da CONCACAF. */
  copa_convidados: 6,
};

/** Nomes e peso (para os prémios e para a avaliação dos seleccionadores). */
export const COMPETICOES_SELECOES: Record<string, { nome: string; peso: 'mundial' | 'continental' | 'nacoes' | 'qualif' | 'amigavel'; artigo?: 'a' | 'o' }> = {
  MUNDIAL: { nome: 'Mundial', peso: 'mundial' },
  EURO: { nome: 'Europeu', peso: 'continental' },
  COPA: { nome: 'Copa América', peso: 'continental', artigo: 'a' },
  CAN: { nome: 'Taça das Nações Africanas', peso: 'continental', artigo: 'a' },
  ASIA: { nome: 'Taça Asiática', peso: 'continental', artigo: 'a' },
  GOLD: { nome: 'Gold Cup', peso: 'continental', artigo: 'a' },
  UNL: { nome: 'Liga das Nações', peso: 'nacoes', artigo: 'a' },
  QEURO: { nome: 'Qualificação do Europeu', peso: 'qualif' },
  QMUNDIAL: { nome: 'Qualificação do Mundial', peso: 'qualif' },
  AMIG: { nome: 'Amigáveis internacionais', peso: 'amigavel' },
};

/** Simulação de um jogo de selecções (Poisson pela força das equipas). */
export const JOGO_SELECOES = {
  /** Golos esperados de cada equipa em igualdade. */
  golos_base: 1.25,
  /** Por ponto de diferença na força (OVR médio do onze + treinador). */
  por_ponto: 0.075,
  /** Factor de quem joga em casa (não há em campo neutro). */
  casa: 1.12,
  lambda: [0.15, 4.2] as [number, number],
  /** Força: o seleccionador soma (média dos atributos − 10) × isto. */
  treinador_por_ponto: 0.25,
  /** Suplentes que entram por jogo, e o minuto (intervalo) da troca. */
  suplentes: [3, 5] as [number, number],
  minuto_troca: [55, 80] as [number, number],
  /** Nos amigáveis o seleccionador roda: probabilidade de cada titular dar o lugar a um suplente. */
  rotacao_amigavel: 0.3,
  /** Golo e assistência: peso de cada posição (índice de POSICOES: GR, DC, DD, DE, ALD, ALE, MDC, MC, MO, ED, EE, PL). */
  peso_golo: [0, 0.3, 0.35, 0.35, 0.45, 0.45, 0.5, 0.8, 1.6, 1.8, 1.8, 3.2],
  peso_assist: [0.05, 0.25, 0.8, 0.8, 0.9, 0.9, 0.7, 1.1, 1.8, 1.7, 1.7, 1.1],
  assistida: 0.72,
  /** Nota (0–10): base, resultado, golo, assistência, baliza a zero (GR e defesas), golo sofrido, ruído. */
  nota: { base: 6.4, vitoria: 0.4, derrota: -0.4, golo: 0.9, assist: 0.5, zero: 0.5, sofrido: -0.15, ruido: 0.45 },
  /** Desempate por penáltis nas eliminatórias: vantagem por ponto de força. */
  penaltis_por_ponto: 0.01,
};

/** Peso das selecções nos prémios individuais (Bola de Ouro, Golden Boy, melhor guarda-redes), dentro do colectivo.
 *  Títulos: PONTUACAO.titulos.mundial / continental_seleccoes (config/premios.ts); a Liga das Nações vale `nacoes`.
 *  A fase atingida dá uma parte do título; tudo × participação (jogos do jogador ÷ jogos da selecção na prova). */
export const PREMIOS_SELECOES = {
  nacoes: 10,
  fase: { vencedor: 1, final: 0.55, meias: 0.35, quartos: 0.2, oitavos: 0.1, '1/16': 0.05, grupos: 0 } as Record<string, number>,
  /** Rendimento na janela: (nota média − referência) × nota × min(1, jogos ÷ jogos_cheios) + golos e assistências. */
  rendimento: { referencia: 6.5, nota: 6, jogos_cheios: 8, golo: 0.6, assist: 0.35, tecto: 14 },
};

/** Seleccionadores: contratos, avaliação, despedimentos e saídas para clubes. */
export const SELECCIONADORES = {
  /** Contratos acabam a 31 de Julho, 2 a 4 anos depois (normalmente depois de um torneio). */
  anos: [2, 4] as [number, number],
  /** Pontos por jogo acima ou abaixo do esperado (pela força), nas provas oficiais; abaixo de `limite` em `jogos_minimos`
   *  jogos o seleccionador corre risco; cada falhanço de apuramento ou eliminação precoce soma `falhanco`. */
  limite: -0.35,
  jogos_minimos: 8,
  falhanco: 0.5,
  prob_despedir: 0.5,
  /** Pontos de "crédito" ao ganhar um torneio (protege o seleccionador). */
  titulo: 1.2,
  /** Reputação de um seleccionador pela força da selecção (OVR médio do onze): rep = (força − 55) × isto + base. 26/12/2026: desceu
   *  (2,2 punha as selecções médias a pedir treinadores do nível dos clubes grandes). */
  reputacao_por_ponto: 1.8,
  /** Um treinador nomeado seleccionador ganha esta reputação (26/12/2026). */
  reputacao_nomeacao: 3,
  reputacao_base: 25,
  /** Um clube só tenta contratar seleccionadores com reputação até à sua + isto, e com esta probabilidade de aceitar
   *  se o clube for maior (reputação do clube − do treinador ≥ 0). */
  folga_clube: 8,
  aceita_clube: 0.5,
  /** Indemnização à federação (salários anuais do seleccionador). */
  indemnizacao_anos: 0.5,
  /** Clubes da IA: no máximo isto de seleccionadores contratados por época, no mundo todo (são saídas raras; o teu clube não conta). */
  max_saidas_ia: 2,
  /** Salário: por ponto de reputação (euros/ano). */
  salario_por_rep: 40_000,
};

/** Dias da semana (0 = segunda) da semana `semana` da época que ainda estão dentro de uma janela FIFA. As janelas
 *  acabam numa terça-feira: a meio da semana seguinte, os clubes jogam à quarta (pedido do utilizador, 21/12/2026). */
export function diasJanelaNaSemana(semana: number): number[] {
  const out: number[] = [];
  for (const f of JANELAS_FIFA) for (let k = 0; k < f.dias; k++) { const d = f.semana * 7 + k; if (Math.floor(d / 7) === semana) out.push(d % 7); }
  return out;
}

/** Os dias permitidos sem os que ainda estão na janela FIFA (se sobrar algum; senão, os mesmos). */
export function foraDaJanela(semana: number, dias: readonly number[]): readonly number[] {
  const b = diasJanelaNaSemana(semana);
  if (!b.length) return dias;
  const f = dias.filter((d) => !b.includes(d));
  return f.length ? f : dias;
}
