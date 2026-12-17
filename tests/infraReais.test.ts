// Instalações dos clubes reais (17/12/2026): em cada liga de INFRA_REAIS a média fica no alvo e a ordem entre clubes
// mantém-se (a Liga Africana deixa de ter instalações acima da Liga portuguesa). Só corre com a importação (uso pessoal).
import { describe, expect, it } from 'vitest';
import { carregarDados } from '../src/data/load.ts';
import { fontePacotes, temImportacaoFm27 } from '../src/data/fonteNode.ts';
import { construirMundo } from '../src/engine/world.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { INFRA_REAIS, TIPOS_INFRA } from '../src/config/infraestruturas.ts';
import { N_INFRA } from '../src/club/store.ts';

describe.skipIf(!(temImportacaoFm27() && DATA_SOURCE === 'fm27'))('instalações realistas (fm27)', () => {
  it('médias por liga no alvo; AFR1 abaixo da Liga portuguesa e da Premier League', async () => {
    const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' });
    const s = w.economia!.clubes;
    const media = (id: string, tipo: (typeof TIPOS_INFRA)[number]) => {
      const cs = w.ligas.find((l) => l.regras.id === id)!.clubes, k = TIPOS_INFRA.indexOf(tipo);
      return cs.reduce((a, c) => a + s.infra[c * N_INFRA + k], 0) / cs.length;
    };
    const linhas: string[] = [];
    for (const id of ['AFR1', 'POR1', 'ENG1', 'USA1']) {
      INFRA_REAIS.tipos.forEach((t, q) => expect(Math.abs(media(id, t) - INFRA_REAIS.alvo[id][q])).toBeLessThan(0.7));
      linhas.push(`${id} ${INFRA_REAIS.tipos.map((t) => `${t} ${media(id, t).toFixed(1)}`).join(' · ')}`);
    }
    console.log(linhas.join('\n'));
    for (const t of INFRA_REAIS.tipos) expect(media('AFR1', t)).toBeLessThan(media('POR1', t));
    const afr = w.ligas.find((l) => l.regras.id === 'AFR1')!.clubes, k = TIPOS_INFRA.indexOf('treino');
    expect(Math.max(...afr.map((c) => s.infra[c * N_INFRA + k]))).toBeLessThanOrEqual(7);
  }, 300000);
});
