// Efeitos do staff (Prompt 31): o valor das 22 áreas de cada clube, tirado dos atributos de quem lá trabalha, e o efeito
// e (−1 a +1; 0 na mediana do mundo). O jogo só lê daqui; os números estão em config/staffEfeitos.ts. Puro: a cache é
// um derivado do estado (não se grava) e refaz-se quando muda o staff, uma ficha ou um cargo.
import {
  ADAPTACAO_PAIS as AP, AREAS, EVOLUCAO_STAFF_JOGADORES as EVJ, FALTA_STAFF as FS, LESOES_STAFF as LS, MAPA_TREINO, MEDICO_CHEFE as MCH, NEGOCIACAO_STAFF as NS, PESOS_AREA, SCOUTING_STAFF as SS, TECTOS,
  type PapelStaff,
} from '../config/staffEfeitos.ts';
import { ATRIBUTOS_FM, GRUPO_DO_CARGO, IFM, N_FM, type AtributoFM, type GrupoFicha } from '../config/staffOvr.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { grupoDaFuncao } from './quadro.ts';
import { FUNCOES_FM_LISTA } from '../config/staffOvr.ts';
import { ctDaFicha, type CtFases } from '../coaches/ct.ts';
import { hash32 } from '../core/rng.ts';
import type { Cargo } from '../config/staff.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const IDS_AREA = ATRIBUTOS_FM.map((a) => a.id) as AtributoFM[];
/** Áreas em que cada papel conta. */
const AREAS_DO_PAPEL = (() => { const m = {} as Record<PapelStaff, number[]>; IDS_AREA.forEach((a, k) => { for (const p of AREAS[a].quem) (m[p] ??= []).push(k); }); return m; })();
const PAPEL_GRUPO: Partial<Record<GrupoFicha, PapelStaff>> = { adjunto: 'adjunto', campo: 'campo', gr: 'gr', preparador: 'preparador', cientista: 'cientista', bolas_paradas: 'bolas_paradas', olheiro: 'olheiro', analista: 'analista', fisio: 'fisio', medico: 'medico', formacao: 'formacao', dd: 'dd', treinador: 'base' };
const ANALISTA_RECRUTAMENTO = FUNCOES_FM_LISTA.indexOf('analista de recrutamento');
const TREINADORES: PapelStaff[] = ['principal', 'adjunto', 'campo', 'gr', 'preparador', 'bolas_paradas'];

export interface PessoaArea { id: string; papel: PapelStaff; /** Rendimento (1 = todo; menos nos primeiros meses num país novo). */ rend: number }
export interface EfeitosClube {
  valor: Float32Array; e: Float32Array;
  /** Quem mais pesa em cada área (null: ninguém). */
  resp: (string | null)[];
  pessoas: PessoaArea[];
  /** Falta de treinadores (0 a 1). */
  falta: number;
  /** Melhor adjunto. */
  adjunto: string | null;
}

/** e de um valor face às referências do mundo. */
export function normalizar(a: AtributoFM, v: number): number {
  const R = AREAS[a];
  return v >= R.mediana ? Math.min(1, (v - R.mediana) / (R.forte - R.mediana)) : Math.max(-1, (v - R.mediana) / (R.mediana - R.fraco));
}
/** Valor da área: 60% do melhor, 25% do 2.º, 10% do 3.º e 5% do 4.º (redistribuídos se houver menos). */
export function valorArea(vs: number[]): number {
  const o = vs.slice().sort((x, y) => y - x);
  let s = 0, p = 0;
  for (let k = 0; k < Math.min(o.length, PESOS_AREA.length); k++) { s += PESOS_AREA[k] * o[k]; p += PESOS_AREA[k]; }
  return p ? s / p : 0;
}
/** Rendimento de quem chegou a um país onde nunca trabalhou. */
export function rendimentoPaisNovo(adaptabilidade: number, dias: number): number {
  const [a, b] = AP.meses, total = 30.4 * (b - ((b - a) * (adaptabilidade - 1)) / 19);
  return dias >= total ? 1 : AP.inicio + (1 - AP.inicio) * Math.max(0, dias / total);
}
/** Papel de um cargo do jogo. */
export const papelDoCargo = (cargo: Cargo): PapelStaff | null => (cargo === 'treinador_sub21' || cargo === 'treinador_sub18' ? 'base' : PAPEL_GRUPO[GRUPO_DO_CARGO[cargo]] ?? null);

function rendTreinador(w: World, c: number, dia: number): number {
  const t = w.motor?.treinadores[c], u = t?.carreira?.[t.carreira.length - 1], pais = w.clubes[c].pais;
  if (!t || !u || u.clube !== c || t.pais === pais || t.carreira!.length < 2) return 1;
  if (dia - u.desde > 366 || t.carreira!.slice(0, -1).some((x) => x.clube >= 0 && w.clubes[x.clube]?.pais === pais)) return 1;
  return rendimentoPaisNovo(w.fichas.a(w.fichas.linha(t.id), 'adaptabilidade'), dia - u.desde);
}

/** `fixo`: ninguém está a adaptar-se a um país novo (não muda de dia para dia). */
interface Guardado extends EfeitosClube { v: number; t?: string; d?: string; dia: number; np: number; staff: unknown; n: number; fixo: boolean }
interface Cache { clubes: (Guardado | undefined)[]; quadro: Map<number, number[]>; versaoQuadro: number }
const CACHES = new WeakMap<World, Cache>();
function cacheDe(w: World): Cache {
  let k = CACHES.get(w);
  if (!k) CACHES.set(w, (k = { clubes: [], quadro: new Map(), versaoQuadro: -1 }));
  if (k.versaoQuadro !== w.quadro.versao) { k.quadro = w.quadro.porClube(); k.versaoQuadro = w.quadro.versao; k.clubes = []; }
  return k;
}

/** Toda a gente do clube que conta em alguma área. */
export function pessoasDoClube(w: World, c: number): PessoaArea[] {
  const k = cacheDe(w), F = w.fichas, dia = w.economia?.diaActual ?? 0, out: PessoaArea[] = [];
  const t = w.motor?.treinadores[c];
  if (t && F.linha(t.id) >= 0) out.push({ id: t.id, papel: 'principal', rend: rendTreinador(w, c, dia) });
  for (const m of w.economia?.staff.porClube[c] ?? []) {
    const papel = papelDoCargo(m.cargo), i = F.linha(m.id);
    if (!papel || i < 0) continue;
    const novo = m.desde !== undefined && m.pais && m.pais !== w.clubes[c].pais;
    out.push({ id: m.id, papel, rend: novo ? rendimentoPaisNovo(F.a(i, 'adaptabilidade'), dia - m.desde!) : 1 });
  }
  const q = w.quadro;
  for (const i of k.quadro.get(c) ?? []) {
    if (q.funcao[i] === ANALISTA_RECRUTAMENTO) continue;
    const g = grupoDaFuncao(q.funcao[i]), sec = q.sec[i] === 1;
    const papel: PapelStaff | null = g === 'formacao' ? 'formacao' : sec ? (g === 'treinador' || g === 'adjunto' || g === 'campo' ? 'base' : null) : g === 'treinador' ? 'adjunto' : PAPEL_GRUPO[g] ?? null;
    if (papel && F.linha(q.ids[i]) >= 0) out.push({ id: q.ids[i], papel, rend: 1 });
  }
  const d = w.economia?.direccao?.dds[c];
  if (d && F.linha(d.id) >= 0) out.push({ id: d.id, papel: 'dd', rend: 1 });
  return out;
}

/** Áreas de um grupo de pessoas (o clube, ou o clube com uma troca: «o que muda se o contratares»). */
export function calcularAreas(w: World, pessoas: PessoaArea[], plantel: number): EfeitosClube {
  const F = w.fichas, vs: number[][] = Array.from({ length: N_FM }, () => []), melhor = new Float64Array(N_FM), resp = new Array<string | null>(N_FM).fill(null);
  let nTr = 0, medico = 0, adjunto: string | null = null, ovrAdj = 0;
  for (const p of pessoas) {
    const i = F.linha(p.id);
    if (i < 0) continue;
    if (TREINADORES.includes(p.papel)) nTr++;
    if (p.papel === 'medico') medico = Math.max(medico, F.ovr[i]);
    if (p.papel === 'adjunto') { const s = F.a(i, 'conhecimento_tactico') + F.a(i, 'tactico'); if (s > ovrAdj) { ovrAdj = s; adjunto = p.id; } }
    for (const k of AREAS_DO_PAPEL[p.papel] ?? []) { const v = F.atr[i * N_FM + k] * p.rend; vs[k].push(v); if (v > melhor[k]) { melhor[k] = v; resp[k] = p.id; } }
  }
  const valor = new Float32Array(N_FM), e = new Float32Array(N_FM);
  for (let k = 0; k < N_FM; k++) { valor[k] = valorArea(vs[k]); e[k] = vs[k].length ? normalizar(IDS_AREA[k], valor[k]) : -1; }
  if (medico) e[IFM.fisioterapia] = clamp(e[IFM.fisioterapia] + clamp((medico - MCH.mediana) / MCH.amplitude, -1, 1) * MCH.maximo, -1, 1);
  return { valor, e, resp, pessoas, falta: plantel > 0 ? clamp(1 - (nTr * FS.jogadores_por_treinador) / plantel, 0, 1) : 0, adjunto };
}

/** Áreas do clube (da cache; refaz-se quando alguma coisa mudou). */
export function efeitosClube(w: World, c: number): EfeitosClube {
  const k = cacheDe(w), staff = w.economia?.staff.porClube[c], x = k.clubes[c];
  const v = w.fichas.versao, t = w.motor?.treinadores[c]?.id, d = w.economia?.direccao?.dds[c]?.id, dia = w.economia?.diaActual ?? 0, np = w.plantel[c]?.length ?? 0;
  if (x && x.v === v && x.t === t && x.d === d && x.np === np && x.staff === staff && x.n === (staff?.length ?? 0) && (x.dia === dia || x.fixo)) return x;
  const pessoas = pessoasDoClube(w, c);
  const g: Guardado = { ...calcularAreas(w, pessoas, np), v, t, d, dia, np, staff, n: staff?.length ?? 0, fixo: pessoas.every((q) => q.rend === 1) };
  k.clubes[c] = g;
  return g;
}

/** Efeito de uma área no clube (−1 a +1); 0 fora do mundo com staff. */
export function eArea(w: World, c: number, a: AtributoFM): number {
  return c >= 0 && w.economia?.staff.porClube[c]?.length ? efeitosClube(w, c).e[IFM[a]] : 0;
}

/** O clube com esta pessoa no lugar de `sai` (null: só entra). */
export function areasCom(w: World, c: number, entra: { id: string; papel: PapelStaff } | null, sai: string | null): EfeitosClube {
  const ps = efeitosClube(w, c).pessoas.filter((p) => p.id !== sai && p.id !== entra?.id);
  if (entra) ps.push({ ...entra, rend: 1 });
  return calcularAreas(w, ps, w.plantel[c]?.length ?? 0);
}

// ---------------------------------------------------------------- treino e evolução (4.2)

const PARES = new WeakMap<object, [number, number][]>();
const mediaE = (x: EfeitosClube, pesos: Partial<Record<AtributoFM, number>>) => {
  let l = PARES.get(pesos), s = 0, p = 0;
  if (!l) PARES.set(pesos, (l = Object.entries(pesos).map(([a, v]) => [IFM[a as AtributoFM], v!])));
  for (const [k, v] of l) { s += v * x.e[k]; p += v; }
  return s / p;
};
/** Ritmo da evolução pelo staff (fracção, ±TECTOS.fora): `junior` = Sub-21 e Sub-18. */
export function ritmoTreino(x: EfeitosClube, gr: boolean, junior: boolean): number {
  const t = clamp(mediaE(x, gr ? EVJ.gr : EVJ.campo) - FS.perda * x.falta, -1, 1), J = EVJ.jovens;
  return clamp(EVJ.ritmo * (junior ? J.treino * t + J.jovens * x.e[IFM.jovens] : t), -TECTOS.fora, TECTOS.fora);
}
/** Declínio dos seniores: uma boa preparação física atrasa-o. */
export const efeitoDeclinio = (e: number) => 1 - EVJ.declinio * e;
/** Para onde vai a evolução: multiplicador de cada atributo (±30%, à volta da média das áreas do clube). A soma é
 *  acertada por posição em players/evolucao.ts: ninguém evolui mais por causa da repartição. */
export function reparticaoTreino(x: EfeitosClube): Float64Array {
  const v = MAPA_TREINO.map((m) => m.areas.reduce((s, a) => s + x.e[IFM[a]], 0) / m.areas.length);
  const out = new Float64Array(N_ATR).fill(1);
  MAPA_TREINO.forEach((m, k) => { const f = 1 + EVJ.reparticao * v[k]; for (const id of m.ids) out[IDX[id]] = f; });
  return out;
}

// ---------------------------------------------------------------- lesões (4.3), scouting (4.5) e mercado (4.6)

export const efeitoRisco = (e: number) => 1 - LS.risco * e;
export const efeitoRecuperacao = (e: number) => 1 + LS.recuperacao * e;
export const efeitoParagem = (e: number) => 1 - LS.paragem * e;
/** Valor entre três pontos: e = −1, 0 e +1. */
export const entre3 = (v: readonly number[], e: number) => (e >= 0 ? v[1] + (v[2] - v[1]) * e : v[1] + (v[1] - v[0]) * e);
/** Como o treinador e os adjuntos avaliam o próprio plantel (−1 a +1): o melhor avaliador entre eles. */
export function juizoCasa(w: World, c: number, a: 'avaliar_capacidade' | 'avaliar_potencial'): number {
  if (c < 0 || !w.economia?.staff.porClube[c]?.length) return 0;
  const F = w.fichas, [f, m, g] = SS.casa[a];
  let v = 0;
  for (const p of efeitosClube(w, c).pessoas) if (p.papel === 'principal' || p.papel === 'adjunto') v = Math.max(v, F.a(F.linha(p.id), a));
  return v ? clamp(v >= m ? (v - m) / (g - m) : (v - m) / (m - f), -1, 1) : 0;
}
/** Erro com que se escolhe o onze (0 a partir de um avaliador mediano). */
export const erroOnze = (w: World, c: number) => SS.onze * Math.max(0, -juizoCasa(w, c, 'avaliar_capacidade'));
/** Atributo (1–20) de uma pessoa com ficha. */
export function nivelFicha(w: World, id: string, a: AtributoFM): number | undefined { const i = w.fichas?.linha(id) ?? -1; return i < 0 ? undefined : w.fichas.a(i, a); }
/** Largura dos intervalos do scouting (1 = olheiro mediano). */
export const larguraScouting = (e: number) => entre3([SS.largura[0], 1, SS.largura[1]], e);
/** Efeito do director desportivo do clube a negociar (0 antes de haver direcção; −1 com o cargo vago). */
export function eNegociacao(w: World, c: number): number {
  const D = w.economia?.direccao;
  if (!D || c < 0 || !D.presidentes[c]) return 0;
  const d = D.dds[c];
  return d ? normalizar('negociacao', d.atributos.negociacao) : -1;
}
/** Factor dos salários e comissões que o clube acorda: o director contra a média da sua liga (o salário de mercado da liga
 *  já inclui o negociador típico dela; sem isto os clubes pequenos pagavam todos mais e os ricos todos menos). */
export function factorSalarios(w: World, c: number): number {
  const l = w.liga[c];
  let s = 0, n = 0;
  if (l >= 0) for (const x of w.ligas[l].clubes) { s += eNegociacao(w, x); n++; }
  return 1 - NS.salario * clamp(eNegociacao(w, c) - (n ? s / n : 0), -1, 1);
}
/** Preço de um negócio entre os dois directores: o do vendedor puxa-o para cima, o do comprador para baixo. */
export const precoNegociado = (w: World, vendedor: number, comprador: number) => (1 + NS.preco * eNegociacao(w, vendedor)) * (1 - NS.preco * eNegociacao(w, comprador));
/** Intervalo de valor justo que o director aconselha ao presidente (null sem director): mais largo quanto pior ele for. */
export function conselhoPreco(w: World, c: number, j: number, preco: number, dia: number): [number, number] | null {
  if (!w.economia?.direccao?.dds[c]) return null;
  const h = entre3(NS.conselho, eNegociacao(w, c)), d = (hash32('conselho-preco', c, j, dia) / 2147483648 - 1) * h * 0.5;
  return [preco * (1 + d - h), preco * (1 + d + h)];
}
/** Previsão de regresso de um lesionado (dias, intervalo): quanto melhor a fisioterapia do clube, mais certa. */
export function previsaoRegresso(w: World, j: number, dia: number): [number, number] {
  const st = w.jogadores!, ate = st.indisponivelAte[j], falta = Math.max(1, ate - dia), h = entre3(LS.previsao, eArea(w, st.clube[j], 'fisioterapia'));
  const d = (hash32('regresso', j, ate) / 2147483648 - 1) * h * 0.6;
  return [Math.max(1, Math.min(falta, Math.round(falta * (1 + d - h)))), Math.max(falta, Math.round(falta * (1 + d + h)))];
}
/** O mesmo em texto: dias até quatro semanas, depois semanas. */
export function textoRegresso(p: [number, number]): string {
  const [a, b] = p;
  if (b <= 14) return a === b ? `${b} ${b === 1 ? 'dia' : 'dias'}` : `${a}–${b} dias`;
  const x = Math.max(1, Math.floor(a / 7)), y = Math.ceil(b / 7);
  return x === y ? `${y} semanas` : `${x}–${y} semanas`;
}
/** Jogadores do onze em risco de lesão que o departamento de Ciência assinala antes do jogo; um departamento fraco falha alguns. */
export function avisosRisco(w: World, c: number, onze: readonly number[], dia: number, condicao: (j: number) => number, fadiga: (j: number) => number): number[] {
  const A = LS.aviso, e = eArea(w, c, 'ciencia');
  return onze.filter((j) => (condicao(j) < A.condicao || fadiga(j) > A.fadiga) && (e >= 0 || hash32('aviso-risco', j, dia) / 4294967296 >= A.falha * -e));
}
/** Rondas de conversa a mais de um bom negociador. */
export const rondasNegociador = (w: World, c: number) => (eNegociacao(w, c) >= NS.rondas_a_partir ? NS.rondas : 0);

/** CT do treinador do clube em cada fase, com o melhor adjunto a cobrir parte das fraquezas (3.1). */
export function ctClube(w: World, c: number): CtFases | undefined {
  const t = w.motor?.treinadores[c];
  return t ? ctDaFicha(w, t, w.economia?.staff.porClube[c]?.length ? efeitosClube(w, c).adjunto : null) : undefined;
}
