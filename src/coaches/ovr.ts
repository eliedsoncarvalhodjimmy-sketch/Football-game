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

/** Atributos e reputação a partir do CA (escala do FM), na mesma escala dos treinadores de clube reais. Determinístico pelo
 *  nome. `soBaixaReputacao` (gravações antigas): a reputação que já tenha descido na carreira não volta a subir. */
export function aplicarNivelReal(t: Treinador, ca: number, seleccionador: boolean, semente: number, soBaixaReputacao = false) {
  const rng = Rng.de(semente, 'nivel-real', t.nome), R = NR.reputacao;
  const fortes = PERFIS.find((p) => p.id === t.perfil)?.fortes ?? [];
  const elite = Math.max(0, ca - NR.elite.ca);
  const media = NR.base + ca * NR.por_ca + elite * NR.elite.atributos;
  for (const a of ATRIBUTOS_TREINADOR) {
    const alvo = media + (fortes.includes(a) ? 1 : 0) + (a === 'jovens' && seleccionador ? NR.jovens : 0) + rng.normal(0, NR.desvio);
    t.atributos[a] = clamp(Math.round(alvo), 1, 20);
  }
  const rep = clamp(Math.round(R.valor + (ca - R.ca) * R.por_ca + elite * NR.elite.reputacao), R.minimo, 100);
  t.reputacao = soBaixaReputacao ? Math.min(t.reputacao ?? 100, rep) : rep;
  t.nivelReal = NR.versao;
}
