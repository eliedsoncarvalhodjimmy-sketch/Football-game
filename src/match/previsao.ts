// Previsão do onze e da carga dos próximos jogos (Prompt 32, secção 6), com as mesmas contas do jogo. Trabalha sobre uma cópia das medidas
// físicas: o estado da carreira não muda.
import { Rng } from '../core/rng.ts';
import { plantelEuropeu, ehProvaEuropeia } from '../regras/listaEuropeia.ts';
import { plantelLiga } from '../regras/listaLiga.ts';
import { RITMO } from '../config/cargaFisica.ts';
import { ROTACAO } from '../config/rotacao.ts';
import { aplicarJogo, cargaEm, factorEstilo, marcarViagem } from './carga.ts';
import { chamados } from './criterio.ts';
import { escolherOnze, type EscolhaOnze } from './onze.ts';
import { orientacaoCompleta, type ContextoJogo } from './rapido.ts';
import type { PlayerStore } from '../players/store.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { World } from '../engine/world.ts';

const MEDIDAS = ['condicao', 'ritmo', 'fadiga', 'vRec', 'vFad', 'diaCarga', 'esforco', 'vDia', 'jetAte', 'eKm', 'selecaoAte', 'chegada', 'regresso'] as const;
/** Cópia de trabalho do mundo para prever: medidas físicas e listas de inscrição próprias; o resto só se lê. */
export function sombra(w0: World, c: number): World {
  const w = Object.create(w0) as World, st = Object.create(w0.jogadores!) as PlayerStore, e0 = w0.economia;
  for (const k of MEDIDAS) (st as unknown as Record<string, unknown>)[k] = (w0.jogadores![k] as Float32Array).slice();
  w.jogadores = st;
  if (w0.carga) { const k = Object.create(w0.carga) as NonNullable<World['carga']>; k.jogos = [...w0.carga.jogos]; w.carga = k; }
  if (e0) {
    const e = Object.create(e0) as NonNullable<World['economia']>, le = e0.listasEuropeias.get(c), ll = e0.listasLiga.get(c);
    e.listasEuropeias = new Map(le ? [[c, { ...le, ids: new Set(le.ids) }]] : []); e.listasLiga = new Map(ll ? [[c, { ...ll, ids: new Set(ll.ids) }]] : []);
    e.registar = () => undefined as never;
    w.economia = e;
  }
  return w;
}

/** Quem o treinador pode chamar para este jogo (lista da prova e, se faltar gente, os juniores). */
export function convocaveis(w: World, t: Temporada, c: number, j: JogoR, dia: number, importancia = 0.7): number[] {
  const pl = ehProvaEuropeia(j.comp) ? plantelEuropeu(w, c, t.ano, dia) : plantelLiga(w, c, dia);
  return [...pl, ...chamados(w, c, dia, pl, importancia < ROTACAO.baixa)];
}

/** O onze que o treinador escolheria para este jogo com o estado que se prevê para o dia (`w`: a cópia de `sombra`). */
export function onzePrevisto(w: World, t: Temporada, c: number, j: JogoR, dia: number, ctx: ContextoJogo = t.contexto(j, c, dia)): EscolhaOnze {
  return escolherOnze(w.jogadores!, convocaveis(w, t, c, j, dia, ctx.importancia), w.motor!.treinadores[c], dia, Rng.de(w.semente, 'previsao', j.comp, j.ronda, c, dia), undefined, undefined, orientacaoCompleta(w, c, dia, ctx));
}

/** Jogos marcados do clube nos próximos `dias` dias. */
export function jogosMarcados(t: Temporada, c: number, dia: number, dias: number): { j: JogoR; dia: number }[] {
  const out: { j: JogoR; dia: number }[] = [], s0 = Math.floor((dia - t.base) / 7);
  for (let s = Math.max(0, s0); s <= s0 + Math.ceil(dias / 7); s++) for (const j of t.previstosDe(s, c)) {
    const d = j.diaAbs ?? t.base + j.semana * 7 + j.dia;
    if (!j.r && d >= dia && d - dia <= dias) out.push({ j, dia: d });
  }
  return out.sort((a, b) => a.dia - b.dia);
}

export interface JogoPrevisto { j: JogoR; dia: number; ctx: ContextoJogo; onze: number[]; condicao: number[]; media: number; mudancas: { entra: number[]; sai: number[] } }

/** Os próximos jogos, um a um: o onze previsto de cada um já conta com o desgaste e as viagens dos anteriores. */
export function preverCalendario(w0: World, t: Temporada, c: number, dia: number, dias: number): JogoPrevisto[] {
  const w = sombra(w0, c), st = w.jogadores!, out: JogoPrevisto[] = [];
  let ant: number[] | undefined = w0.carga?.ultimo.get(c);
  for (const g of jogosMarcados(t, c, dia, dias)) {
    const ctx: ContextoJogo = { ...t.contexto(g.j, c, g.dia), ...(out.length ? { jogo: 'seguinte' as const } : {}) }, e = onzePrevisto(w, t, c, g.j, g.dia, ctx), js = e.onze.jogadores, cond = js.map((j) => Math.round(cargaEm(st, j, g.dia, ctx.viagem?.ida).c));
    out.push({ j: g.j, dia: g.dia, ctx, onze: js, condicao: cond, media: Math.round(cond.reduce((a, b) => a + b, 0) / cond.length), mudancas: { entra: ant ? js.filter((j) => !ant!.includes(j)) : [], sai: ant ? ant.filter((j) => !js.includes(j)) : [] } });
    const eq = factorEstilo(e.onze.instrucoes, w.motor!.treinadores[c].perfil);
    js.forEach((j, s) => aplicarJogo(st, j, g.dia, e.onze.formacao.lugares[s].pos, 85, eq, RITMO.jogo, ctx.viagem?.ida));
    if (ctx.viagem) for (const j of js) marcarViagem(st, j, ctx.viagem.volta);
    // As ordens de rotação contam a partir do último onze (só na cópia).
    w.carga?.jogos.push({ dia: g.dia, onze: js } as never);
    ant = js;
  }
  return out;
}
