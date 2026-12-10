// Livres do save FM27 (pedido do utilizador, fecho da extração): quem não tem contrato com um clube ou selecção
// não entra na camada de jogo. A lista exportada (data/fm27/livres_fm27.json, privada) fica à parte, só para
// consulta e mercado de livres. Nada disto existe no modo gerado.
import { parseCsv, toCsv } from '../data/csv.ts';

export interface PessoaLivre { fm_uid: string | number; nome: string; idade?: number; nacionalidade?: string; CA?: number | null; PA?: number | null; [k: string]: unknown }
export interface ListaLivresFm27 { jogadores: PessoaLivre[]; treinadores: PessoaLivre[]; staff: PessoaLivre[]; criterios?: Record<string, string>; contagens?: Record<string, unknown> }
export interface RetiradosLivres { jogadores: number; treinadores: number; staff: number }

/** Lê livres_fm27.json; texto vazio dá lista vazia. */
export function lerLivresFm27(txt: string): ListaLivresFm27 {
  if (!txt.trim()) return { jogadores: [], treinadores: [], staff: [] };
  const d = JSON.parse(txt.replace(/^﻿/, '')) as Partial<ListaLivresFm27>;
  return { jogadores: d.jogadores ?? [], treinadores: d.treinadores ?? [], staff: d.staff ?? [], criterios: d.criterios, contagens: d.contagens };
}

const uids = (l: PessoaLivre[]) => new Set(l.map((p) => String(p.fm_uid)));

/** Jogador da importação que é livre: sem clube no save ou presente na lista de livres. */
export function jogadorLivre(r: Record<string, string>, livres: Set<string>): boolean {
  return !(r.clube ?? '').trim() || livres.has(String(r.fm_uid ?? ''));
}

/** Tira do CSV de staff quem é livre (sem clube nenhum no save, nem no jogo, ou na lista de livres). Staff de um clube
 *  do save que não está no jogo não é livre: continua a ser contado como "sem clube no jogo" pelo conversor. Devolve o texto (o original, se nada sair) e as contagens. */
export function filtrarStaffLivre(txt: string, lista: ListaLivresFm27): { txt: string; retirados: Omit<RetiradosLivres, 'jogadores'> } {
  const ret = { treinadores: 0, staff: 0 };
  if (!txt) return { txt, retirados: ret };
  const livres = new Set([...uids(lista.treinadores), ...uids(lista.staff)]);
  const linhas = parseCsv(txt);
  const ficam = linhas.filter((r) => {
    const semClube = !(r.id_clube ?? '').trim() && !(r.clube_fm27 ?? '').trim();
    const livre = semClube || livres.has(String(r.fm_uid ?? ''));
    if (livre) { if (r.funcao === 'treinador principal') ret.treinadores++; else ret.staff++; }
    return !livre;
  });
  if (ficam.length === linhas.length) return { txt, retirados: ret };
  const cab = Object.keys(linhas[0]);
  return { txt: toCsv(cab, ficam.map((r) => cab.map((h) => r[h] ?? ''))), retirados: ret };
}

export const uidsJogadoresLivres = (l: ListaLivresFm27) => uids(l.jogadores);

/** Ficheiro da lista própria (overlay privado): só consulta e mercado de livres. */
export function ficheiroLivres(l: ListaLivresFm27): string {
  return JSON.stringify({ uso: 'consulta e mercado de livres; não entram na camada de jogo', criterios: l.criterios ?? {}, jogadores: l.jogadores, treinadores: l.treinadores, staff: l.staff });
}

/** Livres que já ficaram de fora na extração do save (contagens do livres_fm27.json), por tipo; undefined sem contagens. */
export function foraNaExtracao(l: ListaLivresFm27): RetiradosLivres | undefined {
  const c = l.contagens as Record<string, number> | undefined;
  if (!c || c.jogadores_sem_clube === undefined) return undefined;
  return { jogadores: c.jogadores_sem_clube, treinadores: c.staff_livres_classificados_treinador ?? 0, staff: c.staff_livres_classificados_staff ?? 0 };
}
