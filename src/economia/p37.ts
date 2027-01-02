// Prompt 37: números por clube dos custos fixos da época e do calendário de pagamentos (`ClubStore.p37`, N37 por clube).
//
// Duas caixas. `ClubStore.caixa` é a CAIXA AJUSTADA: a que o clube teria se tudo se recebesse e pagasse à semana. É essa que decide crise,
// atrasos, juros do descoberto, saúde, orçamentos e administração, por isso ninguém é castigado pelas datas. A CAIXA REAL (a do ecrã e a
// que paga na hora) é a ajustada + o que já se deve e ainda não se pagou − o que já se ganhou e ainda não se recebeu + o que se recebeu
// adiantado: `caixaReal = caixa + diferido`.
export const P = {
  /** Já devido e por pagar até ao fim do mês: jogadores, equipa técnica, outros salários, encargos, funcionamento, comercial. */
  AP_JOG: 0, AP_TEC: 1, AP_OUT: 2, AP_ENC: 3, AP_FUN: 4, AP_COM: 5,
  /** TV fixa: recebido na época e recebido − já ganho. */
  TV_REC: 6, TV_SALDO: 7,
  /** Patrocínios: recebido − já ganho, e o valor anual sobre o qual se adiantou a parte em curso. */
  PAT_SALDO: 8, PAT_ANO: 9,
  /** Valores anuais fixados na abertura da época: receita-base, funcionamento, comercial e marketing, outros salários, dia de jogo previsto. */
  BASE: 10, FUNC: 11, COM: 12, OUT: 13, DJ: 14,
  /** Divisão em que se fixaram (1 = primeira; 0 = ainda não). */
  NIVEL: 15,
  /** Encargos anuais dos jogadores e da equipa técnica, com a folha e o custo para que foram calculados. */
  ENC_JOG: 16, ENC_FOLHA: 17, ENC_TEC: 18, ENC_CUSTO: 19,
  /** Receita que já pagou encargos sobre a receita (Brasil, Argentina). */
  ENC_REC: 20,
  /** Prémios continentais das últimas épocas (a mais recente primeiro) e quantas há. */
  EUR: 21, EUR_N: 24,
  /** Aperto previsto pela IA (0 a 2; ver src/economia/aperto37.ts). */
  APERTO: 25,
  /** Défice anual previsto de um clube da IA, que guarda para fechar as contas antes de comprar ou fazer obras. */
  DEFICE: 26,
} as const;
export const N37 = 27;
/** Parcelas por pagar no fim do mês. */
export const A_PAGAR = [P.AP_JOG, P.AP_TEC, P.AP_OUT, P.AP_ENC, P.AP_FUN, P.AP_COM] as const;
