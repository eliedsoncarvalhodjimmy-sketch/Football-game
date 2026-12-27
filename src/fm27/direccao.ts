// Direcção real do FM27 (Prompt 16, Bloco A; DECISIONS 269): presidente e director desportivo de cada clube, a partir do
// staff do save (futceo_staff_import.csv) e do presidente_fm27 das folhas. Vai para direccao.csv de cada pacote, em
// packs-fm27/ (uso pessoal, fora do repositório). O arquétipo do presidente sai da personalidade do FM.
import { parseCsv, toCsv } from '../data/csv.ts';
import { ARQUETIPOS_PRESIDENTE, ATRIBUTOS_DD, DD_FM, FUNCOES_FM, SINAIS_PRESIDENTE_FM, type ArquetipoPresidente } from '../config/direccao.ts';
import { PAIS_FM } from '../config/paisesFm.ts';

export const CAB_DIRECCAO = ['clube', 'cargo', 'nome', 'idade', 'pais', 'arquetipo', 'reputacao', ...ATRIBUTOS_DD, 'fm_uid'];

const n = (s: string | undefined) => { const v = Number(s); return Number.isFinite(v) ? v : 0; };
const media = (r: Record<string, string>, cols: string[]) => Math.max(1, Math.min(20, Math.round(cols.reduce((t, c) => t + n(r[c]), 0) / cols.length)));
/** Reputação 1–100 pela capacidade actual (CA 0–200). */
const reputacao = (r: Record<string, string>) => String(Math.max(1, Math.min(100, Math.round(n(r.CA) / 2))));

export function arquetipoFm(r: Record<string, string>): ArquetipoPresidente {
  let m: ArquetipoPresidente = 'prudente', v = -Infinity;
  for (const a of ARQUETIPOS_PRESIDENTE) { const x = media(r, SINAIS_PRESIDENTE_FM[a]); if (x > v) { v = x; m = a; } }
  return m;
}

/** `presidenteFolhas`: id_clube das folhas → nome do presidente_fm27 (preferido quando há mais de um). */
export function converterDireccaoFm(txt: string, idPorFolhas: Map<string, string>, pacoteDe: Map<string, string>, presidenteFolhas: Map<string, string>) {
  const porClube = new Map<string, Record<string, string>[]>();
  for (const r of parseCsv(txt.replace(/^﻿/, ''))) {
    if (![...FUNCOES_FM.presidente, ...FUNCOES_FM.dd].includes(r.funcao)) continue;
    const id = idPorFolhas.get(r.id_clube ?? '');
    if (!id || !pacoteDe.has(id)) continue;
    (porClube.get(id) ?? porClube.set(id, []).get(id)!).push(r);
  }
  const folhaDe = new Map([...idPorFolhas].map(([f, id]) => [id, f]));
  const out = new Map<string, string[][]>();
  const rel = { presidentes: 0, dds: 0, ddTecnico: 0 };
  const push = (pid: string, l: string[]) => (out.get(pid) ?? out.set(pid, []).get(pid)!).push(l);
  const porCa = (a: Record<string, string>, b: Record<string, string>) => n(b.CA) - n(a.CA);
  for (const [id, rs] of porClube) {
    const pid = pacoteDe.get(id)!;
    const alvo = presidenteFolhas.get(folhaDe.get(id) ?? '');
    const pres = rs.filter((r) => r.nome === alvo && FUNCOES_FM.presidente.includes(r.funcao))[0]
      ?? FUNCOES_FM.presidente.map((f) => rs.filter((r) => r.funcao === f).sort(porCa)[0]).find(Boolean);
    if (pres) { push(pid, [id, 'presidente', pres.nome, pres.idade, PAIS_FM[(pres.nacionalidade ?? '').trim()] ?? '', arquetipoFm(pres), reputacao(pres), ...ATRIBUTOS_DD.map(() => ''), '']); rel.presidentes++; }
    const dd = FUNCOES_FM.dd.map((f) => rs.filter((r) => r.funcao === f).sort(porCa)[0]).find(Boolean);
    if (dd) {
      push(pid, [id, 'dd', dd.nome, dd.idade, PAIS_FM[(dd.nacionalidade ?? '').trim()] ?? '', '', reputacao(dd), ...ATRIBUTOS_DD.map((a) => String(media(dd, DD_FM[a]))), dd.fm_uid ?? '']);
      rel.dds++;
      if (dd.funcao !== FUNCOES_FM.dd[0]) rel.ddTecnico++;
    }
  }
  const ficheiros: Record<string, string> = {};
  for (const [pid, l] of out) ficheiros[`${pid}/direccao.csv`] = toCsv(CAB_DIRECCAO, l);
  return { ficheiros, relatorio: rel };
}
