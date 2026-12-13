// Gestos técnicos (Anexo E3, fase 2): probabilidades da tabela E5 e a escolha do gesto de condução e de remate.
// Lógica pura, sem DOM.
import { GESTOS, MOD_GESTO, EXECUCAO, CONDUCAO, type IdGesto } from '../../config/match2d/gestos.ts';
import { CAMPO_2D as C } from '../../config/match2d/fisica.ts';
import { aleatorio } from '../decision/rng.ts';
import { paraEquipa, dist, hyp } from './referencial.ts';
import type { Estado2D, Jogador2D } from './tipos.ts';

const at = (j: Pick<Jogador2D, 'attrs'>, k: string) => (j.attrs as Record<string, number | undefined>)[k] ?? 10;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Probabilidade de sucesso de um gesto (E5): clamp(base + Σ w·(attr − 10)/10 + modificadores, 0,02, 0,98). */
export function pGesto(g: IdGesto, j: Pick<Jogador2D, 'attrs'>, mod = 0): number {
  const d = GESTOS[g];
  let p = d.base + mod;
  for (const [k, w] of Object.entries(d.pesos)) p += (w ?? 0) * (at(j, k) - 10) / 10;
  return clamp(p, 0.02, 0.98);
}

/** Sorteia o sucesso (semente reprodutível). */
export const sucessoGesto = (p: number, chave: string) => aleatorio(chave) < p;

/** Distância ao adversário de campo mais próximo (m). */
export function advMaisPerto(s: Estado2D, j: Jogador2D): number {
  let m = Infinity;
  for (const o of s.jogadores) if (o.equipa !== j.equipa && o.chave !== 'GR') m = Math.min(m, dist(o.p, j.p));
  return m;
}

/** Condução: D1 (curta) ou D2 (em velocidade), pelo espaço e pela velocidade (E3.1). */
export function gestoConducao(s: Estado2D, j: Jogador2D): 'D1' | 'D2' {
  // A velocidade no momento da decisão ainda é baixa (acabou de receber): conta o espaço — sem adversário a menos de
  // d2_espaco_m, vai acelerar para a velocidade de condução em velocidade.
  const v = hyp(j.v.x, j.v.y), dAdv = advMaisPerto(s, j);
  if (dAdv <= CONDUCAO.d1_adv_m) return 'D1';
  if (v >= CONDUCAO.d2_vmin || dAdv >= CONDUCAO.d2_espaco_m) return 'D2';
  return v <= CONDUCAO.d1_vmax ? 'D1' : 'D2';
}

/** Probabilidade da condução com os modificadores do momento. */
export function pConducao(s: Estado2D, j: Jogador2D, g: 'D1' | 'D2'): number {
  return pGesto(g, j, g === 'D1' && advMaisPerto(s, j) < MOD_GESTO.d1_pressao_m ? MOD_GESTO.d1_pressao : 0);
}

/** Cadência (s entre toques) e distância da bola (m, mínima e máxima) do gesto de condução de um jogador (E4.3). */
export function ritmoConducao(j: Jogador2D, g: 'D1' | 'D2'): { periodo: number; bola: [number, number] } {
  const [p0, p1] = g === 'D1' ? CONDUCAO.d1_periodo : CONDUCAO.d2_periodo;
  const q = clamp((0.6 * at(j, 'dri') + 0.4 * at(j, 'tec') - 1) / 19, 0, 1);
  return { periodo: p1 - (p1 - p0) * q, bola: g === 'D1' ? CONDUCAO.d1_bola : CONDUCAO.d2_bola };
}

/** Remate de pé: rasteiro (R1) ou colocado (R2) — colocado entre 8 e 22 m com o GR fora do centro ou adiantado. */
export function gestoRemate(s: Estado2D, j: Jogador2D): 'R1' | 'R2' {
  const e = j.equipa, o = paraEquipa(e, j.p), gr = s.jogadores.find((q) => q.equipa !== e && q.chave === 'GR');
  const d = hyp(C.comprimento - o.x, C.largura / 2 - o.y);
  if (d < EXECUCAO.r2_dist[0] || d > EXECUCAO.r2_dist[1] || !gr) return 'R1';
  // GR a um dos lados: fora da linha bola–centro da baliza (deixa um lado aberto); adiantado: longe da linha de golo.
  const g = paraEquipa(e, gr.p), ux = (C.comprimento - o.x) / d, uy = (C.largura / 2 - o.y) / d;
  const fora = Math.abs((g.x - o.x) * uy - (g.y - o.y) * ux);
  return fora > EXECUCAO.r2_gr_lado || C.comprimento - g.x > EXECUCAO.r2_gr_adiantado ? 'R2' : 'R1';
}

/** Probabilidade de um remate (R1/R2) ou passe (R3/R4) com a pressão e, no R4, a distância. */
export function pRematePasse(g: 'R1' | 'R2' | 'R3' | 'R4', j: Jogador2D, pressao: boolean, metros = 0): number {
  let mod = 0;
  if (pressao) mod += g === 'R3' ? MOD_GESTO.r3_pressao : g === 'R4' ? 0 : MOD_GESTO.r_pressao;
  if (g === 'R4') mod += MOD_GESTO.r4_por_metro * Math.max(0, metros - MOD_GESTO.r4_metros);
  return pGesto(g, j, mod);
}

/**
 * Factor do erro de um gesto limpo ou falhado, para que a média fique a do modelo calibrado: com o peso p do limpo,
 * p·k + (1 − p)·r·k = 1, em que r = quantas vezes o falhado erra mais.
 */
export function factorErro(p: number, limpo: boolean): number {
  const r = EXECUCAO.limpo_vs_falha, k = 1 / (p + (1 - p) * r);
  return limpo ? k : r * k;
}

/** Remate: dados do gesto (os do remate calibrado mudam com estes factores). */
export function execucaoRemate(s: Estado2D, j: Jogador2D, chave: string, pressao: boolean) {
  const g = gestoRemate(s, j), p = pRematePasse(g, j, pressao), limpo = sucessoGesto(p, chave + '|gesto');
  return { gesto: g, p, limpo, erro: factorErro(p, limpo) };
}
