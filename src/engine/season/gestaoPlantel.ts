// Gestão do plantel pelo treinador (24/12/2026, pedido do utilizador): a importância de cada jogo para cada clube.
// Com ela, todos os treinadores (IA e o do utilizador, quando escolhe o onze) poupam os cansados, rodam a equipa nos
// jogos menos importantes (dão ritmo aos jovens e a quem joga pouco, testam a 2.ª formação) e jogam com os melhores
// nos decisivos. Tudo derivado do estado da época (sem estado próprio): o mesmo resultado depois de carregar.
import { GESTAO_PLANTEL as G } from '../../config/condicao.ts';
import type { JogoR } from '../competitions/base.ts';
import type { Temporada } from './temporada.ts';

/** Últimos resultados por clube (índice derivado de `t.jogos`, actualizado por incremento; fora da gravação). */
const indices = new WeakMap<Temporada, { n: number; res: Map<number, number[]> }>();

function ultimosResultados(t: Temporada, c: number): number[] {
  let x = indices.get(t);
  if (!x || x.n > t.jogos.length) { x = { n: 0, res: new Map() }; indices.set(t, x); }
  for (; x.n < t.jogos.length; x.n++) {
    const j = t.jogos[x.n];
    if (!j.r) continue;
    const d = j.r.gc - j.r.gf, rc = d > 0 ? 1 : d < 0 ? -1 : 0;
    for (const [k, r] of [[j.casa, rc], [j.fora, -rc]] as const) {
      const l = x.res.get(k) ?? [];
      l.push(r);
      if (l.length > 5) l.shift();
      x.res.set(k, l);
    }
  }
  return x.res.get(c) ?? [];
}

/** Importância só pela competição e pela fase (sem adversário, liga nem calendário). */
export function importanciaBase(t: Temporada, j: JogoR): number {
  const k = t.catComp(j.comp), B = G.base;
  let b: number;
  if (k === 0) b = B.liga;
  else if (k === 1) {
    const n = t.tacas.get(j.comp)?.nRondas ?? 0;
    b = n && j.ronda >= n - 1 ? B.taca_final : n && j.ronda >= n - 2 ? B.taca_meias : B.taca + (n ? (B.taca_meias - B.taca) * Math.max(0, j.ronda) / Math.max(1, n - 2) : 0);
  } else if (k === 2) b = B.supertaca;
  else if (k === 3) b = /_ko$/.test(j.comp) ? B.continental_ko : B.continental;
  else b = B.outra;
  return Math.min(1, b + (j.decisivo ? G.decisivo : 0));
}

/** Situação na liga (jogo de liga): −1 = já decidida (nada em jogo), 1 = luta apertada, 0 = normal. */
function situacaoLiga(t: Temporada, j: JogoR, c: number): number {
  const liga = t.ligas.get(j.comp);
  if (!liga) return 0;
  const tab = liga.classificacaoActual(), n = tab.length, p = tab.findIndex((x) => x.clube === c);
  if (p < 0 || n < 4) return 0;
  const total = Math.round((2 * liga.jogos.length) / n), feitos = tab[p].pj;
  if (!total || feitos / total < G.liga_fim) return 0;
  const resta = 3 * Math.max(0, total - feitos), pts = tab[p].pts;
  // Fronteiras das zonas: título, Champions, Europa, descida (posição b = primeiro fora da zona de cima).
  let decidida = true, luta = false;
  for (const b of [1, 4, 6, n - 3]) {
    if (b <= 0 || b >= n) continue;
    const gap = p >= b ? tab[b - 1].pts - pts : pts - tab[b].pts;
    if (gap <= 0.6 * resta) decidida = false;
    if (Math.abs(gap) <= 3) luta = true;
  }
  return decidida ? -1 : luta ? 1 : 0;
}

/** Importância do jogo `j` para o clube `c` (0–1), no dia `dia`. */
export function importanciaJogo(t: Temporada, j: JogoR, c: number, dia: number): number {
  const w = t.w;
  let imp = importanciaBase(t, j);
  // Adversário: muito mais fraco, ou muito mais forte (reputação).
  const adv = j.casa === c ? j.fora : j.casa, r = w.reputacao[adv] / Math.max(1, w.reputacao[c]);
  if (r < G.fraco) imp -= G.menos_fraco * Math.min(1, (G.fraco - r) / 0.3 + 0.5);
  else if (r > G.forte) imp += G.mais_forte;
  // Liga: objectivo já decidido (descansa) ou luta apertada (joga com os melhores).
  const sl = t.catComp(j.comp) === 0 ? situacaoLiga(t, j, c) : 0;
  if (sl < 0) imp -= G.liga_decidida; else if (sl > 0) imp += G.liga_luta;
  // Forma: duas derrotas nos últimos três jogos → o treinador não arrisca.
  const ult = ultimosResultados(t, c).slice(-3);
  if (ult.filter((x) => x < 0).length >= 2) imp += G.forma_ma;
  // Calendário: jogo mais importante nos próximos dias → poupa para esse.
  const prox = proximoJogo(t, c, dia);
  if (prox && prox.dia - dia <= G.proximo_dias && importanciaBase(t, prox.j) > importanciaBase(t, j) + 0.1) imp -= G.proximo_importante;
  return Math.max(0, Math.min(1, imp));
}

function proximoJogo(t: Temporada, c: number, dia: number): { j: JogoR; dia: number } | null {
  const s0 = Math.floor((dia - t.base) / 7);
  let melhor: { j: JogoR; dia: number } | null = null;
  for (const s of [s0, s0 + 1]) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) {
    if ((j.casa !== c && j.fora !== c) || j.r) continue;
    const d = j.diaAbs ?? t.base + j.semana * 7 + j.dia;
    if (d > dia && (!melhor || d < melhor.dia)) melhor = { j, dia: d };
  }
  return melhor;
}
