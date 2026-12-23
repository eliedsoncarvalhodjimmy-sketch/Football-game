// Propostas de patrocínio do director comercial ao clube do utilizador (pedido do utilizador, 21/12/2026).
// O director comercial prepara, uns meses antes do fim, a renovação ou novos patrocinadores para cada contrato que acaba
// no fim da época; os valores partem da renovação automática do Prompt 22 (mesma fórmula, sem o ruído) e o nível dele
// (negociação) mexe em tudo. O presidente escolhe; se não escolher, fica a recomendação do director.

export const PROPOSTAS_PATROCINIO = {
  /** Dia do relatório (mês 0–11, dia do mês), na época em que o contrato acaba. */
  aviso: { mes: 2, dia: 5 },
  /** Negociação do director (1–20; sem director = `sem_director`): valor × (base + por_ponto × negociação). */
  director: { base: 0.9, por_ponto: 0.01, sem_director: 6 },
  /** Opções: multiplicador do valor fixo, anos, e bónus anuais (fracção do fixo) por Champions, Liga Europa e título. */
  opcoes: [
    { id: 'renovar', nome: 'Renovar com o actual', fixo: 1.0, anos: [3, 4], ucl: 0.15, uel: 0.06, titulo: 0.1 },
    { id: 'fixo', nome: 'Novo patrocinador: valor fixo alto', fixo: 1.06, anos: [4, 5], ucl: 0.05, uel: 0.02, titulo: 0.05 },
    { id: 'objectivos', nome: 'Novo patrocinador: por objectivos', fixo: 0.85, anos: [3, 5], ucl: 0.35, uel: 0.15, titulo: 0.25 },
  ],
  /** Novos patrocinadores: mais interessados com Europa, adeptos acima da mediana da liga e ambição (objectivo de título/Europa). */
  novos: { europa: 0.04, adeptos: 0.05, ambicao: 0.03, ruido: 0.04 },
  /** Probabilidades usadas pelo director para recomendar (valor esperado): Champions/Liga Europa e título, pela reputação
   *  no país (1.º, 2.º, 3.º...) e pela Europa da época. */
  esperado: { ucl_ja: 0.8, uel_ja: 0.6, titulo_por_lugar: [0.4, 0.22, 0.1, 0.04], ucl_por_lugar: [0.85, 0.7, 0.5, 0.25, 0.1], uel_por_lugar: [0.1, 0.2, 0.35, 0.45, 0.4, 0.3, 0.15] },
  /** Equipamento e secundários: só o bónus de título e Champions (fracção do bónus do principal). */
  fraccao_outros: 0.5,
} as const;
