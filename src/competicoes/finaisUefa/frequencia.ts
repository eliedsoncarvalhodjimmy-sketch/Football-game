// Prompt 28 §9: frequência das notícias e mensagens das finais UEFA (Definições: Todas / Essenciais / Mínimo).
// Cada notícia ou mensagem das finais tem uma importância `fin` (2 essencial mínima, 1 essencial, 0 pormenor).
import { CHAVE_FREQ_FINAIS, FINAIS_UEFA } from '../../config/finais_uefa.ts';

export type FreqFinais = 'todas' | 'essenciais' | 'minimo';
export const NOMES_FREQ_FINAIS: Record<FreqFinais, string> = { todas: 'Todas', essenciais: 'Essenciais', minimo: 'Mínimo' };
const LIMIAR: Record<FreqFinais, number> = { todas: 0, essenciais: 1, minimo: 2 };

/** Mostra-se? (itens sem `fin` não são das finais: mostram-se sempre). */
export const mostrarFinais = (fin: number | null | undefined, freq: FreqFinais) => fin === null || fin === undefined || fin >= LIMIAR[freq];

export function lerFreqFinais(ls: { getItem(k: string): string | null } | null = typeof localStorage !== 'undefined' ? localStorage : null): FreqFinais {
  const v = ls?.getItem(CHAVE_FREQ_FINAIS);
  return v === 'todas' || v === 'essenciais' || v === 'minimo' ? v : FINAIS_UEFA.frequencia_omissao as FreqFinais;
}
