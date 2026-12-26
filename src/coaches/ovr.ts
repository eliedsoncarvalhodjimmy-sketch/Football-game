// OVR dos treinadores (1–20) e atributos dos treinadores reais sem atributos no pacote (21/12/2026).
import { ATRIBUTOS_TREINADOR, OVR_TREINADOR, NIVEL_REAL_TREINADOR as NR, PERFIS } from '../config/treinadores.ts';
import { Rng } from '../core/rng.ts';
import type { Treinador } from './store.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** OVR 1–20 (média ponderada dos atributos). */
export function ovrTreinador(t: Pick<Treinador, 'atributos'>): number {
  let s = 0, p = 0;
  for (const a of ATRIBUTOS_TREINADOR) { s += OVR_TREINADOR[a] * (t.atributos[a] ?? 10); p += OVR_TREINADOR[a]; }
  return clamp(Math.round(s / p), 1, 20);
}

/** Média dos atributos que corresponde a um CA. */
const mediaDoCa = (ca: number) => NR.base + ca * NR.por_ca + Math.max(0, ca - NR.elite.ca) * NR.elite.atributos;

/** Atributos e reputação a partir do CA (escala do FM), na mesma escala dos treinadores de clube reais. Determinístico pelo
 *  nome. `soBaixaReputacao` (gravações antigas): a reputação que já tenha descido na carreira não volta a subir. */
export function aplicarNivelReal(t: Treinador, ca: number, seleccionador: boolean, semente: number, soBaixaReputacao = false) {
  const rng = Rng.de(semente, 'nivel-real', t.nome), R = NR.reputacao;
  const fortes = PERFIS.find((p) => p.id === t.perfil)?.fortes ?? [];
  const elite = Math.max(0, ca - NR.elite.ca);
  const media = mediaDoCa(ca);
  for (const a of ATRIBUTOS_TREINADOR) {
    const alvo = media + (fortes.includes(a) ? 1 : 0) + (a === 'jovens' && seleccionador ? NR.jovens : 0) + rng.normal(0, NR.desvio);
    t.atributos[a] = clamp(Math.round(alvo), 1, 20);
  }
  const rep = clamp(Math.round(R.valor + (ca - R.ca) * R.por_ca + elite * NR.elite.reputacao), R.minimo, 100);
  t.reputacao = soBaixaReputacao ? Math.min(t.reputacao ?? 100, rep) : rep;
  t.nivelReal = NR.versao;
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

/** Os treinadores de clube do topo sobem até à escala do CA (todos os atributos por igual, no máximo `subida`). */
export function subirAoNivelReal(t: Treinador, ca: number) {
  if (ca < NR.elite.ca) return;
  const media = ATRIBUTOS_TREINADOR.reduce((s, a) => s + OVR_TREINADOR[a] * t.atributos[a], 0) / ATRIBUTOS_TREINADOR.reduce((s, a) => s + OVR_TREINADOR[a], 0);
  const d = clamp(Math.round(mediaDoCa(ca) - media), 0, NR.clube.subida);
  for (const a of ATRIBUTOS_TREINADOR) t.atributos[a] = clamp(t.atributos[a] + d, 1, 20);
}

/** Um treinador inventado não passa o tecto (mundos com dados reais). */
export function limitarInventado(t: Treinador) {
  while (ovrTreinador(t) > NR.inventados.ovr) for (const a of ATRIBUTOS_TREINADOR) t.atributos[a] = Math.max(1, t.atributos[a] - 1);
}
