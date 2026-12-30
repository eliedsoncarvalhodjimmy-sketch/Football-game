// Prompt 24 §7: newgens e intakes realistas — classes nacionais, captação, realização, diáspora, elegibilidade.
// 50 épocas × 3 sementes pelo draft anual sem criar jogadores (Juventude.draftAno); o intake completo (com jogadores,
// herança e elegibilidade) em 5 épocas numa semente.
import { describe, expect, it, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Juventude, draftar, type ClubeDraft } from '../src/academia/juventude.ts';
import { lerCsvJuventude } from '../src/academia/csvJuventude.ts';
import { CFG, HERANCA, quotaHeranca, paParaPotencial, potencialParaPa, tabelaPaises, universo } from '../src/academia/classeNacional.ts';
import { fraccaoLivre } from '../src/academia/olheirosJovens.ts';
import { Rng } from '../src/core/rng.ts';
import { INTAKE } from '../src/config/academia.ts';
import DADOS from '../src/config/juventude/dados.json';

const SEMENTES = [2026, 7, 4242];
const EPOCAS = 50;
const diaJunho = (ano: number) => Math.floor(Date.UTC(ano, 5, 15) / 864e5);

interface Epoca { alvo: number; gerados: number[]; ouro: number; paises: number; capt: { c: number; pa: number; real: number; rep: number; campos: number }[]; semLiga: { cand: number; capt: number }; tempo: number }
const porSemente = new Map<number, Epoca[]>();
const mundos = new Map<number, World>();

/** Correlação parcial de x e y controlando z (resíduos de regressões lineares simples). */
function residuos(y: number[], z: number[]): number[] {
  const n = y.length, mz = z.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let szz = 0, szy = 0;
  for (let i = 0; i < n; i++) { szz += (z[i] - mz) ** 2; szy += (z[i] - mz) * (y[i] - my); }
  const b = szz ? szy / szz : 0;
  return y.map((v, i) => v - my - b * (z[i] - mz));
}
function corr(x: number[], y: number[]): number {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
}
/** KS de duas amostras: valor-p assintótico. */
function ks(a: number[], b: number[]): number {
  const x = [...a].sort((p, q) => p - q), y = [...b].sort((p, q) => p - q);
  let i = 0, j = 0, d = 0;
  while (i < x.length && j < y.length) { const v = Math.min(x[i], y[j]); while (i < x.length && x[i] <= v) i++; while (j < y.length && y[j] <= v) j++; d = Math.max(d, Math.abs(i / x.length - j / y.length)); }
  const ne = (x.length * y.length) / (x.length + y.length), l = (Math.sqrt(ne) + 0.12 + 0.11 / Math.sqrt(ne)) * d;
  let p = 0;
  for (let k = 1; k < 100; k++) p += 2 * (-1) ** (k - 1) * Math.exp(-2 * k * k * l * l);
  return Math.min(1, Math.max(0, p));
}

beforeAll(async () => {
  for (const s of SEMENTES) {
    const w = await mundo(s);
    mundos.set(s, w);
    // Um modelo novo por semente (o do mundo fica intacto para os testes do intake completo).
    const J = new Juventude(w, w.academia!), liga = new Set<string>();
    w.clubes.forEach((k, c) => { if (w.liga[c] >= 0) liga.add(k.pais); });
    const eps: Epoca[] = [], org = new Map([...J.tabela().keys()].map((p) => [p, J.organizacaoDe(p)]));
    for (let e = 1; e <= EPOCAS; e++) {
      const t0 = performance.now();
      const { cands, classes, clubes, r, livres } = J.draftAno(diaJunho(w.epoca + e));
      const tempo = performance.now() - t0;
      const gerados = [0, 0, 0, 0];
      let ouro = 0;
      for (const cl of classes.values()) {
        const g = (b: number) => cl.hist.slice(b).reduce((a, x) => a + x, 0);
        gerados[0] += g(8); gerados[1] += g(10); gerados[2] += g(11); gerados[3] += g(12);
        if (cl.rotulo === 'ouro') ouro++;
      }
      const idx = new Map(clubes.map((x, k) => [x.c, x]));
      const capt: Epoca['capt'] = [];
      const semLiga = { cand: 0, capt: 0 };
      cands.forEach((y, i) => {
        if (!liga.has(y.pais)) { semLiga.cand++; if (r.clube[i] >= 0) semLiga.capt++; }
        if (r.clube[i] < 0) return;
        const cl = idx.get(r.clube[i])!;
        capt.push({ c: cl.c, pa: y.pa, real: y.pa * J.qualidadeFormacaoFactor(cl.c), rep: cl.rep, campos: cl.qCampos });
      });
      // Quem a tabela do Prompt 36 deixa com clube, somado pelos jovens de PA ≥ 55 de cada classe.
      let alvo = 0;
      for (const [p, cl] of livres) if (liga.has(p)) for (const v of cl.pa) if (v >= 55) alvo += 1 - fraccaoLivre(v, org.get(p)!);
      eps.push({ alvo, gerados, ouro, paises: classes.size, capt, semLiga, tempo });
    }
    porSemente.set(s, eps);
  }
}, 3_600_000);

describe('Prompt 24 — classes juvenis e captação (50 épocas, 3 sementes)', () => {
  it('dados: o JSON do jogo é o dos CSV (216 países, 320 pesos da diáspora)', () => {
    const ind = lerCsvJuventude(readFileSync('src/config/juventude/indice_juvenil_paises.csv', 'utf8'));
    const dia = lerCsvJuventude(readFileSync('src/config/juventude/diaspora_pesos.csv', 'utf8'));
    expect(DADOS.indice.length).toBe(216);
    expect(DADOS.indice.length).toBe(ind.length);
    expect(DADOS.diaspora.length).toBe(dia.length);
    for (let i = 0; i < ind.length; i++) { expect(DADOS.indice[i].pais).toBe(ind[i].pais); expect(DADOS.indice[i].qualidade_juvenil_0a100).toBe(ind[i].qualidade_juvenil_0a100); }
  });

  it('1. raridade por época: ≥90 4–10, ≥85 25–50, ≥80 120–250, ≥70 centenas a ~1500', () => {
    const m = [0, 0, 0, 0];
    let n = 0;
    for (const eps of porSemente.values()) for (const e of eps) { e.gerados.forEach((v, k) => (m[k] += v)); n++; }
    const [g70, g80, g85, g90] = m.map((v) => v / n);
    console.log(`raridade média: ≥70 ${g70.toFixed(0)} ≥80 ${g80.toFixed(0)} ≥85 ${g85.toFixed(1)} ≥90 ${g90.toFixed(1)}`);
    expect(g90).toBeGreaterThanOrEqual(4); expect(g90).toBeLessThanOrEqual(10);
    expect(g85).toBeGreaterThanOrEqual(25); expect(g85).toBeLessThanOrEqual(50);
    expect(g80).toBeGreaterThanOrEqual(120); expect(g80).toBeLessThanOrEqual(250);
    expect(g70).toBeGreaterThanOrEqual(100); expect(g70).toBeLessThanOrEqual(1500);
  });

  // Prompt 36 (secção 4): a captação de Junho deixa por descobrir a parte da tabela (por potencial); o resto entra durante o ano.
  it('volume: jovens de PA ≥55 captados em Junho = os que a tabela do Prompt 36 não deixa por descobrir (países com liga, ± 10%)', () => {
    let s = 0, n = 0, alvo = 0;
    for (const eps of porSemente.values()) for (const e of eps) { s += e.capt.length - e.semLiga.capt; n++; alvo += e.alvo; }
    console.log(`PA ≥55 captados em Junho nos países com liga: ${(s / n).toFixed(0)} (tabela: ${(alvo / n).toFixed(0)})`);
    expect(s / alvo).toBeGreaterThanOrEqual(0.9);
    expect(s / alvo).toBeLessThanOrEqual(1.1);
  });

  it('2. concentração: top-10 com 45–65% dos PA ≥85; os 100 mais pequenos com ≥1 do decil de topo em 10 épocas em ≥8%', () => {
    let top = 0, tot = 0, casos = 0, com = 0, comM = 0;
    for (const [s, eps] of porSemente) {
      const w = mundos.get(s)!;
      const clubes = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0).sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b);
      const top10 = new Set(clubes.slice(0, 10)), peq = clubes.slice(-100);
      for (const e of eps) for (const x of e.capt) if (x.pa >= 85) { tot++; if (top10.has(x.c)) top++; }
      // Decil de topo do intake do país do clube (a classe que o clube pode disputar; o decil mundial também se mostra).
      const paisDe = (c: number) => w.clubes[c].pais;
      for (let j = 0; j + 10 <= eps.length; j += 10) {
        const tem = new Set<number>(), temM = new Set<number>();
        for (const e of eps.slice(j, j + 10)) {
          const porPais = new Map<string, number[]>();
          for (const x of e.capt) (porPais.get(paisDe(x.c)) ?? porPais.set(paisDe(x.c), []).get(paisDe(x.c))!).push(x.pa);
          const corte = new Map([...porPais].map(([p, v]) => { v.sort((a, b) => b - a); return [p, v[Math.floor(v.length / 10)]]; }));
          const ps = e.capt.map((x) => x.pa).sort((a, b) => b - a), corteM = ps[Math.floor(ps.length / 10)];
          for (const x of e.capt) { if (x.pa >= corte.get(paisDe(x.c))!) tem.add(x.c); if (x.pa >= corteM) temM.add(x.c); }
        }
        for (const c of peq) if (temM.has(c)) comM++;
        for (const c of peq) { casos++; if (tem.has(c)) com++; }
      }
    }
    console.log(`top-10: ${(top / tot * 100).toFixed(1)}% de ${tot} PA ≥85; pequenos com joia: ${(com / casos * 100).toFixed(1)}% (decil do país; decil mundial ${(comM / casos * 100).toFixed(1)}%)`);
    expect(top / tot).toBeGreaterThanOrEqual(0.45); expect(top / tot).toBeLessThanOrEqual(0.65);
    expect(com / casos).toBeGreaterThanOrEqual(0.08);
  });

  it('3. campos juvenis: não mudam o PA de base (controlando a reputação); a realização sim (0,15–0,35)', () => {
    const x: number[] = [], pa: number[] = [], real: number[] = [], rep: number[] = [];
    for (const eps of porSemente.values()) for (const e of eps.slice(0, 10)) for (const c of e.capt) { x.push(c.campos); pa.push(c.pa); real.push(c.real); rep.push(c.rep); }
    const rx = residuos(x, rep), rBase = corr(rx, residuos(pa, rep)), rReal = corr(rx, residuos(real, rep));
    console.log(`corr parcial campos × PA base ${rBase.toFixed(3)}; campos × PA realizado ${rReal.toFixed(3)}`);
    expect(Math.abs(rBase)).toBeLessThan(0.1);
    expect(rReal).toBeGreaterThanOrEqual(0.15); expect(rReal).toBeLessThanOrEqual(0.35);
  });

  it('4. gerações: variância entre anos e ~5% de gerações de ouro', () => {
    let ouro = 0, n = 0;
    for (const eps of porSemente.values()) for (const e of eps) { ouro += e.ouro; n += e.paises; }
    console.log(`gerações de ouro: ${(ouro / n * 100).toFixed(2)}%`);
    expect(ouro / n).toBeGreaterThanOrEqual(0.03); expect(ouro / n).toBeLessThanOrEqual(0.07);
    // A classe de um país muda de ano para ano (factor de geração + Poisson), mais do que só o Poisson.
    const eps = porSemente.get(SEMENTES[0])!, ger = eps.map((e) => e.gerados[0]);
    const m = ger.reduce((a, b) => a + b, 0) / ger.length, sd = Math.sqrt(ger.reduce((a, b) => a + (b - m) ** 2, 0) / ger.length);
    expect(sd / m).toBeGreaterThan(0.02);
  });

  it('5. utilizador = IA: as mesmas regras (KS p > 0,05)', () => {
    const w = mundos.get(SEMENTES[0])!, J = new Juventude(w, w.academia!);
    const clubes = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0);
    const marcados = new Set(clubes.filter((_, k) => k % 9 === 0));
    const a: number[] = [], b: number[] = [];
    for (let e = 1; e <= 10; e++) {
      const d = diaJunho(w.epoca + e);
      const { cands, clubes: cl, r } = J.draftAno(d);
      // Mesmo ano, mesmos candidatos: os clubes marcados como do utilizador.
      const cl2: ClubeDraft[] = cl.map((x) => ({ ...x, utilizador: marcados.has(x.c), vagas: x.vagas }));
      const r2 = draftar(cands, cl2, J.tabela(), Rng.de(w.semente, 'draft24-u', e));
      cands.forEach((y, i) => { if (marcados.has(r.clube[i])) a.push(y.pa); if (marcados.has(r2.clube[i])) b.push(y.pa); });
    }
    const p = ks(a, b);
    console.log(`KS utilizador × IA: p = ${p.toFixed(3)} (${a.length} / ${b.length})`);
    expect(p).toBeGreaterThan(0.05);
  });

  it('6. países sem liga: têm classe, uma parte chega aos clubes do jogo, sem explosão de entidades', () => {
    let cand = 0, capt = 0;
    for (const eps of porSemente.values()) for (const e of eps) { cand += e.semLiga.cand; capt += e.semLiga.capt; expect(e.paises).toBeGreaterThan(200); }
    console.log(`sem liga: ${capt}/${cand} candidatos captados (${(capt / cand * 100).toFixed(1)}%)`);
    expect(capt).toBeGreaterThan(0);
    expect(capt / cand).toBeLessThan(0.5);
  });

  it('8. desempenho e determinismo do draft anual', () => {
    for (const eps of porSemente.values()) for (const e of eps) expect(e.tempo).toBeLessThan(2000);
    const w = mundos.get(SEMENTES[1])!;
    const d = diaJunho(w.epoca + 3);
    const r1 = new Juventude(w, w.academia!).draftAno(d).r, r2 = new Juventude(w, w.academia!).draftAno(d).r;
    expect(Array.from(r1.clube)).toEqual(Array.from(r2.clube));
  });
});

describe('Prompt 24 — intake completo, diáspora e elegibilidade (5 épocas)', () => {
  let w: World;
  let novos: number[] = [];
  beforeAll(() => {
    w = mundos.get(SEMENTES[0])!;
    const st = w.jogadores!, J = w.academia!.juventude;
    for (let e = 1; e <= 5; e++) {
      const n0 = st.n, t0 = performance.now();
      J.anual(diaJunho(w.epoca + e));
      expect(performance.now() - t0).toBeLessThan(5000);
      // Sem explosão: ≤ vagas dos clubes + o máximo do pool exterior + descobertas tardias.
      expect(st.n - n0).toBeLessThan(12000);
      for (let j = n0; j < st.n; j++) novos.push(j);
    }
  }, 600_000);

  it('7. herança: a fracção por país de formação fica a ±20% da quota; elegibilidade coerente', () => {
    const J = w.academia!.juventude, st = w.jogadores!, por = new Map<string, { n: number; h: number }>();
    for (const j of novos) { const f = J.paisFormacao(j), x = por.get(f) ?? { n: 0, h: 0 }; x.n++; if (J.her1[j]) x.h++; por.set(f, x); }
    const liga = new Set<string>(); w.clubes.forEach((k, c) => { if (w.liga[c] >= 0) liga.add(k.pais); });
    let testados = 0;
    for (const p of Object.keys(HERANCA.quotas).filter((k) => !k.startsWith('_'))) {
      const x = por.get(p);
      if (!x || x.n < 400) continue;
      const q = quotaHeranca(J.tabela().get(p), true), f = x.h / x.n;
      console.log(`herança ${p}: ${(f * 100).toFixed(1)}% (quota ${(q * 100).toFixed(0)}%, n ${x.n})`);
      expect(Math.abs(f - q) / q).toBeLessThanOrEqual(0.2);
      testados++;
    }
    expect(testados).toBeGreaterThanOrEqual(4);
    const dia = diaJunho(w.epoca + 5);
    for (const j of novos.slice(0, 3000)) {
      const el = J.elegibilidades(j, dia);
      expect(el[0].selecao).toBe(J.paisFormacao(j));
      for (const h of J.heranca(j)) expect(el.some((e) => e.selecao === h.pais)).toBe(true);
      // Passaporte só pela via do pai.
      if (st.pais2[j] && J.her1[j]) expect(J.heranca(j)[0].via).toBe('pai');
      expect(J.selecaoDe(j).length).toBe(3);
    }
    void liga; void CFG;
  });

  it('7. prender e trocar: o jogo oficial prende, o amigável não; troca única só com ≤3 jogos, sem fase final, 3 anos', () => {
    const J = w.academia!.juventude, st = w.jogadores!;
    const comHer = novos.filter((j) => J.her1[j] && st.clube[j] >= 0 && !J.preso[j]);
    expect(comHer.length).toBeGreaterThan(20);
    const [a, b, c] = comHer;
    const f = (j: number) => J.paisFormacao(j), o = (j: number) => J.heranca(j)[0].pais;
    const dia = diaJunho(w.epoca + 5);
    J.jogoSelecao(f(a), [a], 'AMIG-x', 'AMIG', dia);
    expect(J.preso[a]).toBe(0);
    J.jogoSelecao(f(a), [a], 'QMUNDIAL-x', 'QMUNDIAL', dia);
    expect(J.preso[a]).toBe(1); expect(J.selecaoDe(a)).toBe(f(a)); expect(J.jogosA[a]).toBe(1);
    // Preso a outra selecção: um jogo oficial por outra não muda nada.
    J.jogoSelecao(o(a), [a], 'QEURO-x', 'QEURO', dia);
    expect(J.selecaoDe(a)).toBe(f(a));
    // b: 5 jogos oficiais → nunca troca; c: fase final → nunca troca.
    for (let k = 0; k < 5; k++) J.jogoSelecao(f(b), [b], 'QMUNDIAL-x', 'QMUNDIAL', dia - 4000);
    J.jogoSelecao(f(c), [c], 'MUNDIAL-x', 'MUNDIAL', dia - 4000);
    for (let ano = 6; ano < 30; ano++) J.decisoesSelecao(diaJunho(w.epoca + ano));
    expect(J.selecaoDe(b)).toBe(f(b)); expect(J.trocou[b]).toBe(0);
    expect(J.selecaoDe(c)).toBe(f(c)); expect(J.trocou[c]).toBe(0);
    // Quem trocou fez-o uma vez só, com ≤3 jogos e sem fase final.
    for (const j of comHer) if (J.trocou[j]) { expect(J.faseFinal[j]).toBe(0); expect(J.preso[j]).toBe(1); }
  });

  it('ficha e classes: formação, elegibilidade e painel por país', () => {
    const J = w.academia!.juventude, st = w.jogadores!, dia = diaJunho(w.epoca + 5);
    const j = novos.find((x) => J.her1[x] && st.clube[x] >= 0)!;
    const f = J.ficha(j, dia)!;
    expect(f.formacao.length).toBeGreaterThan(1);
    expect(f.captadoPor).not.toBeNull();
    const painel = J.painel(w.clubes.findIndex((_, c) => w.liga[c] >= 0), dia);
    expect(painel.length).toBeGreaterThan(200);
    expect(painel.some((p) => p.semInfo)).toBe(true);
    expect(painel.some((p) => !p.semInfo && p.top.length > 0)).toBe(true);
  });
});

describe('25/12/2026 — intake realista', () => {
  it('a dimensão do país pesa menos do que as academias; o Brasil não domina os melhores e os clubes britânicos não captam estrangeiros menores', async () => {
    const w = await mundo(2026), jv = w.academia!.juventude!, tab = tabelaPaises([]);
    expect(universo(tab.get('BRA')!, 1) / universo(tab.get('FRA')!, 1)).toBeLessThan(1.5);
    expect(universo(tab.get('NGA')!, 1)).toBeLessThan(universo(tab.get('ESP')!, 1));
    const UK = CFG.captacao.menores_estrangeiro.fechados, top = new Map<string, number>(); let n = 0, fora = 0;
    for (let k = 0; k < 6; k++) {
      const { cands, r } = jv.draftAno(Math.floor(Date.UTC(2027 + k, 5, 15) / 864e5));
      cands.forEach((y, i) => {
        if (y.pa >= 80) { n++; top.set(y.pais, (top.get(y.pais) ?? 0) + 1); }
        const c = r.clube[i]; if (c < 0) return;
        const pc = w.clubes[c].pais; if (pc !== y.pais && UK.includes(pc) !== UK.includes(y.pais)) fora++;
      });
    }
    expect(fora).toBe(0);
    expect((top.get('BRA') ?? 0) / n).toBeLessThan(0.25);
    expect((top.get('NGA') ?? 0) / n).toBeLessThan(0.06);
  }, 300_000);

  it('a âncora da liga mexe na massa e não na elite; a escala dos dados reais chega ao topo e é invertível', async () => {
    const w = await mundo(2026), ac = w.academia!, c = w.clubes.findIndex((_, k) => w.liga[k] >= 0), d = Math.floor(Date.UTC(2027, 5, 15) / 864e5);
    const orig = ac.derivaLiga.bind(ac);
    const pot = (pa: number, deriva: number) => { ac.derivaLiga = () => deriva; return ac.jovemDoModelo(c, pa, new Rng(1), d).pot; };
    try {
      for (const x of [-8, 8]) for (const pa of [INTAKE.ancora.elite, 85, 92]) expect(pot(pa, x)).toBe(pot(pa, 0));
      expect(pot(45, 4)).toBeLessThan(pot(45, 0)); expect(pot(45, -4)).toBeGreaterThan(pot(45, 0));
      for (let pa = 40; pa < 90; pa++) for (const x of [-8, 0, 8]) expect(pot(pa + 1, x)).toBeGreaterThanOrEqual(pot(pa, x));
    } finally { ac.derivaLiga = orig; }
    expect(paParaPotencial(77.2, true)).toBeCloseTo(75); expect(paParaPotencial(88.5, true)).toBeCloseTo(93);
    for (const p of [50, 65, 80, 90]) expect(paParaPotencial(potencialParaPa(p, true), true)).toBeCloseTo(p);
  }, 120_000);
});
