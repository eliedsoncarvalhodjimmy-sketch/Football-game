// Prompt 22: economia realista — adeptos em 3 camadas, sócios, lugares anuais, ocupação do estádio, camisolas e receita
// comercial por contratos. Os parâmetros por liga e a tabela macro dos países estão em ligas_economia.json
// (`economia_v22` em cada liga e `macro_v22` no topo); aqui ficam os parâmetros gerais, as âncoras dos clubes e os limites.
// Etiquetas de confiança: [A] dado oficial/imprensa, [B] estimativa derivada, [C] a confirmar (listados no relatório).

export const E22 = {
  /** Velocidades k (por ano) de cada camada: x ← x + (alvo − x)·(1 − e^(−k/12)) por mês. Sobe/desce (assimetria). */
  k: {
    nucleo: { sobe: 0.03, desce: 0.015 },
    casuais: { sobe: 0.45, desce: 0.3 },
    globais: { sobe: 0.12, desce: 0.12 },
  },
  /** Limites anuais de variação (fracção face ao início da época; Bloco 8). */
  limites: {
    nucleo: [-0.015, 0.03],
    casuais: [-0.25, 0.4],
    globais_pequeno: [-0.15, 0.6],
    globais_medio: [-0.15, 0.35],
    globais_gigante: [-0.08, 0.15],
    camisolas: [-0.35, 0.5],
    camisolas_estrela: 1.2,
    camisolas_descida: -0.5,
    comercial: [-0.2, 0.25],
    comercial_descida: -0.3,
    socios: [-0.12, 0.2],
    socios_crise: -0.2,
    /** Um evento raro (chegada de uma superestrela) pode ultrapassar o tecto do comercial uma vez em 5 anos por clube. */
    raro_anos: 5,
  },
  /** Dimensão da base de adeptos (25/12/2026, pedido do utilizador): o tamanho que o clube pode ter segue a reputação actual.
   *  Alvo = base do ano 0 × e^(declive × (reputação − reputação do ano 0)), entre `razao`; em cada fecho de época anda
   *  `k` do caminho: com 0,35, ~70% em 3 épocas e ~90% em 5 (crescer ou decair leva 3 a 5 anos). O núcleo local anda mais devagar. */
  base: { casuais: { declive: 0.045, k: 0.35 }, nucleo: { declive: 0.02, k: 0.12 }, globais: { declive: 0.05, k: 0.25 }, razao: [0.35, 4] as [number, number] },
  /** Reputação: < pequeno = clube pequeno; ≥ gigante = gigante (limites dos globais). */
  reputacao: { pequeno: 60, gigante: 88, global: 85 },
  /** Partilha inicial das camadas (fracções da base de adeptos existente): globais = a + b·((rep−r0)/(100−r0))^e. */
  camadas: { globais_a: 0.04, globais_b: 0.55, globais_r0: 50, globais_e: 1.5, globais_max: 0.62, nucleo: 0.3 },
  /** Satisfação dos adeptos (0–100): inicial, velocidade mensal, pesos do alvo, protestos/boicote/crise. */
  satisfacao: {
    inicial: 55, mensal: 0.35, forma: 40, europa: 8, preco: 30, crise: 12, administracao: 25,
    titulo: 15, titulo_europeu: 20, descida: -20, subida: 15, escandalo: -20,
    protesto: 30, boicote: 20, crise_adeptos: 10, boicote_meses: 2, boicote_assistencia: 0.8,
  },
  /** S_forma = clamp(0,5 + 0,5·(forma − forma esperada)/escala): a forma esperada vai pela ordem de reputação na liga. */
  forma: { escala: 1, esperada_min: 0.8, esperada_max: 2.2 },
  /** Prestígio S ∈ [0,1]: títulos nacionais (0,85^anos), europeus (0,90^anos) e posição média (média móvel ≈ 5 anos). */
  prestigio: { decai_nac: 0.85, decai_eur: 0.9, peso_nac: 0.35, sat_nac: 2.5, peso_eur: 0.35, sat_eur: 1.5, peso_pos: 0.3, media_pos: 0.2, eur_uel: 0.5, eur_uecl: 0.3 },
  /** Presença europeia: Champions 1, Liga Europa 0,6, Conference 0,35. */
  europa: { UCL: 1, UEL: 0.6, UECL: 0.35, CLI: 0.6, ACLE: 0.6 } as Record<string, number>,
  /** Estrelas: score de um jogador = maximo·clamp((OVR − ovr0)/amplitude, 0, 1)^expoente; o 2.º conta `segundo`.
   *  Sobe `subida` da diferença por mês (pico em 1–2 meses); depois da saída fica `retencao` do pico, que decai `decai_pico`/ano. */
  estrela: { ovr0: 84, amplitude: 8, expoente: 1.5, maximo: 0.6, segundo: 0.5, tecto: 0.667, subida: 0.7, retencao: 0.5, decai_pico: 0.1, salto_esgotado: 0.2 },
  /** Sócios: renovação 0,90 + 0,08·(satisfação−50)/50 (1 ano de atraso); adesão; quota €37·ipc/ipc_GER, mínimo €15. */
  socios: { renovacao: 0.9, renovacao_satisf: 0.08, adesao: 0.3, quota_ref: 37, quota_min: 15, pais_ref: 'GER', elasticidade_quota: 0.4, choque_descida: [0.055, 0.1], crise: 0.03, recorde_minimo: 1000,
    // [C] Sem âncora: os sócios do ano 0 não passam de 2,5× a lotação (Dortmund ≈ 2,7×, Estugarda ≈ 1,7×).
    max_capacidade: 2.5 },
  /** Lugares anuais (fracção da procura servida), tecto da capacidade, renovação extra perdida na descida, lista de espera. */
  lugares: { fraccao: 0.55, tecto: 0.8, descida: 0.08, adesao: 0.35, fila_uso: 0.4, fila_entrada: 0.3, fila_decai: 0.9 },
  /** Ocupação: factores dos jogos e calibração do ano 0 (procura = e^(a + b·z) × capacidade, z = reputação normalizada na liga). */
  ocupacao: {
    forma: [0.92, 1.06], forma_por_ponto: 0.07, adversario: [0.95, 1.2], rival: 0.05, jogo_grande: 0.08, rep_adv: 400,
    dia: { fim_de_semana: 1, sexta_segunda: 0.95, semana: 0.9, chuva: 0.95, prob_chuva: 0.15, media: 0.97 },
    importancia: { continental: 1.1, playoff: 1.2, taca: 0.85 },
    dispersao: 0.45, amostra: [0.9, 1, 1.1], minimo: 0.05, obra_capacidade: 0.92, novo_estadio: 0.06, novo_estadio_anos: 3,
    esgotado: 0.99, subida_preco: 0.08, esgotado_fraccao: 0.7, vazio: 0.55, desconto: 0.03, preco_min: 0.7,
    descida: { mediana: 0.78, desvio: 0.12, min: 0.55, max: 0.92 }, subida: [1.1, 1.25], subida_max: 1.3,
    /** Ligas sem `economia_v22`: alvo genérico. */
    generica: { ocupacao: 0.5, elasticidade: 0.5, frac_socios: 0.1 },
  },
  /** Hospitalidade: fracção da bilheteira = min + (max − min)·clamp((rep − r0)/(100 − r0)). */
  hospitalidade: { min: 0.08, max: 0.25, r0: 70 },
  /** Camisolas: royalty, quota das camisolas no retalho, preço realizado, authentic, elasticidade, sazonalidade (jan…dez). */
  camisolas: {
    /** Desempenho desta época (25/12/2026): forma acima ou abaixo do esperado soma ou tira até x às vendas do mês. */
    desempenho: 0.2,
    royalty: 0.1, quota_retalho: 0.35, preco_realizado: 0.78, authentic_peso: 0.08, authentic_extra: 45, elasticidade: 0.6, expoente_fas: 0.8,
    /** Lançamento em julho (≈25%), pré-época (jul–ago) e Natal ≈ 55% das vendas anuais. */
    sazonalidade: [0.6, 0.6, 0.6, 0.6, 0.6, 0.5, 3.0, 2.0, 0.8, 0.8, 0.8, 2.2],
    kit: [0.9, 1.15], retro_prob: 0.1, retro: [1.1, 1.25],
    forma: { titulo: 1.1, final_europeia: 1.15, titulo_europeu: 1.25, descida: [0.65, 0.8] },
    /** Peso das camadas nos "fãs activos" das camisolas. */
    peso: { nucleo: 0.3, casuais: 0.5, globais: 1 },
    base_equipamento: 0.4, base_minimo: 100_000,
    // [C] Âncora só por ordem ou sem âncora: royalties ≤ 50% do comercial do ano 0.
    royalty_max_fraccao: 0.5,
    /** [C] Clubes não globais: declive máximo (log por ponto de reputação) da base da liga e razão face ao ano 0. */
    declive_max: 0.12,
    base_razao: [0.25, 4] as [number, number],
    /** [C] Âncora "global" (camisolas pelos fãs activos): ≥ 500 mil unidades/ano ou reputação ≥ reputacao.global. */
    global_unidades: 500_000,
  },
  /** Comercial (Bloco 7): divisão do comercial calibrado (sem equipamento e royalties) e durações dos contratos. */
  comercial: {
    principal: 0.4, secundarios: 0.35, outros: 0.25, kit_max: 0.8,
    anos_principal: [3, 5], anos_secundarios: [1, 3], anos_equipamento: [5, 10],
    expoente_rep: 1.4, peso_prestigio: 0.35, expoente_tv: 0.2, ruido: 0.08,
    descida: [0.3, 0.5], descida_secundarios: 0.2, sem_europa: 0.1, champions: [0.1, 0.2], titulo: [0.05, 0.1], kit_exito: [0.05, 0.15],
    escandalo_prob: 0.005, escandalo_secundarios: 0.15, escandalo_multa: 0.5,
    aviso_meses: 12,
    /** [C] Tectos mundiais por contrato (22/12/2026: nenhum patrocínio de camisola passa de ~80 M€/ano, nem os secundários
     *  somados de ~90 M€, nem o equipamento de ~150 M€); crescem `crescimento`/ano a partir de `ano_base`. O que a
     *  calibração dá a mais vai para «outros» (hospitalidade, lugares premium, museu, digital). */
    tecto: { principal: 80e6, secundarios: 90e6, equipamento: 150e6, crescimento: 0.03, ano_base: 2026 },
    /** [C] Outras receitas comerciais (museu, tours, digital, hospitalidade): elasticidade aos fãs activos (0,5 → 1,25 a 22/12/2026,
     *  quando o excesso dos tectos dos contratos passou para aqui: segue a popularidade do clube). */
    outros_fas: 1.25,
  },
  /** Mercado de patrocínio por país (Bloco 2): choques raros e ciclos. */
  macro: { choque_prob: 0.06, choque: 0.08, choque_anos: [2, 3], peso_crescimento: 0.6, infl_tecto: 0.09, infl_base: 0.06, infl_excesso: 0.1, ipc_ref: 50000, ipc_min: 0.35, ipc_max: 1.6 },
};

/** Âncoras dos clubes (nome e aliases, país, liga; `ordem` = posição por reputação na liga quando o nome não liga).
 *  unidades: camisolas/ano; kit_base / kit_total: equipamento M€/ano; preco: preço de lista €; royalty: retalho próprio.
 *  principal / secundarios (22/12/2026): patrocínio principal (camisola, com naming quando o há) e secundários, M€/ano
 *  (valores públicos aproximados). */
export interface Ancora22 {
  id: string; nomes?: string[]; pais: string; liga: string; ordem?: number;
  unidades?: number; preco?: number; kit_base?: number; kit_total?: number; royalty?: number; socios?: number; confianca: string;
  principal?: number; secundarios?: number;
}

export const ANCORAS_22: Ancora22[] = [
  { id: 'Real Madrid', nomes: ['Real Madrid CF'], pais: 'ESP', liga: 'ESP1', ordem: 1, unidades: 3_133_000, preco: 110, kit_base: 120e6, socios: 99_781, confianca: 'A', principal: 70e6, secundarios: 75e6 },
  { id: 'Barcelona', nomes: ['FC Barcelona', 'Barça'], pais: 'ESP', liga: 'ESP1', ordem: 2, unidades: 2_940_000, preco: 110, kit_base: 125e6, royalty: 0.22, socios: 150_317, confianca: 'A', principal: 70e6, secundarios: 65e6 },
  { id: 'Atlético de Madrid', nomes: ['Atlético Madrid', 'Atletico Madrid'], pais: 'ESP', liga: 'ESP1', unidades: 600_000, confianca: 'B', principal: 40e6, secundarios: 30e6 },
  { id: 'PSG', nomes: ['Paris Saint-Germain', 'Paris SG'], pais: 'FRA', liga: 'FRA1', ordem: 1, unidades: 2_546_000, kit_total: 97e6, confianca: 'A', principal: 70e6, secundarios: 70e6 },
  { id: 'Bayern', nomes: ['FC Bayern München', 'Bayern München', 'Bayern Munich', 'FC Bayern'], pais: 'GER', liga: 'GER1', ordem: 1, unidades: 2_377_000, preco: 100, kit_total: 171e6, socios: 450_000, confianca: 'A', principal: 50e6, secundarios: 80e6 },
  { id: 'Dortmund', nomes: ['Borussia Dortmund', 'BVB'], pais: 'GER', liga: 'GER1', unidades: 650_000, preco: 100, confianca: 'B', principal: 30e6, secundarios: 40e6 },
  { id: 'Stuttgart', nomes: ['VfB Stuttgart'], pais: 'GER', liga: 'GER1', unidades: 150_000, confianca: 'A' },
  { id: 'Schalke', nomes: ['FC Schalke 04', 'Schalke 04'], pais: 'GER', liga: 'GER2', socios: 200_000, confianca: 'A' },
  { id: 'Köln', nomes: ['1. FC Köln', 'FC Köln', 'Colónia'], pais: 'GER', liga: 'GER1', socios: 160_000, confianca: 'A' },
  { id: 'Inter Miami', nomes: ['Inter Miami CF'], pais: 'USA', liga: 'USA1', ordem: 1, unidades: 2_166_000, preco: 115, confianca: 'A' },
  { id: 'Boca Juniors', nomes: ['Boca'], pais: 'ARG', liga: 'ARG1', ordem: 1, unidades: 1_933_000, socios: 315_000, confianca: 'A' },
  { id: 'River Plate', nomes: ['River'], pais: 'ARG', liga: 'ARG1', ordem: 2, unidades: 1_000_000, socios: 352_000, confianca: 'C' },
  { id: 'Manchester United', nomes: ['Man United', 'Man Utd'], pais: 'ENG', liga: 'ENG1', unidades: 1_855_000, kit_base: 105e6, confianca: 'A', principal: 70e6, secundarios: 60e6 },
  { id: 'Chelsea', pais: 'ENG', liga: 'ENG1', unidades: 1_422_000, confianca: 'A', principal: 45e6, secundarios: 50e6 },
  { id: 'Arsenal', pais: 'ENG', liga: 'ENG1', unidades: 1_100_000, kit_total: 120e6, confianca: 'B', principal: 58e6, secundarios: 50e6 },
  { id: 'Liverpool', pais: 'ENG', liga: 'ENG1', unidades: 1_100_000, kit_total: 132e6, confianca: 'B', principal: 58e6, secundarios: 60e6 },
  { id: 'Tottenham', nomes: ['Tottenham Hotspur', 'Spurs'], pais: 'ENG', liga: 'ENG1', unidades: 700_000, kit_total: 96e6, confianca: 'B', principal: 47e6, secundarios: 35e6 },
  { id: 'Inter', nomes: ['Internazionale', 'Inter Milan'], pais: 'ITA', liga: 'ITA1', unidades: 600_000, kit_total: 46e6, confianca: 'B', principal: 30e6, secundarios: 30e6 },
  { id: 'Juventus', pais: 'ITA', liga: 'ITA1', unidades: 600_000, confianca: 'B', principal: 45e6, secundarios: 40e6 },
  { id: 'Milan', nomes: ['AC Milan'], pais: 'ITA', liga: 'ITA1', unidades: 500_000, confianca: 'B', principal: 30e6, secundarios: 30e6 },
  { id: 'Flamengo', nomes: ['CR Flamengo'], pais: 'BRA', liga: 'BRA1', unidades: 1_677_000, socios: 109_000, confianca: 'A' },
  { id: 'Palmeiras', pais: 'BRA', liga: 'BRA1', unidades: 450_000, socios: 185_000, confianca: 'C' },
  { id: 'Corinthians', pais: 'BRA', liga: 'BRA1', unidades: 450_000, socios: 118_500, confianca: 'C' },
  { id: 'São Paulo', nomes: ['Sao Paulo'], pais: 'BRA', liga: 'BRA1', unidades: 450_000, socios: 48_000, confianca: 'C' },
  { id: 'Santos', pais: 'BRA', liga: 'BRA1', unidades: 400_000, socios: 58_000, confianca: 'C' },
  { id: 'Internacional', pais: 'BRA', liga: 'BRA1', socios: 116_000, confianca: 'A' },
  { id: 'Grêmio', nomes: ['Gremio'], pais: 'BRA', liga: 'BRA1', socios: 109_500, confianca: 'A' },
  { id: 'Atlético Mineiro', nomes: ['Atlético-MG', 'Atletico Mineiro'], pais: 'BRA', liga: 'BRA1', socios: 106_000, confianca: 'A' },
  { id: 'Cruzeiro', pais: 'BRA', liga: 'BRA1', socios: 85_500, confianca: 'A' },
  { id: 'Bahia', pais: 'BRA', liga: 'BRA1', socios: 75_000, confianca: 'A' },
  { id: 'Vasco da Gama', nomes: ['Vasco'], pais: 'BRA', liga: 'BRA1', socios: 68_000, confianca: 'A' },
  { id: 'Botafogo', pais: 'BRA', liga: 'BRA1', socios: 53_000, confianca: 'A' },
  { id: 'Vitória', nomes: ['Vitoria'], pais: 'BRA', liga: 'BRA1', socios: 43_000, confianca: 'A' },
  { id: 'Fortaleza', pais: 'BRA', liga: 'BRA1', socios: 40_000, confianca: 'A' },
  { id: 'Fluminense', pais: 'BRA', liga: 'BRA1', socios: 39_000, confianca: 'A' },
  { id: 'Al-Nassr', nomes: ['Al Nassr'], pais: 'KSA', liga: 'KSA1', ordem: 1, unidades: 1_281_000, confianca: 'A' },
  { id: 'Al-Hilal', nomes: ['Al Hilal'], pais: 'KSA', liga: 'KSA1', ordem: 2, unidades: 600_000, confianca: 'C' },
  { id: 'Al-Ittihad', nomes: ['Al Ittihad'], pais: 'KSA', liga: 'KSA1', unidades: 300_000, confianca: 'C' },
  { id: 'Benfica', nomes: ['SL Benfica'], pais: 'POR', liga: 'POR1', ordem: 1, unidades: 350_000, preco: 100, kit_base: 11.1e6, socios: 440_000, confianca: 'B' },
  { id: 'Sporting', nomes: ['Sporting CP', 'Sporting Clube de Portugal'], pais: 'POR', liga: 'POR1', unidades: 180_000, kit_base: 4.6e6, socios: 200_000, confianca: 'B' },
  { id: 'FC Porto', nomes: ['Porto'], pais: 'POR', liga: 'POR1', unidades: 170_000, kit_base: 6.9e6, socios: 185_767, confianca: 'B' },
  { id: 'Ajax', nomes: ['AFC Ajax'], pais: 'NED', liga: 'NED1', ordem: 1, unidades: 300_000, kit_base: 30e6, socios: 150_000, confianca: 'B' },
  { id: 'Celtic', pais: 'SCO', liga: 'SCO1', ordem: 1, unidades: 350_000, kit_base: 10e6, royalty: 0.3, confianca: 'C' },
  { id: 'Rangers', pais: 'SCO', liga: 'SCO1', ordem: 2, unidades: 250_000, confianca: 'C' },
  { id: 'Galatasaray', pais: 'TUR', liga: 'TUR1', unidades: 400_000, confianca: 'C' },
  { id: 'Fenerbahçe', nomes: ['Fenerbahce'], pais: 'TUR', liga: 'TUR1', unidades: 350_000, confianca: 'C' },
  { id: 'Beşiktaş', nomes: ['Besiktas'], pais: 'TUR', liga: 'TUR1', unidades: 300_000, kit_total: 34e6, confianca: 'C' },
  { id: 'América', nomes: ['Club América', 'America'], pais: 'MEX', liga: 'MEX1', unidades: 500_000, confianca: 'C' },
  { id: 'Guadalajara', nomes: ['Chivas', 'CD Guadalajara'], pais: 'MEX', liga: 'MEX1', unidades: 500_000, confianca: 'C' },
  { id: 'Cruz Azul', pais: 'MEX', liga: 'MEX1', unidades: 400_000, confianca: 'C' },
];

/** Choques macro do calendário (Bloco 2 e 7): crescimento real especial por ano e choque nas renovações de patrocínio. */
export const CHOQUES_22 = {
  crescimento: { KSA: { 2027: 0.079 }, UAE: { 2027: 0.077 } } as Record<string, Record<number, number>>,
  renovacao: { KSA: { 2026: -0.15, 2027: -0.08 }, UAE: { 2026: -0.15, 2027: -0.08 } } as Record<string, Record<number, number>>,
};

/** País do jogo (club.pais) → país da tabela macro. */
export const PAIS_MACRO: Record<string, string> = { ENG: 'GBR', SCO: 'GBR', WAL: 'GBR', NIR: 'GBR' };
