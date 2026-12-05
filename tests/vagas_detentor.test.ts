// DECISIONS 265: um campeão em título que saiu do jogo não leva a vaga consigo; cada competição continua com as suas vagas.
import { describe, expect, it } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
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

  it('1.ª época: detentores reais do histórico (2025–26) no fm27; no gerado, os 3 de maior reputação', async () => {
    const w = await mundo();
    const nome = (comp: string) => w.clubes[w.detentores.get(comp)!].nome;
    if (COM_FM27) {
      expect([nome('UCL'), nome('UEL'), nome('UECL')]).toEqual(['Paris Saint-Germain', 'Aston Villa', 'Crystal Palace']);
      expect(w.qualificados.get('UEL')!.some((q) => q.clube === w.detentores.get('UECL') && q.via === 'campeão em título da UECL (2025–26)')).toBe(true);
    } else if (DATA_SOURCE === 'gerado') {
      const uefa = w.pacotes.filter((p) => p.manifest.confederacao === 'UEFA').flatMap((p) => w.ligas[p.ligas[0]].clubes).sort((a, b) => w.reputacao[b] - w.reputacao[a]);
      expect(['UCL', 'UEL', 'UECL'].map((k) => w.detentores.get(k))).toEqual(uefa.slice(0, 3));
    }
  });
});
