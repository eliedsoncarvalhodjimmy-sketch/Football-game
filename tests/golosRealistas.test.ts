// 29/12/2026 (pedido do utilizador): estatísticas por clube e por prova (jogos incluídos), golos dos foras de série, gigantes na 1.ª
// época e tecto dos negócios mais caros. Mundo gerado.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { AJUSTE_GOLOS, JOGO_2D } from '../src/config/match2d/fase6.ts';
import { factorGolos } from '../src/match/jogo2d.ts';
import { inspiracao, revelacao } from '../src/match/autores.ts';
import { PRECO } from '../src/config/valor.ts';
import { AUTORES } from '../src/config/motor.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { Passagens, migrarPassagens, provaBase } from '../src/players/passagens.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { N_CAT_COMP } from '../src/players/store.ts';
import { tectoComprador, valorMercado } from '../src/mercado/valor.ts';
import type { VistaCompeticoes } from '../src/jogo/vistasA4.ts';
import type { VistaJogador } from '../src/jogo/vistas.ts';

describe('passagens (unidade)', () => {
  it('separa por clube e por prova, junta as fases da mesma prova e cresce sem perder linhas', () => {
    const p = new Passagens();
    p.somar(7, 1, 'ENG1', { jogos: 1, golos: 2 }); p.somar(7, 1, 'UCL', { jogos: 1 }); p.somar(7, 1, 'UCL_ko', { jogos: 1, golos: 1 });
    p.somar(7, 2, 'ESP1', { jogos: 3, golos: 1, assist: 2 });
    expect(p.de(7).map((x) => [x.clube, x.comp, x.jogos, x.golos])).toEqual([[1, 'ENG1', 1, 2], [1, 'UCL', 2, 1], [2, 'ESP1', 3, 1]]);
    expect(p.noClube(7, 1)).toEqual({ jogos: 3, golos: 3, assist: 0 });
    expect(p.daProva('ESP1')).toHaveLength(1);
    for (let j = 100; j < 3100; j++) p.somar(j, j % 20, 'POR1', { jogos: 1, golos: 1 });
    expect(p.daProva('POR1')).toHaveLength(3000);
    expect(p.noClube(7, 2)).toEqual({ jogos: 3, golos: 1, assist: 2 });
    p.limpar();
    expect(p.de(7)).toEqual([]);
  });
});

describe('golos do motor 2D acertados aos esperados (unidade)', () => {
  it('sobe com os golos esperados, compensa o estilo e fica entre os limites', () => {
    const estilos = Object.keys(AJUSTE_GOLOS.ataque);
    for (const e of estilos) for (const o of estilos) {
      let antes = 0;
      for (const x of [0, 0.3, 0.8, 1.4, 2.2, 3.5, 6]) {
        const f = factorGolos(e, o, x);
        expect(f).toBeGreaterThanOrEqual(Math.max(antes, AJUSTE_GOLOS.limites[0]));
        expect(f).toBeLessThanOrEqual(AJUSTE_GOLOS.limites[1]);
        antes = f;
      }
    }
    expect(factorGolos('tiki_taka', 'bloco_medio_baixo', 1.5)).toBeGreaterThan(factorGolos('gegenpressen', 'bloco_medio_baixo', 1.5));
  });
});

describe('época a meio (mundo gerado)', () => {
  let s: Sessao;
  beforeAll(async () => {
    const activo = JOGO_2D.activo;
    (JOGO_2D as { activo: boolean }).activo = false;
    try {
      s = new Sessao(fontePacotes());
      const paises = await s.novoMundo(2026);
      s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
      while (s.hoje < Date.UTC(2027, 2, 1) / 864e5) s.avancar();
    } finally { (JOGO_2D as { activo: boolean }).activo = activo; }
  }, 240_000);

  it('os golos e os jogos de cada prova batem certo com os jogos disputados', () => {
    const w = s.w!, st = w.jogadores!, t = s.sim!.temporada!, p = w.passagens!;
    for (const id of ['ENG1', 'ESP1', 'POR1']) {
      const golos = t.jogos.filter((g) => g.ev && provaBase(g.comp) === id).reduce((a, g) => a + g.ev!.m[0].length + g.ev!.m[1].length, 0);
      expect(p.daProva(id).reduce((a, x) => a + x.golos, 0), id).toBe(golos);
      expect(golos).toBeGreaterThan(300);
    }
    for (let j = 0; j < st.n; j += 37) {
      const l = p.de(j);
      let k = 0;
      for (let c = 0; c < N_CAT_COMP; c++) k += st.kJogos[j * N_CAT_COMP + c];
      expect(l.reduce((a, x) => a + x.jogos, 0), st.nomes[j]).toBe(k);
    }
  });

  it('quem mudou de liga a meio da época não leva os golos: cada liga e cada clube com os seus', () => {
    const w = s.w!, st = w.jogadores!, p = w.passagens!;
    const ligas = new Map(w.ligas.map((l) => [l.regras.id, l]));
    // Alguém que jogou (e marcou) em duas ligas diferentes nesta época.
    const j = Array.from({ length: st.n }, (_, x) => x).filter((x) => { const l = p.de(x).filter((y) => ligas.has(y.comp) && y.golos > 0); return new Set(l.map((y) => y.comp)).size > 1 && st.clube[x] >= 0; })
      .sort((a, b) => st.eGolos[b] - st.eGolos[a])[0];
    expect(j).toBeDefined();
    const l = p.de(j).filter((x) => ligas.has(x.comp));
    for (const x of l) expect(ligas.get(x.comp)!.clubes, `${st.nomes[j]} ${x.comp}`).toContain(x.clube);
    const f = (s.vista({ ecra: 'jogador', jogador: st.ids[j] }) as unknown as { dados: VistaJogador }).dados;
    expect(new Set(f.porComp.map((x) => x.clube).filter(Boolean)).size).toBeGreaterThan(1);
    expect(f.porComp.reduce((a, x) => a + (x.comp.startsWith('Selecção') ? 0 : x.golos), 0)).toBe(st.eGolos[j]);
    expect(f.carreira.epocas.filter((x) => x.actual).length).toBeGreaterThan(1);
    // Ecrã da competição: com os jogos nessa prova e o clube por que os fez.
    for (const id of ['ENG1', 'POR1', 'UCL']) {
      const c = (s.vista({ ecra: 'competicoes', comp: id }) as unknown as { dados: VistaCompeticoes }).dados;
      expect(c.marcadores.length, id).toBeGreaterThan(5);
      for (const x of [...c.marcadores, ...c.assistentes]) expect(x.j, `${id} ${x.nome}`).toBeGreaterThan(0);
      if (id !== 'UCL') { const nomes = new Set(ligas.get(id)!.clubes.map((k) => w.clubes[k].nome)); for (const x of c.marcadores) expect(nomes.has(x.clube), x.clube).toBe(true); }
    }
  });

  it('gravação antiga (sem o registo): os golos por clube refazem-se dos jogos e os totais de jogos mantêm-se', () => {
    const w = s.w!, st = w.jogadores!, t = s.sim!.temporada!, bom = w.passagens!;
    try {
      w.passagens = null;
      migrarPassagens(w, t.jogos, (c) => t.catComp(c), t.base);
      const novo = w.passagens as unknown as Passagens;
      for (const id of ['ENG1', 'ESP1', 'POR1', 'UCL']) {
        const g = (p: Passagens) => p.daProva(id).filter((x) => x.golos).map((x) => `${x.j}:${x.golos}`).sort().join();
        expect(g(novo), id).toBe(g(bom));
      }
      // (Quem ficou sem clube a meio da época fica em «Outras»: a gravação antiga não diz por quem jogou.)
      const n = (p: Passagens, j: number) => p.de(j).reduce((a, x) => a + x.jogos, 0);
      // Com os dados reais há mais dispensados a meio da época: esses contam-se à parte e o limite vale para os que têm clube.
      const js = Array.from({ length: st.n }, (_, j) => j).filter((j) => n(bom, j) > 0 && (DATA_SOURCE !== 'fm27' || st.clube[j] >= 0));
      expect(js.filter((j) => n(novo, j) !== n(bom, j)).length).toBeLessThan(js.length * 0.002);
    } finally { w.passagens = bom; }
  });

  it('os melhores finalizadores destacam-se e as ligas não são cópias umas das outras', () => {
    const w = s.w!, st = w.jogadores!, p = w.passagens!;
    expect(AUTORES.golo.expoente).toBeGreaterThan(3);
    const topo = ['ENG1', 'ESP1', 'ITA1', 'GER1', 'FRA1', 'POR1'].map((id) => p.daProva(id).map((x) => x.golos).sort((a, b) => b - a).slice(0, 8));
    for (const x of topo) expect(x[0]).toBeGreaterThanOrEqual(10);
    expect(new Set(topo.map((x) => x.join())).size).toBe(topo.length);
    expect(new Set(topo.map((x) => x[0])).size).toBeGreaterThan(2);
    // Pontas-de-lança titulares: o terço com melhor OVR marca bem mais por jogo do que o terço com pior.
    const pl = Array.from({ length: st.n }, (_, j) => j).filter((j) => st.eJogos[j] >= 15 && st.clube[j] >= 0 && POSICOES[st.posNat[j]] === 'PL');
    const av = pl.sort((a, b) => st.ovrNat(b) - st.ovrNat(a)), n = Math.floor(av.length / 3);
    const m = (l: number[]) => l.reduce((a, j) => a + st.eGolos[j], 0) / l.reduce((a, j) => a + st.eJogos[j], 0);
    expect(m(av.slice(0, n))).toBeGreaterThan(m(av.slice(-n)) * 1.02);
  });

  it('fora de série: regular e acima dos outros; revelação: rara, só avançados comuns, muda de época para época', () => {
    const w = s.w!, st = w.jogadores!, epoca = w.epoca, F = AUTORES.fora_de_serie, R = AUTORES.revelacao;
    const av = Array.from({ length: st.n }, (_, j) => j).filter((j) => st.clube[j] >= 0 && ['PL', 'EE', 'ED'].includes(POSICOES[st.posNat[j]]));
    const stat = (nota: number) => { const x = av.map((j) => inspiracao(w, j, 'golo', nota) / (1 + revelacao(w, j) * (R.golo - 1))), m = x.reduce((a, b) => a + b, 0) / x.length; return { m, d: Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length) / m }; };
    const comum = stat(1), topo = stat(F.cheia);
    expect(topo.m).toBeGreaterThan(comum.m * 1.05);
    expect(topo.d).toBeLessThan(comum.d);
    const rev = () => av.filter((j) => revelacao(w, j) > 0);
    const a = rev();
    try {
      expect(a.length).toBeGreaterThan(0);
      expect(a.length).toBeLessThan(av.length * R.chance * 2);
      for (const j of a) { expect(st.ovrNat(j)).toBeGreaterThan(R.ovr[0] - R.rampa); expect(st.ovrNat(j)).toBeLessThan(R.ovr[1] + R.rampa); }
      expect(rev()).toEqual(a);
      w.epoca = epoca + 1;
      const b = rev();
      expect(b.filter((j) => a.includes(j)).length).toBeLessThan(Math.max(2, a.length / 2));
    } finally { w.epoca = epoca; }
    expect(rev()).toEqual(a);
  });

  it('tecto do comprador: 150 M€ para a maioria; mais só com jogador, finanças e arquétipo que o justifiquem', () => {
    const w = s.w!, st = w.jogadores!, m = w.mercado!, e = w.economia!, K = PRECO.caro, dia = s.hoje;
    const topo = Array.from({ length: st.n }, (_, j) => j).filter((j) => st.clube[j] >= 0).map((j) => [j, valorMercado(w, j, dia, e.inflacao)] as const).sort((a, b) => b[1] - a[1]).slice(0, 40);
    for (const [j, v] of topo) for (let c = 0; c < e.clubes.n; c += 3) {
      const t = tectoComprador(w, m, j, c, dia, v), rico = e.clubes.receitaPrevista[c] >= K.grande.receita && e.clubes.saude[c] === 0;
      expect(t).toBeLessThanOrEqual(K.excepcional.tecto);
      if (!rico) expect(t).toBeLessThan(K.limiar);
    }
    expect(PRECO.preco_maximo).toBe(K.excepcional.tecto);
    // Um jogador banal nunca passa dos 150 M€, por muito rico que seja o comprador.
    const banal = topo.at(-1)![0], rico = [...Array(e.clubes.n).keys()].sort((a, b) => e.clubes.receitaPrevista[b] - e.clubes.receitaPrevista[a])[0];
    expect(tectoComprador(w, m, banal, rico, dia, 20e6)).toBeLessThan(K.limiar);
  });
});
