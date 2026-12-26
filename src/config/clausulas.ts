// Cláusulas de rescisão (Prompt 4, Bloco A): contextuais, não universais (valores aprovados pelo utilizador).
export const CLAUSULAS = {
  /** Costume por liga: probabilidade base por contrato. */
  costume: { comum: 0.3, rara: 0.05, universal: 0.95 },
  /** Espanha (25/12/2026, aprovado pelo utilizador; antes, a 21/12, tinha sido retirada): quase todos os contratos têm
   *  cláusula (menos o `nucleo` dos principais clubes), alta (x a y × o valor), sem limite por plantel. As que o agente pede como porta de saída ficam mais baixas. */
  ligas_universal: ['ESP1', 'ESP2'], universal_multiplo: [2.5, 6] as [number, number],
  /** Principais clubes (26/12/2026, pedido do utilizador; em qualquer liga, também em Espanha): com reputação ≥ x, os
   *  titulares e os reservas imediatos (os y melhores do plantel e os z melhores guarda-redes) não têm cláusula. Quem entra
   *  nesse grupo com uma vê-a retirada, com o aumento de `recusada_salario`. Excepção: clubes com política própria (Athletic). */
  nucleo: { reputacao: 75, jogadores: 22, guarda_redes: 2 },
  /** Renovação da IA: o jogador queria uma cláusula e o clube não a deu → pede mais x de salário. */
  recusada_salario: 0.06,
  /** 21/12/2026: a cláusula obrigatória em Espanha foi retirada a pedido do utilizador; as cláusulas do CSV destas ligas
   *  (que vinham dessa obrigação) não se carregam: decide-se pelo contexto, como nas outras. */
  sem_clausula_csv: ['ESP1', 'ESP2'],
  ligas_comum: ['POR1', 'POR2', 'BRA1', 'BRA2', 'ARG1', 'MEX1', 'URU1', 'COL1', 'ECU1'],
  /** Contexto (pedido do utilizador, 21/12/2026). O agente «quer» uma cláusula para um jovem ambicioso de potencial
   *  acima do nível do clube (35 + 0,6 × reputação) ou para uma estrela acima desse nível (porta de saída); «evita»-a um
   *  jogador feito ao nível do clube ou que assina por um clube grande. */
  contexto: {
    /** Jovem: idade máxima, potencial ≥ nível + x e ambição ≥ y. */
    jovem_idade: 23, jovem_margem: 6, jovem_ambicao: 11,
    /** Estrela: OVR ≥ nível + x. */
    estrela_margem: 4,
    /** Feito: idade ≥ x e OVR ≤ nível + y. */
    feito_idade: 27, feito_margem: 2,
    /** Clube grande (reputação ≥ x): quase não aceita cláusulas (× y na probabilidade); os jogadores também não as pedem. */
    grande_reputacao: 85, grande_factor: 0.4,
    /** Probabilidade: + x quando o agente a quer; × y quando a evita. */
    quer: 0.35, evita: 0.25,
    /** Valor: um jogador-chave (um dos 3 melhores do plantel) de um clube que não é vendedor fica com x × o múltiplo
     *  (cláusula proibitiva); quem a pediu como porta de saída fica com y × o múltiplo (nunca abaixo de z × o valor). */
    chave: 1.6, saida: 0.7, minimo: 1.3,
  },
  /** Arquétipos mais abertos (formador e clube-vendedor). */
  arquetipo: { formador: 0.15, vendedor: 0.15 } as Record<string, number>,
  /** Limite por plantel (ligas com tradição: universal e comum). */
  maximo_plantel: 2,
  maximo_tradicao: 3,
  /** Valor: múltiplo do valor de mercado (mais alto para jovens de potencial alto). */
  multiplo: [1.5, 4] as [number, number],
  /** A cláusula desce x por ano de contrato cumprido (até ao mínimo do múltiplo). */
  desce_por_ano: 0.1,
};
