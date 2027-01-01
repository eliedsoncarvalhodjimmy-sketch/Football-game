// Prompt 37: os encargos sociais ao lado do salário, quando se contrata ou renova. O país é o do clube do utilizador.
import { encargo, sobreReceita, type QuemPaga } from '../economia/encargos.ts';
import { fM } from './ecras.ts';

let pais = '';
export const definirPais = (p: string) => { pais = p; };
/** « + encargos 1,1 M€ por ano» (vazio nos países que cobram sobre a receita). */
export function maisEncargos(salario: number, quem: QuemPaga = 'jogador'): string {
  const v = pais && !sobreReceita(pais) ? encargo(pais, salario, quem) : 0;
  return v >= 1 ? ` + encargos ${fM(v)}` : '';
}
/** Linha completa: «Salário 4,0 M€ + encargos 1,1 M€ por ano». */
export const linhaEncargos = (salario: number, quem: QuemPaga = 'jogador') => `Salário ${fM(salario)}${maisEncargos(salario, quem)} por ano`;
