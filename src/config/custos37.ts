// Prompt 37: custos realistas e calendário de pagamentos. Todos os números da regra (em euros) estão aqui.
// Referências, época 2024/25 (operacionais + manutenção + viagens, em % da receita): clubes ingleses 26–35%, Benfica 34%, Real Madrid 34%
// (2025/26, com basquetebol); média dos clubes da UEFA 36%. Pessoal administrativo: na Bundesliga leva a massa salarial de 33,6% para 41,4%.

export const CUSTOS37 = {
  /** Custo anual de funcionamento em fracção da receita-base, por pontos (interpola entre eles). */
  funcionamento: [[30e6, 0.12], [200e6, 0.17], [400e6, 0.13], [700e6, 0.11]] as [number, number][],
  /** De uma época para a outra, o funcionamento e os outros salários sobem e descem no máximo isto (com descida de divisão, `despromocao`). */
  limites: { subida: 0.15, descida: 0.10, despromocao: 0.35 },
  /** Dia de jogo em casa: € por espectador e por lugar (× factor de riqueza do país) e fracção da hospitalidade desse jogo. */
  dia_de_jogo: { espectador: 10, lugar: 1.5, hospitalidade: 0.25, uefa: 1.3, derbi: 1.25, fora_da_primeira: 0.7 },
  /** Fracção da receita comercial prevista no início da época. */
  comercial: 0.15,
  /** Pessoal administrativo, comercial e de loja (com os encargos dele), em fracção da receita-base: 1.ª divisão e outras. */
  outros_salarios: { primeira: 0.08, outras: 0.07 },
  /** Épocas com prémios continentais que entram na média da receita-base. */
  epocas_europa: 3,
  /** Gravações de antes: parte da diferença para a regra antiga, a partir de 1 de Julho seguinte. */
  passos: [0.6, 0.8, 1],
} as const;

/** Regra antiga (até ao Prompt 36), em percentagem de cada receita: só conta nas gravações de antes, enquanto os custos novos não entram por
 *  inteiro. */
export const CUSTOS_ANTIGOS = {
  /** Fracção de cada receita, por país, e como se repartia. */
  por_pais: { ENG: 0.2, ESP: 0.21, GER: 0.2, ITA: 0.22, FRA: 0.24, POR: 0.2, NED: 0.2, BRA: 0.23, ARG: 0.24 } as Record<string, number>,
  padrao: 0.2,
  operacionais: 0.75, outros_salarios: 0.1,
  /** Clubes grandes: de ×1 (receita prevista até receita[0]) a ×mult (a partir de receita[1]). */
  porte: { receita: [150e6, 800e6] as [number, number], mult: 1.5 },
  /** Outros custos de pessoal, em fracção da receita prevista. */
  pessoal: 0.027,
};

/** Encargos sociais pagos pelo clube por cima do salário anual de cada pessoa. `tecto`: salário até ao qual se paga a `taxa`; por cima paga-se
 *  `acima`. `base`: fracção do salário que conta. */
export interface TaxaEncargos { taxa: number; tecto?: number; acima?: number; base?: number }
const UK: TaxaEncargos = { taxa: 0.15 };
export const ENCARGOS = {
  por_pais: {
    ENG: UK, SCO: UK, WAL: UK,
    FRA: { taxa: 0.28 },
    ESP: { taxa: 0.32, tecto: 61_200, acima: 0.01 }, // a confirmar: acima do tecto
    ITA: { taxa: 0.24, tecto: 122_000, acima: 0.01 },
    GER: { taxa: 0.21, tecto: 90_000, acima: 0 }, // a confirmar: tecto médio
    POR: { taxa: 0.2375 },
    NED: { taxa: 0.20, tecto: 80_000, acima: 0 }, // a confirmar
    USA: { taxa: 0.0765, tecto: 184_000, acima: 0.0145 }, // a confirmar
    KSA: { taxa: 0.02 }, // a confirmar
  } as Record<string, TaxaEncargos>,
  /** Jogadores com regra própria (Portugal: a taxa conta sobre 1/5 do salário). */
  jogadores: { POR: { taxa: 0.223, base: 0.2 } } as Record<string, TaxaEncargos>,
  /** Resto da Europa e do mundo (a confirmar). */
  resto: { taxa: 0.20, tecto: 90_000, acima: 0 } as TaxaEncargos,
  /** Países que cobram sobre a receita, e não sobre os salários: taxa e rubricas que contam. */
  sobre_receita: {
    BRA: { taxa: 0.05, rubricas: ['tv', 'bilheteira', 'comercial', 'premios', 'outras', 'bilhetes_epoca', 'quotas', 'hospitalidade'] },
    ARG: { taxa: 0.075, rubricas: ['bilheteira', 'bilhetes_epoca', 'hospitalidade', 'tv', 'comercial', 'transferencias', 'venda_futura'] }, // a confirmar: em disputa nos tribunais
  } as Record<string, { taxa: number; rubricas: readonly string[] }>,
} as const;

/** Datas dos pagamentos [mês 1–12, dia]. Salários, equipa técnica, outros salários, encargos, funcionamento e comercial: último dia do mês. */
export const CALENDARIO_PAGAMENTOS = {
  tv: [[9, 5], [12, 5], [3, 5], [6, 5]] as [number, number][],
  /** Mês da parte que fecha a época, por calendário. */
  tv_fecho: { ago_mai: 6, ano_civil: 12 },
  patrocinios: [[1, 2], [7, 1]] as [number, number][],
  /** A 1 de Julho acerta-se o que o ano anterior pagou a mais ou a menos (o ano não tem 52 semanas certas). */
  patrocinios_acerto: 7,
} as const;

/** Próximos pagamentos e aviso do director financeiro. */
export const PREVISAO37 = { dias: 90, /** Aviso: caixa prevista abaixo destes meses de salários. */ aviso_meses_salarios: 1, /** Dia do mês em que o director olha para a previsão. */ dia_aviso: 1 } as const;

/** A IA antecipa a falta de dinheiro: défice anual previsto a partir do qual conta (fracção da receita), anos que a caixa e o crédito
 *  aguentam (abaixo do 1.º = grave; abaixo do 2.º = aperto), a saúde com que planeia em cada caso e quantos jogadores põe à venda por mês. */
export const APERTO37 = { /** Parte do défice anual previsto que a IA guarda antes de comprar ou fazer obras. */ reserva: 1, /** Parte das vendas da época passada com que conta este ano. */ conta_vendas: 0.5, defice_minimo: 0.03, anos: [1.5, 3] as [number, number], saude: [0, 1, 2], venda_mes: [0, 1, 3], /** No caso grave, oferece x vezes mais jogadores por semana de janela. */ oferecer: 2, plantel_minimo: 22, protegidos: 5 } as const;
