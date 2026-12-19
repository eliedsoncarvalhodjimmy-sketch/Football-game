// Prompt 23, secções 1.3 e 3: projectos de estádio e IA de obras. [C] a calibrar no teste de 50 épocas.

export const OBRAS_ESTADIO = {
  /** Estádio novo: planeamento/licenças (anos, por país; omissão `outros`) e obra (anos). */
  planeamento_anos: { ENG: [1, 2], GER: [1, 2], ITA: [2, 3], ESP: [1, 2], USA: [1, 2], outros: [1, 2] } as Record<string, [number, number]>,
  obra_anos: [2, 4] as [number, number],
  /** Ampliação por fases: 1–2 anos, custo 40–60% do de lugares novos, capacidade −10–25% durante a obra. */
  ampliacao: { anos: [1, 2] as [number, number], custo: [0.4, 0.6] as [number, number], reducao: [0.1, 0.25] as [number, number], fraccao: [0.15, 0.35] as [number, number] },
  /** Renovação: 6–12 meses, 10–20% do custo de reposição; estado +, hospitalidade +. */
  renovacao: { meses: [6, 12] as [number, number], custo: [0.1, 0.2] as [number, number], estado: 92, hospitalidade: 0.01, reducao: 0.1 },
  /** Estádio novo: capacidade = actual × factor (pela pressão), entre min e max; durante a obra joga-se no actual. */
  novo: { factor: [1.2, 1.6] as [number, number], min_lugares: 5000 },
  /** Risco: derrapagem (probabilidade, média, cauda) e atraso (meses). */
  risco: { derrapagem_prob: 0.6, derrapagem_media: 0.15, derrapagem_max: 0.4, atraso_prob: 0.35, atraso_max_meses: 18 },
  /** Crise, descida ou mudança de dono: probabilidade de atrasar (meses), redimensionar ou cancelar (perde o gasto). */
  crise: { atrasar: 0.3, atraso_meses: [6, 12] as [number, number], redimensionar: 0.15, reduzir: 0.25, cancelar: 0.05 },
  /** Aluguer de outro estádio durante uma obra (estádio novo no mesmo sítio): fracção da bilheteira e ambiente. */
  aluguer: { custo: 0.1, ambiente: 0.9, capacidade: 0.7, prob: 0.3 },
};

export const FINANCIAMENTO = {
  /** Caixa usada no máximo (fracção da caixa acima da reserva). */
  caixa: 0.6,
  /** Empréstimo bancário: dívida total até `divida_receita` × receita; juro anual. */
  divida_receita: 1.2, juro_banco: 0.05,
  /** Naming rights: adiantamento de N anos (15–25) do valor anual. */
  naming_anos: [15, 25] as [number, number], naming_adiantamento: 0.35,
  /** Venda do estádio/terreno antigo num estádio novo: fracção do custo de reposição. */
  venda_antigo: 0.25,
  /** Apoio público: probabilidade e fracção do custo (municipais mais prováveis); países com torneio (ex. Mundial 2030). */
  apoio_publico: { prob: 0.15, prob_municipal: 0.5, fraccao: [0.1, 0.3] as [number, number], torneio: { ESP: 2030, POR: 2030, MAR: 2030, USA: 2026, MEX: 2026 } as Record<string, number> },
  /** Obrigações de sócios (clubes de adeptos): fracção do custo. */
  obrigacoes_socios: 0.15,
  /** Capital do dono: fracção da riqueza disponível. */
  dono: 0.3,
};

/** IA: só constrói com necessidade forte, capacidade de pagar e desempenho estável (todas as condições). */
export const IA_OBRAS = {
  pressao_ampliar: 1.1, pressao_novo: 1.15, epocas_pressao: 3,
  estado_critico: 30, estado_renovar: 45, prob_renovar: 0.2,
  /** Receita e caixa: custo ≤ receita × `custo_receita`; caixa ≥ `caixa_custo` × custo (com o financiamento). */
  custo_receita: 1.5, caixa_custo: 0.15,
  /** Dívida/receita abaixo deste limite. */
  divida_receita: 1,
  /** Desempenho: resultado médio de 3 anos ≥ 0, sem descida nos últimos `sem_descida` anos, ocupação ≥ `ocupacao`. */
  sem_descida: 3, ocupacao: 0.9,
  /** Um projecto de estádio por clube; intervalo mínimo após um estádio novo (anos). */
  intervalo_novo: 25,
  /** Tecto de estádios novos por liga e por década (nível 1 das ligas principais / restantes). */
  tecto_decada: { principais: 3, outras: 1 },
  ligas_principais: ['ENG1', 'ESP1', 'GER1', 'ITA1', 'FRA1', 'POR1', 'NED1', 'BRA1', 'USA1', 'TUR1'],
  /** Clubes pequenos (reputação < limiar): só renovação e ampliações modestas. */
  pequeno: 55, ampliacao_pequeno_max: 0.15,
  /** Probabilidade anual de lançar quando todas as condições se cumprem (evita todos ao mesmo tempo). */
  prob_lancar: 0.15, intervalo_lotacao: 12,
  /** Ampliações por liga e década (IA): no máximo esta fracção dos clubes da liga. */
  ampliacoes_decada: 0.25,
  /** Instalações: a IA renova um bloco abaixo desta condição e melhora (Qualidade) com folga de caixa. */
  renovar_bloco: 50, melhorar_prob: 0.25,
};
