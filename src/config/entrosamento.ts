// Entrosamento da equipa (25/12/2026, pedido do utilizador): 0–100, média pesada de quatro componentes —
//   aceitação das tácticas do treinador + química entre jogadores + adaptação à filosofia do treinador + resultados e forma.
// No arranque mede-se pelo tempo do treinador no clube e pelos resultados recentes. Quando chega um treinador novo, os
// atributos dele decidem quanto do trabalho anterior se aproveita, a que velocidade passa as ideias e até onde o plantel as
// aceita. O efeito no jogo está em MODIFICADORES.entrosamento (src/config/ratings.ts).
import type { AtributoTreinador } from './treinadores.ts';

export const ENTROSAMENTO = {
  pesos: { tactica: 0.3, quimica: 0.25, filosofia: 0.25, resultados: 0.2 },

  /** Valor médio da táctica do treinador (média do CT, Prompt 31; os outros atributos: 10). */
  ref_tactica: 12,
  /** Velocidade a que o treinador passa as ideias = 1 + Σ (atributo − 10) × peso, nos limites. Conhecimento táctico (explica
   *  bem) e treino (trabalha bem no campo) contam mais; gestão de pessoas e motivação convencem; disciplina faz cumprir. */
  velocidade: {
    pesos: { tactica: 0.045, desenvolvimento: 0.04, gestao: 0.03, motivacao: 0.02, disciplina: 0.015 } as Partial<Record<AtributoTreinador, number>>,
    limites: [0.35, 2] as [number, number],
    /** Adjunto com a mesma filosofia ajuda a passar a mensagem; um com filosofia distante atrapalha. */
    adjunto: { mesmo: 1.1, proximo: 1, distante: 0.93 },
    /** Sorte do encaixe de cada treinador em cada clube (desvio e limite): dois treinadores iguais não demoram o mesmo. */
    encaixe: { desvio: 0.12, limite: 0.25 },
  },

  /** Aceitação das tácticas (por jogador): aproxima-se todas as semanas do tecto, com a constante de tempo `semanas` ÷
   *  velocidade (÷ factores do jogador). Com velocidade 2, 80% do caminho em ~4 meses; com 1,1, em ~8; com 0,5, mais de um ano. */
  tactica: {
    semanas: 24,
    /** Tecto = base + Σ (atributo − 10) × peso + moral do jogador − descontentamento. */
    tecto: { base: 66, pesos: { gestao: 1.5, motivacao: 1.1, tactica: 1 } as Partial<Record<AtributoTreinador, number>>, moral_ref: 13, por_moral: 1.2, descontente: 20, limites: [30, 98] as [number, number] },
    /** Quem não joga aprende só no treino (fracção); a jogar com regularidade (minutos do mês), tudo. Lesionado, menos. */
    so_treino: 0.6, minutos_mes: 270, lesionado: 0.4,
    /** Profissionalismo (por ponto) e idade: os novos aprendem mais depressa, os veteranos mais devagar. */
    por_profissionalismo: 0.02, jovem: { ate: 22, factor: 1.1 }, veterano: { de: 32, factor: 0.9 },
    /** Desaprender (tecto que desce) é mais lento do que aprender. */
    descida: 0.5,
    /** Jogador acabado de chegar: base + filosofia da equipa de onde vem + adaptabilidade. */
    chegada: { base: 32, mesmo: 18, proximo: 8, distante: 0, por_adaptabilidade: 1 },
    /** Júnior que sobe à equipa principal: base + filosofia igual (ou próxima) do treinador do escalão e do chefe juvenil. */
    formacao: { base: 38, treinador: { mesmo: 14, proximo: 6, distante: 0 }, chefe: { mesmo: 8, proximo: 3, distante: 0 } },
  },

  /** Adaptação à filosofia (por equipa): mais lenta do que a táctica. */
  filosofia: {
    semanas: 34,
    /** Tecto = base + perfil do plantel para o estilo (−1…1) × peso + filosofia do clube + staff com a mesma filosofia. Um
     *  treinador flexível perde menos com um plantel que não serve o estilo. */
    tecto: { base: 66, plantel: 22, clube: { mesmo: 7, proximo: 1, distante: -8 }, staff: 5, flexivel: 0.05, limites: [25, 97] as [number, number] },
    /** Diferença média dos atributos que o estilo valoriza (face aos outros) que vale 1; quantos jogadores contam. */
    escala_plantel: 1.4, jogadores: 16,
    descida: 0.5,
  },

  /** Chegada de um treinador: fracção que se aproveita do trabalho anterior, pela proximidade das filosofias, + flexibilidade
   *  dele (por ponto acima de 10) e + se já era da casa (adjunto ou treinador dos juniores promovido). */
  novo_treinador: { tactica: { mesmo: 0.85, proximo: 0.68, distante: 0.48 }, filosofia: { mesmo: 0.92, proximo: 0.62, distante: 0.35 }, por_flexibilidade: 0.012, da_casa: 0.1, maximo: 0.97,
    /** O mau momento em parte esquece-se com a cara nova: os resultados regressam ao neutro nesta fracção. */
    renovar_resultados: 0.5 },

  /** Química (no onze): anos juntos (pares de jogadores), língua, harmonia (moral e descontentes) e liderança do capitão. */
  quimica: {
    pesos: { juntos: 0.5, lingua: 0.15, harmonia: 0.25, lideranca: 0.1 },
    /** Constante de tempo dos anos juntos; sem língua comum, entendem-se ao fim destes anos. */
    anos: 1.5, anos_lingua: 2,
    moral: [5, 17] as [number, number], descontente: 0.6,
    /** Dados reais: só se conhece o início do contrato actual. Assinado fora das janelas é uma renovação (já lá estava há
     *  mais `renovacao` anos); com a data genérica do ficheiro (13–15 de Julho), em média mais `generica`. */
    renovacao: 2.5, generica: 1,
    /** Formado no clube: conhece a casa desde esta idade. */
    formado_desde: 16,
  },

  /** Resultados face ao esperado (reputação e casa) + forma do onze. Sem jogos regressa ao neutro. */
  resultados: {
    neutro: 60, por_diferenca: 65, por_pontos: 16, memoria: 0.14, sem_jogos: 0.04, escala_reputacao: 22, casa: 4,
    peso_forma: 0.35, forma_ref: 6.6, por_forma: 40,
    /** Arranque: momento real (fm27) × isto; sem momento, um sorteio com este desvio. */
    por_momento: 130, desvio_inicial: 8,
  },

  /** Arranque: valor de quem começa do zero com um treinador (e a partir daí cresce com o tempo dele no clube). */
  arranque: { tactica: 40, filosofia: 38 },

  /** Ritmo do ano: na pré-época trabalha-se mais a táctica; nas férias, quase nada (por mês, 0 = Janeiro). */
  ano: { pre_epoca: 1.6, ferias: 0.2, ago_mai: { ferias: [5], pre: [6] }, civil: { ferias: [11], pre: [0] } },

  /** Níveis mostrados no ecrã (a partir de). */
  niveis: [[80, 'Excelente', 'bom'], [70, 'Bom', 'bom'], [60, 'Razoável', 'info'], [48, 'Em construção', 'aviso'], [0, 'Fraco', 'mau']] as [number, string, string][],
} as const;
