// Prompt 23, secção 1: estádio como objecto concreto. Valores "gerado" / [C] a calibrar (relatório
// docs/relatorios/infraestruturas_p23.md). O que o utilizador editar à mão (editor, estadios.csv) tem prioridade.

export const PROPRIEDADES = ['proprio', 'municipal', 'partilhado', 'terceiros'] as const;
export type Propriedade = (typeof PROPRIEDADES)[number];
export const RELVADOS = ['natural', 'hibrido', 'sintetico'] as const;
export type Relvado = (typeof RELVADOS)[number];

export const ESTADIO = {
  /** Índice de custo de construção do país: clamp((PIB per capita / referência)^expoente) (não a riqueza do clube). */
  custo_pais: { pib_ref: 55_000, expoente: 0.5, min: 0.35, max: 1.25 },
  /** € por lugar de um estádio novo num país de índice 1 (€8 000–15 000 nos países de custo alto). */
  custo_por_lugar: 11_000,
  /** Extras de um estádio novo (terreno, acessos, infra-estruturas): fracção do custo dos lugares. */
  extras_novo: 0.2,
  /** Custo de reposição de um estádio existente: lugares × custo/lugar × país × (base + (1 − base)·(nível/10)^exp). */
  reposicao: { base: 0.12, expoente: 1.5 },
  /** Manutenção necessária (fracção do custo de reposição por ano; 1,5–2,5%: 1,5% mantém o custo total das despesas de
   *  estádio perto do modelo anterior, 40 €/lugar + nível). Os estádios municipais pagam renda e não manutenção. */
  manutencao: 0.015,
  /** Desgaste anual do estado (pontos): base entre min e max (sobe com a idade), +extra × falta de manutenção. */
  desgaste: { min: 1.5, max: 3, idade_max: 60, extra_sem_manutencao: 6 },
  /** Estado inicial (gerado): 95 − anos desde a obra × taxa ± ruído, entre min e max. */
  estado_inicial: { topo: 95, por_ano: 0.6, ruido: 6, min: 35, max: 98 },
  /** Idade inicial (gerada): log-normal (mediana, desvio) e limites; reforma nos últimos 5–20 anos com probabilidade. */
  idade: { mediana: 40, desvio: 0.6, min: 2, max: 110, reforma_prob: 0.65, reforma: [5, 20] as [number, number] },
  /** Efeitos do estado: abaixo de `limiar` a ocupação e a hospitalidade caem até −max (estado 0). */
  efeito_estado: { limiar: 60, ocupacao_max: 0.12, hospitalidade_max: 0.3 },
  /** Pista de atletismo: ambiente (ocupação percebida) × (1 − x). Relvado: estado do relvado no motor (natural 1). */
  pista_ambiente: 0.03,
  relvado: { natural: 1, hibrido: 1.04, sintetico: 0.97 } as Record<Relvado, number>,
  /** Hospitalidade (% da capacidade) gerada: min + (max − min)·(rep/100)^2. O peso na receita é o do Prompt 22 (HOSP). */
  hospitalidade: { min: 0.01, max: 0.07 },
  /** Nível derivado 1–10 (resumo; as regras usam os dados): pesos de capacidade relativa à liga, estado, idade,
   *  hospitalidade e categoria UEFA. Capacidade relativa = capacidade / (cap_ref × média da liga), limitada a 1. */
  nivel: { capacidade: 0.35, estado: 0.25, idade: 0.15, hospitalidade: 0.15, uefa: 0.1, cap_ref: 2, idade_ref: 60 },
  /** Categoria UEFA pela lotação (lugares sentados): 4 ≥ 8 000, 3 ≥ 4 500, 2 ≥ 1 500, senão 1 [B]; estado < 50 desce uma. */
  uefa: { cat4: 8000, cat3: 4500, cat2: 1500, estado_min: 50 },
  /** Probabilidade (gerado) de estádio municipal/público por liga (país); omissão `outros`. [C] */
  municipal: { ITA: 0.85, FRA: 0.7, ESP: 0.3, POR: 0.2, GER: 0.4, ENG: 0.05, SCO: 0.05, NED: 0.3, BEL: 0.5, BRA: 0.2, ARG: 0.05, USA: 0.5, JPN: 0.8, KOR: 0.9, KSA: 0.95, UAE: 0.9, MEX: 0.3, AFR: 0.8, TUR: 0.5, outros: 0.5 } as Record<string, number>,
  /** Renda anual de um estádio municipal: fracção da receita de bilheteira prevista. [C] */
  renda_municipal: 0.08,
  /** Naming rights (gerado): probabilidade por liga para reputação ≥ rep_min; valor = base × (rep/80)^exp × índice do país. [C] */
  naming: { prob: { ENG: 0.5, GER: 0.7, USA: 0.8, NED: 0.4, JPN: 0.5, AUT: 0.6, SUI: 0.5, outros: 0.15 } as Record<string, number>, rep_min: 55, base: 3_000_000, expoente: 4, max: 30_000_000 },
  /** Pista de atletismo (gerado): probabilidade por liga. Relvado híbrido (rep ≥ rep_hibrido) e sintético por liga. [C] */
  pista: { ITA: 0.3, GER: 0.05, ENG: 0.01, outros: 0.12 } as Record<string, number>,
  rep_hibrido: 70, prob_hibrido: 0.7,
  sintetico: { NOR: 0.5, SUI: 0.2, NED: 0.15, SCO: 0.1, outros: 0.03 } as Record<string, number>,
  /** Redução de capacidade (fechar sectores): ocupação < limiar durante N épocas; fecha até `fraccao`, nunca abaixo
   *  da capacidade mínima da licença; a manutenção baixa na mesma proporção. */
  reduzir: { ocupacao: 0.5, epocas: 3, fraccao: 0.15, prob: 0.15, min_lugares: 5000, folga_licenca: 1.2 },
  /** Vantagem de casa (motor rápido e 2D): × (1 + peso × (factor do relvado − ref) − pista). Pequeno: ±1–2% nos golos
   *  esperados da casa; centrado no estádio típico (natural, estado ~70) para não mexer na calibração. */
  vantagem_casa: { peso: 0.25, ref: 0.97, pista: 0.005, min: 0.97, max: 1.03 },
};
