// Quem marca e quem assiste numa época (29/12/2026): inspiração, foras de série e a revelação da época. Só depende da semente, da época
// e do jogador (nada se grava); números em AUTORES (src/config/motor.ts).
import { AUTORES } from '../config/motor.ts';
import { IDX_POS } from '../config/papeis.ts';
import { hash32 } from '../core/rng.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Sorteio (0–1) próprio de cada jogador em cada época. */
const sorteEpoca = (w: World, j: number, chave: string, k = 0) => hash32(chave, w.semente, w.epoca, j, k) / 4294967296;
interface SorteDaEpoca { /** Desvios normais (≈) da inspiração a marcar e a assistir. */ golo: number; assist: number; rara: boolean }
/** Memória da época (fora da gravação: só depende da semente, da época e do jogador). */
const sortes = new WeakMap<World, { epoca: number; semente: number; m: (SorteDaEpoca | undefined)[]; /** Sorteio da revelação: 0 por fazer, 1 não, 2 sim. */ rev: number[] }>();
function daEpoca(w: World) {
  let x = sortes.get(w);
  if (!x || x.epoca !== w.epoca || x.semente !== w.semente) sortes.set(w, (x = { epoca: w.epoca, semente: w.semente, m: [], rev: [] }));
  return x;
}
function sorteDe(w: World, j: number): SorteDaEpoca {
  const x = daEpoca(w);
  let r = x.m[j];
  if (!r) {
    const z = (tipo: string) => { const u = (k: number) => hash32('inspiracao', w.semente, w.epoca, j, tipo, k) / 4294967296; return 2 * (u(0) + u(1) + u(2) - 1.5); };
    r = x.m[j] = { golo: z('golo'), assist: z('assist'), rara: sorteEpoca(w, j, 'rara') < AUTORES.fora_de_serie.rara };
  }
  return r;
}
/** Sorteio da revelação da época (à parte da inspiração: pergunta-se por plantéis inteiros, a inspiração só por quem joga). */
function sorteRevelacao(w: World, j: number): boolean {
  const x = daEpoca(w);
  if (!x.rev[j]) {
    const R = AUTORES.revelacao, idade = w.epoca + 0.5 - (1970 + w.jogadores!.nasc[j] / 365.25);
    x.rev[j] = idade >= R.idade[0] && idade < R.idade[1] + 1 && sorteEpoca(w, j, 'revelacao') < R.chance ? 2 : 1;
  }
  return x.rev[j] === 2;
}
const AVANCADOS = new Set(['PL', 'EE', 'ED'].map((p) => IDX_POS[p as keyof typeof IDX_POS]));
/** Quanto de fora de série tem um finalizador (0–1). */
const deSerie = (nota: number) => clamp((nota - AUTORES.fora_de_serie.nota) / (AUTORES.fora_de_serie.cheia - AUTORES.fora_de_serie.nota), 0, 1);
/** Revelação da época (0 = não; até 1): um avançado comum a quem tudo sai bem. */
export function revelacao(w: World, j: number): number {
  if (!AVANCADOS.has(w.jogadores!.posNat[j]) || !sorteRevelacao(w, j)) return 0;
  const R = AUTORES.revelacao, o = w.jogadores!.ovrNat(j);
  return clamp(Math.min((o - R.ovr[0] + R.rampa) / R.rampa, (R.ovr[1] + R.rampa - o) / R.rampa), 0, 1);
}
/** Época inspirada ou apagada (AUTORES), igual em todos os jogos da época. `nota`: finalização ÷ a típica do papel (só no golo). */
export function inspiracao(w: World, j: number, tipo: 'golo' | 'assist', nota = 1): number {
  const x = sorteDe(w, j), F = AUTORES.fora_de_serie, d = tipo === 'golo' && AVANCADOS.has(w.jogadores!.posNat[j]) ? deSerie(nota) : 0;
  const s = AUTORES.inspiracao + (F.inspiracao - AUTORES.inspiracao) * d, rv = revelacao(w, j);
  return Math.exp(s * x[tipo] - (s * s) / 2) * (1 + d * (F.peso * (x.rara ? F.peso_raro : 1) - 1)) * (1 + rv * (AUTORES.revelacao[tipo] - 1));
}
