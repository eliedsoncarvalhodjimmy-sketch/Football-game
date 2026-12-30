// Prompt 35, secção 6: interesse pelos jogadores postos no mercado (venda ou empréstimo). A mesma regra para o utilizador e
// para a IA. [C] a calibrar com as metas da secção 6.4 (scripts de medição; docs/relatorios/prompt35.md).
export const LISTADOS = {
  /** Empréstimo de jovem: do OVR do titular da posição − abaixo até + acima (titular ou primeira alternativa). */
  emprestimo: { abaixo: 3, acima: 8 },
  /** Venda e excedentários: entra no onze (≥ titular − onze), na rotação (≥ − rotacao) ou na profundidade (≥ − fundo). */
  venda: { onze: 0, rotacao: 4, fundo: 8, acima: 12 },
  /** Clubes de um a três degraus abaixo (pontos de reputação face ao clube que lista). */
  reputacao: { venda: [-35, 10], emprestimo: [-60, 5] } as Record<'venda' | 'emprestimo', [number, number]>,
  /** Ninguém fica com mais de x jogadores para o mesmo lugar (posição natural); com dois lugares no onze (centrais, médios), mais y. */
  mesmo_lugar: 4, lugar_extra: 1,
  /** Salário que o clube aceita: até x × o salário de mercado do jogador lá, ou y × a média dos 5 mais bem pagos (onze, rotação, plantel), sem passar de `maximo` × o de mercado; as ligas que
   *  compram veteranos vão até z × nos jogadores a partir da idade indicada. Uma parte pequena (fracção da receita) cabe
   *  mesmo com a folha no limite. Numa compra o jogador aceita baixar até `corte` do que ganha; num empréstimo sem condição
   *  de salário o clube propõe quanto paga (pelo menos `paga_minimo`). */
  salario: { mercado: 1.25, topo: [0.55, 0.35, 0.2], maximo: 1.2, corte: 0.9, paga_minimo: 0.4, veteranos: 1.6, idade_veterano: 30, pequena: 0.006 },
  /** Quanto o clube aceita pagar face ao valor: base + encaixe (0–1) × peso + sorte até ± ruído. */
  preco: { base: 1, encaixe: 0.22, ruido: 0.1, abertura: [0.9, 1] as [number, number] },
  /** Pontuação do interesse (0–1): minutos/papel, falta no plano, talento visível × prestígio de quem lista, clube e
   *  treinador que apostam em jovens, liga menor (prioridade natural nos empréstimos), melhoria que traz. */
  /** Os empréstimos fazem-se sobretudo dentro do país (no mundo real só ~22% das transferências internacionais são
   *  empréstimos): bónus no mesmo país, atenção × `estrangeiro` fora dele e ainda × `outro_lado` entre a Europa e o resto do mundo. */
  peso: { papel: [0.34, 0.24, 0.14], falta: 0.18, talento: 0.45, talento_pontos: 14, formador: 0.12, treinador: 0.015, liga_menor: 0.12, mesmo_pais: 0.12, estrangeiro: 0.55, outro_lado: 0.6, melhoria: 0.02, veterano: -0.1, salario_alto: 0.6, liga_veteranos: 0.2 },
  /** Clubes que analisam cada anúncio (os que melhor encaixam), quantos dos que serve ficam a pensar nele, e probabilidade =
   *  atenção × pontuação. */
  avaliam: 140, olham: 16, atencao: { venda: 0.8, emprestimo: 0.85 } as Record<'venda' | 'emprestimo', number>,
  /** Com menos de x clubes possíveis, a atenção de cada um sobe até + y (quem o oferece insiste). */
  poucos: [80, 2] as [number, number],
  /** Empréstimo: se a resposta do jogador ficar x desvios-padrão abaixo do sim (≈10% de hipóteses), o interesse do clube vale y. */
  recusa: [1.3, 0.6] as [number, number],
  /** Dias até o interesse aparecer (média, exponencial) e da manifestação à proposta. */
  dias_media: 4, dias_max: 20, proposta: [2, 5] as [number, number],
  /** De quantos em quantos dias o mercado volta a olhar para quem continua listado. */
  nova_ronda: 21,
  maximo: { talento: 8, normal: 4 }, talento_minimo: 0.6,
  /** Oferecer a clubes: até x clubes; respondem em 1 a 4 dias; ser contactado vale por y olhares. */
  oferecer: { maximo: 10, mostrar: 24, dias: [1, 4] as [number, number], olhares: 3 },
  /** Sem interessados ao fim de x dias, o director desportivo explica. */
  explica_dias: 10,
  /** IA: jogadores avaliados por clube e por semana de janela. */
  ia_por_semana: 3,
  /** Regras da FIFA nos empréstimos internacionais (por época): cedidos, recebidos e entre os mesmos dois clubes; não contam
   *  os jogadores até x anos formados no clube que empresta. */
  fifa: { cedidos: 6, recebidos: 6, mesmo_par: 3, idade_formado: 21 },
  /** Mês em que o direito de chamar um emprestado se usa (0 = Janeiro). */
  chamar_mes: 0,
};
