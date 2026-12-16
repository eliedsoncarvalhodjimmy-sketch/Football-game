// Tecto do salário fixo por liga (17/12/2026, o utilizador: "põe o tecto de 3M por jogador na AFR1"): ninguém nos
// clubes da AFR1 ganha mais do que o tecto, nem no arranque, nem no salário de mercado (pedidos e contratos novos).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { SALARIO } from '../src/config/economia.ts';
import { tectoSalario } from '../src/economia/contratos.ts';

describe('tecto salarial por liga', () => {
  it('AFR1: salários e salário de mercado até 3 M€; as outras ligas sem tecto', async () => {
    const s = new Sessao(fontePacotes());
    await s.novoMundo(2026);
    const w = s.w!, st = w.jogadores!, m = w.mercado!, dia = s.hoje;
    expect(SALARIO.tecto_liga.AFR1).toBe(3_000_000);
    const l = w.ligas.findIndex((x) => x.regras.id === 'AFR1');
    expect(l).toBeGreaterThanOrEqual(0);
    let max = 0;
    for (const c of w.ligas[l].clubes) {
      expect(tectoSalario(w, c)).toBe(3_000_000);
      for (const j of m.plantel(c)) {
        max = Math.max(max, st.salario[j]);
        expect(st.salario[j]).toBeLessThanOrEqual(3_000_000);
        expect(m.salarioMercado(j, c, dia)).toBeLessThanOrEqual(3_000_000);
      }
    }
    console.log(`AFR1: salário máximo ${(max / 1e6).toFixed(2)} M€`);
    // O melhor jogador do mundo, se fosse para a AFR1, também ficava no tecto.
    const melhor = [...Array(st.n).keys()].filter((j) => st.clube[j] >= 0).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
    expect(m.salarioMercado(melhor, w.ligas[l].clubes[0], dia)).toBeLessThanOrEqual(3_000_000);
    expect(tectoSalario(w, w.ligaPorId('ENG1').clubes[0])).toBe(Infinity);
  }, 120_000);
});
