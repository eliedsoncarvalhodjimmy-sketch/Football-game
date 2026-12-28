// Abordagem de mercado (27/12/2026): no Planeamento de Mercado (30 de Junho) o presidente escolhe onde o clube procura
// reforços. O chefe de recrutamento recomenda uma, traz primeiro nomes dessa abordagem (na reunião e na abertura das
// janelas), os conselhos semanais dão-lhes preferência e os olheiros escolhem as ligas a condizer. Só orienta: o
// utilizador continua livre de contratar quem quiser.

export const FOCOS = ['livres', 'emprestimos', 'jovens', 'veteranos', 'pouco_utilizados', 'ligas_alternativas'] as const;
export type FocoMercado = (typeof FOCOS)[number];

export const NOME_FOCO: Record<FocoMercado, string> = {
  livres: 'Jogadores livres', emprestimos: 'Empréstimos', jovens: 'Jovens', veteranos: 'Veteranos',
  pouco_utilizados: 'Pouco utilizados em clubes grandes', ligas_alternativas: 'Ligas alternativas',
};
export const TEXTO_FOCO: Record<FocoMercado, string> = {
  livres: 'Sem contrato ou a acabá-lo: só salário e prémio.',
  emprestimos: 'Reforços já, sem gastar na compra.',
  jovens: 'Até 21 anos, para crescer e valorizar.',
  veteranos: 'Experiência a partir dos 30, a preço baixo.',
  pouco_utilizados: 'Qualidade no banco dos grandes, à procura de minutos.',
  ligas_alternativas: 'Fora das ligas de topo, onde há mais por menos.',
};

export const FOCO_MERCADO = {
  jovens: { idade: 21, /** Aceita menos nível hoje se o potencial passar a média do onze. */ margem_nivel: 6 },
  veteranos: { idade: [30, 34] as [number, number] },
  /** Contrato a acabar em N dias também conta como livre (pré-contrato). */
  livres: { contrato_dias: 183 },
  /** Clube grande: reputação ≥ `reputacao` ou ≥ a nossa + `acima`; pouco utilizado: menos de `minutos` na última época
   *  completa (sem ela, fora dos `onze` melhores do plantel) e idade a partir de `idade_min`. */
  pouco_utilizados: { reputacao: 75, acima: 15, minutos: 1000, onze: 14, idade_min: 20 },
  /** Ligas de topo (as N mais fortes) não são alternativas. */
  ligas_alternativas: { topo: 7 },
  /** Preferência nos conselhos semanais dos olheiros (pontos de ordem). */
  conselho_bonus: 6,
  /** Peso das ligas a condizer (× e ÷) na escolha das ligas dos olheiros. */
  peso_ligas: 4,
  /** Recomendação do chefe: orçamento face ao valor de um titular (mediana do onze). */
  recomendar: { sem_dinheiro: 0.3, pouco_dinheiro: 1 },
  /** Nomes na reunião: posições com nomes. */
  posicoes_com_nomes: 4,
} as const;

/** Idade-alvo de uma posição com a abordagem escolhida. */
export function idadeFoco(foco: FocoMercado | null | undefined, idade: [number, number]): [number, number] {
  return foco === 'jovens' ? [17, FOCO_MERCADO.jovens.idade] : foco === 'veteranos' ? [...FOCO_MERCADO.veteranos.idade] : idade;
}
