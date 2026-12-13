// Prompt 18, Bloco 4: motion graphics das negociações (DECISIONS 286). Números da animação e dos critérios de
// "negócio importante". O motor de simulação não importa nada de `src/ui/motion/`; isto é só configuração.

export const MODOS_MOTION = ['sempre', 'importantes', 'nunca'] as const;
export type ModoMotion = (typeof MODOS_MOTION)[number];

export const MOTION = {
  chave_definicoes: 'futceo.motion.negociacoes',
  /** Pendência 4 do Prompt 18 (decisão do utilizador): só negócios importantes por omissão; a dívida conta sempre. */
  modo_defeito: 'importantes' as ModoMotion,

  // ---------------------------------------------- durações (ms); normal 1–3 s, apresentação até 6 s
  duracao: { mesa: 2600, contraproposta: 2600, leilao: 3000, assinatura: 2400, fechado: 2600, apresentacao: 5600, divida: 2800 },
  /** Atrasos da entrada em escada (rótulo, título, texto, linha, rodapé), copiados do protótipo aprovado. */
  escada: [350, 550, 750, 950, 1500],
  /** Contador da barra: começa aos 1,5 s e enche em 1,4 s (como no protótipo). */
  contador: { inicio: 1500, dura: 1400 },

  // ---------------------------------------------- critérios
  importante: {
    /** Valor do negócio (acordo, pedido ou oferta) a partir do qual é importante, em absoluto ou face ao orçamento. */
    valor_abs: 15e6,
    fraccao_orcamento: 0.25,
    /** Jogador entre os N melhores (OVR) do plantel do utilizador: renovações e vendas importantes. */
    top_plantel: 5,
  },
  /** Grande contratação: apresentação com escudo, nome e valor. */
  grande: { valor_abs: 40e6, fraccao_orcamento: 0.6 },

  // ---------------------------------------------- barra de interesse/humor do outro lado (0–100)
  interesse: {
    /** Parte da tensão real da negociação (100 − tensão) e peso da relação entre os clubes (−100 a 100). */
    peso_tensao: 1,
    peso_relacao: 0.25,
    /** Estado do momento do clube (Bloco 1): urgência e crise puxam para vender; euforia afasta. */
    peso_urgencia: 12,
    peso_euforia: -10,
    /** Falta da última proposta face ao exigido: acima disto a resposta provável é dura. */
    falta_dura: 0.15,
  },

  // ---------------------------------------------- desempenho
  /** Abaixo disto (fps medidos nas primeiras frames), modo leve: sem aproximação da fotografia. */
  fps_minimo: 40,
  amostra_frames: 30,
  /** Tamanho máximo de cada imagem WebP (bytes). */
  webp_max: 120 * 1024,
};
