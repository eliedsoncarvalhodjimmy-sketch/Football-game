// Anexo E, fase 2: gestos técnicos D1–D4 (condução curta, em velocidade, controlo orientado, protecção) e R1–R4
// (remate rasteiro, colocado, passe de primeira, passe longo) com as probabilidades da tabela E5 (E6.4).
import { describe, expect, it } from 'vitest';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { pGesto, sucessoGesto, factorErro, gestoConducao, gestoRemate, ritmoConducao, pRematePasse } from '../src/engine/match2d/gestos.ts';
import { GESTOS, CONDUCAO, type IdGesto } from '../src/config/match2d/gestos.ts';
import { CAMPO_2D as C } from '../src/config/match2d/fisica.ts';

const motor = (semente: string) =>
  new Motor2D({ semente, equipas: [{ nome: 'A', formacao: '4-3-3', estilo: 'neutro', jogadores: gerarEquipa2D('a' + semente, 70, '4-3-3') }, { nome: 'B', formacao: '4-3-3', estilo: 'neutro', jogadores: gerarEquipa2D('b' + semente, 70, '4-3-3') }] });

const todos = (v: number) => ({ attrs: Object.fromEntries(['dri', 'tec', 'agi', 'vel', 'ptq', 'ant', 'for', 'equ', 'fin', 'rld', 'cmp', 'pas', 'vis'].map((k) => [k, v])) });

describe('Anexo E5/E6.4: probabilidades dos gestos', () => {
  const ids = Object.keys(GESTOS) as IdGesto[];
  for (const a of [10, 14, 18]) {
    it(`10 000 repetições por gesto com atributos ${a}: a frequência de sucesso fica a ±3 pp da tabela`, () => {
      for (const g of ids) {
        const d = GESTOS[g], soma = Object.values(d.pesos).reduce<number>((s, w) => s + (w ?? 0), 0);
        const esperado = Math.max(0.02, Math.min(0.98, d.base + soma * (a - 10) / 10));
        const p = pGesto(g, todos(a));
        expect(p).toBeCloseTo(esperado, 9);
        let ok = 0;
        for (let k = 0; k < 10000; k++) if (sucessoGesto(p, `e64|${g}|${a}|${k}`)) ok++;
        expect(Math.abs(ok / 10000 - esperado)).toBeLessThan(0.03);
      }
    });
  }

  it('limites 0,02–0,98 e modificadores (pressão, distância do passe longo)', () => {
    expect(pGesto('D1', todos(20))).toBe(0.98);
    expect(pGesto('R2', todos(1))).toBeCloseTo(0.45 - 0.38 * 0.9, 9);
    expect(pGesto('R2', todos(1), -0.5)).toBe(0.02);
    const j = todos(10) as never;
    expect(pRematePasse('R1', j, true)).toBeCloseTo(GESTOS.R1.base - 0.10, 9);
    expect(pRematePasse('R3', j, true)).toBeCloseTo(GESTOS.R3.base - 0.10, 9);
    expect(pRematePasse('R4', j, false, 60)).toBeCloseTo(GESTOS.R4.base - 0.0025 * 20, 9);
    expect(pRematePasse('R4', j, false, 30)).toBeCloseTo(GESTOS.R4.base, 9);
  });

  it('o erro de mistura mantém a média calibrada (p·k + (1 − p)·r·k = 1) e o limpo erra menos', () => {
    for (const p of [0.1, 0.45, 0.8, 0.98]) {
      expect(p * factorErro(p, true) + (1 - p) * factorErro(p, false)).toBeCloseTo(1, 9);
      expect(factorErro(p, true)).toBeLessThan(factorErro(p, false));
    }
  });
});

describe('Anexo E3: escolha do gesto', () => {
  it('condução: D1 com um adversário perto, D2 em espaço aberto; a cadência melhora com Drible e Técnica', () => {
    const m = motor('cond'), s = m.estado;
    const j = s.jogadores.find((q) => q.equipa === 0 && q.chave !== 'GR')!;
    const adv = s.jogadores.filter((q) => q.equipa === 1);
    for (const o of adv) o.p = { x: 5, y: 5 };
    j.p = { x: 50, y: 34 }; j.v = { x: 0, y: 0 };
    expect(gestoConducao(s, j)).toBe('D2');
    const o = adv.find((q) => q.chave !== 'GR')!; o.p = { x: 52.5, y: 34 };
    expect(gestoConducao(s, j)).toBe('D1');
    const bom = { ...j, attrs: { ...j.attrs, dri: 18, tec: 18 } }, mau = { ...j, attrs: { ...j.attrs, dri: 6, tec: 6 } };
    expect(ritmoConducao(bom, 'D1').periodo).toBeLessThan(ritmoConducao(mau, 'D1').periodo);
    expect(ritmoConducao(bom, 'D1').periodo).toBeGreaterThanOrEqual(CONDUCAO.d1_periodo[0]);
    expect(ritmoConducao(mau, 'D2').periodo).toBeLessThanOrEqual(CONDUCAO.d2_periodo[1]);
  });

  it('remate: colocado (R2) com o GR fora da linha da bola, rasteiro (R1) com o GR no meio ou longe da área', () => {
    const m = motor('rem'), s = m.estado;
    const j = s.jogadores.find((q) => q.equipa === 0 && q.chave !== 'GR')!;
    const gr = s.jogadores.find((q) => q.equipa === 1 && q.chave === 'GR')!;
    // A equipa 0 ataca para x = comprimento (referencial da equipa); o GR adversário na linha de golo.
    const alvo = (x: number, y: number) => (j.equipa === 0 ? { x, y } : { x: C.comprimento - x, y: C.largura - y });
    j.p = alvo(C.comprimento - 16, C.largura / 2);
    gr.p = alvo(C.comprimento - 1, C.largura / 2);
    expect(gestoRemate(s, j)).toBe('R1');
    gr.p = alvo(C.comprimento - 1, C.largura / 2 + 2.5);
    expect(gestoRemate(s, j)).toBe('R2');
    j.p = alvo(C.comprimento - 35, C.largura / 2);
    expect(gestoRemate(s, j)).toBe('R1');
  });
});

describe('Anexo E: gestos num jogo inteiro', () => {
  const m = motor('gestos');
  for (let k = 0; k < 54000; k++) m.passo();
  const ev = m.registo.filter((e) => e.tipo === 'gesto');

  it('todos os gestos aparecem, com eventos e contadores coerentes', () => {
    for (const g of ['D1', 'D2', 'D3', 'R1', 'R4'] as IdGesto[]) expect(m.gestos[g]?.n ?? 0, g).toBeGreaterThan(0);
    const n = Object.values(m.gestos).reduce((s, c) => s + c.n, 0);
    // Um evento por tentativa (OK/FALHA), mais o início de uma protecção (D4:INICIO) e o toque pesado (D1/D2:PESADO).
    for (const e of ev) expect(e.subtipo).toMatch(/^(D[1-4]|R[1-4]):(OK|FALHA|INICIO|PESADO)$/);
    expect(ev.filter((e) => /:(OK|FALHA)$/.test(e.subtipo!)).length).toBe(n);
    expect(ev.some((e) => /^D[12]:PESADO$/.test(e.subtipo!))).toBe(true);
  });

  it('as taxas de sucesso no jogo ficam perto das da tabela para jogadores medianos', () => {
    const t = (g: IdGesto) => m.gestos[g].ok / m.gestos[g].n;
    expect(t('D1')).toBeGreaterThan(0.75);
    expect(t('D2')).toBeGreaterThan(0.7);
    expect(t('D3')).toBeGreaterThan(0.55);
    expect(t('R4')).toBeGreaterThan(0.4);
    expect(t('R4')).toBeLessThan(0.9);
    expect(t('R1')).toBeGreaterThan(0.3);
    expect(t('R1')).toBeLessThan(0.85);
  });

  it('os remates de pé de bola corrida trazem o gesto (R1/R2)', () => {
    const subt = new Set(m.registo.filter((e) => e.tipo === 'remate').map((e) => e.subtipo));
    expect(subt.has('R1')).toBe(true);
  });
});
