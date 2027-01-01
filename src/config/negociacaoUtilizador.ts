// Negociações do utilizador (Prompt 5, A3): as regras do protótipo aprovado (ecrã de negociação do Mercado),
// agora no motor. O clube vendedor e o jogador/agente respondem na hora, ronda a ronda, com uma "tensão" que acumula.

/** Fase com o clube vendedor. */
export const NEG_CLUBE = {
  /** Piso do vendedor: nunca baixa o pedido abaixo de x × o preço pedido inicial. */
  piso: 0.92,
  /** Venda futura: cada ponto percentual oferecido ao vendedor desce o que ele exige x (10% → −4%). */
  venda_futura_por_ponto: 0.004,
  /** Opções de venda futura numa oferta (%), de 5 em 5 até 50% (18/12/2026); a soma por jogador nunca passa o limite dos
   *  direitos (50%). */
  venda_futura_opcoes: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50],
  /** Venda futura pedida por nós numa contra-proposta (01/01/2027): % máxima que o comprador aceita, pelo arquétipo (quem vive de
   *  revender aceita menos), por idade (um jovem com margem para crescer vai ser revendido; um veterano dificilmente), de 5 em 5. */
  venda_futura_comprador: {
    base: 25, minimo: 10, maximo: 50,
    arquetipo: { vendedor: -10, formador: -5, analitico: -5, comprador_estrelas: 5, magnata_impaciente: 10 } as Record<string, number>,
    jovem_idade: 23, jovem_margem: 5, jovem: -5, veterano_idade: 29, veterano: 15,
  },
  /** Pagamento: à vista ou parcelado; o vendedor exige +x por esperar. Os dois primeiros (à vista e 30% + 3 anuais) são
   *  os da IA (Prompt 6, Bloco D); os outros (18/12/2026) são só do utilizador: mais à cabeça custa menos extra. */
  parcelas: [
    { id: 'vista', nome: 'À vista', extra: 0, n: 0, dias: 0, vista: 1 },
    { id: 'parcelado', nome: 'Parcelado (30% à vista, 3 parcelas anuais)', extra: 0.05, n: 3, dias: 365, vista: 0.3 },
    { id: 'metade', nome: 'Parcelado (50% à vista, 2 parcelas anuais)', extra: 0.025, n: 2, dias: 365, vista: 0.5 },
    { id: 'semestral', nome: 'Parcelado (40% à vista, 4 parcelas semestrais)', extra: 0.03, n: 4, dias: 182, vista: 0.4 },
    { id: 'longo', nome: 'Parcelado (20% à vista, 4 parcelas anuais)', extra: 0.08, n: 4, dias: 365, vista: 0.2 },
  ],
  /** Jogador do plantel dado em troca: conta x × o valor de mercado. */
  troca_valor: 0.8,
  /** Tensão: começa em x; cada recusa soma base + falta × factor; a 100 o vendedor rompe. */
  tensao_inicial: 35,
  tensao_base: 8,
  tensao_por_falta: 120,
  /** Abaixo disto (falta relativa) a resposta é dura ("isso não é sério"). */
  falta_dura: 0.15,
  /** Contra-propostas do clube (18/12/2026), pelo arquétipo e pelo contexto; deterministas. */
  exige: {
    /** Venda futura: o vendedor pede-a quando planearDireitos a pediria a um clube da IA (10–25%); um formador ou
     *  clube-vendedor com um jovem (≤ idade) de muito potencial sobe-a até ao máximo, x pontos por cada 0,1 de potencial
     *  (potencial − OVR) / 15. Fica arredondada a 5%. */
    venda_futura_idade_jovem: 21, venda_futura_formador_por_potencial: 4, venda_futura_maximo: 50,
    /** Parcela à vista mínima quando o utilizador propõe pagar a prazo: por saúde financeira do vendedor (0 boa … 3
     *  administração); o magnata impaciente pede +x. */
    vista_minima: [0.3, 0.4, 0.5, 0.5], vista_magnata: 0.1,
    /** Troca: o vendedor só quer um jogador que entre nas contas dele — OVR ≥ média dos 18 melhores dele − x, ou jovem
     *  (≤ idade) com potencial ≥ essa média; e até à idade máxima. */
    troca_ovr_margem: 2, troca_idade_jovem: 23, troca_idade_maxima: 31,
    /** Jogador que o vendedor pede na troca (jogador + dinheiro): dos que lhe interessam, valor entre x e y × o pedido (o
     *  mais próximo de z × o pedido), nunca dos recusados nem do top 3 do utilizador. */
    troca_pedido_valor: [0.15, 0.7] as [number, number], troca_pedido_alvo: 0.35, troca_protegidos: 3,
    /** Peso de cada tipo de contra-proposta numa ronda (o sorteio é um hash do negócio e da ronda, sem estado). */
    pesos: { preco: 1, venda_futura: 0.8, vista: 0.8, troca: 0.9 },
    /** O arquétipo muda os pesos (multiplica). */
    arquetipo: {
      formador: { venda_futura: 2 }, vendedor: { venda_futura: 1.6, troca: 0.6 }, magnata_impaciente: { vista: 2, venda_futura: 0.5 },
      comprador_estrelas: { troca: 1.6, venda_futura: 0.5 }, analitico: { venda_futura: 1.3 }, tradicional: { preco: 1.3 },
    } as Record<string, Partial<Record<'preco' | 'venda_futura' | 'vista' | 'troca', number>>>,
  },
};

/** Empréstimos pedidos pelo utilizador: o clube dono exige uma parte do salário e, com opção de compra, um valor mínimo. */
export const NEG_EMPRESTIMO = {
  /** Fracção do salário que o dono exige que o clube receptor pague: base + extra se o jogador for do onze dele. */
  salario_base: 0.5,
  salario_titular: 0.3,
  /** Opção de compra aceite a partir de x × o valor de mercado. */
  opcao_minima: 1.2,
  /** Percentagens do salário que o utilizador pode propor (17/12/2026: de 10 em 10%). */
  opcoes_salario: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
  /** Duração negociável (meses, 17/12/2026): de 6 meses a 2 anos. Sem duração (IA ↔ IA), acaba no fim da época. */
  duracoes: [6, 12, 18, 24],
  /** O dono pede +x do salário por cada ano além do primeiro. */
  salario_por_ano_extra: 0.1,
  /** Obrigação de compra aceite a partir de x × o valor (o dono tem a venda garantida). */
  obrigacao_minima: 1.0,
  /** Contra-proposta do utilizador a um pedido recebido: o clube que pede aceita pagar até +x do salário que ofereceu,
   *  uma opção até x × o valor e uma obrigação até x × o valor (e só se tiver caixa para ela). */
  contra_salario_margem: 0.25,
  contra_opcao_maxima: 1.5,
  contra_obrigacao_maxima: 1.2,
  /** O dono só empresta quando lhe convém: listados, a emprestar ou excedentes do plano; senão, quem não é do onze nem
   *  titular do plano e tem até x anos (pedido do utilizador, 16/12/2026). */
  recusa_idade_maxima: 23,
};

/** Rescisão de contrato pelo utilizador (17/12/2026): o clube paga esta fracção do salário que falta até ao fim do
 *  contrato e o jogador fica livre. */
export const NEG_RESCISAO = { fraccao_salario: 1 };

/** Fase com o jogador e o agente. */
export const NEG_JOGADOR = {
  /** Papéis no plantel (prometidos no contrato), do mais ao menos importante, e o estatuto do motor de cada um. */
  papeis: ['Estrela', 'Importante', 'Rotação', 'Promessa', 'Reserva'] as const,
  estatuto: { Estrela: 'titular', Importante: 'titular', Rotação: 'rotacao', Promessa: 'promessa', Reserva: 'suplente' } as const,
  /** Papel pedido pela ordem (OVR) no plantel do comprador: < 3 Estrela, < 11 Importante, < 18 Rotação; ≤ 21 anos Promessa; senão Reserva. */
  ordem_estrela: 3, ordem_importante: 11, ordem_rotacao: 18, idade_promessa: 21,
  /** Pedidos além do salário: prémio de assinatura (× salário anual) e taxa do agente (× valor da transferência, mínimo × salário). */
  premio: 0.25,
  /** Taxa do agente (16/12/2026: era 6,5% e 0,3 × salário): nunca acima do prémio de assinatura pedido. */
  agente_fee: 0.03,
  agente_salario: 0.15,
  /** Salário pedido nas contratações (16/12/2026): referência = mercado^(1−peso) × colegas comparáveis^peso (mediana dos
   *  colegas do plantel com OVR a ± `colegas_ovr`, ou ± `colegas_ovr_largo` se houver menos de 2); × factor do papel; entre
   *  o salário actual × piso e × tecto do papel (ou `tecto_mercado` × referência, se for maior). O piso desce com o salto
   *  de projecto (reputação do nosso clube − do dele, até `salto_rep` pontos) e a ambição: de 1 + `aumento_mudanca` a
   *  1 + `aumento_mudanca` − `corte_maximo`. */
  salario: {
    peso_colegas: 0.6, colegas_ovr: 3, colegas_ovr_largo: 6,
    papel: { Estrela: 1.15, Importante: 1, Rotação: 0.9, Promessa: 0.85, Reserva: 0.8 } as Record<string, number>,
    tecto: { Estrela: 2, Importante: 1.6, Rotação: 1.35, Promessa: 1.5, Reserva: 1.2 } as Record<string, number>,
    tecto_mercado: 0.6, aumento_mudanca: 0.1, corte_maximo: 0.35, salto_rep: 40,
  },
  /** Prémio de assinatura acima do pedido compensa salário: x × (extra ÷ anos), até y × o salário pedido. */
  premio_valor: 1.2, premio_substitui: 0.25,
  /** Pontuação (1 = aceita): pesos de salário, prémio e agente; constante; tecto dos rácios de prémio e agente. */
  peso_salario: 0.6, peso_premio: 0.15, peso_agente: 0.15, constante: 0.1, tecto_extra: 1.3,
  /** Papel abaixo do pedido custa x por degrau; acima soma y. */
  papel_abaixo: 0.06, papel_acima: 0.02,
  /** Contratos acima de N anos custam x por ano a mais. */
  anos_livres: 4, anos_custo: 0.02,
  anos_opcoes: [1, 2, 3, 4, 5],
  /** Cláusula de rescisão: até x × o valor de mercado agrada (+a); acima desagrada (−b). */
  clausula_multiplo: 6, clausula_agrada: 0.03, clausula_desagrada: 0.01,
  /** Bónus por objectivos: soma até x (difíceis de cumprir). */
  bonus_max: 0.04, bonus_por_cada: 0.02, bonus_ao_chegar: 0.04,
  bonus_tipos: ['Golos', 'Jogos', 'Assistências', 'Jogos sem sofrer golos'] as const,
  bonus_modos: ['Por cada', 'Ao chegar a'] as const,
  bonus_n: [10, 15, 20, 25, 50],
  /** O agente bloqueia abaixo de x × a taxa pedida. */
  agente_minimo: 0.8,
  /** Tensão: começa em x; cada recusa soma base + (1 − pontuação) × factor. */
  tensao_inicial: 20, tensao_base: 10, tensao_por_falta: 120,
  /** Depois de uma recusa o agente cede: novo pedido = a × pedido + (1 − a) × proposta (salário) e b para o agente; nunca abaixo de x × o pedido inicial. */
  cede_salario: 0.7, cede_agente: 0.8, minimo_salario: 0.85, minimo_agente: 0.85,
  /** Contra-propostas do agente (18/12/2026): além do salário, pede outras coisas (ou mantém a posição), pelo perfil do
   *  jogador e pelo que a proposta deixa de fora; a escolha é um hash do negócio e da ronda (determinista). */
  exige: {
    /** Proposta igual à anterior (ou a subir menos de x do salário pedido): o agente mantém a posição e a tensão sobe y. */
    parado: 0.01, tensao_parado: 8,
    /** Prémio de assinatura em vez de salário: aceita o salário proposto (nunca abaixo do mínimo) se o prémio subir
     *  x × (salário que larga × anos). */
    premio_por_salario: 0.9,
    /** Bónus por objectivos: aceita baixar o salário x (fracção da diferença) se houver um bónus "por cada" de y × o
     *  salário pedido (golos para avançados e alas, assistências para médios ofensivos, jogos para os outros). */
    bonus_cede: 0.6, bonus_valor: 0.012,
    /** Cláusula de rescisão: um jogador ambicioso (ambição ≥ x) que vem para um clube com reputação abaixo de y quer uma
     *  cláusula de no máximo z × o valor de mercado; uma cláusula acima do múltiplo aceite (clausula_multiplo) leva a
     *  pedir que saia ou desça. */
    clausula_ambicao: 14, clausula_reputacao: 80, clausula_pedida: 3,
    /** Postura de cada jogador perante a cláusula (01/01/2027): `cede` (deixa-a cair, retirar ou subir), `negocia` (sobe-a
     *  até um máximo e, sem ela ou acima disso, pede mais salário) ou `firme` (não abdica). Probabilidades de base; a
     *  firmeza sobe `por_ambicao` por ponto de ambição acima de 10 e desce com o profissionalismo; ser da casa soma a ceder. */
    postura: {
      cede: 0.35, firme: 0.2, por_ambicao: 0.025, por_profissional: 0.01, da_casa: 0.15, minimo: 0.05,
      /** Até x × a cláusula pedida ninguém se opõe. */
      livre: 1.25,
      /** Máximo aceite (× a pedida): quem negocia e quem é firme. */
      sobe: [1.5, 2.5] as [number, number], sobe_firme: 1.25,
      /** Aumento de salário para abdicar da cláusula (ou a subir sem limite) e mínimo a que desce; a cada recusa cede y da diferença. */
      salario: [0.05, 0.18] as [number, number], salario_minimo: 0.03, cede_ronda: 0.4,
      /** Quem prefere não ter cláusula aceita-a por z desse aumento. */
      evita: 0.6,
    },
    /** Pesos de cada tipo de contra-proposta (multiplicados pelo que se aplica). */
    pesos: { salario: 1, premio: 0.8, bonus: 0.6, clausula: 0.7 },
  },
};

/** Ofertas recebidas pelos jogadores do utilizador: o comprador espera a resposta até N dias; depois desiste. */
export const OFERTAS_RECEBIDAS = { espera_dias: 14 };

/** Shortlist do utilizador: máximo de jogadores e observações extra por semana (cada olheiro observa x da shortlist). */
/** Shortlist (decisão do utilizador, 14/12/2026): cada jogador da lista ganha conhecimento todos os dias, de `diario[0]`%
 *  (olheiro de avaliação 1, ou sem olheiros) a `diario[1]`% (avaliação 20); cada olheiro a mais soma `por_olheiro_extra`,
 *  até ao máximo. Sem rendimentos decrescentes perto dos 100%. */
export const SHORTLIST = { maximo: 30, diario: [5, 10] as [number, number], por_olheiro_extra: 0.5 };

/** A4 — decisões do utilizador fora do mercado. */
export const RENOVACAO = {
  /** Só se renova quem tem até N anos de contrato. */
  anos_maximos: 2,
};
export const STAFF_UTILIZADOR = {
  /** Despedir um membro do staff: indemnização = x × o salário que faltava pagar. */
  indemnizacao: 0.5,
  /** Contratar staff de outro clube (21/12/2026): salário oferecido = x × o que o clube pagaria a um livre do mesmo nível;
   *  aceita com 1/(1+e^−z), z = (rep. do clube − rep. do clube actual + folga)/escala + 2 × (aumento de salário). */
  aliciar_salario: 1.15, aliciar_folga: 3, aliciar_escala: 6,
};
/** Preço dos bilhetes (multiplicador do preço base do clube): a ocupação desce com (1/preço)^elasticidade. */
export const BILHETE_UTILIZADOR = { minimo: 0.6, maximo: 1.6, passo: 0.05, elasticidade: 0.55 };
/** Obras: a caixa tem de cobrir pelo menos x do custo total para arrancar. */
export const OBRAS_UTILIZADOR = { caixa_minima: 0.25 };

/** Renovação negociada do staff e do treinador do utilizador (15/12/2026). A pessoa pede um aumento sobre o salário
 *  actual (nunca abaixo do salário de mercado do cargo) e um número de anos que depende da idade; responde ronda a ronda.
 *  `anos_por_idade`: [idade mínima, anos preferidos], do mais velho ao mais novo. */
export const RENOVACAO_STAFF = {
  aumento: 0.08,
  ruido: 0.06,
  /** Prémio de assinatura pedido: x × o salário anual pedido (16/12/2026). Conta na proposta repartido pelos anos. */
  premio: 0.15,
  anos: [1, 5] as [number, number],
  anos_por_idade: [[62, 1], [56, 2], [0, 3]] as [number, number][],
  /** Cada ano de diferença para o que prefere encarece o pedido x. */
  anos_custo: 0.04,
  /** A partir de x × o exigido faz contraproposta (cede metade da diferença); abaixo, recusa seca. */
  contra: 0.85,
  cede: 0.5,
  /** Nunca baixa o pedido abaixo de x × o pedido inicial. */
  piso: 0.9,
  /** Tensão: começa em x; cada recusa soma base + falta × factor; a `maxima` rompe e só volta a negociar após N dias. */
  tensao_inicial: 10,
  tensao_base: 12,
  tensao_por_falta: 150,
  tensao_maxima: 100,
  pausa_dias: 60,
};

/** Centro de notificações (16/12/2026): contratos (jogadores e staff) a acabar dentro de N dias pedem a renovação. */
export const NOTIF_CONTRATO_DIAS = 180;
/** Prompt 35: dias que o aviso «Mercado aberto» fica nas notificações (a simulação pára no dia da abertura). */
export const AVISO_JANELA_DIAS = 10;
