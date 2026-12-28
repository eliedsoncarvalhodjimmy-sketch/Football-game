// Pedido do utilizador (28/12/2026): fases a eliminar em cartaz por competição, placar a duas mãos e golos marcados/sofridos.
import { describe, expect, it } from 'vitest';
import { estadoFase, htmlFaseKO, virada } from '../src/ui/ecraMataMata.ts';
import { temaKO } from '../src/config/mataMata.ts';
import { htmlCompeticoes } from '../src/ui/ecrasA4.ts';
import type { EliminatoriaV, VistaCompeticoes } from '../src/jogo/vistasA4.ts';

const C: [string, string] = ['#ff0000', '#ffffff'];
const e = (r1: string, r2: string, x: Partial<EliminatoriaV> = {}): EliminatoriaV => ({ a: 'Alfa', b: 'Beta', idA: 'a', idB: 'b', coresA: C, coresB: C, jogos: [{ data: '17 fev 2027', res: r1, casaA: true }, { data: '24 fev 2027', res: r2, casaA: false }], agregado: '', apurado: '', unico: false, meu: false, ...x });
const texto = (h: string) => h.replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('tema por competição', () => {
  it('Champions, Liga Europa, Conference e copas têm desenhos diferentes', () => {
    expect(['UCL', 'UCL_PO', 'UCL_ko', 'UEL', 'UECL', 'POR-TDP', 'UESC', 'CLI', 'ENG2_pos'].map(temaKO)).toEqual(['ucl', 'ucl', 'ucl', 'uel', 'uecl', 'copa', 'copa', 'copa', 'copa']);
    expect(new Set(['UCL', 'UEL', 'UECL', 'POR-TDP'].map((id) => /class="ko-fundo".*?<\/svg>/s.exec(htmlFaseKO(id, 'X', 'Final', []))![0])).size).toBe(4);
  });
});

describe('placar a duas mãos', () => {
  const h = (x: EliminatoriaV) => texto(htmlFaseKO('UCL', 'Champions', 'Meias-finais', [x]));
  it('antes da 1.ª mão: VS, sem agregado', () => {
    const t = h(e('', ''));
    expect(t).toContain(' VS ');
    expect(t).not.toContain('agr.');
  });
  it('depois da 1.ª mão: placar em branco, agregado entre parênteses e quem recebe a 2.ª mão à esquerda', () => {
    const x = e('3–1', '', { agregado: '3–1' }), html = htmlFaseKO('UCL', 'Champions', 'Meias-finais', [x]);
    expect(html).toContain('ko-branco');
    expect(texto(html)).toContain('(agr. 1–3)');
    expect(html.indexOf('Beta')).toBeLessThan(html.indexOf('Alfa'));
  });
  it('depois da 2.ª mão: o resultado dela e, por baixo, o agregado; com penáltis', () => {
    const t = h(e('2–0', '1–1', { agregado: '3–1', apurado: 'a' }));
    expect(t).toMatch(/1–1 \(agr\. 1–3\)/);
    const p = h(e('2–1', '0–1 (4–3 g.p.)', { agregado: '2–2', apurado: 'a' }));
    expect(p).toMatch(/1–0 \(agr\. 2–2\) 3–4 g\.p\./);
    expect(virada(e('2–0', '1–1', { agregado: '3–1', apurado: 'a' }))).toMatchObject({ a: 'Beta', agregado: '1–3', apurado: 'b' });
  });
  it('jogo único: o resultado, sem agregado e sem trocar os lados; a final diz o vencedor', () => {
    const x: EliminatoriaV = { ...e('2–1', ''), jogos: [{ data: '30 mai 2027', res: '2–1', casaA: true }], unico: true, apurado: 'a' };
    const t = texto(htmlFaseKO('POR-TDP', 'Taça de Portugal', 'Final', [x]));
    expect(t).toContain('2–1');
    expect(t).not.toContain('agr.');
    expect(t).toContain('Vencedor: Alfa');
    expect(virada(x).a).toBe('Alfa');
  });
  it('estado da fase e lugares por sortear', () => {
    expect([estadoFase([]), estadoFase([e('', '')]), estadoFase([e('1–0', '')]), estadoFase([e('1–0', '1–0', { apurado: 'a' }), e('1–0', '1–0', { apurado: 'a' })])]).toEqual(['Por sortear', '1.ª mão', '2.ª mão', 'Apurados']);
    expect(htmlFaseKO('UEL', 'Europa', 'Oitavos-de-final', []).match(/class="ko-faixa/g)).toHaveLength(8);
    expect(htmlFaseKO('UEL', 'Europa', 'Quartos-de-final', []).match(/class="ko-cartao/g)).toHaveLength(4);
  });
});

it('classificação: golos marcados e sofridos em todas as linhas', () => {
  const v = { comps: [{ id: 'POR1', nome: 'Liga', tipo: 'liga', minha: true, grupo: 'Portugal' }], clubes: [], sel: 'POR1', tipoSel: 'liga', fases: [], faseLiga: null, jogos: [], projecao: null,
    tabela: [{ pos: 1, id: 'a', clube: 'Alfa', cores: C, meu: true, j: 5, v: 4, e: 1, d: 0, gm: 17, gs: 6, pts: 13, zona: '', jog: 0, nac: 0, idade: 0, folha: 0, proj: null }] } as unknown as VistaCompeticoes;
  const t = texto(htmlCompeticoes(v, { comp: 'POR1', tab: 'Classificação', premio: '', pesq: '', aberto: false }));
  expect(t).toMatch(/GM GS DG Pts/);
  expect(t).toMatch(/Alfa 5 4 1 0 17 6 \+11 13/);
});
