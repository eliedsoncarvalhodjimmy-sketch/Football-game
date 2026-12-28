// Pausa ao intervalo no centro de jogo (28/12/2026): 5 a 8 segundos reais, iguais em todas as velocidades.
import { describe, expect, it } from 'vitest';
import { CENTRO_JOGO } from '../src/config/match2d/fase6.ts';
import { avancarRelogio } from '../src/ui/centroJogo.ts';

/** Reproduz um jogo inteiro a 30 imagens por segundo e devolve os segundos reais parados no intervalo e no total. */
function reproduzir(vel: number, tick: number | null) {
  let g = 0, falta: number = CENTRO_JOGO.intervalo_s, parado = 0, total = 0;
  const dt = 1 / 30, maxG = 5399;
  while (g < maxG && total < 1000) {
    const x = avancarRelogio(g, dt * CENTRO_JOGO.segundos_por_segundo * vel, dt, maxG, tick, falta);
    if (x.parado) { parado += dt; expect(x.g).toBe(tick! / 10 - 1); }
    expect(x.g).toBeGreaterThanOrEqual(g);
    g = x.g; falta = x.falta; total += dt;
  }
  return { parado, total };
}

describe('Centro de jogo: intervalo', () => {
  it('a pausa configurada fica entre 5 e 8 segundos', () => {
    expect(CENTRO_JOGO.intervalo_s).toBeGreaterThanOrEqual(5);
    expect(CENTRO_JOGO.intervalo_s).toBeLessThanOrEqual(8);
  });
  it('pára o mesmo tempo real em todas as velocidades e só uma vez', () => {
    for (const vel of CENTRO_JOGO.velocidades) {
      const { parado, total } = reproduzir(vel, 27000);
      expect(Math.abs(parado - CENTRO_JOGO.intervalo_s)).toBeLessThan(0.15);
      expect(Math.abs(total - parado - 5399 / (CENTRO_JOGO.segundos_por_segundo * vel))).toBeLessThan(0.3);
    }
  });
  it('sem o intervalo no filme, o relógio não pára', () => {
    expect(reproduzir(1, null).parado).toBe(0);
  });
});
