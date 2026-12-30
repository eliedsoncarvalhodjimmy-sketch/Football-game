// Prompt 20, Bloco 8: receitas, TV das ligas, contratos, pára-quedas, salários, prémios, inscrição, fair play e moedas.
import { describe, expect, it, beforeAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { LIGAS_ECONOMIA, calcularDistribuicao, fraccaoFixa, renegociarContrato, probSubida, paraquedasDescida, poolParaquedas, factorAjusteSalarial, aplicarTecto, type EntradaDistribuicao, type ContextoDescida } from '../src/economia/ligasEconomia.ts';
import { premiosTaca, multiplicadorCicloUEFA, bonusValorUCL, pesoEscalao, pesoCompeticao } from '../src/economia/premiosCompeticoes.ts';
import { lerAncoras, ligarAncoras, normalizarNome, ehReserva, ancorasParaCsv, classesDaLiga, alvosPorClasse, type ClubeParaLigar } from '../src/economia/receitasReais.ts';
import { sancaoFairPlay, squadCostRatio, limiteSquadCost } from '../src/economia/fairPlay.ts';
import { regrasDoPais, validarLista, validarListaEuropeia, escolherListaEuropeia, trocarListaEuropeia, limiteListaEuropeia, maxEstrangeirosJogo, maxEstrangeirosLista, type JogadorInscricao } from '../src/regras/inscricao.ts';
import { validarMoedasObjecto, validarMoedasTexto, paraEuros } from '../src/economia/moedas.ts';
import { RECEITAS_REAIS_CSV } from '../src/config/receitasReaisDados.ts';
import { ATRACTIVIDADE } from '../src/config/atractividade.ts';

const entradas = (n: number, semente = 1): EntradaDistribuicao[] => Array.from({ length: n }, (_, i) => {
  const r = ((i * 7919 + semente * 104729) % 97) / 97;
  return { clube: i, posicao: i + 1, audiencia: 40 + 55 * r, historico: 50 + 40 * ((i * 31) % n) / n, pontos: 3 * (n - i), vitorias: n - i, empates: i % 4, jovens: (i * 3) % 7 };
});
const somar = (v: number[]) => v.reduce((a, b) => a + b, 0);

describe('moedas (Bloco 7): só euros', () => {
  it('nenhum símbolo de outra moeda em src/config/*.json nem fora das colunas de rastreio do CSV', () => {
    const dir = new URL('../src/config/', import.meta.url).pathname;
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) expect(validarMoedasObjecto(f, JSON.parse(readFileSync(dir + f, 'utf8'))), f).toEqual([]);
    expect(validarMoedasTexto('receitas_reais.csv', RECEITAS_REAIS_CSV, true)).toEqual([]);
    expect(validarMoedasObjecto('x', { a: 'custa £5 M' }).length).toBe(1);
    expect(validarMoedasObjecto('x', { a: 'R$ 100' }).length).toBe(1);
    expect(validarMoedasObjecto('x', { valor_original: '£5' }).length).toBe(0);
    expect(paraEuros(100, 'GBP')).toBeCloseTo(116.7);
    expect(paraEuros(6.3, 'BRL')).toBeCloseTo(1, 2);
  });
  it('o CSV das âncoras e o módulo gerado coincidem', () => {
    expect(readFileSync(new URL('../src/config/receitas_reais.csv', import.meta.url), 'utf8')).toBe(RECEITAS_REAIS_CSV);
    expect(ancorasParaCsv(lerAncoras())).toBe(RECEITAS_REAIS_CSV);
  });
});

describe('TV das ligas (Bloco 2)', () => {
  it('soma da distribuição = pote em todas as ligas (com e sem tecto, blocos incluídos); parte fixa + desempenho = pote', () => {
    for (const [id, cfg] of Object.entries(LIGAS_ECONOMIA)) {
      if (cfg.pote_tv_eur <= 0) continue;
      const es = entradas(20);
      const t = calcularDistribuicao(cfg, es).total;
      expect(somar(t) / cfg.pote_tv_eur, id).toBeCloseTo(1, 9);
      const fixa = somar(calcularDistribuicao(cfg, es, cfg.pote_tv_eur, new Set(['igual', 'facility', 'historico', 'audiencia', 'social', 'jovens', 'interesse'])).total);
      expect(fixa / cfg.pote_tv_eur, id).toBeCloseTo(fraccaoFixa(cfg), 9);
    }
  });
  it('LaLiga: razão máx/mín ≤ 3,5; Premier League: merit decrescente pela posição', () => {
    const es = entradas(20).map((e, i) => ({ ...e, audiencia: i < 2 ? 100 : 20 }));
    const t = calcularDistribuicao(LIGAS_ECONOMIA.ESP1, es).total;
    expect(Math.max(...t) / Math.min(...t)).toBeLessThanOrEqual(3.5 + 1e-9);
    expect(aplicarTecto([10, 1, 1], 3.5).reduce((a, b) => a + b, 0)).toBeCloseTo(12);
    const m = calcularDistribuicao(LIGAS_ECONOMIA.ENG1, entradas(20)).porTipo.posicao;
    for (let i = 1; i < 20; i++) expect(m[i]).toBeLessThan(m[i - 1]);
    expect(m[0] / m[19]).toBeCloseTo(20.7, 1);
  });
  it('chaves: Brasil 40/30/30 (Libra) e 45/30/25 (LFU); Turquia 48/46/6; Bundesliga 50/43/4/3; Serie A 50/28/22 (+1,1 jovens)', () => {
    const fr = (id: string, tipo: string, es = entradas(20)) => somar(calcularDistribuicao(LIGAS_ECONOMIA[id], es).porTipo[tipo] ?? []) / LIGAS_ECONOMIA[id].pote_tv_eur;
    const bra = LIGAS_ECONOMIA.BRA1.blocos!;
    expect(bra.map((b) => b.componentes.map((c) => c.peso))).toEqual([[0.4, 0.3, 0.3], [0.45, 0.3, 0.25]]);
    expect(bra[0].clubes).toBe(9);
    expect(fr('BRA1', 'igual')).toBeCloseTo((0.4 * 174.6 + 0.45 * 269.8) / 444.4, 6);
    expect(fr('TUR1', 'igual')).toBeCloseTo(0.48, 9); expect(fr('TUR1', 'vitorias')).toBeCloseTo(0.46, 9); expect(fr('TUR1', 'top_n')).toBeCloseTo(0.06, 9);
    expect(fr('GER1', 'igual', entradas(18))).toBeCloseTo(0.5, 9); expect(fr('GER1', 'historico', entradas(18))).toBeCloseTo(0.43, 9);
    expect(fr('GER1', 'jovens', entradas(18))).toBeCloseTo(0.04, 9); expect(fr('GER1', 'interesse', entradas(18))).toBeCloseTo(0.03, 9);
    expect(fr('ITA1', 'igual')).toBeCloseTo(0.5, 9); expect(fr('ITA1', 'posicao')).toBeCloseTo(0.28, 9);
    expect(fr('ITA1', 'social') + fr('ITA1', 'jovens')).toBeCloseTo(0.22, 9); expect(fr('ITA1', 'jovens')).toBeCloseTo(0.011, 9);
    // Portugal: centralização desde a 1.ª época, €225 M (90/10).
    expect(LIGAS_ECONOMIA.POR1.pote_tv_eur + LIGAS_ECONOMIA.POR2.pote_tv_eur).toBeCloseTo(225e6);
    expect(LIGAS_ECONOMIA.POR1.pote_tv_eur / 225e6).toBeCloseTo(0.9);
  });
  it('contratos: ciclos de 5 anos nas 10 ligas e 3 nas restantes; variação ∈ [10%, 20%]; determinismo; forçar; valor conhecido', () => {
    const cinco = ['ENG1', 'ESP1', 'ITA1', 'GER1', 'FRA1', 'POR1', 'BRA1', 'TUR1', 'KSA1', 'USA1'];
    for (const [id, cfg] of Object.entries(LIGAS_ECONOMIA)) if (cfg.contrato) expect(cfg.contrato.duracao_anos, id).toBe(cinco.includes(id) ? 5 : 3);
    const ct = LIGAS_ECONOMIA.ESP1.contrato!;
    let k = 0;
    const rng = () => ((k = (k * 1103515245 + 12345) % 2147483648) / 2147483648);
    let sobe = 0;
    for (let i = 0; i < 500; i++) {
      const r = renegociarContrato(ct, 1000, 2027, rng, 0, false);
      expect(Math.abs(r.variacao)).toBeGreaterThanOrEqual(0.1 - 1e-12);
      expect(Math.abs(r.variacao)).toBeLessThanOrEqual(0.2 + 1e-12);
      expect(r.novoPote).toBeCloseTo(1000 * (1 + r.variacao));
      expect(r.proxima).toBe(2032);
      if (r.variacao > 0) sobe++;
    }
    expect(sobe / 500).toBeGreaterThan(0.4); expect(sobe / 500).toBeLessThan(0.6);
    const a = () => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); };
    expect(renegociarContrato(ct, 1000, 2027, a(), 0.5, false)).toEqual(renegociarContrato(ct, 1000, 2027, a(), 0.5, false));
    expect(probSubida(1)).toBe(0.75); expect(probSubida(-5)).toBe(0.25); expect(probSubida(0)).toBe(0.5);
    expect(renegociarContrato({ ...ct, forcar_variacao: -0.15 }, 1000, 2027, rng, 1, false).novoPote).toBeCloseTo(850);
    const tur = renegociarContrato(LIGAS_ECONOMIA.TUR1.contrato!, LIGAS_ECONOMIA.TUR1.pote_tv_eur, 2027, rng, 0, true);
    expect(tur.novoPote).toBe(302.7e6);
  });
});

describe('pára-quedas e subida (Bloco 2.14)', () => {
  const ctx: ContextoDescida = { quotaAnterior: 50e6, poteLiga: 71e6, multContrato: 1, mediaQuotaCima: 40e6, mediaQuotaBaixo: 4e6, epocasUltimas3: 1, epocasUltimas4: 1, umaEpoca: false };
  it('Inglaterra 55/45/20 de €103,2 M (2 épocas se só esteve uma); Itália 10/15/25; Países Baixos €0,6 M; Polónia 1%; França min(25%, 15 M) e metade; genérico 25% e 50%', () => {
    expect(paraquedasDescida(LIGAS_ECONOMIA.ENG1.paraquedas, ctx).map((x) => Math.round(x / 1e5) / 10)).toEqual([56.8, 46.4, 20.6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.ENG1.paraquedas, { ...ctx, umaEpoca: true }).length).toBe(2);
    expect(paraquedasDescida(LIGAS_ECONOMIA.ITA1.paraquedas, ctx)).toEqual([10e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.ITA1.paraquedas, { ...ctx, epocasUltimas3: 2, epocasUltimas4: 2 })).toEqual([15e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.ITA1.paraquedas, { ...ctx, epocasUltimas3: 3, epocasUltimas4: 3 })).toEqual([25e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.NED1.paraquedas, ctx)).toEqual([0.6e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.POL1.paraquedas, ctx)[0]).toBeCloseTo(0.71e6);
    expect(paraquedasDescida(LIGAS_ECONOMIA.FRA1.paraquedas, ctx)).toEqual([12.5e6, 6.25e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.FRA1.paraquedas, { ...ctx, quotaAnterior: 100e6 })).toEqual([15e6, 7.5e6]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.BRA1.paraquedas, ctx)).toEqual([]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.JPN1.paraquedas, ctx)).toEqual([]);
    expect(paraquedasDescida(LIGAS_ECONOMIA.SUI1.paraquedas, ctx)).toEqual([9e6, 4.5e6]);
    expect(LIGAS_ECONOMIA.BRA2.bonus_subida_eur).toEqual({ campeao: 0.56e6, outros: 0.21e6 });
  });
  it('Espanha: fundo de €45,7 M repartido pela quota anterior com mínimo 9 e máximo 18,5 (soma = fundo)', () => {
    const v = poolParaquedas(45.7e6, 9e6, 18.5e6, [80e6, 79e6, 40e6]);
    expect(somar(v)).toBeCloseTo(45.7e6, 0);
    for (const x of v) { expect(x).toBeGreaterThanOrEqual(9e6 - 1); expect(x).toBeLessThanOrEqual(18.5e6 + 1); }
    expect(v[0]).toBeGreaterThan(v[2]);
  });
});

describe('salários ao mudar de divisão (Bloco 2.15)', () => {
  it('−50%/+50% entre 1.ª e 2.ª; ∓25% entre 2.ª e 3.ª e 3.ª e 4.ª; descer e voltar a subir = 0,75', () => {
    expect(factorAjusteSalarial(1, 2)).toBe(0.5); expect(factorAjusteSalarial(2, 1)).toBe(1.5);
    expect(factorAjusteSalarial(2, 3)).toBe(0.75); expect(factorAjusteSalarial(3, 2)).toBe(1.25);
    expect(factorAjusteSalarial(3, 4)).toBe(0.75); expect(factorAjusteSalarial(4, 3)).toBe(1.25);
    expect(factorAjusteSalarial(1, 2) * factorAjusteSalarial(2, 1)).toBe(0.75);
    expect(factorAjusteSalarial(1, 1)).toBe(1);
  });
  it('no mundo: a massa salarial de um clube que desce da 1.ª para a 2.ª cai 50% (qualquer país, arredondado a 1 000 €)', async () => {
    const w = await mundo();
    const e = w.economia!, st = w.jogadores!;
    for (const id of ['ENG1', 'BRA1', 'JPN1']) {
      const c = w.ligaPorId(id).clubes[3];
      const antes = w.plantel[c].filter((j) => st.clube[j] === c).reduce((a, j) => a + st.salario[j], 0);
      const n = w.plantel[c].filter((j) => st.clube[j] === c).length;
      e.ajustarSalariosDivisao(c, 1, 2);
      expect(Math.abs(e.clubes.folha[c] - 0.5 * antes)).toBeLessThanOrEqual(500 * n + 1);
    }
  }, 60000);
});

describe('prémios (Blocos 3 e 4)', () => {
  it('taças: FA Cup campeão €2,47 M na final; Copa do Brasil €12,38 M; sem tabela, base × 2^k e campeão ≈ 3,5% do pote', () => {
    const fa = premiosTaca('ENG-FAC', 8, 3303e6);
    expect(fa.porRonda.at(-1)! + fa.campeaoExtra).toBe(2470000);
    const cdb = premiosTaca('BRA-CDB', 9, 444e6);
    expect(cdb.porRonda.at(-1)! + cdb.campeaoExtra).toBe(12380000);
    const sui = premiosTaca('SUI-SWC', 5, 21.8e6);
    expect(sui.estimado).toBe(true);
    for (let k = 1; k < 5; k++) expect(Math.abs(sui.porRonda[k] - 2 * sui.porRonda[k - 1])).toBeLessThanOrEqual(2000);
    expect(somar(sui.porRonda) + sui.campeaoExtra).toBeCloseTo(0.035 * 21.8e6, -4);
    expect(premiosTaca('ENG-FAC', 8, 3303e6, 1.1).campeaoExtra).toBe(1430000);
  });
  it('UEFA +3% por ciclo de 5 anos a partir de 2027/28 (nunca desce)', () => {
    expect(multiplicadorCicloUEFA(2026)).toBe(1);
    expect(multiplicadorCicloUEFA(2027)).toBeCloseTo(1.03); expect(multiplicadorCicloUEFA(2031)).toBeCloseTo(1.03);
    expect(multiplicadorCicloUEFA(2032)).toBeCloseTo(1.0609); expect(multiplicadorCicloUEFA(2037)).toBeCloseTo(1.03 ** 3);
    for (let a = 2026; a < 2060; a++) expect(multiplicadorCicloUEFA(a + 1)).toBeGreaterThanOrEqual(multiplicadorCicloUEFA(a));
  });
  it('pilar "valor" da UCL: soma = 35% do pote; top-5 recebe mais do que um clube 31–60; pesos das competições', () => {
    const part = Array.from({ length: 36 }, (_, i) => i);
    const b = bonusValorUCL(part, (c) => c * 3 + 1, 2467e6);
    expect(somar([...b.values()]) / (0.35 * 2467e6)).toBeCloseTo(1, 9);
    expect(b.get(0)!).toBeGreaterThan(b.get(15)!);
    expect(pesoEscalao(5)).toBe(60); expect(pesoEscalao(6)).toBe(40); expect(pesoEscalao(31)).toBe(12); expect(pesoEscalao(61)).toBe(0);
    expect([pesoCompeticao('UCL'), pesoCompeticao('UEL'), pesoCompeticao('UECL'), pesoCompeticao('CLI'), pesoCompeticao('ACLE')]).toEqual([1, 0.55, 0.35, 0.45, 0.3]);
    expect(ATRACTIVIDADE.competicao.UECL).toBe(0.35);
  });
});

describe('âncoras (Bloco 1 e anexo dos nomes)', () => {
  it('normaliza nomes (acentos, maiúsculas, prefixos, abreviaturas) e exclui equipas B', () => {
    expect(normalizarNome('Man Utd')).toBe(normalizarNome('Manchester United'));
    expect(normalizarNome('Manchester Utd')).toBe(normalizarNome('Man United'));
    expect(normalizarNome('FC Bayern München')).toBe(normalizarNome('Bayern Munich'));
    expect(normalizarNome('Atlético de Madrid')).toBe(normalizarNome('Atletico de Madrid'));
    expect(normalizarNome('SL Benfica')).toBe('benfica');
    expect(ehReserva('Real Madrid Castilla')).toBe(true); expect(ehReserva('Barcelona B')).toBe(true); expect(ehReserva('Barcelona')).toBe(false);
  });
  it('liga por nome só no país certo; armadilhas; sem duplicados; por reputação só com classe coerente', () => {
    const A = lerAncoras();
    const c = (idx: number, nome: string, pais: string, liga: string, rep: number, classe: ClubeParaLigar['classe'] = 'topo', media = 100e6): ClubeParaLigar => ({ idx, nome, pais, liga, reputacao: rep, classe, mediaLiga: media });
    const clubes = [
      c(1, 'Man Utd', 'ENG', 'ENG1', 85), c(2, 'Inter Miami CF', 'USA', 'USA1', 70), c(3, 'Internacional', 'BRA', 'BRA1', 75), c(4, 'Barcelona SC', 'ECU', 'ECU1', 70),
      c(5, 'Liverpool FC', 'URU', 'URU1', 60), c(6, 'Real Madrid Castilla', 'ESP', 'ESP2', 50), c(7, 'Real Madrid CF', 'ESP', 'ESP1', 95, 'gigante', 176e6),
      c(8, 'Clube Gigante', 'GER', 'GER1', 92, 'gigante', 166e6), c(9, 'Clube Pequeno', 'GER', 'GER1', 50, 'cauda', 166e6),
    ];
    const lg = ligarAncoras(A, clubes);
    const por = (id: string) => lg.find((x) => x.ancora.clube_id === id)!;
    expect(por('Manchester United')).toMatchObject({ clube: 1, metodo: 'nome' });
    expect(por('Real Madrid')).toMatchObject({ clube: 7, metodo: 'nome' });
    expect(por('Inter').clube).toBeNull();
    expect(por('Barcelona').clube).toBeNull();
    expect(por('Liverpool').clube).toBeNull();
    expect(por('Bayern')).toMatchObject({ clube: 8, metodo: 'reputacao', aConfirmar: true });
    expect(por('Dortmund').clube).toBeNull(); // o clube que sobra é "cauda": não recebe a âncora (Bloco 1.4)
    const usados = lg.filter((x) => x.clube !== null).map((x) => x.clube);
    expect(new Set(usados).size).toBe(usados.length);
  });
  it('classes 0,6/0,9/1,3/2,0/3,5 normalizadas à média da liga; nenhum alvo 0', () => {
    const reps = [95, 90, ...Array.from({ length: 18 }, (_, i) => 87 - 3 * i)];
    const cl = classesDaLiga(reps);
    expect(cl[0]).toBe('gigante'); expect(cl[1]).toBe('candidato'); expect(cl[19]).toBe('cauda');
    const al = alvosPorClasse(100, cl);
    expect(somar(al) / 20).toBeGreaterThanOrEqual(100 - 1e-6);
    expect(Math.min(...al)).toBeGreaterThan(0);
  });
  it('no mundo: Real Madrid 1 000–1 200 M€ e Barcelona 900–1 000 M€ (prevista + Europa esperada); ±10% em todas as âncoras ligadas; nenhum clube com receita 0; determinismo', async () => {
    const w: World = await mundo();
    const e = w.economia!, s = e.clubes;
    const total = (nome: string) => { const l = e.ligacoes.find((x) => x.ancora.clube_id === nome)!; return s.receitaPrevista[l.clube!] + (l.ancora.receita_recorrente_eur - e.alvoReceita.get(l.clube!)!); };
    expect(total('Real Madrid')).toBeGreaterThanOrEqual(1000e6); expect(total('Real Madrid')).toBeLessThanOrEqual(1200e6);
    expect(total('Barcelona')).toBeGreaterThanOrEqual(900e6); expect(total('Barcelona')).toBeLessThanOrEqual(1000e6);
    for (const l of e.ligacoes) if (l.clube !== null) expect(Math.abs(total(l.ancora.clube_id) / l.ancora.receita_recorrente_eur - 1), l.ancora.clube_id).toBeLessThanOrEqual(0.1);
    for (const L of w.ligas) for (const c of L.clubes) expect(s.receitaPrevista[c]).toBeGreaterThan(0);
    // Sem duplicados e cada âncora ligada a um clube do país dela.
    const ls = e.ligacoes.filter((x) => x.clube !== null);
    expect(new Set(ls.map((x) => x.clube)).size).toBe(ls.length);
    for (const l of ls) expect(w.clubes[l.clube!].pais).toBe(l.ancora.pais);
    const v = await mundo();
    for (let c = 0; c < w.clubes.length; c++) expect(v.economia!.clubes.receitaPrevista[c]).toBe(s.receitaPrevista[c]);
    // Dupla contagem: uma venda não entra na receita recorrente prevista.
    const c0 = ls[0].clube!;
    const antes = e.estimarReceita(c0);
    s.lancar(c0, 'transferencias', 50e6);
    expect(e.estimarReceita(c0)).toBe(antes);
  }, 120000);
});

describe('inscrição (Bloco 5)', () => {
  const J = (id: number, o: Partial<JogadorInscricao> = {}): JogadorInscricao => ({ id, gr: false, idade: 26, nacional: true, estrangeiro: false, naoUE: false, formadoLocal: true, formadoClube: false, ...o });
  it('lista europeia: até 25, ≥ 2 guarda-redes, ≥ 8 formados localmente (≥ 4 do clube) senão encolhe; 3 trocas', () => {
    expect(limiteListaEuropeia(8, 4)).toBe(25); expect(limiteListaEuropeia(6, 4)).toBe(23); expect(limiteListaEuropeia(8, 2)).toBe(23);
    const base = Array.from({ length: 25 }, (_, i) => J(i, { gr: i < 2, formadoLocal: i < 8, formadoClube: i < 4 }));
    expect(validarListaEuropeia(base)).toEqual([]);
    expect(validarListaEuropeia(base.map((j) => (j.id < 3 ? { ...j, formadoLocal: false, formadoClube: false } : j))).length).toBeGreaterThan(0);
    expect(validarListaEuropeia(base.map((j) => ({ ...j, formadoClube: j.id < 2 }))).length).toBeGreaterThan(0);
    expect(validarListaEuropeia(base.map((j) => ({ ...j, gr: j.id === 0 }))).length).toBeGreaterThan(0);
    expect(validarListaEuropeia([...base, J(99)]).length).toBeGreaterThan(0);
    const pool = Array.from({ length: 35 }, (_, i) => J(i, { gr: i % 12 === 0, formadoLocal: i % 3 === 0, formadoClube: i % 6 === 0 }));
    const lista = escolherListaEuropeia(pool);
    expect(validarListaEuropeia(lista)).toEqual([]);
    expect(lista.filter((j) => j.gr).length).toBeGreaterThanOrEqual(2);
    const fora = pool.filter((j) => !lista.some((x) => x.id === j.id));
    const ok = trocarListaEuropeia(lista, lista.filter((j) => !j.gr && !j.formadoLocal).slice(0, 3).map((j) => j.id), fora.filter((j) => !j.formadoLocal).slice(0, 3), 0);
    expect(ok.avisos).toEqual([]);
    const nao = trocarListaEuropeia(ok.lista, [ok.lista[20].id], [fora.at(-1)!], 3);
    expect(nao.avisos.length).toBe(1);
  });
  it('Turquia 10+4; Brasil 9→5 por jogo (2026–2030); Arábia 10 (16 desde 2028); Alemanha mínimo 12 alemães; Japão 5 por jogo', () => {
    const tur = regrasDoPais('TUR');
    const est = (n: number, jovens: number) => Array.from({ length: n }, (_, i) => J(i, { nacional: false, estrangeiro: true, formadoLocal: false, nascimento: i < jovens ? '2004-05-01' : '1995-01-01' }));
    expect(validarLista([...est(14, 4), ...Array.from({ length: 10 }, (_, i) => J(100 + i))], tur, 2026)).toEqual([]);
    expect(validarLista([...est(14, 3), ...Array.from({ length: 10 }, (_, i) => J(100 + i))], tur, 2026).length).toBe(1);
    expect(validarLista(est(15, 6), tur, 2026).some((x) => x.includes('15 estrangeiros'))).toBe(true);
    const bra = regrasDoPais('BRA');
    expect([2026, 2027, 2028, 2029, 2030, 2035].map((a) => maxEstrangeirosJogo(bra, a))).toEqual([9, 8, 7, 6, 5, 5]);
    const ksa = regrasDoPais('KSA');
    expect(maxEstrangeirosLista(ksa, 2027)).toBe(10); expect(maxEstrangeirosLista(ksa, 2028)).toBe(16); expect(maxEstrangeirosJogo(ksa, 2027)).toBe(8);
    expect(regrasDoPais('GER').min_nacionais_lista).toBe(12);
    expect(maxEstrangeirosJogo(regrasDoPais('JPN'), 2026)).toBe(5);
    expect(regrasDoPais('ARG').min_formados_localmente).toBe(8);
  });
});

describe('fair play (Bloco 6)', () => {
  it('80% para todos; sem sanção abaixo; multa proporcional e escalada; lista UEFA e restrição de mercado na reincidência; pontos só em Inglaterra', () => {
    expect(limiteSquadCost('ENG', true)).toBe(0.8); expect(limiteSquadCost('ESP', false)).toBe(0.8);
    expect(squadCostRatio({ salarios: 60, amortizacoes: 15, agentes: 5, receita: 90, lucroJogadores: 10 })).toBeCloseTo(0.8);
    expect(sancaoFairPlay(0.79, 0.8, 100e6, 0, 'ESP')).toBeNull();
    const a = sancaoFairPlay(0.9, 0.8, 100e6, 0, 'ESP')!, b = sancaoFairPlay(0.9, 0.8, 100e6, 1, 'ESP')!, c = sancaoFairPlay(1.2, 0.8, 100e6, 2, 'ENG')!;
    expect(b.multa).toBeCloseTo(2 * a.multa); expect(a.listaUEFA).toBeNull(); expect(b.listaUEFA).toBe(22);
    expect(c.restricaoMercado).toBe(true); expect(c.pontos).toBe(6);
    expect(sancaoFairPlay(1.2, 0.8, 100e6, 2, 'ESP')!.pontos).toBe(0);
    expect(sancaoFairPlay(0.9, 0.8, 200e6, 0, 'ESP')!.multa).toBeCloseTo(2 * a.multa);
  });
});

describe('editor e ecrã (Bloco 7)', () => {
  it('tabelas económicas: CSV de ida e volta sem alterações; [C] editado e âncora fora de ±10% avisam; números inválidos dão erro', async () => {
    const { TABELAS_ECO, tabelaParaCsv, importarCsvTabela, validarMoedasTabelas } = await import('../src/editor/tabelasEconomia.ts');
    for (const id of Object.keys(TABELAS_ECO) as (keyof typeof TABELAS_ECO)[]) {
      const r = importarCsvTabela(id, tabelaParaCsv(id));
      expect(r.erros, id).toEqual([]); expect(r.alteradas, id).toBe(0); expect(r.moedas, id).toEqual([]);
    }
    const c = tabelaParaCsv('ligas_economia').replace(/^ligas\.ITA2,pote_tv_eur,[^,]+/m, 'ligas.ITA2,pote_tv_eur,90000000');
    const r = importarCsvTabela('ligas_economia', c);
    expect(r.alteradas).toBe(1); expect(r.avisos.some((x) => x.includes('[C]'))).toBe(true);
    expect((r.json as { ligas: Record<string, { pote_tv_eur: number }> }).ligas.ITA2.pote_tv_eur).toBe(90e6);
    expect(importarCsvTabela('ligas_economia', c.replace('90000000', 'abc')).erros.length).toBe(1);
    const a = tabelaParaCsv('receitas_reais').replace('Real Madrid,ESP,ESP1,Real Madrid CF|Real Madrid,EUR,2024/25,1161000000,1,1161000000', 'Real Madrid,ESP,ESP1,Real Madrid CF|Real Madrid,EUR,2024/25,1400000000,1,1400000000');
    expect(importarCsvTabela('receitas_reais', a).avisos.some((x) => x.startsWith('Real Madrid') && x.includes('±10%'))).toBe(true);
    expect(importarCsvTabela('premios_tacas', tabelaParaCsv('premios_tacas') + 'x,y,1,\n').erros.length).toBe(1);
    expect(validarMoedasTabelas()).toEqual([]);
    expect(validarMoedasTabelas({ origem: 't', texto: 'a,b\n1,£5', csv: true }).length).toBe(1);
  });
  it('Finanças: separador Receita com a decomposição e a âncora real', async () => {
    const { vistaFinancasP12 } = await import('../src/jogo/vistaFinancasP12.ts');
    const { htmlFinancasP12, uiFinInicial } = await import('../src/ui/ecraFinancas.ts');
    const w = await mundo();
    const e = w.economia!;
    const c = [...e.ancoraDe.keys()][0] ?? 0;
    const p12 = vistaFinancasP12(w, c, 0, 2026, '');
    expect(p12.receita.partes.map((x) => x.cat)).toEqual(['comercial', 'bilhetes_epoca', 'quotas', 'bilheteira', 'hospitalidade', 'tv', 'premios', 'outras']); // Prompt 35: quotas e bilhetes de época à parte
    if (e.ancoraDe.size) expect(p12.receita.ancora!.total).toBeGreaterThan(0);
    const ui = { ...uiFinInicial(), tab: 'Receita' as const, ancora: true };
    const html = htmlFinancasP12({ p12, saude: 'Estável', fairPlay: null, epoca: '2026/27' } as never, ui, null);
    expect(html).toContain('Decomposição');
    if (e.ancoraDe.size) expect(html).toContain('Âncora real');
  });
});

describe('lista de inscrição na liga (Bloco 5)', () => {
  const jog = (id: number, o: Partial<JogadorInscricao> = {}): JogadorInscricao => ({ id, gr: false, idade: 25, nacional: true, estrangeiro: false, naoUE: false, formadoLocal: true, formadoClube: false, ...o });
  it('escolhe os melhores até ao máximo, com 2 guarda-redes; sub-21 isentos em Inglaterra; limites de estrangeiros', async () => {
    const { escolherListaLiga } = await import('../src/regras/inscricao.ts');
    const js = Array.from({ length: 30 }, (_, i) => jog(i, { gr: i >= 28 }));
    const esp = escolherListaLiga(js, regrasDoPais('ESP'), 2026);
    expect(esp.lista.length).toBe(25); expect(esp.lista.filter((j) => j.gr).length).toBe(2);
    expect(validarLista(esp.lista, regrasDoPais('ESP'), 2026)).toEqual([]);
    const eng = escolherListaLiga(js.map((j, i) => ({ ...j, idade: i < 4 ? 19 : 25 })), regrasDoPais('ENG'), 2026);
    expect(eng.isentos.length).toBe(4); expect(eng.lista.length).toBe(25);
    const est = escolherListaLiga(Array.from({ length: 28 }, (_, i) => jog(i, { gr: i >= 26, nacional: i >= 6, estrangeiro: i < 6, naoUE: i < 6, formadoLocal: i >= 6 })), regrasDoPais('ESP'), 2026);
    expect(est.lista.filter((j) => j.naoUE).length).toBe(3);
  });
  it('no mundo: os não inscritos ficam fora dos jogos da liga e o plano põe-nos à venda ou a empréstimo (até 21)', async () => {
    const { plantelLiga, foraDaListaLiga } = await import('../src/regras/listaLiga.ts');
    const w = await mundo();
    const st = w.jogadores!, m = w.mercado!;
    const c = w.ligaPorId('ESP1').clubes[0];
    const dia = Math.floor(Date.UTC(2026, 9, 1) / 864e5);
    // Junta 6 jogadores livres ao plantel para passar dos 25.
    const livres = Array.from({ length: st.n }, (_, j) => j).filter((j) => st.clube[j] < 0).slice(0, 6);
    for (const j of livres) { st.clube[j] = c; w.plantel[c].push(j); }
    const pl = w.plantel[c].filter((j) => st.clube[j] === c);
    const fora = foraDaListaLiga(w, c, dia, pl);
    expect(pl.length - fora.length).toBeLessThanOrEqual(25);
    const jogam = plantelLiga(w, c, dia);
    expect(jogam.length).toBeLessThanOrEqual(25);
    for (const j of fora) expect(jogam).not.toContain(j);
    const plano = m.planos.obter(c, dia);
    for (const j of fora) expect(plano.excedentes.some((x) => x.j === j) || plano.emprestar.includes(j)).toBe(true);
  });
});
