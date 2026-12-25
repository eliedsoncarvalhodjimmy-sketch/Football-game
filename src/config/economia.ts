// Economia do clube (Prompt 3, Bloco A). Valores em euros, escala real 1:1.
// A desigualdade entre ligas vem do índice de riqueza de cada liga (100 = Premier League).
//
//   factor de riqueza da liga = (índice / 100) ^ expoente  (cada rubrica tem o seu expoente)

/** Salário de mercado (€/ano) de um jogador, pelo OVR, idade, potencial e riqueza da liga do clube. */
export const SALARIO = {
  /** Tecto do salário fixo por jogador (€/ano) nos clubes destas ligas (17/12/2026, o utilizador: a AFR1 paga pouco,
   *  "máx 3M € fixos" por jogador; os bónus são à parte). Contratos novos, renovações e pedidos. */
  tecto_liga: { AFR1: 3_000_000 } as Record<string, number>,
  /** Salário de um jogador de OVR = ovr_referencia, 27 anos, numa liga de índice 100. */
  referencia: 16_000_000,
  ovr_referencia: 88,
  /** Cada ponto de OVR multiplica o salário por exp(isto). */
  por_ponto_ovr: 0.09,
  expoente_riqueza: 0.6,
  /** Escala salarial de cada liga, calibrada no arranque: massa salarial de mercado = alvo × receita prevista da liga.
   *  (O índice de riqueza dá a escala de partida; esta calibração corrige ligas com receitas fora da proporção.) */
  alvo_massa_receita: { nivel1: 0.58, inferiores: 0.58 },
  /** Capacidade salarial de cada clube no arranque: massa = alvo × e^N(0, desvio) × receita prevista; limites. */
  clube: { desvio: 0.12, min: 0.3, max: 3 },
  /** Ajuste anual da capacidade salarial de cada clube (mercado salarial): × (alvo × receita / massa) ^ expoente, limitado a [min, max] por época. */
  ajuste_anual: { expoente: 0.35, min: 0.92, max: 1.1 },
  /** Mínimo absoluto (€/ano). */
  minimo: 12_000,
  /** Factor por idade (pico entre 25 e 30). */
  idade: (idade: number) => (idade < 20 ? 0.45 : idade < 23 ? 0.65 : idade < 25 ? 0.85 : idade <= 30 ? 1 : idade <= 33 ? 0.85 : 0.65),
  /** Jovens (< 24) com potencial acima do OVR: +3% por ponto de diferença, até +40%. */
  potencial_por_ponto: 0.03,
  potencial_maximo: 0.4,
  /** Dispersão dos salários gerados à volta do de mercado (σ do logaritmo). */
  ruido_geracao: 0.2,
};

export const CONTRATOS = {
  /** Contratos gerados: anos restantes (inteiro uniforme). */
  anos_gerados: [1, 5] as [number, number],
  /** Renovação automática (até ao Prompt 4): anos do novo contrato. */
  anos_renovacao: [2, 4] as [number, number],
  /** Os jovens da reposição: contrato de 3 anos. */
  anos_jovens: 3,
  /** A IA renova sempre os N melhores do plantel (mesmo acima do orçamento) e nunca deixa o plantel abaixo do mínimo. */
  renovar_sempre_melhores: 16,
  plantel_minimo: 22,
  /** Acima desta idade não renova (o jogador sai). */
  idade_maxima_renovacao: 35,
  /** (A cláusula de descida passou ao ajuste salarial do Prompt 20, Bloco 2.15: ajuste_salarial.json.) */
  /** Comissão de agentes sobre transferências (Prompt 4). */
  comissao_agentes: 0.05,
};

/** Receita de TV: Prompt 20, Bloco 2 (src/config/ligas_economia.json e src/economia/ligasEconomia.ts). */

export const BILHETEIRA = {
  /** Preço médio (€) numa liga de índice 100, para um clube de reputação 100. */
  preco_base: 55,
  expoente_riqueza: 0.35,
  /** Preço × (piso + (1 − piso) × reputação / 100). */
  piso_preco_reputacao: 0.45,
  /** Ocupação base = a + b × reputação/100 + fidelidade; limitada a [min, 1]. */
  ocupacao: { a: 0.42, b: 0.45, fidelidade: 0.012, min: 0.2 },
  /** Forma: ± por ponto de diferença entre os pontos por jogo recentes e 1,4. */
  forma: 0.06,
  /** Rivalidade: + ocupação por nível de intensidade (1–3). */
  rival: 0.04,
  /** Adversário com mais 10+ de reputação: + ocupação. */
  jogo_grande: 0.08,
  /** Multiplicadores do preço por tipo de jogo. */
  preco_continental: 1.5,
  preco_taca: 0.7,
  preco_playoff: 1.2,
  /** Ocupação extra em jogos continentais e play-offs. */
  ocupacao_continental: 0.12,
};

export const COMERCIAL = {
  /** Patrocínios e comercial (€/ano) de um clube de reputação 100 numa liga de índice 100. */
  referencia: 320_000_000,
  expoente_riqueza: 0.7,
  expoente_reputacao: 4,
  /** Adeptos: factor = 0,75 + 0,25 × min(1, adeptos / referência). */
  adeptos_referencia: 2000,
  /** Mínimo (€/ano) por clube profissional. */
  minimo: 150_000,
  /** Contratos, renovações, cláusulas e bónus: Prompt 22 (`E22.comercial` em economia22.ts). */
};

export const ADEPTOS = {
  /** Dimensão (milhares): base + referência × (reputação/100)^expoente × (índice/100)^expoente_riqueza. */
  base: 3,
  referencia: 4000,
  expoente: 4,
  expoente_riqueza: 0.25,
  /** Fidelidade 1–20 gerada à volta de 10 + 4 × (reputação − 50) / 50. */
  fidelidade_desvio: 3,
};

/**
 * Adeptos activos (Prompt 13, Bloco 4; decisão do utilizador na PARAGEM 2). A base de adeptos (`adeptos`, milhares) é o
 * número total mostrado ao jogador e vem das folhas tal como está (no modo fm27 vai de centenas de milhares a 120 milhões).
 * Receitas e assistência usam os adeptos activos, uma função monótona e côncava da base:
 *   activos = base, até à referência; acima, referência × (base / referência) ^ expoente.
 * No modo gerado quase nenhum clube passa da referência (máx. ~4 milhões), por isso quase nada muda lá.
 */
export const ADEPTOS_ACTIVOS = {
  referencia: 2000,
  expoente: 0.5,
  /** Assistência: ocupação + peso × log10(procura / procura de referência), limitado a ±1; procura = activos ÷ lugares. */
  assistencia_peso: 0.05,
  procura_referencia: 10,
  /** Receita comercial dos adeptos (merchandising, quotas, patrocínios secundários), só nos clubes com as finanças das
   *  folhas: o patrocínio das folhas é só o contrato principal. € por adepto activo × (índice de riqueza / 100) ^ expoente. */
  euros_por_adepto: 10,
  expoente_riqueza: 0.5,
};

export const DESPESAS = {
  /** Staff (até ao Bloco C, onde passa a ser o salário real do staff): fracção da receita prevista. */
  staff_fraccao_receita: 0.06,
  /** Manutenção do estádio por lugar e por ano (€), × factor de riqueza (expoente 0,3). */
  manutencao_por_lugar: 40,
  /** Impostos e outros custos (fracção da receita), por país. */
  outros_por_pais: { ENG: 0.2, ESP: 0.21, GER: 0.2, ITA: 0.22, FRA: 0.24, POR: 0.2, NED: 0.2, BRA: 0.23, ARG: 0.24 } as Record<string, number>,
  outros_padrao: 0.2,
};

export const FINANCAS_INICIAIS = {
  /** Caixa inicial: fracção da receita prevista (à volta de, com ruído). */
  caixa_fraccao: 0.18,
  caixa_ruido: 0.5,
  /** Dívida bancária inicial: fracção da receita prevista, uniforme [0, max] (com probabilidade p de não ter). */
  divida_max_fraccao: 0.6,
  divida_prob_zero: 0.3,
  /** Juro anual do banco. */
  juro_banco: 0.05,
  /** Orçamentos (fracção da receita prevista). */
  orcamento_infra: 0.04,
  /** Massa salarial alvo da IA (fracção da receita prevista), abaixo do limite do fair play. */
  massa_salarial_alvo: 0.65,
  /** Orçamento salarial que o clube aguenta (25/12/2026): 1 − os outros custos correntes da última época (operação, staff, manutenção,
   *  juros, viagens... em fracção da receita corrente) − a margem para reforços e obras; nunca abaixo do mínimo. Quem arrisca o
   *  fair play aceita mais `risco`. */
  salarios_sustentaveis: { margem: 0.05, minimo: 0.42, risco: 0.07 },
  /** Orçamento de transferências: fracção da caixa acima da reserva (só o valor; usado no Prompt 4). */
  transferencias_fraccao_caixa: 0.5,
  /** Reserva de caixa: meses de despesas. */
  reserva_meses: 2,
};

/**
 * Saúde financeira (verificada todos os meses). DECISIONS 265: a dívida é de longo prazo e independente da caixa, por isso
 * o que mede a saúde é o que o clube tem de pagar por ano (serviço da dívida) e a dívida que um credor pode executar.
 * Os empréstimos do dono ficam de fora (o dono não executa o clube). Rácios sobre a receita anual prevista.
 */
export const SAUDE = {
  /** Apertado: caixa abaixo de N meses de despesas, serviço anual acima de x da receita ou dívida (sem a do dono) acima de x × receita. */
  apertado_meses: 1,
  apertado_servico: 0.2,
  apertado_divida: 1.0,
  /** Crise: caixa abaixo do descoberto tolerado, serviço anual acima de x da receita ou dívida (sem a do dono) acima de x × receita. */
  crise_servico: 0.3,
  crise_divida: 2.5,
};

/** Fair play: Prompt 20, Bloco 6 (src/config/fair_play.json: 80% para todos). */

/** Reputação: histórico guardado (épocas). */
export const HISTORICO_CLUBE = { anos: 10 };

/**
 * Custos do clube mais detalhados (24/12/2026, pedido do utilizador). Os «impostos e outros custos» (fracção da receita
 * por país, `DESPESAS.outros_por_pais`) passam a repartir-se: `operacionais` (energia, segurança, limpeza, seguros, IT,
 * marketing, eventos) e `outros_salarios` (administração, comercial, loja, museu, bilheteira); o resto paga, em média,
 * as viagens, os bónus, as multas por incidentes e o imposto sobre o lucro, que agora têm regra própria:
 * - imposto sobre o lucro da época (receitas − despesas, se positivo) a `imposto.dia` de `imposto.mes` (10 de Junho;
 *   mês 0-based), à taxa do país;
 * - viagens (equipa visitante; nos jogos em campo neutro, as duas): base nacional/internacional × país grande × riqueza ×
 *   conforto (pela receita prevista: alto, médio, baixo); com conforto baixo, quem jogou perde condição (e moral nas
 *   internacionais); imprevistos com probabilidade `imprevisto.p` (custo × 1,3–2, mais cansaço);
 * - bónus por vitória: folha salarial semanal × fracção por tipo de jogo; bónus por título: fracção da folha anual;
 * - multas por incidentes: raras (`p_base` por jogo), × `derbi` nos dérbis e clássicos, × `eliminatoria` nos jogos a
 *   eliminar; valor entre `valor` × factor de riqueza; 70% das vezes ao clube da casa.
 */
export const CUSTOS_CLUBE = {
  operacionais: 0.75, outros_salarios: 0.1,
  /** 25/12/2026: os clubes grandes têm lojas, digressões, museu, eventos e digital: os custos operacionais sobem com a receita
   *  prevista, de ×1 (até receita[0]) a ×mult (a partir de receita[1]). */
  porte: { receita: [150e6, 800e6] as [number, number], mult: 1.5 },
  imposto: { mes: 5, dia: 10, por_pais: { ENG: 0.25, ESP: 0.25, GER: 0.3, ITA: 0.24, FRA: 0.25, POR: 0.21, NED: 0.258, BRA: 0.34, ARG: 0.35, USA: 0.21, KSA: 0.2 } as Record<string, number>, padrao: 0.25 },
  viagens: {
    nacional: 45_000, internacional: 220_000, paises_grandes: ['BRA', 'USA', 'ARG', 'RUS', 'MEX', 'KSA', 'CHN'], factor_pais_grande: 2.2,
    conforto: { alto: { receita: 200e6, custo: 1.6, cond_nac: 0, cond_int: 0, moral_int: 0 }, medio: { receita: 40e6, custo: 1, cond_nac: 0, cond_int: 1, moral_int: 0 }, baixo: { receita: 0, custo: 0.6, cond_nac: 1, cond_int: 3, moral_int: 1 } },
    imprevisto: { p: 0.05, custo: [1.3, 2] as [number, number], cond: 2 },
  },
  bonus: { vitoria: { liga: 0.1, taca: 0.06, continental: 0.2, playoff: 0.15 } as Record<string, number>, titulo: { liga: 0.04, taca: 0.02, continental: 0.06 } as Record<string, number> },
  multas: { p_base: 0.006, derbi: 5, eliminatoria: 2, valor: [15_000, 250_000] as [number, number], casa: 0.7 },
};
