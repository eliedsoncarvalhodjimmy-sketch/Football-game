// Reputação dos treinadores reais (o OVR e os atributos vivem nas fichas do staff, Prompt 30: src/staff/fichas.ts).
import { NIVEL_REAL_TREINADOR as NR } from '../config/treinadores.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Reputação de um seleccionador real pelo CA (escala do FM). `antes`: a que tinha numa gravação antiga (não volta a subir). */
export function reputacaoDoCa(ca: number, antes?: number): number {
  const R = NR.reputacao, rep = clamp(Math.round(R.valor + (ca - R.ca) * R.por_ca + Math.max(0, ca - NR.elite.ca) * NR.elite.reputacao), R.minimo, 100);
  return antes === undefined ? rep : Math.min(antes, rep);
}

/** Prestígio de ser seleccionador (26/12/2026): soma à reputação, mais nas selecções fortes e menos perto do topo. */
export function comPrestigioSeleccao(rep: number, forca: number): number {
  const S = NR.seleccao;
  return clamp(Math.round(rep + clamp(S.base + S.por_ponto * (forca - 60), S.minimo, S.maximo) * Math.min(1, (100 - rep) / S.escala)), 1, 100);
}

/** Nível conhecido de um treinador real de clube (ficheiro privado): CA e, nos grandes nomes, a reputação. */
export interface NivelConhecido { ca: number; reputacao?: number }

export function reputacaoClubeReal(n: NivelConhecido, repClube: number): number {
  const C = NR.clube;
  return n.reputacao ?? clamp(Math.round(C.base + C.clube * repClube + C.por_ca * (n.ca - 100) + C.elite * Math.max(0, n.ca - NR.elite.ca)), C.minimo, 100);
}
