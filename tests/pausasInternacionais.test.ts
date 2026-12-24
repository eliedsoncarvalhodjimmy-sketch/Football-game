// Pausas internacionais (pedido do utilizador, 21/12/2026): nas primeiras divisões não há jogos (liga, taça, play-offs,
// continentais) em dias de janela FIFA. As janelas acabam numa terça: a meio dessa semana os clubes jogam à quarta.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { JANELAS_FIFA, diasJanelaNaSemana, foraDaJanela } from '../src/config/competicoesSelecoes.ts';
import type { JogoR } from '../src/engine/competitions/base.ts';

describe('pausas internacionais', () => {
  it('a meio da semana a seguir a uma janela que acaba à terça só se joga à quarta', () => {
    for (const f of JANELAS_FIFA) {
      const fim = f.semana * 7 + f.dias - 1, s = Math.floor(fim / 7);
      if (fim % 7 === 6) continue;
      expect(diasJanelaNaSemana(s)).toContain(fim % 7);
      expect(foraDaJanela(s, [1, 2])).toEqual([1, 2].filter((d) => d > fim % 7));
    }
    expect(foraDaJanela(30, [1, 2])).toEqual([1, 2]);
  });

  it('uma época inteira: nenhum jogo de um clube de primeira divisão num dia de janela FIFA', async () => {
    const w = await mundo(), sim = new Simulador(w);
    const base = Math.floor(Date.UTC(w.epoca, 6, 1) / 864e5), b = base - ((new Date(base * 864e5).getUTCDay() + 6) % 7);
    const janela = new Set<number>();
    for (const f of JANELAS_FIFA) for (let k = 0; k < f.dias; k++) janela.add(b + f.semana * 7 + k);
    // Divisões no arranque: com a época de 51 semanas, as 51 semanas já incluem a passagem de época (subidas e descidas).
    const topo0 = new Set<number>();
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && !w.ligas[w.liga[c]].regras.jogam_nas_paragens && /1$/.test(w.ligas[w.liga[c]].regras.id)) topo0.add(c);
    const todos = new Set<JogoR>();
    for (let k = 0; k < 51; k++) { sim.simularSemana(); for (const t of sim.temporadas.values()) for (const j of t.jogos) todos.add(j); }
    expect(todos.size).toBeGreaterThan(10000);
    const topo = (c: number) => topo0.has(c);
    const maus = [...todos].filter((j) => j.diaAbs !== undefined && janela.has(j.diaAbs) && (topo(j.casa) || topo(j.fora)));
    expect(maus.map((j) => `${j.comp} ${new Date(j.diaAbs! * 864e5).toISOString().slice(0, 10)}`)).toEqual([]);
  }, 1_800_000);
});
