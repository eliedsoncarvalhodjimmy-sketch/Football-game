// Revisões do staff (Prompt 30): uma principal no fim da época e uma pequena em Janeiro. Toda a gente evolui ou regride pela
// idade, pelo potencial, pela personalidade, pelos resultados e pelo ambiente; as notícias só saem nos casos que contam.
import { EVOLUCAO_STAFF as E } from '../config/staffOvr.ts';
import { NOME_CARGO } from '../config/staff.ts';
import { sincDD, sincMembro, sincTreinador } from './ligacao.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';

export interface Revisao { chave: number; parte: number; fecha: boolean }
export const revisaoFim = (ano: number): Revisao => ({ chave: ano, parte: 1 - E.janeiro, fecha: true });
export const revisaoJaneiro = (ano: number): Revisao => ({ chave: ano + 0.5, parte: E.janeiro, fecha: false });


/** Colegas melhores e boas infraestruturas puxam por quem trabalha no clube. */
function ambiente(w: World, c: number, ovr: number, mediaClube: number): number {
  const A = E.ambiente, e = w.economia;
  const infra = e && c < e.clubes.n ? (e.nivel(c, 'treino') + e.nivel(c, 'medico')) / 2 - 5 : 0;
  return Math.max(0, Math.min(A.maximo, Math.max(0, mediaClube - ovr) * A.por_ponto_colegas + Math.max(0, infra) * A.por_nivel_infra));
}

/** Notícia de um treinador que entra ou sai dos 90, ou que deu um grande salto na época. */
function noticia(w: World, t: Treinador, onde: number, antes: number, depois: number, epoca: number, dia: number) {
  const N = E.noticia, nome = onde >= 0 ? `${t.nome} (${w.clubes[onde].nome})` : t.nome;
  let titulo = '', texto = '';
  if (antes < N.ovr && depois >= N.ovr) { titulo = 'Entra na elite'; texto = `${nome} chega aos ${depois} de OVR e entra no grupo dos melhores treinadores do mundo.`; }
  else if (antes >= N.ovr && depois < N.ovr) { titulo = 'Deixa a elite'; texto = `${nome} desce para ${depois} de OVR e sai do grupo dos melhores treinadores do mundo.`; }
  else if (epoca >= N.subida && depois >= N.minimo) { titulo = 'Treinador em ascensão'; texto = `${nome} subiu ${epoca} pontos numa época e está com ${depois} de OVR.`; }
  if (!titulo) return;
  if (onde >= 0) w.economia?.registar(dia, onde, 'treinador_ovr', texto, depois);
  w.imprensa?.noticiaExterna(dia, 'treinador', titulo, texto, onde >= 0 ? { ecra: 'clube', id: w.clubes[onde].id } : null);
}

function rever(w: World, id: string, idade: number, desempenho: number, R: Revisao, treinador: boolean, empregado: boolean, amb = 0) {
  const F = w.fichas, i = F.linha(id);
  if (i < 0) return null;
  if (empregado) F.desemprego[i] = 0; else if (R.fecha) F.desemprego[i] = Math.min(255, F.desemprego[i] + 12);
  const antes = F.ovr[i], inicio = F.ovrReal(i) - F.deltaEpoca[i] / 10;
  F.rever(i, { idade, desempenho, ambiente: amb, treinador, empregado }, R.parte, R.chave, R.fecha);
  return { i, antes, depois: F.ovr[i], epoca: Math.round(F.ovrReal(i) - inicio) };
}

/** Treinador principal, staff, director desportivo e quadro alargado de um clube. `area`: desempenho por cargo. */
export function reverClube(w: World, c: number, desempenho: number, R: Revisao, dia: number, quadro: number[] = []) {
  const e = w.economia!, F = w.fichas, ms = e.staff.porClube[c] ?? [], util = w.motor!.clubeUtilizador === c, mudou: string[] = [];
  const media = ms.length ? ms.reduce((s, m) => s + F.ovrDe(m.id), 0) / ms.length : 0;
  const conta = (nome: string, r: { antes: number; depois: number } | null) => { if (util && r && r.antes !== r.depois) mudou.push(`${nome} ${r.antes} → ${r.depois}`); };
  const t = w.motor!.treinadores[c];
  if (t && t.clube === c) {
    const r = rever(w, t.id, t.idade ?? 50, desempenho, R, true, true, ambiente(w, c, F.ovrDe(t.id), media));
    if (r) { sincTreinador(w, t); conta(`${t.nome} (treinador principal)`, r); if (w.liga[c] >= 0) noticia(w, t, c, r.antes, r.depois, R.fecha ? r.epoca : 0, dia); }
  }
  for (const m of ms) {
    const r = rever(w, m.id, m.idade, e.staff.desempenhoArea(c, m.cargo, desempenho), R, false, true, ambiente(w, c, F.ovrDe(m.id), media));
    if (r) { sincMembro(w, m); conta(`${m.nome} (${NOME_CARGO[m.cargo]})`, r); }
  }
  const d = e.direccao.dds[c];
  if (d) { const r = rever(w, d.id, d.idade, desempenho, R, false, true, ambiente(w, c, F.ovrDe(d.id), media)); if (r) { sincDD(w, d); conta(`${d.nome} (director desportivo)`, r); } }
  const Q = w.quadro;
  for (const i of quadro) rever(w, Q.ids[i], Q.idade[i], 0.5 * desempenho, R, false, true, ambiente(w, c, F.ovrDe(Q.ids[i]), media));
  if (mudou.length) w.mercado?.util?.avisar(dia, `Revisão do staff (${R.fecha ? 'fim da época' : 'Janeiro'}): ${mudou.join('; ')}.`);
}

/** Quem está sem clube (treinadores, staff, directores e quadro sem clube no jogo). */
export function reverLivres(w: World, R: Revisao, dia: number) {
  const e = w.economia!, Q = w.quadro;
  for (const t of e.mercadoT.livres) { const r = rever(w, t.id, t.idade ?? 50, 0, R, true, false); if (r) { sincTreinador(w, t); if (t.origem === 'real') noticia(w, t, -1, r.antes, r.depois, 0, dia); } }
  for (const m of e.staff.livres) if (rever(w, m.id, m.idade, 0, R, false, false)) sincMembro(w, m);
  for (const d of e.direccao.livres) if (rever(w, d.id, d.idade, 0, R, false, false)) sincDD(w, d);
  Q.clube.forEach((c, i) => { if (c < 0) rever(w, Q.ids[i], Q.idade[i], 0, R, false, true); });
}

/** Seleccionador: conta como empregado. */
export function reverSeleccionador(w: World, t: Treinador, desempenho: number, R: Revisao, dia: number) {
  const r = rever(w, t.id, t.idade ?? 50, desempenho, R, true, true, 0);
  if (r) { sincTreinador(w, t); noticia(w, t, -1, r.antes, r.depois, R.fecha ? r.epoca : 0, dia); }
}

/** Revisão de Janeiro: todos os clubes, pela confiança do treinador até aí; seleccionadores e livres. */
export function reverJaneiro(w: World, dia: number) {
  const ano = new Date(dia * 864e5).getUTCFullYear() - 1, R = revisaoJaneiro(ano), Q = w.quadro.porClube(), ia = w.economia!.ia;
  for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) reverClube(w, c, Math.max(-8, Math.min(8, ((ia.confianca[c] ?? 60) - 60) / 5)), R, dia, Q.get(c));
  for (const t of w.selecoes?.treinadores.values() ?? []) reverSeleccionador(w, t, 0, R, dia);
  reverLivres(w, R, dia);
}

/** Clubes que saíram dos campeonatos (não voltam): o staff fica livre (a reserva guarda só os melhores) e o director sai. */
export function dispersarExteriores(w: World) {
  const e = w.economia!;
  for (let c = 0; c < w.clubes.length; c++) {
    const ms = e.staff.porClube[c];
    if (w.clubes[c].liga !== 'exterior' || w.motor!.clubeUtilizador === c || (!ms?.length && !e.direccao.dds[c])) continue;
    for (const m of ms ?? []) { m.clube = -1; e.staff.livres.push(m); }
    if (ms) e.staff.porClube[c] = [];
    e.direccao.dds[c] = undefined;
  }
}

/** Fim do ano desportivo: saem das fichas os reformados e guarda-se o OVR da época de toda a gente. */
export function fecharAnoStaff(w: World, ano: number) {
  const e = w.economia!, vivos = new Set<string>(w.quadro.ids);
  for (const t of w.motor!.treinadores) if (t) vivos.add(t.id);
  for (const l of [e.mercadoT.livres, e.staff.livres, e.direccao.livres, ...e.staff.porClube]) for (const p of l ?? []) vivos.add(p.id);
  for (const d of e.direccao.dds) if (d) vivos.add(d.id);
  for (const t of w.selecoes?.treinadores.values() ?? []) vivos.add(t.id);
  w.fichas.limpar(vivos);
  w.fichas.registar(ano);
}
