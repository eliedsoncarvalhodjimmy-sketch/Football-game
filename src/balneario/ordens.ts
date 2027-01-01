// Ordens do presidente ao treinador (01/01/2027): ao contrário dos pedidos, cumprem-se sempre. «Equipa mais forte» (o melhor onze por OVR),
// «rotação» (5 a 6 alterações ao onze habitual, com os principais titulares a descansar) e minutos constantes aos jovens da academia (esta
// última cumpre-se em apostas.ts). Só leitura, sem sorteios, só no clube do utilizador e só em jogos oficiais.
import { ORIENTACOES } from '../config/balneario.ts';
import { FAMILIARIDADE, IDX_POS, N_POS, POSICOES } from '../config/papeis.ts';
import { ROTACAO } from '../config/rotacao.ts';
import { cargaEm } from '../match/carga.ts';
import { sector } from '../match/criterio.ts';
import { orientacoesActivas } from './orientacoes.ts';
import type { OrientacaoDada } from '../match/motorMundo.ts';
import type { World } from '../engine/world.ts';

const R = ORIENTACOES.ordem.rodar, GR = IDX_POS.GR;

export interface Rotacao { /** Titulares habituais que hoje descansam. */ descansam: number[]; /** Os outros do onze habitual continuam. */ mantem: number[] }

/** Jogos oficiais do clube antes de hoje (o de hoje já pode estar registado). */
const jogosAntes = (w: World, dia: number) => (w.carga?.jogos ?? []).filter((g) => g.dia < dia);

/** O onze habitual: quem mais vezes começou nos últimos jogos (um guarda-redes); sem jogos que cheguem, os de melhor OVR em cada sector. */
export function onzeHabitual(w: World, c: number, dia: number, cand: readonly number[]): number[] {
  const st = w.jogadores!, js = jogosAntes(w, dia).slice(-R.jogos), n = new Map<number, number>();
  if (js.length >= R.jogos_minimos) for (const g of js) for (const j of g.onze) if (st.clube[j] === c) n.set(j, (n.get(j) ?? 0) + 1);
  const ord = [...(n.size >= 11 ? n.keys() : cand)].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0) || st.ovrNat(b) - st.ovrNat(a) || a - b);
  const gr = ord.find((j) => st.posNat[j] === GR);
  return [...(gr === undefined ? [] : [gr]), ...ord.filter((j) => st.posNat[j] !== GR)].slice(0, 11);
}

/** Onze a partir do qual se contam as alterações: o habitual no primeiro jogo; se a ordem continua, o último, para os que descansaram voltarem. */
function onzeBase(w: World, c: number, dia: number, cand: readonly number[], emCurso: boolean): number[] {
  const ult = emCurso ? jogosAntes(w, dia).at(-1)?.onze : undefined;
  return ult ? [...ult] : onzeHabitual(w, c, dia, cand);
}

/** Quem descansa hoje. Quem não pode jogar já conta como alteração; cada um só descansa se houver quem jogue no lugar dele. `certos`: quem o
 *  treinador já decidiu pôr de início (jovens e jogadores pedidos). */
export function rotacaoOrdenada(w: World, c: number, dia: number, cand: readonly number[], imp: number, certos: readonly number[], emCurso: boolean): Rotacao {
  const st = w.jogadores!, base = onzeBase(w, c, dia, cand, emCurso), pode = new Set(cand), ult = jogosAntes(w, dia).slice(-R.seguidos.jogos);
  const ficam = base.filter((j) => pode.has(j));
  let n = (imp > ROTACAO.sempre ? R.alteracoes.grande : R.alteracoes.normal) - (base.length - ficam.length);
  // Descansam primeiro os principais: os melhores, os mais cansados e os que têm jogado sempre.
  const valor = (j: number) => st.ovrNat(j) + R.cansaco * (100 - cargaEm(st, j, dia).c) + R.seguidos.peso * ult.filter((g) => g.onze.includes(j)).length;
  const fila = ficam.filter((j) => st.posNat[j] !== GR && !certos.includes(j)).map((j) => [j, valor(j)] as const).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([j]) => j);
  const livres = new Set(cand.filter((j) => !base.includes(j) && st.posNat[j] !== GR)), descansam: number[] = [];
  const serve = (k: number, j: number, largo: boolean) => st.posNat[k] === st.posNat[j] || st.fam[k * N_POS + st.posNat[j]] >= FAMILIARIDADE.competente || (largo && sector(POSICOES[st.posNat[k]]) === sector(POSICOES[st.posNat[j]]));
  const troca = (j: number, quem: readonly number[], largo: boolean) => {
    const k = quem.filter((x) => livres.has(x) && serve(x, j, largo)).sort((a, b) => st.ovrPos(b, st.posNat[j]) - st.ovrPos(a, st.posNat[j]) || a - b)[0];
    if (k === undefined || descansam.includes(j)) return;
    livres.delete(k); descansam.push(j); n--;
  };
  // Primeiro os lugares de quem entra de certeza; depois a mesma posição; por fim, o mesmo sector.
  for (const k of certos) { const j = fila.find((x) => !descansam.includes(x) && serve(k, x, true)); if (j !== undefined) troca(j, [k], true); }
  for (const largo of [false, true]) for (const j of fila) if (n > 0) troca(j, [...livres], largo);
  return { descansam, mantem: ficam.filter((j) => !descansam.includes(j)) };
}

/** Ordem sobre o onze em vigor (uma de cada vez). */
export const ordemOnze = (w: World, c: number): OrientacaoDada | undefined => orientacoesActivas(w, c).find((o) => o.tipo === 'mais_forte' || o.tipo === 'rodar');

/** Conta da ordem, para chamar antes do jogo; a função devolvida corre depois e retira as ordens que eram só para este jogo. */
export function contarOrdem(w: World, c: number, dia: number, podiam: readonly number[], titulares: readonly number[]): () => void {
  const o = ordemOnze(w, c), m = w.motor!;
  if (!o) return () => undefined;
  const base = o.tipo === 'rodar' ? onzeBase(w, c, dia, podiam, (o.jogos ?? 0) > 0) : [];
  return () => {
    o.jogos = (o.jogos ?? 0) + 1;
    if (o.tipo === 'rodar') o.alteracoes = base.filter((j) => !titulares.includes(j)).length;
    if (o.umJogo) m.orientacoes = m.orientacoes.filter((x) => x !== o);
  };
}
