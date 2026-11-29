// Física da bola (DECISIONS 242): ressaltos com a restituição da relva e o atrito no ponto de contacto, rotação.
import { describe, expect, it } from 'vitest';
import { avancarBola3D, impactoChao, restituicao, type EstadoBola3D } from '../src/engine/match2d/bola.ts';
import { BOLA } from '../src/config/match2d/bola.ts';

const correr = (b: EstadoBola3D, s: number) => { const alturas: number[] = []; let subir = false, max = 0;
  for (let t = 0; t < s; t += 0.01) { const z0 = b.z; b = avancarBola3D(b, 0.01);
    if (b.z > z0) { subir = true; max = Math.max(max, b.z); } else if (subir && b.z < z0) { alturas.push(max); subir = false; max = 0; } }
  return { b, alturas }; };

describe('física da bola', () => {
  it('largada de 2 m sobe 0,6–1,0 m (relva natural) e os ressaltos seguintes são cada vez mais baixos até assentar', () => {
    const { b, alturas } = correr({ p: { x: 50, y: 34 }, v: { x: 0, y: 0 }, z: 2, vz: 0 }, 6);
    expect(alturas[0]).toBeGreaterThan(0.6); expect(alturas[0]).toBeLessThan(1.0);
    for (let k = 1; k < alturas.length; k++) expect(alturas[k]).toBeLessThan(alturas[k - 1]);
    expect(b.z).toBe(0); expect(b.vz).toBe(0);
  });

  it('a restituição desce com a força do impacto', () => {
    expect(restituicao(3)).toBeGreaterThan(restituicao(10));
    expect(restituicao(30)).toBe(BOLA.ressalto_emin);
  });

  it('o atrito no impacto: sem rotação perde até 40%; com efeito para trás trava mais; rasante quase não perde; a rolar não perde', () => {
    const r = BOLA.raio;
    const sem = impactoChao(15, 0, -8, 0.6), tras = impactoChao(15, -0.3 * 15 / r, -8, 0.6), frente = impactoChao(15, 15 / r, -8, 0.6);
    expect(sem.vh).toBeGreaterThanOrEqual(15 * 0.6 - 1e-9);
    expect(tras.vh).toBeLessThan(sem.vh);
    expect(frente.vh).toBeCloseTo(15, 6);
    const rasante = impactoChao(15, 0, -0.5, 0.6);
    expect(rasante.vh).toBeGreaterThan(14.5);
    // Depois do impacto a rotação aproxima-se da de quem rola.
    expect(Math.abs(sem.vh - r * sem.giro)).toBeLessThan(15);
  });

  it('passe pelo ar com efeito para trás pára mais perto do que o mesmo passe sem efeito', () => {
    const base = { p: { x: 10, y: 34 }, v: { x: 16, y: 0 }, z: 0.1, vz: 7 };
    const tras = correr({ ...base, giro: -0.3 * 16 / BOLA.raio }, 12).b, sem = correr({ ...base, giro: 0 }, 12).b;
    expect(tras.p.x).toBeLessThan(sem.p.x - 1);
  });
});
