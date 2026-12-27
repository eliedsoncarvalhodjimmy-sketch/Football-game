// O que cada atributo do staff faz no jogo e no dia a dia (Prompt 31, 27/12/2026). Substitui os efeitos do staff e do
// treinador dos Prompts 3, 7 e 30. O jogo lê os 22 atributos da equipa técnica, nunca o OVR (excepção: o médico-chefe).
import type { IdAtributo } from './atributos.ts';
import type { Fase } from '../engine/match2d/tipos.ts';
import type { AtributoFM } from './staffOvr.ts';

/** Quem conta em cada área. «base» = staff do Sub-21 e do Sub-18; «principal» = só o treinador principal. */
export type PapelStaff = 'principal' | 'adjunto' | 'campo' | 'gr' | 'preparador' | 'cientista' | 'bolas_paradas' | 'olheiro' | 'analista' | 'fisio' | 'medico' | 'formacao' | 'base' | 'dd';
const TREINO: PapelStaff[] = ['principal', 'adjunto', 'campo'], COMANDO: PapelStaff[] = ['principal', 'adjunto'];

/** Referências fixas do mundo (percentil 5, mediana e percentil 95 dos clubes do save) e quem trabalha na área. */
export interface AreaStaff { quem: PapelStaff[]; fraco: number; mediana: number; forte: number; nome: string; /** Cargo a procurar para a reforçar ('' = treinador principal). */ cargo: string }
export const AREAS: Record<AtributoFM, AreaStaff> = {
  ataque: { quem: TREINO, fraco: 7.6, mediana: 10.8, forte: 14.2, nome: 'Treino de ataque', cargo: 'coach' },
  defesa: { quem: TREINO, fraco: 7.7, mediana: 10.8, forte: 14.3, nome: 'Treino de defesa', cargo: 'coach' },
  posse: { quem: TREINO, fraco: 7.9, mediana: 11.0, forte: 14.8, nome: 'Treino de posse', cargo: 'coach' },
  tactico: { quem: TREINO, fraco: 8.3, mediana: 11.4, forte: 15.2, nome: 'Treino táctico', cargo: 'coach' },
  tecnico: { quem: TREINO, fraco: 7.6, mediana: 10.5, forte: 13.9, nome: 'Treino técnico', cargo: 'coach' },
  bolas_paradas: { quem: [...TREINO, 'bolas_paradas'], fraco: 4.4, mediana: 7.2, forte: 13.6, nome: 'Bolas paradas', cargo: 'treinador_bolas_paradas' },
  fisico: { quem: ['preparador'], fraco: 8.0, mediana: 12.0, forte: 16.3, nome: 'Preparação física', cargo: 'preparador_fisico' },
  guarda_redes: { quem: ['gr'], fraco: 8.0, mediana: 11.0, forte: 16.0, nome: 'Guarda-redes', cargo: 'treinador_gr' },
  fisioterapia: { quem: ['fisio'], fraco: 9.0, mediana: 13.8, forte: 18.9, nome: 'Fisioterapia', cargo: 'fisioterapeuta' },
  ciencia: { quem: ['cientista', 'preparador'], fraco: 2.3, mediana: 9.0, forte: 15.3, nome: 'Ciência do desporto', cargo: 'cientista' },
  analise_dados: { quem: ['analista'], fraco: 7.0, mediana: 11.1, forte: 15.3, nome: 'Análise de dados', cargo: 'analista' },
  avaliar_capacidade: { quem: ['olheiro'], fraco: 8.0, mediana: 12.0, forte: 16.5, nome: 'Avaliar capacidade', cargo: 'olheiro' },
  avaliar_potencial: { quem: ['olheiro'], fraco: 8.0, mediana: 12.6, forte: 17.4, nome: 'Avaliar potencial', cargo: 'olheiro' },
  negociacao: { quem: ['dd'], fraco: 7.4, mediana: 11.4, forte: 15.0, nome: 'Negociação', cargo: 'dd' },
  avaliar_staff: { quem: ['dd'], fraco: 7.0, mediana: 11.0, forte: 15.0, nome: 'Avaliar staff', cargo: 'dd' },
  motivacao: { quem: COMANDO, fraco: 9.8, mediana: 12.7, forte: 15.7, nome: 'Motivação', cargo: 'treinador_assistente' },
  gestao: { quem: COMANDO, fraco: 9.7, mediana: 12.7, forte: 15.8, nome: 'Gestão de pessoas', cargo: 'treinador_assistente' },
  conhecimento_tactico: { quem: ['principal'], fraco: 8, mediana: 12, forte: 16, nome: 'Conhecimento táctico', cargo: '' },
  autoridade: { quem: ['principal'], fraco: 6, mediana: 12, forte: 17, nome: 'Autoridade', cargo: '' },
  adaptabilidade: { quem: ['principal'], fraco: 6, mediana: 13, forte: 18.4, nome: 'Adaptabilidade', cargo: '' },
  determinacao: { quem: ['principal'], fraco: 10, mediana: 14, forte: 18, nome: 'Determinação', cargo: '' },
  /** Percentis 5, 50 e 95 dos clubes do save, medidos com scripts/staff-referencias.ts. */
  jovens: { quem: ['formacao', 'base'], fraco: 13.4, mediana: 17.7, forte: 19.8, nome: 'Trabalho com jovens', cargo: 'chefe_juvenil' },
};

/** Valor da área: peso do melhor, do 2.º, do 3.º e do 4.º (redistribuídos se houver menos gente). */
export const PESOS_AREA = [0.6, 0.25, 0.1, 0.05];
/** Médico-chefe (único uso do OVR): soma até isto ao efeito da Fisioterapia, a `amplitude` pontos da mediana. */
export const MEDICO_CHEFE = { maximo: 0.2, mediana: 62, amplitude: 20 };
/** Falta de staff: um treinador por cada x jogadores; sem nenhum, o efeito do treino perde `perda`. */
export const FALTA_STAFF = { jogadores_por_treinador: 8, perda: 0.3 };
/** Treinador ou staff chegado a um país onde nunca trabalhou: rende `inicio` e chega aos 100% ao fim de 2 (adaptabilidade 20) a 12 meses (1). */
export const ADAPTACAO_PAIS = { inicio: 0.9, meses: [2, 12] as [number, number] };

// ---------------------------------------------------------------- tectos (2.3)
export const TECTOS = {
  /** Em jogo (fracção da força): treinador principal; resto do staff. */
  jogo_principal: 0.04, jogo_staff: 0.02,
  /** Fora do jogo: cada efeito do staff; staff + infraestruturas; e o tempo de lesão e as recaídas. */
  fora: 0.1, fora_total: 0.15, lesao_total: 0.25,
};

// ---------------------------------------------------------------- CT por fase (3.1)
export const CT_ATRIBUTOS = {
  peso_geral: 0.6, geral: ['conhecimento_tactico', 'tactico'] as AtributoFM[], peso_fase: 0.4,
  fase: {
    ATQ_CONSTRUCAO: ['posse', 'tecnico'], ATQ_CRIACAO: ['ataque', 'posse'], ATQ_FINALIZACAO: ['ataque', 'tecnico'], TRANS_ATQ_DEF: ['defesa', 'fisico'],
    DEF_ORGANIZADA: ['defesa'], TRANS_DEF_ATQ: ['ataque', 'tactico'], BOLA_PARADA: ['bolas_paradas'],
  } as Record<Fase, AtributoFM[]>,
  /** Estilo principal do treinador: + em todas as fases, + na fase-chave; estilo secundário (o que melhor serve o que ele sabe). */
  principal: 2, chave: 3, secundario: 1,
  /** O melhor adjunto cobre até isto da diferença nas fases em que é melhor. */
  adjunto: 0.3,
};

// ---------------------------------------------------------------- preparação da semana (3.2)
export const PREPARACAO = {
  /** Dias que não são de treino a sério: o depois do jogo e a véspera; com `dias_cheios` de treino a semana é completa. */
  dias_fora: 2, dias_cheios: 4,
  /** Peso do efeito da área e das horas da fase (à volta de 50); presença dos jogadores nos treinos. */
  por_area: 0.7, por_foco: 0.3,
  /** Plano: horas da fase-chave do estilo, da fase mais fraca do plantel, da pedida pelo presidente (as outras ficam com o resto). */
  horas: { chave: 0.6, fraca: 0.4, adversario: 0.4, pedida: 0.8 },
  /** Efeito máximo (fracção) nas jogadas da fase com preparação 0 ou 100. */
  efeito: 0.015,
  /** Sugerir um foco gasta capital e autoridade como as outras sugestões (peso na decisão); vale estes dias; aceite em
   *  parte conta por metade. */
  sugestao: { peso: 1, dias: 28, parcial: 0.5 },
};

// ---------------------------------------------------------------- em jogo (3.3): efeito com e = ±1
export const EM_JOGO = {
  /** Conhecimento táctico: minutos a mais ou a menos até rever a táctica. */
  revisao_min: 7.5,
  /** Táctico: correcção ao intervalo (fracção na fase corrigida). */
  correccao: 0.01,
  /** Preparação física: desgaste em campo. */
  desgaste: 0.08,
  /** Bolas paradas: xG de cantos e livres, a favor e contra; parte dos golos esperados que vem daí (modo rápido). */
  bolas_paradas: 0.1, parte_bolas_paradas: 0.24,
  /** Guarda-redes: defesas (fracção) e penáltis (pontos percentuais); defesas por golo sofrido (modo rápido). */
  defesas: 0.01, penalti: 0.02, defesas_por_golo: 2.3,
  /** Motivação: reacção negativa depois de sofrer (minutos ± e quebra nesse tempo). */
  reaccao_min: 10, reaccao_mais: 4, reaccao_quebra: 0.01,
  /** Determinação: a perder depois dos 70 minutos. */
  determinacao: 0.01, determinacao_minuto: 70,
  /** Autoridade: cartões por protestos e indisciplina, e a parte deles nos cartões todos. */
  cartoes: 0.1, parte_protestos: 0.3,
  /** Gestão de pessoas: efeito da palestra. */
  palestra_gestao: 0.15,
  /** Análise de dados: probabilidade de acertar (e = −1, 0 e +1) e ganho máximo na fase explorada. */
  analise: { acerta: [0.35, 0.58, 0.8], ganho: 0.01 },
};
/** Palestra antes do jogo (fracção da força): o tom certo ajuda, o errado estraga e baixa a moral. */
export const PALESTRA = {
  efeito: 0.004,
  /** Probabilidade do tom certo = base + motivação e gestão. */
  certa: 0.75, por_motivacao: 0.12, por_gestao: 0.08,
  /** Conta mais fora de casa, nas finais e a perder ao intervalo; menos nos jogos sem importância. */
  fora: 0.25, final: 0.5, a_perder: 0.25, sem_importancia: -0.5, importancia_final: 0.95, importancia_baixa: 0.45,
  /** Tom errado: probabilidade de cada titular perder um ponto de moral; tom certo: de ganhar um. */
  moral_errada: 0.15, moral_certa: 0.05,
};
/** Modo rápido: o mesmo que se passa nos duelos, em multiplicadores finais da força (e = ±1). */
export const RAPIDO_STAFF = {
  principal: { conhecimento_tactico: 0.004, tactico: 0.002, motivacao: 0.0015, determinacao: 0.0015, autoridade: 0.001, adaptabilidade: 0.001 } as Partial<Record<AtributoFM, number>>,
  fisico: 0.002,
  /** As fases contam assim na força (afinado: staff forte contra fraco no mesmo plantel = 0,10 a 0,30 pontos por jogo). */
  fases: 0.8,
  /** Peso de cada fase na força de ataque e de defesa. */
  ataque: { ATQ_CONSTRUCAO: 0.25, ATQ_CRIACAO: 0.3, ATQ_FINALIZACAO: 0.25, TRANS_DEF_ATQ: 0.2 } as Partial<Record<Fase, number>>,
  defesa: { TRANS_ATQ_DEF: 0.4, DEF_ORGANIZADA: 0.6 } as Partial<Record<Fase, number>>,
};

// ---------------------------------------------------------------- treino e evolução (4.2)
export const EVOLUCAO_STAFF_JOGADORES = {
  /** Ritmo da evolução com o treino todo a ±1; e como se reparte pelos atributos. */
  ritmo: 0.1, reparticao: 0.3, declinio: 0.1,
  /** Sub-21 e Sub-18: metade treino da casa, o resto «Trabalho com jovens» (dentro do mesmo tecto). */
  jovens: { treino: 0.4, jovens: 0.8 },
  /** Jovem titular na equipa principal: o bónus dele × (neutro + isto × e). */
  jovem_titular: 0.1, jovem_titular_neutro: 1.12,
  /** Pontos de «desenvolvimento» (escala antiga, 1 ponto = 2,5% de evolução): neutro dos seniores; os pontos de um ritmo de
   *  100%; e o tecto de staff + instalações (±15%). Academia: neutro da coordenação e pontos por ritmo. */
  neutro: 10.2, por_ritmo: 40, tecto_pontos: 6, academia: { neutro: 12, por_ritmo: 40 },
  /** Peso das áreas no ritmo de um jogador de campo e de um guarda-redes. */
  campo: { ataque: 1, defesa: 1, posse: 1, tecnico: 1, tactico: 1, fisico: 1, motivacao: 0.5, determinacao: 0.5 } as Partial<Record<AtributoFM, number>>,
  gr: { guarda_redes: 3, tactico: 1, posse: 0.5, fisico: 1, motivacao: 0.5, determinacao: 0.5 } as Partial<Record<AtributoFM, number>>,
};
/** Área → atributos dos jogadores. */
export const MAPA_TREINO: { areas: AtributoFM[]; ids: IdAtributo[] }[] = [
  { areas: ['ataque'], ids: ['fin', 'msb', 'rld'] },
  { areas: ['defesa'], ids: ['mar', 'des', 'pos', 'cab'] },
  { areas: ['posse'], ids: ['pas', 'ptq', 'vis', 'cmp', 'plo'] },
  { areas: ['tecnico'], ids: ['tec', 'dri', 'cru', 'cri'] },
  { areas: ['tactico'], ids: ['dec', 'ant', 'con', 'teq'] },
  { areas: ['fisico'], ids: ['ace', 'vel', 'agi', 'equ', 'imp', 'res', 'for', 'ffn'] },
  { areas: ['bolas_paradas'], ids: ['can', 'liv', 'pen', 'llo', 'bpa'] },
  { areas: ['guarda_redes'], ids: ['ref', 'jae', 'cma', 'peg', 'uco', 'jpe', 'pon', 'com', 'exc', 'sai', 'soc', 'lmo'] },
  { areas: ['motivacao', 'determinacao'], ids: ['det', 'ctr', 'cor'] },
];

// ---------------------------------------------------------------- lesões (4.3)
export const LESOES_STAFF = {
  /** Ciência: risco de lesão; preparação física: recuperação diária; fisioterapia: paragem e recaídas. */
  risco: 0.1, recuperacao: 0.1, paragem: 0.1, recaidas: 0.1,
  /** Ritmo de recuperação de um clube com staff e ginásio medianos. */
  recuperacao_neutra: 1.1,
  /** Aviso antes do jogo: jogador em risco abaixo desta condição (ou com esta fadiga); com e < 0 o aviso falha com esta probabilidade × |e|. */
  aviso: { condicao: 82, fadiga: 45, falha: 0.8 },
  /** Limiar de rotação do treinador (pontos de condição) com a Ciência a ±1: quem não mede, usa mais os que estão em risco. */
  rotacao: 4,
  /** Previsão de regresso: meia largura do intervalo (fracção da paragem) com e = −1, 0 e +1. */
  previsao: [0.5, 0.28, 0.13] as [number, number, number],
};

// ---------------------------------------------------------------- balneário (4.4)
export const BALNEARIO_STAFF = {
  /** Motivação: ritmo a que a moral recupera; gestão: ritmo a que cai (e a probabilidade de resolver uma conversa). */
  recuperacao: 0.1, queda: 0.1, conversa: 0.1,
  /** Autoridade baixa: estrelas muito acima da média do plantel podem contestar (por mês). */
  contesta: { autoridade: 8, ovr_acima: 8, prob_mes: 0.12, moral: -1, conflito: 6 },
  /** Autoridade muito alta com pouca gestão: disciplina, mas desgaste ao fim de duas épocas (por mês). */
  desgaste: { autoridade: 17, gestao: 9, dias: 730, prob_mes: 0.25, moral: -1 },
};

// ---------------------------------------------------------------- scouting e mercado (4.5, 4.6)
export const SCOUTING_STAFF = {
  /** Largura dos intervalos com e = −1 e +1 (× o de um olheiro mediano). */
  largura: [1.35, 0.7] as [number, number],
  /** Um avaliador fraco falha também o centro (pontos, no pior caso). */
  centro: 4,
  /** O que o treinador e os adjuntos vêem no próprio plantel (fraco, mediana, forte do melhor avaliador entre eles). */
  casa: { avaliar_capacidade: [10, 12, 15], avaliar_potencial: [9, 12.5, 15.5] } as Record<'avaliar_capacidade' | 'avaliar_potencial', [number, number, number]>,
  /** Treinador e adjuntos a escolher o onze: erro entre jogadores parecidos (fracção do valor) no pior caso. */
  onze: 0.02,
  /** Ver que um jovem está pronto: OVR a mais que o treinador exige com má avaliação (pontos). */
  jovem_pronto: 3,
};
export const NEGOCIACAO_STAFF = {
  /** Preço de compra e de venda; salários e comissões; rondas de conversa. */
  preco: 0.06, salario: 0.05, rondas: 1, rondas_a_partir: 0.5,
  /** Director fraco: probabilidade (× |e|) de o interesse se saber cedo e aparecer um rival. */
  fuga: 0.6, fuga_reputacao: 12, fuga_oferta: 0.85,
  /** Conselho ao presidente que negoceia em pessoa: meia largura do intervalo de valor justo com e = −1, 0 e +1. */
  conselho: [0.3, 0.16, 0.06] as [number, number, number],
};

// ---------------------------------------------------------------- IA (5) e ecrãs (6)
/** Despedir o treinador e levar os adjuntos: a preparação desce e volta ao normal neste tempo (dias). O
 *  entrosamento já recomeça com o treinador novo (src/equipa/entrosamento.ts). */
export const TROCA_EQUIPA_TECNICA = { dias: 35, preparacao: 25 };
/** Procura da IA: áreas que pesam mais por situação. */
export const PROCURA_IA = {
  formador: { jovens: 0.5 } as Partial<Record<AtributoFM, number>>, descida: { defesa: 0.4, bolas_paradas: 0.4 } as Partial<Record<AtributoFM, number>>,
  /** Candidatos à descida: os últimos da liga por reputação. */
  descida_lugares: 5,
  /** Áreas que a IA pode reforçar com um membro do staff. */
  areas: ['ataque', 'defesa', 'posse', 'tactico', 'tecnico', 'bolas_paradas', 'fisico', 'guarda_redes', 'fisioterapia', 'ciencia', 'analise_dados', 'avaliar_capacidade', 'avaliar_potencial', 'jovens'] as AtributoFM[],
};
/** Rótulos das barras e a partir de quanto uma área é verde ou vermelha; pós-jogo: quantas frases e quanto tem de contar. */
export const ECRA_STAFF = { muito: 0.75, algum: 0.25, frases_jogo: 3, /** Preparação (0–100) a que distância de 50 merece uma frase. */ preparacao: 22, /** Jogadores no relatório mensal da evolução. */ evoluiram: 4 };

/** Uma linha por atributo: o que faz no jogo (toque num atributo do staff). */
export const EXPLICA_ATRIBUTO: Record<AtributoFM, string> = {
  ataque: 'Prepara a criação e a finalização e faz evoluir a finalização, o remate de longe e a movimentação.',
  defesa: 'Prepara a defesa organizada e a reacção à perda; faz evoluir a marcação, o desarme e o posicionamento.',
  posse: 'Prepara a construção e a criação; faz evoluir o passe, o primeiro toque, a visão e a compostura.',
  tactico: 'Corrige a equipa ao intervalo e faz evoluir as decisões, a antecipação, a concentração e o trabalho de equipa.',
  tecnico: 'Prepara a construção e a finalização; faz evoluir a técnica, o drible e o cruzamento.',
  fisico: 'Os jogadores cansam-se menos, recuperam mais depressa e perdem menos com a idade.',
  bolas_paradas: 'Mais perigo nos cantos e livres a favor e menos nos contra.',
  guarda_redes: 'Os guarda-redes defendem um pouco mais (também nos penáltis) e evoluem mais.',
  jovens: 'Os jovens do Sub-21 e do Sub-18 evoluem mais depressa.',
  adaptabilidade: 'Muda de plano quando é preciso e adapta-se mais depressa a um país novo.',
  autoridade: 'Menos cartões por protestos; as estrelas aceitam o banco e as multas.',
  determinacao: 'A equipa luta mais quando está a perder no fim do jogo.',
  motivacao: 'Reage melhor a um golo sofrido, acerta mais na palestra e a moral recupera mais depressa.',
  gestao: 'A palestra rende mais, a moral cai mais devagar e as conversas difíceis resolvem-se melhor.',
  avaliar_capacidade: 'Vê com mais precisão o que um jogador já vale.',
  avaliar_potencial: 'Vê com mais precisão até onde um jovem pode chegar.',
  avaliar_staff: 'Vê com mais precisão quanto valem os candidatos ao staff.',
  negociacao: 'Compra mais barato, vende mais caro e consegue mais uma ronda de conversa.',
  conhecimento_tactico: 'Acerta mais no plano de jogo e revê a táctica mais cedo.',
  analise_dados: 'Acerta mais vezes no ponto fraco do adversário.',
  fisioterapia: 'Lesões mais curtas, menos recaídas e uma data de regresso mais certa.',
  ciencia: 'Menos lesões musculares e avisos a tempo de quem está em risco.',
};
