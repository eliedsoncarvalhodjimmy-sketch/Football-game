// Prompt 18, Bloco 2: tempo de jogo dos jogadores, sobretudo sub-21 (necessidade, expectativa, défice).
// Fracções de minutos: 1 = todos os minutos possíveis do mês (≈ 4 jogos completos).

export const MINUTOS = {
  /** Minutos de um titular habitual por mês (a mesma referência da evolução). */
  referencia_mes: 330,
  /** 25/12/2026: minutos de um mês cheio para as promessas do contrato; um mês em que a equipa jogou menos de `mes_com_jogos`
   *  minutos (férias) não conta, nem o mês de quem esteve lesionado (regressou há menos de `lesao_conta` dias). */
  referencia_contrato: 380, mes_com_jogos: 180, lesao_conta: 25,
  /** Necessidade (fracção desejada) por idade; jovens de potencial alto até aos 23; a ambição soma x por ponto acima de 10. */
  necessidade: { sub21: 0.85, ate23: 0.65, ate23_potencial: 0.8, ate27: 0.55, ate31: 0.45, veterano: 0.3 },
  potencial_alto: 8,
  necessidade_ambicao: 0.01,
  /** Expectativa no clube pelo lugar no plano; ajustes para os sub-21 (treinador que aposta em jovens, arquétipo). */
  expectativa: { titular: 0.85, profundidade: 0.35, sem_lugar: 0.1 },
  expectativa_jovens_treinador: 0.015,
  expectativa_arquetipo: { formador: 0.1, comprador_estrelas: -0.08, analitico: 0.03, magnata_impaciente: -0.05, tradicional: 0, vendedor: 0.05 } as Record<string, number>,
  /** Expectativa num destino: OVR face ao titular mais fraco da posição (pontos) → fracção. */
  destino: { titular_margem: -1, rotacao_margem: -5, titular: 0.8, rotacao: 0.45, banco: 0.15 },
  /** Mistura da expectativa com a realidade (minutos do mês fechado) nos meses com jogos. */
  peso_realidade: 0.5,
  /** Défice (0–3): acumula a falta de minutos mês a mês (com esquecimento); contrato a acabar agrava. */
  defice_esquecimento: 0.75,
  defice_contrato: 1.2,
  defice_max: 3,
  /** Défice a partir do qual a moral desce 1 por mês e a partir do qual o jovem pede saída (ou empréstimo). */
  defice_moral: 1.2,
  defice_pede_saida: 1.8,
  /** Sem minutos: fracção do mês abaixo de x conta como mês sem jogar (para os avisos ao utilizador). */
  sem_minutos: 0.15,
  aviso_meses: 3,
  /** Decisão do jogador: peso dos minutos × (1 + x × (necessidade − 0,5) ÷ 0,35); profissionalismo soma y por ponto. */
  peso_jovem: 2,
  peso_profissionalismo: 0.03,
  /** Condição: necessidade ≥ x e expectativa no destino < y (e abaixo da actual) → recusa, mesmo com mais salário. */
  condicao_necessidade: 0.75,
  condicao_destino: 0.3,
  /** Empréstimo: o jogador decide; o salário não muda, a ligação e o prestígio pesam menos (é temporário). */
  emprestimo_ligacao: 0.3,
  emprestimo_prestigio: 0.5,
  emprestimo_projecto: 0.5,
  /** Os grandes (reputação ≥ x) emprestam também os sub-21 de potencial sem lugar de titular que esperam < y dos minutos. */
  grande_reputacao: 70,
  emprestar_expectativa: 0.4,
  /** …dos que têm lugar de profundidade no plano, só esta fracção (escolha fixa por jogador e época). */
  emprestar_profundidade: 0.5,
  /** Escolha do destino do empréstimo (pontos): expectativa de minutos, força da liga, treinador que aposta em jovens. */
  destino_peso_minutos: 3,
  /** Sem necessidade de profundidade, só serve um destino com menos de x jogadores da posição natural dele. */
  destino_max_posicao: 4,
  destino_peso_liga: 1,
  destino_peso_treinador: 0.05,
  /** Empréstimo com minutos mínimos: prometidos se a expectativa no destino ≥ x; promessa quebrada se o mês fica y abaixo. */
  promessa_minima: 0.6,
  promessa_falha: 0.25,
  promessa_meses: 2,
  promessa_moral: 2,
  promessa_relacao: -5,
};
