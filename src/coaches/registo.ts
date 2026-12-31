// Registo da carreira dos treinadores (31/12/2026): jogos, vitórias, empates, derrotas, golos e títulos de cada passagem por um
// clube ou por uma selecção. Conta-se jogo a jogo, a quem está no banco nesse dia; um jogo decidido nos penáltis é empate. Só
// contagens: nada daqui entra nas decisões do motor nem gasta números aleatórios.
import type { World } from '../engine/world.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { CAMPOS_JOGO } from '../engine/history.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { baseDias } from '../engine/calendar/datas.ts';
import { RETENCAO } from '../config/retencao.ts';
import { ganhosDaTemporada } from '../historico/palmares.ts';
import { desdeReal } from '../engine/arranqueReal.ts';
import type { ContasTreinador, EtapaClube, Treinador } from './store.ts';

/** Posições de `r`: jogos, vitórias, empates, derrotas, golos marcados e sofridos, 1.º e último dia com jogo. */
export const R = { j: 0, v: 1, e: 2, d: 3, gm: 4, gs: 5, pri: 6, ult: 7 } as const;

export function somarJogo(x: ContasTreinador, gm: number, gs: number, dia: number) {
  const r = (x.r ??= [0, 0, 0, 0, 0, 0, dia, dia]);
  r[R.j]++; r[gm > gs ? R.v : gm < gs ? R.d : R.e]++; r[R.gm] += gm; r[R.gs] += gs;
  if (dia < r[R.pri]) r[R.pri] = dia;
  if (dia > r[R.ult]) r[R.ult] = dia;
}

/** Um jogo de clubes acabado: conta para os dois treinadores do momento. */
export function jogoDosTreinadores(w: World, j: JogoR, dia: number) {
  const ts = w.motor?.treinadores;
  if (!ts || !j.r) return;
  for (const c of [j.casa, j.fora]) {
    const L = ts[c]?.carreira, e = L?.[L.length - 1];
    if (e && e.clube === c && e.ate === undefined) somarJogo(e, c === j.casa ? j.r.gc : j.r.gf, c === j.casa ? j.r.gf : j.r.gc, dia);
  }
}

/** Todos os treinadores no activo: dos clubes, livres e das selecções. */
function* todos(w: World): Generator<Treinador> {
  for (const t of w.motor?.treinadores ?? []) if (t) yield t;
  yield* w.economia?.mercadoT?.livres ?? [];
  yield* w.selecoes?.treinadores.values() ?? [];
}

/** Provas da época a decorrer já ganhas, com o dia do último jogo do vencedor (é de quem estava no banco nesse dia). */
export function titulosDaTemporada(t: Temporada | null | undefined): { id: string; ano: number; grupo: string; clube: number; dia: number }[] {
  const G = ganhosDaTemporada(t);
  if (!t || !G.length) return [];
  const ult = new Map(G.map((g) => [g, -1])), de = new Map<number, typeof G>();
  for (const g of G) { const l = de.get(g.clube); if (l) l.push(g); else de.set(g.clube, [g]); }
  for (const j of t.jogos) for (const c of [j.casa, j.fora]) for (const g of de.get(c) ?? []) { const d = j.diaAbs ?? -1; if (d <= g.dia && d > ult.get(g)!) ult.set(g, d); }
  return G.map((g) => ({ id: g.id, ano: g.ano, grupo: g.grupo, clube: g.clube, dia: ult.get(g)! }));
}

export const ganhouNaEtapa = (e: EtapaClube, g: { clube: number; dia: number }) => e.clube === g.clube && !!e.r && e.r[R.pri] <= g.dia && g.dia <= e.r[R.ult];

/** Fecho da época: os títulos ficam escritos na passagem do treinador que os ganhou. */
export function fecharTitulosTreinadores(w: World, t: Temporada) {
  escreverTitulos(w, titulosDaTemporada(t));
}
function escreverTitulos(w: World, G: ReturnType<typeof titulosDaTemporada>) {
  const de = new Map<number, typeof G>();
  for (const g of G) { const l = de.get(g.clube); if (l) l.push(g); else de.set(g.clube, [g]); }
  if (de.size) for (const t of todos(w)) for (const e of t.carreira ?? []) for (const g of de.get(e.clube) ?? []) if (ganhouNaEtapa(e, g)) (e.tit ??= []).push([g.id, g.ano, g.grupo]);
}

// ---------------------------------------------------------------- selecções

/** Começa a treinar uma selecção. `dia` null: já lá estava quando o mundo começou (vale a data real, se se conhece). */
export function entrarNaSelecao(t: Treinador, selecao: string, dia: number | null) {
  const desde = dia ?? (t.origem === 'real' ? desdeReal(t.nome) : undefined);
  (t.selecoes ??= []).push({ selecao, ...(desde !== undefined ? { desde } : {}) });
}
const etapaSelecao = (t: Treinador | undefined, s: string) => { const e = t?.selecoes?.at(-1); return e && e.selecao === s && e.ate === undefined ? e : null; };
export function sairDaSelecao(t: Treinador, dia: number) { const e = t.selecoes?.at(-1); if (e && e.ate === undefined) e.ate = dia; }
export function jogoDosSeleccionadores(ts: Map<string, Treinador>, g: { casa: string; fora: string; gc?: number; gf?: number; dia: number }) {
  if (g.gc === undefined || g.gf === undefined) return;
  const a = etapaSelecao(ts.get(g.casa), g.casa), b = etapaSelecao(ts.get(g.fora), g.fora);
  if (a) somarJogo(a, g.gc, g.gf, g.dia);
  if (b) somarJogo(b, g.gf, g.gc, g.dia);
}
export function tituloDoSeleccionador(t: Treinador | undefined, s: string, prova: string, ano: number) { const e = etapaSelecao(t, s); if (e) (e.tit ??= []).push([prova, ano]); }

// ---------------------------------------------------------------- gravações anteriores

/** Gravações de antes deste registo: conta os jogos que ainda têm detalhe (época a decorrer e as últimas fechadas), pelas datas de
 *  cada passagem, e os títulos dessas épocas. Corre uma vez. */
export function migrarRegistoTreinadores(w: World, registos: RegistoEpoca[], ts: Iterable<Temporada>) {
  if (w.registoTreinadores) return;
  w.registoTreinadores = 1;
  const de = new Map<number, EtapaClube[]>();
  for (const t of todos(w)) for (const e of t.carreira ?? []) { const l = de.get(e.clube); if (l) l.push(e); else de.set(e.clube, [e]); }
  /** No dia da mudança conta para quem saiu. */
  const etapa = (c: number, d: number) => de.get(c)?.find((e) => (d > e.desde || e.desde === d && e.ate !== d) && (e.ate === undefined || d <= e.ate));
  const conta = (casa: number, fora: number, gc: number, gf: number, d: number) => { const a = etapa(casa, d), b = etapa(fora, d); if (a) somarJogo(a, gc, gf, d); if (b) somarJogo(b, gf, gc, d); };
  const ultima = Math.max(-Infinity, ...registos.map((r) => r.epoca)), G: ReturnType<typeof titulosDaTemporada> = [];
  for (const r of registos) {
    if (!r.jogos || ultima + 1 - r.epoca >= RETENCAO.epocas_detalhe_completo) continue;
    const b = baseDias(r.epoca, r.grupo as Parameters<typeof baseDias>[1]), D = r.jogos.dados, ult = new Map<string, number>();
    for (let k = 0; k < D.length; k += CAMPOS_JOGO) {
      const d = b + Math.floor(D[k + 1] / 8) * 7 + (D[k + 1] % 8), comp = r.jogos.comps[D[k]].split('_')[0];
      conta(D[k + 2], D[k + 3], D[k + 4], D[k + 5], d);
      for (const c of [D[k + 2], D[k + 3]]) { const ch = `${comp}|${c}`; if (d > (ult.get(ch) ?? -1)) ult.set(ch, d); }
    }
    const v: [string, number][] = [...Object.entries(r.campeoes), ...[r.tacas, r.supertacas ?? {}, r.continentais].flatMap((x) => Object.entries(x).map(([id, y]) => [id, y.vencedor] as [string, number]))];
    for (const [id, clube] of v) { const dia = ult.get(`${id.split('_')[0]}|${clube}`); if (dia !== undefined) G.push({ id, ano: r.epoca, grupo: r.grupo, clube, dia }); }
  }
  for (const t of ts) for (const j of t.jogos) if (j.r) conta(j.casa, j.fora, j.r.gc, j.r.gf, j.diaAbs ?? t.base + j.semana * 7 + j.dia);
  escreverTitulos(w, G);
  // Selecções: os seleccionadores que lá estão desde o arranque (o id diz o dia em que nasceram) contam os jogos todos.
  const S = w.selecoes;
  if (!S) return;
  const inicio = Math.min(...[...S.treinadores.values()].map((t) => Number(/^sel_[^_]+_(\d+)_/.exec(t.id)?.[1] ?? Infinity)));
  for (const [s, t] of S.treinadores) {
    if (t.selecoes) continue;
    const nasceu = Number(/^sel_([^_]+)_(\d+)_/.exec(t.id)?.[2] ?? -1), daqui = t.id.startsWith(`sel_${s}_`) && nasceu >= 0 && !t.carreira?.length;
    entrarNaSelecao(t, s, daqui && nasceu > inicio ? nasceu : null);
    if (!daqui) continue;
    const e = t.selecoes!.at(-1)!, meu = new Map([[s, t]]);
    for (const c of S.comps) {
      for (const g of [...c.grupos.flatMap((x) => x.jogos), ...c.ko.flatMap((x) => x.jogos), ...c.soltos]) if ((g.casa === s || g.fora === s) && g.dia >= nasceu) jogoDosSeleccionadores(meu, g);
      if (c.vencedor === s && c.tipo !== 'AMIG' && e.r && c.fim >= nasceu) tituloDoSeleccionador(t, s, c.nome, new Date(c.fim * 864e5).getUTCFullYear());
    }
  }
}
