// NXGN 50 e conselhos dos olheiros (Prompt 16, Bloco B; DECISIONS 270). Todos os números afináveis aqui.

/** Nome da lista. O nome real fica em `config/nomesReais.ts` (gerado: nome genérico). */
export const NXGN = {
  /** Publicação: 1 de Agosto (mês 1–12, dia). */
  mes: 8, dia: 1,
  tamanho: 50,
  /** Idade máxima a 1 de Agosto (anos completos). */
  idade_maxima: 18,
  /**
   * Pontuação = potencial + ovr × a + trajectória × b + minutos × c + ruído.
   * Trajectória = OVR acima do típico para a idade (pontos por ano abaixo da idade máxima).
   * Minutos = fracção de 2500 minutos na época anterior (janela 1/8–28/7), até 1.
   */
  peso_ovr: 0.45, peso_trajectoria: 0.3, pontos_por_ano: 2.5, peso_minutos: 4, minutos_referencia: 2500,
  /** Ruído determinístico (σ, pontos) por jogador e por ano: a lista não é a ordem exacta do potencial. */
  ruido: 1.5,
  /** Máximo de jogadores do mesmo país (como na lista real: nenhum país domina; no fm27 um país chegou a 21 sem limite). */
  max_por_pais: 10,
  /** Visibilidade, até à lista seguinte: valor de mercado × (1 + x) e bónus no interesse da IA (pontos de escolha). */
  valor: 0.08, interesse: 1.5,
  /** "Falhou": de uma lista com pelo menos x anos e OVR actual abaixo de y. */
  falhou_anos: 4, falhou_ovr: 68,
  /** Potencial visível na lista só a partir deste conhecimento dos meus olheiros (como estrelas, nunca o número). */
  conhecimento_potencial: 40,
};

