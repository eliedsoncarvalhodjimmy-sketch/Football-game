// Staff com OVR 1–100, potencial e os 22 atributos (Prompt 30, 27/12/2026). Substitui o nível 1–20 como fonte de verdade.
// O OVR nasce dos atributos (fórmula por função) mais um ajuste pessoal fixo; o potencial é um tecto para a carreira toda.
import type { IdAtributo } from './atributos.ts';
import type { Cargo } from './staff.ts';
import type { AtributoTreinador } from './treinadores.ts';
import type { AtributoStaff } from './cargos.ts';
import type { AtributoDD } from './direccao.ts';

/** Os 22 atributos (1–20), pela ordem em que se guardam. `fm`: coluna do CSV do save. */
export const ATRIBUTOS_FM = [
  { fm: 'attacking', id: 'ataque', nome: 'Ataque', grupo: 'treino' }, { fm: 'defending', id: 'defesa', nome: 'Defesa', grupo: 'treino' },
  { fm: 'possession', id: 'posse', nome: 'Posse de bola', grupo: 'treino' }, { fm: 'tactical', id: 'tactico', nome: 'Táctico', grupo: 'treino' },
  { fm: 'technical', id: 'tecnico', nome: 'Técnico', grupo: 'treino' }, { fm: 'fitness', id: 'fisico', nome: 'Preparação física', grupo: 'treino' },
  { fm: 'set_pieces', id: 'bolas_paradas', nome: 'Bolas paradas', grupo: 'treino' }, { fm: 'goalkeeping', id: 'guarda_redes', nome: 'Guarda-redes', grupo: 'treino' },
  { fm: 'working_with_youngsters', id: 'jovens', nome: 'Trabalho com jovens', grupo: 'treino' },
  { fm: 'adaptability', id: 'adaptabilidade', nome: 'Adaptabilidade', grupo: 'mentais' }, { fm: 'authority', id: 'autoridade', nome: 'Autoridade', grupo: 'mentais' },
  { fm: 'determination', id: 'determinacao', nome: 'Determinação', grupo: 'mentais' }, { fm: 'motivating', id: 'motivacao', nome: 'Motivação', grupo: 'mentais' },
  { fm: 'people_management', id: 'gestao', nome: 'Gestão de pessoas', grupo: 'mentais' },
  { fm: 'judging_player_ability', id: 'avaliar_capacidade', nome: 'Avaliar capacidade', grupo: 'conhecimento' },
  { fm: 'judging_player_potential', id: 'avaliar_potencial', nome: 'Avaliar potencial', grupo: 'conhecimento' },
  { fm: 'judging_staff_ability', id: 'avaliar_staff', nome: 'Avaliar staff', grupo: 'conhecimento' },
  { fm: 'negotiating', id: 'negociacao', nome: 'Negociação', grupo: 'conhecimento' },
  { fm: 'tactical_knowledge', id: 'conhecimento_tactico', nome: 'Conhecimento táctico', grupo: 'conhecimento' },
  { fm: 'analysing_data', id: 'analise_dados', nome: 'Análise de dados', grupo: 'medicina' },
  { fm: 'physiotherapy', id: 'fisioterapia', nome: 'Fisioterapia', grupo: 'medicina' },
  { fm: 'sports_science', id: 'ciencia', nome: 'Ciência do desporto', grupo: 'medicina' },
] as const;
export type AtributoFM = (typeof ATRIBUTOS_FM)[number]['id'];
export const N_FM = ATRIBUTOS_FM.length;
export const IFM = Object.fromEntries(ATRIBUTOS_FM.map((a, i) => [a.id, i])) as Record<AtributoFM, number>;
export const GRUPOS_ATR: [string, string][] = [['treino', 'Treino'], ['mentais', 'Mentais'], ['conhecimento', 'Conhecimento'], ['medicina', 'Análise e medicina']];

/** Traços de personalidade (ocultos; só se mostra uma descrição curta). */
export const PERSONALIDADE = ['adaptability', 'ambition', 'loyalty', 'pressure', 'professionalism', 'sportsmanship', 'temperament', 'controversy'] as const;
export const N_PERS = PERSONALIDADE.length;
/** Descrição: a primeira regra que serve ([traço, sinal, limiar, texto]). */
export const DESCRICAO_PERS: [(typeof PERSONALIDADE)[number], 1 | -1, number, string][] = [
  ['professionalism', 1, 17, 'Profissional'], ['ambition', 1, 16, 'Ambicioso'], ['controversy', 1, 13, 'Polémico'], ['temperament', -1, 6, 'Temperamental'],
  ['pressure', 1, 16, 'Resistente à pressão'], ['loyalty', 1, 16, 'Leal'], ['sportsmanship', 1, 16, 'Desportista'], ['professionalism', -1, 7, 'Descontraído'],
  ['ambition', -1, 7, 'Pouco ambicioso'], ['pressure', -1, 7, 'Nervoso sob pressão'], ['professionalism', 1, 14, 'Bastante profissional'], ['ambition', 1, 13, 'Bastante ambicioso'],
];
export const PERS_NEUTRA = 'Equilibrado';

/** Aptidões por cargo (0–20), pela ordem em que se guardam. */
export const APTIDOES = ['manager', 'assistant_manager', 'coach', 'goalkeeping_coach', 'fitness_coach', 'sports_scientist', 'set_piece_coach', 'scout', 'chief_data_analyst', 'physio', 'head_of_youth_development', 'director_of_football', 'technical_director', 'loan_manager'] as const;
export const NOME_APTIDAO: Record<(typeof APTIDOES)[number], string> = {
  manager: 'Treinador principal', assistant_manager: 'Adjunto', coach: 'Treinador de campo', goalkeeping_coach: 'Treinador de guarda-redes', fitness_coach: 'Preparador físico',
  sports_scientist: 'Cientista do desporto', set_piece_coach: 'Bolas paradas', scout: 'Olheiro', chief_data_analyst: 'Analista', physio: 'Fisioterapeuta',
  head_of_youth_development: 'Director da formação', director_of_football: 'Director desportivo', technical_director: 'Director técnico', loan_manager: 'Gestor de empréstimos',
};
export const N_APT = APTIDOES.length;

/** Funções com fórmula própria (os directores financeiro e comercial não existem no FM: linha própria do jogo). */
export const GRUPOS_STAFF = ['treinador', 'adjunto', 'campo', 'gr', 'preparador', 'cientista', 'bolas_paradas', 'olheiro', 'analista', 'fisio', 'medico', 'formacao', 'dd', 'emprestimos', 'gestao'] as const;
export type GrupoFicha = (typeof GRUPOS_STAFF)[number];
export const NOME_GRUPO: Record<GrupoFicha, string> = {
  treinador: 'Treinador principal', adjunto: 'Treinador adjunto', campo: 'Treinador de campo', gr: 'Treinador de guarda-redes', preparador: 'Preparador físico', cientista: 'Cientista do desporto',
  bolas_paradas: 'Treinador de bolas paradas', olheiro: 'Olheiro', analista: 'Analista', fisio: 'Fisioterapeuta', medico: 'Médico', formacao: 'Director da formação', dd: 'Director desportivo',
  emprestimos: 'Gestor de empréstimos', gestao: 'Director financeiro ou comercial',
};
export type GrupoStaff = Exclude<GrupoFicha, 'gestao'>;
type Pesos = Partial<Record<AtributoFM, number>>;
/** OVR = a + b × média ponderada (pesos em %) + ajuste pessoal. */
export const FORMULA: Record<GrupoFicha, { nome: string; a: number; b: number; pesos: Pesos; apt: (typeof APTIDOES)[number] | null }> = {
  treinador: { nome: 'Treinador principal', a: -5.1, b: 6.26, apt: 'manager', pesos: { conhecimento_tactico: 14, tactico: 12, motivacao: 10, gestao: 10, avaliar_capacidade: 9, posse: 8, ataque: 7, defesa: 7, tecnico: 7, determinacao: 6, avaliar_potencial: 5, autoridade: 3, adaptabilidade: 2 } },
  adjunto: { nome: 'Treinador adjunto', a: -1.9, b: 6.01, apt: 'assistant_manager', pesos: { conhecimento_tactico: 13, avaliar_capacidade: 13, avaliar_potencial: 12, motivacao: 11, gestao: 9, tactico: 9, determinacao: 8, tecnico: 7, defesa: 6, ataque: 6, posse: 6 } },
  campo: { nome: 'Treinador de campo', a: -3.9, b: 6.31, apt: 'coach', pesos: { tactico: 12, tecnico: 11, ataque: 11, defesa: 11, posse: 11, avaliar_capacidade: 9, avaliar_potencial: 9, motivacao: 9, conhecimento_tactico: 7, gestao: 5, determinacao: 5 } },
  gr: { nome: 'Treinador de guarda-redes', a: 9.0, b: 5.12, apt: 'goalkeeping_coach', pesos: { guarda_redes: 30, motivacao: 18, gestao: 11, determinacao: 11, avaliar_capacidade: 8, avaliar_potencial: 8, posse: 7, conhecimento_tactico: 7 } },
  preparador: { nome: 'Preparador físico', a: 10.0, b: 4.99, apt: 'fitness_coach', pesos: { fisico: 36, motivacao: 27, gestao: 19, determinacao: 18 } },
  cientista: { nome: 'Cientista do desporto', a: 12.6, b: 4.84, apt: 'sports_scientist', pesos: { ciencia: 28, fisico: 18, motivacao: 17, gestao: 13, fisioterapia: 12, determinacao: 12 } },
  bolas_paradas: { nome: 'Treinador de bolas paradas', a: 12.4, b: 4.88, apt: 'set_piece_coach', pesos: { bolas_paradas: 32, tactico: 20, motivacao: 16, determinacao: 14, tecnico: 9, gestao: 9 } },
  olheiro: { nome: 'Olheiro', a: 10.9, b: 4.89, apt: 'scout', pesos: { avaliar_capacidade: 27, avaliar_potencial: 25, conhecimento_tactico: 20, determinacao: 11, avaliar_staff: 10, negociacao: 7 } },
  analista: { nome: 'Analista', a: 10.4, b: 4.97, apt: 'chief_data_analyst', pesos: { analise_dados: 36, avaliar_capacidade: 27, conhecimento_tactico: 19, determinacao: 18 } },
  fisio: { nome: 'Fisioterapeuta', a: 10.2, b: 4.83, apt: 'physio', pesos: { fisioterapia: 32, ciencia: 16, gestao: 14, motivacao: 14, determinacao: 14, avaliar_staff: 10 } },
  medico: { nome: 'Médico', a: 44.8, b: 1.97, apt: 'physio', pesos: { fisioterapia: 35, ciencia: 25, gestao: 15, determinacao: 15, motivacao: 10 } },
  formacao: { nome: 'Director da formação', a: 5.6, b: 4.87, apt: 'head_of_youth_development', pesos: { avaliar_potencial: 18, avaliar_capacidade: 15, jovens: 14, avaliar_staff: 11, conhecimento_tactico: 10, motivacao: 9, gestao: 8, determinacao: 8, negociacao: 7 } },
  dd: { nome: 'Director desportivo', a: 13.1, b: 4.64, apt: 'director_of_football', pesos: { avaliar_capacidade: 21, avaliar_potencial: 20, negociacao: 16, avaliar_staff: 15, gestao: 13, determinacao: 8, conhecimento_tactico: 7 } },
  emprestimos: { nome: 'Gestor de empréstimos', a: 8.6, b: 5.06, apt: 'loan_manager', pesos: { avaliar_capacidade: 24, avaliar_potencial: 22, gestao: 20, motivacao: 17, determinacao: 12, conhecimento_tactico: 5 } },
  gestao: { nome: 'Direcção financeira e comercial', a: 11, b: 4.85, apt: null, pesos: { negociacao: 34, analise_dados: 28, gestao: 20, determinacao: 18 } },
};

/** CA (escala do FM, 0–200) → OVR 1–100, por interpolação linear. */
export const ANCORA: { ca: number[]; ovr: number[] } = { ca: [0, 40, 60, 80, 100, 120, 140, 150, 160, 170, 180, 200], ovr: [1, 28, 40, 50, 60, 70, 80, 84, 88, 92, 95, 99] };
/** Potencial = OVR + (PA convertido − OVR) × alcance pela idade. */
export const ALCANCE_POT: { idade: number[]; f: number[] } = { idade: [30, 40, 50, 58, 65, 70], f: [0.75, 0.65, 0.5, 0.3, 0.1, 0] };
/** Mudar de função: aptidão → factor do OVR; o ajuste pessoal conta metade; a aptidão sobe com o tempo no cargo. */
export const MUDAR_CARGO = { aptidao: [1, 5, 10, 15, 20], factor: [0.55, 0.7, 0.85, 0.95, 1], ajuste: 0.5, sobe_epoca: 2 };

/** Nível 1–20 que os sistemas antigos continuam a ler = 1 + (OVR − 35) ÷ 3. */
export const NIVEL_DO_OVR = { base: 35, passo: 3 };

/** Função do FM (coluna `funcao`) → função do jogo. Os que não estão aqui (dono, presidente, director…) ficam de fora. */
export const FUNCAO_FM: Record<string, GrupoStaff> = {
  'treinador principal': 'treinador', 'treinador adjunto': 'adjunto', treinador: 'campo', 'treinador de guarda-redes': 'gr', 'preparador físico': 'preparador',
  'cientista do desporto': 'cientista', 'director de ciência do desporto': 'cientista', 'treinador de bolas paradas': 'bolas_paradas', olheiro: 'olheiro', 'olheiro-chefe': 'olheiro',
  'analista de desempenho': 'analista', 'analista de desempenho-chefe': 'analista', 'analista de recrutamento': 'analista', fisioterapeuta: 'fisio', 'fisioterapeuta-chefe': 'fisio',
  'médico': 'medico', 'médico-chefe': 'medico', 'director da formação': 'formacao', 'director desportivo': 'dd', 'director técnico': 'dd', 'gestor de empréstimos': 'emprestimos',
};
export const FUNCOES_FM_LISTA = Object.keys(FUNCAO_FM);
/** Funções por identificar: não são donos nem administração; deduz-se pela função secundária ou pela maior aptidão. */
export const FUNCAO_POR_DEDUZIR = ['desconhecida', 'unknown', ''];
export const GRUPO_DA_APTIDAO: Record<(typeof APTIDOES)[number], string> = {
  manager: 'treinador principal', assistant_manager: 'treinador adjunto', coach: 'treinador', goalkeeping_coach: 'treinador de guarda-redes', fitness_coach: 'preparador físico',
  sports_scientist: 'cientista do desporto', set_piece_coach: 'treinador de bolas paradas', scout: 'olheiro', chief_data_analyst: 'analista de desempenho', physio: 'fisioterapeuta',
  head_of_youth_development: 'director da formação', director_of_football: 'director desportivo', technical_director: 'director técnico', loan_manager: 'gestor de empréstimos',
};
/** Aptidão mínima para deduzir a função. */
export const APTIDAO_DEDUZ = 10;

/** Cargo do jogo → função. */
export const GRUPO_DO_CARGO: Record<Cargo, GrupoFicha> = {
  chefe_juvenil: 'formacao', treinador_sub21: 'treinador', treinador_sub18: 'treinador', chefe_recrutamento: 'olheiro', olheiro: 'olheiro', olheiro_jovens: 'olheiro',
  treinador_assistente: 'adjunto', coach: 'campo', treinador_gr: 'gr', preparador_fisico: 'preparador', fisioterapeuta: 'fisio', diretor_financeiro: 'gestao', diretor_comercial: 'gestao',
  analista: 'analista', medico: 'medico', cientista: 'cientista', treinador_bolas_paradas: 'bolas_paradas',
};
/** Cargos com lugar próprio para cada função (quem está no quadro alargado pode passar a titular do cargo). */
export const CARGOS_DO_GRUPO: Partial<Record<GrupoFicha, Cargo[]>> = {
  treinador: ['treinador_sub21', 'treinador_sub18'], adjunto: ['treinador_assistente'], campo: ['coach'], gr: ['treinador_gr'], preparador: ['preparador_fisico'], cientista: ['cientista'],
  bolas_paradas: ['treinador_bolas_paradas'], olheiro: ['chefe_recrutamento', 'olheiro', 'olheiro_jovens'], analista: ['analista'], fisio: ['fisioterapeuta'], medico: ['medico'], formacao: ['chefe_juvenil'],
};

const TREINO6: AtributoFM[] = ['ataque', 'defesa', 'posse', 'tactico', 'tecnico', 'fisico'];
/** Os 7 atributos antigos do treinador saem dos 22 (média, 1–20). O «desenvolvimento» é o «Treino» do jogo: a média dos seis de treino. */
export const DERIVA_TREINADOR: Record<AtributoTreinador, AtributoFM[]> = {
  tactica: ['tactico', 'conhecimento_tactico'], motivacao: ['motivacao'], desenvolvimento: TREINO6, disciplina: ['autoridade', 'determinacao'],
  adaptabilidade: ['adaptabilidade'], gestao: ['gestao'], jovens: ['jovens'],
};
/** Os atributos de cada cargo do jogo saem dos 22. Sem linha: próprios do jogo (contactos e prudência do director financeiro). */
export const DERIVA_STAFF: Partial<Record<AtributoStaff, AtributoFM[]>> = {
  conhecimento_tactico: ['conhecimento_tactico'], trabalho_jovens: ['jovens'], gestao_pessoas: ['gestao'], motivacao: ['motivacao'], flexibilidade: ['adaptabilidade'], treino: TREINO6,
  treino_area: ['ataque', 'defesa', 'posse', 'tactico'], bolas_paradas: ['bolas_paradas'], treino_gr: ['guarda_redes'], condicao_fisica: ['fisico'], prevencao_lesoes: ['ciencia', 'fisioterapia'],
  fisioterapia: ['fisioterapia'], recuperacao_lesoes: ['fisioterapia', 'ciencia'], avaliacao_potencial: ['avaliar_potencial'], avaliacao_habilidade: ['avaliar_capacidade'],
  avaliacao: ['avaliar_capacidade', 'avaliar_potencial'], scout_quantidade: ['determinacao', 'adaptabilidade'], adaptabilidade: ['adaptabilidade'], determinacao: ['determinacao'],
  disciplina: ['autoridade', 'determinacao'], negociacao: ['negociacao'], analise_financeira: ['analise_dados'], marketing: ['motivacao', 'analise_dados'], analise_dados: ['analise_dados'],
};
/** Director desportivo: os 5 atributos do jogo saem dos 22. */
export const DERIVA_DD: Record<AtributoDD, AtributoFM[]> = {
  negociacao: ['negociacao'], rede: ['avaliar_capacidade', 'analise_dados'], jovens: ['avaliar_potencial', 'jovens'], planeamento: ['gestao', 'avaliar_staff', 'determinacao'], adaptacao: ['adaptabilidade', 'conhecimento_tactico'],
};
/** Área do coach: o maior destes quatro. */
export const AREA_COACH: Record<'ataque' | 'defesa' | 'posse' | 'tactica', AtributoFM> = { ataque: 'ataque', defesa: 'defesa', posse: 'posse', tactica: 'tactico' };

/** Evolução e regressão (uma revisão no fim da época e uma pequena em Janeiro). */
export const EVOLUCAO_STAFF = {
  /** Parte do efeito da época aplicada em Janeiro (o resto no fim da época). */
  janeiro: 0.3, mes_janeiro: 1,
  /** Variação do OVR por época: [idade máxima, mínimo, máximo]. */
  idade: [[29, 1.0, 2.0], [39, 0.8, 1.6], [49, 0.4, 1.0], [57, 0, 0.5], [63, -0.3, 0.2], [69, -1.0, -0.3], [200, -1.8, -0.8]] as [number, number, number][],
  /** Margem = (POT − OVR) ÷ escala, entre 0 e o máximo. */
  margem: { escala: 15, maximo: 1.2 },
  /** Profissionalismo, ambição e determinação: até ± isto no crescimento e no declínio. */
  personalidade: 0.25,
  /** Colegas melhores e boas infraestruturas: até + isto no crescimento. */
  ambiente: { maximo: 0.2, por_ponto_colegas: 0.012, por_nivel_infra: 0.02 },
  /** Resultados face ao esperado (desempenho −8 a +8). */
  resultados: { treinador: 0.8, staff: 0.3, escala: 8 },
  /** Desemprego: depois de 12 e de 24 meses, por época. */
  desemprego: [[24, -1.0], [12, -0.5]] as [number, number][],
  /** Má fase (treinadores): despedimentos seguidos ou épocas muito abaixo do esperado. */
  ma_fase: { desempenho: -4, por_epoca: -0.6, maximo: 3, despedimento: 1, recupera: 0.5, idade_recupera: 62 },
  /** Tecto por época e casos excepcionais (fracção das pessoas). */
  limite: 3, limite_excepcional: 4, excepcional: 0.01,
  /** Ritmo próprio de cada pessoa. */
  ritmo: [0.6, 1.4] as [number, number],
  /** Declínio: quem cai primeiro e quem cai por último (peso na distribuição). */
  cai_primeiro: ['motivacao', 'adaptabilidade', 'fisico'] as AtributoFM[], cai_ultimo: ['conhecimento_tactico', 'avaliar_capacidade', 'avaliar_potencial', 'avaliar_staff', 'gestao'] as AtributoFM[],
  peso_primeiro: 2.5, peso_ultimo: 0.35,
  /** No declínio, os que caem primeiro também baixam nas funções em que não contam (pontos de atributo por ponto de OVR). */
  declinio_geral: 0.25,
  /** Notícias: entrar ou sair deste OVR, ou uma mudança destas numa época (só treinadores principais). */
  noticia: { ovr: 90, subida: 3, minimo: 78 },
};

/** Gente nova. */
export const NOVOS_STAFF = {
  /** Idade de quem entra no quadro de um clube quando alguém se reforma. */
  idade: [23, 37] as [number, number],
  /** OVR de quem entra = o da distribuição (cargo, reputação do clube, idade) + isto; tecto. */
  ovr: -3.5, ovr_maximo: 78,
  /** Ex-jogadores: OVR inicial. */
  ex_jogador: { ovr: [35, 62] as [number, number], base: 46, por_det: 0.7, por_lid: 0.6, desvio: 4, pot_extra: 4, inexperiencia: 1.5 },
  /** Quem é gerado já sem clube vale em média menos do que os empregados (senão os clubes trocavam todos no 1.º ano); só no arranque. */
  livre: { principal: -8, staff: -2 },
  /** Treinador ou membro do staff sem clube há mais de `meses`: probabilidade anual de deixar a profissão (entra gente nova no lugar). */
  sem_clube: { meses: 24, prob: 0.35 },
  /** Num mundo com dados reais, os inventados: acima de `de` cada ponto vale só isto. */
  inventado_fm27: { de: 66, por_ponto: 0.6 },
  /** Mundo inventado: acima de `de`, cada ponto da distribuição vale só isto (os nomes de topo são raros). */
  topo_gerado: { de: 78, por_ponto: 0.9 },
  /** Potencial de quem é gerado: tecto normal e a fracção dos que podem passar dele. */
  pot_normal: 89, pot_elite: { treinador: 0.03, ex_jogador: 0.006, outros: 0.0002 }, pot_elite_max: 97,
  /** Os treinadores de elite não se acumulam nem acabam: com `poucos` ou menos em actividade (POT 90+ e OVR `ovr`+) a
   *  probabilidade é a de cima; desce até `minimo` (fracção dela) quando chegam a `muitos`. */
  elite_stock: { ovr: 75, poucos: 45, muitos: 75, minimo: 0.2 },
  /** Quem nasce com potencial de elite tem carácter e ritmo a condizer: mínimos dos traços e do ritmo próprio (0–255); e chega
   *  mais feito do que os da idade dele (OVR + isto, até ao máximo). */
  elite: { traco: 16, ritmo: 200, ovr: 17, ovr_maximo: 81 },
  /** Quem deixa a profissão antes da reforma (quadro alargado): por ano, a partir desta idade; mais nos de OVR baixo. */
  sai: { idade: 40, prob: 0.055, por_ovr: 0.01, ovr: 60 },
};

/** Clubes: colegas do quadro alargado (só dados reais) e cargos novos. */
export const QUADRO = {
  /** O salário do quadro alargado já está na rubrica «Outros salários» (3% da receita): não se cobra outra vez. */
  salario_em_outros: true,
};

/** Efeitos novos (todos dentro dos limites de EFEITOS_STAFF.limite e do limite total de 15% por jogo). */
export const EFEITOS_FM = {
  /** Treino por área (ataque, defesa, posse, táctico, técnico, físico, guarda-redes): cada ponto acima da média das áreas da
   *  equipa técnica faz os atributos dessa área evoluir mais depressa (e os outros mais devagar), até ao limite. */
  foco_por_ponto: 0.03, foco_limite: 0.15,
  /** Bolas paradas (o melhor entre o especialista e o coach): fracção do rendimento por ponto acima de 10. */
  bolas_paradas: 0.0008,
  /** Análise de dados do analista: preparação do adversário, por ponto acima de 10. */
  analista: 0.001,
  /** Treinador em país novo: na primeira época perde até isto (adaptabilidade 1), a desaparecer ao fim dos dias. */
  pais_novo: 0.02, pais_novo_dias: 365,
  /** Médico e cientista somam à fisioterapia e à prevenção: peso deles face ao fisioterapeuta e ao preparador físico. */
  medico: 0.35, cientista: 0.35,
};

/** Área de treino do staff → atributos dos jogadores que evoluem com ela. */
export const FOCO_TREINO: { atr: AtributoFM; cargos: Cargo[]; ids: IdAtributo[] }[] = [
  { atr: 'ataque', cargos: ['coach', 'treinador_assistente'], ids: ['fin', 'cru', 'msb', 'rld', 'cab'] },
  { atr: 'defesa', cargos: ['coach', 'treinador_assistente'], ids: ['des', 'mar', 'pos', 'con'] },
  { atr: 'posse', cargos: ['coach', 'treinador_assistente'], ids: ['pas', 'plo', 'ptq', 'vis'] },
  { atr: 'tactico', cargos: ['coach', 'treinador_assistente'], ids: ['dec', 'ant', 'teq'] },
  { atr: 'tecnico', cargos: ['coach', 'treinador_assistente'], ids: ['tec', 'dri', 'cri'] },
  { atr: 'fisico', cargos: ['preparador_fisico', 'cientista'], ids: ['ace', 'agi', 'equ', 'imp', 'res', 'vel', 'for', 'ffn'] },
  { atr: 'guarda_redes', cargos: ['treinador_gr'], ids: ['ref', 'jae', 'cma', 'peg', 'uco', 'jpe', 'pon', 'com', 'sai', 'soc'] },
  { atr: 'bolas_paradas', cargos: ['treinador_bolas_paradas', 'coach'], ids: ['bpa', 'can', 'liv', 'pen', 'llo'] },
];

/** Quem avalia o staff dos outros: erro (meia largura do intervalo) pelo melhor «Avaliar staff» do meu clube. */
export const NEVOEIRO_STAFF = {
  ovr: { base: 7, por_ponto: 0.3, minimo: 1 }, pot: { base: 13, por_ponto: 0.5, minimo: 3 }, atributo: { base: 4, por_ponto: 0.17, minimo: 1 },
  /** Treinadores com esta reputação ou mais: OVR sempre exacto. */
  reputacao_mundial: 75,
};

/** Mercado do staff: salário = receita × peso do cargo × f(OVR), mais pela reputação e menos perto da reforma; interesse da IA. */
export const MERCADO_STAFF = {
  /** Reputação do staff: do OVR e do clube; aproxima-se do valor todos os anos. */
  reputacao: { clube: 0.45, ovr: 0.75, base: -20 },
  /** Treinador principal: parte do salário que vem do OVR (o resto é da reputação). */
  salario_ovr_treinador: 0.4,
  salario: { por_reputacao: 0.004, por_pot: 0.01, idade_desconto: 60, desconto_ano: 0.015 },
  /** Peso do potencial na escolha: clubes formadores e com pouco dinheiro olham mais para o POT. */
  peso_pot: { normal: 0.1, formador: 0.3, pobre: 0.2, reputacao_pobre: 55 },
};

/** Lista «Melhores treinadores do mundo» e procura. */
export const LISTAS_STAFF = { melhores: 50, procura: 60 };
/** Treinadores sem atributos no save (seleccionadores): atributos estimados pelo OVR; ficam assinalados. */
export const FICHEIRO_TOPO = 'staff_topo.csv';
/** Seleccionadores com CA estimado (sem ficha no save) e fora da tabela dos treinadores de topo: o OVR não passa daqui. */
export const TECTO_ESTIMADO = 89;
