// Prompt 28: finais da UEFA em campo neutro — sedes reais, concurso de sedes, perfis, pesos e imersão.
// Valores [B] = fonte pública indicada em `fonte`; [C] = aproximação minha (editável). Os valores editados pelo
// utilizador (editor/overrides) prevalecem sempre sobre estes.

/** Competições com final em sede neutra escolhida pela UEFA. */
export type CompFinal = 'UCL' | 'UEL' | 'UECL' | 'UESC';
export const COMPS_FINAL: CompFinal[] = ['UCL', 'UEL', 'UECL', 'UESC'];
export const NOME_COMP_FINAL: Record<CompFinal, string> = { UCL: 'Liga dos Campeões', UEL: 'Liga Europa', UECL: 'Liga Conferência', UESC: 'UEFA Super Cup' };

/** Estádio que pode receber finais sem ser (necessariamente) de um clube do jogo. `clube`: nome do clube dono/residente
 *  (liga-se ao clube do mundo pelo nome ou pelo nome do estádio, se existir — modo de dados reais). `origem`: 'gerado' =
 *  dados aproximados criados aqui porque o estádio não está na base do Prompt 23. */
export interface EstadioSede {
  id: string; nome: string; cidade: string; pais: string; capacidade: number;
  /** Logística da cidade (aeroporto, hotéis, transportes), 0–1. [C] */
  logistica: number;
  origem: 'gerado' | 'real';
  fonte: string;
}

const W = 'aprox. (dados públicos, Wikipedia) [C]';
/** Estádios de sede (nacionais, municipais e de clubes de referência). Capacidades aproximadas em configuração UEFA. */
export const ESTADIOS_SEDE: EstadioSede[] = [
  { id: 'puskas', nome: 'Puskás Aréna', cidade: 'Budapeste', pais: 'HUN', capacidade: 67000, logistica: 0.8, origem: 'gerado', fonte: W },
  { id: 'besiktas', nome: 'Beşiktaş Park', cidade: 'Istambul', pais: 'TUR', capacidade: 42000, logistica: 0.85, origem: 'gerado', fonte: W },
  { id: 'leipzig', nome: 'RB Arena', cidade: 'Leipzig', pais: 'GER', capacidade: 47000, logistica: 0.7, origem: 'gerado', fonte: W },
  { id: 'metropolitano', nome: 'Estadio Metropolitano', cidade: 'Madrid', pais: 'ESP', capacidade: 70000, logistica: 1, origem: 'gerado', fonte: W },
  { id: 'frankfurt', nome: 'Stadion Frankfurt', cidade: 'Frankfurt', pais: 'GER', capacidade: 48000, logistica: 0.95, origem: 'gerado', fonte: W },
  { id: 'allianz', nome: 'Munich Football Arena', cidade: 'Munique', pais: 'GER', capacidade: 70000, logistica: 0.95, origem: 'gerado', fonte: W },
  { id: 'bucareste', nome: 'Arena Națională', cidade: 'Bucareste', pais: 'ROU', capacidade: 55000, logistica: 0.65, origem: 'gerado', fonte: W },
  { id: 'juventus', nome: 'Juventus Stadium', cidade: 'Turim', pais: 'ITA', capacidade: 41000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'campnou', nome: 'Spotify Camp Nou', cidade: 'Barcelona', pais: 'ESP', capacidade: 105000, logistica: 1, origem: 'gerado', fonte: W },
  { id: 'belgrado', nome: 'Estádio Nacional da Sérvia', cidade: 'Belgrado', pais: 'SRB', capacidade: 52000, logistica: 0.6, origem: 'gerado', fonte: W },
  { id: 'cruyff', nome: 'Johan Cruyff ArenA', cidade: 'Amesterdão', pais: 'NED', capacidade: 54000, logistica: 0.9, origem: 'gerado', fonte: W },
  { id: 'salzburgo', nome: 'Stadion Salzburg', cidade: 'Salzburgo', pais: 'AUT', capacidade: 30000, logistica: 0.6, origem: 'gerado', fonte: W },
  { id: 'astana', nome: 'Astana Arena', cidade: 'Astana', pais: 'KAZ', capacidade: 30000, logistica: 0.45, origem: 'gerado', fonte: W },
  // Reservas e cidades habituais.
  { id: 'wembley', nome: 'Wembley', cidade: 'Londres', pais: 'ENG', capacidade: 90000, logistica: 1, origem: 'gerado', fonte: W },
  { id: 'bernabeu', nome: 'Santiago Bernabéu', cidade: 'Madrid', pais: 'ESP', capacidade: 83000, logistica: 1, origem: 'gerado', fonte: W },
  { id: 'stadefrance', nome: 'Stade de France', cidade: 'Saint-Denis', pais: 'FRA', capacidade: 77000, logistica: 1, origem: 'gerado', fonte: W },
  { id: 'luz', nome: 'Estádio da Luz', cidade: 'Lisboa', pais: 'POR', capacidade: 64000, logistica: 0.85, origem: 'gerado', fonte: W },
  { id: 'olimpico', nome: 'Stadio Olimpico', cidade: 'Roma', pais: 'ITA', capacidade: 68000, logistica: 0.9, origem: 'gerado', fonte: W },
  { id: 'ataturk', nome: 'Estádio Olímpico Atatürk', cidade: 'Istambul', pais: 'TUR', capacidade: 74000, logistica: 0.8, origem: 'gerado', fonte: W },
  { id: 'cartuja', nome: 'Estadio de La Cartuja', cidade: 'Sevilha', pais: 'ESP', capacidade: 70000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'aviva', nome: 'Aviva Stadium', cidade: 'Dublin', pais: 'IRL', capacidade: 51000, logistica: 0.8, origem: 'gerado', fonte: W },
  { id: 'hampden', nome: 'Hampden Park', cidade: 'Glasgow', pais: 'SCO', capacidade: 51000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'cardiff', nome: 'Millennium Stadium', cidade: 'Cardiff', pais: 'WAL', capacidade: 73000, logistica: 0.7, origem: 'gerado', fonte: W },
  { id: 'olympiastadion', nome: 'Olympiastadion', cidade: 'Berlim', pais: 'GER', capacidade: 71000, logistica: 0.95, origem: 'gerado', fonte: W },
  { id: 'dragao', nome: 'Estádio do Dragão', cidade: 'Porto', pais: 'POR', capacidade: 50000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'sanmames', nome: 'San Mamés', cidade: 'Bilbau', pais: 'ESP', capacidade: 53000, logistica: 0.7, origem: 'gerado', fonte: W },
  { id: 'atenas', nome: 'OPAP Arena', cidade: 'Atenas', pais: 'GRE', capacidade: 32000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'varsovia', nome: 'Estádio Nacional', cidade: 'Varsóvia', pais: 'POL', capacidade: 58000, logistica: 0.7, origem: 'gerado', fonte: W },
  { id: 'baku', nome: 'Estádio Olímpico de Baku', cidade: 'Baku', pais: 'AZE', capacidade: 68000, logistica: 0.5, origem: 'gerado', fonte: W },
  { id: 'parken', nome: 'Parken', cidade: 'Copenhaga', pais: 'DEN', capacidade: 38000, logistica: 0.8, origem: 'gerado', fonte: W },
  { id: 'praga', nome: 'Fortuna Arena', cidade: 'Praga', pais: 'CZE', capacidade: 19000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'tirana', nome: 'Air Albania Stadium', cidade: 'Tirana', pais: 'ALB', capacidade: 22000, logistica: 0.5, origem: 'gerado', fonte: W },
  { id: 'basileia', nome: 'St. Jakob-Park', cidade: 'Basileia', pais: 'SUI', capacidade: 36000, logistica: 0.75, origem: 'gerado', fonte: W },
  { id: 'gelsenkirchen', nome: 'Arena AufSchalke', cidade: 'Gelsenkirchen', pais: 'GER', capacidade: 54000, logistica: 0.75, origem: 'gerado', fonte: W },
];

/** Sedes reais já nomeadas (ano = ano da final; Super Cup = Agosto desse ano). [B] */
export interface SedeReal { comp: CompFinal; ano: number; estadio: string; fonte: string; nota?: string }
const UEFA = 'uefa.com (Comité Executivo da UEFA)';
export const SEDES_REAIS: SedeReal[] = [
  { comp: 'UCL', ano: 2026, estadio: 'puskas', fonte: UEFA },
  { comp: 'UEL', ano: 2026, estadio: 'besiktas', fonte: UEFA },
  { comp: 'UECL', ano: 2026, estadio: 'leipzig', fonte: UEFA },
  { comp: 'UESC', ano: 2026, estadio: 'salzburgo', fonte: UEFA },
  { comp: 'UCL', ano: 2027, estadio: 'metropolitano', fonte: UEFA },
  // O prompt marcava "por confirmar"; a UEFA nomeou Frankfurt em Maio de 2024 (decisão minha: usar a sede real).
  { comp: 'UEL', ano: 2027, estadio: 'frankfurt', fonte: 'uefa.com (Comité Executivo, Maio 2024)' },
  { comp: 'UECL', ano: 2027, estadio: 'besiktas', fonte: UEFA },
  { comp: 'UESC', ano: 2027, estadio: 'cruyff', fonte: UEFA },
  { comp: 'UCL', ano: 2028, estadio: 'allianz', fonte: UEFA },
  { comp: 'UEL', ano: 2028, estadio: 'bucareste', fonte: UEFA, nota: 'alternativa no prompt: Astana (que é a sede real da Super Cup 2028)' },
  { comp: 'UECL', ano: 2028, estadio: 'juventus', fonte: UEFA },
  { comp: 'UESC', ano: 2028, estadio: 'astana', fonte: 'uefa.com (Comité Executivo, Setembro 2026)' },
  { comp: 'UCL', ano: 2029, estadio: 'campnou', fonte: UEFA },
  { comp: 'UEL', ano: 2029, estadio: 'belgrado', fonte: UEFA },
  { comp: 'UECL', ano: 2029, estadio: 'puskas', fonte: UEFA },
];

/** Cidades de reserva "seguras" que a UEFA aceita quando o concurso tem poucos candidatos (ids de ESTADIOS_SEDE). */
export const RESERVAS = ['wembley', 'bernabeu', 'allianz', 'campnou', 'puskas', 'stadefrance', 'luz', 'olimpico', 'cruyff', 'olympiastadion'];

/** Perfis de capacidade por competição: mínimo e intervalo preferido. */
export const PERFIS: Record<CompFinal, { min: number; pref: [number, number]; max?: number }> = {
  UCL: { min: 55000, pref: [60000, 75000] },
  UEL: { min: 40000, pref: [40000, 60000], max: 75000 },
  UECL: { min: 30000, pref: [30000, 50000], max: 60000 },
  UESC: { min: 30000, pref: [40000, 60000], max: 75000 },
};

export const FINAIS_UEFA = {
  /** Horizonte: as finais da época em curso e das 2 seguintes têm sempre sede; o ciclo decide até `decide_ate` anos. */
  horizonte_epocas: 3,
  /** Ciclo de candidaturas: decisão em Setembro dos anos pares; decide todas as finais sem sede até ano + `decide_ate`. */
  ciclo: { de_anos: 2, paridade: 0, decide_ate: 5, abertura: { mes: 9, dia: 15 }, interesse: { mes: 11, dia: 15 }, dossiers: { mes: 2, dia: 15 }, decisao: { mes: 9, dia: 20 } },
  /** Concurso reaberto (retirada ou falta de candidatos): decisão `reabertura_dias` depois. */
  reabertura_dias: 60,
  /** Pontuação 0–100: pesos (somam 100). */
  pesos: { estadio: 30, cidade: 25, garantias: 15, rotacao: 15, historico: 10, geografia: 5 },
  /** Ruído determinístico ± na pontuação. */
  ruido: 5,
  /** Rotação: máximo de finais de clubes (UCL/UEL/UECL) por país na mesma época; mesma cidade só passadas N épocas. */
  max_por_pais_epoca: 1,
  intervalo_cidade: 3,
  /** Mínimo de candidatos; abaixo disso a UEFA reabre e aceita reservas. */
  min_candidatos: 2,
  /** Categoria UEFA exigida (Prompt 23, 1–4). */
  categoria_min: 4,
  /** Estado mínimo do estádio (P23, 0–100) para garantias plenas. */
  estado_min: 60,
  /** Probabilidade base de uma federação com estádio elegível se candidatar; +reputação, −acolhimento recente. [C] */
  ia: { base: 0.35, por_reputacao: 0.4, recente: -0.25, max_por_fed: 1 },
  /** Reputação das federações (organização de finais) 0–100 [C]; sem entrada = 55. */
  reputacao_fed: { ENG: 90, ESP: 90, GER: 92, FRA: 85, ITA: 82, POR: 80, NED: 80, TUR: 70, HUN: 78, AUT: 72, ROU: 62, SRB: 60, KAZ: 55, IRL: 75, SCO: 74, WAL: 72, GRE: 65, POL: 70, AZE: 60, DEN: 74, CZE: 68, ALB: 55, SUI: 76, BEL: 74 } as Record<string, number>,
  /** Retirada/falha de garantias: margem (dias) entre o fim previsto da obra e a final; risco anual de atraso numa
   *  sede sem clube no jogo. */
  retirada: { margem_obra_dias: 120, risco_anual: 0.01 },
  /** Inspecção da UEFA: dias antes da final; estado mínimo para aprovar sem reservas. */
  inspeccao: { dias_antes: 90, estado_ok: 70, estado_reservas: 55 },
  /** Bilhetes por finalista (aleatório determinístico no intervalo). */
  bilhetes_finalista: [16000, 20000] as [number, number],
  /** Dinheiro do anfitrião (€): taxa de utilização + receitas indirectas (por competição). [C] */
  anfitriao: { UCL: { taxa: 3.5e6, indirecta: 2.0e6 }, UEL: { taxa: 1.5e6, indirecta: 0.8e6 }, UECL: { taxa: 0.8e6, indirecta: 0.4e6 }, UESC: { taxa: 0.8e6, indirecta: 0.4e6 } } as Record<CompFinal, { taxa: number; indirecta: number }>,
  /** Candidatura do utilizador: custo do dossier (€), obras temporárias (fracção da taxa), multa e reputação ao desistir. */
  candidatura: { dossier: 250000, obras_temporarias: 0.25, multa_retirada: 1.5e6, reputacao_retirada: -3, reputacao_boa: 2, reputacao_ma: -2 },
  /** "Caminho para ___": desde o fim das meias ("meias") ou dos quartos ("quartos"). */
  caminhoFinal: { inicio: 'meias' as 'meias' | 'quartos' },
  /** Frequência das mensagens das finais (Definições). */
  frequencia_omissao: 'essenciais' as 'todas' | 'essenciais' | 'minimo',
  /** Relatórios de preparação (dias entre eles) quando o utilizador é anfitrião. */
  relatorio_preparacao_dias: 120,
};

/** Chave da preferência de frequência (localStorage, nunca no save). */
export const CHAVE_FREQ_FINAIS = 'futceo:finais_freq';
