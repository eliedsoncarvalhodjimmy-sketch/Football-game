// Conhecimento Táctico (CT) do treinador, um valor por fase (docs/tactics/estilos/futceo-estilos-taticos-detalhe.md, secção 0).
// Mínimos por estilo e por fase: dados do utilizador (futceo-estilos-taticos-dados.json). Abaixo do mínimo a fase degrada
// em proporção (não desaparece): o comportamento do estilo mistura-se com o neutro, as posições sem bola ficam imprecisas
// (a linha perde sincronia) e a equipa demora mais a reagir à mudança de fase.
import type { IdEstilo } from '../estilos.ts';
import type { Fase } from '../../engine/match2d/tipos.ts';

export const FASES_CT: Fase[] = ['ATQ_CONSTRUCAO', 'ATQ_CRIACAO', 'ATQ_FINALIZACAO', 'TRANS_ATQ_DEF', 'DEF_ORGANIZADA', 'TRANS_DEF_ATQ', 'BOLA_PARADA'];
export const NOME_FASE_CT: Record<Fase, string> = {
  ATQ_CONSTRUCAO: 'Construção', ATQ_CRIACAO: 'Criação', ATQ_FINALIZACAO: 'Finalização', TRANS_ATQ_DEF: 'Perda da bola',
  DEF_ORGANIZADA: 'Defesa organizada', TRANS_DEF_ATQ: 'Recuperação', BOLA_PARADA: 'Bola parada',
};

/** CT mínimo do treinador em cada fase de cada estilo. */
export const CT_MINIMO: Record<IdEstilo, Record<Fase, number>> = {
  tiki_taka: { ATQ_CONSTRUCAO: 14, ATQ_CRIACAO: 15, ATQ_FINALIZACAO: 13, TRANS_ATQ_DEF: 14, DEF_ORGANIZADA: 11, TRANS_DEF_ATQ: 11, BOLA_PARADA: 10 },
  gegenpressen: { ATQ_CONSTRUCAO: 11, ATQ_CRIACAO: 13, ATQ_FINALIZACAO: 12, TRANS_ATQ_DEF: 16, DEF_ORGANIZADA: 15, TRANS_DEF_ATQ: 13, BOLA_PARADA: 10 },
  contra_ataque: { ATQ_CONSTRUCAO: 8, ATQ_CRIACAO: 11, ATQ_FINALIZACAO: 13, TRANS_ATQ_DEF: 11, DEF_ORGANIZADA: 12, TRANS_DEF_ATQ: 15, BOLA_PARADA: 9 },
  catenaccio: { ATQ_CONSTRUCAO: 7, ATQ_CRIACAO: 10, ATQ_FINALIZACAO: 10, TRANS_ATQ_DEF: 11, DEF_ORGANIZADA: 14, TRANS_DEF_ATQ: 11, BOLA_PARADA: 11 },
  jogo_direto: { ATQ_CONSTRUCAO: 6, ATQ_CRIACAO: 9, ATQ_FINALIZACAO: 10, TRANS_ATQ_DEF: 8, DEF_ORGANIZADA: 9, TRANS_DEF_ATQ: 7, BOLA_PARADA: 10 },
  pelas_alas: { ATQ_CONSTRUCAO: 10, ATQ_CRIACAO: 12, ATQ_FINALIZACAO: 12, TRANS_ATQ_DEF: 11, DEF_ORGANIZADA: 10, TRANS_DEF_ATQ: 11, BOLA_PARADA: 10 },
  futebol_total: { ATQ_CONSTRUCAO: 15, ATQ_CRIACAO: 17, ATQ_FINALIZACAO: 15, TRANS_ATQ_DEF: 17, DEF_ORGANIZADA: 15, TRANS_DEF_ATQ: 14, BOLA_PARADA: 11 },
  bloco_medio_baixo: { ATQ_CONSTRUCAO: 6, ATQ_CRIACAO: 9, ATQ_FINALIZACAO: 10, TRANS_ATQ_DEF: 10, DEF_ORGANIZADA: 13, TRANS_DEF_ATQ: 10, BOLA_PARADA: 10 },
};

/** O que se vê quando falta CT na fase (texto do guia; para ecrãs e relato). */
export const QUEDA_CT: Record<IdEstilo, Record<Fase, string>> = {
  tiki_taka: { ATQ_CONSTRUCAO: "Passes laterais em excesso e bolas perdidas em zona perigosa (\"posse estéril\").", ATQ_CRIACAO: "Todos pedem a bola ao pé e ninguém corre em profundidade: ataque lento e previsível.", ATQ_FINALIZACAO: "Remate de fora sem ângulo e poucos jogadores na área.", TRANS_ATQ_DEF: "A equipa desfaz-se: uns pressionam, outros recuam e abrem-se buracos.", DEF_ORGANIZADA: "Linha desalinhada e jogadores soltos de marcação.", TRANS_DEF_ATQ: "Contra-ataque desorganizado e bola perdida de imediato.", BOLA_PARADA: "Cruzamentos simples sem variação." },
  gegenpressen: { ATQ_CONSTRUCAO: "Linhas esticadas: a contra-pressão fica sem apoios.", ATQ_CRIACAO: "Passes longos desligados: perde-se a organização.", ATQ_FINALIZACAO: "Poucos jogadores na zona do ressalto: a contra-pressão desaparece.", TRANS_ATQ_DEF: "Pressão desordenada: o adversário sai a jogar por entre os pressionadores.", DEF_ORGANIZADA: "Linhas separadas e buracos entre elas.", TRANS_DEF_ATQ: "Saída lenta ou imprecisa: perde-se a vantagem da recuperação.", BOLA_PARADA: "Cruzamentos sem destinatário." },
  contra_ataque: { ATQ_CONSTRUCAO: "Passes longos sem destino.", ATQ_CRIACAO: "Avançados saem cedo, em fora-de-jogo.", ATQ_FINALIZACAO: "Decisão tardia: a defesa adversária recompõe.", TRANS_ATQ_DEF: "A equipa parte-se: uns recuam, outros esperam e abre-se um corredor.", DEF_ORGANIZADA: "Espaço entre linhas: o adversário recebe de frente.", TRANS_DEF_ATQ: "O passe de saída falha e o contra-ataque morre.", BOLA_PARADA: "Marcação trocada." },
  catenaccio: { ATQ_CONSTRUCAO: "Perde bola em zonas perigosas.", ATQ_CRIACAO: "Avançado isolado: a bola é devolvida.", ATQ_FINALIZACAO: "Remates sem qualidade.", TRANS_ATQ_DEF: "Jogadores ficam para trás e deixam espaço.", DEF_ORGANIZADA: "Marcações trocadas, espaço no meio, golo por falha de concentração.", TRANS_DEF_ATQ: "Contra-ataque desligado e perdido.", BOLA_PARADA: "Marcação trocada e golo de cabeça." },
  jogo_direto: { ATQ_CONSTRUCAO: "Bola longa sem apoio: devolve a posse.", ATQ_CRIACAO: "Falta apoio ao alvo e perde-se o duelo.", ATQ_FINALIZACAO: "Cruzamentos sem destinatário.", TRANS_ATQ_DEF: "Defesa exposta com os avançados ainda subidos.", DEF_ORGANIZADA: "Duelos perdidos e segunda bola para o adversário.", TRANS_DEF_ATQ: "Bola devolvida ao adversário.", BOLA_PARADA: "Cruzamentos sem direcção." },
  pelas_alas: { ATQ_CONSTRUCAO: "A bola fica presa no meio e os extremos ficam sem serviço.", ATQ_CRIACAO: "Extremo isolado: perde-se a bola em 1×2.", ATQ_FINALIZACAO: "Cruzamento sem destinatário.", TRANS_ATQ_DEF: "Corredor lateral aberto: contra-ataque do adversário pelo lado.", DEF_ORGANIZADA: "Os laterais ficam em 2×1 constantemente.", TRANS_DEF_ATQ: "Saída lenta e a vantagem perde-se.", BOLA_PARADA: "Cruzamentos sem variação." },
  futebol_total: { ATQ_CONSTRUCAO: "Rotações desencontradas: dois jogadores na mesma zona.", ATQ_CRIACAO: "Posições vazias: a equipa fica desequilibrada à perda.", ATQ_FINALIZACAO: "Ataque sem alvo claro.", TRANS_ATQ_DEF: "Buracos nas zonas deixadas: o adversário explora-os.", DEF_ORGANIZADA: "Linha desalinhada e jogadores presos à posição de origem.", TRANS_DEF_ATQ: "A organização perde-se na saída.", BOLA_PARADA: "Cruzamentos simples." },
  bloco_medio_baixo: { ATQ_CONSTRUCAO: "Perdas de bola na saída.", ATQ_CRIACAO: "Ataque sem ideias.", ATQ_FINALIZACAO: "Poucas ocasiões.", TRANS_ATQ_DEF: "Alguém fica adiantado e abre-se uma brecha.", DEF_ORGANIZADA: "Espaços entre linhas: o adversário recebe de frente.", TRANS_DEF_ATQ: "A bola perde-se logo após a recuperação.", BOLA_PARADA: "Marcação trocada." },
};

export const CT = {
  /** Défice = (mínimo − CT) ÷ escala, entre 0 e 1: 6 pontos abaixo do mínimo é a degradação máxima. */
  escala_queda: 6,
  /** Com défice 1, os parâmetros do estilo ficam a esta fracção do caminho até ao neutro. */
  mistura_max: 0,
  /** Erro de posição sem bola (m) com défice 1; muda devagar (a cada `desvio_periodo_s`). */
  desvio_posicao_m: 6, desvio_periodo_s: 20,
  /** Os jogadores executam pior o que o treinador não ensinou (secção 0.5): na fase com défice 1, os atributos mentais
   *  `mentais` descem `penal_mental` pontos. */
  mentais: ['dec', 'vis', 'pos', 'ant', 'teq', 'cmp', 'con', 'msb'], penal_mental: 5,
  /** Atraso a reconhecer a nova fase (s) com défice 1. */
  atraso_s: 2,
  /** Saves antigos e treinadores gerados: os 7 valores nascem à volta do Conhecimento táctico (σ) e a fase-chave do
   *  estilo do treinador fica `bonus_chave` acima; depois re-centram-se para a média bater com o atributo. */
  desvio_derivado: 2.2, bonus_chave: 1.5,
};
