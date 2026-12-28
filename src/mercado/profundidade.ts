// Profundidade do plantel (Prompt 32, secção 5): jogos previstos na época, jogadores de campo prontos de que o clube precisa, alternativa
// pronta por posição e o que pesa a mais (ou a menos) na necessidade de quem joga de 3 em 3 dias. Funções puras: só lêem o estado.
import { PROFUNDIDADE as P } from '../config/profundidade.ts';
import { DESGASTE } from '../config/cargaFisica.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { FAMILIARIDADE, IDX_POS, N_POS, type Posicao } from '../config/papeis.ts';
import { TAB_FAM } from '../match/ratings.ts';
import { fadigaActual } from '../match/carga.ts';
import type { World } from '../engine/world.ts';

/** O clube joga provas continentais nesta época? */
export function jogaEuropa(w: World, c: number): boolean {
  for (const l of w.qualificados.values()) for (const q of l) if (q.clube === c) return true;
  return false;
}

/** Jogos previstos na época: liga a duas voltas, taças e provas continentais (um clube mais forte vai mais longe). */
export function jogosPrevistos(w: World, c: number): number {
  const li = w.liga[c], J = P.jogos, forca = Math.max(0, Math.min(1, (w.reputacao[c] - J.reputacao[0]) / (J.reputacao[1] - J.reputacao[0])));
  const liga = li >= 0 ? Math.min(J.liga_max, 2 * (w.ligas[li].clubes.length - 1)) : J.liga_media;
  return Math.round(liga + J.taca[0] + (J.taca[1] - J.taca[0]) * forca + (jogaEuropa(w, c) ? J.continental[0] + (J.continental[1] - J.continental[0]) * forca : 0));
}

/** Jogadores de campo prontos para tantos jogos (dentro da faixa, pelo sítio onde o número cai nela). */
export function campoNecessario(jogos: number): number {
  let ini: number = P.jogos.minimo;
  for (const [ate, a, b] of P.campo) {
    if (jogos <= ate) { const fim = Number.isFinite(ate) ? ate : ini + P.jogos.faixa_final; return Math.round(a + (b - a) * Math.max(0, Math.min(1, (jogos - ini) / Math.max(1, fim - ini)))); }
    ini = ate + 1;
  }
  return P.campo[P.campo.length - 1][2];
}

/** Faixa de jogadores de campo prontos para tantos jogos e quantos o clube tem (até `margem_onze` de OVR abaixo do onze médio). */
export function prontos(w: World, c: number, jogos: number): { faixa: [number, number]; n: number } {
  const st = w.jogadores!, f = P.campo.find((x) => jogos <= x[0]) ?? P.campo[P.campo.length - 1];
  const o = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c && st.posNat[j] !== 0).map((j) => st.ovrNat(j)).sort((a, b) => b - a), onze = o.slice(0, 10).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(10, o.length));
  return { faixa: [f[1], f[2]], n: o.filter((x) => x >= onze - P.margem_onze).length };
}

/** Lugares no plano por posição: os titulares da formação mais as alternativas, primeiro onde há menos por titular e onde se gasta mais. */
export function distribuir(titulares: ReadonlyMap<Posicao, number>, campo: number, gr: number): Map<Posicao, number> {
  const out = new Map(titulares);
  if (out.has('GR')) out.set('GR', gr);
  const pos = [...titulares.keys()].filter((p) => p !== 'GR');
  let falta = campo - pos.reduce((s, p) => s + titulares.get(p)!, 0);
  for (; falta > 0 && pos.length; falta--) {
    const p = pos.reduce((m, x) => { const a = out.get(x)! / titulares.get(x)!, b = out.get(m)! / titulares.get(m)!; return a < b || (a === b && (DESGASTE.posicao[x] ?? 0) > (DESGASTE.posicao[m] ?? 0)) ? x : m; });
    out.set(p, out.get(p)! + 1);
  }
  return out;
}

/** Um jovem da academia (Sub-21 ou Sub-18) que já serve de alternativa nesta posição. */
export function jovemPronto(w: World, c: number, pos: Posicao, nivelTitular: number): number {
  const st = w.jogadores!;
  let m = -1;
  for (const j of w.academia?.sub21[c] ?? []) if (st.posNat[j] === IDX_POS[pos] && st.ovrNat(j) >= nivelTitular - P.jovem_margem && (m < 0 || st.ovrNat(j) > st.ovrNat(m))) m = j;
  return m;
}

/** Janeiro: quanto a posição está castigada (fadiga dos mais usados, lesões longas); 0 = nada. */
export function castigo(w: World, js: readonly number[], dia: number): number {
  const st = w.jogadores!, J = P.janeiro;
  if (!js.length) return 0;
  const f = js.map((j) => fadigaActual(st, j, dia)).sort((a, b) => b - a).slice(0, 2), media = f.reduce((a, b) => a + b, 0) / f.length;
  return (media >= J.fadiga ? J.bonus * Math.min(1, (media - J.fadiga) / 20 + 0.5) : 0) + (js.some((j) => st.indisponivelAte[j] > dia + J.lesao_dias) ? J.bonus : 0);
}

/** Pontos que um candidato perde na pontuação de necessidade de quem joga muito: lesiona-se ou recupera mal. O valor de mercado não muda. */
export function descontoCarga(w: World, j: number, jogos: number): number {
  const D = P.desconto;
  if (jogos < D.jogos) return 0;
  const st = w.jogadores!;
  return Math.min(D.max, D.por_les * Math.max(0, st.oculto(j, 'les') - D.les) + D.por_ffn * Math.max(0, D.ffn - st.atr[j * N_ATR + IDX.ffn]));
}

export interface PosicaoProfundidade { pos: Posicao; titular: number; alternativa: number; jovem: number; pronta: boolean }
/** Titular, melhor alternativa e jovem por posição da formação (ecrãs e avisos); `pronta`: a alternativa está até 6 de OVR abaixo. */
export function profundidadePorPosicao(w: World, c: number, posicoes: readonly Posicao[]): PosicaoProfundidade[] {
  const st = w.jogadores!, pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c), usados = new Set<number>(), out: PosicaoProfundidade[] = [];
  // Rendimento em cada posição com a familiaridade; os titulares escolhem-se do par (lugar, jogador) mais forte para o mais fraco.
  const val = (j: number, p: Posicao) => { const k = IDX_POS[p]; return st.ovrPos(j, k) * (st.posNat[j] === k ? 1 : TAB_FAM[st.fam[j * N_POS + k]]); };
  const melhores = (p: Posicao) => pl.filter((j) => st.fam[j * N_POS + IDX_POS[p]] >= FAMILIARIDADE.competente).sort((a, b) => val(b, p) - val(a, p) || a - b);
  const tit: number[] = posicoes.map(() => -1), pares = posicoes.flatMap((p, i) => melhores(p).slice(0, 8).map((j) => ({ i, j, v: val(j, p) + (st.posNat[j] === IDX_POS[p] ? P.natural : 0) }))).sort((a, b) => b.v - a.v || a.i - b.i || a.j - b.j);
  for (const x of pares) if (tit[x.i] < 0 && !usados.has(x.j)) { tit[x.i] = x.j; usados.add(x.j); }
  posicoes.forEach((p, i) => {
    const t = tit[i], alt = melhores(p).find((x) => !usados.has(x)) ?? -1, n = t >= 0 ? val(t, p) : 0;
    if (alt >= 0) usados.add(alt);
    out.push({ pos: p, titular: t, alternativa: alt, jovem: jovemPronto(w, c, p, n), pronta: alt >= 0 && val(alt, p) >= n - P.margem });
  });
  return out;
}
