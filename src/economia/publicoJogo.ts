// Prompt 35: público de cada jogo (número exacto de bilhetes) e a receita que dele sai. Usa a procura do Prompt 22 e a do
// Prompt 23 (`procuraJogo`): público = titulares de bilhete de época + avulsos da casa + visitantes. O mesmo jogo dá sempre
// o mesmo número (semente do próprio jogo). Só lê o mundo.
import { hash32 } from '../core/rng.ts';
import { PUBLICO as P } from '../config/bilhetesEpoca.ts';
import type { World } from '../engine/world.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { distancia } from '../viagens/geo.ts';
import { sedeDoJogo } from '../competicoes/finaisUefa/motor.ts';
import { F, N_F } from './adeptos22.ts';
import { factorCapacidade, N23 } from './infra23.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const u01 = (...a: (string | number)[]) => hash32(...a) / 4294967296;
/** Normal aproximada (soma de 3 uniformes), só com a semente do jogo. */
const ruido = (...a: (string | number)[]) => (u01('r1', ...a) + u01('r2', ...a) + u01('r3', ...a) - 1.5) * 2;
const entre = ([a, b]: readonly [number, number], u: number) => a + (b - a) * u;

export type TipoPublico = 'liga' | 'taca' | 'continental' | 'playoff' | 'amigavel';
export interface Publico {
  total: number; lotacao: number; titulares: number; avulsos: number; visitantes: number;
  esgotado: boolean; portaFechada: boolean; neutro: boolean;
}

/** Tipo de um jogo oficial para o preço e a procura (o mesmo critério da receita). */
export function tipoDoJogo(t: Temporada, comp: string): TipoPublico {
  const c = t.catComp(comp);
  return t.ligas.has(comp) ? 'liga' : c === 0 ? 'playoff' : c === 3 ? 'continental' : comp.includes('PO') || comp.includes('BAR') ? 'playoff' : 'taca';
}

/** Lotação de um campo neutro sem sede própria: o maior estádio do país da prova que não é de nenhuma das equipas. */
function lotacaoNeutra(w: World, casa: number, fora: number): number {
  const s = w.economia!.clubes, pais = w.clubes[casa].pais;
  let m = 0;
  for (let c = 0; c < s.n; c++) if (c !== casa && c !== fora && w.clubes[c].pais === pais && s.capacidade[c] > m) m = s.capacidade[c];
  return m || Math.max(s.capacidade[casa], s.capacidade[fora]);
}

/** Bilhetes do visitante (fracção da lotação): tamanho do clube e distância. */
export function fraccaoVisitantes(w: World, casa: number, fora: number): number {
  const V = P.visitantes, pc = w.clubes[casa].pais, pf = w.clubes[fora].pais;
  const km = pc === pf ? V.mesmo_pais_km : distancia(pf, pc)?.km ?? 2 * V.longe_km;
  const tam = clamp((w.reputacao[fora] - 35) / 50, 0, 1), perto = clamp(1 - (km - V.mesmo_pais_km) / (V.longe_km * 2), 0, 1);
  return V.min + (V.max - V.min) * (V.tamanho * tam + V.distancia * perto);
}

export interface PedidoPublico { casa: number; fora: number; tipo: TipoPublico; dia: number; chave: string; neutro?: boolean; lotacaoNeutro?: number; finalUefa?: boolean; faltam?: number; acesso?: boolean; aEliminar?: boolean }

/** Público de um jogo. `faltam` = rondas que ainda faltam na prova (0 = final). */
export function publicoDe(w: World, q: PedidoPublico): Publico {
  const e = w.economia!, s = e.clubes, { casa, fora, chave } = q, sem = w.semente;
  if (q.neutro) {
    const lot = Math.max(1, Math.round(q.lotacaoNeutro ?? lotacaoNeutra(w, casa, fora)));
    const u = u01('pub-neutro', sem, chave), fama = clamp((w.reputacao[casa] + w.reputacao[fora]) / 2 / 80, 0, 1);
    const total = Math.min(lot, Math.round(lot * (q.finalUefa ? entre(P.final_uefa, u) : clamp(P.neutro[0] + (P.neutro[1] - P.neutro[0]) * (0.7 * fama + 0.4 * u), P.neutro[0], 1))));
    return { total, lotacao: lot, titulares: 0, avulsos: total, visitantes: 0, esgotado: total >= lot, portaFechada: false, neutro: true };
  }
  const x = s.p22, o = casa * N_F, cap = Math.max(1, Math.floor(s.capacidade[casa] * factorCapacidade(s.p23, casa * N23)));
  if (e.portaFechada.has(casa) && q.tipo !== 'amigavel') return { total: 0, lotacao: cap, titulares: 0, avulsos: 0, visitantes: 0, esgotado: false, portaFechada: true, neutro: false };
  const vis = Math.round(cap * fraccaoVisitantes(w, casa, fora)), R = P.ruido;
  const des = R.pequeno + (R.grande - R.pequeno) * clamp(s.capacidade[casa] / R.cap, 0, 1);
  const n = 1 + des * ruido('pub', sem, chave);
  let procura: number, tit = 0;
  const la = Math.min(x[o + F.LA], cap);
  if (q.tipo === 'liga') { tit = Math.round(la); procura = Math.max(tit + 0.5 * vis, e.procuraJogo(casa, fora, 'liga', q.dia) * n); }
  else if (q.tipo === 'amigavel') procura = Math.min(cap, e.procuraJogo(casa, fora, 'liga', q.dia)) * entre(P.amigavel, 0.55 * clamp((w.reputacao[fora] - 30) / 55, 0, 1) + 0.45 * u01('pub-ami', sem, chave));
  else if (q.tipo === 'taca') {
    // Face à média do clube na liga: as primeiras rondas contra pequenos enchem pouco; as últimas enchem como a liga.
    const T = P.taca, u = u01('pub-taca', sem, chave), pequeno = w.reputacao[fora] < w.reputacao[casa] - T.pequeno_rep, falta = q.faltam ?? 3;
    const faixa = falta < T.rondas_fim ? T.fim : pequeno ? T.pequenos : T.meio;
    const g = clamp((w.reputacao[fora] - w.reputacao[casa] + 40) / 45, 0, 1);
    procura = Math.min(cap, e.procuraJogo(casa, -1, 'liga')) * entre(faixa, 0.6 * g + 0.4 * u);
  } else procura = e.procuraJogo(casa, fora, q.tipo, q.dia) * n * (q.tipo === 'continental' ? (q.acesso ? P.continental.acesso : q.aEliminar ? P.continental.eliminatorias : 1) : 1);
  let total = clamp(Math.round(procura), 0, cap);
  if (total >= P.esgotado * cap) total = cap;
  // Fora da liga o bilhete de época não vale: os titulares têm prioridade e compram em 40–85% dos casos.
  if (q.tipo !== 'liga' && q.tipo !== 'amigavel') {
    const [a, b] = P.titulares_outras, fama = clamp((w.reputacao[fora] - 30) / 60, 0, 1), fase = q.faltam === undefined ? 0.4 : clamp(1 - q.faltam / 5, 0, 1);
    tit = Math.min(Math.round(la * (a + (b - a) * (0.6 * fama + 0.4 * fase))), total);
  }
  const visitantes = Math.min(Math.round(vis * clamp(total / cap + 0.15, 0.4, 1)), total - tit);
  return { total, lotacao: cap, titulares: tit, avulsos: total - tit - visitantes, visitantes, esgotado: total >= cap, portaFechada: false, neutro: false };
}

/** Público de um jogo oficial da temporada `t`: o guardado no jogo ou o calculado agora (o mesmo número). */
export function publicoDoJogo(w: World, t: Temporada, j: JogoR, dia = j.diaAbs ?? t.base + j.semana * 7 + j.dia): Publico | null {
  if (!w.economia || j.casa >= w.economia.clubes.n) return null;
  const comp = t.comps.find((x) => x.id === j.comp), sede = j.neutro ? sedeDoJogo(w, j.comp, t.ano, dia) : null;
  const nR = comp && 'nRondas' in comp ? Number((comp as unknown as { nRondas: number }).nRondas) : undefined;
  const p = publicoDe(w, {
    casa: j.casa, fora: j.fora, tipo: tipoDoJogo(t, j.comp), dia, chave: `${t.ano}|${j.comp}|${j.ronda}|${j.casa}|${j.fora}|${j.ida ? 2 : 1}`,
    neutro: !!j.neutro, lotacaoNeutro: sede?.capacidade, finalUefa: !!sede, faltam: nR ? Math.max(0, nR - j.ronda) : undefined, acesso: /_PO$/.test(j.comp), aEliminar: /_ko$/.test(j.comp),
  });
  if (!j.pub) return p;
  const [total, lotacao] = j.pub, tit = Math.min(p.titulares, total), vis = Math.min(p.visitantes, total - tit);
  return { ...p, total, lotacao, titulares: tit, visitantes: vis, avulsos: total - tit - vis, esgotado: total >= lotacao, portaFechada: total === 0 };
}

/** Previsão antes do jogo: um intervalo que contém o número, sem o denunciar. */
export function previsaoPublico(w: World, p: Publico, chave: string): [number, number] {
  if (!p.total) return [0, 0];
  const passo = p.lotacao > 20000 ? 500 : p.lotacao > 5000 ? 100 : 50, l = 2 * P.previsao * p.lotacao, u = 0.2 + 0.6 * u01('pub-prev', w.semente, chave);
  const a = Math.max(0, Math.floor((p.total - l * u) / passo) * passo);
  return [a, Math.min(p.lotacao, Math.max(p.total, Math.ceil((p.total + l * (1 - u)) / passo) * passo))];
}

/** Ambiente: quanto o público ajuda a casa face ao que lá costuma ir (1 = o habitual). */
export function ambientePublico(w: World, casa: number, p: Publico): number {
  const A = P.ambiente;
  if (p.neutro) return 1;
  if (p.portaFechada) return A.porta_fechada;
  const x = w.economia!.clubes.p22, h = x[casa * N_F + F.OCUP_ANT] || x[casa * N_F + F.OCUP0];
  return h > 0 ? clamp(1 + A.peso * (p.total / p.lotacao - h), A.min, A.max) : 1;
}

