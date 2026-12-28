// Prompt 29: títulos reais dos clubes (data/fm27/titulos_clubes.csv, privado) → estrutura compacta partilhada
// (packs-fm27/_fm27/titulos.json). A ligação ao clube é SEMPRE pelo fm_uid, nunca pelo nome dos títulos: o fm_uid leva ao
// nome do FM (futceo_clubes_fm27.csv) e este ao clube do pacote (coluna fm27 de packs-fm27/<país>/clubes.csv). As linhas sem fm_uid, ou
// com um fm_uid que não está no jogo, ficam só no histórico das competições. Função pura: Node e importação no aparelho.
import { parseCsv } from '../data/csv.ts';
import { juntarPalmares, type FicheiroPalmares, type RelatorioPalmares } from './palmares.ts';

export interface IndiceTitulos {
  versao: 1;
  /** [nome, país, tipo, nível (0 = não é liga)] */
  comps: [string, string, string, number][];
  epocas: string[]; nomes: string[]; grupos: string[];
  /** Clubes do jogo (id) com títulos. */
  clubes: string[];
  /** Linhas em série, 6 números cada: competição, época, ano do título, nome, grupo (−1), clube (−1). */
  linhas: number[];
  /** Clubes do jogo sem fm_uid: não se sabe se têm títulos (mostram "—", nunca 0). */
  semLigacao: string[];
  /** Ano de fundação real (id do clube → ano), das folhas. */
  fundacao: Record<string, number>;
  /** fm_uid → id do clube (para uma importação só com os títulos). */
  uids: Record<string, string>;
  // Prompt 33 (palmares_2026_27.json); faltam num índice importado antes disso.
  /** Linhas (posição ÷ 6) de títulos partilhados. */
  partilhados?: number[];
  /** Títulos de clubes antecessores, fora dos totais: 6 números cada (competição, época, ano, grupo (−1), clube, partilhado 0/1). */
  antecessores?: number[];
  /** Clubes do jogo com o palmarés conhecido: sem linhas têm 0, mesmo num país que o primeiro ficheiro não cobre. */
  cobertos?: string[];
}

export interface RelatorioTitulos { lidas: number; repetidas: number; semUid: number; comUid: number; foraDoJogo: number; uidsDesconhecidos: string[]; clubesComTitulos: number; clubes: number; palmares?: RelatorioPalmares }

interface ClubeJogo { id: string; fm27: string; folhas: string }

/** Clubes do jogo a partir da camada (caminho → texto; serve qualquer prefixo). */
export function clubesDaCamada(ficheiros: Record<string, string>): ClubeJogo[] {
  const out: ClubeJogo[] = [];
  for (const [k, v] of Object.entries(ficheiros)) if (/(^|\/)[^_/][^/]*\/clubes\.csv$/.test(k)) for (const r of parseCsv(v)) out.push({ id: r.id, fm27: r.fm27 ?? '', folhas: r.folhas_id ?? '' });
  return out;
}

const ano = (x: string | undefined) => { const n = Number(x); return Number.isInteger(n) && n > 1800 && n < 2100 ? n : 0; };

/**
 * @param txtClubes futceo_clubes_fm27.csv (nome e fm_uid) ou null: nesse caso usa-se a ligação de uma importação anterior (`anterior`).
 * @param txtFolhas clubes_reais_folhas.csv (ano de fundação) ou null.
 * @param palmares palmares_2026_27.json (Prompt 33) ou null: junta-se no fim, sem repetir.
 */
export function converterTitulos(txtTitulos: string, clubes: ClubeJogo[], txtClubes: string | null, txtFolhas: string | null, anterior?: IndiceTitulos | null, palmares?: FicheiroPalmares | null): { indice: IndiceTitulos; relatorio: RelatorioTitulos } {
  const porFm = new Map<string, string>();
  for (const c of clubes) if (c.fm27) porFm.set(c.fm27, c.id);
  const uids: Record<string, string> = {}, conhecidos = new Set<string>();
  if (txtClubes) for (const r of parseCsv(txtClubes)) { if (!r.fm_uid) continue; conhecidos.add(r.fm_uid); const id = porFm.get(r.nome); if (id) uids[r.fm_uid] = id; }
  else { const existe = new Set(clubes.map((c) => c.id)); for (const [u, id] of Object.entries(anterior?.uids ?? {})) { conhecidos.add(u); if (existe.has(id)) uids[u] = id; } }
  if (!conhecidos.size) throw new Error('títulos: falta a lista de clubes do FM27 (futceo_clubes_fm27.csv) para os ligar pelo fm_uid.');
  const ind: IndiceTitulos = { versao: 1, comps: [], epocas: [], nomes: [], grupos: [], clubes: [], linhas: [], semLigacao: [], fundacao: {}, uids };
  const lista = <T>(arr: T[], m: Map<string, number>, k: string, v: T) => { let i = m.get(k); if (i === undefined) { i = arr.length; arr.push(v); m.set(k, i); } return i; };
  const mC = new Map<string, number>(), mE = new Map<string, number>(), mN = new Map<string, number>(), mG = new Map<string, number>(), mK = new Map<string, number>();
  const vistos = new Set<string>(), desconhecidos = new Set<string>();
  const rel: RelatorioTitulos = { lidas: 0, repetidas: 0, semUid: 0, comUid: 0, foraDoJogo: 0, uidsDesconhecidos: [], clubesComTitulos: 0, clubes: clubes.length };
  for (const r of parseCsv(txtTitulos)) {
    rel.lidas++;
    const chave = [r.competicao, r.grupo, r.epoca, r.fm_uid || r.clube].join('|');
    if (vistos.has(chave)) { rel.repetidas++; continue; }
    vistos.add(chave);
    let k = -1;
    if (r.fm_uid) {
      rel.comUid++;
      if (!conhecidos.has(r.fm_uid)) desconhecidos.add(r.fm_uid);
      const id = uids[r.fm_uid];
      if (id) k = lista(ind.clubes, mK, id, id); else rel.foraDoJogo++;
    } else rel.semUid++;
    ind.linhas.push(
      lista(ind.comps, mC, r.competicao, [r.competicao, r.pais, r.tipo, r.tipo === 'liga' ? Number(r.nivel) || 0 : 0]),
      lista(ind.epocas, mE, r.epoca, r.epoca), ano(r.ano), lista(ind.nomes, mN, r.clube, r.clube),
      r.grupo ? lista(ind.grupos, mG, r.grupo, r.grupo) : -1, k);
  }
  const ligados = new Set(Object.values(uids));
  ind.semLigacao = clubes.filter((c) => !ligados.has(c.id)).map((c) => c.id);
  if (txtFolhas) {
    const f = new Map(parseCsv(txtFolhas).map((r) => [r.id_clube_folhas, ano(r.fundacao)]));
    for (const c of clubes) { const a = f.get(c.folhas); if (a) ind.fundacao[c.id] = a; }
  } else { const existe = new Set(clubes.map((c) => c.id)); for (const [id, a] of Object.entries(anterior?.fundacao ?? {})) if (existe.has(id)) ind.fundacao[id] = a; }
  rel.uidsDesconhecidos = [...desconhecidos];
  if (palmares) rel.palmares = juntarPalmares(ind, palmares);
  rel.clubesComTitulos = ind.clubes.length;
  return { indice: ind, relatorio: rel };
}
