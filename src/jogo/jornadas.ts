// Calendário de uma competição por jornada (28/12/2026): todos os jogos, jogados e por jogar, agrupados por jornada da liga
// ou por fase e mão nas eliminatórias. Só leitura: nada aqui muda o estado do motor.
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { Competicao, JogoR } from '../engine/competitions/base.ts';
import { CALENDARIO } from '../config/calendario.ts';

export interface JogoJornada { dia: number; data: string; casa: number; fora: number; r: [number, number] | null; nota: string; meu: boolean; /** Público (Prompt 35). */ pub?: [number, number] }
export interface VistaJornadas {
  /** Clubes citados nos jogos (os jogos guardam só o índice, para a vista ficar leve). */
  clubes: { id: string; nome: string; cores: [string, string] }[];
  jornadas: { id: string; nome: string; datas: string; estado: 'jogada' | 'a_decorrer' | 'por_jogar'; jogos: JogoJornada[] }[];
  /** Jornada em que abre: a do próximo jogo da competição (ou a última, se já acabou). */
  actual: number;
}

/** `nomeRonda` devolve o nome da fase a eliminar, ou '' se o jogo é de uma jornada (liga, fase de liga ou grupos). */
export function vistaJornadas(w: World, t: Temporada | null, comp: Competicao | undefined, c: number, data: (dia: number) => string, nomeRonda: (sub: string, ronda: number, jogos: number) => string): VistaJornadas {
  const v: VistaJornadas = { clubes: [], jornadas: [], actual: 0 };
  if (!t || !comp) return v;
  const ids = new Set([comp.id, `${comp.id}_pe`, `${comp.id}_ko`]);
  const lista = new Set<JogoR>(t.jogos.filter((j) => ids.has(j.comp)));
  for (let s = t.semana; s <= CALENDARIO.semanas_por_epoca; s++) for (const j of comp.jogosPrevistos?.(s) ?? []) if (!j.r && ids.has(j.comp)) lista.add(j);
  const dia = (j: JogoR) => j.diaAbs ?? t.base + j.semana * 7 + j.dia;
  const mao = (j: JogoR) => (j.ida ? 2 : 1);
  const grupos = new Map<string, JogoR[]>();
  for (const j of lista) {
    const k = `${j.comp}:${j.ronda}:${mao(j)}`;
    const g = grupos.get(k);
    if (g) g.push(j); else grupos.set(k, [j]);
  }
  const ordemSub = (j: JogoR) => (j.comp.endsWith('_ko') ? 2 : j.comp.endsWith('_pe') ? 1 : 0);
  const ordenados = [...grupos.entries()].sort(([, [a]], [, [b]]) => ordemSub(a) - ordemSub(b) || a.ronda - b.ronda || mao(a) - mao(b));
  const indice = new Map<number, number>();
  const clube = (k: number) => {
    if (!indice.has(k)) { indice.set(k, v.clubes.length); v.clubes.push({ id: w.clubes[k].id, nome: w.clubes[k].nome, cores: w.clubes[k].cores }); }
    return indice.get(k)!;
  };
  let proximo = Infinity;
  v.actual = Math.max(0, ordenados.length - 1);
  ordenados.forEach(([id, l], i) => {
    l.sort((a, b) => dia(a) - dia(b) || w.reputacao[b.casa] - w.reputacao[a.casa]);
    const fase = nomeRonda(l[0].comp, l[0].ronda, l.length), duas = !!fase && (!!l[0].ida || !l[0].decisivo);
    const de = data(dia(l[0])), ate = data(dia(l[l.length - 1])), feitos = l.filter((j) => j.r).length;
    for (const j of l) if (!j.r && dia(j) < proximo) { proximo = dia(j); v.actual = i; }
    v.jornadas.push({ id, nome: fase ? `${fase}${duas ? ` · ${mao(l[0])}.ª mão` : ''}` : `${l[0].ronda}.ª jornada`, datas: de === ate ? de : `${de} – ${ate}`,
      estado: feitos === l.length ? 'jogada' : feitos ? 'a_decorrer' : 'por_jogar',
      jogos: l.map((j) => {
        const n: string[] = [];
        if (j.r && j.ida?.r) n.push(`agr. ${j.r.gc + j.ida.r.gf}–${j.r.gf + j.ida.r.gc}`);
        if (j.r?.pen) n.push(`${j.r.pen[0]}–${j.r.pen[1]} g.p.`); else if (j.r?.prol) n.push('a.p.');
        return { dia: dia(j), data: data(dia(j)), casa: clube(j.casa), fora: clube(j.fora), r: j.r ? [j.r.gc, j.r.gf] : null, nota: n.join(' · '), meu: j.casa === c || j.fora === c, ...(j.r && j.pub ? { pub: j.pub } : {}) };
      }) });
  });
  return v;
}
