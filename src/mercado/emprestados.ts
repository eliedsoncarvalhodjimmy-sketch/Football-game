// Emprestados (17/12/2026): como estão a jogar os jogadores emprestados (relatório mensal do adjunto e separador do
// plantel). Só lê o mundo.
import type { World } from '../engine/world.ts';
import { EMPRESTIMOS } from '../config/contratosJogador.ts';

export interface EstadoEmprestado {
  j: number; clube: number; ate: number; jogos: number; minutos: number; golos: number; assist: number; lesoes: number;
  /** Dias que ainda faltam da lesão actual (0 = apto). */
  lesaoDias: number; ovr: number; ovr0: number; salarioReceptor: number; opcao: number; obrigacao: boolean;
}

/** Estatísticas da época actual de j, para a base de um empréstimo. */
export function baseEmprestimo(w: World, j: number): number[] {
  const st = w.jogadores!;
  return [st.eJogos[j], st.eMinutos[j], st.eGolos[j], st.eAssist[j], st.eLesoes[j]];
}

/** Os jogadores do clube `dono` emprestados a outros clubes, com o que fizeram desde que saíram. */
export function emprestadosDe(w: World, dono: number, dia: number): EstadoEmprestado[] {
  const m = w.mercado, st = w.jogadores;
  if (!m || !st) return [];
  const out: EstadoEmprestado[] = [];
  for (const [j, em] of m.contratos.emprestimo) {
    if (em.dono !== dono) continue;
    const b = em.base ?? [0, 0, 0, 0, 0];
    out.push({
      j, clube: st.clube[j], ate: em.ate,
      jogos: Math.max(0, st.eJogos[j] - b[0]), minutos: Math.max(0, st.eMinutos[j] - b[1]), golos: Math.max(0, st.eGolos[j] - b[2]),
      assist: Math.max(0, st.eAssist[j] - b[3]), lesoes: Math.max(0, st.eLesoes[j] - b[4]),
      lesaoDias: Math.max(0, st.indisponivelAte[j] - dia), ovr: st.ovrNat(j), ovr0: em.ovr0 ?? st.ovrNat(j),
      salarioReceptor: em.salarioReceptor, opcao: em.opcao, obrigacao: em.obrigacao,
    });
  }
  return out.sort((a, b) => b.ovr - a.ovr);
}

/** Lesão grave: pode ser devolvido ao dono. */
export function lesaoGrave(w: World, j: number, dia: number): boolean {
  return w.jogadores!.indisponivelAte[j] - dia >= EMPRESTIMOS.devolucao_lesao_dias;
}
