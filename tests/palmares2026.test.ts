// Prompt 33: palmarés dos clubes na época 2026/27. Texto e clubes inventados: os reais são privados e só se verificam onde
// a importação existe.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { juntarPalmares, lerPalmares, ligarPalmares, type FicheiroPalmares } from '../src/fm27/palmares.ts';
import { converterTitulos, type IndiceTitulos } from '../src/fm27/titulos.ts';
import { definirTitulos, historicoDaCompeticao, historicoParcial, marcosPalmares, vistaPalmares } from '../src/historico/palmares.ts';
import { htmlPalmares, htmlPalmaresEscritorio, htmlResumoPalmares } from '../src/ui/palmares.ts';
import { COMPETICOES_TITULOS, PALMARES, PROVAS_PALMARES } from '../src/config/titulos.ts';
import { DATA_SOURCE, FICHEIROS_FM27 as F } from '../src/config/fm27.ts';
import { importarDadosReais } from '../src/dadosReais/importarZip.ts';
import type { RegistoEpoca } from '../src/engine/history.ts';
import type { World } from '../src/engine/world.ts';
import type { Temporada } from '../src/engine/season/temporada.ts';
import { htmlClube, type UiClube } from '../src/ui/ecraClube.ts';
import { vistaClube } from '../src/jogo/vistasClube.ts';
import { mundo, COM_FM27 } from './helpers.ts';

vi.mock('../src/ui/motor.ts', () => ({ pedir: async () => null }));

const DOC = `# Título\n- **Exemplo** — isto não conta (1): 1900.\n\n# 6. Dados\n
## Inglaterra\n
### 1.ª divisão — Premier League (20 clubes)
- **Alfa** — Taça/Liga dos Campeões (1): 2000; 1.ª divisão (3): 1990, 1995, 2000; Community Shield (2): 1990*, 1996; 2.ª divisão (2): 1981, 1983; 3.ª divisão (1): 1951S; [antecessor, FA Cup (1): 1905].
- **Beta United** — 1.ª divisão (1): 2026; Community Shield (1): 1990*; 3.ª divisão (1): 1951N; EFL Trophy (2): 1985, 1999.
- Sem títulos nas provas cobertas (mostrar 0): Zeta Town, Fantasma.\n
## Bélgica\n
### 1.ª divisão — Pro League (18 clubes)
- **Gama** — 1.ª divisão (2): 1950, 1960; Taça da Bélgica (1): 1961; [antecessor, 1.ª divisão (1): 1930].
- **Delta** — [antecessor, Supertaça da Bélgica (1): 1980].
- Equipas B sem títulos: Gama B.\n`;
const CAB = 'pais,competicao,tipo,nivel,grupo,epoca,ano,clube,fm_uid,nome_no_fm27,observacao,fonte';
const E1 = PROVAS_PALMARES.ligas.Inglaterra[0], E2 = PROVAS_PALMARES.ligas.Inglaterra[1], E3 = PROVAS_PALMARES.ligas.Inglaterra[2];
const CSV = `${CAB}\n${[
  ...[1990, 1995, 2000].map((a) => `X,${E1},liga,1,,${a - 1}-${String(a).slice(2)},${a},Alfa FC,11,,,`),
  `X,${E1},liga,1,,2025-26,2026,Beta,12,,,`, `X,${E2},liga,2,,1980-81,1981,Alfa FC,11,,,`,
  `X,${E2},liga,2,,1982-83,1983,Beta,12,,,`, // contradiz o documento
  `X,${E3},liga,3,Norte,1950-51,1951,Beta,12,,,`, `X,${E3},liga,3,Sul,1950-51,1951,Alfa FC,11,,,`,
  'X,Taça dos Campeões / Liga dos Campeões,europeia,,,1999-00,2000,Alfa FC,11,,,',
].join('\n')}\n`;

afterAll(() => definirTitulos(null));
let doTeste: World | null = null;
async function cenario() {
  const w = (doTeste ??= await mundo()), liga = (p: string) => w.ligas[w.pacotes.find((x) => x.manifest.id === p)!.ligas[0]].clubes;
  const [a, b, z] = liga('eng'), [g, d, o] = liga('bel'), n = new Map([[a, 'Alfa FC'], [b, 'Beta'], [z, 'Zeta Town'], [g, 'KV Gama'], [d, 'Delta']]);
  const clubes = w.clubes.map((k, i) => ({ id: k.id, fm27: n.get(i) ?? `FM ${k.id}`, folhas: '' }));
  const uid = new Map([['Alfa FC', 11], ['Beta', 12], ['Zeta Town', 13], ['KV Gama', 21], ['Delta', 22]]);
  const L = (x: string) => (uid.get(x)! < 20 ? 'ENG1' : 'BEL1');
  const fm = `nome,nome_curto,pais,liga_futceo,fm_uid\n${[...uid].map(([x, u]) => `${x},${x},${u < 20 ? 'England' : 'Belgium'},${L(x)},${u}`).join('\n')}\nKV Gama B,,Belgium,BEL1,23\nOutro Qualquer,,England,ENG1,98\nMais Um,,England,ENG1,99\n${clubes.filter((c) => c.fm27.startsWith('FM ')).map((c, i) => `${c.fm27},,X,X,${1000 + i}`).join('\n')}\n`;
  const f = ligarPalmares(lerPalmares(DOC), CSV, fm), r = converterTitulos(CSV, clubes, fm, null, null, f);
  definirTitulos(r.indice);
  return { w, a, b, z, g, d, o, clubes, fm, f, ...r };
}
const registo = (epoca: number, x: Partial<RegistoEpoca>) => ({ grupo: 'ago_mai', epoca, tabelas: {}, campeoes: {}, tacas: {}, supertacas: {}, continentais: {}, playoffsCampeao: {}, playoffsSubida: {}, barragens: {}, movimentos: [], ...x }) as unknown as RegistoEpoca;
const ganhou = (c: number) => ({ vencedor: c, finalista: -1, final: '' });

describe('palmarés 2026/27: leitura e ligação', () => {
  it('lê anos, zonas, partilhados, antecessores e clubes sem títulos; só a secção dos dados conta', () => {
    const L = lerPalmares(DOC);
    expect(L.map((c) => c.clube)).toEqual(['Alfa', 'Beta United', 'Zeta Town', 'Fantasma', 'Gama', 'Delta', 'Gama B']);
    expect(L[0].titulos).toHaveLength(10);
    expect(L[0].titulos.filter((t) => t.antecessor)).toEqual([{ competicao: 'FA Cup', ano: 1905, zona: '', partilhado: false, antecessor: true }]);
    expect(L[0].titulos.find((t) => t.ano === 1951)).toMatchObject({ zona: 'S' });
    expect(L[1].titulos.find((t) => t.competicao === 'Community Shield')).toMatchObject({ partilhado: true });
    expect(L[6]).toMatchObject({ equipaB: true, titulos: [], pais: 'Bélgica', divisao: 1 });
  });

  it('um total que não bate com os anos, ou uma prova desconhecida, é erro', () => {
    expect(() => lerPalmares(DOC.replace('1.ª divisão (3): 1990', '1.ª divisão (4): 1990'))).toThrow(/total 4, mas 3 anos/);
    expect(() => lerPalmares(DOC.replace('1995, 2000;', '1995, 20x0;'))).toThrow(/por perceber/);
    expect(() => ligarPalmares(lerPalmares(DOC.replace('EFL Trophy', 'Taça Inventada')), CSV, 'nome,fm_uid\nX,1\n')).toThrow(/prova desconhecida/);
  });

  it('liga pelos títulos do Prompt 29, depois por nome, país e divisão; na dúvida fica por confirmar', async () => {
    const { f } = await cenario(), de = (n: string) => f.clubes.find((c) => c.clube === n)!;
    expect(de('Alfa')).toMatchObject({ fm_uid: '11', ligacao: 'titulos' });
    expect(de('Beta United')).toMatchObject({ fm_uid: '12', ligacao: 'titulos' });
    expect(de('Zeta Town')).toMatchObject({ fm_uid: '13', ligacao: 'nome' });
    expect(de('Gama')).toMatchObject({ fm_uid: '21', ligacao: 'nome' });
    expect(de('Gama B')).toMatchObject({ fm_uid: '23', equipa_b: true }); // nunca a principal
    expect(de('Fantasma')).toMatchObject({ fm_uid: '', ligacao: 'por_confirmar' }); // sobram dois clubes na divisão
    const u = f.clubes.map((c) => c.fm_uid).filter(Boolean);
    expect(new Set(u).size).toBe(u.length);
    expect(f.titulos.find((t) => t.ano === 1951 && t.clube === 'Alfa')).toEqual({ pais: 'Inglaterra', competicao: E3, tipo: 'liga', nivel: 3, ano: 1951, zona: 'Sul', partilhado: false, antecessor: false, clube: 'Alfa', fm_uid: '11' });
  });

  it('todas as provas do documento têm competição, e só uma principal por id', () => {
    const nomes = [...Object.values(PROVAS_PALMARES.ligas).flat(), ...Object.values(PROVAS_PALMARES.internacionais).map((x) => x[0]), ...Object.values(PROVAS_PALMARES.nacionais).flatMap((x) => Object.values(x).map((y) => y[0]))];
    expect(nomes.filter((n) => !COMPETICOES_TITULOS[n])).toEqual([]);
    const p = Object.values(COMPETICOES_TITULOS).filter((x) => x.principal).map((x) => x.id);
    expect(new Set(p).size).toBe(p.length);
  });
});

describe('palmarés 2026/27: junção', () => {
  it('não repete, acrescenta o que falta e, na contradição, fica o ficheiro do Prompt 29', async () => {
    const { relatorio, indice } = await cenario(), p = relatorio.palmares!;
    expect(p).toMatchObject({ titulos: 17, antecessores: 3, repetidos: 8, novos: 8, clubes: 7, ligados: 6, porConfirmar: ['Fantasma (Inglaterra)'] });
    expect(p.conflitos).toEqual([{ competicao: E2, ano: 1983, clube: 'Alfa', mantido: 'Beta', antecessor: false }]);
    expect(indice.linhas.length / 6).toBe(9 + 8);
  });

  it('importar duas vezes dá o mesmo', async () => {
    const { indice, f, clubes, fm } = await cenario(), antes = JSON.stringify(indice);
    const r = juntarPalmares(indice, f);
    expect(JSON.stringify(indice)).toBe(antes);
    expect(r).toMatchObject({ novos: 0, repetidos: 16 });
    expect(JSON.stringify(converterTitulos(CSV, clubes, fm, null, null, f).indice)).toBe(antes);
  });

  it('zip: o palmarés entra com os títulos ou sozinho, sobre o que já cá está, com o mesmo resultado', async () => {
    const { clubes, fm, f, indice } = await cenario(), p = `/${F.overlay}`, T = `${p}/${F.meta}/titulos.json`;
    const camada = { [`${p}/${F.meta}/assinatura.json`]: JSON.stringify({ assinatura: 'x' }), [`${p}/eng/clubes.csv`]: `id,fm27,folhas_id\n${clubes.map((c) => `${c.id},${c.fm27},`).join('\n')}\n` };
    const so = (textos: Record<string, string>, ant: Record<string, string>) => importarDadosReais({ textos, edicoes: null, logos: new Map() }, [], '2026-07-01', { camada: ant, imagens: null });
    const J = JSON.stringify(f), junto = so({ [F.titulos]: CSV, [F.clubes_fm27]: fm, [F.palmares]: J }, camada), semP = so({ [F.titulos]: CSV, [F.clubes_fm27]: fm }, camada);
    expect((JSON.parse(junto.ficheiros[T]) as IndiceTitulos).linhas).toEqual(indice.linhas);
    const depois = so({ [F.palmares]: J }, semP.ficheiros);
    expect(JSON.parse(depois.ficheiros[T])).toEqual(JSON.parse(junto.ficheiros[T]));
    expect(so({ [F.palmares]: J }, depois.ficheiros).ficheiros[T]).toBe(depois.ficheiros[T]);
    // Sem títulos nenhuns não há onde juntar; e substituir os títulos sem o palmarés avisa.
    expect(JSON.stringify(so({ [F.palmares]: J }, camada))).toContain(`precisa de ${F.titulos}`);
    expect(JSON.stringify(so({ [F.titulos]: CSV }, junto.ficheiros))).toContain('o palmarés de 2026/27 que cá estava saiu');
  });

  it('épocas com duas séries: se o documento dá o ano aos dois clubes não é contradição', () => {
    const t = (clube: string, fm_uid: string) => ({ pais: 'Inglaterra', competicao: E2, tipo: 'liga' as const, nivel: 2, ano: 1957, zona: '', partilhado: false, antecessor: false, clube, fm_uid });
    const f: FicheiroPalmares = { versao: 1, clubes: [], titulos: [t('A', '1'), t('B', '2')] };
    const r = converterTitulos(`${CAB}\nX,${E2},liga,2,,1956-57,1957,A,1,,,\n`, [{ id: 'a', fm27: 'A', folhas: '' }, { id: 'b', fm27: 'B', folhas: '' }], 'nome,fm_uid\nA,1\nB,2\n', null, null, f);
    expect(r.relatorio.palmares).toMatchObject({ repetidos: 1, novos: 1, conflitos: [] });
  });
});

describe('palmarés 2026/27 no jogo', () => {
  it('ordem das competições, zona, partilhado e antecessores à parte e fora dos totais', async () => {
    const { w, a, b } = await cenario(), A = vistaPalmares(w, a);
    expect(A.grupos.map((g) => g.id)).toEqual(['UCL', 'ENG1', 'ENG-SUP', 'ENG2', 'ENG3']);
    expect(A.grupos.map((g) => g.seccao)).toEqual(['Competições europeias', 'Liga principal', 'Supertaças', 'Divisões inferiores', 'Divisões inferiores']);
    expect(A.total).toBe(8); // o antecessor e o título em conflito não contam
    expect(A.contadores).toEqual({ ligas: 3, tacas: 0, campeoes: 1 });
    expect(A.antecessores).toMatchObject([{ id: 'ENG-FAC', total: 1, anos: [{ ano: 1905 }] }]);
    expect(A.grupos.at(-1)!.anos[0]).toMatchObject({ ano: 1951, grupo: 'Sul' });
    const h = htmlPalmares(A);
    expect(h).toContain('1990 <small>(partilhado)</small>');
    expect(h.indexOf('Títulos de clubes antecessores')).toBeGreaterThan(h.indexOf('Divisões inferiores'));
    expect(h.match(/<details class="pal-linha">/g)).toHaveLength(6); // o total à vista, os anos ao tocar
    // O EFL Trophy aparece nas taças, mas não conta como taça nacional.
    const B = vistaPalmares(w, b);
    expect(B.contadores.tacas).toBe(0);
    expect(B.grupos.find((g) => g.id === 'ENG-TRO')).toMatchObject({ seccao: 'Taças', total: 2 });
    const o = PALMARES.ordem;
    expect([o.mundial, o.europeia, o.liga, o.taca, o.taca_liga, o.supertaca, o.inferior]).toEqual([...[o.mundial, o.europeia, o.liga, o.taca, o.taca_liga, o.supertaca, o.inferior]].sort((x, y) => x - y));
  });

  it('Bélgica, Escócia e Grécia: 0 ou o total nos clubes da lista, "—" nos outros', async () => {
    const { w, g, d, o, z } = await cenario();
    expect(vistaPalmares(w, g).contadores).toEqual({ ligas: 2, tacas: 1, campeoes: 0 });
    expect(vistaPalmares(w, d)).toMatchObject({ contadores: { ligas: 0, tacas: 0, campeoes: 0 }, total: 0, coberto: true });
    expect(htmlPalmares(vistaPalmares(w, d))).toContain('Títulos de clubes antecessores');
    expect(vistaPalmares(w, z).contadores).toEqual({ ligas: 0, tacas: 0, campeoes: 0 });
    expect(vistaPalmares(w, o).contadores).toEqual({ ligas: null, tacas: null, campeoes: null });
  });

  it('os títulos do save somam-se uma só vez à mesma competição, também nas supertaças, e continuam os anos', async () => {
    const { w, a } = await cenario();
    const R = [registo(2026, { campeoes: { ENG1: a }, supertacas: { 'ENG-SUP': ganhou(a), 'ESP-SUP': ganhou(a), 'FRA-SUP': ganhou(a) } as never })];
    const v = vistaPalmares(w, a, R), de = (id: string) => v.grupos.find((x) => x.id === id)!;
    expect(de('ENG-SUP')).toMatchObject({ comp: 'Community Shield', total: 3, noJogo: 1 });
    expect(de('ENG-SUP').anos.at(-1)).toMatchObject({ ano: 2026, jogo: true });
    expect(de('FRA-SUP').anos[0].ano).toBe(2026); // ano da edição
    expect(de('ESP-SUP').anos[0].ano).toBe(2027); // na de Espanha, o ano em que se jogou
    expect(v.noJogo).toBe(4);
    expect(vistaPalmares(w, a, JSON.parse(JSON.stringify(R)))).toEqual(v);
    expect(htmlPalmares(v)).toContain('+1 na carreira');
    const e = htmlPalmaresEscritorio(v, 'Alfa');
    expect(e).not.toContain('não estão no registo');
    expect(e).toContain('Títulos de clubes antecessores');
  });

  it('ficha de qualquer clube: botão do palmarés logo na visão geral, actualizado assim que a prova acaba', async () => {
    const { w, a, b, o } = await cenario(), ui: UiClube = { id: '', tab: 'geral', plantel: 'principal', voltar: '' };
    const liga = (acabou: boolean) => ({ ano: 2026, grupo: 'ago_mai', jogos: [], comps: [], faseLigaPorSortear: () => [], base: 20600, semana: 40, playoffsCampeao: new Map(), tacas: new Map(), supertacas: new Map(), continentais: new Map(),
      ligas: new Map([['ENG1', { terminada: () => acabou, posicao: (n: number) => (n === 1 ? a : b), jogos: [{ diaAbs: 20900 }], classificacaoActual: () => [] }]]) }) as unknown as Temporada;
    const ficha = (acabou: boolean, tab: UiClube['tab'] = 'geral') => htmlClube(vistaClube(w, b, a, 20900, liga(acabou), []), { ...ui, tab });
    const antes = ficha(false), depois = ficha(true);
    expect(antes.match(/data-tabclube="palmares"/g)).toHaveLength(2); // o separador e o botão da visão geral
    expect(antes).toContain('Palmarés (8)'); expect(antes).not.toContain('na carreira');
    expect(depois).toContain('Palmarés (9)'); expect(depois).toContain('+1 na carreira'); expect(depois).toContain('2026–27');
    expect(ficha(true, 'palmares')).toContain('1 nesta carreira');
    // Clube sem registo: o botão está lá na mesma.
    expect(htmlResumoPalmares(vistaPalmares(w, o))).toContain('Ver palmarés');
  });

  it('histórico da competição: mesmos títulos, e aviso quando só há os vencedores da lista', async () => {
    const { w, g, a } = await cenario();
    expect(historicoDaCompeticao(w, 'BEL1', []).filter((l) => l.clube === g).map((l) => l.anoTitulo)).toEqual([1950, 1960]);
    expect(historicoDaCompeticao(w, 'ENG-SUP', [registo(2026, { supertacas: { 'ENG-SUP': ganhou(a) } as never })]).at(-1)).toMatchObject({ anoTitulo: expect.any(Number), clube: expect.any(Number) });
    expect([historicoParcial(w, 'BEL1'), historicoParcial(w, 'ENG1')]).toEqual([true, false]);
  });

  it('índice importado antes do Prompt 33 e modo gerado: abre sem erro e sem nada disto', async () => {
    const { w, a, g, indice } = await cenario(), velho = JSON.parse(JSON.stringify(indice)) as IndiceTitulos;
    delete velho.partilhados; delete velho.antecessores; delete velho.cobertos;
    definirTitulos(velho);
    expect(vistaPalmares(w, a)).toMatchObject({ total: 8, antecessores: [] });
    definirTitulos(null);
    for (const c of [a, g]) expect(vistaPalmares(w, c)).toMatchObject({ total: 0, dados: false, coberto: false, antecessores: [], contadores: { ligas: null, tacas: null, campeoes: null } });
    expect(marcosPalmares(w, 0, 1e6, [], { ligas: new Map() } as never)).toEqual([]);
  });
});

const raiz = (f: string) => new URL(`../${f}`, import.meta.url).pathname;
const FONTE = raiz('data/fm27/palmares_2026_27.md'), DADOS = raiz('data/fm27/palmares_2026_27.json');
describe.skipIf(DATA_SOURCE !== 'fm27' || !COM_FM27 || !existsSync(FONTE) || !existsSync(DADOS))('palmarés 2026/27 real (só com a importação local)', () => {
  it('3627 títulos, 427 equipas, 321 com títulos, todas ligadas ou por confirmar', async () => {
    const L = lerPalmares(readFileSync(FONTE, 'utf8')), f = JSON.parse(readFileSync(DADOS, 'utf8')) as FicheiroPalmares;
    expect(L).toHaveLength(427);
    expect(L.flatMap((c) => c.titulos).filter((t) => !t.antecessor)).toHaveLength(3627);
    expect(L.filter((c) => c.titulos.some((t) => !t.antecessor))).toHaveLength(321);
    expect(f.titulos.filter((t) => !t.antecessor)).toHaveLength(3627);
    expect(f.clubes.filter((c) => !c.fm_uid && c.ligacao !== 'por_confirmar')).toEqual([]);
    const u = f.clubes.map((c) => c.fm_uid).filter(Boolean);
    expect(new Set(u).size).toBe(u.length);
  });

  it('campeonatos, taças nacionais e Ligas dos Campeões pedidos', async () => {
    const w = await mundo(), f = JSON.parse(readFileSync(DADOS, 'utf8')) as FicheiroPalmares, ind = JSON.parse(readFileSync(raiz('packs-fm27/_fm27/titulos.json'), 'utf8')) as IndiceTitulos;
    const c = (n: string) => { const id = ind.uids[f.clubes.find((x) => x.clube === n)!.fm_uid], v = vistaPalmares(w, w.clubes.findIndex((k) => k.id === id)).contadores; return [v.ligas, v.tacas, v.campeoes]; };
    const pedido: Record<string, number[]> = { 'Real Madrid': [36, 20, 15], Barcelona: [29, 32, 5], Liverpool: [20, 8, 6], Bayern: [35, 21, 6], Inter: [21, 10, 3], Benfica: [38, 26, 2], PSG: [14, 16, 2], Ajax: [36, 20, 4], Celtic: [56, 43, 1], Rangers: [55, 34, 0], 'Club Brugge': [20, 12, 0], Olympiacos: [48, 29, 0] };
    expect(Object.fromEntries(Object.keys(pedido).map((n) => [n, c(n)]))).toEqual(pedido);
    // Os títulos da equipa B não passam para a principal.
    expect(vistaPalmares(w, w.clubes.findIndex((k) => k.id === ind.uids[f.clubes.find((x) => x.clube === 'FC Porto')!.fm_uid])).grupos.some((g) => g.id === 'POR2')).toBe(false);
  });
});
