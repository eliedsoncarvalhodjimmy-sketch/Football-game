// Trabalho do director desportivo no clube do utilizador (31/12/2026, pedido do utilizador).
export const DIRECTOR = {
  /** Renovações a propor: contratos que acabam dentro de x anos, jogadores até esta idade, quantos na lista. */
  renovar: { anos: 1.5, idade: 34, lista: 8 },
  /** Jogadores a mais: quantos na lista. */
  colocar: { lista: 8 },
  /** Negociação com o clube: primeira oferta (fracção do que ele exige) com um director mediano, ganho por e = ±1, subida por
   *  ronda; com a tensão acima de `tensao` deixa de regatear. */
  clube: { inicio: 0.9, por_e: 0.03, passo: 0.05, tensao: 62, rondas: 5, venda_futura: 20 },
  /** Negociação com o jogador: desconto que tenta na primeira proposta, subida por ronda e rondas. */
  jogador: { desconto: 0.04, por_e: 0.02, passo: 0.03, rondas: 6, anos: [[31, 1], [29, 2], [0, 3]] as [number, number][] },
  /** Tectos sugeridos ao presidente (× o pedido). */
  tecto: { preco: 1, salario: 1.08 },
  /** Autonomia (à segunda-feira): renovações e jogadores a colocar por semana, e tecto do salário (× o pedido). */
  semana: { renovacoes: 1, colocar: 2, salario: 1.05 },
  /** Uma renovação falhada só se volta a tentar passados estes dias. */
  espera: 90,
  /** Registo do que fez e dia do relatório mensal. */
  registo: 30, dia_relatorio: 5,
};
