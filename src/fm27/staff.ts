// Staff real do FM27 (DECISIONS 263): converte futceo_staff_import.csv (staff do save já ligado aos clubes das folhas) em
// staff.csv (cargos do jogo) e treinadores.csv (treinador principal) de cada pacote. Mapa de funções e atributos em
// config/fm27.ts (STAFF_FM). Uso pessoal: os ficheiros vão para packs-fm27/, fora do repositório.
import { parseCsv, toCsv } from '../data/csv.ts';
import { STAFF_FM, SEMANAS_ANO } from '../config/fm27.ts';
import { STAFF as S } from '../config/staff.ts';
import { CARGO_POR_ID } from '../config/cargos.ts';
import { PAIS_FM } from '../config/paisesFm.ts';

export const CAB_STAFF = ['id', 'nome', 'funcao', 'clube', 'nivel', 'salario', 'origem', 'idade', 'pais', 'contrato_fim', 'area',
  ...Object.keys(STAFF_FM.atributos)];
export const CAB_TREINADORES = ['clube', 'nome', 'pais', 'idade', 'salario', 'contrato_fim', 'origem', ...Object.keys(STAFF_FM.treinador), 'fm_uid'];

export interface RelatorioStaff { linhas: number; clubes: number; semClube: number; treinadores: number; porCargo: Record<string, number> }

const n = (s: string | undefined) => { const v = Number(s); return Number.isFinite(v) ? v : 0; };
const media = (r: Record<string, string>, cols: string[]) => Math.max(1, Math.min(20, Math.round(cols.reduce((t, c) => t + n(r[c]), 0) / cols.length)));

/**
 * Staff do save tal como sai do fmsave (`futceo_staff_fm27.csv`, sem `id_clube`) → o formato do importador: liga cada pessoa
 * ao clube das folhas pelo mapa de clubes (liga + nome do clube no FM27; sem a liga, pelo nome se for único). Um ficheiro que
 * já traga `id_clube` (`futceo_staff_import.csv`) passa como está (DECISIONS 290).
 */
export function ligarStaffAoMapa(txtStaff: string, txtMapa: string): { txt: string; ligados: number; semClube: number } {
  const linhas = parseCsv(txtStaff.replace(/^\uFEFF/, ''));
  if (!linhas.length || 'id_clube' in linhas[0]) return { txt: txtStaff, ligados: linhas.filter((r) => r.id_clube).length, semClube: 0 };
  const porLiga = new Map<string, string>(), porNome = new Map<string, string | null>();
  for (const m of parseCsv(txtMapa.replace(/^\uFEFF/, ''))) {
    if (!m.clube_fm27 || !m.id_clube_folhas) continue;
    porLiga.set(`${m.liga}|${m.clube_fm27}`, m.id_clube_folhas);
    porNome.set(m.clube_fm27, porNome.has(m.clube_fm27) && porNome.get(m.clube_fm27) !== m.id_clube_folhas ? null : m.id_clube_folhas);
  }
  let ligados = 0, semClube = 0;
  // As colunas de atributos do save vêm em inglês: passam aos nomes que a conversão lê (sem isto, todos ficavam em 1).
  const nomeCol = (c: string) => STAFF_FM.colunasSave[c] ?? c;
  const saida = linhas.map((r) => {
    const id = porLiga.get(`${r.liga_futceo}|${r.clube}`) ?? porNome.get(r.clube) ?? '';
    if (id) ligados++; else semClube++;
    return { ...Object.fromEntries(Object.entries(r).map(([k, v]) => [nomeCol(k), v])), id_clube: id } as Record<string, string>;
  });
  const cab = [...Object.keys(linhas[0]).map(nomeCol), 'id_clube'];
  return { txt: toCsv(cab, saida.map((r) => cab.map((c) => r[c] ?? ''))), ligados, semClube };
}

/** `idPorFolhas`: id_clube das folhas → id do clube no jogo; `pacoteDe`: id do clube → pacote. */
export function converterStaffFm(txt: string, idPorFolhas: Map<string, string>, pacoteDe: Map<string, string>): { staff: Map<string, string[][]>; treinadores: Map<string, string[][]>; relatorio: RelatorioStaff } {
  const linhas = parseCsv(txt.replace(/^﻿/, ''));
  const porClube = new Map<string, Record<string, string>[]>();
  let semClube = 0;
  for (const r of linhas) {
    const id = idPorFolhas.get(r.id_clube ?? '');
    if (!id || !pacoteDe.has(id)) { semClube++; continue; }
    (porClube.get(id) ?? porClube.set(id, []).get(id)!).push(r);
  }
  const staff = new Map<string, string[][]>(), treinadores = new Map<string, string[][]>();
  const porCargo: Record<string, number> = {};
  const push = (m: Map<string, string[][]>, pid: string, linha: string[]) => (m.get(pid) ?? m.set(pid, []).get(pid)!).push(linha);
  const salario = (r: Record<string, string>) => (n(r.salario_semanal) ? String(Math.round(n(r.salario_semanal) * SEMANAS_ANO)) : '');
  const pais = (r: Record<string, string>) => PAIS_FM[(r.nacionalidade ?? '').trim()] ?? '';
  for (const [id, rs] of porClube) {
    const pid = pacoteDe.get(id)!;
    const porCa = (a: Record<string, string>, b: Record<string, string>) => n(b.CA) - n(a.CA);
    const naEquipa = (r: Record<string, string>, eq: string) => eq === 'qualquer' || r.equipa === eq;
    // Treinador principal da equipa principal (o de maior CA, se houver mais de um).
    const tp = rs.filter((r) => r.funcao === 'treinador principal' && r.equipa === 'principal').sort(porCa)[0];
    if (tp) {
      push(treinadores, pid, [id, tp.nome, pais(tp), tp.idade, salario(tp), tp.contrato_fim ?? '', 'real', ...Object.values(STAFF_FM.treinador).map((cols) => String(media(tp, cols))), tp.fm_uid ?? '']);
    }
    const usados = new Set<Record<string, string>>(tp ? [tp] : []);
    for (const [cargo, def] of Object.entries(STAFF_FM.cargos)) {
      const quantos = cargo === 'olheiro' ? S.olheiros_max : 1;
      let cands: Record<string, string>[] = [];
      for (const f of def.funcoes) cands.push(...rs.filter((r) => r.funcao === f && naEquipa(r, def.equipa) && !usados.has(r)).sort(porCa));
      cands = cands.slice(0, quantos);
      for (const r of cands) {
        usados.add(r);
        const attrs = CARGO_POR_ID[cargo as keyof typeof CARGO_POR_ID].atributos.filter((a) => a !== 'estilo');
        const vals = Object.fromEntries(Object.entries(STAFF_FM.atributos).map(([a, cols]) => [a, attrs.includes(a as never) ? String(media(r, cols)) : '']));
        const nivelVals = attrs.map((a) => Number(vals[a]) || 0).filter(Boolean);
        const nivel = nivelVals.length ? Math.round(nivelVals.reduce((t, x) => t + x, 0) / nivelVals.length) : 10;
        const area = cargo === 'coach' ? Object.entries(STAFF_FM.areas).sort((a, b) => n(r[b[1]]) - n(r[a[1]]))[0][0] : '';
        push(staff, pid, [`fm${r.fm_uid}`, r.nome, cargo, id, String(nivel), salario(r), 'real', r.idade, pais(r), r.contrato_fim ?? '', area,
          ...Object.keys(STAFF_FM.atributos).map((a) => vals[a])]);
        porCargo[cargo] = (porCargo[cargo] ?? 0) + 1;
      }
    }
  }
  const nTreinadores = [...treinadores.values()].reduce((t, x) => t + x.length, 0);
  return { staff, treinadores, relatorio: { linhas: linhas.length, clubes: porClube.size, semClube, treinadores: nTreinadores, porCargo } };
}

export function ficheirosStaff(r: ReturnType<typeof converterStaffFm>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [pid, l] of r.staff) out[`${pid}/staff.csv`] = toCsv(CAB_STAFF, l);
  for (const [pid, l] of r.treinadores) out[`${pid}/treinadores.csv`] = toCsv(CAB_TREINADORES, l);
  return out;
}
