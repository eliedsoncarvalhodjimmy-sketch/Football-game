// Prompt 35: público de cada jogo, bilhetes de época e quotas de sócio. Etiquetas: [A] dado real com fonte, [C] estimativa de
// partida por confirmar (listadas no relatório). Os valores por clube (bilhetes de época, tecto e preço reais) entram por
// `financas.csv` (colunas lugares_anuais, tecto_lugares_anuais, preco_lugar_anual), ligados pelo fm_uid e só em dados privados.

export const BILHETES = {
  /** Datas (mês 1–12). Ligas de ano civil: `antes_1a_jornada` dias antes da 1.ª jornada [decisão, resultado]. */
  datas: { pedido: [6, 15], prazo: [7, 10], resultado: [7, 15], inicio_jogo: [7, 1] } as Record<'pedido' | 'prazo' | 'resultado' | 'inicio_jogo', [number, number]>,
  ano_civil: { pedido: 45, prazo: 20, resultado: 15 },
  /** Bilhete de época ao preço de referência = jogos em casa × bilhete avulso × 0,65. */
  desconto: 0.65,
  /** Média do bilhete de época da liga ao preço de referência (€). [C] o mais barato custa em média cerca de 750 €. */
  preco_liga: { ENG1: 760 } as Record<string, number>,
  /** Procura ao preço de referência: fracção do público médio que tem bilhete de época, por país (e por liga quando difere). */
  fraccao: {
    GER1: 0.55, GER2: 0.57, GER3: 0.57, // [A] 1.ª e 2.ª; 3.ª como a 2.ª [C]
    ITA: 0.5, // [A] calculado
    POR: 0.45, ESP: 0.75, ENG: 0.7, NED: 0.75, // [C]
    FRA: 0.55, SCO: 0.55, BEL: 0.55, SUI: 0.55, USA: 0.55, // [C]
    TUR: 0.45, AUT: 0.45, DEN: 0.45, NOR: 0.45, GRE: 0.45, POL: 0.45, CZE: 0.45, CRO: 0.45, JPN: 0.45, // [C]
    ARG: 0.6, BRA: 0.15, // [C]
  } as Record<string, number>,
  fraccao_padrao: 0.25, // [C]
  /** Os maiores do país com mais titulares (Portugal: os três grandes [A]). */
  grandes: { POR1: { n: 3, fraccao: 0.75 } } as Record<string, { n: number; fraccao: number }>,
  tecto: 0.8,
  /** Clube com tecto próprio e esgotado: procura ao preço de referência face aos lugares à venda. [C] */
  fila_no_tecto: 1.1,
  /** Factor do clube na procura: soma de termos (0 no ano 0) entre os limites. */
  factor: { min: 0.7, max: 1.3, ocupacao: 0.3, satisfacao: 0.004, classificacao: 0.15, classificacao_max: 0.1, subida: 0.08, descida: -0.05, europa: 0.05, contratacoes: 0.2, contratacoes_max: 0.06, fila: 0.05 },
  renovacao: { base: 0.9, satisfacao: 0.08, classificacao: 0.03, min: 0.82, max: 0.98, descida: 0.08 },
  /** Quem desiste pelo preço: parte que passa a comprar avulsos, jogos a que vai, e parte que deixa de ir de vez. */
  desistentes: { avulsos: 0.6, jogos: 0.5, perdidos: 0.4, recupera: 0.2 },
  /** Preço abusivo (acima de `limite` × o recomendado, no lugar ou na quota): parte dos adeptos afasta-se do estádio, na
   *  época em curso e nas seguintes. Sem isto, nas ligas menos sensíveis ao preço, duplicar compensava sempre. */
  abuso: { limite: 1.5, afastam: 0.3, maximo: 0.35 },
  /** Subida acima da inflação + `folga` → a satisfação cai entre `min` e `max` (a `escala` acima da folga dá o máximo). */
  satisfacao: { folga: 0.1, escala: 0.4, min: 3, max: 12, protesto: 8, descida_min: 2, descida_max: 5, descida_escala: 0.15, boa_epoca: 0.75, ma_epoca: 1.25, peso_quota: 0.5, peso_mensal: 0.5 },
  /** Quota anual por país (€/sócio, 2026). Sem valor: a fórmula do Prompt 22. [A] Portugal; [C] Brasil (sócio-torcedor). */
  quota_pais: { POR: 53, BRA: 75 } as Record<string, number>,
  /** Nome do sócio por país da liga. */
  nome_socio: { ENG: 'membro', BRA: 'sócio-torcedor' } as Record<string, string>,
  /** As quotas nunca pesam mais do que isto na receita de dia de jogo de um clube sem valor conhecido. */
  quota_max_matchday: 0.45,
  /** Ligas em que só o sócio tem desconto e prioridade no bilhete de época (texto da mensagem). */
  so_socios: ['POR', 'GER', 'ESP', 'ARG', 'BRA', 'AUT', 'SUI'],
  /** Sócios que entram ou saem durante a época: por mês, por ponto de satisfação acima ou abaixo de 55. */
  socios_mes: { por_ponto: 0.00015, max: 0.004 },
  /** Previsão: largura do intervalo pelo OVR (1–20) do director comercial. */
  previsao: { melhor: 0.04, pior: 0.15 },
  /** Preço da IA: desvio do recomendado por dono e arquétipo, com um ruído pequeno. */
  ia: { dono: { adeptos: -0.08, familia: -0.02, investimento: 0.08, bilionario: 0.02, estado: 0, multiclube: 0.05 } as Record<string, number>, arquetipo: { formador: -0.03, tradicional: -0.03, vendedor: 0.04, comprador_estrelas: 0.03, magnata_impaciente: 0.04, analitico: 0.02 } as Record<string, number>, ruido: 0.03 },
  /** Limites do que se pode escrever (múltiplos do recomendado). */
  limites: { min: 0.3, max: 4 },
  /** Hospitalidade mínima (fracção do bilhete) quando o preço de referência é conhecido. */
  hosp_min: 0.03,
};

export const PUBLICO = {
  /** Adeptos visitantes (fracção da lotação): mínimo e máximo; peso do tamanho do visitante e da distância. */
  visitantes: { min: 0.05, max: 0.1, tamanho: 0.6, distancia: 0.4, longe_km: 800, mesmo_pais_km: 300 },
  /** Variação de jogo para jogo (desvio): clubes grandes variam menos. */
  ruido: { grande: 0.012, pequeno: 0.045, cap: 60000 },
  /** Provas europeias e taças: titulares que compram (o bilhete de época não vale). */
  titulares_outras: [0.4, 0.85] as [number, number],
  /** Taça: ocupação face à média do clube na liga. Primeiras rondas contra pequenos; rondas do meio; últimas. */
  taca: { pequenos: [0.35, 0.7] as [number, number], meio: [0.65, 0.95] as [number, number], fim: [0.95, 1.1] as [number, number], rondas_fim: 2, pequeno_rep: 6 },
  continental: { acesso: 0.85, eliminatorias: 1.06 },
  amigavel: [0.15, 0.6] as [number, number],
  neutro: [0.72, 1] as [number, number],
  final_uefa: [0.94, 1] as [number, number],
  esgotado: 0.997,
  /** Ambiente: efeito do público nos golos da equipa da casa face à casa habitual (1 = o habitual). */
  ambiente: { peso: 0.05, min: 0.97, max: 1.015, porta_fechada: 0.94 },
  /** Previsão antes do jogo: meia largura do intervalo. */
  previsao: 0.05,
};
