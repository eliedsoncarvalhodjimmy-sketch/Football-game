// Afinação do plantel gerado à força-alvo do clube (ver AFINACAO_PLANTEL em config/geracaoJogadores.ts).
import { AFINACAO_PLANTEL as A, DERIVA_PLANTEL as DV, GERACAO_JOGADORES as G } from '../config/geracaoJogadores.ts';
import { ovrAlvoClube } from './gerador.ts';
import { N_ATR, N_ATR_BASE, ATRIBUTOS } from '../config/atributos.ts';
import { OVR_FM } from '../config/fm27.ts';
/** Atributos que a afinação mexe: no modo gerado só os 39 de sempre (mesma sequência aleatória de antes). */
const N_AFINAR = OVR_FM ? N_ATR : N_ATR_BASE;
import { POSICOES } from '../config/papeis.ts';
import { FORCA } from '../config/forca.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';
import { escolherOnze } from '../match/onze.ts';
import { calcularRatings } from '../match/ratings.ts';

const GR_ATR = ATRIBUTOS.map((a) => a.grupo === 'guarda_redes');

/** Força-alvo de um clube (Fase 1, sem choque de forma). */
export function forcaAlvo(w: World, c: number): number {
  const l = w.liga[c];
  const fd = l >= 0 ? w.ligas[l].regras.forca_desportiva : 50;
  const f = w.reputacao[c] * (FORCA.base + (FORCA.peso_forca_desportiva * fd) / 100);
  // Ligas com o OVR-alvo comprimido (GERACAO_JOGADORES.ajuste_liga): a força-alvo acompanha, senão a afinação voltava a
  // subir os atributos até à força antiga.
  const aj = l >= 0 && w.fonte === 'fm27' ? G.ajuste_liga[w.ligas[l].regras.id] : undefined;
  return aj ? (ovrAlvoClube(w, c) - G.ovr_base) / G.ovr_por_forca : f;
}

/** Força (média ataque/defesa, antes de modificadores) do onze que o treinador escolhe. */
export function forcaOnze(w: World, c: number, t: Treinador, dia: number): number {
  const st = w.jogadores!;
  const e = escolherOnze(st, w.plantel[c], t, dia, Rng.de(1, 'afinacao', c));
  const r = calcularRatings(st, e.onze);
  return (r.forcaAtaque + r.forcaDefesa) / 2;
}

export function afinarPlantel(w: World, c: number, t: Treinador, dia: number, rng: Rng): number {
  const st = w.jogadores!;
  const gerados = w.plantel[c].filter((j) => st.origem[j] === 0);
  if (!gerados.length) return 0;
  // Ligas comprimidas (18/12/2026): o alvo é o OVR médio dos 11 melhores, independente do treinador.
  const l = w.liga[c];
  const porOvr = l >= 0 && w.fonte === 'fm27' && !!G.ajuste_liga[w.ligas[l].regras.id];
  const alvo = porOvr ? ovrAlvoClube(w, c) : forcaAlvo(w, c);
  const medir = porOvr ? () => { const o = w.plantel[c].map((j) => st.ovrNat(j)).sort((a, b) => b - a).slice(0, 11); return o.reduce((s, x) => s + x, 0) / Math.max(1, o.length); } : () => forcaOnze(w, c, t, dia);
  let dif = 0;
  for (let it = 0; it < A.iteracoes; it++) {
    dif = alvo - medir();
    if (Math.abs(dif) <= (porOvr ? A.tolerancia_ovr : A.tolerancia)) break;
    const passo = Math.max(-A.passo_maximo, Math.min(A.passo_maximo, dif / (porOvr ? A.ovr_por_ponto : A.forca_por_ponto)));
    const base = Math.trunc(passo), frac = Math.abs(passo - base), sinal = Math.sign(passo);
    for (const j of gerados) {
      // Atributos de guarda-redes só se mexem nos guarda-redes (nos de campo ficam baixos, como gerados).
      const gr = POSICOES[st.posNat[j]] === 'GR';
      for (let k = 0; k < N_AFINAR; k++) {
        if (!gr && GR_ATR[k]) continue;
        const d = base + (rng.next() < frac ? sinal : 0);
        if (d) st.atr[j * N_ATR + k] = Math.max(1, Math.min(20, st.atr[j * N_ATR + k] + d));
      }
      st.recalcular(j);
      st.pot[j] = Math.max(st.pot[j], st.ovrNat(j));
    }
  }
  return dif;
}

/** Recalcula a correcção da deriva dos clubes indicados (início de época). */
export function corrigirDeriva(w: World, clubes: number[], dia: number) {
  const m = w.motor!;
  if (m.correcao.length < w.clubes.length) { const n = new Float32Array(w.clubes.length); n.set(m.correcao); m.correcao = n; }
  for (const c of clubes) {
    const d = DV.reversao * (forcaAlvo(w, c) - forcaOnze(w, c, m.treinadores[c], dia));
    m.correcao[c] = Math.max(-DV.limite, Math.min(DV.limite, d));
  }
}
