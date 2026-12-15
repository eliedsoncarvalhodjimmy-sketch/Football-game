// Motor 2D táctico — Fase 6 (docs/tactics/MOTOR_2D.md, secção 13): integração no jogo do utilizador.

/** O jogo do utilizador no modo detalhado (motor 2D). Os modificadores do modo rápido (moral, forma, treinador, forma
 *  da época) multiplicam os atributos com este peso; a equipa da casa tem uma vantagem (fracção dos atributos). */
export const JOGO_2D = {
  /** Liga o motor 2D aos jogos do clube do utilizador (os outros jogos continuam no modo rápido). */
  activo: true,
  peso_modificadores: 1,
  /** Força relativa: os atributos multiplicam por (2 × força / (força + força do adversário)) ^ amplificacao. */
  amplificacao: 0.8,
  vantagem_casa: 0.13,
  /** Os clubes reais marcam menos no motor 2D do que no modo rápido (atributos de finalização mais baixos do que nos
   *  plantéis de teste): estes atributos multiplicam por isto para as médias de golos baterem. */
  finalizacao: 1.38, atributos_finalizacao: ['fin', 'cmp', 'rld', 'cab'] as string[],
  atributo_max: 20,
};

/** Ecrã dos melhores momentos (14/12/2026, fluidez): a simulação do jogo na página reparte-se pelos frames com um
 *  orçamento de tempo (ms por frame), em vez de simular centenas de passos de uma vez (bloqueios de 0,3 s ou mais).
 *  No cartão entre lances (imagem parada) pode gastar mais. Ao abrir, simula-se só até `arranque_ms`. */
export const ECRA_2D = { arranque_ms: 150, orcamento_lance_ms: 5, orcamento_corte_ms: 9,
  /** Bateria e aquecimento (15/12/2026, sempre, sem modo): no máximo 30 imagens por segundo e corpos 3D sem antialiasing. */
  fps_max: 30, antialias: false };
