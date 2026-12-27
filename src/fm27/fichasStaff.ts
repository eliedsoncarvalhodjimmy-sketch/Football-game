// Fichas do staff do FM27 (Prompt 30): todas as funções técnicas do save num ficheiro compacto (`_fm27/staff.csv`, privado,
// packs-fm27/), com os 22 atributos, a personalidade e as aptidões numa cadeia de 44 letras. O mundo novo e as gravações
// antigas ligam-se por fm_uid. `_fm27/staff_topo.csv` (editável) fixa o OVR e o POT dos treinadores de topo.
import { parseCsv, toCsv } from '../data/csv.ts';
import { SEMANAS_ANO, STAFF_FM } from '../config/fm27.ts';
import { PAIS_FM } from '../config/paisesFm.ts';
import { APTIDAO_DEDUZ, APTIDOES, ATRIBUTOS_FM, FUNCAO_FM, FUNCAO_POR_DEDUZIR, FUNCOES_FM_LISTA, GRUPO_DA_APTIDAO, N_APT, N_FM, N_PERS, PERSONALIDADE, type GrupoStaff } from '../config/staffOvr.ts';
import { chaveNome } from '../players/fotosEditadas.ts';

const CAB = ['uid', 'nome', 'f', 'clube', 'sec', 'nasc', 'idade', 'pais', 'ca', 'pa', 'salario', 'fim', 'x'];
const n = (s: string | undefined) => { const v = Number(s); return Number.isFinite(v) ? v : 0; };
const letra = (v: number) => String.fromCharCode(65 + Math.max(0, Math.min(20, Math.round(v))));

export interface RelatorioFichas { total: number; fora: number; semClubeNoJogo: number; deduzidas: number; semFuncao: string[]; porGrupo: Record<string, number> }

/** `txt`: o CSV do staff já ligado aos clubes das folhas (as colunas de atributos podem vir em inglês ou nos nomes do importador). */
export function converterFichasFm(txt: string, idPorFolhas: Map<string, string>, pacoteDe: Map<string, string>): { csv: string; relatorio: RelatorioFichas } {
  const rel: RelatorioFichas = { total: 0, fora: 0, semClubeNoJogo: 0, deduzidas: 0, semFuncao: [], porGrupo: {} }, out: string[][] = [];
  const col = (r: Record<string, string>, c: string) => n(r[c] ?? r[STAFF_FM.colunasSave[c] ?? '']);
  for (const r of parseCsv(txt.replace(/^\uFEFF/, ''))) {
    let f = (r.funcao ?? '').trim();
    if (!FUNCAO_FM[f] && FUNCAO_POR_DEDUZIR.includes(f)) {
      // Função por identificar: a secundária, senão a de maior aptidão (se for clara).
      const sec = (r.funcao_secundaria ?? '').trim();
      const ap = APTIDOES.map((a) => [a, n(r[`aptidao_${a}`])] as const).sort((a, b) => b[1] - a[1])[0];
      f = FUNCAO_FM[sec] ? sec : ap[1] >= APTIDAO_DEDUZ ? GRUPO_DA_APTIDAO[ap[0]] : '';
      if (!f) { rel.semFuncao.push(r.nome); continue; }
      rel.deduzidas++;
    }
    const g = FUNCAO_FM[f];
    if (!g || !r.fm_uid) { rel.fora++; continue; }
    const id = idPorFolhas.get(r.id_clube ?? '') ?? '', clube = pacoteDe.has(id) ? id : '';
    if (!clube) rel.semClubeNoJogo++;
    rel.total++; rel.porGrupo[g] = (rel.porGrupo[g] ?? 0) + 1;
    const x = [...ATRIBUTOS_FM.map((a) => Math.max(1, col(r, a.fm))), ...PERSONALIDADE.map((p) => n(r[`personalidade_${p}`])), ...APTIDOES.map((a) => n(r[`aptidao_${a}`]))].map(letra).join('');
    out.push([r.fm_uid, r.nome, String(FUNCOES_FM_LISTA.indexOf(f)), clube, r.equipa === 'principal' ? '' : '1', r.data_nascimento ?? '', r.idade ?? '', PAIS_FM[(r.nacionalidade ?? '').trim()] ?? '',
      r.CA ?? '', r.PA ?? '', n(r.salario_semanal) ? String(Math.round(n(r.salario_semanal) * SEMANAS_ANO)) : '', r.contrato_fim ?? '', x]);
  }
  return { csv: toCsv(CAB, out), relatorio: rel };
}

// ---------------------------------------------------------------- leitura (sob pedido, no aparelho)

export interface FichaFm {
  uid: number; nome: string; grupo: GrupoStaff; funcao: number; clube: string; sec: boolean; idade: number; pais: string;
  ca: number; pa: number; salario: number; fim: number; atr: number[]; pers: number[]; apt: number[];
}
export interface TopoStaff { uid: number; nome: string; ovr: number; pot: number }
export interface TextosStaffFm { fichas: string; topo: string }

let textos: TextosStaffFm | null = null, nomes: Record<string, string> = {};
let lidas: Map<number, FichaFm> | null = null, porNome: Map<string, FichaFm[]> | null = null, topoLido: TopoStaff[] | null = null;

/** Liga os textos dos dados (null no modo gerado); `nomesEditados`: fm_uid → nome mudado no editor de base de dados. */
export function definirStaffFm(t: TextosStaffFm | null, nomesEditados: Record<string, string> = {}) { textos = t; nomes = nomesEditados; lidas = porNome = topoLido = null; }
/** Liberta a memória da leitura (os textos ficam). */
export function libertarStaffFm() { lidas = porNome = null; }
export const temStaffFm = () => !!textos?.fichas;

export function fichasFm(): Map<number, FichaFm> {
  if (lidas) return lidas;
  lidas = new Map();
  for (const l of textos?.fichas ? parseCsv(textos.fichas) : []) {
    const x = Array.from(l.x, (c) => c.charCodeAt(0) - 65), uid = Number(l.uid), fim = l.fim ? Math.floor(Date.parse(`${l.fim}T00:00:00Z`) / 864e5) : 0;
    lidas.set(uid, {
      uid, nome: nomes[l.uid] ?? l.nome, funcao: Number(l.f), grupo: FUNCAO_FM[FUNCOES_FM_LISTA[Number(l.f)]], clube: l.clube, sec: l.sec === '1', idade: Number(l.idade) || 45, pais: l.pais,
      ca: Number(l.ca), pa: Number(l.pa), salario: Number(l.salario) || 0, fim: Number.isFinite(fim) ? fim : 0,
      atr: x.slice(0, N_FM), pers: x.slice(N_FM, N_FM + N_PERS), apt: x.slice(N_FM + N_PERS, N_FM + N_PERS + N_APT),
    });
  }
  return lidas;
}
/** Pela pessoa (gravações antigas sem fm_uid): nome, função e, se houver mais de um, o clube. */
export function fichaFmPorNome(nome: string, grupo: GrupoStaff, clube?: string): FichaFm | undefined {
  if (!porNome) { porNome = new Map(); for (const f of fichasFm().values()) { const k = chaveNome(f.nome); (porNome.get(k) ?? porNome.set(k, []).get(k)!).push(f); } }
  const c = (porNome.get(chaveNome(nome)) ?? []).filter((f) => f.grupo === grupo);
  return c.length > 1 ? c.find((f) => f.clube === clube) : c[0];
}
export function lerTopo(txt: string): TopoStaff[] {
  return parseCsv(txt.replace(/^\uFEFF/, '')).map((l) => ({ uid: Number(l.fm_uid) || 0, nome: l.nome, ovr: Number(l.ovr), pot: Number(l.pot) })).filter((t) => t.ovr > 0 && t.pot >= t.ovr);
}
/** Valores fixados para um treinador de topo (pelo fm_uid; pelo nome só para quem não tem ficha no save). */
export function topoDe(uid: number, nome?: string): TopoStaff | undefined {
  topoLido ??= textos?.topo ? lerTopo(textos.topo) : [];
  return uid ? topoLido.find((t) => t.uid === uid) : nome ? topoLido.find((t) => !t.uid && chaveNome(t.nome) === chaveNome(nome)) : undefined;
}
