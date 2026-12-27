// O staff no balneário (Prompt 31, 4.4): a gestão de pessoas do treinador abranda (ou acelera) as quedas de moral, a
// motivação apressa a recuperação e a autoridade segura as estrelas. Mexe na moral do Prompt 19; não há outro sistema.
// Sorteios estáveis (por jogador e dia), para o mesmo passado dar sempre o mesmo futuro.
import { BALNEARIO_STAFF as BS } from '../config/staffEfeitos.ts';
import { hash32 } from '../core/rng.ts';
import { eArea } from './efeitos.ts';
import type { World } from '../engine/world.ts';

const sorte = (...k: (number | string)[]) => hash32('staff-balneario', ...k) / 4294967296;

/** Estrela do plantel: OVR muito acima da média dos colegas. */
export function estrelaDoPlantel(w: World, c: number): number {
  const st = w.jogadores!, pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
  if (pl.length < 11) return -1;
  const m = pl.reduce((s, j) => s + st.ovrNat(j), 0) / pl.length, top = pl.reduce((a, b) => (st.ovrNat(b) > st.ovrNat(a) ? b : a));
  return st.ovrNat(top) >= m + BS.contesta.ovr_acima ? top : -1;
}

/** Pontos de moral que caem mesmo, de `pontos` (positivos), com a gestão do treinador (±10%, em média). */
export function quedaMoral(w: World, c: number, j: number, pontos: number, dia: number): number {
  if (pontos <= 0) return 0;
  const v = pontos * (1 - BS.queda * eArea(w, c, 'gestao')), n = Math.floor(v);
  return n + (sorte(j, dia, pontos) < v - n ? 1 : 0);
}
/** Desconto (ou agravamento) do descontentamento que sobe. */
export const subidaDescontente = (w: World, c: number, x: number) => (x > 0 ? Math.round(x * (1 - BS.queda * eArea(w, c, 'gestao'))) : x);

/** Conversa difícil: um bom gestor às vezes resolve metade do problema; um mau agrava-o. */
export function conversa(w: World, c: number, j: number, dia: number): number {
  const e = eArea(w, c, 'gestao');
  return sorte('conversa', j, dia) < BS.conversa * Math.abs(e) ? (e > 0 ? 0.5 : 1.5) : 1;
}

/** Passo mensal da moral de volta ao normal (`dif`: referência − moral): a motivação apressa as subidas. */
export function passoRecuperacao(w: World, c: number, j: number, dif: number, dia: number): number {
  if (Math.abs(dif) < 2) return 0;
  if (dif < 0) return -1;
  const e = eArea(w, c, 'motivacao'), s = sorte('recupera', j, dia) < BS.recuperacao * Math.abs(e);
  return s ? (e > 0 ? 2 : 0) : 1;
}

/** Autoridade no mês: um treinador sem ela pode ser contestado pela estrela; um autoritário sem gestão desgasta o grupo ao
 *  fim de duas épocas. Devolve o que se passou (o clube do utilizador avisa). */
export function autoridadeMes(w: World, c: number, dia: number): { tipo: 'contesta' | 'desgaste'; j: number } | null {
  const t = w.motor?.treinadores[c], st = w.jogadores!;
  if (!t || w.fichas.linha(t.id) < 0) return null;
  const i = w.fichas.linha(t.id), aut = w.fichas.a(i, 'autoridade'), ges = w.fichas.a(i, 'gestao'), C = BS.contesta, D = BS.desgaste;
  if (aut < C.autoridade) {
    const j = estrelaDoPlantel(w, c);
    if (j < 0 || sorte('contesta', c, dia) >= C.prob_mes) return null;
    st.moral[j] = Math.max(1, st.moral[j] + C.moral);
    return { tipo: 'contesta', j };
  }
  const u = t.carreira?.[t.carreira.length - 1], desde = u?.clube === c ? u.desde : dia;
  if (aut < D.autoridade || ges > D.gestao || dia - desde < D.dias) return null;
  for (const j of w.plantel[c] ?? []) if (st.clube[j] === c && sorte('desgaste', j, dia) < D.prob_mes) st.moral[j] = Math.max(1, st.moral[j] + D.moral);
  return { tipo: 'desgaste', j: -1 };
}
