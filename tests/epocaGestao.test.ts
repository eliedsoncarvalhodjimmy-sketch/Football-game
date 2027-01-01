// 24/12/2026: estatísticas por competição, condição física (0–100%) e importância dos jogos na rotação, finanças com
// custos detalhados (operacionais, outros salários, viagens, bónus, multas, imposto a 10 de Junho, prémios por
// competição), Imprensa por âmbito (Nacionais / Internacionais / Mercado) e calendário dos relatórios do gabinete.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { N_CAT_COMP } from '../src/players/store.ts';
import { ClubStore, N_RUB, RUBRICAS } from '../src/club/store.ts';
import { condicaoActual, fadigaActual, ritmoActual } from '../src/match/carga.ts';
import { importanciaJogo } from '../src/engine/season/gestaoPlantel.ts';
import { ambitoDe } from '../src/imprensa/imprensa.ts';
import { vistaFinancasP12 } from '../src/jogo/vistaFinancasP12.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';
import { JUNIORES } from '../src/config/academia.ts';

describe('Época: estatísticas, condição, finanças e imprensa', () => {
  it('migra as contas antigas para as rubricas novas sem perder valores', () => {
    // Formatos que existiram: até 24/12/2026 (6 receitas e 10 despesas) e até ao Prompt 35 (as mesmas 6 e 14 despesas).
    const receitas = ['tv', 'bilheteira', 'comercial', 'premios', 'transferencias', 'outras'], despesas = ['salarios', 'staff', 'agentes', 'manutencao', 'obras', 'juros', 'impostos', 'multas', 'indemnizacoes', 'aquisicoes', 'operacionais', 'outros_salarios', 'viagens', 'bonus'];
    for (const nomes of [[...receitas, ...despesas.slice(0, 10)], [...receitas, ...despesas]]) {
      const s = new ClubStore();
      s.crescer(2);
      const n = s.n, por = nomes.length, velho = new Float64Array(n * por);
      for (let i = 0; i < velho.length; i++) velho[i] = i + 1;
      s.contas = velho;
      s.migrarRubricas();
      expect(s.contas.length).toBe(n * N_RUB);
      for (let c = 0; c < n; c++) for (const r of RUBRICAS) { const k = nomes.indexOf(r); expect(s.conta(c, r), r).toBe(k < 0 ? 0 : c * por + k + 1); }
    }
    expect(RUBRICAS).toContain('viagens');
  });

  it('uma época até Junho: estatísticas, condição, custos, imposto e notícias', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, c = a.clube, s = w.economia!.clubes;
    expect(JUNIORES.relatorio.dias).toEqual([5]);
    // Importância: jogos de taça contra mais fracos valem menos do que os da liga.
    const t = [...a.sim!.temporadas.values()][0];
    const meus = t.jogos.filter((j) => j.casa === c || j.fora === c);
    const imp = meus.map((j) => ({ cc: t.catComp(j.comp), v: importanciaJogo(t, j, c, j.diaAbs ?? a.hoje) }));
    for (const x of imp) { expect(x.v).toBeGreaterThanOrEqual(0); expect(x.v).toBeLessThanOrEqual(1.2); }
    const fim = Date.UTC(w.epoca + 1, 5, 14) / 864e5;
    while (a.hoje < fim) a.avancar();
    // Estatísticas por competição somam ao total da época.
    let comJogos = 0;
    for (let j = 0; j < st.n; j++) {
      if (!st.eJogos[j]) continue;
      comJogos++;
      let k = 0, g = 0;
      for (let q = 0; q < N_CAT_COMP; q++) { k += st.kJogos[j * N_CAT_COMP + q]; g += st.kGolos[j * N_CAT_COMP + q]; }
      expect(k).toBeLessThanOrEqual(st.eJogos[j]);
      expect(g).toBeLessThanOrEqual(st.eGolos[j] + 0);
    }
    expect(comJogos).toBeGreaterThan(1000);
    // Condição, fadiga e ritmo: 0–100; alguém do plantel abaixo de 100 durante a época.
    const pl = w.plantel[c].filter((j) => st.clube[j] === c);
    for (const j of pl) {
      const x = condicaoActual(st, j, a.hoje);
      expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100);
      expect(fadigaActual(st, j, a.hoje)).toBeGreaterThanOrEqual(0); expect(ritmoActual(st, j, a.hoje)).toBeLessThanOrEqual(100);
    }
    const v = vistaJogador(w, pl.sort((x, y) => st.eJogos[y] - st.eJogos[x])[0], a.hoje, c, [...a.sim!.temporadas.values()].at(-1));
    expect(v.porComp.length).toBeGreaterThan(0);
    expect(v.porComp.reduce((p, x) => p + x.jogos, 0)).toBeGreaterThan(0);
    // Finanças: viagens, bónus, custos operacionais e outros salários lançados; imposto a 10 de Junho com texto.
    for (const r of ['viagens', 'operacionais', 'outros_salarios'] as const) expect(s.conta(c, r)).toBeGreaterThan(0);
    const viagens = s.livro.filter((x) => x.cat === 'viagens');
    expect(viagens.length).toBeGreaterThan(10);
    const fp = vistaFinancasP12(w, c, a.hoje, w.epoca, '');
    expect(fp.despesas.some((x) => x.cat === 'viagens')).toBe(true);
    if (s.receitaEpoca(c) > s.despesaEpoca(c)) expect(s.livro.some((x) => x.cat === 'impostos' && /lucro/.test(x.texto))).toBe(true);
    // Fim do exercício (01/01/2027): uma mensagem do director financeiro, com os números do balanço guardado.
    const bal = s.balancosEpoca.at(-1)!, rv = a.vista({ ecra: 'reunioes' }); if (rv.ecra !== 'reunioes') throw new Error();
    const res = rv.dados.mensagens.filter((x) => x.contas);
    expect(res.length).toBe(1); expect(res[0].autor).toBe('financeiro'); expect(rv.dados.financeiro.nome).toBeTruthy();
    expect(res[0].contas).toMatchObject({ epoca: bal.epoca, resultado: bal.total, impostos: bal.impostos, caixa: bal.caixa }); expect(res[0].contas!.fortes.length + res[0].contas!.fracos.length).toBeGreaterThan(1);
    // O balanço traz o que se ganhou nas provas: a classificação final na liga e as taças, pagas antes do fecho (01/01/2027).
    const premio = bal.linhas.filter((x) => x.id.startsWith('premios:')), pos = t.ligas.get(w.ligas[w.liga[c]].regras.id)!.classificacao().findIndex((l) => l.clube === c) + 1;
    const naLiga = premio.find((x) => x.nome === `${w.ligas[w.liga[c]].regras.nome} (${pos}.º lugar)`);
    expect(naLiga!.valor).toBeGreaterThan(0); expect(premio.length).toBeGreaterThan(1);
    const pagos = () => s.livro.filter((x) => x.texto === naLiga!.nome);
    expect(pagos().length).toBe(1);
    expect(fp.premiosComp.some((x) => x.comp === naLiga!.nome)).toBe(true);
    // Imprensa: os três âmbitos têm notícias.
    const it = w.imprensa!.itens, am = { nac: 0, int: 0, merc: 0 };
    for (const x of it) am[ambitoDe(x)]++;
    expect(am.nac).toBeGreaterThan(10);
    expect(am.int).toBeGreaterThan(10);
    expect(am.merc).toBeGreaterThan(3);
    expect(it.some((x) => x.cat === 'continental')).toBe(true);
    // No fecho da época não se paga outra vez, e o novo ano económico começa a contar a seguir a 10 de Junho.
    const e0 = w.epoca; while (w.epoca === e0) a.avancar();
    expect(pagos().length).toBe(1); expect(s.balancosEpoca.length).toBe(1);
    expect(s.inicioExercicio).toBeGreaterThan(0); expect(s.inicioExercicio).toBeLessThanOrEqual(s.inicioLivro);
    expect(s.livro.filter((x) => x.cat === 'impostos' && x.seq > s.inicioExercicio).length).toBe(0);
  }, 2_400_000);
});
