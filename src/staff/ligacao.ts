// Liga as pessoas do jogo (treinadores, staff, directores desportivos) às fichas do Prompt 30: cria a ficha de quem entra no
// mundo e escreve nos objectos os atributos 1–20 e o nível que o motor lê, tirados dos 22 atributos e do OVR.
import { Rng } from '../core/rng.ts';
import { CARGO_POR_ID, type AtributoStaff } from '../config/cargos.ts';
import { ATRIBUTOS_TREINADOR, type AtributoTreinador } from '../config/treinadores.ts';
import { ATRIBUTOS_DD } from '../config/direccao.ts';
import { DERIVA_DD, DERIVA_STAFF, DERIVA_TREINADOR, GRUPO_DO_CARGO, IFM, NOVOS_STAFF as NV, TECTO_ESTIMADO, type AtributoFM, type GrupoFicha } from '../config/staffOvr.ts';
import { fichasFm, topoDe, type FichaFm } from '../fm27/fichasStaff.ts';
import { ctDaFicha, mediaCt } from '../coaches/ct.ts';
import { CT_ATRIBUTOS } from '../config/staffEfeitos.ts';
import { nivelDoOvr, ovrDoCa, ovrDoNivel, potDoPa } from './fichas.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';
import type { MembroStaff } from './staff.ts';
import type { DirectorDesportivo } from '../direccao/direccao.ts';

const lim20 = (x: number) => Math.max(1, Math.min(20, Math.round(x)));

export interface ComoFichar {
  /** Reputação do clube (ou do modelo) e idade: dão o OVR e o POT de quem não tem dados. */
  rep: number; idade: number; secundaria?: boolean;
  uid?: number;
  /** Nível 1–20 e atributos do jogo já conhecidos (staff.csv manual, gravações antigas). */
  nivel?: number; jogo?: Partial<Record<string, number>>;
  /** Gravação antiga: entra sempre como quem já cá estava. */
  antigo?: boolean;
  /** Gerado já sem clube: o que se soma ao OVR. */
  livre?: number;
  /** Treinador principal (os do Sub-21 e Sub-18 têm a mesma função, mas o talento raro é dos principais). */
  principal?: boolean;
}

/** O mundo já fechou uma época (o 1.º registo é o do arranque): quem aparece agora é gente nova. */
const haEpocas = (w: World) => w.fichas.hist.length > 1;

/** Garante a ficha da pessoa e devolve a linha. */
export function fichar(w: World, id: string, g: GrupoFicha, o: ComoFichar): number {
  const F = w.fichas, i = F.linha(id);
  if (i >= 0) { F.mudarGrupo(i, g); return i; }
  const real = o.uid ? fichasFm().get(o.uid) : undefined;
  if (real) return ficharReal(w, id, real, o.idade);
  const novo = haEpocas(w) && !o.antigo, tecto = novo || w.fonte === 'fm27' ? NV.ovr_maximo : 100;
  const bruto = F.ovrGerado(id, g, o.rep, o.idade, !!o.secundaria) + (novo ? NV.ovr : 0) + (o.livre ?? 0), I = NV.inventado_fm27;
  let ovr = o.nivel !== undefined ? ovrDoNivel(o.nivel) : Math.min(tecto, w.fonte === 'fm27' && bruto > I.de ? I.de + (bruto - I.de) * I.por_ponto : bruto);
  const pot = Math.max(ovr, F.potGerado(id, novo && o.nivel === undefined ? ovr - NV.ovr : ovr, o.idade, novo, novo && o.principal ? F.probElite() : undefined));
  if (novo && o.nivel === undefined && pot > NV.pot_normal) ovr = Math.max(ovr, Math.min(ovr + NV.elite.ovr, NV.elite.ovr_maximo));
  const linha = F.criar(id, { grupo: g, ovr, pot });
  if (o.jogo) porAtributosDoJogo(w, linha, o.jogo, ovr);
  return linha;
}

/** Ficha com os atributos do save; o OVR e o POT vêm da âncora (ou da tabela dos treinadores de topo). */
export function ficharReal(w: World, id: string, f: FichaFm, idade = f.idade): number {
  const t = topoDe(f.uid), ovr = t?.ovr ?? ovrDoCa(f.ca), pot = t?.pot ?? potDoPa(ovr, f.pa, idade);
  return w.fichas.criar(id, { grupo: f.grupo, ovr, pot, atr: f.atr, pers: f.pers, apt: f.apt, uid: f.uid });
}

/** Seleccionador (ou treinador) real sem ficha no save: OVR pelo CA conhecido ou estimado, ou pela tabela do topo; os 22
 *  atributos são estimados pela distribuição e ficam assinalados. */
export function ficharEstimado(w: World, id: string, nome: string, ca: number, idade: number): number {
  const t = topoDe(0, nome), ovr = t?.ovr ?? Math.min(TECTO_ESTIMADO, ovrDoCa(ca)), pot = t?.pot ?? Math.min(TECTO_ESTIMADO + 2, w.fichas.potGerado(id, ovr, idade, false));
  return w.fichas.criar(id, { grupo: 'treinador', ovr, pot, estimado: true });
}

/** O que um jogador leva para a ficha de treinador ou staff (na escala 1–20). */
export interface ExJogadorFicha { idade: number; det: number; lid: number; pers: number[]; atr: Partial<Record<AtributoFM, number>> }

/** Ex-jogador: OVR inicial modesto (determinação e liderança), carácter e atributos ligados aos do jogador. */
export function ficharExJogador(w: World, id: string, g: GrupoFicha, j: ExJogadorFicha): number {
  const X = NV.ex_jogador, F = w.fichas, rng = Rng.de(w.semente, 'ficha-ex', id);
  const ovr = Math.max(X.ovr[0], Math.min(X.ovr[1], X.base + X.por_det * (j.det - 10) + X.por_lid * (j.lid - 10) + rng.normal(0, X.desvio)));
  const pot = F.potGerado(id, ovr, j.idade, true, g === 'treinador' ? NV.pot_elite.ex_jogador : undefined) + X.pot_extra * Math.max(0, (j.det - 10) / 10);
  const i = F.criar(id, { grupo: g, ovr, pot: Math.min(pot, Math.max(NV.pot_normal, F.potGerado(id, ovr, j.idade, true, g === 'treinador' ? NV.pot_elite.ex_jogador : undefined))), pers: j.pers });
  // Metade do que a distribuição dá para este OVR, metade do que ele era como jogador (com o desconto da inexperiência).
  const atr: Partial<Record<AtributoFM, number>> = {};
  for (const [a, v] of Object.entries(j.atr) as [AtributoFM, number][]) atr[a] = Math.max(1, Math.min(20, Math.round(a === 'determinacao' ? v : (F.a(i, a) + v - X.inexperiencia) / 2)));
  F.editar(i, { atr, ovr: Math.round(ovr) });
  F.marca[i] &= ~2;
  return i;
}

/** Atributos do jogo (1–20) → os do FM que lhes dão origem; o OVR pedido mantém-se pelo ajuste pessoal. */
export function porAtributosDoJogo(w: World, i: number, jogo: Partial<Record<string, number>>, ovr?: number) {
  const mapa = { ...DERIVA_STAFF, ...DERIVA_TREINADOR } as Record<string, AtributoFM[]>, atr: Partial<Record<AtributoFM, number>> = {};
  for (const [a, v] of Object.entries(jogo)) if (v !== undefined && mapa[a]) for (const k of mapa[a]) atr[k] = atr[k] === undefined ? v : (atr[k]! + v) / 2;
  w.fichas.editar(i, { atr, ...(ovr !== undefined ? { ovr } : {}) });
  if (ovr !== undefined) w.fichas.marca[i] &= ~2;
}

/** Muda um atributo do jogo (editor, comandos de gravações antigas): os atributos do FM sobem ou descem o mesmo. */
export function somarAtributoDoJogo(w: World, i: number, mapa: AtributoFM[] | undefined, antes: number, depois: number) {
  if (i < 0 || !mapa) return;
  const atr: Partial<Record<AtributoFM, number>> = {};
  // Todos por igual até a média bater certo (os que chegam a 1 ou a 20 passam o resto aos outros).
  const v = mapa.map((a) => w.fichas.a(i, a));
  // A táctica do treinador é a média do CT: o conhecimento e o treino táctico são 60% dela.
  let falta = mapa === DERIVA_TREINADOR.tactica ? Math.round(((depois - antes) * v.length) / CT_ATRIBUTOS.peso_geral) : Math.round(depois * v.length - v.reduce((s, x) => s + x, 0));
  if (Math.round(antes) === Math.round(depois)) return;
  for (let volta = 0; falta && volta < 400; volta++) { const k = volta % v.length, d = Math.sign(falta); if (v[k] + d >= 1 && v[k] + d <= 20) { v[k] += d; falta -= d; } }
  mapa.forEach((a, k) => { atr[a] = v[k]; });
  w.fichas.editar(i, { atr });
}

// ---------------------------------------------------------------- escrever nos objectos

export function sincMembro(w: World, m: MembroStaff) {
  const F = w.fichas, i = F.linha(m.id);
  if (i < 0) return;
  F.mudarGrupo(i, GRUPO_DO_CARGO[m.cargo]);
  for (const a of CARGO_POR_ID[m.cargo].atributos) { const d = DERIVA_STAFF[a as AtributoStaff]; if (d) m.atributos[a as AtributoStaff] = lim20(F.media(i, d)); }
  m.nivel = lim20(nivelDoOvr(F.ovr[i]));
}
export function sincTreinador(w: World, t: Treinador) {
  const F = w.fichas, i = F.linha(t.id);
  if (i < 0) return;
  F.mudarGrupo(i, 'treinador');
  for (const a of ATRIBUTOS_TREINADOR) t.atributos[a] = lim20(F.media(i, DERIVA_TREINADOR[a as AtributoTreinador]));
  // Prompt 31: o «Conhecimento táctico» do treinador é a média dos 7 valores por fase, tirados da ficha e do estilo dele.
  t.atributos.tactica = lim20(mediaCt(ctDaFicha(w, t)));
  t.autoridade = F.a(i, 'autoridade');
}
export function sincDD(w: World, d: DirectorDesportivo) {
  const F = w.fichas, i = F.linha(d.id);
  if (i < 0) return;
  for (const a of ATRIBUTOS_DD) d.atributos[a] = lim20(F.media(i, DERIVA_DD[a]));
  d.nivel = lim20(nivelDoOvr(F.ovr[i]));
}

/** Ficha e atributos de um membro do staff, treinador ou director (cria se faltar). */
export function ficharMembro(w: World, m: MembroStaff, rep: number, extra: Partial<ComoFichar> = {}) {
  fichar(w, m.id, GRUPO_DO_CARGO[m.cargo], { rep, idade: m.idade, secundaria: m.cargo === 'treinador_sub21' || m.cargo === 'treinador_sub18', ...extra });
  sincMembro(w, m);
}
export function ficharTreinador(w: World, t: Treinador, rep: number, extra: Partial<ComoFichar> = {}) {
  fichar(w, t.id, 'treinador', { rep, idade: t.idade ?? 50, principal: true, ...extra });
  sincTreinador(w, t);
}
export function ficharDD(w: World, d: DirectorDesportivo, rep: number, extra: Partial<ComoFichar> = {}) {
  fichar(w, d.id, 'dd', { rep, idade: d.idade, ...extra });
  sincDD(w, d);
}

export const ovrTreinador = (w: World, t: { id: string }): number => w.fichas.ovrDe(t.id);
export const potTreinador = (w: World, t: { id: string }): number => w.fichas.potDe(t.id);
/** Nível 1–20 com casas decimais (para as fórmulas do motor). */
export const nivelFicha = (w: World, id: string): number => nivelDoOvr(w.fichas.ovrDe(id));
/** Média de um atributo do FM de uma pessoa; `def` sem ficha. */
export function atributoFM(w: World, id: string | undefined, a: AtributoFM, def = 10): number {
  const i = id ? w.fichas.linha(id) : -1;
  return i < 0 ? def : w.fichas.atr[i * 22 + IFM[a]];
}
