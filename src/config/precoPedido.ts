// Prompt 25, §6: preço pedido = valor × m_vendedor × m_contrato × m_necessidade × m_estatuto × m_procura.
// Os factores antigos (config/valor.ts, PRECO) ficam agrupados nestes cinco; aqui estão os que o Prompt 25 fixou.
// A vontade de vender é uma probabilidade, não um bloqueio: só bloqueiam a cláusula do dono e as regras explícitas
// (rival histórico, plantel ou posição no mínimo, recém-contratado).
export const PRECO_PEDIDO = {
  /** m_contrato: com menos de `meses` de contrato o vendedor perde força: de `minimo` (a acabar) a `maximo` (`meses`). */
  contrato: { meses: 12, minimo: 0.5, maximo: 0.9 },
  /** m_estatuto: jogador-chave (top 3 do plantel por OVR): num clube médio ou pequeno de 1,15 (3.º) a 1,60 (1.º); num
   *  grande ou gigante de 1,10 a 1,40. Titular (top 11): × titular. Jovem da casa (≤ 23, formado no clube): × jovem_casa. */
  estatuto: { chave_medio: [1.15, 1.6] as [number, number], chave_grande: [1.1, 1.4] as [number, number], titular: 1.08, jovem_casa: 1.15 },
  /** m_vendedor: margem de negociação no pedido dos jogadores que não são chave (a proposta inicial da IA fica 5–20%
   *  abaixo do pedido; sem margem, a mediana paga ficava em 0,93 × valor em 20 épocas). Os jogadores-chave têm o m_estatuto. */
  margem_negociacao: 1.1,
  /** Reputação a partir da qual o vendedor é "grande" (m_estatuto; o escalão grande do valor de mercado). */
  grande_reputacao: 78,
  /** Vontade de vender: o ídolo do clube tradicional recusa com esta probabilidade por resposta (antes: sempre). */
  vontade: { idolo_recusa: 0.7 },
  /** Razão preço/valor das transferências esperada (mediana) e faixa dos 90% centrais (testes do Prompt 25). */
  /** Fluxo [B]: dos jogadores de alto valor (≥ valor_minimo) vendidos por clubes médios, a fracção que vai para clubes de
   *  maior reputação (estimativa: no real, os médios vendem os melhores para cima; 2 épocas simuladas dão ~75%). */
  fluxo_medios: { valor_minimo: 10_000_000, para_maiores: [0.6, 1] as [number, number] },
  alvo_razao: { mediana: [1.0, 1.2] as [number, number], faixa90: [0.6, 2.0] as [number, number] },
};
