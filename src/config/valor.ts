// Preço pedido (Prompt 4, Bloco A). Escala 1:1 em euros. O valor de mercado está em config/valorMercado.ts (Prompt 25).
export const VALOR = {
  /** Elasticidade do valor ao OVR (só estimativas: valor visto pelo olheiro, valor futuro nos direitos). */
  por_ponto_ovr: 0.14,
  /** Propensão a lesões (oculto 1–20): a partir de x, −y por ponto, até ao mínimo (o mercado desconta quem passa meses
   *  lesionado). */
  lesoes: { a_partir: 13, por_ponto: 0.04, minimo: 0.7 },
};

/** Preço pedido = valor × factores (cada um limitado). */
export const PRECO = {
  /** Vendedor em crise vende abaixo do valor (saúde: saudável, apertado, crise, administração). */
  necessidade: [1, 0.92, 0.8, 0.65],
  // Importância (jogador-chave, titular, jovem da casa) e contrato a acabar: config/precoPedido.ts (Prompt 25).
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
  preco_maximo: 300_000_000,
  /** 17/12/2026 (utilizador: 181 M€ pelo Reece James): os prémios do vendedor (jogador-chave, concorrência, rival, presidente,
   *  liga e riqueza do comprador, marca) não se multiplicam sem limite. O produto dos factores acima de 1 conta a peso x
   *  e fica no máximo y (o talento de potencial absurdo e o director desportivo ficam à parte). */
  premios: { peso: 0.5, maximo: 1.3 },
  /** Excepção (decisão do utilizador): jovem (≤ idade) de potencial absurdo (≥ pot) num clube de menor expressão
   *  (reputação ≥ diferença abaixo do comprador) pode sair por mais de 5× o valor: factor 1 + x × (potencial − base), razão até ao máximo. */
  /** 17/12/2026 (utilizador: «negócios de 180M ou mais, mas raros e por jogadores que realmente os justifiquem»): 150 M€
   *  ou mais só por um jogador de valor ≥ 100 M€, pela cláusula ou pelo jovem de talento absurdo; os outros param abaixo. */
  caro: { limiar: 150_000_000, valor_min: 100_000_000 },
  talento: { idade: 20, potencial: 88, diferenca_reputacao: 15, por_ponto: 0.25, base: 85, factor_maximo: 3, razao_maxima: 6 },
};

/** Inflação de valores e salários: 2% a cada dois anos (decisão do utilizador). */
export const INFLACAO = { taxa: 0.02, anos: 2 };

