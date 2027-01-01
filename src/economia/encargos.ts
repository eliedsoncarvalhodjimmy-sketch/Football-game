// Encargos sociais do clube (Prompt 37): o que paga por cima do salário de cada pessoa, pelo país do clube. Puro (serve também os ecrãs).
import { ENCARGOS, type TaxaEncargos } from '../config/custos37.ts';

export type QuemPaga = 'jogador' | 'tecnico';
const regra = (pais: string, quem: QuemPaga): TaxaEncargos | null =>
  ENCARGOS.sobre_receita[pais] ? null : (quem === 'jogador' ? ENCARGOS.jogadores[pais] : undefined) ?? ENCARGOS.por_pais[pais] ?? ENCARGOS.resto;

/** Encargos por ano de um salário anual (0 nos países que cobram sobre a receita). */
export function encargo(pais: string, salario: number, quem: QuemPaga = 'jogador'): number {
  const r = regra(pais, quem);
  if (!r || salario <= 0) return 0;
  const s = salario * (r.base ?? 1), t = r.tecto ?? Infinity;
  return s <= t ? s * r.taxa : t * r.taxa + (s - t) * (r.acima ?? 0);
}

/** O país cobra sobre a receita, e não sobre os salários? */
export const sobreReceita = (pais: string) => ENCARGOS.sobre_receita[pais] ?? null;
