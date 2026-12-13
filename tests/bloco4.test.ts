// Prompt 13, Bloco 4: calibração nos dois modos (gerado e fm27), sensibilidade de cada atributo, 20 épocas e finanças
// por rácio. Corre com FUTCEO_FONTE=gerado e FUTCEO_FONTE=fm27 (e sem a importação: o fm27 cai no gerado).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { diaInicioMundo } from '../src/engine/world.ts';
import { Rng } from '../src/core/rng.ts';
import { prepararLado, golosRapido, desempatePenaltis } from '../src/match/rapido.ts';
import { jogoDetalhado } from '../src/match/detalhado.ts';
import { ACCOES, IDS_ACCOES } from '../src/config/accoes.ts';
import { ATRIBUTOS, OCULTOS, IDX, IDX_OCU, N_ATR, N_OCU } from '../src/config/atributos.ts';
import { valorAccao } from '../src/match/accoes.ts';
import * as F from '../src/match/efeitos.ts';
import { variacaoEsperada } from '../src/players/evolucao.ts';
import { sigmaPasse } from '../src/engine/match2d/portador.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { verificarIntegridade } from '../src/engine/verificacoes.ts';
import { adeptosActivos, termoProcura } from '../src/economia/adeptos.ts';
import { ADEPTOS_ACTIVOS } from '../src/config/economia.ts';
import { FAIR_PLAY_CFG } from '../src/economia/fairPlay.ts';
import { DIVIDA_INICIAL, DIVIDA } from '../src/config/divida.ts';
import { racioDivida, racioSancoes, folgaDivida } from '../src/club/financas.ts';
import type { Estado2D, Jogador2D } from '../src/engine/match2d/tipos.ts';

let w: World;
const dia = diaInicioMundo() + 40;
beforeAll(async () => { w = await mundo(); }, 120000);

/** Jogos de liga entre clubes da mesma liga de nível 1 (todas as ligas com mais de 3 clubes). */
function amostra(modo: 'rapido' | 'detalhado', N: number) {
  const rng = Rng.de(13, 'bloco4-calibracao');
  const ligas = w.ligas.filter((l) => l.regras.nivel === 1 && l.clubes.length > 3);
  const lados = new Map<number, ReturnType<typeof prepararLado>>();
  const lado = (c: number) => { if (!lados.has(c)) lados.set(c, prepararLado(w, c, dia, Rng.de(9, c))); return lados.get(c)!; };
  let g = 0, casa = 0, emp = 0, z = 0, penR = 0, penG = 0;
  for (let i = 0; i < N; i++) {
    const cl = ligas[i % ligas.length].clubes;
    const a = rng.pick(cl);
    let b = rng.pick(cl);
    while (b === a) b = rng.pick(cl);
    const rj = Rng.de(131, modo, i);
    let x: number, y: number;
    if (modo === 'rapido') { const o = golosRapido(w, lado(a), lado(b), false, rj); x = o.gc; y = o.gf; }
    else {
      const o = jogoDetalhado(w, lado(a), lado(b), false, rj, { eventos: true });
      [x, y] = o.golos;
      for (const e of o.eventos ?? []) { if (e.tipo === 'remate' && e.info === 'penalti') penR++; if (e.tipo === 'golo' && e.info === 'penalti') penG++; }
    }
    g += x + y; if (x > y) casa++; else if (x === y) emp++;
    if (x + y === 0) z++;
  }
  return { golos: g / N, casa: casa / N, emp: emp / N, zero: z / N, penaltis: penR, conversao: penR ? penG / penR : 0, lado };
}

describe('Bloco 4: 10 000 jogos por motor nas bandas do Prompt 2', () => {
  // Bandas dos testes do Prompt 2 (motor.test): golos 2,4–2,8, vitórias em casa 41–49 %, empates 22–30 %, 0–0 5–10 %.
  // Alvos (~2,6 golos, casa ~45 %, empates 25–27 %) e o que cada modo dá: relatório docs/relatorios/dados_fm27.md.
  const bandas = (r: { golos: number; casa: number; emp: number; zero: number }) => {
    expect(r.golos).toBeGreaterThan(2.4); expect(r.golos).toBeLessThan(2.8);
    expect(r.casa).toBeGreaterThan(0.41); expect(r.casa).toBeLessThan(0.49);
    expect(r.emp).toBeGreaterThan(0.22); expect(r.emp).toBeLessThan(0.3);
    expect(r.zero).toBeGreaterThan(0.05); expect(r.zero).toBeLessThan(0.1);
  };
  let rap: ReturnType<typeof amostra>;
  it('rápido', () => { rap = amostra('rapido', 10000); bandas(rap); }, 120000);
  it('detalhado, perto do rápido, e penáltis convertidos à volta de 0,76', () => {
    const d = amostra('detalhado', 10000);
    bandas(d);
    expect(Math.abs(d.golos - rap.golos)).toBeLessThan(0.15);
    expect(d.penaltis).toBeGreaterThan(200);
    expect(d.conversao).toBeGreaterThan(0.7);
    expect(d.conversao).toBeLessThan(0.84);
  }, 600000);
  it('desempate por penáltis: conversão à volta de 0,76', () => {
    const rng = Rng.de(17, 'bloco4-desempate');
    const ligas = w.ligas.filter((l) => l.regras.nivel === 1 && l.clubes.length > 3);
    let tent = 0, marc = 0;
    for (let i = 0; i < 2000; i++) {
      const cl = ligas[i % ligas.length].clubes;
      const a = rng.pick(cl);
      let b = rng.pick(cl);
      while (b === a) b = rng.pick(cl);
      const info = { tentativas: 0 };
      const [x, y] = desempatePenaltis(w, rap.lado(a), rap.lado(b), Rng.de(3, i), info);
      tent += 2 * info.tentativas; marc += x + y;
    }
    expect(marc / tent).toBeGreaterThan(0.68);
    expect(marc / tent).toBeLessThan(0.82);
  }, 120000);
});

describe('Bloco 4: sensibilidade — +6 pontos num atributo mexem na métrica certa', () => {
  /** Lados das acções onde cada atributo (ou oculto) entra. */
  const usos = new Map<string, [string, 'at' | 'def'][]>();
  for (const a of IDS_ACCOES) {
    const d = ACCOES[a] as { ataque: Record<string, number>; defesa?: Record<string, number> };
    for (const k of Object.keys(d.ataque)) usos.set(k, [...(usos.get(k) ?? []), [a, 'at']]);
    for (const k of Object.keys(d.defesa ?? {})) usos.set(k, [...(usos.get(k) ?? []), [a, 'def']]);
  }
  // Atributos sem acção: o efeito directo e o sentido esperado (+6 a partir de 10).
  const sobe = (f: (x: number) => number) => f(16) > f(10);
  const desce = (f: (x: number) => number) => f(16) < f(10);
  const DIRECTOS: Record<string, () => boolean> = {
    det: () => sobe(F.factorDeterminacao),
    lid: () => sobe(F.factorLideranca),
    ffn: () => sobe(F.factorRecuperacao) && desce((x) => F.factorRiscoLesao(10, x)) && desce(F.factorDuracaoLesao),
    exc: () => sobe(F.factorExcentricidade),
    soc: () => sobe((x) => F.probSocar(x, 10)),
    jpe: () => desce((x) => sigmaPasse({ jogadores: [] } as unknown as Estado2D, { chave: 'GR', equipa: 0, p: { x: 0, y: 0 }, attrs: { jpe: x } } as unknown as Jogador2D, 15, 'PASSE', false)),
    prof: () => sobe((x) => variacaoEsperada(20, false, 60, 80, x, 10, 1, 12)),
    amb: () => sobe((x) => variacaoEsperada(20, false, 60, 80, 10, x, 1, 12)),
    cst: () => desce(F.desvioConsistencia),
    les: () => sobe((x) => F.factorRiscoLesao(x, 10)),
    adp: () => sobe(F.factorAdaptabilidade),
    jsu: () => sobe((x) => F.factorFaltas(10, x, 10)),
    jim: () => sobe(F.factorImportante),
    ver: () => desce(F.factorVersatilidade), // multiplicador da penalização fora da posição: desce
  };

  it('todos os 50 atributos e 9 ocultos têm um efeito que vai no sentido certo', () => {
    const st = w.jogadores!;
    const clube = w.ligaPorId(w.ligas.find((l) => l.regras.nivel === 1)!.regras.id).clubes[0];
    const campo = w.plantel[clube].find((j) => st.posNat[j] !== 0)!;
    const gr = w.plantel[clube].find((j) => st.posNat[j] === 0)!;
    const semEfeito: string[] = [];
    const todos = [...ATRIBUTOS.map((a) => a.id as string), ...OCULTOS.map((o) => o.id as string)];
    expect(todos.length).toBe(59);
    for (const id of todos) {
      const oculto = !(id in IDX);
      let algum = false;
      for (const [a, lado] of usos.get(id) ?? []) {
        for (const j of [campo, gr]) {
          const k = oculto ? j * N_OCU + IDX_OCU[id as keyof typeof IDX_OCU] : j * N_ATR + IDX[id as keyof typeof IDX];
          const arr = oculto ? st.ocu : st.atr;
          const antes = arr[k];
          arr[k] = 10; const v0 = valorAccao(st, j, a as never, lado);
          arr[k] = 16; const v1 = valorAccao(st, j, a as never, lado);
          arr[k] = antes;
          expect(v1, `${id} → ${a}.${lado}`).toBeGreaterThan(v0);
          algum = true;
        }
      }
      if (DIRECTOS[id]) { expect(DIRECTOS[id](), `${id} (efeito directo)`).toBe(true); algum = true; }
      // Bolas paradas (bpa): só a geração — cantos e livres saem à volta dele (verificado abaixo, na correlação).
      if (!algum && id !== 'bpa') semEfeito.push(id);
    }
    expect(semEfeito).toEqual([]);
  });

  it('bolas paradas (bpa): cantos e livres andam com ele', () => {
    const st = w.jogadores!;
    const xs: number[] = [], ys: number[] = [];
    for (const L of w.ligas) for (const c of L.clubes) for (const j of w.plantel[c]) if (st.posNat[j] !== 0) { xs.push(st.atr[j * N_ATR + IDX.bpa]); ys.push((st.atr[j * N_ATR + IDX.can] + st.atr[j * N_ATR + IDX.liv]) / 2); }
    const m = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
    const mx = m(xs), my = m(ys);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    expect(sxy / Math.sqrt(sxx * syy)).toBeGreaterThan(0.3);
  });

  it('no jogo: +6 na finalização dos avançados dá mais golos; +6 nos reflexos do GR dá menos golos sofridos', () => {
    const st = w.jogadores!;
    const L = w.ligaPorId(w.ligas.find((l) => l.regras.nivel === 1 && l.clubes.length >= 16)!.regras.id);
    const [a, b] = [L.clubes[4], L.clubes[5]];
    const medir = () => {
      const la = prepararLado(w, a, dia, Rng.de(9, a)), lb = prepararLado(w, b, dia, Rng.de(9, b));
      let gf = 0, gs = 0;
      for (let i = 0; i < 3000; i++) { const o = jogoDetalhado(w, la, lb, false, Rng.de(41, i), { eventos: false }); gf += o.golos[0]; gs += o.golos[1]; }
      return { gf, gs };
    };
    const base = medir();
    // Como na evolução: depois de mexer nos atributos limpa-se a cache dos ratings e das acções do motor.
    const mexer = (ids: number[], atr: keyof typeof IDX, d: number) => { for (const j of ids) st.atr[j * N_ATR + IDX[atr]] = Math.min(20, Math.max(1, st.atr[j * N_ATR + IDX[atr]] + d)); w.motor?.cache.limpar(); };
    const campo = w.plantel[a].filter((j) => st.posNat[j] !== 0);
    mexer(campo, 'fin', 6);
    const fin = medir();
    mexer(campo, 'fin', -6);
    const grs = w.plantel[a].filter((j) => st.posNat[j] === 0);
    mexer(grs, 'ref', 6);
    const ref = medir();
    mexer(grs, 'ref', -6);
    expect(fin.gf).toBeGreaterThan(base.gf * 1.03);
    // Os reflexos são um dos atributos da defesa do remate (com pega, um-contra-um, …): efeito menor, mas no sentido certo
    // (mesmos números aleatórios nos dois casos).
    expect(ref.gs).toBeLessThan(base.gs);
  }, 180000);
});

describe('Bloco 4: finanças por rácio (adeptos activos, dívida inicial, folga herdada)', () => {
  it('adeptos activos: monótonos, iguais à base até à referência, côncavos acima', () => {
    let ant = -1;
    for (const b of [0, 50, 500, 2000, 5000, 40000, 120000]) { const a = adeptosActivos(b); expect(a).toBeGreaterThan(ant); expect(a).toBeLessThanOrEqual(b); ant = a; }
    expect(adeptosActivos(ADEPTOS_ACTIVOS.referencia)).toBe(ADEPTOS_ACTIVOS.referencia);
    expect(adeptosActivos(120000)).toBeLessThan(0.2 * 120000);
    expect(termoProcura(120000, 80000)).toBeLessThanOrEqual(ADEPTOS_ACTIVOS.assistencia_peso);
    expect(termoProcura(120000, 80000)).toBeGreaterThan(termoProcura(50, 80000));
  });

  it('dívida inicial: o total fica, o banco até ao limite, o serviço anual por rácio; sem sanções no arranque', () => {
    const e = w.economia!, s = e.clubes;
    let comFolga = 0;
    for (const L of w.ligas) for (const c of L.clubes) {
      const r = Math.max(1, s.receitaPrevista[c]);
      expect(Number.isFinite(racioDivida(e, c))).toBe(true);
      // Contratos do banco e do dono servidos dentro do rácio (a não ser que já estivessem abaixo).
      for (const k of e.dividas.de(c)) if ((k.credor === 'banco' || k.credor === 'dono') && k.capital > DIVIDA_INICIAL.banco_max_racio * r) expect(k.prestacao * 12).toBeLessThanOrEqual(DIVIDA_INICIAL.servico_max * r * 1.001);
      if (e.donos[c]?.tipo !== 'adeptos') expect(s.dividaBanco[c]).toBeLessThanOrEqual(DIVIDA_INICIAL.banco_max_racio * r + 1);
      if (folgaDivida(e, c, e.diaInicial) > 0) comFolga++;
      // No arranque o rácio das sanções nunca passa da referência da folga, nem do limite.
      expect(racioSancoes(e, c, e.diaInicial)).toBeLessThanOrEqual(Math.max(DIVIDA_INICIAL.folga_referencia, racioDivida(e, c)) + 1e-9);
      if (racioDivida(e, c) > DIVIDA.limite_sancao) expect(racioSancoes(e, c, e.diaInicial)).toBeLessThanOrEqual(DIVIDA_INICIAL.folga_referencia + 1e-9);
    }
    // A folga acaba ao fim de folga_anos.
    const c0 = e.racioInicial.findIndex((x) => x > DIVIDA_INICIAL.folga_referencia);
    if (c0 >= 0) expect(folgaDivida(e, c0, e.diaInicial + 365 * DIVIDA_INICIAL.folga_anos + 1)).toBe(0);
    expect(comFolga).toBeGreaterThanOrEqual(0);
    expect(FAIR_PLAY_CFG.GLOBAL.squad_cost_max).toBeGreaterThan(0);
  });
});

describe('Bloco 4: 20 épocas — deriva do OVR, integridade e finanças sãs', () => {
  it('OVR médio dos plantéis das ligas de nível 1 muda no máximo 3 pontos; sem NaN; sem vaga de administrações', async () => {
    const v = await mundo();
    const st = v.jogadores!;
    const ovrMedio = () => {
      let s = 0, n = 0;
      for (const L of v.ligas) if (L.regras.nivel === 1) for (const c of L.clubes) {
        const top = v.plantel[c].filter((j) => st.clube[j] === c).map((j) => st.ovrNat(j)).sort((x, y) => y - x).slice(0, 18);
        for (const o of top) { s += o; n++; }
      }
      return s / n;
    };
    const o0 = ovrMedio();
    const sim = new Simulador(v);
    const problemas: string[] = [];
    const porEpoca: number[] = [];
    for (let k = 0; k < 20; k++) {
      sim.simularEpoca();
      problemas.push(...verificarIntegridade(v));
      porEpoca.push(ovrMedio());
    }
    const e = v.economia!, s = e.clubes;
    for (let c = 0; c < v.clubes.length; c++) {
      expect(Number.isFinite(s.caixa[c]), `caixa ${c}`).toBe(true);
      expect(Number.isFinite(s.divida(c)), `dívida ${c}`).toBe(true);
    }
    const n = v.clubes.filter((_, c) => v.liga[c] >= 0).length;
    const adm = e.eventos.filter((x) => x.tipo === 'administracao').length;
    expect(problemas).toEqual([]);
    expect(Math.max(...porEpoca.map((o) => Math.abs(o - o0)))).toBeLessThanOrEqual(3);
    // 20 épocas: menos de 1 administração por 100 clubes e por época.
    expect(adm).toBeLessThan(0.01 * n * 20);
  }, 1800000);
});
