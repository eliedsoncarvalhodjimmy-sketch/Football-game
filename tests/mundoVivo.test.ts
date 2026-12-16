// Mundo vivo e transição de época (16/12/2026, pedido do utilizador): uma carreira simulada dia a dia de Julho de 2026 a
// Agosto de 2027. Finanças, transferências, contratos e decisões da IA correm sem incoerências; a transição de época
// guarda campeões, históricos (competições, jogadores), prémios e apuramentos; um dia leva no máximo 20 s e a
// transição de época (fecho + arranque) menos de 5 minutos; a gravação reconstrói o mesmo mundo.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { PRECO } from '../src/config/valor.ts';

const dataDe = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);

describe('mundo vivo e transição de época', () => {
  it('uma época inteira dia a dia: finanças, mercado, contratos, IA, histórico, prémios e apuramentos', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, m = w.mercado!, e = w.economia!;
    const inicio = a.hoje;
    const tempos: { dia: number; ms: number }[] = [];
    const treinadores0 = w.clubes.map((_, c) => w.motor!.treinadores[c]?.nome ?? '');
    const coerente = () => {
      const hoje = a.hoje;
      const dono = new Map<number, number>();
      for (let c = 0; c < w.clubes.length; c++) {
        if (w.liga[c] < 0) continue;
        expect(Number.isFinite(e.clubes.caixa[c]), `caixa ${w.clubes[c].nome}`).toBe(true);
        for (const j of m.plantel(c)) {
          expect(dono.has(j), `${st.nomes[j]} em dois plantéis`).toBe(false);
          dono.set(j, c);
          expect(st.clube[j], st.nomes[j]).toBe(c);
          expect(st.salario[j], `salário de ${st.nomes[j]}`).toBeGreaterThan(0);
          expect(st.fimContrato[j], `contrato de ${st.nomes[j]} (${w.clubes[c].nome}) em ${dataDe(hoje)}`).toBeGreaterThanOrEqual(hoje);
        }
      }
    };
    // Até ao fim de Agosto de 2027 (prémios a 29/7, época nova a começar).
    const fim = Math.floor(Date.UTC(2027, 7, 20) / 864e5);
    while (a.hoje < fim) {
      const t0 = performance.now();
      a.avancarDia();
      tempos.push({ dia: a.hoje - 1, ms: performance.now() - t0 });
      if ((a.hoje - inicio) % 28 === 0) coerente();
    }
    coerente();
    // Transição de época: do fim de Maio (últimos jogos, fecho, prémios) ao arranque da época nova (1 de Agosto).
    const transicao = tempos.filter((t) => t.dia >= Date.UTC(2027, 4, 25) / 864e5 && t.dia < Date.UTC(2027, 7, 1) / 864e5).reduce((s, t) => s + t.ms, 0);
    console.log(`transição de época: ${(transicao / 1000).toFixed(0)} s`);
    tempos.sort((x, y) => y.ms - x.ms);
    console.log(`dias: ${tempos.length}; média ${(tempos.reduce((s, t) => s + t.ms, 0) / tempos.length).toFixed(0)} ms; mais lentos ${tempos.slice(0, 5).map((t) => `${dataDe(t.dia)} ${(t.ms / 1000).toFixed(1)} s`).join(', ')}`);
    // Um dia no máximo 20 s; a transição de época (a semana do fecho, dia a dia) menos de 5 minutos.
    expect.soft(tempos[0].ms, 'dia mais lento').toBeLessThan(20_000);
    expect.soft(transicao, 'transição de época').toBeLessThan(300_000);
    const sim = a.sim!;
    const reg = sim.historico.find((r) => r.grupo === 'ago_mai' && r.epoca === 2026)!;
    expect(reg).toBeTruthy();

    // Finanças: receitas e despesas da época, sem valores impossíveis.
    const f = a.vista({ ecra: 'financas' });
    if (f.ecra !== 'financas') throw new Error();
    for (const r of f.dados.rubricas) expect(Number.isFinite(r.valor), r.nome).toBe(true);
    expect(f.dados.rubricas.filter((r) => r.receita).reduce((s, r) => s + r.valor, 0)).toBeGreaterThan(0);
    expect(Number.isFinite(f.dados.divida.total)).toBe(true);

    // Mercado: transferências nas duas janelas (Verão de 2026, Inverno de 2027) e no Verão de 2027, com contratos.
    const em = (a0: number, m0: number, a1: number, m1: number) => m.registo.filter((r) => r.dia >= Date.UTC(a0, m0, 1) / 864e5 && r.dia < Date.UTC(a1, m1, 1) / 864e5);
    expect(em(2026, 6, 2026, 8).filter((r) => r.fee > 0).length).toBeGreaterThan(50);
    expect(em(2027, 0, 2027, 1).length).toBeGreaterThan(10);
    expect(em(2027, 6, 2027, 8).length).toBeGreaterThan(20);
    // Negócios muito caros (17/12/2026, o utilizador: "pode haver negócios de 180M ou mais, mas raros e por jogadores que
    // realmente os justifiquem"): 150 M€ ou mais só por um jogador de topo (valor de 100 M€ ou mais), por cláusula ou pelo
    // jovem de talento absurdo; e poucos numa época.
    const caros = m.registo.filter((r) => r.fee >= 150e6);
    console.log(`negócios ≥ 150 M€: ${caros.length} · mais caro ${(Math.max(0, ...m.registo.map((r) => r.fee)) / 1e6).toFixed(1)} M€`);
    for (const r of caros) {
      const justificado = r.valor >= 100e6 || r.tipo === 'clausula' || (r.idade <= PRECO.talento.idade + 1 && st.pot[r.jogador] >= PRECO.talento.potencial);
      expect(justificado, `${st.nomes[r.jogador]} (${r.idade} anos, valor ${(r.valor / 1e6).toFixed(1)} M€) por ${(r.fee / 1e6).toFixed(1)} M€`).toBe(true);
    }
    expect(caros.length).toBeLessThanOrEqual(5);
    // IA: há treinadores trocados ao longo da época.
    expect(w.clubes.filter((_, c) => w.liga[c] >= 0 && (w.motor!.treinadores[c]?.nome ?? '') !== treinadores0[c]).length).toBeGreaterThan(0);

    // Transição: campeões de todas as ligas, histórico da competição e dos jogadores, prémios e apuramentos.
    for (const l of w.ligas) if ((l.regras.epoca.calendario ?? 'ago_mai') === 'ago_mai' && l.regras.nivel === 1) expect(reg.campeoes[l.regras.id], l.regras.id).toBeGreaterThanOrEqual(0);
    const comp = a.vista({ ecra: 'competicoes', comp: 'POR1' });
    if (comp.ecra !== 'competicoes') throw new Error();
    const h = comp.dados.historico.find((x) => x.epoca === '2026–27')!;
    expect(h?.campeao).toBe(w.clubes[reg.campeoes.POR1].nome);
    const ucl = a.vista({ ecra: 'competicoes', comp: 'UCL' });
    if (ucl.ecra !== 'competicoes') throw new Error();
    expect(ucl.dados.historico.find((x) => x.epoca === '2026–27')?.campeao).toBeTruthy();
    const premios = comp.dados.premios.length ? comp.dados.premios : ucl.dados.premios;
    expect(premios.some((p) => p.lista.some((x) => x.ano === 2027 && x.fonte !== 'real'))).toBe(true);
    // Jogadores: a época 2026 está no histórico de quem jogou.
    let comHistorico = 0;
    for (let j = 0; j < st.n; j++) if (st.hEpoca[j * 3] === 2026 && st.hJogos[j * 3] > 0) comHistorico++;
    expect(comHistorico).toBeGreaterThan(1000);
    // Apuramentos: a época nova tem a Champions com os apurados da anterior.
    expect((reg.qualificadosProxima.UCL ?? []).length).toBeGreaterThan(0);
    expect(a.sim!.temporada!.ano).toBe(2027);

    // A gravação reconstrói o mesmo mundo (mesmo dia, mesmo campeão).
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.hoje).toBe(a.hoje);
    expect(b.sim!.historico.find((r) => r.grupo === 'ago_mai' && r.epoca === 2026)!.campeoes).toEqual(reg.campeoes);
  }, 3_600_000);
});
