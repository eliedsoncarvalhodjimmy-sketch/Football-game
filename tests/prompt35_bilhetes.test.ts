// Prompt 35, secções 2 e 3: preço e procura dos bilhetes de época e das quotas, calibração da receita, datas da decisão e do
// resultado (Europa e ano civil, com subida e descida) e gravações de antes.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import { BILHETES as K } from '../src/config/bilhetesEpoca.ts';
import { E22 } from '../src/config/economia22.ts';
import { F, N_F, ipcMercado, macroDe, passoMes } from '../src/economia/adeptos22.ts';
import { efeitoPreco, fecharVenda, precoSentido, preverVenda } from '../src/economia/bilhetes35.ts';
import { calibrar35, datasVenda, decidir, diaBilhetes, entradaVenda, jogosCasaLiga, larguraPrevisao, migrar35, partesJogo, prepararDecisao, refLugar, venderTodos } from '../src/economia/bilhetes35Motor.ts';
import { DIA_DE_JOGO, RECEITAS } from '../src/club/store.ts';
import { factorHospitalidade, N23 } from '../src/economia/infra23.ts';
import type { World } from '../src/engine/world.ts';
import type { Temporada } from '../src/engine/season/temporada.ts';

const dia = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / 864e5;
let w: World;
beforeAll(async () => { w = await mundo(2026); });

/** Receita esperada de uma época de dia de jogo (liga) aos preços em vigor. */
const anual = (c: number) => {
  const e = w.economia!, s = e.clubes, x = s.p22, o = c * N_F, J = jogosCasaLiga(w, w.liga[c]), m = e.ocupacaoJogo(c, -1, 'liga') * s.capacidade[c];
  const r = partesJogo(e, c, 'liga', m, Math.min(m, x[o + F.LA]));
  return x[o + F.LA] * x[o + F.P_LA] + J * (r.avulsos + r.hospitalidade) + x[o + F.SOC] * x[o + F.QUOTA];
};

describe('prompt 35: preço', () => {
  it('reproduz a tabela da secção 3.5 (±1 ponto)', () => {
    const T: [number, number[]][] = [[0.8, [105, 108, 112]], [1.2, [95, 91, 87]], [1.5, [86, 75, 67]], [2, [69, 51, 38]]];
    for (const [r, v] of T) [0.25, 0.45, 0.65].forEach((e, i) => expect(Math.abs(100 * efeitoPreco(r, e) - v[i]), `${r}/${e}`).toBeLessThanOrEqual(1));
  }, 600000);

  it('ao preço de referência a receita anual do dia de jogo fica a de antes (±3% por clube)', () => {
    const e = w.economia!, s = e.clubes, x = s.p22, guarda = x.slice();
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      const o = c * N_F, m = macroDe(e.paisMacro(c)), q0 = Math.max(E22.socios.quota_min, (E22.socios.quota_ref * ipcMercado(m)) / ipcMercado(macroDe(E22.socios.pais_ref)));
      const pub = e.ocupacaoJogo(c, -1, 'liga') * s.capacidade[c], antes = jogosCasaLiga(w, w.liga[c]) * pub * e.precoBase(c) * (1 + x[o + F.HOSP] * factorHospitalidade(s.p23, c * N23)) + x[o + F.SOC] * q0;
      x[o + F.P_LA] = x[o + F.REF_LA]; x[o + F.QUOTA] = x[o + F.QREF];
      expect(Math.abs(anual(c) / antes - 1), w.clubes[c].id).toBeLessThanOrEqual(0.03);
    }
    x.set(guarda);
  }, 600000);

  it('subir o preço ao dobro nunca é a melhor opção a 3 anos', () => {
    const e = w.economia!, s = e.clubes, x = s.p22;
    const guarda = x.slice(), RS = [0.8, 1, 1.2, 1.5, 2];
    let melhorDobro = 0, n = 0;
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      const o = c * N_F, linha = guarda.slice(o, o + N_F);
      const tot = RS.map((r) => {
        x.set(linha, o);
        let soma = 0;
        for (let a = 0; a < 3; a++) {
          const ref = refLugar(e, c), refQ = x[o + F.QREF];
          fecharVenda(x, o, entradaVenda(e, c, r * ref, r * refQ, ref, refQ), 2026 + a);
          for (let q = 0; q < 12; q++) passoMes(x, o, { mes: (6 + q) % 12, ano: 2026 + a, rep: w.reputacao[c], forma: x[o + F.FORMA_ESP], saude: 0, estrelaAlvo: e.estrelaAlvo(c), precoRel: precoSentido(x, o, 1) });
          x[o + F.SAT_ANT] = x[o + F.SAT_N] ? x[o + F.SAT_SOMA] / x[o + F.SAT_N] : x[o + F.SAT]; x[o + F.SAT_SOMA] = x[o + F.SAT_N] = 0;
          soma += anual(c);
        }
        return soma;
      });
      x.set(linha, o);
      n++;
      if (Math.max(...tot) === tot[4]) melhorDobro++;
    }
    x.set(guarda);
    expect(n).toBeGreaterThan(100);
    expect(melhorDobro).toBe(0);
  }, 600000);

  it('o director comercial faz a largura da previsão; preços fora dos limites recusados e fechados até à época seguinte', () => {
    expect(larguraPrevisao(20)).toBeCloseTo(K.previsao.melhor); expect(larguraPrevisao(null)).toBeCloseTo(K.previsao.pior);
    const e = w.economia!, c = w.ligas[0].clubes[0];
    e.decisaoBilhetes = prepararDecisao(e, c, dia(2026, 7, 1));
    const d = e.decisaoBilhetes;
    expect(() => decidir(e, d.refLugar * 10, d.refQuota)).toThrow(/limites/);
    decidir(e, d.refLugar, d.refQuota);
    expect(() => decidir(e, d.refLugar, d.refQuota)).toThrow(/fechados/);
    e.decisaoBilhetes = null;
  }, 600000);
});

describe('prompt 35: venda de todos os clubes', () => {
  it('uma vez por ano, com duas linhas próprias e a soma igual ao total; nunca acima do tecto nem da lotação', async () => {
    const v = await mundo(2026), e = v.economia!, s = e.clubes, x = s.p22, antes = s.caixa.slice();
    venderTodos(e, dia(2026, 7, 15), -1);
    const caixa = s.caixa.slice();
    let n = 0;
    for (let c = 0; c < s.n; c++) {
      if (v.liga[c] < 0 || !x[c * N_F + F.INICIADO]) continue;
      const o = c * N_F;
      n++;
      expect(x[o + F.LA]).toBeGreaterThanOrEqual(0);
      expect(x[o + F.LA]).toBeLessThanOrEqual(Math.ceil(x[o + F.TECTO] > 0 ? x[o + F.TECTO] : K.tecto * s.capacidade[c]) + 1);
      expect(caixa[c]).toBeGreaterThan(antes[c]);
      // As duas linhas somam o que entrou na caixa (menos o imposto sobre a receita).
      expect(s.receitaEpoca(c)).toBeCloseTo(x[o + F.LA] * x[o + F.P_LA] + x[o + F.SOC] * x[o + F.QUOTA], -1);
    }
    expect(n).toBeGreaterThan(300);
    venderTodos(e, dia(2026, 7, 15), -1);
    expect(Array.from(s.caixa)).toEqual(Array.from(caixa));
    for (const r of DIA_DE_JOGO) expect(RECEITAS as readonly string[]).toContain(r);
  }, 600000);

  it.runIf(COM_FM27)('clubes com valor conhecido a ±10%', async () => {
    const { readFileSync, readdirSync, existsSync } = await import('node:fs');
    const v = await mundo(2026), e = v.economia!, x = e.clubes.p22, reais = new Map<string, number>();
    for (const p of readdirSync('packs-fm27')) {
      const f = `packs-fm27/${p}/financas.csv`;
      if (!existsSync(f)) continue;
      const [cab, ...ls] = readFileSync(f, 'utf8').trim().split(/\r?\n/).map((l) => l.split(',')), a = cab.indexOf('preco_lugar_anual'), b = cab.indexOf('lugares_anuais'), i = cab.indexOf('clube');
      if (a < 0 || b < 0) continue;
      for (const l of ls) if (l[b]) reais.set(l[i], Number(l[b]));
    }
    expect(reais.size).toBeGreaterThan(5);
    venderTodos(e, dia(2026, 7, 15), v.clubes.findIndex((k) => reais.has(k.id)));
    for (const [id, alvo] of reais) { const c = v.clubes.findIndex((k) => k.id === id); if (c >= 0) expect(Math.abs(x[c * N_F + F.LA] / alvo - 1), id).toBeLessThanOrEqual(0.1); }
  }, 600000);
});

describe('prompt 35: datas', () => {
  /** Percorre os dias de 5 anos e devolve o que aconteceu ao clube `util`. */
  const correr = (v: World, util: number, cal: string, base: (a: number) => number, mudar?: (a: number) => void) => {
    const e = v.economia!, ev: [string, number][] = [];
    (v.motor as { clubeUtilizador: number }).clubeUtilizador = util;
    for (let d = dia(2026, 7, 1); d < dia(2031, 7, 1); d++) {
      const a = new Date(d * 864e5).getUTCFullYear(), md = new Date(d * 864e5).toISOString().slice(5, 10);
      // A passagem de época corre no fim de Junho (ligas de Agosto a Maio).
      if (md === '06-24') { v.epoca = a; for (const k of Object.keys(v.epocaPorGrupo)) v.epocaPorGrupo[k] = a; mudar?.(a); }
      const t = { ano: d >= dia(a, 6, 24) ? a : a - 1, base: base(d), pacotes: v.pacotes, ligas: new Map(), playoffsSubida: new Map(), barragens: new Map(), jogos: [], comps: [] } as unknown as Temporada;
      for (const q of diaBilhetes(v, d, new Map([[cal, t]]))) ev.push([q, d]);
      if (q0(ev, 'pedido', d) && a % 2) { const y = e.decisaoBilhetes!; decidir(e, y.refLugar, y.refQuota); }
    }
    return ev;
  };
  const q0 = (ev: [string, number][], k: string, d: number) => ev.at(-1)?.[0] === k && ev.at(-1)?.[1] === d;

  it('Europa: 15 de Junho e 15 de Julho em 5 épocas, também com descida e subida; sem escolha, o director decide a 10 de Julho', async () => {
    const v = await mundo(2026), p = v.pacotes.find((q) => q.ligas.length > 1 && v.ligas[q.ligas[0]].regras.epoca.calendario === 'ago_mai')!, util = v.ligas[p.ligas[0]].clubes[3];
    let actual = 0; const ligasVistas = new Set<number>();
    const ev = correr(v, util, 'ago_mai', (d) => d, (a) => { const novo = a === 2028 ? 1 : a === 2030 ? 0 : actual; if (novo !== actual) { const de = v.ligas[p.ligas[actual]].clubes, para = v.ligas[p.ligas[novo]].clubes; de.splice(de.indexOf(util), 1); para.push(util); v.liga[util] = p.ligas[novo]; actual = novo; } ligasVistas.add(v.liga[util]); });
    const de = (k: string) => ev.filter((x) => x[0] === k).map((x) => new Date(x[1] * 864e5).toISOString().slice(0, 10));
    expect(de('pedido')).toEqual(['2026-07-01', '2027-06-15', '2028-06-15', '2029-06-15', '2030-06-15', '2031-06-15']);
    expect(de('resultado')).toEqual(['2026-07-15', '2027-07-15', '2028-07-15', '2029-07-15', '2030-07-15']);
    expect(de('prazo')).toEqual(['2026-07-10', '2028-07-10', '2030-07-10']);
    expect(ligasVistas.size).toBe(2);
    expect(v.economia!.resultadoBilhetes!.vendas).toBeGreaterThan(0);
  }, 600000);

  it('Brasil, no calendário do jogo (Agosto a Maio), e a regra do ano civil: 45 dias antes e 15 dias antes da 1.ª jornada', async () => {
    const v = await mundo(2026), li = v.ligas.findIndex((l) => l.regras.id.startsWith('BRA1')), cal = v.ligas[li].regras.epoca.calendario;
    const ev = correr(v, v.ligas[li].clubes[0], cal, (d) => d);
    expect(ev.filter((x) => x[0] === 'resultado').map((x) => new Date(x[1] * 864e5).toISOString().slice(5, 10))).toEqual(Array(5).fill('07-15'));
    expect(ev.filter((x) => x[0] === 'pedido').length).toBe(6);
    const ini = dia(2027, 4, 1), D = datasVenda('ano_civil', 2027, ini);
    expect([ini - D.pedido, ini - D.resultado]).toEqual([45, 15]);
    // Liga de ano civil: as mesmas contas com o arranque da época dela.
    const u = await mundo(2026), regras = u.ligas[li].regras.epoca as { calendario: string };
    regras.calendario = 'ano_civil';
    const base = (d: number) => { const a = new Date(d * 864e5).getUTCFullYear(); return d < dia(a, 4, 1) ? dia(a - 1, 4, 1) : dia(a, 4, 1); };
    const cv = correr(u, u.ligas[li].clubes[0], 'ano_civil', base);
    regras.calendario = cal;
    const p = cv.filter((x) => x[0] === 'pedido'), r = cv.filter((x) => x[0] === 'resultado');
    expect(r.length).toBeGreaterThanOrEqual(4); expect(p.length).toBeGreaterThanOrEqual(r.length);
    r.forEach((x, i) => expect(x[1] - p[i][1]).toBe(30));
  }, 600000);
});

describe('prompt 35: gravações de antes', () => {
  it('os titulares vêm dos lugares anuais que o clube já tinha e a época em curso não recebe a dobrar', async () => {
    const v = await mundo(2026), e = v.economia!, s = e.clubes, novo = s.p22, V = 76;
    const la = Array.from({ length: s.n }, (_, c) => novo[c * N_F + F.LA]);
    const b = new Float64Array(s.n * V);
    for (let c = 0; c < s.n; c++) b.set(novo.subarray(c * N_F, c * N_F + V), c * V);
    s.p22 = b;
    migrar35(e, dia(2027, 2, 1));
    const x = s.p22;
    expect(x.length).toBe(s.n * N_F);
    for (let c = 0; c < s.n; c++) { expect(x[c * N_F + F.LA]).toBeCloseTo(la[c], 6); expect(x[c * N_F + F.MENSAL]).toBe(1); }
    // Venda só no Verão seguinte: até lá as quotas entram ao mês e o lugar anual jogo a jogo.
    const util = v.ligas[0].clubes[0]; (v.motor as { clubeUtilizador: number }).clubeUtilizador = util;
    const t = (a: number) => new Map([['ago_mai', { ano: a, base: 0, pacotes: v.pacotes, ligas: new Map(), playoffsSubida: new Map(), barragens: new Map(), jogos: [], comps: [] } as unknown as Temporada]]);
    for (let d = dia(2027, 2, 1); d < dia(2027, 6, 15); d++) expect(diaBilhetes(v, d, t(2026))).toEqual([]);
    expect(diaBilhetes(v, dia(2027, 6, 15), t(2026))).toEqual(['pedido']);
    void calibrar35; void preverVenda;
  }, 600000);
});
