// A parte de uma venda nossa que pertence a outros clubes (% de futura venda), para mostrar antes e durante a negociação.
import type { World } from '../engine/world.ts';

/** Quem recebe e que fracção do preço; `total` é a soma. null = a venda é toda nossa. */
export interface PartilhaVista { clubes: { nome: string; pct: number }[]; total: number }

/** `para` = comprador (−1: ainda não se sabe). O titular que compra o jogador não recebe a própria parte. */
export function partilhaVenda(w: World, j: number, de: number, para = -1): PartilhaVista | null {
  const p = w.mercado!.direitos.previsao(j, de, para);
  return p.length ? { clubes: p.map((x) => ({ nome: w.clubes[x.clube].nome, pct: x.fraccao })), total: p.reduce((a, x) => a + x.fraccao, 0) } : null;
}
