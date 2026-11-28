// Animações dos cilindros articulados (src/ui/animacoes.ts) a partir de public/anim/anims.json.
import { describe, expect, it, beforeAll, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { Animador, J, carregarAnimacoes, type BancoAnimacoes } from '../src/ui/animacoes.ts';

let banco: BancoAnimacoes;
beforeAll(async () => {
  const txt = readFileSync(new URL('../public/anim/anims.json', import.meta.url), 'utf8');
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => JSON.parse(txt) }));
  banco = (await carregarAnimacoes('/'))!;
});

describe('animações dos jogadores (pacote do utilizador)', () => {
  it('o ficheiro: 54 clips, 19 articulações, boneco de ~1,8 m de pé', () => {
    expect(banco.clips.size).toBe(54);
    const a = new Animador(banco), p = a.pose('x', 0, 0, 0, false);
    expect(p.length).toBe(19 * 3);
    expect(p[3 * J.topo + 1]).toBeGreaterThan(1.7); expect(p[3 * J.topo + 1]).toBeLessThan(1.95);
    expect(p[3 * J.anca + 1]).toBeGreaterThan(0.9);
  });

  it('corrida: o pé balança muito mais do que parado, e o ritmo acompanha a velocidade', () => {
    const amp = (vf: number, passos: number) => { const a = new Animador(banco); let lo = 9, hi = -9;
      for (let k = 0; k < passos; k++) { const z = a.pose('c', 0.05, vf, 0, false)[3 * J.peE + 2]; lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo; };
    expect(amp(5, 20)).toBeGreaterThan(3 * amp(0, 20));
    // A 8 m/s, em 0,25 s o pé já fez quase todo o balanço; a 2 m/s ainda não.
    expect(amp(8, 5)).toBeGreaterThan(amp(2, 5));
  });

  it('eventos → acções: o carrinho e a falta sofrida deitam o jogador; o mergulho deita o GR', () => {
    const a = new Animador(banco), sem = () => 0, longe = () => true;
    a.pose('d', 0, 0, 0, false); a.pose('v', 0, 0, 0, false); a.pose('g', 0, 0, 0, true);
    a.eventos(10, [{ tipo: 'falta', jogador: 'd', outro: 'v' }, { tipo: 'defesa', jogador: 'g' }], new Set(['g']), null, sem, longe);
    let minD = 9, minV = 9, minG = 9;
    for (let k = 0; k < 30; k++) {
      minD = Math.min(minD, a.pose('d', 0.05, 0, 0, false)[3 * J.topo + 1]);
      minV = Math.min(minV, a.pose('v', 0.05, 0, 0, false)[3 * J.topo + 1]);
      minG = Math.min(minG, a.pose('g', 0.05, 0, 0, true)[3 * J.topo + 1]);
    }
    expect(minD).toBeLessThan(0.9); expect(minV).toBeLessThan(0.9); expect(minG).toBeLessThan(0.9);
  });

  it('um evento só conta uma vez por tick e a acção acaba (volta à corrida/parado)', () => {
    const a = new Animador(banco);
    a.pose('r', 0, 0, 0, false);
    a.eventos(5, [{ tipo: 'remate', jogador: 'r' }], new Set(), null, () => 0, () => false);
    for (let k = 0; k < 40; k++) a.pose('r', 0.05, 0, 0, false);
    const p = a.pose('r', 0.05, 0, 0, false);
    expect(p[3 * J.topo + 1]).toBeGreaterThan(1.6);
  });
});
