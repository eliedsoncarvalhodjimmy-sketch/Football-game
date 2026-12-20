// Prompt 25 (substitui os parâmetros do Prompt 6B): valor de mercado parecido com o Transfermarkt.
// O modelo (src/mercado/valorModelo.ts) é um produto de factores em escala logarítmica; os coeficientes calibrados vêm de
// valorModelo.json (scripts/valor25.ts, contra o dataset público do Transfermarkt, CC0, que nunca entra no jogo).
// Aqui ficam a estrutura do modelo (grupos, nós) e os números fixos: tecto, actualização trimestral, forma, lesão, âncora.
import CALIBRADO from './valorModelo.json';

export interface ModeloValor {
  /** Nós (ln do lugar no ranking mundial) da curva de qualidade V_base, linear por troços. */
  nos_qualidade: number[];
  /** Grupos de idade [idade máxima, nome] (F_idade) e o de referência. */
  idades: [number, string][];
  idade_ref: string;
  /** Grupos (mais largos) do ajuste da elite em F_idade; '' é a referência. */
  idades_elite: [number, string][];
  /** Grupos de idade em que o potencial conta (F_potencial). */
  idades_potencial: [number, string][];
  /** Ajuste da idade pelo nível da liga (nos mesmos grupos da elite): peso 0 com força desportiva ≤ [0], 1 com ≥ [1].
   *  Nas ligas fortes, o pico (25–27) vale mais face aos jovens e aos veteranos do que no resto do mundo. */
  liga_forte: [number, number];
  /** Lugar no ranking em que o peso de "elite" de F_idade cai para metade (E = x / (x + lugar)). */
  elite_ate: number;
  /** Anos de contrato [limite, nome] (o resto é a referência). */
  contratos: [number, string][];
  /** F_clube: idade até à qual conta o efeito extra dos jovens. */
  clube_jovem_ate: number;
  /** F_visibilidade: internacionalizações para o efeito inteiro. */
  caps_ref: number;
  /** Coeficientes calibrados (ln). */
  coef: Record<string, number>;
  /** Mapa da distribuição: pares [ln do modelo, ln do valor] (quantis do modelo → quantis do real, na calibração). */
  mapa: [number, number][];
  /** Ligas sem jogadores ligados na referência: coeficiente = a + b_forca × força desportiva + b_riqueza × índice de riqueza. */
  liga_sem_dados: { a: number; b_forca: number; b_riqueza: number };
  /** Metadados da calibração (data, N, ajuste). */
  meta: Record<string, number | string>;
}

const ESTRUTURA = {
  nos_qualidade: [Math.log(20), Math.log(100), Math.log(500), Math.log(2000), Math.log(10000), Math.log(30000)].map((x) => Math.round(x * 1000) / 1000),
  idades: [[17, '≤17'], [18, '18'], [19, '19'], [20, '20'], [21, '21'], [22, '22'], [23, '23'], [24, '24'], [27, '25–27'], [28, '28'], [29, '29'], [30, '30'], [31, '31'], [32, '32'], [33, '33'], [34, '34'], [99, '35+']] as [number, string][],
  idade_ref: '25–27',
  idades_elite: [[20, '≤20'], [24, '21–24'], [27, ''], [30, '28–30'], [33, '31–33'], [99, '34+']] as [number, string][],
  idades_potencial: [[19, '≤19'], [21, '20–21'], [23, '22–23'], [25, '24–25']] as [number, string][],
  liga_forte: [55, 88] as [number, number],
  elite_ate: 200,
  contratos: [[0.5, '<0,5'], [1, '0,5–1'], [2, '1–2'], [3, '2–3']] as [number, string][],
  clube_jovem_ate: 23,
  caps_ref: 60,
};

export const MODELO_VALOR: ModeloValor = { ...ESTRUTURA, coef: {}, mapa: [], liga_sem_dados: { a: 0, b_forca: 0, b_riqueza: 0 }, meta: {}, ...(CALIBRADO as unknown as Partial<ModeloValor>) };

export const VALOR_MERCADO = {
  /** Tecto absoluto (€) e mínimo. O real já tem o Yamal a 250 M€: tecto 300 M€. */
  tecto: 300_000_000,
  minimo: 10_000,
  /** Lugar mínimo no ranking (para o ln) e escalões de reputação do clube (F_clube). */
  ranking_minimo: 1,
  escaloes_clube: { gigante: 88, grande: 78, medio: 65 },
  /** Últimos 6 meses de contrato (sem dados na calibração): × x do escalão seguinte (0,5–1 ano). */
  contrato_final: 0.8,
  /** Sem clube (livre): × x do valor com clube. */
  livre: 0.3,
  /** Ligas com factor manual (ln), por cima da calibração: a AFR1 tem plantéis gerados de OVR alto (o melhor fica
   *  perto dos 7 M€, como os melhores de África no Transfermarkt). */
  liga_manual: {} as Record<string, number>,
  /** Guarda de coerência: o produto F_clube × F_visibilidade × F_forma fica nesta faixa. O F_liga é o nível de mercado
   *  da liga e fica fora da guarda (a qualidade constante, uma liga fraca vale muito menos: 0,2× ou menos). */
  guarda_contexto: [0.7, 1.35] as [number, number],
  /** Actualização trimestral (datas: 8 de Setembro, Dezembro, Março e Junho, dia do mês e meses 0–11). */
  actualizacao: { dia: 8, meses: [8, 11, 2, 5] },
  /** Variação por actualização: normal ±8%; com gatilho até ±25%. */
  variacao_normal: 0.08,
  variacao_excepcao: 0.25,
  /** Gatilhos das excepções: lesão grave (dias de baixa que faltam), salto de OVR (pontos desde a última), mudança de
   *  escalão de clube (diferença de escalões), fim de contrato (dias), época excepcional (forma ≥ x do máximo). */
  gatilhos: { lesao_dias: 90, salto_ovr: 3, escaloes_clube: 2, fim_contrato_dias: 182, forma_excepcional: 0.9 },
  /** Banda morta: uma variação menor do que isto não mexe no valor (no Transfermarkt muitos ficam iguais). */
  /** Guarda-redes de elite (Prompt 25 §A.4: nenhum no top 75): o termo de elite do GR fica no máximo isto (ln), na
   *  calibração; com o termo da posição, no topo vale ~1/5 de um médio do mesmo lugar no ranking (no real, o melhor GR
   *  vale ~45 M€ e os melhores médios ~200 M€). Sem isto a regressão dava −0,2 (há poucos GR de elite nos dados). */
  gr_elite_max: -1.9,
  banda_morta: 0.03,
  /** Suavização: novo = alvo × x + anterior × (1 − x). */
  suavizacao: 0.6,
  /** Âncora do mercado: uma transferência (preço entre 70% e 150% do valor) puxa o valor até 15% por actualização. */
  ancora: { maximo: 0.15, faixa: [0.7, 1.5] as [number, number] },
  /** Aviso se a mediana mundial (top 1000) mudar mais do que isto numa actualização. */
  aviso_mediana: 0.06,
  /** F_forma (± maximo) pelo rendimento no trimestre: minutos face aos esperados pelo lugar no plantel, nota face à
   *  média do clube. Sem minutos num trimestre desce. */
  forma: { maximo: 0.08, minutos_esperados: [[11, 0.7], [18, 0.35], [99, 0.1]] as [number, number][], peso_minutos: 0.5, peso_nota: 0.5, escala_minutos: 0.35, escala_nota: 0.4, jogos_min: 3 },
  /** F_lesão: só lesões longas (dias de baixa que faltam na actualização): de −10% (60 dias) a −25% (180+). */
  lesao: { a_partir: 60, minimo: 0.9, maximo_dias: 180, fundo: 0.75 },
  /** Arredondamento como no mercado: [até €, passo €]. */
  arredondamento: [[1_000_000, 25_000], [5_000_000, 100_000], [20_000_000, 500_000], [50_000_000, 1_000_000], [Infinity, 5_000_000]] as [number, number][],
  /** Dinâmica esperada no top 100 por actualização (teste): sem alteração, a subir, a descer. */
  dinamica_top100: { iguais: [0.45, 0.65], sobem: [0.2, 0.35], descem: [0.08, 0.25] },
};

/** Internacionalizações (Prompt 6B): estimativa inicial quando os ficheiros não trazem o número (os jogos pela selecção
 *  somam-se no mundo das selecções, config/competicoesSelecoes.ts). */
export const SELECOES = {
  idade_minima: 17,
  /** Estimativa inicial: (idade − idade_inicio) × jogos por ano, pelo lugar no país (1.º–11.º, 12.º–23.º, 24.º–40.º). */
  estimativa: { idade_inicio: 20, por_ano: [7, 4, 1.5] as [number, number, number], lugares: [11, 23, 40] as [number, number, number], maximo: 180 },
};
