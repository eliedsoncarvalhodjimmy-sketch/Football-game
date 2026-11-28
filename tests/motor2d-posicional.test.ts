// Senso posicional (DECISIONS 240): a linha de 4 sem bola defende alinhada e, com a bola no flanco do último terço,
// o extremo do lado contrário deixa a linha lateral e há gente na área.
import { describe, expect, it } from 'vitest';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { ancora, medidasForma } from '../src/engine/match2d/bloco.ts';
import { paraEquipa } from '../src/engine/match2d/referencial.ts';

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

  it('em jogo: linha defensiva organizada com desvio ≤ 2 m e, com a bola no flanco do último terço, ≥ 1,5 na área', () => {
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
    expect(media(area)).toBeGreaterThan(1.5);
  }, 120000);
});
