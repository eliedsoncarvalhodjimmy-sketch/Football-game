// Altura e constituição dos jogadores (Anexo E1.4), derivadas do id, da posição e dos atributos.
import { describe, it, expect } from 'vitest';
import { fisicoJogador } from '../src/players/fisico.ts';

describe('físico dos jogadores (E1.4)', () => {
  const ids = Array.from({ length: 400 }, (_, i) => `p${i}`);
  it('determinístico e dentro das faixas (1,65–2,00 m; 0,90–1,10)', () => {
    for (const id of ids) {
      const f = fisicoJogador(id, 'MC');
      expect(fisicoJogador(id, 'MC')).toEqual(f);
      expect(f.altura).toBeGreaterThanOrEqual(1.65); expect(f.altura).toBeLessThanOrEqual(2.0);
      expect(f.constituicao).toBeGreaterThanOrEqual(0.9); expect(f.constituicao).toBeLessThanOrEqual(1.1);
    }
  });
  it('variam de jogador para jogador; guarda-redes e centrais mais altos; a força alarga', () => {
    const media = (pos: string) => ids.reduce((s, id) => s + fisicoJogador(id, pos).altura, 0) / ids.length;
    const alts = ids.map((id) => fisicoJogador(id, 'MC').altura);
    expect(Math.max(...alts) - Math.min(...alts)).toBeGreaterThan(0.15);
    expect(media('GR')).toBeGreaterThan(media('DC'));
    expect(media('DC')).toBeGreaterThan(media('EE'));
    expect(media('GR')).toBeGreaterThan(1.85); expect(media('EE')).toBeLessThan(1.81);
    const c = (f: number) => ids.reduce((s, id) => s + fisicoJogador(id, 'MC', { for: f }).constituicao, 0) / ids.length;
    expect(c(18)).toBeGreaterThan(c(5) + 0.06);
  });
});
