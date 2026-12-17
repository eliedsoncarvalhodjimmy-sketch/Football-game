// Rescisão pelo utilizador (17/12/2026): menu «Acções» da ficha. O clube paga o salário até ao fim do contrato
// (NEG_RESCISAO.fraccao_salario) e o jogador fica livre; não se rescinde um jogador emprestado ao clube.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';

describe('rescisão pelo utilizador', () => {
  it('cobra a indemnização, liberta o jogador e recusa emprestados', async () => {
    const w = await mundo();
    const c = w.ligaPorId('POR1').clubes[0];
    w.motor!.definirClubeUtilizador(c);
    const dia = new Simulador(w).segunda;
    const m = w.mercado!, st = w.jogadores!, cl = w.economia!.clubes;
    m.util = new MercadoUtilizador(w, m, c);
    const u = m.util;
    const j = m.plantel(c).filter((x) => !m.contratos.emprestimo.has(x) && st.fimContrato[x] > dia + 365)[0];
    const custo = u.custoRescisao(j, dia);
    expect(custo).toBeGreaterThan(st.salario[j] * 0.99);
    expect(vistaJogador(w, j, dia, c).mercado?.rescisao).toEqual({ custo, impedimento: null });
    const caixa = cl.caixa[c];
    u.rescindir(j, dia);
    expect(cl.caixa[c]).toBeCloseTo(caixa - custo, 0);
    expect(st.clube[j]).toBe(-3); // livre
    expect(w.plantel[c]).not.toContain(j);
    expect(m.plantel(c)).not.toContain(j);
    // Emprestado ao clube: não se rescinde.
    const k = m.plantel(c).find((x) => x !== j)!;
    m.contratos.emprestimo.set(k, { dono: w.ligaPorId('POR1').clubes[1] } as never);
    expect(u.impedimentoRescisao(k)).toMatch(/emprestado/);
    expect(() => u.rescindir(k, dia)).toThrow();
    m.contratos.emprestimo.delete(k);
  }, 120000);
});
