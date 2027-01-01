// A parte de uma venda que é de outros clubes (% de futura venda): o que lhes cabe, o que fica, e a regra das parcelas.
import type { PartilhaVista } from '../jogo/partilhaVenda.ts';
import { esc, fM } from './ecras.ts';

const pc = (f: number) => `${Math.round(100 * f)}%`;
export const titularesPartilha = (p: PartilhaVista) => p.clubes.map((c) => `${pc(c.pct)} ${c.nome}`).join(', ');
export const ficaPartilha = (p: PartilhaVista | undefined | null, preco: number) => preco * (1 - (p?.total ?? 0));

/** Contas de um preço: oferta, parte de cada clube e o que fica connosco. */
export function htmlPartilha(p: PartilhaVista | undefined | null, preco: number, rotulo: string): string {
  if (!p) return '';
  return `<div class="parte"><div><span>${esc(rotulo)}</span><b>${fM(preco)}</b></div>${p.clubes.map((c) => `<div><span>${pc(c.pct)} de futura venda · ${esc(c.nome)}</span><b class="pj-mau">−${fM(preco * c.pct)}</b></div>`).join('')}
    <div class="parte-tot"><span>Ficas com</span><b>${fM(ficaPartilha(p, preco))}</b></div><small>Se pagarem em parcelas, ${p.clubes.length > 1 ? 'eles recebem a parte deles' : 'o clube recebe a parte dele'} à medida que nós recebemos: ${pc(p.total)} de cada uma.</small></div>`;
}
