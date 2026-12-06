// DECISIONS 268: pelo menos DESCANSO.minimo_dias de descanso entre dois jogos de uma equipa (ideal DESCANSO.ideal_dias).
import { describe, it, expect } from 'vitest';
import { ajustarDescanso, diasPermitidos } from '../src/engine/calendar/descanso.ts';
import { CALENDARIO, DESCANSO } from '../src/config/calendario.ts';
import type { JogoR } from '../src/engine/competitions/base.ts';

const jogo = (casa: number, fora: number, semana: number, dia: number, ranhura: 'fds' | 'meio', comp = 'L1'): JogoR =>
  ({ casa, fora, semana, dia, ranhura, comp } as unknown as JogoR);
const sem = new Set<string>();

describe('descanso entre jogos', () => {
  it('jogo de fim-de-semana a seguir a uma quinta passa para domingo', () => {
    const j = jogo(1, 2, 0, CALENDARIO.dias.fds[0], 'fds');
    ajustarDescanso([j], 0, 0, new Map([[1, 3]]), [], sem); // a equipa 1 jogou na quinta (dia 3)
    expect(j.dia - 3 - 1).toBeGreaterThanOrEqual(DESCANSO.minimo_dias);
  });

  it('jogo de meio da semana antes de um sábado já marcado passa para terça', () => {
    const meio = jogo(1, 2, 0, CALENDARIO.dias.meio[1], 'meio'); // quarta
    const fds = jogo(1, 3, 0, CALENDARIO.dias.fds[0], 'fds'); // sábado
    ajustarDescanso([meio, fds], 0, 0, new Map(), [], sem);
    expect(fds.dia - meio.dia - 1).toBeGreaterThanOrEqual(DESCANSO.minimo_dias);
  });

  it('procura o descanso ideal e, sem conflito, mantém o dia sorteado', () => {
    const j = jogo(1, 2, 1, CALENDARIO.dias.fds[0], 'fds');
    ajustarDescanso([j], 1, 0, new Map([[1, 2]]), [], sem); // jogou na quarta da semana 0 → sábado já dá 10 dias
    expect(j.dia).toBe(CALENDARIO.dias.fds[0]);
    const k = jogo(1, 2, 1, CALENDARIO.dias.fds[0], 'fds');
    ajustarDescanso([k], 1, 0, new Map([[1, 7 + 2]]), [], sem); // jogou na quarta (dia 9): sábado = 2 dias de descanso (mínimo), domingo = 3 (ideal)
    expect(k.dia).toBe(CALENDARIO.dias.fds[1]);
  });

  it('finais em campo neutro de fim-de-semana ficam no dia marcado', () => {
    const f = { ...jogo(1, 2, 0, CALENDARIO.dias.fds[0], 'fds'), neutro: true } as JogoR;
    expect(diasPermitidos(f, sem)).toBeNull();
  });

  it('é determinístico', () => {
    const fazer = () => { const a = [jogo(1, 2, 0, 2, 'meio'), jogo(1, 3, 0, 5, 'fds'), jogo(2, 4, 0, 6, 'fds')]; ajustarDescanso(a, 0, 0, new Map([[4, -3]]), [], sem); return a.map((x) => x.dia); };
    expect(fazer()).toEqual(fazer());
  });
});
