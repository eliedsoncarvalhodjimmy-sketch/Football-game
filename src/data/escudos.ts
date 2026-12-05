// Prompt 14: o que o escudo de um clube precisa, preso às cores (ver `Cores` em types.ts): iniciais para o genérico e,
// no modo fm27, o id do logo. Puro: corre no worker, ao montar o mundo.
import type { Clube, Cores } from './types.ts';
import { INICIAIS } from '../config/logos.ts';

/** Iniciais do nome (até 3): primeira letra das palavras com significado; um nome de uma palavra dá as 3 primeiras letras. */
export function iniciaisClube(nome: string): string {
  const ign = new Set(INICIAIS.ignorar);
  const palavras = nome.replace(/[^\p{L}\p{N}\s.-]/gu, ' ').split(/[\s-]+/).filter((p) => p && !ign.has(p.toLowerCase()) && !/^\d/.test(p));
  const ps = palavras.length ? palavras : nome.split(/\s+/).filter(Boolean);
  if (ps.length === 1) return ps[0].slice(0, INICIAIS.maximo).toUpperCase();
  return ps.slice(0, INICIAIS.maximo).map((p) => p[0]).join('').toUpperCase();
}

/** Cores novas (não partilhadas) com as iniciais e, havendo, o id do logo. */
export function coresComEscudo(c: Clube, comLogo: boolean): Cores {
  const k = [c.cores[0], c.cores[1]] as Cores;
  k.iniciais = iniciaisClube(c.nome);
  if (comLogo && c.folhas_id) k.logo = c.folhas_id;
  return k;
}
