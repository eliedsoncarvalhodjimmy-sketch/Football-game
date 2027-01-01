// Balneário do clube do utilizador (18/12/2026): orientações ao treinador, queixas por falta de minutos, capitão
// (folga e bónus) e os conflitos que tudo isto pode gerar.

/** Orientações do presidente ao treinador (ficam activas até serem retiradas). O treinador aceita, aceita em parte ou
 *  recusa (como nas sugestões: capital, autoridade, conflito); o peso multiplica o valor do jogador na escolha do onze. */
export const ORIENTACOES = {
  /** "Utilizar mais" um jogador (até `max_jogadores`): peso aceite / em parte. */
  jogador: { aceita: 1.12, parcial: 1.06, max_jogadores: 3 },
  /** Apostar nos jovens (até `idade` anos). */
  jovens: { aceita: 1.06, parcial: 1.03, idade: 21 },
  /** Apostar nos jovens da academia (formados no clube, até `idade` anos). */
  academia: { aceita: 1.09, parcial: 1.045, idade: 23 },
  /** O que o treinador cumpre quando aceita (30/12/2026). Diferenças em pontos de OVR para o 11.º melhor disponível.
   *  - jogador: parte dos jogos a titular por diferença (em parte: × `parcial`); joga de início quando o que falta para essa conta chega ao
   *    `limiar` do jogo (importância baixa, normal, alta; a até `perto` pontos um jogo grande conta como normal). Se não, entra a meio.
   *  - grupo (jovens ou academia): quantos de início (menos os que já lá estão por mérito, e mais um nos jogos menores), quantos no banco e
   *    quantos entram; `margem`: a que distância do nível ainda são titulares; `potencial`: peso do que falta crescer na ordem.
   *  - `forca`: quanto passa a valer na escolha quem o treinador decidiu pôr de início; `minuto`: entram até este minuto;
   *    `antecipa`: no centro de jogo a troca é pedida estes minutos antes, porque só se faz com a bola parada. */
  aposta: {
    jogador: { quota: [[2, 0.8], [6, 0.7], [10, 0.55], [16, 0.4], [99, 0.25]] as [number, number][], parcial: 0.5, limiar: { baixa: 0.15, normal: 0.5, alta: 1 }, perto: 5 },
    grupo: { titulares: { aceita: 2, parcial: 1, ordem: 2 }, banco: { aceita: 3, parcial: 2, ordem: 3 }, entram: { aceita: 2, parcial: 1, ordem: 3 }, margem: { baixa: 24, normal: 16, alta: 7 }, potencial: 0.15 },
    max_titulares: 4, max_entram: 3, forca: 3, minuto: 65, antecipa: 5,
  },
  /** Ordens (01/01/2027): o treinador cumpre sempre. Custam como um pedido de `peso` alterações, com `conflito` por alteração.
   *  - rodar: alterações ao onze habitual (menos uma nos jogos grandes, importância acima de `ROTACAO.sempre`); onze habitual = quem mais começou
   *    nos últimos `jogos` (com menos de `jogos_minimos`, os melhores). Descansa primeiro quem tem mais OVR + `cansaco` × condição em falta +
   *    `seguidos.peso` por cada um dos últimos jogos em que começou; `mantem`: quanto vale a mais na escolha quem continua.
   *  - academia: os `grupo.*.ordem` principais jovens jogam sempre, de início ou a entrar. */
  ordem: {
    peso: 2, conflito: 4,
    rodar: { alteracoes: { normal: 6, grande: 5 }, jogos: 10, jogos_minimos: 3, cansaco: 0.3, seguidos: { jogos: 3, peso: 3 }, mantem: 1.6 },
  },
  /** Esquema táctico: aceite, joga sempre nele; em parte, entra nas opções do treinador com este bónus ao valor do plano. */
  formacao: { parcial_bonus: 0.03 },
  /** Prompt 32: poupar um jogador (peso na escolha), limitar minutos (30, 45 ou 60; em parte, mais `limite_parcial`), prioridade entre
   *  competições e política de rotação (em parte valem metade). Até `max_jogadores` jogadores poupados ou limitados de cada vez. */
  poupar: { aceita: 0.8, parcial: 0.9, max_jogadores: 4 },
  limitar: { minutos: [30, 45, 60] as number[], limite_parcial: 15, max_jogadores: 4 },
  prioridades: { campeonato: 'Campeonato', europa: 'Europa', taca: 'Taça' } as Record<string, string>,
  politicas: { pouca: 'Pouca rotação', equilibrada: 'Equilibrada', muita: 'Muita rotação' } as Record<string, string>,
  /** Alterações equivalentes (para as probabilidades e o custo): formação, prioridade e política de rotação 2, as outras 1. */
  peso: { jogador: 1, jovens: 1, academia: 1, formacao: 2, poupar: 1, limitar: 1, prioridade: 2, rotacao: 2, mais_forte: 2, rodar: 2 } as Record<string, number>,
};

/** Queixas por falta de utilização (mensais, no fecho do mês, só no clube do utilizador). */
export const QUEIXAS = {
  /** Descontentamento mínimo para se queixar ao presidente; acima de `venda` pede para ser vendido. */
  minimo: 30,
  venda: 60,
  /** Pede empréstimo em vez de venda: até esta idade, ou estatuto "promessa". */
  emprestimo_idade: 23,
  /** No máximo N queixas por mês; o mesmo jogador só volta a queixar-se depois de N dias. */
  por_mes: 2,
  intervalo_dias: 75,
  /** Sem resposta em N dias conta como ignorada. */
  prazo_dias: 14,
  /** Efeitos das respostas: descontentamento (±) e moral (±). */
  efeitos: {
    prometer: { desc: -15, moral: 1 },
    paciencia: { desc: -5, moral: -1 },
    ignorar: { desc: 10, moral: -2 },
    aceitar_saida: { desc: -20, moral: 2 },
    recusar_saida: { desc: 15, moral: -3 },
  },
  /** Promessa de minutos: verifica-se ao fim de N meses; falhada, desce a moral e sobe o descontentamento. */
  promessa_meses: 2,
  promessa_falhada: { desc: 20, moral: -3 },
  /** Recusas e ignoradas mexem na satisfação do capitão quando o jogador é titular ou influente (liderança ≥ x). */
  capitao_recusa: -4,
  lideranca_influente: 14,
};

/** Capitão: escolha automática (pontuação) e satisfação com o presidente (0–100). */
export const CAPITAO = {
  /** Pontuação: liderança × 3 + anos no clube × 2 + idade (até 32) × 0,5 + OVR × 0,3. */
  pontos: { lideranca: 3, anos_clube: 2, idade: 0.5, idade_max: 32, ovr: 0.3 },
  satisfacao_inicial: 60,
  /** Trocar o capitão: o antigo perde moral e a satisfação do novo começa aqui. */
  troca_moral: -3,
  /** Por semana, a satisfação regressa à inicial esta fracção. */
  regresso_semana: 0.05,
  /** Abaixo disto o capitão leva o descontentamento ao balneário: moral −1 do plantel (uma vez por mês). */
  crise: 25,
};

/** Folga do plantel: pedida pelo capitão ou dada pelo treinador. */
export const FOLGA = {
  /** Efeito: condição + (até 100) e moral + com esta probabilidade. */
  condicao: 10,
  moral_prob: 0.5,
  /** O capitão pede com a condição média dos 16 mais usados abaixo de `cansado`, sem jogo nos próximos `sem_jogo_dias`
   *  e sem folga há `intervalo_dias`; também depois de `vitorias` vitórias seguidas. */
  cansado: 82,
  sem_jogo_dias: 2,
  intervalo_dias: 35,
  vitorias: 4,
  /** O treinador dá ele próprio com a condição abaixo disto (sem pedido do capitão), com as mesmas regras. */
  treinador: 76,
  /** Prompt 32: a condição volta em dias; o que pede uma folga é sobretudo a fadiga acumulada média (0 é bom). */
  fadiga: { capitao: 50, treinador: 60 },
  /** Respostas: satisfação do capitão e moral do plantel. Um treinador disciplinador (disciplina ≥ x) não gosta da
   *  folga dada por cima dele: conflito +. */
  conceder: { satisfacao: 6 },
  recusar: { satisfacao: -8, moral: -1 },
  disciplina_conflito: 15,
  conflito: 2,
  prazo_dias: 2,
};

/** Bónus por jogo importante, pedido pelo capitão 2–3 dias antes. */
export const BONUS = {
  /** Importância: dérbi (rivalidade ≥ x), competição europeia, eliminatória (fora da liga), final, jogo de topo da liga
   *  (os dois nos primeiros `topo`) ou contra um adversário muito mais forte (≥ `forte` pontos). Pede com ≥ `minimo`. */
  rivalidade: 1,
  topo: 4,
  forte: 5,
  minimo: 2,
  intervalo_dias: 10,
  /** Expectativa por titular: salário semanal médio dos 16 mais bem pagos × `por_importancia[pontos]`; reservas × `reservas`. */
  por_importancia: { 2: 0.3, 3: 0.5, 4: 0.8 } as Record<number, number>,
  reservas: 0.4,
  /** Máximo que o clube pode oferecer (total para 25 jogadores): fracção da caixa positiva (mínimo `minimo_total`). */
  caixa: 0.04,
  minimo_total: 20_000,
  /** Satisfação (0–100) = 100 × min(1, (0,75 × x/ex + 0,25 × y/ey) ÷ `cheio`), cada razão até 1,5. Aceita com ≥ `aceita`. */
  peso_titulares: 0.75,
  cheio: 1.2,
  aceita: 70,
  /** Efeitos: moral do plantel (aceite; +1 a mais com satisfação ≥ `entusiasmo`), satisfação do capitão. */
  moral_aceite: 1,
  entusiasmo: 90,
  satisfacao_aceite: 5,
  /** Abaixo de `aceita`, ou recusado: moral − e satisfação −(aceita − s) ÷ 5; recusado/ignorado: −10. */
  moral_recusa: -1,
  satisfacao_recusa: -10,
};

/** Satisfação do capitão com uma proposta de bónus (puro; a UI usa-o para a barra). */
export function satisfacaoBonus(x: number, y: number, ex: number, ey: number): number {
  const r = (a: number, b: number) => Math.min(1.5, b > 0 ? Math.max(0, a) / b : 1.5);
  const s = BONUS.peso_titulares * r(x, ex) + (1 - BONUS.peso_titulares) * r(y, ey);
  return Math.round(100 * Math.min(1, s / BONUS.cheio));
}
