// Senso posicional (DECISIONS 240): a linha de 4 sem bola defende alinhada e, com a bola no flanco do último terço,
// o extremo do lado contrário deixa a linha lateral e há gente na área.
import { describe, expect, it } from 'vitest';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { ancora, medidasForma } from '../src/engine/match2d/bloco.ts';
import { paraEquipa } from '../src/engine/match2d/referencial.ts';
import { reorganizarLinha, vagasArea, erroPosicionamento, avancadoLivre } from '../src/engine/match2d/linhas.ts';

const motor = (semente: string) => new Motor2D({ semente, equipas: [
  { nome: 'A', formacao: '4-3-3', estilo: 'neutro' as never, jogadores: gerarEquipa2D('a' + semente, 70, '4-3-3') },
  { nome: 'B', formacao: '4-4-2', estilo: 'neutro' as never, jogadores: gerarEquipa2D('b' + semente, 70, '4-4-2') }] });

describe('motor 2D — senso posicional', () => {
  it('sem bola, as âncoras dos 4 defesas estão à mesma altura (linha recta)', () => {
    const m = motor('p0'); const s = m.estado;
    for (const e of [0, 1] as const) {
      const eq = s.equipas[e]; eq.mistura = 0;
      const papeis = s.jogadores.filter((j) => j.equipa === e).sort((a, b) => a.lugar - b.lugar).map((j) => j.papel);
      const med = medidasForma(eq.formacao, papeis, 0);
      const xs = s.jogadores.filter((j) => j.equipa === e && /^(DD|DE|DC)/.test(j.chave)).map((j) => ancora(s, j, papeis, med).x);
      expect(xs.length).toBe(4);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.01);
    }
  });

  it('em jogo: linha defensiva organizada com desvio ≤ 2 m e, com a bola no flanco do último terço, gente na área', () => {
    const lin: number[] = [], area: number[] = [];
    for (const sem of ['p1', 'p2']) {
      const m = motor(sem);
      while (m.estado.tick < 18000) {
        m.passo(); const s = m.estado;
        if (s.tick % 10 || s.reposicao) continue;
        for (const e of [0, 1] as const) {
          const js = s.jogadores.filter((j) => j.equipa === e).map((j) => ({ c: j.chave, p: paraEquipa(e, j.p) }));
          if (s.equipas[e].fase === 'DEF_ORGANIZADA') {
            const xs = js.filter((j) => /^(DD|DE|DC)/.test(j.c)).map((j) => j.p.x), mx = xs.reduce((a, x) => a + x, 0) / xs.length;
            lin.push(Math.sqrt(xs.reduce((a, x) => a + (x - mx) ** 2, 0) / xs.length));
          }
          const b = paraEquipa(e, s.bola.p);
          if (s.equipas[e].fase === 'ATQ_FINALIZACAO' && b.x > 75 && Math.abs(b.y - 34) > 14)
            area.push(js.filter((j) => j.c !== 'GR' && j.p.x > 88.5 && j.p.y > 13.84 && j.p.y < 54.16).length);
        }
      }
    }
    const media = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
    expect(media(lin)).toBeLessThan(2);
    expect(area.length).toBeGreaterThan(20);
    // (Duas meias horas: amostra curta; nos 6 jogos de scripts/posicional-motor2d.ts dá ~2. Quantos vão depende do estilo,
    // do momento do jogo e do CT — vagasArea.)
    expect(media(area)).toBeGreaterThan(1);
  }, 120000);

  it('linhas vivas: um central sai a marcar — o vizinho fecha o espaço e o trinco baixa; com Posicionamento baixo reage mais tarde', () => {
    const prep = (pos: number) => {
      const m = motor('p3'); const s = m.estado;
      for (let k = 0; k < 5; k++) m.passo();
      s.posse = 1; s.equipas[0].fase = 'DEF_ORGANIZADA'; s.equipas[0].mistura = 0; s.reposicao = null;
      const js = s.jogadores.filter((j) => j.equipa === 0);
      for (const j of js) (j.attrs as Record<string, number>).pos = pos;
      const dc = js.find((j) => j.chave === 'DCD')!;
      dc.accao = 'MARCAR'; dc.accaoDesde = s.tick - 10; dc.p = { x: dc.ancora.x + 8, y: dc.ancora.y };
      const antes = Object.fromEntries(js.map((j) => [j.chave, { ...j.ancora }]));
      reorganizarLinha(s, 0);
      return { js, antes, dc };
    };
    const { js, antes, dc } = prep(18);
    const vizinho = js.find((j) => j.chave === 'DCE')!, mdc = js.find((j) => j.chave === 'MDC')!;
    expect(Math.abs(vizinho.ancora.y - dc.ancora.y)).toBeLessThan(Math.abs(antes.DCE.y - dc.ancora.y) - 2);
    expect(Math.hypot(mdc.ancora.x - dc.ancora.x, mdc.ancora.y - dc.ancora.y)).toBeLessThan(Math.hypot(antes.MDC.x - dc.ancora.x, antes.MDC.y - dc.ancora.y) - 3);
    // 1 s depois de sair, com Posicionamento 3 ainda ninguém leu o espaço.
    const lento = prep(3);
    const v2 = lento.js.find((j) => j.chave === 'DCE')!;
    expect(v2.ancora.y).toBeCloseTo(lento.antes.DCE.y, 6);
  });

  it('só um da linha de 4 sai a marcar de cada vez', () => {
    const m = motor('p4'); const s = m.estado;
    for (let k = 0; k < 5; k++) m.passo();
    s.posse = 1; s.equipas[0].fase = 'DEF_ORGANIZADA';
    const js = s.jogadores.filter((j) => j.equipa === 0);
    const dd = js.find((j) => j.chave === 'DD')!; dd.accao = 'MARCAR'; dd.p = { x: dd.ancora.x + 10, y: dd.ancora.y };
    for (const c of js.filter((j) => /^(DC|DE)/.test(j.chave))) expect(avancadoLivre(s, c)).toBeNull();
  });

  it('vagas na área: dependem do estilo, do momento do jogo e do CT', () => {
    const s = motor('p5').estado, eq = s.equipas[0];
    eq.mentalidade = 0; eq.defice = 0;
    const base = vagasArea(s, 0);
    eq.mentalidade = 1; expect(vagasArea(s, 0)).toBeGreaterThan(base);
    eq.mentalidade = -1; expect(vagasArea(s, 0)).toBeLessThan(base);
    eq.mentalidade = 0; eq.defice = 1; expect(vagasArea(s, 0)).toBeLessThan(base);
    eq.defice = 0; eq.param = { ...eq.param, jogadoresAtaque: [2, 3] }; expect(vagasArea(s, 0)).toBeLessThan(base);
  });

  it('o Posicionamento decide quão certinho o jogador está: 20 sem erro, 5 com erro de metros', () => {
    const j = motor('p6').estado.jogadores.find((o) => o.chave === 'DCD')!;
    const amp = (pos: number) => { (j.attrs as Record<string, number>).pos = pos; let mx = 0; for (let t = 0; t < 3000; t += 7) mx = Math.max(mx, Math.abs(erroPosicionamento('x', t, j).x)); return mx; };
    expect(amp(20)).toBe(0);
    expect(amp(5)).toBeGreaterThan(1);
    expect(amp(5)).toBeLessThan(2.2);
  });
});
