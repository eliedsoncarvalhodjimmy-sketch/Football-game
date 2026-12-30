// Descanso entre jogos (DECISIONS 268): no início de cada semana (e no fim da anterior, para os já marcados) escolhe-se o dia de cada jogo, dentro dos dias que a
// sua ranhura permite, para que cada equipa tenha pelo menos DESCANSO.minimo_dias dias sem jogo desde o jogo anterior
// e antes do seguinte já marcado, e de preferência DESCANSO.ideal_dias. Sem conflito, fica o dia sorteado no
// calendário. Determinístico: só depende dos jogos e dos dias já jogados.
import { CALENDARIO, DESCANSO } from '../../config/calendario.ts';
import { foraDaJanela } from '../../config/competicoesSelecoes.ts';
import type { JogoR } from '../competitions/base.ts';

/** Dias (0 = segunda) em que o jogo pode ser marcado; null = dia fixo (finais em campo neutro, dias especiais). */
export function diasPermitidos(j: JogoR, continentais: ReadonlySet<string>): readonly number[] | null {
  // Finais em campo neutro: as continentais e as de fim-de-semana ficam no dia marcado; as das taças a meio da semana
  // podem passar de terça para quarta.
  if (j.neutro && (continentais.has(j.comp) || j.ranhura !== 'meio')) return null;
  let dias: readonly number[] | undefined;
  if (continentais.has(j.comp)) {
    const base = j.comp.replace(/_(pe|ko)$/, '');
    dias = CALENDARIO.dias.continental[j.comp] ?? CALENDARIO.dias.continental[base];
  } else dias = j.ranhura === 'fds' ? CALENDARIO.dias.fds : CALENDARIO.dias.meio;
  if (!dias || !dias.includes(j.dia)) return null;
  // Janela FIFA que acaba a meio da semana (terça): só os dias seguintes.
  return j.ranhura === 'meio' && !continentais.has(j.comp) ? foraDaJanela(j.semana, dias) : dias;
}

/**
 * Reescolhe o dia dos jogos `jogos` (todos da semana `semana`). `ultimo`: último dia absoluto jogado por clube.
 * `seguintes`: jogos já marcados nas semanas a seguir (só para ver quando a equipa volta a jogar).
 */
export function ajustarDescanso(jogos: JogoR[], semana: number, base: number, ultimo: ReadonlyMap<number, number>, seguintes: JogoR[], continentais: ReadonlySet<string>) {
  const minGap = DESCANSO.minimo_dias + 1, idealGap = DESCANSO.ideal_dias + 1;
  const abs = (j: JogoR, d = j.dia) => base + j.semana * 7 + d;
  const perm = new Map<JogoR, readonly number[] | null>();
  for (const j of [...jogos, ...seguintes]) perm.set(j, diasPermitidos(j, continentais));
  const ultimoDia = (j: JogoR) => { const p = perm.get(j); return abs(j, p ? Math.max(...p) : j.dia); };
  const primeiroDia = (j: JogoR) => { const p = perm.get(j); return abs(j, p ? Math.min(...p) : j.dia); };
  const prev = new Map(ultimo);
  // Os jogos já marcados a seguir, por clube (com o último dia possível de cada um).
  const aSeguir = new Map<number, { dia: number; ate: number }[]>();
  for (const x of seguintes) { const y = { dia: abs(x), ate: ultimoDia(x) }; for (const c of [x.casa, x.fora]) { const l = aSeguir.get(c); if (l) l.push(y); else aSeguir.set(c, [y]); } }
  // Por ordem cronológica: o meio da semana antes do fim-de-semana.
  const ordem = [...jogos].sort((a, b) => primeiroDia(a) - primeiroDia(b) || a.dia - b.dia);
  const porFazer = new Set(ordem);
  for (const j of ordem) {
    porFazer.delete(j);
    const p = perm.get(j);
    if (p && p.length === 1) j.dia = p[0];
    else if (p && p.length > 1) {
      // Próximo jogo de cada equipa: o mais cedo dos que ainda faltam esta semana e dos já marcados a seguir.
      const prox = (c: number) => {
        let m = Infinity;
        for (const x of porFazer) if (x.casa === c || x.fora === c) m = Math.min(m, ultimoDia(x));
        const hoje = abs(j);
        for (const x of aSeguir.get(c) ?? []) if (x.dia > hoje) m = Math.min(m, x.ate);
        return m;
      };
      const pc = [prev.get(j.casa) ?? -Infinity, prev.get(j.fora) ?? -Infinity];
      const nc = [prox(j.casa), prox(j.fora)];
      let melhor = j.dia, nota = -Infinity;
      for (const d of p) {
        const a = abs(j, d);
        const gap = Math.min(a - pc[0], a - pc[1], nc[0] - a, nc[1] - a);
        const n = (gap >= minGap ? 1000 : gap * 10) + Math.min(gap, idealGap) * 10 + (d === j.dia ? 1 : 0);
        if (n > nota) { nota = n; melhor = d; }
      }
      j.dia = melhor;
    }
    const a = abs(j);
    prev.set(j.casa, a); prev.set(j.fora, a);
  }
}
