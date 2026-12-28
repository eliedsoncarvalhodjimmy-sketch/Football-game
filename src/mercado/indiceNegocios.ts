// Índice dos negócios em curso por jogador e por comprador (28/12/2026): percorrer a lista inteira para cada jogador visto
// pesava ~15 % das semanas de mercado. A lista só cresce por push ou é trocada por outra; o estado de cada negócio lê-se
// sempre no próprio negócio. Memória fora da gravação; a ordem é a da lista.
import type { Mercado, Negocio } from './mercado.ts';

interface Indice { lista: Negocio[]; n: number; ultimo?: Negocio; jogador: Map<number, Negocio[]>; comprador: Map<number, Negocio[]> }
const memoria = new WeakMap<Mercado, Indice>();
const VAZIO: readonly Negocio[] = [];

function indice(m: Mercado): Indice {
  const l = m.negocios;
  let x = memoria.get(m);
  if (!x || x.lista !== l || l.length < x.n || (x.n > 0 && l[x.n - 1] !== x.ultimo)) memoria.set(m, (x = { lista: l, n: 0, jogador: new Map(), comprador: new Map() }));
  for (; x.n < l.length; x.n++) {
    const n = l[x.n];
    const a = x.jogador.get(n.jogador), b = x.comprador.get(n.comprador);
    if (a) a.push(n); else x.jogador.set(n.jogador, [n]);
    if (b) b.push(n); else x.comprador.set(n.comprador, [n]);
    x.ultimo = n;
  }
  return x;
}

/** Negócios da lista com este jogador (qualquer estado), pela ordem da lista. */
export const negociosDoJogador = (m: Mercado, j: number): readonly Negocio[] => indice(m).jogador.get(j) ?? VAZIO;
/** Negócios da lista em que este clube compra (qualquer estado), pela ordem da lista. */
export const negociosDoComprador = (m: Mercado, c: number): readonly Negocio[] => indice(m).comprador.get(c) ?? VAZIO;
