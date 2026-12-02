// Fintas, recepção e condução (DECISIONS 245).
import { describe, expect, it } from 'vitest';
import { escolherFinta, folgaFinta, qualidadeFinta, bonusFinta } from '../src/engine/match2d/fintas.ts';
import { FINTAS } from '../src/config/match2d/fase3.ts';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';

const jog = (attrs: Record<string, number>, x = 50): any => ({ id: 'j' + x, p: { x, y: 34 }, v: { x: 0, y: 0 }, attrs });

describe('fintas', () => {
  it('só faz a finta quem tem os requisitos; os habilidosos têm mais repertório e executam melhor', () => {
    const fraco = jog({ dri: 7, tec: 8, agi: 8, equ: 8, vel: 9 }), craque = jog({ dri: 19, tec: 18, agi: 18, equ: 16, vel: 16, cmp: 15 });
    expect(folgaFinta(fraco, FINTAS.VIRGULA)).toBeLessThan(0);
    expect(folgaFinta(craque, FINTAS.VIRGULA)).toBeGreaterThanOrEqual(0);
    const rep = (j: any) => new Set(Array.from({ length: 200 }, (_, k) => escolherFinta(j, jog({ ant: 10, con: 10 }, 52), `t${k}`)).filter(Boolean)).size;
    expect(rep(craque)).toBeGreaterThan(rep(fraco));
    expect(qualidadeFinta(craque, FINTAS.PEDALADA)).toBeGreaterThan(qualidadeFinta(jog({ dri: 12, tec: 11, agi: 10 }), FINTAS.PEDALADA));
  });

  it('um defensor com boa leitura (Antecipação, Concentração) tira efeito à finta', () => {
    const craque = jog({ dri: 19, tec: 18, agi: 18 });
    expect(bonusFinta(craque, jog({ ant: 18, con: 18 }, 52), 'PEDALADA')).toBeLessThan(bonusFinta(craque, jog({ ant: 8, con: 8 }, 52), 'PEDALADA'));
  });

  it('em jogo: fintas com nome, dribles com finta e recepções que tiram o adversário', () => {
    const m = new Motor2D({ semente: 'ft', equipas: [{ nome: 'A', formacao: '4-3-3', estilo: 'neutro' as never, jogadores: gerarEquipa2D('aft', 74, '4-3-3') }, { nome: 'B', formacao: '4-4-2', estilo: 'neutro' as never, jogadores: gerarEquipa2D('bft', 74, '4-4-2') }] });
    while (m.estado.tick < 54000) m.passo();
    const fintas = m.registo.filter((e) => e.tipo === 'finta'), dribles = m.registo.filter((e) => e.tipo === 'drible');
    expect(new Set(fintas.map((e) => e.subtipo)).size).toBeGreaterThanOrEqual(4);
    for (const f of fintas) expect(FINTAS[f.subtipo!]).toBeTruthy();
    expect(dribles.some((e) => (e.subtipo ?? '').startsWith('RECEPCAO'))).toBe(true);
    expect(dribles.some((e) => (e.subtipo ?? '').endsWith(':COMPROU'))).toBe(true);
  }, 60000);
});
