// DECISIONS 265: um campeão em título que saiu do jogo não leva a vaga consigo; cada competição continua com as suas vagas.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { atribuirVagas, vagasIniciais } from '../src/engine/season/qualify.ts';

describe('vagas continentais: detentor fora do jogo', () => {
  it('as vagas de cada competição não mudam quando o detentor da UEL sai do jogo', async () => {
    const w = await mundo();
    const base = vagasIniciais(w);
    const uel = w.detentores.get('UEL');
    expect(uel).toBeDefined();
    const ligaAntes = w.liga[uel!];
    w.liga[uel!] = -1;
    try {
      const depois = atribuirVagas(w, w.entradasVagas, { detentores: w.detentores, bonus: w.bonusRanking });
      for (const [comp, q] of base) expect(depois.get(comp)?.length, comp).toBe(q.length);
      expect([...depois.values()].flat().some((x) => x.clube === uel)).toBe(false);
    } finally { w.liga[uel!] = ligaAntes; }
  });
});
