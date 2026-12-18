// Dívida, sanções financeiras, recuperação judicial e administração (Prompt 3, Bloco B).
// Regime de sanções definido pelo utilizador (resposta à Paragem B, 4.2). Os rácios usam a dívida efectiva:
// dívida (banco + dono + parcelas) + caixa negativa (salários e fornecedores em atraso), sobre a receita prevista.

export const DIVIDA = {
  /** Banco: juro = base + prémio por saúde (saudável, apertado, crise); prazo em anos (amortização anual = dívida / prazo). */
  juro_base: 0.05,
  premio_saude: [0, 0.02, 0.05],
  prazo_anos: 6,
  /** O banco empresta até este múltiplo da receita (dívida total), e não empresta a clubes em crise acima de metade disso. */
  limite_banco: 1.2,
  /** Empréstimo do dono: juro anual. */
  juro_dono: 0.01,
  /** Aviso: dívida a partir de 1,2× a receita. */
  aviso: 1.2,
  /** Limite de dívida (total): acima de 1,5× a receita, multa anual de 2% da receita até a dívida voltar a 1× (sem proibição
   *  de contratar desde 18/12/2026: essa só vem da insolvência ou da dívida a clubes e atletas, PROIBICAO_CONTRATAR). */
  limite_sancao: 1.5,
  saida_proibicao: 1.0,
  multa_limite: 0.02,
  /** Reserva de caixa que a IA procura manter (meses de despesa). */
  reserva_meses: 2,
  /** Excedente de caixa acima de N meses de despesa: a IA amortiza dívida bancária (fracção do excedente). */
  amortizar_acima_meses: 6,
  amortizar_fraccao: 0.5,
};

/** Recuperação judicial (pode ser pedida pelo dono): dívida acima de 2,5× a receita. */
export const RECUPERACAO = {
  divida: 2.5,
  pontos: 6,
  /** Proibição de contratar durante uma janela (a próxima a fechar). */
  /** Dívida renegociada: juro e prazo novos. */
  juro: 0.02,
  prazo_anos: 12,
  /** Só pode voltar a pedir depois de N anos. */
  intervalo_anos: 3,
};

export const ADMINISTRACAO = {
  /** Administração: dívida acima de 3,5× a receita. */
  divida: 3.5,
  pontos: 12,
  /** Dívida perdoada (fracção da bancária e das parcelas; a do dono perde-se). */
  perdao: 0.5,
  /** Caixa reposta pelo administrador/novo dono (fracção da receita). */
  caixa_nova: 0.05,
  /** Regularizado (sai de administração e da proibição de contratar): dívida ≤ x × receita e caixa ≥ 0. */
  regularizado: 1.0,
  /** Venda forçada: saem os salários mais altos até a massa ficar abaixo de x × receita (sem baixar o plantel de 22). */
  massa_alvo: 0.55,
  /** Sem mercado (até ao Prompt 4) a venda forçada não toca nos N melhores do plantel (por OVR): sairiam de graça. */
  protegidos: 11,
  /** Preço do clube em administração (novo dono): fracção da receita. */
  preco: 0.25,
};

/** Perda de pontos: caixa abaixo de −15% da receita ou mais de 2 meses de salários em atraso conta um aviso por mês; no espaço de 12 meses, o 2.º aviso tira 3 pontos e o 3.º tira 9. */
export const PONTOS_CAIXA = {
  caixa_negativa: 0.15,
  atraso_meses: 2,
  pontos: [0, 3, 9],
  janela_dias: 365,
  /** Enquanto dura a infracção, um aviso por trimestre (dias entre avisos). */
  intervalo_dias: 90,
};

/** Descoberto tolerado (decisão do utilizador depois do Prompt 14, DECISIONS 263): a caixa pode ficar negativa sem crise
 *  automática até `limite_receita` × receita prevista; nesse intervalo as prestações pagam-se (a caixa desce mais) e o
 *  negativo paga `juro_mensal`. Abaixo do limite aplicam-se as regras de crise de caixa (prestações em atraso, saúde 2,
 *  cortes, perda de pontos). O limite é o mesmo da perda de pontos (PONTOS_CAIXA.caixa_negativa). */
export const DESCOBERTO = { limite_receita: 0.15, juro_mensal: 0.01 };

/** Cortes automáticos em crise (caixa abaixo do descoberto tolerado): obras suspensas, staff a x, ajuste salarial mais rápido, renova só os N melhores. */
export const CORTES_CRISE = { staff: 0.7, ajuste_min: 0.85, renovar_melhores: 11 };

/** Fair play salarial: a massa acima do balizador da liga (ou a menos de x p.p. dele) dá aviso. */
export const FAIR_PLAY_AVISO = { perto: 0.05 };

/** Injecção de capital do dono: no máximo 25% da receita por época (capital, sem os empréstimos). */
export const INJECCAO_MAXIMA = 0.25;

/**
 * Dívida inicial das folhas (Prompt 13, Bloco 4; decisão do utilizador: os dados ficam como vêm, o motor adapta-se por
 * rácio). O total da dívida de cada clube não muda; muda a forma como o motor a reparte e serve:
 *  - o banco fica com a dívida até `banco_max_racio` × receita; o excesso é empréstimo do dono (o dono financiou o clube);
 *    nos clubes dos adeptos (sem dono que empreste) o excesso fica no banco, reestruturado;
 *  - juro por rácio: o juro do contrato bancário acima do limite desce na proporção, de modo que a conta de juros seja a de
 *    um contrato de `banco_max_racio` × receita;
 *  - prazo por rácio: o serviço anual de cada contrato não passa de `servico_max` × receita (prazo até ao máximo do credor;
 *    o que faltar fica como pagamento final);
 *  - sanções: o rácio inicial acima de `folga_referencia` é uma folga herdada que se desconta do rácio das sanções (aviso,
 *    limite, recuperação judicial e administração) e desce linearmente até zero em `folga_anos`.
 * No modo gerado a dívida inicial não passa de 0,6× a receita: nada disto actua.
 */
export const DIVIDA_INICIAL = {
  /** Prazos (decisão do utilizador depois do Prompt 14, DECISIONS 263): a dívida das folhas é o total do clube (sem dívida
   *  gerada a mais) e reparte-se pela receita. A parte que a receita paga em poucos anos — até `curto_servico` × receita por
   *  ano durante no máximo `curto_meses[1]` meses — é dívida de médio-curto prazo (clubes e atletas, acordos laborais, fisco,
   *  câmara), com prazo entre `curto_meses`. O resto é de longo prazo (banco e dono), com as regras abaixo. Uma dívida
   *  pequena fica toda a médio-curto prazo; uma grande tem as duas. */
  curto_servico: 0.08,
  curto_meses: [12, 36] as [number, number],
  banco_max_racio: 1.2,
  servico_max: 0.12,
  folga_referencia: 1.0,
  folga_anos: 10,
};

/** Injecção de capital do dono por rácio da massa salarial (Bloco 4): além dos 25 % da receita, o dono pode cobrir a massa
 *  salarial acima de `massa_alvo` × receita (clubes financiados pelo dono, como os do Estado), dentro da capacidade dele. */
export const INJECCAO_MASSA = { massa_alvo: 0.7 };

/** Proibição de contratar (18/12/2026, regra do utilizador): só com o clube insolvente (em administração) ou com a dívida a
 *  clubes e atletas (contratos do credor «Clubes e atletas» + parcelas de transferências por pagar) acima de x × a receita.
 *  Dura enquanto a causa durar: acaba assim que o clube regulariza. Trava compras, empréstimos recebidos, livres e
 *  transferências de jovens; vender e emprestar continuam. */
export const PROIBICAO_CONTRATAR = {
  divida_clubes_atletas: 1.5,
};
