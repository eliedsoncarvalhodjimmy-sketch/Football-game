// Prompt 29: histórico de títulos dos clubes (palmarés) e dados do ecrã "Escolhe o teu clube". Ficheiros sintéticos: os reais
// são privados e nunca entram no repositório (os totais reais só se verificam onde a importação existe).
import { afterAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { clubesDaCamada, converterTitulos, type IndiceTitulos } from '../src/fm27/titulos.ts';
import { definirTitulos, historicoDaCompeticao, marcosPalmares, rankingTitulos, vistaPalmares } from '../src/historico/palmares.ts';
import { cartoesClubes, estrelasReputacao, grauDe, percentis } from '../src/jogo/escolhaClube.ts';
import { corAcento, htmlClubeEscolha, htmlEstrelas, procurar } from '../src/ui/ecraEscolhaClube.ts';
import { htmlPalmares, htmlPalmaresEscritorio } from '../src/ui/palmares.ts';
import { SELECTOR } from '../src/ui/eventosA3.ts';
import { SELECTOR_A4 } from '../src/ui/eventosA4.ts';
import { importarDadosReais, lerZipDadosReais } from '../src/dadosReais/importarZip.ts';
import { DATA_SOURCE, FICHEIROS_FM27 as F } from '../src/config/fm27.ts';
import { ESCOLHA_CLUBE, MARCOS_PALMARES } from '../src/config/titulos.ts';
import { Imprensa } from '../src/imprensa/imprensa.ts';
import type { RegistoEpoca } from '../src/engine/history.ts';
import type { Temporada } from '../src/engine/season/temporada.ts';
import type { World } from '../src/engine/world.ts';
import type { PaisEscolha } from '../src/jogo/sessao.ts';
import { zipSync, strToU8 } from 'fflate';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { mundo, COM_FM27 } from './helpers.ts';

vi.mock('../src/ui/motor.ts', () => ({ pedir: async () => null })); // o worker só existe no browser

const CAB = 'pais,competicao,tipo,nivel,grupo,epoca,ano,clube,fm_uid,nome_no_fm27,observacao,fonte';
const linha = (x: { comp: string; tipo: string; nivel?: number; grupo?: string; epoca: string; ano: number; clube: string; uid?: number }) => ['X', x.comp, x.tipo, x.nivel ?? '', x.grupo ?? '', x.epoca, x.ano, x.clube, x.uid ?? '', '', '', 't'].join(',');
const ENG1 = 'Primeira Divisão (First Division / Premier League)', ENG2 = 'Segunda Divisão (Second Division / Championship)', ENG3 = 'Terceira Divisão (Third Division / League One)', FA = 'Taça de Inglaterra (FA Cup)', EFL = 'Taça da Liga Inglesa (EFL Cup)', UCL = 'Taça dos Campeões / Liga dos Campeões';
const TITULOS = `\uFEFF${CAB}\n${[
  ...[1990, 1995, 2000].map((a) => linha({ comp: ENG1, tipo: 'liga', nivel: 1, epoca: `${a - 1}-${String(a).slice(2)}`, ano: a, clube: 'Alfa FC', uid: 11 })),
  linha({ comp: ENG1, tipo: 'liga', nivel: 1, epoca: '2000-01', ano: 2001, clube: 'Alfa FC' }), // sem fm_uid: mesmo nome, mas não é atribuído
  linha({ comp: ENG1, tipo: 'liga', nivel: 1, epoca: '2025-26', ano: 2026, clube: 'Beta', uid: 12 }),
  linha({ comp: ENG1, tipo: 'liga', nivel: 1, epoca: '2025-26', ano: 2026, clube: 'Beta', uid: 12 }), // repetida
  linha({ comp: ENG2, tipo: 'liga', nivel: 2, epoca: '1980-81', ano: 1981, clube: 'Alfa FC', uid: 11 }),
  linha({ comp: ENG3, tipo: 'liga', nivel: 3, grupo: 'Norte', epoca: '1950-51', ano: 1951, clube: 'Beta', uid: 12 }),
  linha({ comp: ENG3, tipo: 'liga', nivel: 3, grupo: 'Sul', epoca: '1950-51', ano: 1951, clube: 'Alfa FC', uid: 11 }),
  linha({ comp: FA, tipo: 'taca', epoca: '1998-99', ano: 1999, clube: 'Alfa FC', uid: 11 }),
  linha({ comp: EFL, tipo: 'taca_liga', epoca: '2001-02', ano: 2002, clube: 'Alfa FC', uid: 11 }),
  linha({ comp: UCL, tipo: 'europeia', epoca: '1999-00', ano: 2000, clube: 'Alfa FC', uid: 11 }),
  linha({ comp: 'Supertaça Europeia', tipo: 'supertaca_europeia', epoca: '2026', ano: 2026, clube: 'Alfa FC', uid: 11 }), // depois do início
  linha({ comp: 'Taça Intercontinental', tipo: 'mundial', epoca: '1999', ano: 1999, clube: 'Fora', uid: 99 }), // clube do FM que não está no jogo
].join('\n')}\n`;

afterAll(() => definirTitulos(null));

/** Dois clubes ingleses do mundo ligados aos fm_uid 11 e 12, um inglês ligado sem títulos (13) e um sem ligação. */
let doTeste: World | null = null;
async function cenario() {
  const w = (doTeste ??= await mundo()), eng = w.pacotes.find((p) => p.manifest.id === 'eng')!, L = w.ligas[eng.ligas[0]].clubes;
  const [a, b, z, s] = L, arg = w.clubes.findIndex((k, i) => w.liga[i] >= 0 && k.pais !== w.clubes[a].pais && w.pacotes.some((p) => p.manifest.id === 'arg' && p.ligas.includes(w.liga[i])));
  const clubes = w.clubes.map((k, i) => ({ id: k.id, fm27: i === a ? 'FM Alfa' : i === b ? 'FM Beta' : i === s ? '' : `FM ${k.id}`, folhas: `F-${k.id}` }));
  const fm = `nome,fm_uid\nFM Alfa,11\nFM Beta,12\nFora,99\n${clubes.filter((_, i) => ![a, b, s].includes(i)).map((c, n) => `${c.fm27},${1000 + n}`).join('\n')}\n`;
  const r = converterTitulos(TITULOS, clubes, fm, `id_clube_folhas,fundacao\nF-${w.clubes[a].id},1901\n`);
  definirTitulos(r.indice);
  return { w, a, b, z, s, arg, clubes, fm, ...r };
}
const registo = (epoca: number, x: Partial<RegistoEpoca>) => ({ grupo: 'ago_mai', epoca, tabelas: {}, campeoes: {}, tacas: {}, supertacas: {}, continentais: {}, playoffsCampeao: {}, playoffsSubida: {}, barragens: {}, movimentos: [], jogadores: {}, acesso: {}, coeficientes: {}, bonusProxima: [], ...x }) as unknown as RegistoEpoca;
const temporada = (ano: number, camp: Record<string, [number, number]>, dia: number, terminada = true) => ({ ano, grupo: 'ago_mai', playoffsCampeao: new Map(), tacas: new Map(), supertacas: new Map(), continentais: new Map(),
  ligas: new Map(Object.entries(camp).map(([id, [c, v]]) => [id, { terminada: () => terminada, posicao: (n: number) => (n === 1 ? c : v), jogos: [{ diaAbs: dia }] }])) }) as unknown as Temporada;

describe('títulos dos clubes: importação', () => {
  it('liga só pelo fm_uid, sem repetidos, e guarda o grupo e o ano de fundação', async () => {
    const { w, a, indice, relatorio, s } = await cenario();
    expect(relatorio).toMatchObject({ lidas: 14, repetidas: 1, semUid: 1, comUid: 12, foraDoJogo: 1, uidsDesconhecidos: [], clubesComTitulos: 2 });
    expect(indice.linhas.length).toBe(13 * 6);
    expect(indice.semLigacao).toEqual([w.clubes[s].id]);
    expect(indice.fundacao).toEqual({ [w.clubes[a].id]: 1901 });
    expect(indice.grupos.sort()).toEqual(['Norte', 'Sul']);
  });

  it('um fm_uid fora da lista de clubes fica no relatório e não é atribuído a ninguém', () => {
    const r = converterTitulos(`${CAB}\n${linha({ comp: ENG1, tipo: 'liga', nivel: 1, epoca: '1990-91', ano: 1991, clube: 'X', uid: 5 })}\n`, [{ id: 'x', fm27: 'X', folhas: '' }], 'nome,fm_uid\nX,6\n', null);
    expect(r.relatorio.uidsDesconhecidos).toEqual(['5']);
    expect(r.indice.clubes).toEqual([]);
    expect(() => converterTitulos(TITULOS, [], null, null)).toThrow(/futceo_clubes_fm27/);
  });

  it('zip: aceita os títulos; um zip só com eles junta-se à importação anterior e usa a ligação que já havia', async () => {
    const { w, clubes, fm, indice } = await cenario();
    const zip = lerZipDadosReais(zipSync({ [`x/${F.titulos}`]: strToU8(TITULOS), 'futceo_clubes_fm27.csv': strToU8(fm) }));
    expect(Object.keys(zip.textos).sort()).toEqual([F.clubes_fm27, F.titulos].sort());
    const pasta = `/${F.overlay}`, camada: Record<string, string> = { [`${pasta}/${F.meta}/assinatura.json`]: JSON.stringify({ assinatura: 'x' }), [`${pasta}/eng/clubes.csv`]: `id,fm27,folhas_id\n${clubes.map((c) => `${c.id},${c.fm27},${c.folhas}`).join('\n')}\n` };
    const so = (textos: Record<string, string>, ant: Record<string, string>) => importarDadosReais({ textos, edicoes: null, logos: new Map() }, [], '2026-07-01', { camada: ant, imagens: null });
    const um = so(zip.textos, camada), T = `${pasta}/${F.meta}/titulos.json`;
    const x = JSON.parse(um.ficheiros[T]) as IndiceTitulos;
    expect(x.linhas).toEqual(indice.linhas);
    expect(clubesDaCamada(um.ficheiros)).toHaveLength(clubes.length);
    // Depois, só o ficheiro dos títulos: mesma ligação.
    expect((JSON.parse(so({ [F.titulos]: TITULOS }, um.ficheiros).ficheiros[T]) as IndiceTitulos).linhas).toEqual(indice.linhas);
    // Sem a lista de clubes e sem importação anterior: aviso, sem títulos.
    const semLista = so({ [F.titulos]: TITULOS }, camada);
    expect(semLista.ficheiros[T]).toBeUndefined();
    expect(JSON.stringify(semLista)).toContain('futceo_clubes_fm27.csv');
  });
});

describe('palmarés no jogo', () => {
  it('contadores, 0 em país coberto, "—" sem dados e títulos posteriores ao início de fora', async () => {
    const { w, a, b, z, s, arg } = await cenario();
    const A = vistaPalmares(w, a);
    expect(A.contadores).toEqual({ ligas: 3, tacas: 1, campeoes: 1 }); // a linha sem fm_uid e a taça da liga não contam
    expect(A.grupos.map((g) => g.id)).toEqual(['UCL', 'ENG1', 'ENG-FAC', 'ENG-EFL', 'ENG2', 'ENG3']); // europeias, liga, taças e divisões inferiores
    expect(A.grupos.at(-1)!.anos[0]).toMatchObject({ ano: 1951, grupo: 'Sul' });
    expect(vistaPalmares(w, b).contadores.ligas).toBe(1); // a liga de 2025–26 acabou antes de a carreira começar
    expect(vistaPalmares(w, z).contadores).toEqual({ ligas: 0, tacas: 0, campeoes: 0 });
    expect(vistaPalmares(w, s).contadores).toEqual({ ligas: null, tacas: null, campeoes: null }); // sem fm_uid não se sabe
    expect(vistaPalmares(w, arg).contadores).toEqual({ ligas: null, tacas: null, campeoes: null });
    expect(htmlPalmares(vistaPalmares(w, arg))).toContain('—');
    // País da UEFA fora do ficheiro: também "—", nunca 0, na Liga dos Campeões.
    const sco = w.ligas[w.pacotes.find((p) => p.manifest.id === 'sco')!.ligas[0]].clubes.at(-1)!;
    expect(vistaPalmares(w, sco).contadores).toEqual({ ligas: null, tacas: null, campeoes: null });
  });

  it('ganhar a liga soma 1; o registo da época e a prova em curso não contam duas vezes; gravação antiga mostra o que ganhou', async () => {
    const { w, a, arg } = await cenario();
    const t = temporada(2026, { ENG1: [a, a + 1] }, 20600);
    expect(vistaPalmares(w, a, [], temporada(2026, { ENG1: [a, a + 1] }, 20600, false)).contadores.ligas).toBe(3);
    expect(vistaPalmares(w, a, [], t).contadores.ligas).toBe(4);
    // No fecho a mesma época está no registo e ainda na temporada: uma só vez. Reler o registo (gravação) dá o mesmo.
    const R = JSON.parse(JSON.stringify([registo(2026, { campeoes: { ENG1: a } })])) as RegistoEpoca[];
    expect(vistaPalmares(w, a, R, t)).toEqual(vistaPalmares(w, a, JSON.parse(JSON.stringify(R)), t));
    const v = vistaPalmares(w, a, R, t);
    expect(v.contadores.ligas).toBe(4);
    expect(v.noJogo).toBe(1);
    expect(v.grupos.find((g) => g.id === 'ENG1')!.anos.at(-1)).toMatchObject({ ano: 2027, jogo: true });
    expect(htmlPalmares(v)).toContain('nesta carreira');
    // Clube de um país sem ficheiro: "—" até ganhar no jogo.
    expect(vistaPalmares(w, arg, [registo(2026, { tacas: { 'ENG-FAC': { vencedor: arg, finalista: a, final: '' } } as never })]).contadores).toMatchObject({ ligas: null, tacas: 1 });
  });

  it('Escritório: separa os títulos de antes dos ganhos por nós, em destaque; sem registo mostra "—" e nunca 0', async () => {
    const { w, a, z, arg } = await cenario();
    const antes = htmlPalmaresEscritorio(vistaPalmares(w, a), 'Alfa');
    expect(antes).toContain('Ainda não ganhámos nenhum título');
    expect(antes).not.toMatch(/pe-trofeu|pe-mais/);
    const R = [registo(2026, { campeoes: { ENG1: a }, tacas: { 'ENG-FAC': { vencedor: a, finalista: a + 1, final: '' } } as never }), registo(2027, { campeoes: { ENG1: a } })];
    const p = vistaPalmares(w, a, R), h = htmlPalmaresEscritorio(p, 'Alfa');
    expect(p.noJogo).toBe(3);
    expect(h).toContain(`<span>Antes de nós</span><b class="num">${p.total - 3}</b>`);
    expect(h).toContain('<span>Connosco</span><b class="num">3</b>');
    expect(h.match(/class="pe-trofeu"/g)).toHaveLength(3);
    expect(h).toContain('+2 nossos');
    // Os nossos do mais recente para o mais antigo.
    expect(h.indexOf('Época 2027')).toBeLessThan(h.indexOf('Época 2026'));
    expect(htmlPalmaresEscritorio(vistaPalmares(w, z), 'Zeta')).toContain('O Zeta ainda não tem títulos.');
    const sem = htmlPalmaresEscritorio(vistaPalmares(w, arg), 'Sul');
    expect(sem).toContain('<span>Antes de nós</span><b class="num">—</b>');
    expect(sem).toContain('Não há registo dos títulos anteriores');
  });

  it('modo gerado: ninguém tem palmarés até ganhar, e o registo antigo sem supertaças serve', async () => {
    const { w } = await cenario(); definirTitulos(null);
    const c = w.ligas[0].clubes[0], id = w.ligas[0].regras.id;
    expect(vistaPalmares(w, c)).toMatchObject({ total: 0, dados: false, contadores: { ligas: null, tacas: null, campeoes: null } });
    const antigo = registo(2027, { campeoes: { [id]: c } }); delete (antigo as { supertacas?: unknown }).supertacas;
    expect(vistaPalmares(w, c, [antigo]).contadores.ligas).toBe(1);
  });

  it('página da competição: campeões por época com o mesmo total do palmarés; sem fm_uid fica só o nome', async () => {
    const { w, a } = await cenario(), R = [registo(2026, { campeoes: { ENG1: a } })];
    const L = historicoDaCompeticao(w, 'ENG1', R), rank = rankingTitulos(w, 'ENG1', L);
    expect(rank.find((x) => x.idx === a)).toMatchObject({ titulos: 4, noJogo: 1 });
    expect(rank.find((x) => x.clube === 'Alfa FC')).toMatchObject({ titulos: 1, idx: null });
    const anos = L.filter((x) => x.campeao && !x.grupo).map((x) => x.anoTitulo);
    expect(new Set(anos).size).toBe(anos.length); // um campeão por época
    // Séries: um campeão por grupo.
    expect(historicoDaCompeticao(w, 'ENG3', []).filter((x) => x.anoTitulo === 1951).map((x) => x.grupo)).toEqual(['Norte', 'Sul']);
  });
});

it('todos os botões tratados em eventosA3.ts e eventosA4.ts estão na lista de toques da aplicação (senão não reagem)', () => {
  const app = SELECTOR + SELECTOR_A4;
  for (const [f, ini, fim] of [['eventosA3', 'eventoA3', 'mudancaA3'], ['eventosA4', 'eventoA4', 'mudancaA4']]) {
    const src = readFileSync(`src/ui/${f}.ts`, 'utf8'), a = src.indexOf(`export async function ${ini}`), b = src.indexOf(`export function ${fim}`);
    expect(a > 0 && b > a, f).toBe(true);
    const chaves = [...src.slice(a, b).matchAll(/if \(d\.([a-zA-Z]+)/g)].map((m) => m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
    expect(chaves.length).toBeGreaterThan(20);
    expect(chaves.filter((k) => !app.includes(`[data-${k}]`)), f).toEqual([]);
  }
});

describe('marcos do palmarés na imprensa', () => {
  const tipos = (w: World, t: Temporada, R: RegistoEpoca[] = []) => marcosPalmares(w, 20600, 20606, R, t).map((m) => m.titulo);
  it('primeiro título, jejum, recorde e recorde igualado; nada sem dados nem fora da semana', async () => {
    const { w, a, b, z, arg } = await cenario();
    expect(tipos(w, temporada(2026, { ENG1: [z, a] }, 20601))).toEqual(['Primeiro título da história']);
    expect(tipos(w, temporada(2026, { ENG2: [a, z] }, 20601))).toEqual(['Fim de um jejum de 46 anos']);
    // Já é o recordista: ganhar outra vez logo a seguir não é marco.
    expect(tipos(w, temporada(2027, { ENG1: [a, z] }, 20601), [registo(2026, { campeoes: { ENG1: a } })])).toEqual([]);
    const g3 = (ano: number, c: number) => registo(ano, { campeoes: { ENG3: c } });
    expect(tipos(w, temporada(2028, { ENG3: [a, z] }, 20601), [g3(2026, b), g3(2027, a)])).toEqual(['Recorde de títulos']);
    expect(tipos(w, temporada(2029, { ENG3: [a, z] }, 20601), [g3(2026, b), g3(2027, b), g3(2028, a)])).toEqual(['Recorde de títulos igualado']);
    expect(tipos(w, temporada(2026, { ENG1: [z, a] }, 20599))).toEqual([]);
    expect(tipos(w, temporada(2026, { ENG1: [arg, a] }, 20601))).toEqual([]);
    definirTitulos(null);
    expect(tipos(w, temporada(2026, { ENG1: [z, a] }, 20601))).toEqual([]);
  });

  it('passa pelo sistema de imprensa com um máximo por semana', async () => {
    const { w, a, z } = await cenario(), eng = w.pacotes.find((p) => p.manifest.id === 'eng')!;
    const t = temporada(2026, Object.fromEntries(eng.ligas.map((l, i) => [w.ligas[l].regras.id, [w.ligas[l].clubes[i + 4], a]])), 20601);
    const im = new Imprensa(w), P = im as unknown as { palmares(s: number, d: number, t: Temporada[], r: RegistoEpoca[], c: number): void };
    P.palmares(20600, 20606, [t], [], z);
    const N = im.itens.filter((x) => x.cat === 'titulo');
    expect(N.length).toBeGreaterThan(0);
    expect(N.length).toBeLessThanOrEqual(MARCOS_PALMARES.por_semana);
  });
});

describe('Escolhe o teu clube', () => {
  it('escalas: estrelas pela reputação mundial, percentis e graus pela configuração', () => {
    expect([95, 90, 89, 46, 28, 5].map(estrelasReputacao)).toEqual([5, 5, 4.5, 2, 1, 0.5]);
    expect(percentis([1, 2, 3, 4])).toEqual([12.5, 37.5, 62.5, 87.5]);
    expect(percentis([7, 7])).toEqual([50, 50]);
    expect([0, 9, 10, 35, 65, 90, 100].map(grauDe)).toEqual([0, 0, 1, 2, 3, 4, 4]);
    expect(ESCOLHA_CLUBE.graus).toEqual(['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta']);
  });

  it('cartões de todos os clubes com liga, com os campos do jogo e sem mexer no mundo', async () => {
    const { w: base, a: aB, indice } = await cenario(), idA = base.clubes[aB].id, s = new Sessao(fontePacotes());
    await s.novoMundo(2026); definirTitulos(indice); // os objectivos do dono só existem com a carreira preparada
    const w = s.w!, a = w.clubes.findIndex((k) => k.id === idA), rep = [...w.reputacao], caixa = [...w.economia!.clubes.caixa];
    const m = cartoesClubes(w);
    expect(m.size).toBe(w.clubes.filter((_, c) => w.liga[c] >= 0).length);
    for (const k of m.values()) {
      expect(k.estrelas).toBeGreaterThanOrEqual(0.5); expect(k.estrelas).toBeLessThanOrEqual(5);
      expect(k.expectativa).toBeTruthy(); expect(k.verba).toBeGreaterThanOrEqual(0);
      for (const g of [k.adeptos, k.formacao, k.estabilidade]) expect([0, 1, 2, 3, 4]).toContain(g);
    }
    expect(m.get(a)!.titulos).toEqual({ ligas: 3, tacas: 1, campeoes: 1 });
    expect([...w.reputacao]).toEqual(rep); expect([...w.economia!.clubes.caixa]).toEqual(caixa);
  });

  const cartao = { idx: 0, id: 'c1', nome: 'Clube', cidade: 'Vila Nova', cores: ['#0a0a30', '#ffffff'] as [string, string], reputacao: 60, estadio: 'Campo', capacidade: 5000, caixa: 123456789,
    estrelas: 2.5, fundacao: 1904 as number | null, titulos: { ligas: 0, tacas: 2, campeoes: null } as { ligas: number | null; tacas: number | null; campeoes: number | null }, verba: 5_300_000 as number | null, expectativa: 'Ser campeão nacional' as string | null, adeptos: 4 as const, formacao: 0 as const, estabilidade: null };
  const pais = (...c: Partial<typeof cartao>[]): PaisEscolha => ({ id: 'por', nome: 'Portugal', ligas: [{ id: 'POR1', nome: 'Liga', nivel: 1, clubes: c.map((x) => ({ ...cartao, ...x })) }] });

  it('mostra os cartões pedidos, sem equipamentos nem valor do clube, e "—" no que falta', () => {
    const p = pais({}, { id: 'c2', fundacao: null, verba: null, expectativa: null, estadio: '', capacidade: 0, titulos: { ligas: null, tacas: null, campeoes: null } }), l = p.ligas[0];
    const h = htmlClubeEscolha(p, l, l.clubes[0]);
    for (const t of ['Portugal', 'Fundado em', '1904', 'Ligas nacionais', 'Taças nacionais', 'Liga dos Campeões', 'Estádio', 'Verba de transferências', '€5,3 M', 'A direcção espera', 'Ser campeão nacional', 'Apoio dos adeptos', 'Instalações da formação', 'Estabilidade financeira', 'Muito alta', 'Muito baixa', '2,5 estrelas']) expect(h).toContain(t);
    expect(h).not.toMatch(/equipamento|camisola|valor do clube|valor de mercado|masculin|feminin|<img[^>]*perfil/i);
    expect(h).not.toContain('123'); // a caixa não aparece
    expect(h).toContain('<b>0</b>'); // coberto e sem títulos
    const v = htmlClubeEscolha(p, l, l.clubes[1]);
    expect(v.match(/—/g)!.length).toBeGreaterThanOrEqual(8);
    expect(v).not.toMatch(/null|undefined|NaN/);
  });

  it('nomes compridos encolhem, as cores escuras clareiam e as estrelas aceitam meias', () => {
    const p = pais({ nome: 'Inverness Caledonian Thistle' }, { nome: 'Borussia Mönchengladbach' }), l = p.ligas[0];
    expect(htmlClubeEscolha(p, l, l.clubes[0])).toContain('ec-nome muito-longo');
    expect(htmlClubeEscolha(p, l, l.clubes[1])).toContain('ec-nome longo');
    expect(corAcento('#000000')).not.toBe('#000000');
    expect(corAcento('zzz')).toMatch(/^#[0-9a-f]{6}$/);
    expect(htmlEstrelas(4.5)).toContain('width:50%');
  });

  it('pesquisa por nome ou cidade sem acentos e filtros de país, liga, reputação e finanças', () => {
    const P = [pais({ nome: 'Académico', reputacao: 40, id: 'x1' }, { nome: 'União', reputacao: 80, id: 'x2', estabilidade: 3 as never })], f = { texto: '', pais: '', liga: '', rep: 0, fin: 0 };
    const ids = (o: Partial<typeof f>) => procurar(P, { ...f, ...o }).map((a) => a.c.id);
    expect(ids({})).toEqual(['x2', 'x1']);
    expect(ids({ texto: 'academ' })).toEqual(['x1']);
    expect(ids({ texto: 'vila' })).toHaveLength(2);
    expect(ids({ rep: 70 })).toEqual(['x2']);
    expect(ids({ fin: 3 })).toEqual(['x2']);
    expect(ids({ pais: 'esp' })).toEqual([]);
  });
});

const REAL = new URL('../data/fm27/titulos_clubes.csv', import.meta.url).pathname;
describe.skipIf(DATA_SOURCE !== 'fm27' || !COM_FM27 || !existsSync(REAL))('títulos reais (só com a importação local)', () => {
  it('3679 linhas, sem repetidos, todos os fm_uid na lista de clubes, e os totais pedidos', async () => {
    const w = await mundo(), linhas = readFileSync(REAL, 'utf8').trim().split(/\r?\n/).length - 1;
    expect(linhas).toBe(3679);
    const rel = (JSON.parse(readFileSync(new URL('../packs-fm27/_fm27/titulos.json', import.meta.url), 'utf8')) as IndiceTitulos);
    // As do Prompt 29 e, com o palmarés de 2026/27 (Prompt 33), as que só existem nesse (tests/palmares2026.test.ts).
    expect(rel.linhas.length / 6).toBe(rel.cobertos ? 3679 + 1266 : 3679);
    const c = (n: string) => { const v = vistaPalmares(w, w.clubes.findIndex((k, i) => k.nome === n && w.liga[i] >= 0)).contadores; return [v.ligas, v.tacas, v.campeoes]; };
    expect(c('Real Madrid')).toEqual([36, 20, 15]); expect(c('FC Barcelona')).toEqual([29, 32, 5]); expect(c('Liverpool')).toEqual([20, 8, 6]); expect(c('Bayern de Munique')).toEqual([35, 21, 6]);
    expect(c('Inter de Milão')).toEqual([21, 10, 3]); expect(c('SL Benfica')).toEqual([38, 26, 2]); expect(c('Paris Saint-Germain')).toEqual([14, 16, 2]); expect(c('Ajax')).toEqual([36, 20, 4]);
    expect(c('Boca Juniors')).toEqual([null, null, null]);
  });
});
