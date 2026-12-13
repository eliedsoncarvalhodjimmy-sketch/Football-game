// Efeitos dos atributos que não são duelos (Prompt 13, Bloco 3). Funções puras sobre valores 1–20, usadas pelo
// modo rápido, pelo detalhado e pelo 2D (o mesmo efeito, a mesma fórmula). Parâmetros em config/accoes.ts (EFEITOS).
import { EFEITOS as E } from '../config/accoes.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Faltas e cartões: agressividade e jogo sujo sobem, desarme alto desce (multiplicador, 1 = neutro). */
export const factorFaltas = (agr: number, jsu: number, des: number) =>
  clamp(1 + E.faltas.agr * (agr - 10) + E.faltas.jsu * (jsu - 10) + E.faltas.des * (des - 10), E.faltas.limites[0], E.faltas.limites[1]);

/** Consistência: desvio do rendimento do jogador de jogo para jogo (fracção). */
export const desvioConsistencia = (cst: number) => Math.max(E.consistencia.minimo, E.consistencia.desvio_base + E.consistencia.por_ponto * (cst - 10));

/** Jogos importantes (finais, derbies, decisões) ou pressão (penáltis): fracção, ±5% no máximo. */
export const factorImportante = (x: number) => clamp(E.importantes.por_ponto * (x - 10), -E.importantes.limite, E.importantes.limite);

/** Determinação média do onze: reacção em desvantagem (fracção somada ao ataque enquanto perde). */
export const factorDeterminacao = (det: number) => clamp(E.determinacao.por_ponto * (det - 10), -E.determinacao.limite, E.determinacao.limite);

/** Liderança do capitão (o maior do onze): fracção somada à moral do onze. */
export const factorLideranca = (lid: number) => clamp(E.lideranca.moral_por_ponto * (lid - 10), -E.lideranca.limite, E.lideranca.limite);

/** Comunicação do guarda-redes: multiplicador dos erros colectivos (linha, marcações nas bolas paradas). */
export const factorComunicacao = (com: number) => 1 + clamp(E.comunicacao.erros_por_ponto * (com - 10), -E.comunicacao.limite, E.comunicacao.limite);

/** Concentração e decisões: probabilidade de erro individual por acção defensiva; mais alta nos últimos 15 minutos. */
export const probErro = (con: number, dec: number, minuto: number) => {
  const C = E.concentracao;
  const base = Math.max(0.002, C.erro_base + C.por_ponto * ((con + dec) / 2 - 10));
  return minuto >= C.fim_jogo_minuto ? base * (1 + (C.fim_jogo_factor - 1) * clamp((20 - con) / 10, 0, 1.5)) : base;
};

/** Cansaço por minuto (multiplicador): resistência gasta menos, capacidade de trabalho gasta mais (corre mais). */
export const factorCansaco = (res: number, ctr: number) => clamp(1 + E.cansaco.res * (res - 10) + E.cansaco.ctr * (ctr - 10), E.cansaco.limites[0], E.cansaco.limites[1]);

/** Recuperação entre jogos (multiplicador): forma física natural. */
export const factorRecuperacao = (ffn: number) => clamp(1 + E.recuperacao.ffn * (ffn - 10), E.recuperacao.limites[0], E.recuperacao.limites[1]);

/** Lesões: risco (propensão a lesões ↑, forma física natural ↓) e duração (forma física natural ↓). */
export const factorRiscoLesao = (les: number, ffn: number) => clamp(1 + E.lesoes.risco_les * (les - 10) + E.lesoes.risco_ffn * (ffn - 10), E.lesoes.limites[0], E.lesoes.limites[1]);
export const factorDuracaoLesao = (ffn: number) => clamp(1 + E.lesoes.duracao_ffn * (ffn - 10), E.lesoes.limites[0], E.lesoes.limites[1]);

/** Versatilidade: multiplicador da penalização por jogar fora de posição. */
export const factorVersatilidade = (ver: number) => clamp(1 + E.versatilidade.penalizacao_por_ponto * (ver - 10), E.versatilidade.limites[0], E.versatilidade.limites[1]);

/** Adaptabilidade: multiplicador da aprendizagem de posições e de tácticas. */
export const factorAdaptabilidade = (adp: number) => clamp(1 + E.adaptabilidade.aprendizagem_por_ponto * (adp - 10), E.adaptabilidade.limites[0], E.adaptabilidade.limites[1]);

/** Guarda-redes: probabilidade de socar em vez de agarrar, e de a defesa dar ressalto. */
export const probSocar = (soc: number, peg: number) => clamp(E.gr.socar_base + E.gr.socar_por_ponto * (soc - peg), 0.05, 0.9);
export const probRessalto = (peg: number) => clamp(E.gr.ressalto_base - E.gr.ressalto_por_ponto * (peg - 10), 0.05, 0.8);

/** Excentricidade: tendência (multiplicador) para acções de risco do GR (sair da área, fintar, passe arriscado). */
export const factorExcentricidade = (exc: number) => clamp(1 + E.gr.risco_por_ponto_exc * (exc - 10), 0.5, 1.6);

/** Criatividade: tendência para jogadas imprevistas; com decisões baixas, fracção extra de perdas nessas jogadas. */
export const factorCriatividade = (cri: number) => clamp(1 + E.criatividade.tentativa_por_ponto * (cri - 10), 0.6, 1.4);
export const perdaCriatividade = (cri: number, dec: number) =>
  Math.max(0, cri - 10) / 10 * Math.max(0, E.criatividade.decisoes_referencia - dec) * E.criatividade.perda_decisoes_baixas;
