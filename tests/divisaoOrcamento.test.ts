import { afterEach, describe, expect, it } from 'vitest';
import { UI_DIVISAO, fixarLado, htmlDivisao, lerValorOrc, mexerLado, passosDe, textoCampo } from '../src/ui/divisaoOrcamento.ts';
import { DIVISAO_ORCAMENTO } from '../src/config/divisaoOrcamento.ts';

afterEach(() => { UI_DIVISAO.passo = DIVISAO_ORCAMENTO.passo_inicial; });

describe('Dividir o orçamento de transferências e salários', () => {
  it('lê milhões, milhares e euros por extenso', () => {
    for (const [t, v] of [['12,5', 12.5e6], ['12.5', 12.5e6], ['0,35', 350e3], ['800 mil', 800e3], ['12.500.000', 12.5e6], ['12500000', 12.5e6], ['20 M€', 20e6], ['0', 0]] as const) expect(lerValorOrc(t), t).toBe(v);
    for (const t of ['', ',', 'abc', '-3']) expect(lerValorOrc(t), t).toBeNull();
  });
  it('os dois lados somam sempre o total e ficam entre 0 e o total', () => {
    const total = 79_184_313;
    expect(fixarLado('transferencias', 20e6, total)).toBe(20e6);
    expect(fixarLado('salarios', 24.4e6, total)).toBe(total - 24.4e6);
    expect(fixarLado('transferencias', 500e6, total)).toBe(total);
    expect(fixarLado('salarios', 500e6, total)).toBe(0);
    expect(mexerLado('transferencias', 1, 0, total)).toBe(1e6);
    expect(mexerLado('salarios', 1, 3e6, total)).toBe(2e6);
    expect(mexerLado('transferencias', -1, 4e5, total)).toBe(0);
    UI_DIVISAO.passo = 0;
    expect(mexerLado('transferencias', 1, 2e6, total)).toBe(2.1e6);
    for (const t of [1e6, 1e7, 1e9]) expect(passosDe(t)).toHaveLength(3);
  });
  it('mostra a folga, avisa abaixo da massa salarial e só oferece Aplicar quando muda', () => {
    const d = { transferencias: 0, salarios: 79.2e6, massa: 24.4e6 };
    const h = htmlDivisao(d, null);
    expect(h).not.toContain('type="range"');
    expect(h).toContain('folga de 54,8 M€');
    expect(h).toContain('class="div-fim" hidden');
    const m = htmlDivisao(d, 60e6);
    expect(m).toContain('Atenção'); expect(m).not.toContain('hidden');
    expect(m).toContain(`value="${textoCampo(19.2e6)}"`);
  });
});
