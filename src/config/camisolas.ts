// Vendas de camisolas do clube do utilizador (17/12/2026). Calibração (por ano, sem efeitos de época):
// Manchester United ≈ 2 M, Real Madrid ≈ 1,7 M, Flamengo ≈ 0,6 M, Benfica ≈ 0,26 M, Al Ahly ≈ 0,25 M, Celtic ≈ 0,14 M,
// Arouca ≈ 600 unidades. Unidades/ano = por_adepto_activo × adeptos activos × (índice de riqueza / 100) ^ expoente_riqueza.
export const CAMISOLAS = {
  por_adepto_activo: 0.16,
  expoente_riqueza: 0.6,
  /** Preço de venda ao público (€): minimo + amplitude × (índice de riqueza / 100) ^ expoente (≈ 95 € na Premier, ≈ 48 € em África). */
  preco: { minimo: 20, amplitude: 75, expoente: 0.3 },
  /** Fracção do preço que fica no clube (royalties da marca técnica). */
  margem_clube: 0.15,
  /** Peso de cada mês (jan…dez; média 1): lançamento do equipamento em julho/agosto, Natal em dezembro, defeso em junho. */
  sazonalidade: [0.75, 0.65, 0.7, 0.7, 0.8, 0.45, 1.35, 1.6, 1.05, 0.9, 1.0, 2.05],
  /** Forma da equipa (forma média do onze ÷ referência): 1 + por_ponto × (forma − referência), limitado. */
  forma: { referencia: 6.6, por_ponto: 0.12, minimo: 0.85, maximo: 1.15 },
  /** Fracção vendida sem nome (só o emblema). */
  sem_nome: 0.25,
  /** Popularidade de um jogador: exp(por_ovr × (OVR − OVR do melhor)) × (1 + golos × por_golo + assist × por_assist, até
   *  max_estatisticas) × idade (jovens ídolos e veteranos vendem menos) × (1 + novo, que cai até 0 em `semanas_novo`). */
  popularidade: { por_ovr: 0.3, por_golo: 0.06, por_assist: 0.03, max_estatisticas: 2.5, idade_jovem: 21, idade_veterano: 33, factor_jovem: 0.8, factor_veterano: 0.85, novo: 0.6 },
  /** Contratação estrela: vendas a mais do clube = impacto × (OVR − média do onze) / 5 (até `maximo`), a cair até 0 em `semanas_novo`. */
  estrela: { impacto: 0.6, maximo: 1.5, semanas_novo: 8 },
  /** Jogadores no top do relatório. */
  top: 5,
} as const;
