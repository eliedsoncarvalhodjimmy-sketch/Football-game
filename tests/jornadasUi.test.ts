// Pedido do utilizador (28/12/2026): o Calendário das Competições mostra todos os jogos da jornada, passados e futuros.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { vistaCompeticoes } from '../src/jogo/vistasA4.ts';
import { htmlCompeticoes, type UiComp } from '../src/ui/ecrasA4.ts';

const ui = (x: Partial<UiComp> = {}): UiComp => ({ comp: '', tab: 'Calendário', premio: '', pesq: '', aberto: false, ...x });

describe('calendário por jornada', async () => {
  const w = await mundo(2026);
  const sim = new Simulador(w), t = sim.temporada;
  const liga = w.ligas.findIndex((l) => l.regras.id === 'POR1'), c = w.liga.findIndex((l) => l === liga);
  const ver = (id: string) => vistaCompeticoes(w, c, t, sim.historico, id);
  while (t.semana < 14) sim.simularSemana();
  const antes = JSON.stringify([t.semana, t.jogos.length]);
  const meio = ver('POR1'), ucl = ver('UCL');
  const intacto = JSON.stringify([t.semana, t.jogos.length]) === antes;
  sim.simularEpoca();
  const fim = ver('POR1'), uclFim = ver('UCL'), taca = ver('POR-TDP');

  it('a liga tem todas as jornadas, cada clube uma vez em cada uma, e não muda o estado', () => {
    const n = meio.tabela!.length;
    expect(intacto).toBe(true);
    expect(meio.jornadas.jornadas.map((j) => j.nome)).toEqual(Array.from({ length: 2 * (n - 1) }, (_, k) => `${k + 1}.ª jornada`));
    for (const j of meio.jornadas.jornadas) {
      expect(new Set(j.jogos.flatMap((x) => [x.casa, x.fora])).size).toBe(n);
      expect(j.jogos.filter((x) => x.meu).length).toBe(1);
    }
  });

  it('passadas com resultado, futuras sem; abre na do próximo jogo', () => {
    const { jornadas, actual } = meio.jornadas;
    expect(actual).toBeGreaterThan(0);
    expect(jornadas[actual].jogos.some((x) => !x.r)).toBe(true);
    expect(jornadas[0].estado).toBe('jogada');
    expect(jornadas[0].jogos.every((x) => x.r)).toBe(true);
    expect(jornadas.at(-1)!.estado).toBe('por_jogar');
    // Os resultados são os da tabela.
    const golos = jornadas.flatMap((j) => j.jogos).reduce((a, x) => a + (x.r ? x.r[0] + x.r[1] : 0), 0);
    expect(golos).toBe(meio.tabela!.reduce((a, x) => a + x.gm, 0));
    expect(fim.jornadas.actual).toBe(fim.jornadas.jornadas.length - 1);
    expect(fim.jornadas.jornadas.every((j) => j.estado === 'jogada')).toBe(true);
  });

  it('europeias: jornadas da fase de liga e depois cada mão das eliminatórias, com o agregado; taças por ronda', () => {
    expect(ucl.jornadas.jornadas.map((j) => j.nome)).toEqual(Array.from({ length: 8 }, (_, k) => `${k + 1}.ª jornada`));
    const F = (n: string) => [`${n} · 1.ª mão`, `${n} · 2.ª mão`];
    expect(uclFim.jornadas.jornadas.slice(8).map((j) => j.nome)).toEqual([...F('Play-off'), ...F('Oitavos-de-final'), ...F('Quartos-de-final'), ...F('Meias-finais'), 'Final']);
    expect(uclFim.jornadas.jornadas[9].jogos.every((x) => x.nota.startsWith('agr. '))).toBe(true);
    expect(taca.jornadas.jornadas.at(-1)!.nome).toBe('Final');
  });

  it('ecrã: jornada escolhida, setas, resultado ou VS, e a vista só do clube', () => {
    const js = meio.jornadas.jornadas, a = meio.jornadas.actual, n = js[0].jogos.length;
    const h = htmlCompeticoes(meio, ui({ jornada: js[0].id }));
    expect(h.match(/class="jor-jogo/g)).toHaveLength(n);
    expect(h.match(/class="num">\d+–\d+</g)).toHaveLength(n);
    expect(h).toContain('disabled aria-label="Jornada anterior"');
    expect(h).toContain(`data-jornada="${js[1].id}"`);
    const u = htmlCompeticoes(meio, ui({ jornada: js.at(-1)!.id }));
    expect(u.match(/jor-vs/g)).toHaveLength(n);
    expect(htmlCompeticoes(meio, ui({ jornada: 'outra' }))).toContain(`value="${js[a].id}" selected`);
    expect(htmlCompeticoes(meio, ui({ calVista: 'clube' }))).toContain('Jogos do teu clube');
  });
});
