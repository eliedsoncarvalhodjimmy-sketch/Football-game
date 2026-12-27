// Entrosamento da equipa (25/12/2026). Quatro componentes 0–100 (src/config/entrosamento.ts):
//   táctica   — aceitação das tácticas do treinador, por jogador (`st.entrosamento`);
//   química   — calculada na hora: anos juntos, língua, harmonia e liderança do onze;
//   filosofia — adaptação da equipa à filosofia do treinador (estado por clube);
//   resultados — resultados face ao esperado (estado por clube) e forma do onze.
// O estado vive em `World.coesao` (dados simples: a gravação copia-o; as antigas criam-no pelo tempo do treinador).
import { ENTROSAMENTO as E } from '../config/entrosamento.ts';
import { ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { encaixeEstilo } from '../config/filosofiaJogo.ts';
import { IDX, N_ATR, type IdAtributo } from '../config/atributos.ts';
import { MODIFICADORES as M } from '../config/ratings.ts';
import type { AtributoTreinador } from '../config/treinadores.ts';
import { Rng } from '../core/rng.ts';
import { factorAdaptabilidade } from '../match/efeitos.ts';
import { linguaOrigem } from '../players/nomesPessoas.ts';
import type { Treinador } from '../coaches/store.ts';
import type { PlayerStore } from '../players/store.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Por clube: treinador e estilo que este estado conhece, desde quando, adaptação à filosofia e resultados recentes. */
export interface CoesaoClube { tr: string; estilo: string; desde: number; filosofia: number; resultados: number }
export interface EstadoCoesao {
  clubes: (CoesaoClube | null)[];
  /** Dados reais: anos a mais no clube (×10) dos jogadores do arranque, face ao início do contrato; valem até mudarem de clube. */
  antes?: { dia: number; anos: Uint8Array };
}

export interface Entrosamento { total: number; tactica: number; quimica: number; filosofia: number; resultados: number }

// ---------------------------------------------------------------- treinador

/** Atributo do treinador no clube (o adjunto atenua as fraquezas, como no resto do jogo). */
function atr(w: World, c: number, t: Treinador, a: AtributoTreinador): number {
  const sm = w.economia?.staff;
  return c >= 0 && sm?.porClube[c] ? sm.atributoTreinador(c, t, a) : t.atributos[a];
}
const soma = (w: World, c: number, t: Treinador, pesos: Partial<Record<AtributoTreinador, number>>) =>
  Object.entries(pesos).reduce((s, [a, p]) => s + (atr(w, c, t, a as AtributoTreinador) - (a === 'tactica' ? E.ref_tactica : 10)) * p!, 0);

/** Velocidade a que o treinador passa as ideias neste clube (1 = médio). */
export function velocidadeTreinador(w: World, c: number, t: Treinador, comSorte = true): number {
  const V = E.velocidade;
  const adj = w.economia?.staff?.membros(c, 'treinador_assistente')[0]?.estilo?.estilo;
  const sorte = !comSorte ? 0 : clamp(Rng.de(w.semente, 'encaixe-treinador', t.id, w.clubes[c].id).normal(0, V.encaixe.desvio), -V.encaixe.limite, V.encaixe.limite);
  return clamp((1 + soma(w, c, t, V.pesos)) * (adj ? V.adjunto[encaixeEstilo(t.perfil, adj)] : 1) * (1 + sorte), V.limites[0], V.limites[1]);
}

/** Até onde um jogador aceita as tácticas deste treinador. */
export function tectoTactica(w: World, c: number, t: Treinador, j: number): number {
  return tectoJogador(w, j, E.tactica.tecto.base + soma(w, c, t, E.tactica.tecto.pesos));
}
function tectoJogador(w: World, j: number, base: number): number {
  const T = E.tactica.tecto;
  return clamp(base + (w.jogadores!.moral[j] - T.moral_ref) * T.por_moral - ((w.mercado?.contratos.descontentamento[j] ?? 0) / 100) * T.descontente, T.limites[0], T.limites[1]);
}

/** Perfil do plantel para um estilo (−1…1): atributos que o estilo valoriza face à média dos outros, nos melhores jogadores. */
const GERAIS: IdAtributo[] = ['tec', 'pas', 'dec', 'pos', 'vel', 'res', 'for', 'det', 'teq', 'con', 'des', 'fin'];
export function perfilPlantel(w: World, c: number, estilo: string): number {
  const st = w.jogadores!, e = ESTILO_POR_ID[estilo as IdEstilo], F = E.filosofia;
  if (!e) return 0;
  const js = w.plantel[c].filter((j) => st.clube[j] === c && st.posNat[j] !== 0).map((j) => ({ j, o: st.ovrNat(j) })).sort((a, b) => b.o - a.o || a.j - b.j).slice(0, F.jogadores).map((x) => x.j);
  if (!js.length) return 0;
  const media = (as: readonly IdAtributo[]) => { let s = 0; for (const a of as) { const k = IDX[a]; for (const j of js) s += st.atr[j * N_ATR + k]; } return s / (js.length * as.length); };
  let s = 0, p = 0;
  for (const v of e.valorizados) { s += v.peso * media(v.atributos); p += v.peso; }
  return clamp((s / p - media(GERAIS)) / F.escala_plantel, -1, 1);
}

/** Até onde a equipa se adapta à filosofia do treinador. */
export function tectoFilosofia(w: World, c: number, t: Treinador): number {
  const T = E.filosofia.tecto, perfil = perfilPlantel(w, c, t.perfil);
  const flex = perfil < 0 ? clamp(1 - T.flexivel * (atr(w, c, t, 'adaptabilidade') - 10), 0.4, 1.5) : 1;
  const est = (w.economia?.staff?.porClube[c] ?? []).filter((m) => m.estilo);
  const staff = est.length ? est.reduce((s, m) => s + { mesmo: 1, proximo: 0.4, distante: -0.4 }[encaixeEstilo(t.perfil, m.estilo!.estilo)], 0) / est.length : 0;
  const doClube = w.economia?.ia?.estilo?.[c];
  return clamp(T.base + T.plantel * perfil * flex + (doClube ? T.clube[encaixeEstilo(doClube, t.perfil)] : 0) + T.staff * staff, T.limites[0], T.limites[1]);
}

// ---------------------------------------------------------------- arranque e mudanças de treinador

const desdeNoClube = (t: Treinador, c: number, dia: number) => t.carreira?.filter((x) => x.clube === c && x.ate === undefined).at(-1)?.desde ?? dia;
const grupoDe = (w: World, c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.epoca.calendario : 'ago_mai');

/** Factores de aprendizagem de um jogador (adaptabilidade, profissionalismo e idade). */
function aprende(st: PlayerStore, j: number, dia: number): number {
  const T = E.tactica, id = st.idade(j, dia);
  return factorAdaptabilidade(st.oculto(j, 'adp')) * (1 + T.por_profissionalismo * (st.oculto(j, 'prof') - 10)) * (id <= T.jovem.ate ? T.jovem.factor : id >= T.veterano.de ? T.veterano.factor : 1);
}

/** Mede um clube do princípio: pelo tempo do treinador (e do jogador) no clube e pelos resultados recentes. */
function medirInicio(w: World, c: number, dia: number): CoesaoClube | null {
  const t = w.motor?.treinadores[c], st = w.jogadores!;
  if (!t || w.liga[c] < 0) return null;
  const desde = Math.min(dia, desdeNoClube(t, c, dia)), sem = (dia - desde) / 7, v = velocidadeTreinador(w, c, t), A = E.arranque;
  const base = E.tactica.tecto.base + soma(w, c, t, E.tactica.tecto.pesos);
  for (const j of w.plantel[c]) {
    if (st.clube[j] !== c) continue;
    const s = Math.min(sem, anosNoClube(w, j, dia) * 52);
    const tecto = tectoJogador(w, j, base);
    st.entrosamento[j] = Math.round(tecto - (tecto - Math.min(A.tactica, tecto)) * Math.exp((-s * v * aprende(st, j, dia) * 0.85) / E.tactica.semanas));
  }
  const tf = tectoFilosofia(w, c, t), f0 = Math.min(tf, w.economia?.ia?.estilo?.[c] === t.perfil && sem < 26 ? A.filosofia + 6 : A.filosofia);
  const R = E.resultados, mom = w.arranqueReal?.momento.get(c);
  return {
    tr: t.id, estilo: t.perfil, desde, filosofia: tf - (tf - f0) * Math.exp((-sem * v) / E.filosofia.semanas),
    resultados: clamp(R.neutro + (mom !== undefined ? mom * R.por_momento : Rng.de(w.semente, 'coesao-inicio', w.clubes[c].id).normal(0, R.desvio_inicial)), 10, 95),
  };
}

/** Anos de casa que o início do contrato não mostra (dados reais): renovações e datas genéricas do ficheiro. */
function anosAntes(w: World): EstadoCoesao['antes'] {
  const st = w.jogadores, k = w.mercado?.contratos, Q = E.quimica, cs = w.fm27?.contratos;
  if (!st || !k || !cs?.length) return undefined;
  const anos = new Uint8Array(st.n), dia = Math.floor(Date.UTC(w.arranqueReal?.epoca ?? w.epoca, 6, 1) / 864e5);
  for (const x of cs) {
    if (k.chegada[x.j] !== Math.min(dia, x.inicio)) continue; // já mudou de clube
    const d = new Date(x.inicio * 864e5), m = d.getUTCMonth(), n = d.getUTCDate();
    anos[x.j] = Math.round(10 * (m === 6 && n >= 13 && n <= 15 ? Q.generica : [2, 3, 4, 9, 10, 11].includes(m) || (m === 5 && n === 30) ? Q.renovacao : 0));
  }
  return { dia, anos };
}

/** Cria o estado (mundo novo ou gravação antiga). */
export function iniciarCoesao(w: World, dia: number) {
  const antes = anosAntes(w);
  w.coesao = { clubes: w.jogadores && w.motor ? w.clubes.map((_, c) => medirInicio(w, c, dia)) : [], ...(antes ? { antes } : {}) };
}

/** Estado do clube em dia: clube novo no jogo, treinador novo ou treinador que mudou de filosofia. */
export function sincronizarCoesao(w: World, c: number, dia: number): CoesaoClube | null {
  if (!w.coesao) iniciarCoesao(w, dia);
  const t = w.motor?.treinadores[c], e = w.coesao!.clubes[c];
  if (!t) return e ?? null;
  if (!e) return (w.coesao!.clubes[c] = medirInicio(w, c, dia));
  const outro = e.tr !== t.id;
  if (!outro && e.estilo === t.perfil) return e;
  const N = E.novo_treinador, enc = encaixeEstilo(e.estilo, t.perfil), st = w.jogadores!;
  const casa = outro && t.daCasa === c;
  const mais = N.por_flexibilidade * (t.atributos.adaptabilidade - 10) + (casa ? N.da_casa : 0);
  // O mesmo treinador a mudar de ideias: perde-se metade do que se perderia com um novo.
  const fica = (x: number) => { const k = clamp(x + mais, 0.2, N.maximo); return outro ? k : (1 + k) / 2; };
  const kt = fica(N.tactica[enc]), kf = fica(N.filosofia[enc]);
  for (const j of w.plantel[c]) if (st.clube[j] === c) st.entrosamento[j] = Math.round(st.entrosamento[j] * kt);
  e.filosofia *= kf;
  if (outro) {
    if (e.resultados < E.resultados.neutro) e.resultados += N.renovar_resultados * (E.resultados.neutro - e.resultados);
    e.desde = desdeNoClube(t, c, dia);
  }
  e.tr = t.id; e.estilo = t.perfil;
  return e;
}

/** Reforço: conhece melhor a táctica se vem de uma equipa com uma filosofia parecida. */
export function entradaReforco(w: World, j: number, de: number, para: number) {
  const C = E.tactica.chegada, tr = w.motor?.treinadores, st = w.jogadores!;
  const enc = de >= 0 && tr?.[de] && tr[para] ? encaixeEstilo(tr[de].perfil, tr[para].perfil) : 'distante';
  st.entrosamento[j] = Math.round(clamp(C.base + C[enc] + C.por_adaptabilidade * (st.oculto(j, 'adp') - 10), 10, 70));
}

/** Júnior que sobe: já vem adaptado se o treinador do escalão e o chefe juvenil seguem a filosofia do treinador principal. */
export function entradaJunior(w: World, j: number, c: number, doSub21: boolean) {
  const F = E.tactica.formacao, t = w.motor?.treinadores[c], sm = w.economia?.staff, st = w.jogadores!;
  if (!t) return;
  const de = sm?.membros(c, doSub21 ? 'treinador_sub21' : 'treinador_sub18')[0]?.estilo?.estilo, ch = sm?.membros(c, 'chefe_juvenil')[0]?.estilo?.estilo;
  st.entrosamento[j] = F.base + F.treinador[encaixeEstilo(t.perfil, de)] + F.chefe[encaixeEstilo(t.perfil, ch)];
}

// ---------------------------------------------------------------- semana

/** Pontos esperados (0–1) de um clube com `d` pontos de reputação a mais. */
export const esperado = (d: number) => 1 / (1 + Math.pow(10, -d / E.resultados.escala_reputacao));

/** Alvo dos resultados depois de um jogo: pontos (0; 0,5; 1) face ao esperado e em absoluto. */
export function alvoResultado(pontos: number, esp: number): number {
  const R = E.resultados;
  return clamp(R.neutro + R.por_diferenca * (pontos - esp) + R.por_pontos * (pontos - 0.5), 5, 98);
}

/** Fecho da semana: resultados, adaptação à filosofia e aceitação da táctica de todos os clubes. */
export function semanaCoesao(w: World, segunda: number, jogos: JogoR[]) {
  const st = w.jogadores;
  if (!st || !w.motor) return;
  if (!w.coesao) iniciarCoesao(w, segunda);
  const R = E.resultados, T = E.tactica, jogou = new Set<number>();
  for (const x of jogos) {
    if (!x.r || x.casa < 0 || x.fora < 0) continue;
    const d = w.reputacao[x.casa] - w.reputacao[x.fora] + (x.neutro ? 0 : R.casa), g = x.r.gc - x.r.gf, p = g > 0 ? 1 : g < 0 ? 0 : 0.5, esp = esperado(d);
    for (const [c, pts, ex] of [[x.casa, p, esp], [x.fora, 1 - p, 1 - esp]] as const) {
      const e = sincronizarCoesao(w, c, segunda);
      if (e) { e.resultados += R.memoria * (alvoResultado(pts, ex) - e.resultados); jogou.add(c); }
    }
  }
  const mes = new Date((segunda + 3) * 864e5).getUTCMonth(), Y = E.ano;
  for (let c = 0; c < w.clubes.length; c++) {
    if (w.liga[c] < 0) continue;
    const t = w.motor.treinadores[c], e = t && sincronizarCoesao(w, c, segunda);
    if (!t || !e) continue;
    if (!jogou.has(c)) e.resultados += R.sem_jogos * (R.neutro - e.resultados);
    const cal = grupoDe(w, c) === 'ago_mai' ? Y.ago_mai : Y.civil;
    const ritmo = (cal.ferias as readonly number[]).includes(mes) ? Y.ferias : (cal.pre as readonly number[]).includes(mes) ? Y.pre_epoca : 1;
    const v = velocidadeTreinador(w, c, t) * ritmo;
    const tf = tectoFilosofia(w, c, t), F = E.filosofia;
    e.filosofia += (tf - e.filosofia) * (1 - Math.exp((-v * (tf < e.filosofia ? F.descida : 1)) / F.semanas));
    const base = T.tecto.base + soma(w, c, t, T.tecto.pesos), rng = Rng.de(w.semente, 'coesao', c, segunda);
    for (const j of w.plantel[c]) {
      if (st.clube[j] !== c) continue;
      const a = st.entrosamento[j], tecto = tectoJogador(w, j, base);
      const uso = st.indisponivelAte[j] > segunda && st.lesaoTipo[j] > 0 ? T.lesionado : T.so_treino + (1 - T.so_treino) * Math.min(1, st.minMes[j] / T.minutos_mes);
      // O valor guarda-se inteiro: a parte decimal sorteia-se (na média, dá o mesmo).
      const n = a + (tecto - a) * (1 - Math.exp((-v * uso * aprende(st, j, segunda) * (tecto < a ? T.descida : 1)) / T.semanas));
      const b = Math.floor(n);
      st.entrosamento[j] = clamp(b + (rng.next() < n - b ? 1 : 0), 0, 100);
    }
  }
}

// ---------------------------------------------------------------- medida

/** Língua por país (índice de `st.paises`), calculada uma vez por mundo. */
const linguas = new WeakMap<PlayerStore, string[]>();
function lingua(st: PlayerStore, p: number): string {
  let l = linguas.get(st);
  if (!l) linguas.set(st, (l = []));
  // Espanhol e português da Europa e da América entendem-se.
  return (l[p] ??= ({ es_am: 'es', br: 'pt' } as Record<string, string>)[linguaOrigem(st.paises[p])] ?? linguaOrigem(st.paises[p]));
}

/** Anos de um jogador no clube (dados reais: com o tempo antes do contrato actual; formado na casa: desde os 16). */
export function anosNoClube(w: World, j: number, dia: number): number {
  const st = w.jogadores!, k = w.mercado?.contratos, A = w.coesao?.antes;
  if (!k) return 2;
  let a = Math.max(0, (dia - k.chegada[j]) / 365);
  if (A && j < A.anos.length && k.chegada[j] <= A.dia) a += A.anos[j] / 10;
  if (k.formadoClube[j] === st.clube[j]) a = Math.max(a, st.idade(j, dia) - E.quimica.formado_desde);
  return a;
}

/** Química de um onze (0–100): anos juntos (todos os pares), língua, harmonia e liderança. */
export function quimica(w: World, js: number[], dia: number): number {
  const st = w.jogadores!, Q = E.quimica, k = w.mercado?.contratos, n = js.length;
  if (n < 2) return 50;
  const anos = js.map((j) => anosNoClube(w, j, dia)), lg = js.map((j) => lingua(st, st.pais[j]));
  let juntos = 0, comum = 0;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const m = Math.min(anos[a], anos[b]);
    juntos += 1 - Math.exp(-m / Q.anos);
    comum += lg[a] === lg[b] ? 1 : Math.min(1, m / Q.anos_lingua);
  }
  const pares = (n * (n - 1)) / 2;
  let moral = 0, desc = 0, lid = 0;
  for (const j of js) { moral += st.moral[j]; desc += k?.descontentamento[j] ?? 0; lid = Math.max(lid, st.atr[j * N_ATR + IDX.lid]); }
  const harmonia = clamp((moral / n - Q.moral[0]) / (Q.moral[1] - Q.moral[0]), 0, 1) * (1 - (Q.descontente * desc) / n / 100);
  const P = Q.pesos;
  return 100 * (P.juntos * (juntos / pares) + P.lingua * (comum / pares) + P.harmonia * harmonia + P.lideranca * clamp((lid - 5) / 13, 0, 1));
}

/** Entrosamento de um onze, com as quatro componentes (só lê: o estado muda na semana e na troca de treinador). */
export function entrosamentoOnze(w: World, c: number, js: number[], dia: number): Entrosamento {
  const st = w.jogadores!, R = E.resultados, P = E.pesos, e = w.coesao?.clubes[c];
  let tac = 0, forma = 0, nf = 0;
  for (const j of js) { tac += st.entrosamento[j]; for (let k = 0; k < 5; k++) { const x = st.forma[j * 5 + k]; if (x) { forma += x / 10; nf++; } } }
  const n = Math.max(1, js.length), tactica = tac / n, filosofia = e?.filosofia ?? 50, q = quimica(w, js, dia);
  const fm = nf ? clamp(R.neutro + (forma / nf - R.forma_ref) * R.por_forma, 0, 100) : R.neutro;
  const resultados = (1 - R.peso_forma) * (e?.resultados ?? R.neutro) + R.peso_forma * fm;
  return { total: P.tactica * tactica + P.quimica * q + P.filosofia * filosofia + P.resultados * resultados, tactica, quimica: q, filosofia, resultados };
}

/** Efeito no jogo (fracção da força). */
export const efeitoEntrosamento = (total: number) => clamp((total - M.entrosamento.referencia) * M.entrosamento.por_ponto, -M.entrosamento.limite, M.entrosamento.limite);

/** Onze habitual: os mais utilizados na época (em caso de empate, os melhores). */
export function onzeHabitual(w: World, c: number): number[] {
  const st = w.jogadores!, pl = w.plantel[c].filter((j) => st.clube[j] === c);
  const ord = (a: number, b: number) => st.eTitular[b] - st.eTitular[a] || st.ovrNat(b) - st.ovrNat(a) || a - b;
  const gr = pl.filter((j) => st.posNat[j] === 0).sort(ord).slice(0, 1);
  return [...gr, ...pl.filter((j) => st.posNat[j] !== 0).sort(ord).slice(0, 11 - gr.length)];
}

/** Meses (estimativa, sem a sorte do encaixe) que um treinador novo leva neste clube até a táctica e a filosofia dele
 *  estarem assimiladas (88% do tecto), a partir do que se aproveita do trabalho actual. */
export function mesesParaIdeias(w: World, c: number, t: Treinador): number {
  const N = E.novo_treinador, e = w.coesao?.clubes[c], enc = encaixeEstilo(e?.estilo, t.perfil), mais = N.por_flexibilidade * (t.atributos.adaptabilidade - 10), st = w.jogadores!;
  const js = onzeHabitual(w, c), v = velocidadeTreinador(w, c, t, false);
  const semanas = (agora: number, fica: number, tecto: number, tau: number) => (tau * Math.log(Math.max(1, (tecto - agora * clamp(fica + mais, 0.2, N.maximo)) / (tecto * 0.12)))) / v;
  const tac = semanas(js.reduce((s, j) => s + st.entrosamento[j], 0) / Math.max(1, js.length), N.tactica[enc], clamp(E.tactica.tecto.base + soma(w, c, t, E.tactica.tecto.pesos), ...E.tactica.tecto.limites), E.tactica.semanas);
  const fil = semanas(e?.filosofia ?? 50, N.filosofia[enc], tectoFilosofia(w, c, t), E.filosofia.semanas);
  return Math.max(1, Math.round((tac + fil) / 2 / 4.35));
}

/** Semanas que faltam para a equipa ficar com 85% das ideias do treinador (0 = já lá está). */
export function semanasAteIdeias(w: World, c: number, dia: number): number {
  const t = w.motor!.treinadores[c], js = onzeHabitual(w, c), st = w.jogadores!, v = velocidadeTreinador(w, c, t), base = E.tactica.tecto.base + soma(w, c, t, E.tactica.tecto.pesos);
  let s = 0;
  for (const j of js) {
    const tecto = tectoJogador(w, j, base), falta = (tecto - st.entrosamento[j]) / Math.max(1, tecto - Math.min(tecto - 1, E.arranque.tactica));
    if (falta > 0.15) s += (Math.log(falta / 0.15) * E.tactica.semanas) / (v * aprende(st, j, dia));
  }
  return Math.round(s / Math.max(1, js.length));
}
