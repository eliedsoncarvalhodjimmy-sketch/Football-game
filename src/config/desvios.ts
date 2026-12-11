// IA dos clubes, Prompt 18 Bloco 1 (DECISIONS 283): o arquétipo com desvios, tácticas de negociação, memória entre clubes
// e estado do momento. Só números; a lógica está em src/club/desvios.ts e src/club/relacoes.ts.
import type { Arquetipo } from './arquetipos.ts';

/** Decisões em que um clube pode desviar-se do arquétipo. */
export const DECISOES = ['vender', 'comprar', 'emprestar', 'renovar', 'despedir', 'endividar', 'obras'] as const;
export type Decisao = (typeof DECISOES)[number];

/** Contextos que abrem desvios (cada um com intensidade 0–1). Sem nenhum, o clube segue o arquétipo. */
export const CONTEXTOS = ['crise', 'euforia', 'pressao', 'mudanca', 'oportunidade', 'fim_janela', 'rival', 'lesao', 'titulo'] as const;
export type Contexto = (typeof CONTEXTOS)[number];

export const NOME_CONTEXTO: Record<Contexto, string> = {
  crise: 'crise financeira ou desportiva', euforia: 'euforia (título, subida ou Europa)', pressao: 'pressão do dono ou dos adeptos',
  mudanca: 'mudança de dono ou de treinador', oportunidade: 'oportunidade rara', fim_janela: 'fim da janela', rival: 'rival a mexer-se',
  lesao: 'lesão grave de um titular', titulo: 'luta pelo título',
};

export const DESVIOS = {
  /** Fracção alvo de decisões em desvio, por arquétipo (decisão do utilizador: 10%; magnata 12%, analítico 8%). */
  alvo: { formador: 0.10, comprador_estrelas: 0.10, analitico: 0.08, magnata_impaciente: 0.12, tradicional: 0.10, vendedor: 0.10 } as Record<Arquetipo, number>,
  /** Probabilidade máxima de desvio numa decisão, mesmo com o contexto mais forte. */
  p_max: 0.85,
  /** A probabilidade sobe com a intensidade do contexto face à média do arquétipo (média móvel exponencial, peso do novo). */
  media_peso: 0.02,
  intensidade_media_inicial: 0.25,
  /** Ganho adaptativo por arquétipo (multiplica a probabilidade): após cada decisão, ganho ×= exp(passo × (alvo − desviou)).
   *  Converge para a taxa alvo quando os contextos são raros e a probabilidade bate no máximo. */
  ganho_passo: 0.03,
  ganho_min: 0.25,
  ganho_max: 12,
  /** Arquétipos com menos de x clubes nas ligas corrigem mais depressa: passo × x ÷ clubes. */
  ganho_clubes_ref: 30,
  /** Peso de cada contexto na intensidade (a intensidade é a soma ponderada, limitada a 1). */
  peso: { crise: 1, euforia: 0.8, pressao: 0.8, mudanca: 0.6, oportunidade: 1, fim_janela: 0.6, rival: 0.5, lesao: 0.9, titulo: 0.9 } as Record<Contexto, number>,
  /** Registos guardados para auditoria e imprensa (os mais antigos saem; as contagens ficam todas). */
  registos_max: 3000,
  /** Efeitos dos desvios. */
  efeito: {
    /** Vender: aceita abaixo do pedido até esta fracção dele. */
    aceitar_abaixo: 0.75,
    /** Formador: uma jóia da casa (≤ idade, potencial ≥ OVR + margem) só sai acima de x × o valor; em desvio sai por oferta excepcional. */
    joia_idade: 21, joia_margem_potencial: 10, joia_multiplo: 2.2, joia_excepcional: 1.5,
    /** Tradicional: o ídolo (≥ idade e ≥ anos no clube) não se vende; em crise (desvio) sai. */
    idolo_idade: 30, idolo_anos: 5,
    /** Comprar: o analítico não passa do pedido (lance 1,0); em desvio paga até x × o pedido. */
    lance_analitico: 1.0, lance_desvio: 1.3,
    /** Comprar: aposta contrária à idade do arquétipo (jovem para quem compra feitos; feito para o formador). */
    jovem_idade: [17, 21] as [number, number], jovem_margem_nivel: 6, feito_idade: [26, 30] as [number, number],
    /** Obras e dívida: multiplicadores do orçamento de obras e da política de dívida em desvio. */
    obras_euforia: 1.35, obras_crise: 0.6, divida_desvio: 0.15,
  },
};

/** Contextos: limiares. */
export const CONTEXTO = {
  /** Saúde financeira a partir da qual há crise (0 sã … 3 grave). */
  crise_saude: 2,
  /** Euforia: dura x dias depois de um título, subida, título continental ou apuramento europeu; decai linearmente. */
  euforia_dias: 240,
  /** Pressão: lugar abaixo do esperado (em fracção da tabela) a partir do qual conta. */
  pressao_atraso: 0.1,
  /** Pressão mínima para contar como contexto. */
  pressao_min: 0.15,
  /** Euforia de uma época acima do esperado: (avanço − x) × y, limitada a z (soma-se à de um título recente). */
  euforia_avanco: 0.1, euforia_avanco_ganho: 2, euforia_avanco_max: 0.6,
  /** Crise desportiva: lugar abaixo do esperado (fracção da tabela) a partir do qual conta. */
  crise_atraso: 0.3,
  /** Mudança de dono ou treinador: conta durante x dias. */
  mudanca_dias: 90,
  /** Oportunidade: preço ≤ x × valor (compra) ou oferta ≥ x × valor (venda). */
  pechincha: 0.7, oferta_rara: 1.4,
  /** Fim de janela: últimos x dias. */
  fim_janela_dias: 14,
  /** Rival comprou nesta janela (há menos de x dias). */
  rival_dias: 30,
  /** Lesão grave: titular indisponível mais de x dias. */
  lesao_dias: 60,
  /** Luta pelo título: até x pontos do 1.º, com pelo menos y jogos. */
  titulo_pontos: 6, titulo_jogos: 8,
};

/** Tácticas de negociação (o clube comprador). 2–3 por arquétipo; escolhe-se pelo estado do momento e pela semente. */
export const TACTICAS = ['baixa_lenta', 'forte_rapida', 'parcelas', 'ultimato', 'bluff'] as const;
export type Tactica = (typeof TACTICAS)[number];
export const NOME_TACTICA: Record<Tactica, string> = {
  baixa_lenta: 'oferta inicial baixa e subida lenta', forte_rapida: 'oferta forte e rápida para fechar', parcelas: 'preço maior em parcelas',
  ultimato: 'ultimato: uma oferta final', bluff: 'bluff com interesse noutro jogador',
};
export const TACTICAS_ARQUETIPO: Record<Arquetipo, Tactica[]> = {
  formador: ['baixa_lenta', 'parcelas'],
  comprador_estrelas: ['forte_rapida', 'bluff', 'parcelas'],
  analitico: ['baixa_lenta', 'ultimato'],
  magnata_impaciente: ['forte_rapida', 'ultimato', 'parcelas'],
  tradicional: ['baixa_lenta', 'forte_rapida'],
  vendedor: ['baixa_lenta', 'parcelas', 'bluff'],
};
export const EFEITO_TACTICA: Record<Tactica, { oferta: number; subida: number; rondas: number; lance: number }> = {
  /** oferta: multiplica a oferta inicial; subida: multiplica cada subida; rondas: somado ao máximo de rondas; lance: multiplica o lance máximo. */
  baixa_lenta: { oferta: 0.9, subida: 0.6, rondas: 2, lance: 1 },
  forte_rapida: { oferta: 1.1, subida: 1.4, rondas: -2, lance: 1.03 },
  parcelas: { oferta: 1.04, subida: 1, rondas: 0, lance: 1.05 },
  ultimato: { oferta: 1.08, subida: 1, rondas: -99, lance: 1 },
  bluff: { oferta: 0.92, subida: 0.8, rondas: 1, lance: 0.97 },
};
/** Escolha: a urgência leva às rápidas (forte_rapida, ultimato), a paciência às lentas (baixa_lenta, bluff). */
export const TACTICA_ESTADO = { rapida_urgencia: 0.5, lenta_paciencia: 0.5, ruido: 0.35 };

/** Memória entre clubes: relação −100 a 100 por par (só pares com historial). */
export const RELACOES = {
  negocio: 8, desrespeito: -6, desrespeito_fraccao: 0.6, leilao_perdido: -4, recompra_exercida: -5, rival: -30,
  /** Efeito no preço pedido: pedido × (1 − x × relação/100). */
  preco: 0.08,
  /** Efeito na boa vontade: o limiar da contra-proposta desce x × relação/100. */
  boa_vontade: 0.08,
  /** Regresso ao neutro por mês (fracção). */
  esquecimento: 0.02,
  max_pares: 20000,
};
/** Reputação como contraparte (0–100; 50 neutro): sobe com negócios cumpridos, desce com parcelas em atraso e negócios que caem. */
export const CONTRAPARTE = { inicial: 50, cumprido: 2, parcela_paga: 0.5, falha: -3, atraso: -8, preco: 0.05 };

/** Estado do momento (0–1): efeitos na agressividade, no prazo e no preço. */
export const MOMENTO = {
  /** Agressividade: oferta inicial e lance × (1 + x × urgência + y × euforia − z × paciência). */
  oferta_urgencia: 0.08, oferta_euforia: 0.05, oferta_paciencia: 0.04,
  /** Prazo: rondas máximas + round(x × paciência − y × urgência). */
  rondas_paciencia: 2, rondas_urgencia: 2,
  /** Preço que aceita (vendedor): pedido × (1 − x × pressão financeira + y × euforia). */
  preco_crise: 0.1, preco_euforia: 0.06,
};
