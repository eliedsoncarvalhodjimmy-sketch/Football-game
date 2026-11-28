// Bola no campo 3D: roda pelo deslocamento (ângulo = distância ÷ raio, eixo = cima × direcção).
import { describe, expect, it } from 'vitest';
import { Campo3D, equipamento } from '../src/ui/campo3d.ts';

// Canvas falso: o teste só usa a matemática da rotação (rodarBola), não desenha.
const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
const cv = { width: 100, height: 100, getContext: () => ctx } as unknown as HTMLCanvasElement;
type Interna = { rodarBola(x: number, y: number, z: number, dt: number): void; bolaRot: number[] };

describe('bola a rolar (não a deslizar)', () => {
  it('rolar uma volta (2πR) devolve a orientação; meia volta põe-na ao contrário', () => {
    const c = new Campo3D(cv, [equipamento('#f00', '#ff0'), equipamento('#00f', '#f80')]) as unknown as Interna;
    const R = 0.11, passos = 200, d = (2 * Math.PI * R) / passos;
    c.rodarBola(10, 10, R, 0.01);
    for (let i = 1; i <= passos / 2; i++) c.rodarBola(10 + i * d, 10, R, 0.01);
    // Meia volta à volta do eixo y (a rolar para +x): x e z trocam de sinal.
    expect(c.bolaRot[0]).toBeCloseTo(-1, 2); expect(c.bolaRot[8]).toBeCloseTo(-1, 2); expect(c.bolaRot[4]).toBeCloseTo(1, 2);
    for (let i = passos / 2 + 1; i <= passos; i++) c.rodarBola(10 + i * d, 10, R, 0.01);
    for (const [k, v] of [[0, 1], [4, 1], [8, 1], [1, 0], [2, 0], [6, 0]] as const) expect(c.bolaRot[k]).toBeCloseTo(v, 2);
  });

  it('um salto grande (corte ou replay) não faz a bola rodar', () => {
    const c = new Campo3D(cv, [equipamento('#f00', '#ff0'), equipamento('#00f', '#f80')]) as unknown as Interna;
    c.rodarBola(10, 10, 0.11, 0.016); c.rodarBola(60, 30, 0.11, 0.016);
    expect(c.bolaRot).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });
});
