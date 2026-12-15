// Poupança de energia (15/12/2026, pedido do utilizador: bateria e aquecimento no telemóvel). Definição só deste
// aparelho (localStorage), nunca no save.
export const ENERGIA = {
  chave_definicoes: 'futceo.energia',
  /** Ligada por omissão: o jogo é sobretudo jogado no telemóvel. */
  ligada_defeito: true,
  /** Jogo 2D (melhores momentos): quadros por segundo com a poupança ligada (sem ela, os do ecrã, até 60/120). */
  fps_jogo: 30,
  /** Simulação dia a dia: pausa entre dias (ms) com a poupança ligada (sem ela, `INTERFACE.simulacao_dia_ms`). Com o
   *  cálculo do dia, cada dia leva 3 a 5 s: o processador descansa a maior parte do tempo (pedido do utilizador). */
  simulacao_dia_ms: 3000,
};
