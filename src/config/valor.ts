// Valor de mercado e preço pedido (Prompt 4, Bloco A). Escala 1:1 em euros.
//   valor = referência × e^(k × (OVR − OVR_ref)) × idade × potencial × posição × contrato × inflação
export const VALOR = {
  referencia: 120_000_000,
  ovr_referencia: 88,
  por_ponto_ovr: 0.14,
  minimo: 25_000,
  /** Factor de idade (pico 22–27). */
  idade: (i: number) => (i <= 17 ? 0.5 : i <= 19 ? 0.75 : i <= 21 ? 0.95 : i <= 27 ? 1 : i <= 29 ? 0.8 : i <= 31 ? 0.55 : i <= 33 ? 0.3 : 0.12),
  /** Potencial acima do OVR (até aos 24 anos): +x por ponto, até ao máximo. */
  potencial_por_ponto: 0.08,
  potencial_maximo: 2,
  /** Posição (grupo). */
  posicao: { GR: 0.65, DEF: 0.85, MED: 1.0, AVA: 1.15 } as Record<string, number>,
  /** 17/12/2026 (utilizador: "97 M€ por um lateral de 26 anos é um exagero"): por cima do grupo, depois da compressão.
   *  Os laterais valem menos do que os centrais (no mercado real, ~0,7 de um médio do mesmo nível). */
  posicao_especifica: { GR: 0.8, DD: 0.9, DE: 0.9, ALD: 0.9, ALE: 0.9 } as Record<string, number>,
  /** Nível da liga (17/12/2026; o utilizador: "o nível da liga tem de pesar muito… só jogadores na Europa e nas principais
   *  ligas da América do Sul chegam a esses valores"). Factor sobre o valor, depois da compressão, pela liga do clube; as
   *  ligas que não estão aqui (Europa e Brasil/Argentina) ficam com 1. A AFR1 tem plantéis gerados com OVR alto, daí o
   *  factor tão baixo (o melhor fica perto dos 7 M€, como os melhores de África no Transfermarkt). */
  liga: { MEX1: 0.7, USA1: 0.7, COL1: 0.85, ECU1: 0.85, URU1: 0.85, KSA1: 0.6, KSA2: 0.6, UAE1: 0.5, JPN1: 0.6, JPN2: 0.6, KOR1: 0.6, EUR1: 0.6, AFR1: 0.08 } as Record<string, number>,
  /** Propensão a lesões (oculto 1–20): a partir de x, −y por ponto, até ao mínimo (o mercado desconta quem passa meses
   *  lesionado). Depois da compressão. */
  lesoes: { a_partir: 13, por_ponto: 0.04, minimo: 0.7 },
  /** Contrato restante (anos): < 0,5 → 0,35; < 1 → 0,55; < 2 → 0,85; senão 1. */
  contrato: (anos: number) => (anos < 0.5 ? 0.35 : anos < 1 ? 0.55 : anos < 2 ? 0.85 : 1),
  /** Valores realistas (como no Transfermarkt): acima de x €, o valor cresce como (v / x)^expoente; ninguém passa o
   *  tecto, excepto os 3 jogadores mais valiosos do mundo, que vão até ao tecto_top3. Com 0,72: os 3 maiores perto de
   *  160–200 M€, cerca de 50 jogadores com 100 M€ ou mais e 200 com 50 M€ ou mais (abaixo de 20 M€ nada muda). */
  compressao: { acima: 20_000_000, expoente: 0.72 },
  tecto: 200_000_000,
  tecto_top3: 300_000_000,
  /** Recalcula-se o limiar do top 3 (uma vez por mês) entre os jogadores com OVR ≥ x. */
  top3_ovr_minimo: 88,
  /** Dados reais (14/12/2026): a fórmula foi calibrada na escala de OVR do mundo gerado (o 200.º melhor do mundo tem
   *  OVR 87; nos dados reais tem 76) e os valores do topo ficavam a metade ou a um terço do real. Com dados reais, o OVR e
   *  o potencial entram na fórmula pela posição no ranking mundial (recalculado com os índices do mercado, uma vez por
   *  mês): a posição n vale o OVR que, na fórmula, dá o valor típico dessa posição no mercado real (ordens de grandeza
   *  do Transfermarkt: 1.º ~200 M€, 10.º ~150, 50.º ~90, 200.º ~50, 1000.º ~18, 5000.º ~4, 10 000.º ~1,5). Abaixo da
   *  posição 10 000 fica o OVR do jogador. Pares [posição, OVR equivalente]. */
  escala_real: [[1, 98], [3, 97], [10, 95.2], [20, 93.4], [50, 90.1], [100, 87.6], [200, 84.3], [500, 79.2], [1000, 74.4], [2000, 70.3], [3000, 67.7], [5000, 63.7], [10000, 56.7]] as [number, number][],
};

/** Preço pedido = valor × factores (cada um limitado). */
export const PRECO = {
  /** Vendedor em crise vende abaixo do valor (saúde: saudável, apertado, crise, administração). */
  necessidade: [1, 0.92, 0.8, 0.65],
  /** Importância: jogador-chave (top 3 do plantel por OVR) e jovem da casa (formado no clube, ≤ 23 anos). */
  chave: 1.35,
  titular: 1.12,
  jovem_casa: 1.2,
  /** Riqueza do comprador: × (1 + x × (índice comprador − índice vendedor)/100), limitado. */
  riqueza_comprador: 0.25,
  riqueza_limites: [0.9, 1.15] as [number, number],
  /** Prémio da liga do comprador (força desportiva acima da do vendedor). */
  liga_comprador: 0.003,
  liga_limites: [1, 1.15] as [number, number],
  /** Concorrência: cada interessado a mais +x, até ao máximo (leilão). */
  concorrencia: 0.15,
  concorrencia_maximo: 1.6,
  /** Rivais não vendem barato: × (1 + x × intensidade). */
  rivalidade: 0.15,
  /** Vender a um clube mais forte da mesma liga (reforçar um concorrente directo): × x. */
  mesma_liga: 1.15,
  /** Arquétipo do vendedor: clube-vendedor vende depressa por bom preço (e faz montra dos jovens até `vendedor_jovem_idade`);
   *  formador resiste a vender jovens da casa; tradicional resiste a vender ídolos. */
  arquetipo: { vendedor: 0.95, vendedor_jovem: 0.85, formador_jovem: 1.1, tradicional_idolo: 1.3, estrelas_jovem: 1.5 } as Record<string, number>,
  vendedor_jovem_idade: 21,
  /** Clube-vendedor: no mês x (0 = Janeiro) põe à venda o jovem (≤ idade, potencial ≥ OVR + margem) de mais valor fora dos
   *  `fora_top` melhores do plantel. */
  vendedor_montra: { mes: 5, idade: 21, margem: 5, fora_top: 3, quantos: 2 },
  /** 19/12/2026: o clube-vendedor põe à venda os 2 jovens mais valiosos (antes 1). Formador: forma e vende; na mesma altura põe à venda o jovem mais valioso que não cabe no onze. */
  formador_montra: { mes: 5, idade: 21, margem: 5, fora_top: 11, quantos: 1 },
  /** Ídolo: há 5+ anos no clube e OVR entre os 5 melhores. */
  idolo_anos: 5,
  /** Faixa realista da razão preço/valor (os extremos ficam raros): o preço final é limitado a isto. */
  razao: [0.6, 2.5] as [number, number],
  /** Preço pedido máximo (€), qualquer que seja o factor (talento, insubstituível, leilão); a cláusula de rescisão é à parte. */
  preco_maximo: 280_000_000,
  /** Pechincha (Bloco C): contrato a acabar (< x anos) que o vendedor não vai renovar (à venda ou sem lugar no plano). */
  fim_contrato: { anos: 1, factor: 0.8 },
  /** 17/12/2026 (utilizador: 181 M€ pelo Reece James): os prémios do vendedor (jogador-chave, concorrência, rival, presidente,
   *  liga e riqueza do comprador, marca) não se multiplicam sem limite. O produto dos factores acima de 1 conta a peso x
   *  e fica no máximo y (o talento de potencial absurdo e o director desportivo ficam à parte). */
  premios: { peso: 0.5, maximo: 1.3 },
  /** Excepção (decisão do utilizador): jovem (≤ idade) de potencial absurdo (≥ pot) num clube de menor expressão
   *  (reputação ≥ diferença abaixo do comprador) pode sair por mais de 5× o valor: factor 1 + x × (potencial − base), razão até ao máximo. */
  /** 17/12/2026 (utilizador: «negócios de 180M ou mais, mas raros e por jogadores que realmente os justifiquem»): 150 M€
   *  ou mais só por um jogador de valor ≥ 100 M€, pela cláusula ou pelo jovem de talento absurdo; os outros param abaixo. */
  /** `folga` (28/12/2026): ao negociar, a IA pede valor ≥ valor_min × (1 + folga), porque o valor mexe entre o acordo e o registo. */
  /** 29/12/2026 (utilizador): acima do limiar o tecto depende também de quem compra. `grande`: até 220 M€, para clubes ricos (receita)
   *  e saudáveis que gastam em estrelas (arquétipo) ou com receita de topo. `excepcional`: até 280 M€, só pelos jogadores mais
   *  valiosos do mundo, um por época no máximo e só em algumas épocas (`chance`). `multiplo`: nunca mais do que x vezes o valor. */
  caro: { limiar: 150_000_000, valor_min: 100_000_000, folga: 0.05, multiplo: 1.8,
    arquetipos: ['comprador_estrelas', 'magnata_impaciente'],
    grande: { tecto: 220_000_000, receita: 400e6, receita_topo: 700e6 },
    excepcional: { tecto: 280_000_000, valor: 140_000_000, receita: 600e6, chance: 0.12 },
    /** Grande golpe do Verão: em cada época, cada clube que pode pagar estes preços tenta (com esta `chance`) uma estrela de `valor_min`
     *  para cima que melhore o onze em `melhoria` pontos; um só negócio até `negocio` da receita e no máximo `max_epoca` no mundo. A estrela não
     *  desce de clube: a reputação do vendedor passa a do comprador no máximo em `acima`. */
    golpe: { chance: 0.4, melhoria: 2, acima: 2, negocio: 0.4, max_epoca: 3 } },
  talento: { idade: 20, potencial: 88, diferenca_reputacao: 15, por_ponto: 0.25, base: 85, factor_maximo: 3, razao_maxima: 6 },
};

/** Inflação de valores e salários: 2% a cada dois anos (decisão do utilizador). */
export const INFLACAO = { taxa: 0.02, anos: 2 };

