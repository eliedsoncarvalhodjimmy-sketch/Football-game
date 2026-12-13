// Atributos dos jogadores (aprovados pelo utilizador na Paragem A da Fase 2; alargados no Prompt 13, Bloco 1).
// Escala 1–20, igual à do FM27 (sem conversão). Todos os jogadores guardam os 50 atributos visíveis (um jogador
// de campo tem atributos de guarda-redes baixos e vice-versa) e os 9 ocultos.
// Os 39 primeiros são os de sempre, pela mesma ordem; os 11 do Prompt 13 vêm no fim (a ordem conta para a
// semente do gerador). Três dos antigos passam a derivados nos jogadores do FM27 (ver DERIVADOS_ATR).

export type GrupoAtributo = 'tecnico' | 'bolas_paradas' | 'mental' | 'fisico' | 'guarda_redes';

export const ATRIBUTOS = [
  // Técnicos
  { id: 'cru', nome: 'Cruzamento', grupo: 'tecnico' },
  { id: 'dri', nome: 'Drible', grupo: 'tecnico' },
  { id: 'fin', nome: 'Finalização', grupo: 'tecnico' },
  { id: 'ptq', nome: 'Primeiro toque', grupo: 'tecnico' },
  { id: 'cab', nome: 'Cabeceamento', grupo: 'tecnico' },
  { id: 'pas', nome: 'Passe', grupo: 'tecnico' },
  { id: 'plo', nome: 'Passe longo', grupo: 'tecnico' },
  { id: 'rld', nome: 'Remate de longe', grupo: 'tecnico' },
  { id: 'des', nome: 'Desarme', grupo: 'tecnico' },
  { id: 'mar', nome: 'Marcação', grupo: 'tecnico' },
  { id: 'tec', nome: 'Técnica', grupo: 'tecnico' },
  { id: 'bpa', nome: 'Bolas paradas', grupo: 'tecnico' },
  // Mentais
  { id: 'ant', nome: 'Antecipação', grupo: 'mental' },
  { id: 'cmp', nome: 'Compostura', grupo: 'mental' },
  { id: 'con', nome: 'Concentração', grupo: 'mental' },
  { id: 'dec', nome: 'Decisões', grupo: 'mental' },
  { id: 'det', nome: 'Determinação', grupo: 'mental' },
  { id: 'lid', nome: 'Liderança', grupo: 'mental' },
  { id: 'msb', nome: 'Movimentação sem bola', grupo: 'mental' },
  { id: 'pos', nome: 'Posicionamento', grupo: 'mental' },
  { id: 'teq', nome: 'Trabalho de equipa', grupo: 'mental' },
  { id: 'vis', nome: 'Visão', grupo: 'mental' },
  { id: 'agr', nome: 'Agressividade', grupo: 'mental' },
  { id: 'ctr', nome: 'Capacidade de trabalho', grupo: 'mental' },
  // Físicos
  { id: 'ace', nome: 'Aceleração', grupo: 'fisico' },
  { id: 'agi', nome: 'Agilidade', grupo: 'fisico' },
  { id: 'equ', nome: 'Equilíbrio', grupo: 'fisico' },
  { id: 'imp', nome: 'Impulsão', grupo: 'fisico' },
  { id: 'res', nome: 'Resistência', grupo: 'fisico' },
  { id: 'vel', nome: 'Velocidade', grupo: 'fisico' },
  { id: 'for', nome: 'Força', grupo: 'fisico' },
  // Guarda-redes
  { id: 'ref', nome: 'Reflexos', grupo: 'guarda_redes' },
  { id: 'jae', nome: 'Jogo aéreo', grupo: 'guarda_redes' },
  { id: 'cma', nome: 'Comando da área', grupo: 'guarda_redes' },
  { id: 'peg', nome: 'Pega', grupo: 'guarda_redes' },
  { id: 'uco', nome: 'Um-contra-um', grupo: 'guarda_redes' },
  { id: 'jpe', nome: 'Jogo com os pés', grupo: 'guarda_redes' },
  { id: 'pon', nome: 'Pontapé', grupo: 'guarda_redes' },
  { id: 'com', nome: 'Comunicação', grupo: 'guarda_redes' },
  // Prompt 13: os do FM27 que faltavam.
  { id: 'can', nome: 'Cantos', grupo: 'bolas_paradas' },
  { id: 'liv', nome: 'Livres', grupo: 'bolas_paradas' },
  { id: 'pen', nome: 'Penáltis', grupo: 'bolas_paradas' },
  { id: 'llo', nome: 'Lançamentos longos', grupo: 'bolas_paradas' },
  { id: 'cri', nome: 'Criatividade', grupo: 'mental' },
  { id: 'cor', nome: 'Coragem', grupo: 'mental' },
  { id: 'ffn', nome: 'Forma física natural', grupo: 'fisico' },
  { id: 'exc', nome: 'Excentricidade', grupo: 'guarda_redes' },
  { id: 'sai', nome: 'Saídas', grupo: 'guarda_redes' },
  { id: 'soc', nome: 'Socar', grupo: 'guarda_redes' },
  { id: 'lmo', nome: 'Lançamento com a mão', grupo: 'guarda_redes' },
] as const satisfies readonly { id: string; nome: string; grupo: GrupoAtributo }[];

export type IdAtributo = (typeof ATRIBUTOS)[number]['id'];
export const N_ATR = ATRIBUTOS.length; // 50
/** Os 39 de antes do Prompt 13 (o gerador sorteia-os pela mesma ordem e com o mesmo gerador aleatório). */
export const N_ATR_BASE = 39;

/**
 * Derivados nos jogadores do FM27 (não existem no CSV). Nos gerados continuam sorteados como antes.
 *   passe longo = 0,5 passe + 0,25 técnica + 0,25 visão
 *   jogo com os pés (GR) = média de pontapé, primeiro toque e passe
 *   bolas paradas = média de cantos e livres (o motor passa a usar os quatro de bola parada no Bloco 3)
 */
export const DERIVADOS_ATR = {
  plo: { pas: 0.5, tec: 0.25, vis: 0.25 },
  jpe: { pon: 1 / 3, ptq: 1 / 3, pas: 1 / 3 },
  bpa: { can: 0.5, liv: 0.5 },
} as const;

/** Índice de cada atributo no array do jogador. */
export const IDX: Record<IdAtributo, number> = Object.fromEntries(ATRIBUTOS.map((a, i) => [a.id, i])) as Record<IdAtributo, number>;

export const OCULTOS = [
  { id: 'prof', nome: 'Profissionalismo' },
  { id: 'amb', nome: 'Ambição' },
  { id: 'cst', nome: 'Consistência' },
  { id: 'les', nome: 'Propensão a lesões' },
  { id: 'adp', nome: 'Adaptabilidade' },
  { id: 'pre', nome: 'Pressão' },
  // Prompt 13 (do FM27).
  { id: 'jsu', nome: 'Jogo sujo' },
  { id: 'jim', nome: 'Jogos importantes' },
  { id: 'ver', nome: 'Versatilidade' },
] as const;
export type IdOculto = (typeof OCULTOS)[number]['id'];
export const N_OCU = OCULTOS.length; // 9
export const N_OCU_BASE = 6;
export const IDX_OCU: Record<IdOculto, number> = Object.fromEntries(OCULTOS.map((a, i) => [a.id, i])) as Record<IdOculto, number>;

export const ESCALA = { min: 1, max: 20 };
