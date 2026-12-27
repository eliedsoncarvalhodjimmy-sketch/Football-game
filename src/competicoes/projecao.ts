// Projecção da classificação (24/12/2026): fotografia tirada a 1 de Agosto (ligas nacionais) e a 1 de Setembro (fases de
// liga europeias), guardada no mundo e fixa até à época seguinte. Nota = 40% ordem da força (plantel + treinador) + 30%
// ordem da última posição + 30% ordem da folha salarial; a posição projectada é a ordem da nota.
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { FaseLigaUEFA } from '../engine/competitions/leaguePhase.ts';
import { PROJECAO as P } from '../config/projecao.ts';
import { nivelFicha } from '../staff/ligacao.ts';
import { massaSalarial } from '../economia/contratos.ts';

export interface LinhaProjecao {
  /** Clube (índice no mundo), posição projectada e nota (menor = melhor). */
  c: number; proj: number; nota: number;
  /** Força (OVR médio dos melhores + treinador) e as três ordens na competição. */
  forca: number; rf: number; ru: number; rs: number;
  /** Folha salarial anual da equipa principal no dia da fotografia. */
  folha: number;
}
export interface ProjecaoComp { epoca: number; dia: number; europa: boolean; linhas: LinhaProjecao[] }

const diaDe = (ano: number, d: { mes: number; dia: number }) => Math.floor(Date.UTC(ano, d.mes - 1, d.dia) / 864e5);

/** Força do plantel e do treinador: média do OVR dos N melhores da equipa principal + o treinador face ao neutro. */
export function forcaProjecao(w: World, c: number): number {
  const st = w.jogadores;
  let base = w.reputacao[c] / 2;
  if (st) {
    const o = w.plantel[c].filter((j) => st.clube[j] === c).map((j) => st.ovrNat(j)).sort((a, b) => b - a).slice(0, P.top_plantel);
    if (o.length) base = o.reduce((s, x) => s + x, 0) / o.length;
  }
  const t = w.motor?.treinadores[c];
  return base + (t ? (nivelFicha(w, t.id) - P.treinador_neutro) * P.treinador_por_ponto : 0);
}

/** Ordem 1..n por um valor (maior = melhor quando `desc`); empates pelo índice do clube. */
function ordens(cs: number[], v: (c: number) => number, desc: boolean): Map<number, number> {
  const s = [...cs].sort((a, b) => (desc ? v(b) - v(a) : v(a) - v(b)) || a - b);
  return new Map(s.map((c, i) => [c, i + 1]));
}

/** Última posição nas ligas: ordem por (nível da liga na época anterior, posição nessa liga). Os despromovidos ficam à
 *  frente de quem ficou e os promovidos logo a seguir ao último que ficou. Sem época anterior: a reputação. */
function chaveUltima(w: World, reg: RegistoEpoca | undefined): (c: number) => number {
  if (!reg) return (c) => -w.reputacao[c];
  const k = new Map<number, number>();
  for (const [id, tab] of Object.entries(reg.tabelas)) {
    const nivel = w.ligas.find((l) => l.regras.id === id)?.regras.nivel ?? 99;
    tab.forEach((x, i) => { if (!k.has(x.clube)) k.set(x.clube, nivel * 1000 + i); });
  }
  return (c) => k.get(c) ?? 1e6 - w.reputacao[c];
}

export function calcularProjecao(w: World, clubes: number[], epoca: number, dia: number, europa: boolean, reg?: RegistoEpoca): ProjecaoComp {
  const forca = new Map(clubes.map((c) => [c, forcaProjecao(w, c)]));
  const folha = new Map(clubes.map((c) => [c, massaSalarial(w, c)]));
  const rf = ordens(clubes, (c) => forca.get(c)!, true);
  const rs = ordens(clubes, (c) => folha.get(c)!, true);
  // Europa: o ranking de coeficiente UEFA dos clubes (10 épocas); sem coeficiente, a reputação.
  const coef = europa ? w.economia?.rankingCoeficiente() : undefined;
  const ru = europa ? ordens(clubes, (c) => coef?.get(c) ?? 1e4 - w.reputacao[c], false) : ordens(clubes, chaveUltima(w, reg), false);
  const nota = (c: number) => P.pesos.forca * rf.get(c)! + P.pesos.ultima * ru.get(c)! + P.pesos.folha * rs.get(c)!;
  const proj = ordens(clubes, (c) => nota(c) * 1000 + rf.get(c)!, false);
  const linhas = clubes.map((c) => ({ c, proj: proj.get(c)!, nota: Math.round(nota(c) * 100) / 100, forca: Math.round(forca.get(c)! * 10) / 10, rf: rf.get(c)!, ru: ru.get(c)!, rs: rs.get(c)!, folha: Math.round(folha.get(c)!) }));
  return { epoca, dia, europa, linhas: linhas.sort((a, b) => a.proj - b.proj) };
}

/** Dia do motor: tira a fotografia das ligas (1 de Agosto) e das fases de liga europeias (1 de Setembro) da época. */
export function diaProjecoes(w: World, dia: number, t: Temporada | undefined, historico: RegistoEpoca[]) {
  if (!t) return;
  const ano = new Date(dia * 864e5).getUTCFullYear();
  const dL = diaDe(ano, P.data_ligas), dE = diaDe(ano, P.data_europa);
  const naJanela = (d0: number) => dia >= d0 && dia <= d0 + P.tolerancia_dias;
  if (!naJanela(dL) && !naJanela(dE)) return;
  const reg = historico.filter((r) => r.grupo === t.grupo && r.epoca === t.ano - 1).at(-1);
  for (const comp of t.comps) {
    const europa = comp instanceof FaseLigaUEFA;
    if (!(comp instanceof CompLiga) && !europa) continue;
    if (!naJanela(europa ? dE : dL) || w.projecoes[comp.id]?.epoca === t.ano) continue;
    const clubes = comp instanceof CompLiga ? [...comp.clubes] : (comp as FaseLigaUEFA).equipas.map((e) => e.clube);
    if (!clubes.length) continue;
    w.projecoes[comp.id] = calcularProjecao(w, clubes, t.ano, dia, europa, reg);
  }
}
