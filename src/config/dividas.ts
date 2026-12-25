// Dívida por contratos, renegociação e Director Financeiro (Prompt 12). Números iniciais; as interpretações estão em
// DECISIONS.md. Juros mensais em fracção (0,009 = 0,9 %/mês). Prazos em meses.

export const CREDORES = ['dono', 'banco', 'clubes', 'laboral', 'fisco', 'camara'] as const;
export type Credor = (typeof CREDORES)[number];

export interface DefCredor {
  nome: string;
  /** Juro mensal inicial [mín, máx] (o máximo para clubes em crise). */
  juro: [number, number];
  prazo_max: number;
  /** Aceitação de base (0–100) de uma renegociação, antes dos ajustes. */
  base: number;
  /** Sensibilidade à redução pedida (multiplica a penalização da redução). */
  dificuldade: number;
  /** A partir deste valor de aceitação, uma recusa vem com contraproposta. */
  limiar_contra: number;
  /** Dias até à resposta. */
  resposta: [number, number];
  /** Pesos dos ajustes da aceitação (pontos): saúde financeira por nível (saudável, apertado, crise), histórico, relação. */
  saude: [number, number, number];
  /** O que pesa mais neste credor (texto para o ecrã). */
  pesa: string;
  /** O que acontece se falhar pagamentos (texto; as consequências são aplicadas no Bloco 6). */
  falha: string;
}

/** Juro do banco pelo tamanho do clube (25/12/2026): quem tem mais receita financia-se mais barato (o primeiro escalão com
 *  receita ≥ x). Grandes ~3–5%/ano; médios ~5–8%; pequenos 8–14%. Vale nos contratos novos e nas carreiras novas. */
export const JURO_PORTE: { receita: number; factor: number }[] = [
  { receita: 500e6, factor: 0.38 }, { receita: 200e6, factor: 0.48 }, { receita: 80e6, factor: 0.6 }, { receita: 25e6, factor: 0.78 }, { receita: 0, factor: 1 },
];
export const juroPorte = (receita: number) => (JURO_PORTE.find((x) => receita >= x.receita) ?? JURO_PORTE[JURO_PORTE.length - 1]).factor;

export const DEF_CREDOR: Record<Credor, DefCredor> = {
  dono: { nome: 'Dono', juro: [0, 0.003], prazo_max: 120, base: 75, dificuldade: 0.8, limiar_contra: 30, resposta: [3, 7], saude: [0, -5, -10], pesa: 'confiança e ambição do dono', falha: 'menos injecções; pode vender o clube' },
  banco: { nome: 'Banco', juro: [0.007, 0.012], prazo_max: 180, base: 73, dificuldade: 1, limiar_contra: 20, resposta: [7, 14], saude: [0, -8, -15], pesa: 'saúde financeira, receitas, garantias e histórico', falha: 'juro de mora; penhora das receitas de TV' },
  clubes: { nome: 'Clubes e atletas', juro: [0.005, 0.010], prazo_max: 60, base: 62, dificuldade: 1, limiar_contra: 25, resposta: [7, 21], saude: [0, -6, -12], pesa: 'relação, rivalidade e necessidade do credor', falha: 'queixa; com a dívida a clubes e atletas acima de 1,5× a receita, proibição de contratar' },
  laboral: { nome: 'Acordos laborais', juro: [0.004, 0.007], prazo_max: 120, base: 45, dificuldade: 0.6, limiar_contra: 20, resposta: [10, 21], saude: [0, -5, -10], pesa: 'atrasos e moral do plantel', falha: 'greve, rescisões e sanções' },
  fisco: { nome: 'Estado (fisco)', juro: [0.003, 0.006], prazo_max: 240, base: 18, dificuldade: 1, limiar_contra: 60, resposta: [14, 21], saude: [0, -4, -8], pesa: 'cumprimento; quase só em programas especiais', falha: 'penhora e perda de pontos no licenciamento' },
  camara: { nome: 'Câmara municipal', juro: [0.002, 0.005], prazo_max: 180, base: 70, dificuldade: 1, limiar_contra: 25, resposta: [10, 21], saude: [0, -5, -10], pesa: 'eleições e relação com a cidade', falha: 'perda de apoios e do uso do estádio' },
};

/** Dívida inicial gerada por clube (fracção da receita prevista): probabilidade de existir e intervalo do valor; meses. */
export const DIVIDA_GERADA: Record<Exclude<Credor, 'dono' | 'banco'>, { prob: number; fraccao: [number, number]; meses: [number, number] }> = {
  clubes: { prob: 0.30, fraccao: [0.01, 0.05], meses: [24, 60] },
  laboral: { prob: 0.30, fraccao: [0.01, 0.04], meses: [36, 120] },
  fisco: { prob: 0.40, fraccao: [0.01, 0.05], meses: [60, 240] },
  camara: { prob: 0.20, fraccao: [0.01, 0.03], meses: [60, 180] },
};

export const GERACAO_DIVIDA = {
  /** Clube frágil à partida (dívida bancária inicial acima desta fracção da receita): mais credores e valores maiores. */
  fragil_banco: 0.35,
  fragil_prob: 1.8,
  fragil_valor: 3,
  /** Banco: prazo restante gerado (meses). */
  banco_meses: [36, 150] as [number, number],
  /** Fracção dos contratos já a meio (valor original acima do capital em falta). */
  ja_pago: [0, 0.4] as [number, number],
  /** Garantia dada ao banco na origem (probabilidade de ser a TV). */
  banco_garantia_tv: 0.5,
  /** Novos empréstimos: prazo (meses) e juro mensal do dono. */
  banco_novo_meses: 72,
  dono_novo_meses: 60,
  dono_juro: 0.0008,
  /** Recarga do mesmo contrato: um empréstimo novo até N dias depois do último junta-se a ele. */
  juntar_dias: 365,
};

/** Renegociação (Bloco 2). */
export const RENEGOCIACAO = {
  /** Redução da prestação face à actual: limites do controlo; piso acumulado face à prestação original. */
  reducao_min: 0.05,
  reducao_max: 0.40,
  piso_original: 0.60,
  /** Agravamento do juro (relativo ao juro actual): por fracção de redução, por ano acrescentado, por nível de saúde (0–2) e por renegociação anterior. */
  agrav_reducao: 0.25,
  agrav_ano: 0.008,
  agrav_saude: [0, 0.01, 0.02] as [number, number, number],
  agrav_reneg: 0.05,
  /** Aceitação: pontos por ponto percentual de redução, até 20 %; e por p.p. acima de 20 % (a penalização acelera). */
  pen_reducao: 1.0,
  pen_reducao_acima: 1.4,
  reducao_joelho: 0.20,
  /** Pontos por mês acrescentado ao prazo; por renegociação anterior; por atraso do contrato. */
  pen_mes: 0.05,
  pen_reneg: 8,
  pen_atraso: 5,
  /** Bónus: entrada (pontos por cada 10 % do capital, até 15); garantias (pontos cada). */
  entrada_por_10: 3,
  entrada_max: 15,
  garantias: { tv: 8, bilheteira: 5, estadio: 10, aval_dono: 6 } as Record<string, number>,
  /** Relação com o credor (0–20, 10 neutra): pontos por ponto acima/abaixo de 10. */
  relacao: 0.8,
  /** Reputação do gestor (0–100, 50 neutra): pontos por ponto acima de 50. */
  reputacao_gestor: 0.08,
  /** Histórico de pagamento do clube (avisos e atrasos recentes): pontos por aviso. */
  historico_aviso: 4,
  /** Pequena variação com semente (± pontos, uniforme). */
  ruido: 3,
  /** Aceitação final nunca acima disto. */
  aceitacao_max: 95,
  /** Rondas, esperas (dias) e falha de um acordo renegociado. */
  rondas: 3,
  espera_recusa: 90,
  espera_acordo: 365,
  bloqueio_falha_epocas: 2,
  falha_agrav_juro: 0.25,
  /** Contraproposta: corta a redução para esta fracção da pedida e sobe o juro (relativo). */
  contra_reducao: 0.6,
  contra_juro: 0.10,
  contra_entrada: 0.10,
  /** O pagamento final renegocia-se nos últimos N meses. */
  final_meses: 12,
  /** Carência: meses máximos só com juros. */
  carencia_max: 12,
};

/** Programa de regularização do fisco (evento raro por país). */
export const PROGRAMA_FISCO = {
  prob_ano: 0.08,
  duracao_dias: 180,
  /** Durante o programa: base da aceitação do fisco, prazo máximo e perdão de multas (fracção do capital). */
  base: 75,
  prazo_max: 240,
  perdao: 0.10,
  /** Fora de programas, a aceitação do fisco nunca passa disto (nem com o melhor director). */
  max_fora: 5,
};

/** Director Financeiro (Bloco 3): efeito do nível. "agrav" multiplica só o acréscimo de juro da renegociação. */
export const EFEITO_DIRECTOR = [
  { ate: 0, aceitacao: -10, agrav: 0.15, erro: 0.30, rapidez: 1 },
  { ate: 5, aceitacao: -5, agrav: 0.10, erro: 0.25, rapidez: 1 },
  { ate: 10, aceitacao: 0, agrav: 0, erro: 0.15, rapidez: 1 },
  { ate: 15, aceitacao: 8, agrav: -0.10, erro: 0.08, rapidez: 0.85 },
  { ate: 20, aceitacao: 15, agrav: -0.20, erro: 0.03, rapidez: 0.70 },
];
/** Contactos fortes no tipo do credor: até +5 pontos (por ponto acima de 10). */
export const CONTACTOS_DIRECTOR = { por_ponto: 0.5, max: 5, /** Negociação acima do nível do director: pontos por ponto. */ negociacao: 0.3 };

/** Conselho e delegação do Director Financeiro (Bloco 3). */
export const DIRECTOR = {
  /** Prudência: pagamento final máximo que recomenda (fracção da receita) = max − por_ponto × prudência. */
  final_max_receita: 1.5,
  final_por_ponto: 0.06,
  /** Reserva de caixa que mantém ao propor uma entrada (meses de despesa). */
  reserva_meses: 2,
  /** Maus directores pedem a mais: + x de redução por ponto de nível abaixo de 10. */
  pede_a_mais: 0.01,
  /** Delegação: o director actua quando a folga mensal projectada fica negativa (bons) ou só com a caixa negativa (maus, nível ≤ 5). */
  nivel_tardio: 5,
  /** Contraproposta: um bom director (nível ≥ 11) contrapropõe se o juro subir mais do que isto (relativo); senão aceita. */
  contra_juro_max: 0.08,
  /** Evolução anual: reputação (0–100) por ponto de taxa de acordos acima de 40 %; atributo +1 com esta probabilidade se a taxa > 60 %. */
  reputacao_por_taxa: 20,
  sobe_atributo: 0.35,
  /** Confiança da direcção (0–100): por acordo que alivia a caixa, por acordo que caduca, por pagamento final acima de 1× a receita. */
  confianca_acordo: 3,
  confianca_caducou: -15,
  confianca_final_enorme: -10,
  /** Confiança no utilizador: −x quando caduca um acordo em que ignorou um aviso grave do director. */
  confianca_utilizador_aviso: -10,
};

/** Liquidação antecipada (Bloco 4). */
export const LIQUIDACAO = {
  /** Penalização do banco: fracção do capital liquidado por ano de prazo que faltava, até ao máximo (0–3 %). */
  pen_banco_ano: 0.005,
  pen_banco_max: 0.03,
  /** O director só aconselha liquidar dívidas com juro mensal a partir disto (abaixo, compensa guardar a caixa). */
  juro_minimo: 0.004,
  /** Caixa que o director quer manter depois de liquidar (meses de despesa). */
  reserva_meses: 2,
  /** Delegação: no máximo uma liquidação por este número de dias, e só acima deste valor. */
  delegado_intervalo: 90,
  delegado_minimo: 100_000,
};

/** Carteira pessoal do Presidente (utilizador). */
export const CARTEIRA = {
  /** Salário anual por omissão e máximo, em fracção da receita prevista do clube (pago pelo clube, rubrica staff). */
  salario_omissao: 0.005,
  salario_max: 0.02,
  /** Empréstimo do Presidente ao clube: juro mensal máximo (0–0,3 %), prazo por omissão e máximo (meses). */
  juro_max: 0.003,
  meses_omissao: 60,
  meses_max: 120,
};

/** Ecrã de Finanças (Bloco 5): projecções, cenários e painel da Direcção. */
export const ECRA_FINANCAS = {
  /** Saldo projectado: dias à frente no cartão da visão geral. */
  dias_saldo: 90,
  /** Cenário "subir bilhetes": multiplicador do preço actual. */
  cenario_bilhetes: 1.10,
  /** Cenário "vender jogador": o mais valioso do plantel, por esta fracção do valor de mercado; poupa o salário dele. */
  cenario_venda: 0.9,
  /** Fôlego de caixa: acima disto mostra "mais de N meses". */
  folego_max: 36,
  /** Alerta: pagamento final a menos de N meses. */
  alerta_final_meses: 12,
};

/** Painel da Direcção (accionista de referência). */
export const DIRECCAO = {
  /** Directiva de vendas: em aperto, vender para cobrir N meses de défice projectado; em crise, N meses. */
  vendas_meses_apertado: 6,
  vendas_meses_crise: 12,
  /** Pedido de verba extra: um por época; o accionista dá até à capacidade restante (limite de 25 % da receita), e só
   *  com o clube fora de crise ou se a ambição dele for ≥ este valor. */
  verba_ambicao_crise: 14,
  /** Bloco 6, clubes da IA em crise: no máximo N jogadores postos à venda de cada vez pela directiva; os M melhores ficam. */
  ia_vendas_max: 3,
  ia_protegidos: 2,
};

/**
 * Atrasos (Bloco 6): uma prestação que deixa a caixa negativa no fim do mês (depois de o clube procurar financiamento)
 * fica em atraso. O clube paga primeiro quem castiga mais (ordem abaixo); o dono é o último. No 1.º mês em atraso o
 * credor avisa; a partir do 2.º mês seguido aplica as consequências do Bloco 1; acabam quando a caixa volta a positiva.
 */
export const ATRASOS = {
  /** Ordem de pagamento das prestações (primeiro o que castiga mais). */
  ordem: ['laboral', 'fisco', 'banco', 'clubes', 'camara', 'dono'] as Credor[],
  /** Meses seguidos em atraso até à primeira sanção (antes: só o aviso). */
  sancao_meses: 2,
  /** Banco: juro de mora (soma ao juro mensal enquanto durar) e penhora de uma fracção da receita mensal de TV (a partir do 3.º mês). */
  banco_mora: 0.002,
  banco_penhora_tv: 0.15,
  banco_penhora_meses: 3,
  /** Laboral: greve (moral do plantel −x por mês), sanção (multa, fracção do capital em atraso) e, a partir do 3.º mês,
   *  rescisão de um jogador (probabilidade por mês; nunca os 3 melhores). */
  laboral_moral: 2,
  laboral_multa: 0.02,
  laboral_rescisao: 0.3,
  laboral_rescisao_meses: 3,
  /** Fisco: penhora (meia prestação a mais por mês, até ao capital) e perda de pontos no licenciamento (uma vez por época, a partir do 6.º mês seguido: só o incumprimento prolongado; a caixa negativa já tem o seu regime de pontos). */
  fisco_penhora: 0.5,
  fisco_pontos: 3,
  fisco_pontos_meses: 6,
  /** Câmara: perda de apoios (custo mensal, fracção da receita anual) e, a partir do 4.º mês, do uso do estádio (renda de outro: fracção da bilheteira média mensal). */
  camara_apoios: 0.004,
  camara_estadio: 0.25,
  camara_estadio_meses: 4,
  /** Dono (o último a receber): a partir do 3.º mês em atraso, menos injecções (a capacidade da época cai para esta fracção) e mais vontade de vender (soma à probabilidade anual). */
  dono_injeccoes: 0.75,
  dono_meses: 3,
  dono_venda: 0.15,
};

/** Clubes da IA (Bloco 6): mandato do seu Director Financeiro por arquétipo. Fracções da receita em finalMax. */
export const MANDATO_IA: Record<string, { objectivo: 'caixa' | 'total'; reducaoMax: number; juroMax: number; finalMax: number; garantiasProibidas: ('tv' | 'bilheteira' | 'estadio' | 'aval_dono')[] }> = {
  formador: { objectivo: 'caixa', reducaoMax: 0.25, juroMax: 0.015, finalMax: 0, garantiasProibidas: ['estadio'] },
  tradicional: { objectivo: 'caixa', reducaoMax: 0.20, juroMax: 0.014, finalMax: 0, garantiasProibidas: ['estadio'] },
  analitico: { objectivo: 'total', reducaoMax: 0.30, juroMax: 0.014, finalMax: 0, garantiasProibidas: ['estadio'] },
  vendedor: { objectivo: 'caixa', reducaoMax: 0.25, juroMax: 0.015, finalMax: 0.1, garantiasProibidas: ['estadio'] },
  comprador_estrelas: { objectivo: 'caixa', reducaoMax: 0.40, juroMax: 0.020, finalMax: 0.5, garantiasProibidas: [] },
  magnata_impaciente: { objectivo: 'caixa', reducaoMax: 0.40, juroMax: 0.022, finalMax: 0.8, garantiasProibidas: [] },
};
/** Em crise (saúde 2) o mandato da IA alarga-se: redução mínima, juro extra e pagamento final mínimo (fracção da receita). */
export const MANDATO_IA_CRISE = { reducaoMax: 0.35, juroExtra: 0.003, finalMax: 0.3 };

/**
 * Campanha de angariação de fundos junto dos adeptos (clubes da IA em crise ou com a caixa negativa).
 * Participação: 30–50 % da base de adeptos (mais fiéis, mais participação). Contributo médio por participante: em geral
 * 20–35 € (lognormal à volta de 27 €), até 100 €. Nos clubes dos adeptos (modelo 50+1, sócios) cada participante dá muito
 * mais (×2, até 100 €). Uma campanha por época; uma 2.ª só em casos extremos, 90 dias depois, e mobiliza menos (60 %).
 */
export const ANGARIACAO = {
  participacao_min: 0.3,
  participacao_max: 0.5,
  participacao_ruido: 0.03,
  euros_mediana: 27,
  euros_sigma: 0.2,
  euros_min: 5,
  euros_max: 100,
  multiplicador_50_1: 2,
  /** 25/12/2026: uma campanha nunca dá mais do que isto × a receita anual (dava centenas de M€ a clubes com muitos adeptos). */
  tecto_receita: 0.15,
  intervalo_dias: 365,
  segunda_espera_dias: 90,
  segunda_factor: 0.6,
  /** Caso extremo: caixa abaixo de −10 % da receita, ou prestações já em sanções (2.º mês seguido em atraso). */
  extremo_caixa_receita: -0.1,
};

/**
 * Venda de acções em crise (IA, clubes que não são 50+1): se a crise persiste 90 dias depois da última campanha e não há
 * outra campanha possível. 1.º passo: aumento de capital com 20–49 % das acções (o que falta para repor a caixa a +10 %
 * da receita, ao preço do clube); o dono fica. Se a crise volta a persistir (ou nem 49 % chegam num caso extremo): venda
 * da totalidade a um novo dono. Uma operação por época.
 */
export const ACCOES_CRISE = {
  espera_dias: 90,
  intervalo_dias: 365,
  parcial_min: 0.2,
  parcial_max: 0.49,
  alvo_caixa_receita: 0.1,
};
