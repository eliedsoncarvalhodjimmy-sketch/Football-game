// Mundo das selecções (15/12/2026): janelas FIFA, competições internacionais, estatísticas, seleccionadores.
import { describe, it, expect, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import { diaInicioMundo, type World } from '../src/engine/world.ts';
import { baseDias } from '../src/engine/calendar/datas.ts';
import { CONFEDERACAO } from '../src/config/competicoesSelecoes.ts';
import { SELECOES_NACIONAIS } from '../src/config/selecoesNacionais.ts';
import { CALENDARIO } from '../src/config/calendario.ts';
import type { JogoSel } from '../src/selecoes/mundoSelecoes.ts';

let w: World;
let caps0: Uint16Array;
const iso = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);
beforeAll(async () => {
  w = await mundo();
  caps0 = w.jogadores!.internacionalizacoes.slice();
  const s = w.selecoes!, d0 = diaInicioMundo();
  for (let d = d0; d < baseDias(2030) + 30; d++) s.dia(d);
}, 900_000);

const jogosDe = (id: string): JogoSel[] => { const c = w.selecoes!.comp(id)!; return [...c.grupos.flatMap((g) => g.jogos), ...c.ko.flatMap((r) => r.jogos), ...c.soltos]; };

describe('mundo das selecções', () => {
  it('todas as selecções têm confederação', () => {
    for (const s of SELECOES_NACIONAIS) expect(CONFEDERACAO[s.codigo], s.codigo).toBeDefined();
  });

  it('janelas FIFA de 2026/27 nas datas do utilizador; as paragens do calendário dos clubes batem com elas', () => {
    const j = w.selecoes!.janelas.filter((x) => x.id.endsWith('-2026')).map((x) => [iso(x.ini), iso(x.fim), x.jogos.length]);
    expect(j).toEqual([['2026-09-21', '2026-10-06', 4], ['2026-11-09', '2026-11-17', 2], ['2027-03-22', '2027-03-30', 2], ['2027-06-07', '2027-06-15', 2]]);
    const b = baseDias(2026), paragens = CALENDARIO.modelos.ago_mai.paragens_selecoes;
    for (const x of w.selecoes!.janelas.filter((x) => x.id.endsWith('-2026') && !x.id.startsWith('jun'))) for (const d of x.jogos) expect(paragens).toContain(Math.floor((d - b) / 7));
  });

  it('ciclo de 4 anos: Liga das Nações, qualificações, CAN/Ásia/Gold Cup, Europeu + Copa América, Mundial com 48', () => {
    const s = w.selecoes!;
    for (const id of ['UNL-2026', 'CAN-2027', 'ASIA-2027', 'GOLD-2027', 'QEURO-2028', 'EURO-2028', 'COPA-2028', 'UNL-2028', 'QMUNDIAL-2030', 'QMUNDIAL-2030-UEFA', 'MUNDIAL-2030']) {
      const c = s.comp(id);
      expect(c, id).toBeDefined();
      expect(c!.terminada, id).toBe(true);
      if (!id.startsWith('Q')) expect(c!.vencedor, id).toBeTruthy();
      for (const j of jogosDe(id)) expect(j.gc, `${id} ${iso(j.dia)}`).toBeDefined();
    }
    expect(s.comp('QEURO-2028')!.apurados).toHaveLength(24);
    expect(new Set(s.comp('EURO-2028')!.grupos.flatMap((g) => g.equipas)).size).toBe(24);
    const m = new Set(s.comp('MUNDIAL-2030')!.grupos.flatMap((g) => g.equipas));
    expect(m.size).toBe(48);
    expect(m.has('NZL')).toBe(true);
    expect(m.has('RUS')).toBe(false); // suspensa
    expect(s.comp('MUNDIAL-2030')!.ko.map((r) => r.ronda)).toEqual(['1/16', 'oitavos', 'quartos', 'meias', 'final']);
    // Torneios de Verão entre Junho e Julho; o Mundial acaba antes dos prémios (29 de Julho).
    expect(iso(s.comp('MUNDIAL-2030')!.inicio).slice(5, 7)).toBe('06');
    expect(s.comp('MUNDIAL-2030')!.fim).toBeLessThan(Math.floor(Date.UTC(2030, 6, 29) / 864e5));
  });

  it('cada selecção joga no máximo um jogo por dia; os amigáveis só para quem não tem jogo oficial', () => {
    const s = w.selecoes!, porDia = new Map<number, string[]>();
    for (const c of s.comps) for (const j of jogosDe(c.id)) { const a = porDia.get(j.dia) ?? []; a.push(j.casa, j.fora); porDia.set(j.dia, a); }
    for (const [d, eqs] of porDia) expect(new Set(eqs).size, iso(d)).toBe(eqs.length);
  });

  it('estatísticas: golos com marcador da selecção, internacionalizações somadas', () => {
    const s = w.selecoes!, st = w.jogadores!;
    let golos = 0;
    for (const c of s.comps) for (const j of jogosDe(c.id)) {
      if (j.gc === undefined) continue;
      expect(j.golos!.length).toBe(j.gc! + j.gf!);
      for (const g of j.golos!) { if (g.j < 0) continue; expect(st.paises[st.pais[g.j]]).toBe(g.eq); if (g.a >= 0) expect(g.a).not.toBe(g.j); }
      golos += j.gc! + j.gf!;
    }
    expect(golos).toBeGreaterThan(1000);
    const subiram = [...st.internacionalizacoes].filter((x, j) => x > caps0[j]).length;
    expect(subiram).toBeGreaterThan(500);
  });

  it('prémios: o vencedor do Mundial ganha pontos de selecção; quem não foi convocado não', () => {
    const s = w.selecoes!, st = w.jogadores!, m = s.comp('MUNDIAL-2030')!;
    const [j] = [...m.jogosJog.entries()].filter(([j]) => st.paises[st.pais[j]] === m.vencedor).sort((a, b) => b[1] - a[1])[0];
    const p = s.pontosPremio(j, 2030);
    expect(p.titulos).toBeGreaterThan(20);
    const fora = [...Array(st.n).keys()].find((x) => st.clube[x] >= 0 && !s.estat.get(2030)?.has(x))!;
    expect(s.pontosPremio(fora, 2030)).toEqual({ titulos: 0, rendimento: 0 });
  });

  it('seleccionadores: um por selecção, ninguém em dois sítios; há despedimentos e renovações', () => {
    const s = w.selecoes!, ids = new Set<string>();
    for (const c of s.codigos) {
      const t = s.treinadores.get(c)!;
      expect(t.selecao).toBe(c);
      expect(t.clube).toBe(-1);
      expect(ids.has(t.id)).toBe(false);
      ids.add(t.id);
    }
    const livres = new Set(w.economia!.mercadoT.livres.map((t) => t.id));
    for (const id of ids) expect(livres.has(id)).toBe(false);
    for (const t of w.motor!.treinadores) expect(t.selecao).toBeUndefined();
    expect(s.noticias.some((n) => n.texto.includes('despede'))).toBe(true);
    expect(s.noticias.some((n) => n.texto.includes('renova'))).toBe(true);
    expect(s.noticias.some((n) => /despede o seleccionador (.+) \(.*\); \1 é o novo/.test(n.texto))).toBe(false);
  });
});

describe('selecções na carreira', () => {
  it('mensagem do adjunto com os nossos convocados, globo no calendário, ecrã com convocatórias e competições', async () => {
    const { Sessao } = await import('../src/jogo/sessao.ts');
    const { fontePacotes } = await import('../src/data/fonteNode.ts');
    const { htmlSelecoes } = await import('../src/ui/ecraSelecoes.ts');
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    // O clube com mais jogadores convocáveis (os melhores do seu país).
    const w0 = a.w!, s0 = w0.selecoes!, conta = new Map<number, number>();
    for (const js of s0.convocados.values()) for (const j of js) conta.set(w0.jogadores!.clube[j], (conta.get(w0.jogadores!.clube[j]) ?? 0) + 1);
    const ids = new Set(paises.flatMap((p) => p.ligas.flatMap((l) => l.clubes.map((c) => c.id))));
    const [c] = [...conta.entries()].filter(([k]) => k >= 0 && ids.has(w0.clubes[k].id)).sort((x, y) => y[1] - x[1])[0];
    a.comecar(w0.clubes[c].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, jan = w.selecoes!.janelas[0];
    const cal = a.vista({ ecra: 'calendario' });
    if (cal.ecra !== 'calendario') throw new Error();
    expect(cal.dados.paragens).toContain(jan.jogos[0]);
    expect(cal.dados.selecoes[jan.jogos[0]]).toContain('Janela FIFA');
    // Taça e continentais (16/12/2026): as rondas por sortear aparecem no calendário enquanto o clube está em prova.
    const ps = cal.dados.jogos.filter((j) => j.porSortear);
    expect(ps.some((j) => j.tipo === 'taca')).toBe(true);
    for (const j of ps) { expect(j.adv).toBe('Por sortear'); expect(j.resultado).toBe(''); }
    const t0 = Date.now();
    while (a.hoje <= jan.ini - 7) a.avancarDia();
    console.log('dias até à convocatória', Date.now() - t0, 'ms');
    const m = w.gabinete!.mensagens.find((x) => x.tipo === 'convocatoria')!;
    expect(m.autor).toBe('adjunto');
    expect(m.jogadores!.length).toBeGreaterThan(0);
    for (const x of m.jogadores!) expect(w.jogadores!.clube[x.j]).toBe(c);
    const r = a.vista({ ecra: 'reunioes' });
    if (r.ecra !== 'reunioes') throw new Error();
    const { htmlReunioes } = await import('../src/ui/ecraReunioes.ts');
    expect(htmlReunioes(r.dados, { filtro: 'todas' } as never)).toContain('data-ir="selecoes"');
    while (a.hoje <= jan.fim) a.avancarDia();
    const v = a.vista({ ecra: 'selecoes' });
    if (v.ecra !== 'selecoes') throw new Error();
    expect(v.dados.convocatoria).toContain('Setembro');
    expect(v.dados.comp?.id).toBe('UNL-2026');
    expect(v.dados.comp!.grupos.length).toBeGreaterThan(4);
    const h = htmlSelecoes(v.dados, { sel: '', livres: false, aba: 'competicoes' });
    expect(h).toContain('Liga das Nações');
    const h2 = htmlSelecoes(v.dados, { sel: '', livres: false });
    expect(h2).toContain('class="clic meu"');
  }, 900_000);
});
