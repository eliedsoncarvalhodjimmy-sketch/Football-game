// 18/12/2026: arranque realista da 1.ª época (src/engine/arranqueReal.ts). Os dados vêm do relatório privado do utilizador
// (packs-fm27/_fm27/arranque.json, já calibrado por scripts/arranque-real.ts): só corre com a importação e esse ficheiro.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fontePacotes, temImportacaoFm27 } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { DATA_SOURCE, FICHEIROS_FM27 as F } from '../src/config/fm27.ts';
import { pesoArranque, type DadosArranque } from '../src/engine/arranqueReal.ts';

const ARQ = join(import.meta.dirname, '..', F.overlay, F.meta, 'arranque.json');
type Linha = { nome?: string; clube?: string; pts: number };
function tabela(s: Sessao, id: string): Linha[] {
  const t = (s.vista({ ecra: 'competicoes', comp: id }) as unknown as { dados: { tabela: { linhas?: Linha[] } | Linha[] } }).dados.tabela;
  return ((t as { linhas?: Linha[] }).linhas ?? t) as Linha[];
}
const tem = temImportacaoFm27() && DATA_SOURCE === 'fm27' && existsSync(ARQ);

describe.skipIf(!tem)('arranque realista da 1.ª época (fm27)', () => {
  it('à data do relatório, os líderes reais de cada liga estão no topo da tabela e o momento desvanece depois', async () => {
    const d = JSON.parse(readFileSync(ARQ, 'utf8')) as DadosArranque;
    const s = new Sessao(fontePacotes());
    const paises = await s.novoMundo(2026);
    s.comecar(paises.find((p: { id: string }) => p.id === 'por')!.ligas[1].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = s.w!;
    expect(w.arranqueReal?.momento.size).toBeGreaterThan(50);
    // A época começa normalmente: nenhum jogo feito no início.
    expect(tabela(s, 'ESP1').every((l) => l.pts === 0)).toBe(true);
    const fim = Math.round(Date.parse(`${d.data}T00:00:00Z`) / 864e5);
    while (s.hoje < fim) s.avancar();
    let noTopo = 0, ligas = 0;
    for (const [id, linhas] of Object.entries(d.ligas)) {
      const tab = tabela(s, id);
      const top3 = tab.slice(0, 3).map((l) => l.nome ?? l.clube);
      ligas++;
      if (top3.includes(linhas[0].clube)) noTopo++;
      // Na liga espanhola (a da queixa), os dois primeiros do relatório estão os dois no pódio.
      if (id === 'ESP1') { expect(top3).toContain(linhas[0].clube); expect(top3).toContain(linhas[1].clube); }
    }
    expect(noTopo).toBeGreaterThanOrEqual(ligas - 1);
    expect(pesoArranque(w, fim)).toBe(1);
    expect(pesoArranque(w, Math.round(Date.parse('2027-04-01T00:00:00Z') / 864e5))).toBe(0);
  }, 900000);
});
