// 17/12/2026: na Liga Africana (toda gerada) os melhores onzes não passam o nível da J1 League com os dados reais do FM27
// (antes o Sundowns e o Al Ahly tinham onzes de 73–80 e jogadores de 81–84). Só corre com a importação (uso pessoal).
import { describe, expect, it } from 'vitest';
import { carregarDados } from '../src/data/load.ts';
import { fontePacotes, temImportacaoFm27 } from '../src/data/fonteNode.ts';
import { construirMundo } from '../src/engine/world.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';

describe.skipIf(!(temImportacaoFm27() && DATA_SOURCE === 'fm27'))('OVR da Liga Africana (fm27)', () => {
  it('o melhor onze africano fica perto do melhor da J1 League e nenhum jogador passa de 78', async () => {
    const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' });
    const st = w.jogadores!;
    const onzes = (id: string) => w.ligas.find((l) => l.regras.id === id)!.clubes.map((c) => {
      const o: number[] = [];
      for (let j = 0; j < st.n; j++) if (st.clube[j] === c) o.push(st.ovrNat(j));
      o.sort((a, b) => b - a);
      return { t11: o.slice(0, 11).reduce((a, b) => a + b, 0) / 11, max: o[0] ?? 0 };
    });
    const afr = onzes('AFR1'), jpn = onzes('JPN1');
    const melhor = (x: { t11: number }[]) => Math.max(...x.map((v) => v.t11));
    expect(melhor(afr)).toBeLessThanOrEqual(melhor(jpn) + 4);
    expect(Math.max(...afr.map((v) => v.max))).toBeLessThanOrEqual(78);
    // 18/12/2026 (o utilizador: «continuam altíssimos»): o melhor onze africano fica abaixo do da J1 League e ninguém passa de 72.
    expect(melhor(afr)).toBeLessThanOrEqual(melhor(jpn));
    expect(Math.max(...afr.map((v) => v.max))).toBeLessThanOrEqual(72);
    // Continua a haver uma elite: os melhores africanos acima da mediana da liga.
    const t = afr.map((v) => v.t11).sort((a, b) => a - b);
    expect(melhor(afr)).toBeGreaterThan(t[Math.floor(t.length / 2)] + 8);
  }, 300000);
});
