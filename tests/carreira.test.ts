// 18/12/2026: carreira dos jogadores — jogos e golos pelo clube e pela selecção A, um só fecho por jogo.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { fecharJogoClube, fecharJogoSelecao, type Fechavel } from '../src/players/carreira.ts';
import { resumir } from '../src/match/jogo2d.ts';
import type { JogoR } from '../src/engine/competitions/base.ts';
import type { Evento2D } from '../src/engine/match2d/tipos.ts';

const soma = (a: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };

async function sessao() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
  return a;
}

describe('Carreira: internacionalizações e golos', () => {
  it('jogo conhecido: clube e selecção somam o que o jogo teve, uma vez só; autogolos e penáltis do desempate não contam', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!, c = a.clube;
    const [x, y, z] = w.plantel[c];
    const ant = (j: number) => [st.cJogos[j], st.cGolos[j], st.cAssist[j], st.internacionalizacoes[j], st.selGolos[j], st.eSelJogos[j], st.eSelGolos[j]];
    const ax = ant(x), ay = ant(y), az = ant(z);
    // Clube: x e y jogaram (y entrou do banco), z ficou no banco; x marcou 2 (um penálti no tempo de jogo), y assistiu.
    const jogo: Fechavel = {};
    expect(fecharJogoClube(w, jogo, a.hoje, [{ participantes: [x, y], marcadores: [x, x], assistencias: [y] }])).toBe(true);
    expect(fecharJogoClube(w, jogo, a.hoje, [{ participantes: [x, y], marcadores: [x, x], assistencias: [y] }])).toBe(false);
    expect(ant(x).slice(0, 3)).toEqual([ax[0] + 1, ax[1] + 2, ax[2]]);
    expect(ant(y).slice(0, 3)).toEqual([ay[0] + 1, ay[1], ay[2] + 1]);
    expect(ant(z)).toEqual(az);
    // Selecção: x jogou e marcou 1; z foi convocado mas não entrou (não está entre os que jogaram).
    const js: Fechavel = {};
    fecharJogoSelecao(w, js, a.hoje, [{ eq: 'Portugal', jogaram: [x], golos: new Map([[x, 1]]) }]);
    fecharJogoSelecao(w, js, a.hoje, [{ eq: 'Portugal', jogaram: [x], golos: new Map([[x, 1]]) }]);
    expect(ant(x).slice(3)).toEqual([ax[3] + 1, ax[4] + 1, ax[5] + 1, ax[6] + 1]);
    expect(ant(z)).toEqual(az);
    // Motor 2D: o autogolo não tem marcador; o golo normal tem.
    const reg = [
      { tick: 10, tipo: 'passe', equipa: 1, jogador: 'j7' }, { tick: 20, tipo: 'golo', equipa: 0, jogador: 'j7' },
      { tick: 30, tipo: 'remate', equipa: 0, jogador: 'j3' }, { tick: 31, tipo: 'golo', equipa: 0, jogador: 'j3' },
    ] as unknown as Evento2D[];
    const r = resumir(reg, { golos: [2, 0], xg: [1, 0], remates: [1, 0] });
    expect(r.marcadores[0]).toEqual([3]);
    expect(r.marcadores[1]).toEqual([]);
  });

  it('semanas do mundo: todos os jogos de clubes e selecções fecham uma vez; suplentes usados contam, os não usados não', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!, ms = w.selecoes!;
    const c0 = { j: st.cJogos.slice(), g: st.cGolos.slice(), ej: st.eJogos.slice(), et: st.eTitular.slice(), eg: st.eGolos.slice(), cap: st.internacionalizacoes.slice(), sg: st.selGolos.slice() };
    const estJogos = () => { const m = new Map<number, number>(); for (const e of ms.estat.values()) for (const [j, x] of e) m.set(j, (m.get(j) ?? 0) + x.jogos); return m; };
    const est0 = estJogos();
    // Até depois da janela FIFA de Outubro (jogos de clubes e de selecções).
    const jogados: JogoR[] = [];
    const imp = w.imprensa!, sem = imp.semana.bind(imp);
    imp.semana = (s, out, t) => { jogados.push(...out); sem(s, out, t); };
    const fim = Date.UTC(2026, 9, 20) / 864e5;
    while (a.hoje < fim) a.avancar();
    // Clubes: cada jogo fechado uma vez; a carreira soma o mesmo que a época (jogos e golos), jogador a jogador.
    expect(jogados.length).toBeGreaterThan(1000);
    expect(jogados.every((j) => j.fechado === 1)).toBe(true);
    let difJogos = 0, difGolos = 0, suplentesUsados = 0;
    for (let j = 0; j < st.n; j++) {
      if (st.cJogos[j] - c0.j[j] !== st.eJogos[j] - c0.ej[j]) difJogos++;
      if (st.cGolos[j] - c0.g[j] !== st.eGolos[j] - c0.eg[j]) difGolos++;
      if (st.eJogos[j] - c0.ej[j] > st.eTitular[j] - c0.et[j]) suplentesUsados++;
    }
    expect(difJogos).toBe(0);
    expect(difGolos).toBe(0);
    expect(suplentesUsados).toBeGreaterThan(100);
    const marc = jogados.reduce((s, j) => s + (j.ev ? j.ev.m[0].length + j.ev.m[1].length : 0), 0);
    expect(soma(st.cGolos) - soma(c0.g)).toBe(marc);
    // Penáltis do desempate: nunca entram nos marcadores.
    for (const j of jogados) if (j.r?.pen && j.ev) { expect(j.ev.m[0].length).toBeLessThanOrEqual(j.r.gc); expect(j.ev.m[1].length).toBeLessThanOrEqual(j.r.gf); }
    // Selecções: a internacionalização de cada jogador = jogos em que entrou (estatísticas do jogo); quem ficou no banco não ganha.
    const est1 = estJogos();
    let capsDif = 0, comCaps = 0;
    for (let j = 0; j < st.n; j++) {
      const d = st.internacionalizacoes[j] - c0.cap[j];
      if (d !== (est1.get(j) ?? 0) - (est0.get(j) ?? 0)) capsDif++;
      if (d > 0) comCaps++;
    }
    expect(comCaps).toBeGreaterThan(500);
    expect(capsDif).toBe(0);
    const cv = ms.ultimaConvocatoria()!;
    const banco = [...cv.porSelecao.values()].flat().filter((j) => st.internacionalizacoes[j] === c0.cap[j]);
    expect(banco.length).toBeGreaterThan(0);
    // Golos pela selecção = golos dos jogos com marcador.
    const golosSel = ms.comps.flatMap((x) => [...x.grupos.flatMap((g) => g.jogos), ...x.ko.flatMap((r) => r.jogos), ...x.soltos]).flatMap((g) => g.golos ?? []).filter((g) => g.j >= 0).length;
    expect(soma(st.selGolos) - soma(c0.sg)).toBe(golosSel);
  }, 900_000);

  it('recarregar a meio não conta a dobrar', async () => {
    const a = await sessao();
    // Até haver jogos oficiais (a contagem começa do zero) e mais uns dias, para recarregar a meio de uma semana com jogos.
    while (!soma(a.w!.jogadores!.cJogos)) a.avancarDia();
    for (let n = 0; n < 3; n++) a.avancarDia();
    const r = new Sessao(fontePacotes());
    await r.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(r.hoje).toBe(a.hoje);
    for (let n = 0; n < 9; n++) { a.avancarDia(); r.avancarDia(); }
    const sa = a.w!.jogadores!, sr = r.w!.jogadores!;
    expect(soma(sa.cJogos)).toBeGreaterThan(0);
    for (const k of ['cJogos', 'cGolos', 'cAssist', 'internacionalizacoes', 'selGolos'] as const) expect(Array.from(sr[k].subarray(0, sr.n)), k).toEqual(Array.from(sa[k].subarray(0, sa.n)));
  }, 600_000);

  it('uma época inteira: golos dos jogadores = golos dos jogos − autogolos; o registo por época guarda-a', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!;
    const g0 = soma(st.cGolos), ano = w.epoca;
    let golos = 0, marc = 0;
    const imp = w.imprensa!, sem = imp.semana.bind(imp);
    imp.semana = (s, out, t) => { for (const j of out) { golos += j.r!.gc + j.r!.gf; marc += j.ev ? j.ev.m[0].length + j.ev.m[1].length : 0; } sem(s, out, t); };
    while (w.epoca === ano) a.avancar();
    expect(soma(st.cGolos) - g0).toBe(marc);
    const auto = (golos - marc) / golos;
    expect(auto).toBeGreaterThan(0.01);
    expect(auto).toBeLessThan(0.06);
    // Registo da época: linhas com os jogos e golos pelo clube.
    const cr = w.carreiras!;
    let linhas = 0, golosEp = 0;
    for (let i = 0; i < cr.n; i++) if (cr.rEpoca[i] === ano && cr.rClube[i] >= 0) { linhas++; golosEp += cr.rGolos[i]; }
    expect(linhas).toBeGreaterThan(5000);
    expect(golosEp).toBeGreaterThan(marc * 0.5);
  }, 1_800_000);
});
