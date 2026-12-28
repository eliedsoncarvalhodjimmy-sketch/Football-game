// Objectivos por áreas (24/12/2026; só de curto prazo desde 27/12/2026; regras em config/objectivosAreas.ts). Junta aos
// objectivos da reunião (liga, taça, prova continental, facturação, orçamentos, camisolas, sócios e obra) os das
// Categorias de base e o lucro no fecho. O presidente escolhe uma das opções (com realismo) e dá a cada área uma
// prioridade; a confiança do dono é a média do cumprimento pesada pelas prioridades. Determinístico.
import { AREAS, OBJ_AREAS as K, type Area } from '../config/objectivosAreas.ts';
import { valorMercado } from '../mercado/valor.ts';
import type { Realismo } from './objectivosCalc.ts';
import { anoEpoca, type LinhaAvaliacao } from './objectivos.ts';
import type { World } from '../engine/world.ts';
import type { Escalao } from '../academia/ligasJuvenis.ts';

export type TipoObjArea = 'nomes_jovens' | 'vendas_formados' | 'sub21' | 'sub18' | 'lucro';
const TIPOS = new Set<string>(['nomes_jovens', 'vendas_formados', 'sub21', 'sub18', 'lucro']);

/** Um objectivo de área: opções (da mais fácil à mais difícil), a recomendada, a escolhida, a época e o que se mediu. */
export interface ObjArea {
  id: string; area: Area; tipo: TipoObjArea; ano0: number;
  opcoes: number[]; rec: number; escolha: number; real: Realismo[];
  /** Último valor medido na época. */
  melhor?: number;
}

const MENOR_MELHOR = new Set<TipoObjArea>(['sub21', 'sub18']);
const ROT = (ano: number) => `${ano}/${String((ano + 1) % 100).padStart(2, '0')}`;
const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
const r100k = (x: number) => Math.max(0, Math.round(x / 1e5) * 1e5);

/** Realismo de cada opção face à recomendada. */
function realismos(n: number, rec: number): Realismo[] {
  return Array.from({ length: n }, (_, i) => (i < rec ? 'conservador' : i === rec ? 'realista' : i === rec + 1 ? 'ambicioso' : 'irrealista'));
}

function novo(area: Area, tipo: TipoObjArea, ano: number, opcoes: number[], rec: number): ObjArea {
  return { id: `${tipo}@${ano}-${ano}`, area, tipo, ano0: ano, opcoes, rec, escolha: rec, real: realismos(opcoes.length, rec) };
}

/** Nome curto do objectivo (linha da reunião). */
export const NOME_OBJ_AREA: Record<TipoObjArea, string> = { nomes_jovens: 'Nomes novos dos olheiros de jovens', vendas_formados: 'Venda de formados', sub21: 'Sub-21', sub18: 'Sub-18', lucro: 'Lucro no fecho (10 de Junho)' };

/** Uma opção escrita por extenso (lista da reunião). */
export function rotuloOpcao(o: ObjArea, v = o.opcoes[o.escolha]): string {
  switch (o.tipo) {
    case 'nomes_jovens': return `Pelo menos ${v}`;
    case 'vendas_formados': return `Facturar ${M(v)}`;
    case 'sub21': case 'sub18': return v === 1 ? 'Ser campeão' : `Acabar nos ${v} primeiros`;
    case 'lucro': return v <= 0 ? 'Sem prejuízo' : `Pelo menos ${M(v)}`;
  }
}

const arquetipo = (w: World, c: number) => w.economia?.ia?.arquetipo[c] ?? '';
function ligaJuvenil(w: World, c: number, esc: Escalao) { return w.academia?.ligas.ligas.find((L) => L.esc === esc && L.clubes.includes(c)); }
/** Prioridades recomendadas (1–5 por área): pelo arquétipo do dono; sem provas continentais à vista, muito baixa. */
export function prioridadesRecomendadas(w: World, c: number, nivelLiga: number): number[] {
  const p = [...(K.prioridade_arquetipo[arquetipo(w, c)] ?? K.padrao)];
  if (nivelLiga > 1) p[AREAS.indexOf('continental')] = 5;
  return p;
}

/** Os objectivos de área da reunião da época `ano`. */
export function objectivosAreas(w: World, c: number, dia: number, ano: number, receita: number): ObjArea[] {
  const e = w.economia!, B = K.base, out: ObjArea[] = [];
  const nOlh = e.staff.membros(c, 'olheiro_jovens').length;
  if (nOlh) { const rec = nOlh * B.nomes_por_olheiro; out.push(novo('base', 'nomes_jovens', ano, B.opcoes.map((f) => Math.max(1, Math.round(rec * f))), 1)); }
  const fc = w.mercado?.contratos.formadoClube;
  const vFormados = fc ? w.mercado!.plantel(c).filter((j) => fc[j] === c).reduce((a, j) => a + valorMercado(w, j, dia), 0) : 0;
  const recV = vFormados * B.vendas_fraccao * (['formador', 'vendedor'].includes(arquetipo(w, c)) ? B.mult_formador : 1);
  if (recV >= B.minimo_vendas) out.push(novo('base', 'vendas_formados', ano, B.opcoes.map((f) => r100k(recV * f)), 1));
  for (const esc of ['sub21', 'sub18'] as const) {
    const L = ligaJuvenil(w, c, esc);
    if (!L || L.clubes.length < 4) continue;
    const n = L.clubes.length, ac = w.academia!;
    const esp = [...L.clubes].sort((a, b) => ac.ligas.forca(b, esc, dia) - ac.ligas.forca(a, esc, dia) || a - b).indexOf(c) + 1;
    const ops = [...new Set([Math.ceil(n / 2), ...B.sub21_top.filter((x) => x < n)])].sort((a, b) => b - a);
    let rec = 0;
    ops.forEach((x, i) => { if (x >= esp) rec = i; });
    out.push(novo('base', esc, ano, ops, rec));
  }
  out.push(novo('financeiro', 'lucro', ano, K.financeiro.lucro.map((f) => r100k(receita * f)), 1));
  return out;
}

/** Gravações anteriores a 27/12/2026: só ficam os objectivos da própria época (os de médio e longo prazo acabaram). */
export const soCurtoPrazo = (lista: readonly ObjArea[]): ObjArea[] => lista.filter((o) => TIPOS.has(o.tipo) && ((o as ObjArea & { ate?: number }).ate ?? o.ano0) === o.ano0);

/** Junta as escolhas do presidente (índice por id) aos objectivos da reunião. */
export function aplicarEscolhas(lista: readonly ObjArea[], escolhas: Record<string, number> | undefined): ObjArea[] {
  return lista.map((o) => { const k = escolhas?.[o.id]; return k !== undefined && Number.isInteger(k) && k >= 0 && k < o.opcoes.length ? { ...o, escolha: k } : { ...o }; });
}

/** Valor medido agora. */
function medirAgora(w: World, c: number, o: ObjArea): number | null {
  const s = w.economia!.clubes, m = w.mercado, naEpoca = (d: number) => anoEpoca(d) === o.ano0;
  switch (o.tipo) {
    case 'nomes_jovens': {
      let n = 0;
      for (const mi of w.academia?.missoes.missoes ?? []) if (mi.clube === c) for (const x of mi.nomes) if (naEpoca(x.rel !== undefined ? mi.relatorios?.[x.rel] ?? mi.fim : mi.fim)) n++;
      return n;
    }
    case 'vendas_formados': {
      let v = 0;
      for (const x of m?.registo ?? []) if (x.de === c && x.para !== c && x.tipo !== 'emprestimo' && x.tipo !== 'pre_contrato' && m!.contratos.formadoClube[x.jogador] === c && naEpoca(x.dia)) v += x.fee;
      return v;
    }
    case 'sub21': case 'sub18': {
      const L = ligaJuvenil(w, c, o.tipo);
      return L ? w.academia!.ligas.classificacao(L).findIndex((x) => x.clube === c) + 1 || null : null;
    }
    case 'lucro': return s.balancosEpoca.find((x) => x.epoca === ROT(o.ano0))?.total ?? s.receitaEpoca(c) - s.despesaEpoca(c);
  }
}

/** Actualiza o que se mediu (corre todos os dias no gabinete, só na própria época). */
export function actualizarAreas(w: World, c: number, lista: ObjArea[], dia: number) {
  for (const o of lista) if (anoEpoca(dia) === o.ano0) o.melhor = medirAgora(w, c, o) ?? o.melhor;
}

export interface LinhaArea { id: string; area: Area; objectivo: string; actual: string; estado: 'cumprido' | 'em curso' | 'falhado'; pct: number }

/** Como vai um objectivo de área (no dia). */
export function avaliarArea(o: ObjArea, dia: number): LinhaArea {
  const alvo = o.opcoes[o.escolha], menor = MENOR_MELHOR.has(o.tipo), v = o.melhor, acabou = anoEpoca(dia) > o.ano0;
  const ok = v !== undefined && (menor ? v > 0 && v <= alvo : v >= alvo);
  const estado = ok && (acabou || !['sub21', 'sub18', 'lucro'].includes(o.tipo)) ? 'cumprido' : acabou ? 'falhado' : 'em curso';
  const pct = v === undefined ? 0 : ok ? 100 : menor ? Math.max(0, 100 - (v - alvo) * 15) : alvo > 0 ? Math.max(0, Math.min(99, Math.round((100 * v) / alvo))) : 0;
  const actual = v === undefined ? '—' : o.tipo === 'vendas_formados' || o.tipo === 'lucro' ? M(v) : menor ? `${v}.º` : String(v);
  const r = rotuloOpcao(o);
  return { id: o.id, area: o.area, objectivo: `${NOME_OBJ_AREA[o.tipo]}: ${r[0].toLowerCase()}${r.slice(1)}`, actual, estado, pct: Math.round(pct) };
}

/** Cumprimento (0–100) de uma linha da reunião (liga, taça, finanças, obra). */
const pctLinha = (l: LinhaAvaliacao) => (l.estado === 'cumprido' ? 100 : l.estado === 'falhado' ? 0 : 60);

/** Confiança do dono (Resumo): média do cumprimento por área, pesada pelas prioridades. */
export function confianca(prioridades: readonly number[], linhas: readonly LinhaAvaliacao[], areas: readonly LinhaArea[]): { total: number; porArea: Record<Area, number | null> } {
  const porArea = {} as Record<Area, number | null>;
  let soma = 0, pesos = 0;
  AREAS.forEach((a, i) => {
    let s = 0, p = 0;
    for (const l of linhas) if (l.area === a && !l.sem) { s += pctLinha(l); p++; }
    // Em curso não penaliza: conta como neutro (60) até ao fim do prazo, a não ser que já vá acima disso.
    for (const l of areas) if (l.area === a) { s += l.estado === 'em curso' ? Math.max(60, l.pct) : l.pct; p++; }
    porArea[a] = p ? Math.round(s / p) : null;
    if (p) { const w = K.peso_prioridade[(prioridades[i] ?? 3) - 1]; soma += w * (s / p); pesos += w; }
  });
  return { total: pesos ? Math.round(soma / pesos) : 50, porArea };
}
