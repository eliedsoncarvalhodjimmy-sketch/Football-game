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

/** Atributos e reputação a partir do CA (escala do FM). Determinístico pelo nome. Só sobe (nunca baixa um treinador). */
export function aplicarNivelReal(t: Treinador, ca: number, seleccionador: boolean, semente: number) {
  const rng = Rng.de(semente, 'nivel-real', t.nome);
  const fortes = PERFIS.find((p) => p.id === t.perfil)?.fortes ?? [];
  const media = ca * NR.por_ca;
  for (const a of ATRIBUTOS_TREINADOR) {
    const alvo = media + (fortes.includes(a) ? 1 : 0) + (a === 'jovens' && seleccionador ? NR.jovens : 0) + rng.normal(0, NR.desvio);
    t.atributos[a] = Math.max(t.atributos[a] ?? 1, clamp(Math.round(alvo), 1, 20));
  }
  t.reputacao = Math.max(t.reputacao ?? 1, clamp(Math.round(ca * NR.reputacao_por_ca), 1, 100));
}
