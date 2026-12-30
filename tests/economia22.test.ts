// Prompt 22, Bloco 10: economia realista — adeptos (3 camadas), sócios, lugares anuais, ocupação, camisolas e contratos
// comerciais. Âncoras do ano 0 no mundo gerado; cenários A/B/C, superestrela e contratos com as funções puras (cópia do
// estado de um clube); moeda; determinismo e tempo; 30 épocas estáveis.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Rng } from '../src/core/rng.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { DESEMPENHO } from '../src/config/desempenho.ts';
import { E22, ANCORAS_22 } from '../src/config/economia22.ts';
import { LIGAS_ECONOMIA } from '../src/economia/ligasEconomia.ts';
import { F, N_F, passoMes, fechoAno, comercialAno, royaltiesAno, ocupacao22, efeitoEstrelas, type CtxAno, type CtxMes } from '../src/economia/adeptos22.ts';
import { vistaFinancas } from '../src/jogo/vistasA4.ts';

import { fecharVenda } from '../src/economia/bilhetes35.ts';

let w: World;
beforeAll(async () => { w = await mundo(); }, 120000);

// Pelo nome (dados reais) ou, no modo gerado, pela âncora ligada (pela ordem na liga).
const clubePorNome = (nome: string) => {
  const i = w.clubes.findIndex((k) => k.nome === nome);
  if (i >= 0) return i;
  for (const [c, id] of w.economia!.ancoras22) if (id === nome || ANCORAS_22.find((a) => a.id === id)?.nomes?.includes(nome)) return c;
  return -1;
};
const copia = (c: number) => w.economia!.clubes.p22.slice(c * N_F, (c + 1) * N_F);
const ctxAno = (x: Float64Array, ano: number, p: Partial<CtxAno> = {}): CtxAno => ({
  ano, rep: 70, capacidade: 40000, campeao: false, europa: 0, tituloEuropeu: 0, finalEuropeia: false, ucl: false, desceu: false, subiu: false,
  posScore: x[F.POS_MED], crise: false, mPatroc: 1, choqueRenovacao: 0, fTV: 1, sector: 1, inflacao: 0.02, ...p,
});
/** Uma época: 12 meses (Agosto a Julho) e o fecho. */
function epoca(x: Float64Array, ano: number, mes: Partial<CtxMes>, fecho: Partial<CtxAno>, rng = Rng.de(1, 'p22t', ano)) {
  for (let k = 0; k < 12; k++) passoMes(x, 0, { mes: (7 + k) % 12, ano, rep: 70, forma: 1.4, saude: 0, estrelaAlvo: 0, precoRel: 1, ...mes });
  const c = ctxAno(x, ano, fecho), r = fechoAno(x, 0, c, rng), k = 1 + c.inflacao;
  // Prompt 35: sócios e bilhetes de época renovam na venda de Julho (aqui aos preços de sempre, só com a inflação).
  fecharVenda(x, 0, { cap: c.capacidade, preco: x[F.P_LA] * k, ref: x[F.P_LA] * k, elasticidade: 0.45, quota: x[F.QUOTA] * k, refQuota: x[F.QUOTA] * k, estrela: x[F.EST], crise: c.crise, inflacao: c.inflacao }, ano + 1);
  return r;
}

describe('Prompt 22: âncoras do ano 0', () => {
  it('receita total, comercial e dia de jogo das âncoras do Prompt 20 ±10%; camisolas das âncoras ±15%; royalties Real/Man Utd ±15%', () => {
    const e = w.economia!, s = e.clubes, x = s.p22;
    let n = 0;
    for (const [c, a] of e.ancoraDe) {
      if (!e.alvoReceita.has(c)) continue;
      n++;
      const total = e.estimarReceita(c);
      expect(Math.abs(total / e.alvoReceita.get(c)! - 1), a.clube_id).toBeLessThanOrEqual(0.1);
      const o = c * N_F, a22 = ANCORAS_22.find((q) => q.id === e.ancoras22.get(c));
      if (a22?.unidades && !e.ancoras22Ordem.has(c)) expect(Math.abs(x[o + F.CAM] / a22.unidades - 1), a22.id).toBeLessThanOrEqual(0.15);
    }
    expect(n).toBeGreaterThan(10);
    // Verificação do 6.2: royalties de 10% sobre o retalho licenciado (camisolas = 35%).
    for (const [nome, ref] of [['Real Madrid', 76e6], ['Manchester United', 41e6]] as const) {
      const c = clubePorNome(nome);
      // No modo gerado a âncora liga-se pela ordem na liga (royalties limitadas no ano 0) ou não se liga.
      if (c < 0 || e.ancoras22Ordem.has(c)) continue;
      expect(Math.abs(royaltiesAno(x, c * N_F) / ref - 1), nome).toBeLessThanOrEqual(0.15);
    }
    // Stuttgart (150 mil, recorde 2025/26) ±20%.
    const st = clubePorNome('VfB Stuttgart');
    if (st >= 0) expect(Math.abs(x[st * N_F + F.CAM] / 150000 - 1)).toBeLessThanOrEqual(0.2);
  });

  it('ocupação média de cada liga com alvo ±10% (jogos de liga com o adversário médio)', () => {
    const e = w.economia!;
    for (const L of w.ligas) {
      const alvo = LIGAS_ECONOMIA[L.regras.id]?.economia_v22?.ocupacao_media_alvo;
      if (!alvo) continue;
      const cs = L.clubes.filter((c) => c < e.clubes.n);
      let soma = 0, k = 0;
      for (const c of cs) for (const d of cs) if (c !== d) { soma += e.ocupacaoJogo(c, d, 'liga'); k++; }
      expect(Math.abs(soma / k - alvo), L.regras.id).toBeLessThanOrEqual(0.1 * alvo);
    }
  });
});

describe('Prompt 22: cenários (funções puras)', () => {
  it('A: clube médio ganha a Champions 3 anos seguidos — comercial ≥ +40% em 5 anos sem nunca passar de +25% num ano; camisolas ≥ +50%; mais globais', () => {
    const c = w.ligaPorId('GER1').clubes.map((k) => k).sort((a, b) => w.reputacao[b] - w.reputacao[a])[5];
    const x = copia(c);
    const com0 = comercialAno(x, 0), cam0 = x[F.CAM], g0 = x[F.G];
    let ant = x[F.COM_INI];
    for (let y = 0; y < 5; y++) {
      const rep = 72 + 3 * y, ganha = y < 3;
      const r = epoca(x, 2026 + y, { rep, forma: 2 }, { rep, europa: 1, ucl: true, tituloEuropeu: ganha ? 1 : 0, finalEuropeia: ganha, mPatroc: Math.pow(1.03, y + 1), posScore: 0.8 });
      expect(r.bonus).toBeGreaterThanOrEqual(0);
      expect(x[F.COM_INI] / ant).toBeLessThanOrEqual(1 + E22.limites.comercial[1] + 1e-9);
      ant = x[F.COM_INI];
    }
    expect(comercialAno(x, 0) / com0).toBeGreaterThanOrEqual(1.4);
    expect(x[F.CAM] / cam0).toBeGreaterThanOrEqual(1.5);
    expect(x[F.G]).toBeGreaterThan(g0);
  });

  it('B: gigante em queda — comercial −15% a −35% em 5 anos; sócios e núcleo quase intactos', () => {
    const c = clubePorNome('Real Madrid'), x = copia(c);
    const com0 = comercialAno(x, 0), soc0 = x[F.SOC], n0 = x[F.N];
    for (let y = 0; y < 5; y++) {
      // Preços constantes (sem inflação nem crescimento do mercado): só o efeito desportivo.
      const rep = 95 - 4 * (y + 1);
      epoca(x, 2026 + y, { rep, forma: 1.1 }, { rep, europa: y === 0 ? 0.6 : 0, posScore: 0.4, mPatroc: 1, inflacao: 0 });
    }
    const d = comercialAno(x, 0) / com0 - 1;
    expect(d).toBeLessThanOrEqual(-0.15);
    expect(d).toBeGreaterThanOrEqual(-0.35);
    expect(x[F.SOC] / soc0).toBeGreaterThanOrEqual(0.85);
    expect(x[F.N] / n0).toBeGreaterThanOrEqual(0.93);
  });

  it('C: descida — comercial −20% a −30% em 1–2 anos; ocupação mediana ≈ −12% (−3% a −35%); sócios −5% a −12%', () => {
    const c = w.ligaPorId('ESP1').clubes.slice().sort((a, b) => w.reputacao[a] - w.reputacao[b])[2];
    const ocs: number[] = [], soc: number[] = [], com: number[] = [], com1: number[] = [];
    const elast = LIGAS_ECONOMIA.ESP1.economia_v22!.elasticidade_preco, cap = w.economia!.clubes.capacidade[c], e = w.economia!;
    // Na 2.ª divisão: reputação −5 e o factor da TV da liga nova (como no fecho do motor).
    const rep = w.reputacao[c] - 5, fTV = Math.pow(e.tvTotal(w.ligaPorId('ESP2').regras) / e.tvTotal(w.ligaPorId('ESP1').regras), E22.comercial.expoente_tv);
    for (let sd = 0; sd < 200; sd++) {
      const x = copia(c);
      const oc0 = ocupacao22(x, 0, cap, 1, 1, elast, false), com0 = comercialAno(x, 0), soc0 = x[F.SOC];
      epoca(x, 2026, { rep, forma: 0.8 }, { rep, capacidade: cap, desceu: true, posScore: 0, fTV }, Rng.de(sd, 'descida'));
      ocs.push(ocupacao22(x, 0, cap, 1, 1, elast, false) / oc0 - 1);
      soc.push(x[F.SOC] / soc0 - 1);
      com1.push(comercialAno(x, 0) / com0 - 1);
      epoca(x, 2027, { rep, forma: 1.3 }, { rep, capacidade: cap, posScore: 0.5, fTV }, Rng.de(sd, 'descida2'));
      com.push(comercialAno(x, 0) / com0 - 1);
    }
    const med = (v: number[]) => v.slice().sort((a, b) => a - b)[v.length >> 1];
    expect(med(ocs)).toBeGreaterThanOrEqual(-0.16);
    expect(med(ocs)).toBeLessThanOrEqual(-0.08);
    for (const v of ocs) { expect(v).toBeGreaterThanOrEqual(-0.35); expect(v).toBeLessThanOrEqual(-0.03); }
    for (const v of soc) { expect(v).toBeGreaterThanOrEqual(-0.12 - 1e-9); expect(v).toBeLessThanOrEqual(-0.05 + 1e-9); }
    expect(med(com1)).toBeLessThanOrEqual(-0.2);
    expect(med(com)).toBeGreaterThanOrEqual(-0.3);
    expect(med(com)).toBeLessThanOrEqual(-0.2);
  });

  it('superestrela: camisolas +10% a +60% em 1–2 meses; depois da venda fica metade do ganho', () => {
    const c = w.ligaPorId('ENG1').clubes.slice().sort((a, b) => w.reputacao[b] - w.reputacao[a])[8], x = copia(c);
    for (let k = 0; k < 3; k++) passoMes(x, 0, { mes: 8 + k, ano: 2026, rep: 75, forma: 1.4, saude: 0, estrelaAlvo: 0, precoRel: 1 });
    const cam0 = x[F.CAM], alvo = efeitoEstrelas([91]);
    for (let k = 0; k < 2; k++) passoMes(x, 0, { mes: 11 + k, ano: 2026, rep: 75, forma: 1.4, saude: 0, estrelaAlvo: alvo, precoRel: 1 });
    const ganho = x[F.CAM] / cam0 - 1;
    expect(ganho).toBeGreaterThanOrEqual(0.1);
    expect(ganho).toBeLessThanOrEqual(0.6);
    for (let k = 0; k < 6; k++) passoMes(x, 0, { mes: (1 + k) % 12, ano: 2027, rep: 75, forma: 1.4, saude: 0, estrelaAlvo: 0, precoRel: 1 });
    const fica = x[F.CAM] / cam0 - 1;
    expect(fica).toBeGreaterThanOrEqual(0.4 * ganho);
    expect(fica).toBeLessThanOrEqual(0.7 * ganho);
  });
});

describe('Prompt 22: contratos comerciais', () => {
  it('sem subidas a meio do contrato; renovações seguem m_patroc e o prestígio; cláusula de descida aplicada', () => {
    const c = clubePorNome('Arsenal') >= 0 ? clubePorNome('Arsenal') : w.ligaPorId('ENG1').clubes[0];
    const x = copia(c);
    for (let y = 0; y < 8; y++) {
      const p0 = x[F.PRINC], s0 = x[F.SEC], k0 = x[F.KIT], fp = x[F.PRINC_FIM], fs = x[F.SEC_FIM], fk = x[F.KIT_FIM];
      epoca(x, 2026 + y, { rep: 85, forma: 2 }, { rep: 85, europa: 1, ucl: true, campeao: true, mPatroc: Math.pow(1.05, y) });
      if (fp > 2026 + y) expect(x[F.PRINC]).toBeLessThanOrEqual(p0 + 1e-6);
      if (fs > 2026 + y) expect(x[F.SEC]).toBeLessThanOrEqual(s0 + 1e-6);
      if (fk > 2026 + y) expect(x[F.KIT]).toBeLessThanOrEqual(k0 + 1e-6);
    }
    // Renovação: mesmo estado e mesmo acaso, mercado de patrocínio +20% → principal ≈ +20%.
    const base = copia(c);
    base[F.PRINC_FIM] = 2026;
    const a = base.slice(), b = base.slice();
    fechoAno(a, 0, ctxAno(a, 2026, { rep: 80, europa: 0.6 }), Rng.de(5, 'ren'));
    fechoAno(b, 0, ctxAno(b, 2026, { rep: 80, europa: 0.6, mPatroc: 1.2 }), Rng.de(5, 'ren'));
    expect(b[F.PRINC] / a[F.PRINC]).toBeCloseTo(1.2, 1);
    // Prestígio: mais títulos → renovação maior.
    const p = base.slice();
    p[F.TIT_NAC] += 3; p[F.TIT_EUR] += 1;
    fechoAno(p, 0, ctxAno(p, 2026, { rep: 80, europa: 0.6 }), Rng.de(5, 'ren'));
    expect(p[F.PRINC]).toBeGreaterThan(a[F.PRINC]);
    // Cláusula de descida: principal −30% a −50% (antes da renovação).
    const d = copia(c), p0 = d[F.PRINC];
    d[F.PRINC_FIM] = 2030;
    const r = fechoAno(d, 0, ctxAno(d, 2026, { desceu: true }), Rng.de(6, 'desc'));
    expect(d[F.PRINC] / p0).toBeGreaterThanOrEqual(0.5 - 1e-9);
    expect(d[F.PRINC] / p0).toBeLessThanOrEqual(0.7 + 1e-9);
    expect(r.eventos).toBeGreaterThan(0);
  });
});

describe('Prompt 22: integração', () => {
  it('só euros na UI (Finanças, adeptos e contratos)', () => {
    for (const nome of ['Real Madrid', 'Flamengo', 'Manchester United', 'Al-Hilal']) {
      const c = clubePorNome(nome);
      if (c < 0) continue;
      const txt = JSON.stringify(vistaFinancas(w, c, 0, '2026/27'));
      expect(txt).not.toMatch(/R\$|US\$|£|\bUSD\b|\bGBP\b|\bBRL\b|\bSAR\b|\bTRY\b|\bARS\b|\bMXN\b/);
    }
  });

  it('determinístico; semana do mundo dentro do limite; passo mensal de todos os clubes < 0,2 s', async () => {
    const a = await mundo(), b = await mundo();
    const sa = new Simulador(a), sb = new Simulador(b);
    let max = 0;
    for (let k = 0; k < 6; k++) {
      const t = performance.now();
      sa.simularSemana();
      max = Math.max(max, performance.now() - t);
      sb.simularSemana();
    }
    expect(max).toBeLessThan(DESEMPENHO.semana_teto_ms);
    expect(Array.from(a.economia!.clubes.p22)).toEqual(Array.from(b.economia!.clubes.p22));
    const x = a.economia!.clubes.p22.slice(), n = a.economia!.clubes.n;
    const t = performance.now();
    for (let c = 0; c < n; c++) passoMes(x, c * N_F, { mes: 9, ano: 2026, rep: a.reputacao[c], forma: 1.4, saude: 0, estrelaAlvo: 0, precoRel: 1 });
    expect(performance.now() - t).toBeLessThan(200);
  }, 300000);

  it('30 épocas estáveis: comercial ≤ 1,5× o Real inicial sem títulos europeus seguidos; adeptos ≥ 0 e finitos', () => {
    const s = w.economia!.clubes, n = s.n, x = s.p22.slice();
    const real = clubePorNome('Real Madrid'), tecto = 1.5 * comercialAno(x, real * N_F);
    const titulos = new Float64Array(n);
    for (let y = 0; y < 30; y++) {
      const ano = 2026 + y, rng = Rng.de(9, 'trinta', y);
      const camp = new Set<number>(); for (const L of w.ligas) camp.add(L.clubes[rng.int(0, L.clubes.length - 1)]);
      const eur = rng.int(0, n - 1);
      for (let c = 0; c < n; c++) {
        const o = c * N_F;
        if (!x[o + F.INICIADO]) continue;
        const rep = Math.max(1, Math.min(99, w.reputacao[c] + 6 * Math.sin(y / 4 + c)));
        for (let k = 0; k < 12; k++) passoMes(x, o, { mes: (7 + k) % 12, ano, rep, forma: 0.8 + 1.4 * rng.next(), saude: rng.chance(0.05) ? 2 : 0, estrelaAlvo: 0, precoRel: 1 });
        const ctx: CtxAno = { ano, rep, capacidade: s.capacidade[c], campeao: camp.has(c), europa: rep > 80 ? 1 : 0, tituloEuropeu: c === eur ? 1 : 0, finalEuropeia: c === eur, ucl: rep > 80, desceu: false, subiu: false, posScore: rng.next(), crise: false, mPatroc: Math.pow(1.03, y), choqueRenovacao: 0, fTV: 1, sector: 1, inflacao: 0.02 };
        fechoAno(x, o, ctx, Rng.de(9, 'fecho', c, y));
        titulos[c] = titulos[c] * 0.8 + (c === eur ? 1 : 0);
      }
    }
    for (let c = 0; c < n; c++) {
      const o = c * N_F;
      if (!x[o + F.INICIADO]) continue;
      for (const i of [F.N, F.C, F.G, F.SOC, F.CAM, F.LA, F.PRINC, F.SEC, F.KIT]) { expect(Number.isFinite(x[o + i])).toBe(true); expect(x[o + i]).toBeGreaterThanOrEqual(0); }
      expect(x[o + F.LA]).toBeLessThanOrEqual(Math.max(1, s.capacidade[c]) + 1e-6);
      // Adeptos em milhares: nunca acima da população mundial (8 mil milhões).
      expect(x[o + F.N] + x[o + F.C] + x[o + F.G]).toBeLessThan(8e6);
      // Inflação de 30 anos (2%/ano ≈ ×1,8) descontada: o tecto é em termos reais.
      if (titulos[c] < 2) expect(comercialAno(x, o) / Math.pow(1.03, 30)).toBeLessThanOrEqual(tecto);
    }
  }, 300000);
});
