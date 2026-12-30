// Prompt 35: bilhetes de época reais (data/fm27/bilhetes_epoca_reais.csv, privado) → colunas de financas.csv da camada FM27.
// A ligação é SEMPRE pelo fm_uid (o FM27 troca alguns nomes). O que já estiver escrito à mão nessas colunas fica. Puro.
import { parseCsv, toCsv } from '../data/csv.ts';
import { clubesDaCamada } from './titulos.ts';

export const COLUNAS_BILHETES = ['lugares_anuais', 'tecto_lugares_anuais', 'preco_lugar_anual'] as const;

/** `ficheiros`: caminho → texto (clubes.csv e financas.csv da camada). Devolve só os financas.csv que mudaram. */
export function aplicarBilhetesReais(ficheiros: Record<string, string>, txtReais: string, txtClubes: string): { mudados: Record<string, string>; ligados: number; semClube: string[] } {
  const porFm = new Map(clubesDaCamada(ficheiros).filter((c) => c.fm27).map((c) => [c.fm27, c.id])), porUid = new Map<string, string>();
  for (const r of parseCsv(txtClubes)) { const id = porFm.get(r.nome); if (r.fm_uid && id) porUid.set(r.fm_uid, id); }
  const reais = new Map<string, Record<string, string>>(), semClube: string[] = [];
  for (const r of parseCsv(txtReais)) { const id = porUid.get(r.fm_uid); if (id) reais.set(id, r); else semClube.push(r.fm_uid); }
  const mudados: Record<string, string> = {};
  let ligados = 0;
  for (const [f, txt] of Object.entries(ficheiros)) {
    if (!/financas\.csv$/.test(f)) continue;
    const ls = parseCsv(txt);
    if (!ls.some((l) => reais.has(l.clube))) continue;
    const cab = [...Object.keys(ls[0]), ...COLUNAS_BILHETES.filter((k) => !(k in ls[0]))];
    for (const l of ls) { const r = reais.get(l.clube); if (!r) continue; ligados++; for (const k of COLUNAS_BILHETES) if (r[k] && !l[k]) l[k] = r[k]; }
    mudados[f] = toCsv(cab, ls.map((l) => cab.map((k) => l[k] ?? '')));
  }
  return { mudados, ligados, semClube };
}
