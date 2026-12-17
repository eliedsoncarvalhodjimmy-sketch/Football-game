// Sorteios das provas continentais (17/12/2026): cada eliminatória é sorteada logo a seguir ao último jogo da ronda
// anterior, e a fase de liga logo a seguir ao play-off de acesso (SORTEIOS), não na semana da 1.ª mão.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { FaseLigaUEFA } from '../src/engine/competitions/leaguePhase.ts';
import { CALENDARIO } from '../src/config/calendario.ts';

describe('Sorteios continentais', () => {
  it('fase de liga, play-off e oitavos da UCL ficam marcados antes da semana da 1.ª mão', async () => {
    const w = await mundo();
    const sim = new Simulador(w);
    const t = sim.temporadas.get('ago_mai')!;
    const c = CALENDARIO.modelos.ago_mai.continentais;
    // Play-off de acesso: marcado na 1.ª semana da época.
    sim.simularSemana();
    const po = t.acesso.get('UCL_PO')!;
    expect(po.jogosPrevistos(c.acesso[0]).length).toBeGreaterThan(0);
    // Fase de liga: sorteada na semana do fim do play-off de acesso.
    while (t.semana <= c.acesso[1]) sim.simularSemana();
    const ucl = t.continentais.get('UCL') as FaseLigaUEFA;
    expect(ucl).toBeDefined();
    expect(t.semana).toBe(c.acesso[1] + 1);
    // Play-off de eliminatórias: sorteado na semana da última jornada da fase de liga.
    while (t.semana <= c.fase_liga[c.fase_liga.length - 1]) sim.simularSemana();
    expect(ucl.playoff.jogosPrevistos(c.playoff[0]).length).toBe(8);
    expect(ucl.playoff.jogosPrevistos(c.playoff[1]).length).toBe(8);
    expect(t.semana).toBeLessThan(c.playoff[0]);
    // Oitavos: sorteados na semana da 2.ª mão do play-off.
    while (t.semana <= c.playoff[1]) sim.simularSemana();
    expect(ucl.final.jogosPrevistos(c.oitavos[0]).length).toBe(8);
    expect(t.semana).toBeLessThan(c.oitavos[0]);
  }, 900_000);
});
