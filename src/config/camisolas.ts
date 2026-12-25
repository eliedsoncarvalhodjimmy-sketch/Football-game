// Detalhe semanal das vendas de camisolas do clube do utilizador (17/12/2026). As unidades por ano, o preço e os royalties
// são do Prompt 22 (src/config/economia22.ts e economia_v22 em ligas_economia.json).
export const CAMISOLAS = {
  /** Forma da equipa (forma média do onze ÷ referência): 1 + por_ponto × (forma − referência), limitado. */
  forma: { referencia: 6.6, por_ponto: 0.12, minimo: 0.85, maximo: 1.15 },
  /** Fracção vendida sem nome (só o emblema). */
  sem_nome: 0.25,
  /** Popularidade de um jogador: exp(por_ovr × (OVR − OVR do melhor)) × (1 + golos × por_golo + assist × por_assist, até
   *  max_estatisticas) × idade (jovens ídolos e veteranos vendem menos) × (1 + novo, que cai até 0 em `semanas_novo`). */
  popularidade: { por_ovr: 0.3, por_golo: 0.06, por_assist: 0.03, max_estatisticas: 2.5, idade_jovem: 21, idade_veterano: 33, factor_jovem: 0.8, factor_veterano: 0.85, novo: 0.6 },
  /** Contratação estrela: vendas a mais do clube = impacto × (OVR − média do onze) / 5 (até `maximo`), a cair até 0 em `semanas_novo`. */
  estrela: { impacto: 0.6, maximo: 1.5, semanas_novo: 8 },
  /** Número novo (25/12/2026): durante `semanas`, a cair até 0, o jogador vende mais `impacto` × a sua parte das vendas; um
   *  número icónico pesa `iconico` × mais. */
  numero: { impacto: 0.9, semanas: 8, iconicos: [7, 9, 10] as readonly number[], iconico: 1.5 },
  /** Jogador em grande forma (média das últimas notas acima de `nota`): mais `por_ponto` × a sua parte por ponto acima, até
   *  `maximo`. É uma venda a mais do clube, não só uma repartição diferente. */
  em_forma: { nota: 7.2, por_ponto: 0.6, maximo: 0.6 },
  /** Jogadores no top do relatório. */
  top: 5,
} as const;
