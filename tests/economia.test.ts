// Prompt 3, Bloco A: o clube e as finanças.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo, dados } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { construirMundo, diaInicioMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { Economia, limiteFairPlayLiga } from '../src/economia/motorEconomico.ts';
import { LIGAS_ECONOMIA } from '../src/economia/ligasEconomia.ts';
import { salarioMercado } from '../src/economia/contratos.ts';
import { N_INFRA } from '../src/club/store.ts';
import { G, N23 } from '../src/economia/infra23.ts';
import { ControladorIA, custoObra } from '../src/club/controlador.ts';
import { CONTRATOS } from '../src/config/economia.ts';
import { PROMOCAO } from '../src/config/academia.ts';
import { massaSalarial } from '../src/economia/contratos.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { temImportacaoFm27 } from '../src/data/fonteNode.ts';

let w: World;
let sim: Simulador;
let livresAntes = 0;
const fims = new Map<number, number>();
beforeAll(async () => {
  w = await mundo();
  const st = w.jogadores!;
  // Só a equipa principal (os juniores da academia, Prompt 4 Bloco C, não têm contrato profissional).
  const principal = new Set(w.plantel.flat());
  for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0 && w.liga[st.clube[j]] >= 0 && principal.has(j)) fims.set(j, st.fimContrato[j]);
  livresAntes = w.economia!.livres.length;
  sim = new Simulador(w);
  sim.simularEpoca();
}, 120000);

describe('ficha e valores iniciais', () => {
  it('todos os clubes em jogo têm estádio, adeptos, infraestruturas 1–10, patrocínio e jogadores com contrato', async () => {
    const v = await mundo();
    const s = v.economia!.clubes, st = v.jogadores!;
    for (let c = 0; c < v.clubes.length; c++) {
      if (v.liga[c] < 0) continue;
      expect(s.capacidade[c]).toBeGreaterThan(0);
      expect(s.adeptos[c]).toBeGreaterThan(0);
      expect(s.fidelidade[c]).toBeGreaterThanOrEqual(1);
      for (let k = 0; k < N_INFRA; k++) { expect(s.infra[c * N_INFRA + k]).toBeGreaterThanOrEqual(1); expect(s.infra[c * N_INFRA + k]).toBeLessThanOrEqual(10); }
      expect(s.patrocinio[c]).toBeGreaterThan(0);
      expect(s.receitaPrevista[c]).toBeGreaterThan(0);
      for (const j of v.plantel[c]) { expect(st.salario[j]).toBeGreaterThan(0); expect(st.fimContrato[j]).toBeGreaterThan(diaInicioMundo()); }
    }
  }, 60000);

  it('massa salarial inicial entre 45% e 75% da receita prevista em todas as ligas (calibração por liga); no fm27 manda a massa real', async () => {
    const v = await mundo();
    const s = v.economia!.clubes;
    if (DATA_SOURCE === 'fm27' && temImportacaoFm27()) {
      // Prompt 13, Bloco 4 (decisão do utilizador): no modo fm27 a massa salarial é a soma dos salários do FM27, sem
      // calibração por liga; o rácio massa/receita fica o que os dados dão (as sanções e injecções trabalham por rácio).
      const racios: number[] = [];
      for (const L of v.ligas) for (const c of L.clubes) {
        expect(s.folha[c]).toBeCloseTo(massaSalarial(v, c), -1);
        racios.push(s.folha[c] / s.receitaPrevista[c]);
      }
      racios.sort((a, b) => a - b);
      const med = racios[racios.length >> 1];
      expect(med).toBeGreaterThan(0.3);
      expect(med).toBeLessThan(0.9);
      return;
    }
    for (const L of v.ligas) {
      const rec = L.clubes.reduce((x, c) => x + s.receitaPrevista[c], 0), sal = L.clubes.reduce((x, c) => x + s.folha[c], 0);
      expect(sal / rec).toBeGreaterThan(0.45);
      expect(sal / rec).toBeLessThan(0.75);
    }
  }, 60000);

  it('salário de mercado sobe com o OVR e com a riqueza da liga; escala real', () => {
    const st = w.jogadores!;
    const dia = diaInicioMundo();
    const eng = w.ligaPorId('ENG1').clubes.flatMap((c) => w.plantel[c]);
    const ord = [...eng].sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
    const e = w.economia!;
    const c0 = st.clube[ord[0]];
    const topo = salarioMercado(st, ord[0], 100, dia, e.escala(c0));
    expect(topo).toBeGreaterThan(5e6);
    expect(topo).toBeLessThan(60e6);
    expect(salarioMercado(st, ord[0], 100, dia)).toBeGreaterThan(salarioMercado(st, ord[ord.length - 1], 100, dia));
    expect(salarioMercado(st, ord[0], 100, dia)).toBeGreaterThan(salarioMercado(st, ord[0], 10, dia));
  });

  it('fair play (Prompt 20, Bloco 6.3): 80% para todas as ligas', () => {
    for (const id of ['ENG1', 'ESP1', 'ESP2', 'USA1']) expect(limiteFairPlayLiga(w.ligaPorId(id).regras)).toBeCloseTo(0.8);
  });

  it('financas.csv: os valores editados à mão têm prioridade', async () => {
    const d = await dados();
    const v = construirMundo(d, { semente: 2026, modo: 'teste', economia: false });
    const id = v.clubes[v.ligaPorId('POR1').clubes[0]].id;
    const e = new Economia(v, [{ clube: id, caixa: '12345678', adeptos: '777', infra_estadio: '3', origem: 'manual' }]);
    const c = v.idx(id);
    expect(e.clubes.caixa[c]).toBe(12345678);
    expect(e.clubes.adeptos[c]).toBe(777);
    expect(e.clubes.infra[c * N_INFRA]).toBe(3);
    expect(e.clubes.origem[c]).toBe('manual');
  }, 60000);
});

describe('uma época com a economia ligada', () => {
  it('TV (Prompt 20): a soma da parte fixa e da prevista de cada liga é o pote de ligas_economia.json', () => {
    const e = w.economia!;
    for (const id of ['ENG1', 'ESP1', 'NED1', 'KOR1', 'BRA1']) {
      const L = w.ligaPorId(id);
      const total = L.clubes.reduce((a, c) => a + e.tvPrevistaTotal(c), 0);
      expect(total / e.tvTotal(L.regras)).toBeCloseTo(1, 6);
      expect(e.tvTotal(L.regras) / (LIGAS_ECONOMIA[id].pote_tv_eur * e.multContrato(id))).toBeCloseTo(1, 9);
    }
  });

  it('balanços fechados com receitas e despesas em todas as rubricas principais; o campeão europeu recebe muito mais', () => {
    const s = w.economia!.clubes;
    const reg = sim.historico.find((r) => r.grupo === 'ago_mai')!;
    for (const { clube: c } of reg.tabelas.ENG1) {
      const b = s.balancos[c].at(-1)!;
      expect(b.receitas.tv).toBeGreaterThan(50e6);
      expect(b.receitas.bilheteira).toBeGreaterThan(1e6);
      expect(b.receitas.comercial).toBeGreaterThan(1e6);
      expect(b.despesas.salarios).toBeGreaterThan(10e6);
    }
    const ucl = reg.continentais.UCL.vencedor;
    const pr = s.balancos[ucl].at(-1)!.receitas.premios;
    expect(pr).toBeGreaterThan(80e6);
    const fase = Object.entries(reg.continentais.UCL.fases).find(([, f]) => f === 'liga')!;
    expect(pr).toBeGreaterThan(2 * s.balancos[Number(fase[0])].at(-1)!.receitas.premios);
  });

  it('pára-quedas (Prompt 20, Bloco 2.14): Premier League 55/45/20 (2 anos se só esteve uma época), Espanha pelo fundo, Itália 1 ano, Brasil nenhum', () => {
    const e = w.economia!, s = e.clubes;
    const reg = sim.historico.find((r) => r.grupo === 'ago_mai')!;
    const desc = (de: string) => reg.movimentos.filter((m) => m.de === de && m.via !== 'exterior').map((m) => m.clube);
    const base = 103.2e6 * e.multContrato('ENG1');
    for (const c of desc('ENG1')) {
      expect([2, 3]).toContain(s.paraquedasAnos[c]);
      expect(s.paraquedas[c]).toBeCloseTo(0.55 * base, -3);
    }
    for (const c of desc('ESP1')) { expect(s.paraquedas[c]).toBeGreaterThanOrEqual(9e6 * e.multContrato('ESP1') - 1); expect(s.paraquedas[c]).toBeLessThanOrEqual(18.5e6 * e.multContrato('ESP1') + 1); }
    for (const c of desc('ITA1')) expect(s.paraquedasAnos[c]).toBe(1);
  });

  it('contratos que acabaram: renovados (com nova data) ou o jogador sai para a lista de livres', () => {
    const st = w.jogadores!;
    let renovados = 0, livres = 0;
    for (const [j, fim] of fims) {
      const cl = w.jogadores!.clube[j] >= 0 ? w.jogadores!.clube[j] : -1;
      // Só os que já acabaram: renovados na passagem de época (que olha 45 dias à frente) ou livres. Um contrato que
      // acaba depois do último dia simulado ainda está em vigor (Prompt 13, Bloco 3: caso de fronteira a 2 dias do fim).
      if (fim > sim.segunda + 30) continue;
      if (fim > sim.segunda && st.fimContrato[j] === fim && st.clube[j] >= 0) continue;
      if (cl >= 0 && w.liga[cl] < 0) continue; // saiu do jogo
      if (st.clube[j] === -3) { livres++; expect(st.salario[j]).toBe(0); expect(w.plantel.some((p) => p.includes(j))).toBe(false); }
      else if (st.clube[j] >= 0) { renovados++; expect(st.fimContrato[j]).toBeGreaterThan(fim); }
    }
    expect(renovados).toBeGreaterThan(livres);
    // Prompt 4: a lista de livres passou para o mercado.
    const nLivres = w.mercado ? [...w.mercado.livres.values()].reduce((x, y) => x + y.length, 0) : w.economia!.livres.length;
    expect(nLivres).toBeGreaterThan(livresAntes);
    // Mínimo da academia no fecho: quem usa pouco a academia (comprador de estrelas, magnata) só sobe juniores até
    // PROMOCAO.minimo_pouca_academia e repõe o resto no mercado (config/academia.ts; DECISIONS 266).
    const minimo = (c: number) => (w.academia && w.academia.usoAcademia(c) < PROMOCAO.so_titular_uso ? PROMOCAO.minimo_pouca_academia : CONTRATOS.plantel_minimo);
    for (const L of w.ligas) for (const c of L.clubes) expect(w.plantel[c].length, w.clubes[c].nome).toBeGreaterThanOrEqual(minimo(c));
  });

  it('obras: há obras concluídas e em curso; o custo cresce com o nível e é menor em ligas pobres', () => {
    const s = w.economia!.clubes;
    let emCurso = 0;
    for (let i = 0; i < s.obraSemanal.length; i++) if (s.obraSemanal[i] > 0) emCurso++;
    // Prompt 23: as obras das instalações vivem nos blocos (p23) e as do estádio nos projectos.
    for (let c = 0; c < s.n; c++) {
      for (let i = 0; i < 6; i++) if (s.p23[c * N23 + G.BO_FIM + i] > 0) emCurso++; // Prompt 35: uma obra por bloco
      if (s.p23[c * N23 + G.PJ_TIPO] > 0) emCurso++;
    }
    expect(emCurso).toBeGreaterThan(10);
    expect(custoObra('treino', 6).custo).toBeGreaterThan(custoObra('treino', 3).custo);
    expect(custoObra('treino', 5, 2).custo).toBeLessThan(custoObra('treino', 5, 100).custo);
  });

  it('instalações neutras no nível 5 e com efeito limitado', () => {
    const e = w.economia!;
    for (let c = 0; c < 50; c++) {
      // Só as instalações (o staff médico tem o seu efeito; no modo fm27 os clubes grandes juntam os dois).
      const staff = e.staff?.porClube[c] ? e.staff.factorDiasLesao(c) : 1;
      expect(Math.abs(e.factorLesao(c) / staff - 1)).toBeLessThanOrEqual(0.15 + 1e-9);
      expect(Math.abs(e.bonusTreino(c))).toBeLessThanOrEqual(4 + 1e-9);
    }
  });
});

describe('controlador do clube', () => {
  it('um controlador que nunca renova (exceto o mínimo) deixa sair os jogadores; o IA é o de omissão', async () => {
    const v = await mundo();
    const e = v.economia!;
    expect(e.controlador(0)).toBeInstanceOf(ControladorIA);
    const c = v.ligaPorId('ENG2').clubes[3];
    let chamadas = 0;
    e.controladores[c] = {
      tipo: 'utilizador',
      orcamentos: (ww, ee, cc, r) => { chamadas++; return { salarios: 0.5 * r, transferencias: 0, infra: 0, staff: 0.05 * r }; },
      renovar: (_w, _e, _c, p) => p.tamanhoPlantel <= CONTRATOS.plantel_minimo,
      obra: () => null,
      financiamento: () => ['banco'],
      pedirRecuperacao: () => false,
    };
    const s2 = new Simulador(v);
    s2.simularEpoca();
    expect(chamadas).toBeGreaterThan(0);
    expect(e.clubes.orcInfra[c]).toBe(0);
  }, 120000);
});

describe('determinismo', () => {
  it('a mesma semente dá as mesmas finanças', async () => {
    const v = await mundo();
    const s2 = new Simulador(v);
    s2.simularEpoca();
    const a = w.economia!.clubes, b = v.economia!.clubes;
    for (const c of [0, 10, 100, 500]) { expect(b.caixa[c]).toBeCloseTo(a.caixa[c], 2); }
  }, 120000);
});
