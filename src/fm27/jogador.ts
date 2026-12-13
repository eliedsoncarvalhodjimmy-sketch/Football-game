// Conversão de uma linha do CSV do FM27 (Prompt 13) para os campos de um jogador do jogo.
// Puro e determinístico: os ocultos que o CSV não traz sorteiam-se com semente = fm_uid.
import { ATRIBUTOS, N_ATR, N_OCU, IDX, IDX_OCU, DERIVADOS_ATR, type IdAtributo } from '../config/atributos.ts';
import { IDX_POS, type Posicao } from '../config/papeis.ts';
import { MAPA_ATRIBUTOS, MAPA_OCULTOS, OCULTOS_GERADOS, MAPA_POSICOES, POTENCIAL_FM, PE_AMBOS_MIN } from '../config/fm27.ts';
import { ESCALA_OVR } from '../config/ovr.ts';
import { ovrContinuo } from '../players/store.ts';
import { Rng } from '../core/rng.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export interface JogadorFm {
  fmUid: number;
  atr: Uint8Array;
  ocu: Uint8Array;
  peEsq: number;
  peDir: number;
  /** 0 direito, 1 esquerdo, 2 ambos. */
  pe: number;
  posNat: Posicao;
  /** Posições secundárias (sem repetir a natural). */
  secundarias: Posicao[];
  ca: number;
  pa: number;
}

/** Posições do FM ("DR;WBR", secundárias "AMR;MR") → natural + secundárias do jogo. Desconhecidas ignoram-se. */
export function mapearPosicoes(posicao: string, secundarias: string): { nat: Posicao; sec: Posicao[] } | null {
  const prim = posicao.split(';').map((p) => MAPA_POSICOES[p.trim()]).filter(Boolean);
  if (!prim.length) return null;
  const nat = prim[0];
  const sec: Posicao[] = [];
  for (const p of [...prim.slice(1), ...secundarias.split(';').map((x) => MAPA_POSICOES[x.trim()])]) if (p && p !== nat && !sec.includes(p)) sec.push(p);
  return { nat, sec };
}

/** Potencial (escala do OVR) a partir do PA: a mesma conversão do CA → OVR, nunca abaixo do OVR, máximo 95. */
export function potencialDePa(pa: number, ovr: number): number {
  const p = Math.round(ESCALA_OVR.alfa + ESCALA_OVR.beta * pa);
  return Math.max(ovr, Math.min(POTENCIAL_FM.maximo, p));
}

/** Atributos derivados (passe longo, jogo com os pés, bolas paradas) a partir dos do CSV. */
export function derivar(atr: Uint8Array) {
  for (const [id, pesos] of Object.entries(DERIVADOS_ATR) as [IdAtributo, Record<string, number>][]) {
    let s = 0;
    for (const [k, w] of Object.entries(pesos)) s += w * atr[IDX[k as IdAtributo]];
    atr[IDX[id]] = clamp(Math.round(s), 1, 20);
  }
}

export function converterJogadorFm(r: Record<string, string>): JogadorFm | null {
  const pos = mapearPosicoes(r.posicao ?? '', r.posicoes_secundarias ?? '');
  if (!pos) return null;
  const fmUid = Number(r.fm_uid);
  const atr = new Uint8Array(N_ATR);
  for (const [col, id] of Object.entries(MAPA_ATRIBUTOS)) atr[IDX[id]] = clamp(Math.round(Number(r[col]) || 1), 1, 20);
  derivar(atr);
  const ocu = new Uint8Array(N_OCU);
  for (const [col, id] of Object.entries(MAPA_OCULTOS)) ocu[IDX_OCU[id]] = clamp(Math.round(Number(r[col]) || 10), 1, 20);
  // Ocultos que o FM27 não exporta: sorteados por fm_uid, ligeiramente correlacionados (determinação, jogos importantes).
  const rng = Rng.de(0, 'fm27-ocultos', fmUid);
  for (const [id, g] of Object.entries(OCULTOS_GERADOS)) {
    let v = g.media + rng.normal(0, g.desvio);
    if (g.base && g.correlacao) {
      const b = g.base in IDX ? atr[IDX[g.base as IdAtributo]] : ocu[IDX_OCU[g.base as keyof typeof IDX_OCU]];
      v += g.correlacao * (b - (g.media_base ?? 10));
    }
    ocu[IDX_OCU[id as keyof typeof IDX_OCU]] = clamp(Math.round(v), 1, 20);
  }
  const peEsq = clamp(Math.round(Number(r.pe_esquerdo) || 1), 1, 20);
  const peDir = clamp(Math.round(Number(r.pe_direito) || 1), 1, 20);
  const pe = Math.min(peEsq, peDir) >= PE_AMBOS_MIN ? 2 : peEsq > peDir ? 1 : 0;
  return { fmUid, atr, ocu, peEsq, peDir, pe, posNat: pos.nat, secundarias: pos.sec, ca: Number(r.CA) || 0, pa: Number(r.PA) || 0 };
}

/** OVR (1–100) de um jogador convertido numa posição, pela fórmula calibrada contra o CA. */
export function ovrFm(j: JogadorFm, pos: Posicao = j.posNat): number {
  return clamp(Math.round(ovrContinuo(j.atr, 0, Math.min(j.peEsq, j.peDir), IDX_POS[pos])), 1, 100);
}

/** Lista dos atributos do CSV que não têm correspondência (deve ficar vazia). */
export function colunasSemCorrespondencia(cabecalho: string[]): string[] {
  const conhecidas = new Set([...Object.keys(MAPA_ATRIBUTOS), ...Object.keys(MAPA_OCULTOS)]);
  const inicio = cabecalho.indexOf('crossing'), fim = cabecalho.indexOf('concentration');
  return cabecalho.slice(inicio, fim + 1).filter((c) => !conhecidas.has(c));
}

export const ATRIBUTOS_DERIVADOS = Object.keys(DERIVADOS_ATR);
export { ATRIBUTOS };
