import { fontePacotes } from '../src/data/fonteNode.ts';
// Prompt 12, Blocos 1 e 2: dívida por contratos e renegociação.
import { describe, expect, it } from 'vitest';
import { ateJulho, mundo } from './helpers.ts';
import { Economia } from '../src/economia/motorEconomico.ts';
import { construirMundo } from '../src/engine/world.ts';
import { dados } from './helpers.ts';
import { Rng } from '../src/core/rng.ts';
import { ClubStore, N_RUB, IDX_RUBRICA } from '../src/club/store.ts';
import { Dividas, novoContrato, prestacao, valorPresente, finalPara, totalAPagar } from '../src/economia/dividas.ts';
import { termos, formasDeReduzir, aceitacao, responder, pisoPrestacao, aplicarAcordo, podeRenegociar, type ContextoReneg, type Proposta } from '../src/economia/renegociacao.ts';
import { RENEGOCIACAO, ATRASOS, ANGARIACAO, ACCOES_CRISE } from '../src/config/dividas.ts';
import { aconselhar, folgaMensal, MANDATO_PADRAO, mandatoIA, foraDoMandato } from '../src/economia/director.ts';
import { atrasosMes } from '../src/economia/atrasos.ts';
import { angariar, iaCriseFinanceira, venderAccoes } from '../src/economia/projeccao.ts';
import type { MembroStaff } from '../src/staff/staff.ts';
import { simularLiquidacao, liquidar, aconselharLiquidacao, liquidarDelegado } from '../src/economia/liquidacao.ts';
import { abrirCarteira, emprestarAoClube, doarAoClube, doacaoMaxima } from '../src/economia/carteira.ts';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { Sessao } from '../src/jogo/sessao.ts';

/**
 * Clube com receita entre 30 e 45 M€ que entra em crise (folga mensal negativa) com o empréstimo de 89,6 M€ dos testes.
 * No modo fm27 a massa salarial real deixa muitos destes clubes com folga mesmo com esse empréstimo (Bloco 4):
 * procura-se o primeiro que fica em crise; no modo gerado é o mesmo clube de antes.
 */
function clubeEmCrise(w: Awaited<ReturnType<typeof mundo>>, extra: (c: number) => boolean = () => true): number {
  const e = w.economia!, s = e.clubes;
  const cs = w.ligas.flatMap((l) => l.clubes).filter((x) => s.receitaPrevista[x] > 30e6 && s.receitaPrevista[x] < 45e6 && extra(x));
  for (const c of cs) {
    const antes = e.dividas.porClube[c];
    e.dividas.porClube[c] = [novoContrato(`d${c}-900`, 'banco', 89.6e6, 0.009, 108, dia() - 400, 'gerado')];
    e.dividas.sincronizar(s, c);
    const f = folgaMensal(e, c);
    e.dividas.porClube[c] = antes;
    e.dividas.sincronizar(s, c);
    if (f < 0) return c;
  }
  return cs[0];
}

const crise: ContextoReneg = { saude: 2, avisos: 0, reputacaoGestor: 50, director: { nivel: 10, contactos: 10 }, programaFisco: false };
const dia = () => Math.floor(Date.UTC(2026, 9, 1) / 864e5);
const banco = () => novoContrato('b', 'banco', 89.6e6, 0.009, 108, 0, 'gerado');

describe('Bloco 1: prestação e contratos', () => {
  it('fórmula da prestação: i = 0, juro normal (exemplo do enunciado) e pagamento final', () => {
    expect(prestacao(120, 0, 12)).toBeCloseTo(10, 9);
    expect(prestacao(120, 0, 12, 24)).toBeCloseTo(8, 9);
    expect(prestacao(89.6e6, 0.009, 108) / 1e6).toBeCloseTo(1.30, 2);
    expect(totalAPagar(banco()) / 1e6).toBeCloseTo(140.4, 0);
    // Com pagamento final B a prestação desce; o valor presente das prestações mais o do final dá o capital.
    const P = prestacao(1e6, 0.01, 60, 3e5);
    expect(P).toBeLessThan(prestacao(1e6, 0.01, 60));
    expect(valorPresente(P, 0.01, 60, 3e5)).toBeCloseTo(1e6, 0);
    expect(finalPara(1e6, 0.01, 60, P)).toBeCloseTo(3e5, 0);
  });

  it('pagar todos os meses liquida o contrato; juros na rubrica, capital à caixa; sem negativos nem NaN', () => {
    const s = new ClubStore(); s.crescer(1); s.caixa[0] = 1e9; s.receitaPrevista[0] = 1e8;
    const d = new Dividas();
    d.de(0).push(novoContrato('k', 'banco', 1e7, 0.008, 24, 0, 'gerado'));
    const P = d.de(0)[0].prestacao;
    for (let m = 0; m < 24; m++) d.pagarMes(s, 0);
    expect(d.de(0).length).toBe(0);
    expect(s.dividaBanco[0]).toBe(0);
    expect(1e9 - s.caixa[0]).toBeCloseTo(24 * P, -1);
    expect(s.conta(0, 'juros')).toBeCloseTo(24 * P - 1e7, -1);
  });

  it('prestação abaixo dos juros: a diferença acumula ao capital e o pagamento final liquida tudo', () => {
    const s = new ClubStore(); s.crescer(1); s.caixa[0] = 1e9;
    const d = new Dividas();
    const k = novoContrato('k', 'banco', 1e7, 0.01, 12, 0, 'gerado');
    k.prestacao = 0.5 * k.capital * k.juro; k.final = finalPara(k.capital, k.juro, 12, k.prestacao);
    d.de(0).push(k);
    const esperado = 12 * k.prestacao + k.final;
    d.pagarMes(s, 0);
    expect(d.de(0)[0].capital).toBeGreaterThan(1e7);
    for (let m = 1; m < 12; m++) d.pagarMes(s, 0);
    expect(d.de(0).length).toBe(0);
    expect((1e9 - s.caixa[0]) / esperado).toBeCloseTo(1, 4);
  });

  it('no mundo: contratos por credor em todos os clubes, saldos coerentes com a dívida, determinismo', async () => {
    const w = await mundo();
    const e = w.economia!, s = e.clubes;
    let comOutros = 0, n = 0;
    for (const L of w.ligas) for (const c of L.clubes) {
      n++;
      const ks = e.dividas.de(c);
      if (ks.some((k) => k.credor !== 'banco' && k.credor !== 'dono')) comOutros++;
      expect(Math.abs(e.dividas.soma(c) - (s.dividaBanco[c] + s.dividaDono[c] + s.dividaOutros[c]))).toBeLessThan(1);
      for (const k of ks) {
        for (const v of [k.capital, k.prestacao, k.juro, k.meses, k.final, k.original]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); }
        expect(k.original).toBeGreaterThanOrEqual(k.capital - 1);
      }
    }
    expect(comOutros / n).toBeGreaterThan(0.3);
    expect(comOutros / n).toBeLessThan(0.95);
    const w2 = await mundo();
    expect(JSON.stringify(w2.economia!.dividas.de(5))).toBe(JSON.stringify(e.dividas.de(5)));
  }, 60000);

  it('dividas.csv substitui os contratos gerados do clube', async () => {
    const d = await dados();
    const v = construirMundo(d, { semente: 2026, modo: 'teste' });
    const id = v.clubes[v.ligas[0].clubes[3]].id;
    const linhas: Record<string, string>[] = [{ clube: id, credor: 'fisco', tipo: 'Parcelamento fiscal', capital: '12000000', juro_mensal: '0.004', meses: '120', origem: 'manual' }, { clube: id, credor: 'banco', capital: '5000000', juro_mensal: '0.009', meses: '60' }];
    const e = new Economia(v, [], [], { dividas: linhas });
    const c = v.idx(id), ks = e.dividas.de(c);
    expect(ks.length).toBe(2);
    expect(ks[0].credor).toBe('fisco');
    expect(e.clubes.dividaBanco[c]).toBe(5e6);
    expect(e.clubes.dividaOutros[c]).toBe(12e6);
  }, 60000);
});

describe('Bloco 2: renegociação', () => {
  it('exemplo do enunciado (banco, −40 %): com entrada 26,6 M€ / total 167 M€; sem entrada, final ≈ 175 M€ / total ≈ 315 M€', () => {
    const k = banco();
    const f = formasDeReduzir(k, 0.4, crise, 1e9);
    const A = f.find((x) => x.nome === 'Com entrada')!.termos, B = f.find((x) => x.nome === 'Com pagamento final')!.termos;
    expect(A.meses).toBe(180);
    expect(A.juro).toBeCloseTo(0.0105, 4);
    expect(A.prestacao / 1e6).toBeCloseTo(0.78, 2);
    expect(A.entrada / 1e6).toBeCloseTo(26.6, 0);
    expect(A.total / 1e6).toBeCloseTo(167.1, 0);
    expect(B.final / 1e6).toBeGreaterThan(170);
    expect(B.final / 1e6).toBeLessThan(180);
    expect(B.total / 1e6).toBeGreaterThan(310);
    expect(B.naoCobreJuros).toBe(true);
  });

  it('renegociar baixa a prestação e sobe o juro e o total; a prestação nunca desce abaixo de 60 % da original', () => {
    const k = banco();
    for (const r of [0.05, 0.15, 0.3, 0.4]) {
      const p: Proposta = { reducao: r, meses: 180, entrada: 0, garantias: [], carencia: 0 };
      const t = termos(k, p, crise);
      expect(t.prestacao).toBeLessThanOrEqual(k.prestacao * (1 - r) + 1);
      expect(t.juro).toBeGreaterThan(k.juro);
      expect(t.total).toBeGreaterThan(totalAPagar(k));
    }
    // Duas reduções de 40 % seguidas: a segunda bate no piso.
    const k2 = banco();
    const p: Proposta = { reducao: 0.4, meses: 180, entrada: 0, garantias: [], carencia: 0 };
    aplicarAcordo(k2, termos(k2, p, crise), p, 0);
    expect(k2.prestacao).toBeGreaterThanOrEqual(pisoPrestacao(k2) - 1);
    expect(termos(k2, { ...p, reducao: 0.1 }, crise).impossivel).toMatch(/60%/);
    // Redução acima de 40 %: fica nos 40 %.
    expect(termos(banco(), { ...p, reducao: 0.6 }, crise).reducao).toBeLessThan(0.41);
  });

  it('aceitação: menor com mais redução, maior com melhor director, fisco quase fechado, nunca acima de 95', () => {
    const k = banco();
    const A = (r: number, ctx = crise, kk = k) => { const p: Proposta = { reducao: r, meses: 180, entrada: 0, garantias: [], carencia: 0 }; return aceitacao(kk, p, termos(kk, p, ctx), ctx).valor; };
    expect(A(0.4)).toBeLessThan(A(0.15));
    const niv = (n: number | null) => ({ ...crise, director: n === null ? null : { nivel: n, contactos: 10 } });
    expect(A(0.15, niv(null))).toBeLessThan(A(0.15, niv(4)));
    expect(A(0.15, niv(4))).toBeLessThan(A(0.15, niv(10)));
    expect(A(0.15, niv(10))).toBeLessThan(A(0.15, niv(19)));
    const fisco = novoContrato('f', 'fisco', 1e8, 0.004, 200, 0, 'gerado');
    expect(A(0.15, niv(20), fisco)).toBeLessThanOrEqual(5);
    const saudavel = { ...crise, saude: 0, director: { nivel: 20, contactos: 20 }, reputacaoGestor: 100 };
    const dono = novoContrato('d', 'dono', 1e7, 0.001, 40, 0, 'gerado');
    expect(A(0.05, saudavel, dono)).toBeLessThanOrEqual(RENEGOCIACAO.aceitacao_max);
  });

  it('respostas determinísticas; taxas de 1000 tentativas na tabela de referência (banco e laboral em crise, director 10)', () => {
    const taxa = (k: ReturnType<typeof banco>, r: number) => {
      const f = formasDeReduzir(k, r, crise, 0).find((x) => x.proposta.entrada === 0)!;
      let ok = 0;
      for (let s = 0; s < 1000; s++) if (responder(k, f.proposta, crise, Rng.de(s, 't', r)).tipo === 'aceita') ok++;
      return ok / 10;
    };
    const k = banco();
    expect(taxa(k, 0.15)).toBeGreaterThanOrEqual(35); expect(taxa(k, 0.15)).toBeLessThanOrEqual(45);
    expect(taxa(k, 0.4)).toBeGreaterThanOrEqual(5); expect(taxa(k, 0.4)).toBeLessThanOrEqual(10);
    const lab = novoContrato('l', 'laboral', 99.6e6, 0.005, 108, 0, 'gerado');
    expect(taxa(lab, 0.15)).toBeGreaterThanOrEqual(20); expect(taxa(lab, 0.15)).toBeLessThanOrEqual(30);
    expect(taxa(lab, 0.4)).toBeGreaterThanOrEqual(3); expect(taxa(lab, 0.4)).toBeLessThanOrEqual(8);
    const fisco = novoContrato('f', 'fisco', 179.6e6, 0.004, 227, 0, 'gerado');
    expect(taxa(fisco, 0.15)).toBeLessThan(5); expect(taxa(fisco, 0.4)).toBeLessThan(2);
    const p: Proposta = { reducao: 0.2, meses: 180, entrada: 0, garantias: [], carencia: 0 };
    expect(JSON.stringify(responder(k, p, crise, Rng.de(9, 'x')))).toBe(JSON.stringify(responder(k, p, crise, Rng.de(9, 'x'))));
  });

  it('no jogo: proposta → resposta em 3–21 dias → acordo aplicado (ou espera de 90 dias); sem segunda proposta pendente', async () => {
    const w = await mundo();
    const e = w.economia!, g = e.gestaoDividas;
    const c = w.ligas[0].clubes.find((x) => e.dividas.de(x).some((k) => k.credor === 'banco' && k.meses > 24))!;
    const k = e.dividas.de(c).find((x) => x.credor === 'banco' && x.meses > 24)!;
    const antes = k.prestacao;
    const p: Proposta = { reducao: 0.1, meses: Math.min(180, k.meses + 36), entrada: 0, garantias: ['tv'], carencia: 0 };
    const ped = g.propor(c, k.id, p, dia());
    expect(typeof ped).not.toBe('string');
    if (typeof ped === 'string') return;
    expect(ped.respostaDia - dia()).toBeGreaterThanOrEqual(3);
    expect(ped.respostaDia - dia()).toBeLessThanOrEqual(21);
    expect(g.propor(c, k.id, p, dia())).toMatch(/proposta/);
    g.processar(dia() + 30);
    expect(ped.estado).not.toBe('pendente');
    if (ped.estado === 'aceite') { expect(k.prestacao).toBeLessThan(antes); expect(k.renegociacoes).toBe(1); expect(k.esperaAte).toBe(ped.respostaDia + RENEGOCIACAO.espera_acordo); }
    else if (ped.estado === 'recusada') expect(k.esperaAte).toBe(ped.respostaDia + RENEGOCIACAO.espera_recusa);
    else expect(ped.estado).toBe('contraproposta');
    expect(e.eventos.some((x) => x.tipo === 'divida' && x.clube === c)).toBe(true);
  }, 60000);
});

describe('Bloco 3: Director Financeiro', () => {
  async function caso() {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
    const c = clubeEmCrise(w);
    const preparar = (nivel: number | null, attrs?: Partial<Record<string, number>>) => {
      const k = novoContrato(`d${c}-900`, 'banco', 89.6e6, 0.009, 108, dia() - 400, 'gerado');
      e.dividas.porClube[c] = [k];
      e.dividas.sincronizar(s, c);
      s.caixa[c] = 3e6;
      g.pedidos = []; g.relatorios = []; g.aprovacoes = [];
      const ms = (e.staff.porClube[c] ??= []).filter((m) => m.cargo !== 'diretor_financeiro');
      if (nivel !== null) ms.push({ id: `df${nivel}`, nome: 'DF', cargo: 'diretor_financeiro', nivel, atributos: { negociacao: nivel, analise_financeira: nivel, contactos: nivel, prudencia: nivel, ...attrs }, contactosTipo: 'banca', salario: 0, contratoFim: dia() + 999, clube: c, idade: 50, origem: 'manual' } as MembroStaff);
      e.staff.porClube[c] = ms;
      return k;
    };
    return { w, e, s, g, c, preparar };
  }

  it('directores gerados têm os 4 atributos (negociação, análise financeira, contactos, prudência) e um tipo de contactos', async () => {
    const w = await mundo();
    const dfs = Object.values(w.economia!.staff.porClube).flat().filter((m) => m.cargo === 'diretor_financeiro');
    expect(dfs.length).toBeGreaterThan(0);
    for (const m of dfs.slice(0, 50)) {
      for (const a of ['negociacao', 'analise_financeira', 'contactos', 'prudencia']) expect((m.atributos as Record<string, number>)[a]).toBeGreaterThanOrEqual(1);
      expect(m.contactosTipo).toBeTruthy();
    }
  }, 60000);

  it('melhor director: mais aceitação e melhor juro no mesmo pedido; contactos no tipo do credor ajudam', async () => {
    const { g, c, preparar } = await caso();
    const p: Proposta = { reducao: 0.2, meses: 180, entrada: 0, garantias: [], carencia: 0 };
    const res = [null, 4, 10, 19].map((n) => { const k = preparar(n); const ctx = g.contexto(c, dia()); const t = termos(k, p, ctx); return { a: aceitacao(k, p, t, ctx).valor, juro: t.juro }; });
    for (let i = 1; i < res.length; i++) { expect(res[i].a).toBeGreaterThan(res[i - 1].a); expect(res[i].juro).toBeLessThanOrEqual(res[i - 1].juro); }
    const k = preparar(10, { contactos: 20 }); const ctx = g.contexto(c, dia());
    const comContactos = aceitacao(k, p, termos(k, p, ctx), ctx).valor;
    expect(comContactos).toBeGreaterThan(res[2].a);
  }, 60000);

  it('conselho: nada a recomendar com folga positiva; em crise recomenda com intervalo de probabilidade (mais estreito no melhor director)', async () => {
    const { e, s, c, preparar } = await caso();
    preparar(10);
    e.dividas.porClube[c] = []; e.dividas.sincronizar(s, c);
    s.caixa[c] = 50e6;
    if (folgaMensal(e, c) >= 0) expect(aconselhar(e, c, dia()).recomendacoes).toHaveLength(0);
    const larg = (n: number) => { preparar(n); const a = aconselhar(e, c, dia()); expect(a.recomendacoes.length).toBeGreaterThan(0); const r = a.recomendacoes[0]; expect(r.probabilidade[0]).toBeLessThanOrEqual(r.probabilidade[1]); return r.probabilidade[1] - r.probabilidade[0]; };
    expect(larg(19)).toBeLessThan(larg(4));
  }, 60000);

  it('delegação: nunca sai do mandato; sem director não há delegação; determinística', async () => {
    const { w, s, g, c, preparar } = await caso();
    const corre = (nivel: number | null, sd: number) => {
      (w as unknown as { semente: number }).semente = 9000 + sd;
      const k = preparar(nivel); const antes = k.prestacao;
      s.caixa[c] = -1e6;
      g.definirModo(c, 'delegar', MANDATO_PADRAO);
      for (let m = 0; m < 6; m++) { g.mensal(dia() + 30 * m); for (let d = 7; d <= 28; d += 7) g.processar(dia() + 30 * m + d); }
      g.definirModo(c, 'eu');
      return { k, antes };
    };
    for (const nivel of [4, 10, 19]) for (let sd = 0; sd < 15; sd++) {
      const { k, antes } = corre(nivel, sd);
      if (!k.renegociacoes) continue;
      expect(k.prestacao).toBeGreaterThanOrEqual(antes * (1 - MANDATO_PADRAO.reducaoMax) - 1);
      expect(k.juro).toBeLessThanOrEqual(MANDATO_PADRAO.juroMax + 1e-12);
      expect(k.final).toBeLessThanOrEqual(MANDATO_PADRAO.finalMax);
      expect(k.garantias).not.toContain('estadio');
    }
    const sem = corre(null, 0);
    expect(sem.k.renegociacoes).toBe(0);
    expect(g.pedidos).toHaveLength(0);
    const a = corre(19, 3), b = corre(19, 3);
    expect(JSON.stringify(a.k)).toBe(JSON.stringify(b.k));
  }, 120000);
});

describe('Bloco 4: liquidação antecipada e carteira pessoal', () => {
  async function caso(nivel: number | null = 12) {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
    const c = w.ligas.flatMap((l) => l.clubes).find((x) => s.receitaPrevista[x] > 30e6 && s.receitaPrevista[x] < 45e6)!;
    const k = novoContrato(`d${c}-900`, 'banco', 20e6, 0.009, 108, dia() - 400, 'gerado');
    e.dividas.porClube[c] = [k];
    e.dividas.sincronizar(s, c);
    s.caixa[c] = 30e6;
    s.injeccoes[c] = 0;
    const ms = (e.staff.porClube[c] ??= []).filter((m) => m.cargo !== 'diretor_financeiro');
    if (nivel !== null) ms.push({ id: 'dfL', nome: 'DF', cargo: 'diretor_financeiro', nivel, atributos: { negociacao: nivel, analise_financeira: nivel, contactos: nivel, prudencia: nivel }, contactosTipo: 'banca', salario: 0, contratoFim: dia() + 999, clube: c, idade: 50, origem: 'manual' } as MembroStaff);
    e.staff.porClube[c] = ms;
    return { w, e, s, g, c, k };
  }

  it('total: paga o capital + penalização do banco (0–3 %) com a caixa e poupa os juros futuros; a dívida desaparece', async () => {
    const { e, s, c, k } = await caso();
    const caixa = s.caixa[c], total = totalAPagar(k), cap = k.capital;
    const sim = simularLiquidacao(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'caixa' });
    expect(sim.erro).toBe('');
    expect(sim.penalizacao / cap).toBeGreaterThan(0);
    expect(sim.penalizacao / cap).toBeLessThanOrEqual(0.03);
    expect(sim.jurosPoupados).toBeCloseTo(total - cap, -2);
    expect(liquidar(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'caixa' }, dia())).toBe('');
    expect(s.caixa[c]).toBeCloseTo(caixa - sim.custo, 0);
    expect(e.dividas.de(c)).toHaveLength(0);
    expect(s.dividaBanco[c]).toBe(0);
  }, 60000);

  it('parcial: baixar a prestação (mesmo prazo) ou encurtar o prazo (mesma prestação); ambos poupam juros', async () => {
    const a = await caso();
    const p1 = simularLiquidacao(a.e, a.c, { contrato: a.k.id, valor: 5e6, modo: 'prestacao', fonte: 'caixa' });
    expect(p1.prestacaoDepois).toBeLessThan(p1.prestacaoAntes);
    expect(p1.mesesDepois).toBe(p1.mesesAntes);
    const p2 = simularLiquidacao(a.e, a.c, { contrato: a.k.id, valor: 5e6, modo: 'prazo', fonte: 'caixa' });
    expect(p2.mesesDepois).toBeLessThan(p2.mesesAntes);
    expect(p2.prestacaoDepois).toBeLessThanOrEqual(p2.prestacaoAntes + 1);
    expect(p2.jurosPoupados).toBeGreaterThan(p1.jurosPoupados);
    expect(liquidar(a.e, a.c, { contrato: a.k.id, valor: 5e6, modo: 'prazo', fonte: 'caixa' }, dia())).toBe('');
    expect(a.k.capital).toBeCloseTo(15e6, -1);
    expect(a.k.meses).toBe(p2.mesesDepois);
  }, 60000);

  it('nunca paga com saldo insuficiente: mostra quanto falta e nada muda', async () => {
    const { e, s, c, k } = await caso();
    s.caixa[c] = 1e6;
    const antes = JSON.stringify(k);
    const r = liquidar(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'caixa' }, dia());
    expect(r).toMatch(/faltam/);
    expect(JSON.stringify(k)).toBe(antes);
    expect(s.caixa[c]).toBe(1e6);
    // Sem carteira não há fontes pessoais.
    expect(liquidar(e, c, { contrato: k.id, valor: 1e6, modo: 'prestacao', fonte: 'emprestimo' }, dia())).toMatch(/Presidente/);
    abrirCarteira(e, c, 2e6, dia());
    expect(liquidar(e, c, { contrato: k.id, valor: 5e6, modo: 'prestacao', fonte: 'emprestimo' }, dia())).toMatch(/faltam/);
    expect(e.carteira!.saldo).toBe(2e6);
  }, 60000);

  it('carteira: empréstimo ao clube vira credor Dono (0–0,3 %) e as prestações voltam à carteira; doação dentro do limite de 25 %', async () => {
    const { e, s, c, k } = await caso();
    const w = abrirCarteira(e, c, 100e6, dia());
    expect(emprestarAoClube(e, c, 1e6, 0.01, 60, dia())).toMatch(/juro/);
    // Liquidar o banco com um empréstimo do Presidente: a dívida muda de credor, a caixa não mexe.
    const caixa = s.caixa[c];
    expect(liquidar(e, c, { contrato: k.id, valor: 0, modo: 'total', fonte: 'emprestimo', juro: 0.001, meses: 60 }, dia())).toBe('');
    expect(s.caixa[c]).toBeCloseTo(caixa, 0);
    const dono = e.dividas.de(c).find((x) => x.credor === 'dono' && x.origem === 'carteira')!;
    expect(dono).toBeDefined();
    expect(dono.juro).toBe(0.001);
    expect(s.dividaBanco[c]).toBe(0);
    const saldo = w.saldo;
    e.dividas.pagarMes(s, c);
    expect(w.saldo).toBeGreaterThan(saldo);
    // Doação: acima do limite é recusada; dentro conta como injecção.
    const max = doacaoMaxima(e, c);
    expect(doarAoClube(e, c, max + 1e6, dia())).toMatch(/limite/);
    expect(doarAoClube(e, c, max / 2, dia())).toBe('');
    expect(s.injeccoes[c]).toBeCloseTo(max / 2, 0);
  }, 60000);

  it('conselho: compensa com juro alto e caixa folgada; não compensa com juro baixo nem abaixo da reserva; sem director não aconselha', async () => {
    const { e, s, c, k } = await caso();
    expect(aconselharLiquidacao(e, c, { contrato: k.id, valor: 5e6, modo: 'prestacao', fonte: 'caixa' })!.compensa).toBe(true);
    s.caixa[c] = 6e6;
    const r = aconselharLiquidacao(e, c, { contrato: k.id, valor: 5e6, modo: 'prestacao', fonte: 'caixa' })!;
    expect(r.compensa).toBe(false);
    expect(r.texto).toMatch(/reserva/);
    const barato = novoContrato(`d${c}-901`, 'camara', 5e6, 0.002, 100, dia(), 'gerado');
    e.dividas.de(c).push(barato);
    s.caixa[c] = 30e6;
    expect(aconselharLiquidacao(e, c, { contrato: barato.id, valor: 1e6, modo: 'prestacao', fonte: 'caixa' })!.texto).toMatch(/juro é baixo/);
    const sem = await caso(null);
    expect(aconselharLiquidacao(sem.e, sem.c, { contrato: sem.k.id, valor: 1e6, modo: 'prestacao', fonte: 'caixa' })).toBeNull();
  }, 60000);

  it('delegação: só liquida se o mandato deixar, com a caixa e acima da reserva; a carteira só com aprovação', async () => {
    const { e, s, g, c, k } = await caso();
    g.definirModo(c, 'delegar', { ...MANDATO_PADRAO, liquidarMax: 0 });
    expect(liquidarDelegado(e, c, dia())).toBe(false);
    g.definirModo(c, 'delegar', { ...MANDATO_PADRAO, liquidarMax: 4e6 });
    const cap = k.capital;
    expect(liquidarDelegado(e, c, dia())).toBe(true);
    expect(cap - k.capital).toBeLessThanOrEqual(4e6 + 1);
    expect(liquidarDelegado(e, c, dia() + 30)).toBe(false); // uma vez a cada 90 dias
    // Caixa curta, carteira cheia: pede aprovação e não toca na carteira.
    const w = abrirCarteira(e, c, 50e6, dia());
    s.caixa[c] = 1e6;
    expect(liquidarDelegado(e, c, dia() + 120)).toBe(false);
    expect(w.saldo).toBe(50e6);
    const ap = g.aprovacoes.find((a) => a.clube === c && a.liquidacao)!;
    expect(ap).toBeDefined();
    const capAntes = k.capital;
    expect(g.aprovar(ap.id, true, dia() + 121)).toBe('');
    expect(k.capital).toBeLessThan(capAntes);
    expect(w.saldo).toBeLessThan(50e6);
  }, 60000);

  it('comandos do Presidente (liquidar, emprestar, doar, salário) entram na gravação e reconstroem-se iguais', async () => {
    const fonte = () => fontePacotes();
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    ateJulho(a);
    const e = a.w!.economia!, c = a.clube;
    expect(e.carteira!.saldo).toBeGreaterThan(1e9);
    a.comando({ tipo: 'salarioPresidente', anual: 0 });
    a.comando({ tipo: 'carteira', accao: 'emprestar', valor: 2e6, juro: 0.002, meses: 48 });
    expect(() => a.comando({ tipo: 'carteira', accao: 'doar', valor: 1e12 })).toThrow(/insuficiente|limite/);
    const k = e.dividas.de(c).find((x) => x.origem !== 'carteira')!;
    a.comando({ tipo: 'liquidar', pedido: { contrato: k.id, valor: Math.min(1e6, k.capital), modo: 'prestacao', fonte: 'doacao' } });
    a.avancar(); a.avancar(); a.avancar(); a.avancar();
    const reg = a.registo!;
    const b = new Sessao(fonte());
    await b.carregar(reg);
    const eb = b.w!.economia!;
    expect(eb.carteira!.saldo).toBeCloseTo(e.carteira!.saldo, 0);
    expect(JSON.stringify(eb.dividas.de(c))).toBe(JSON.stringify(e.dividas.de(c)));
    expect(eb.clubes.caixa[c]).toBeCloseTo(e.clubes.caixa[c], 0);
  }, 180000);
});

describe('Bloco 5: ecrã de Finanças', () => {
  it('livro de transacções: os totais por rubrica batem com as contas; projecções, directiva, verba e comandos de renegociação/delegação', async () => {
    const fonte = () => fontePacotes();
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const e = a.w!.economia!, c = a.clube, s = e.clubes, caixa0 = s.caixaReal(c);
    for (let i = 0; i < 6; i++) a.avancar();
    const t0 = performance.now();
    const v = a.vista({ ecra: 'financas' });
    expect(performance.now() - t0).toBeLessThan(500);
    if (v.ecra !== 'financas') throw new Error();
    const p = v.dados.p12;
    // Totais: rubrica a rubrica, livro = contas (ao cêntimo, com arredondamentos de 1 €).
    // Prompt 37: o livro completo tem o que conta na semana; a lista do ecrã só tem o dinheiro que já mexeu na caixa.
    const livro = s.livro.filter((t) => t.seq > s.inicioLivro);
    for (const r of [...p.receitas, ...p.despesas]) {
      // Com sinal: um reembolso (sócios que saíram, Prompt 35) abate na própria rubrica.
      const soma = Math.abs(livro.filter((t) => t.cat === r.cat).reduce((x, t) => x + t.valor, 0));
      expect(Math.abs(soma - r.valor)).toBeLessThan(2);
    }
    expect(Math.abs(p.livro.reduce((x, t) => x + t.valor, 0) - (s.caixaReal(c) - caixa0))).toBeLessThan(2);
    // Caixa: soma do livro (resultado + financiamento) = variação da caixa desde a abertura do livro.
    expect(p.livro.length).toBeGreaterThan(10);
    expect(p.meses.reduce((x, m) => x + m.receitas, 0)).toBeCloseTo(p.receitas.reduce((x, r) => x + r.valor, 0), -1);
    // Projecções: 16 combinações, 12 meses e 3 épocas; vender põe dinheiro na caixa.
    expect(Object.keys(p.projeccoes)).toHaveLength(16);
    expect(p.projeccoes['0'].meses).toHaveLength(12);
    expect(p.projeccoes['0'].epocas).toHaveLength(3);
    expect(p.projeccoes['1'].meses[0].saldo).toBeGreaterThan(p.projeccoes['0'].meses[0].saldo);
    expect(['livre', 'equilibrar', 'obrigatoria']).toContain(p.direccao.directiva.nivel);
    // Verba extra: uma vez por época.
    a.comando({ tipo: 'pedirVerba', valor: 1e6, destino: 'transferencias' });
    expect(() => a.comando({ tipo: 'pedirVerba', valor: 1e6, destino: 'transferencias' })).toThrow(/[Jj]á pediste/);
    // Renegociar pelo comando; delegar e retirar.
    const k = p.dividas.contratos.find((x) => !x.bloqueio && Object.keys(x.formas).length && x.formas['15']?.some((f) => f.viavel));
    if (k) {
      const f = k.formas['15'].find((x) => x.viavel)!;
      a.comando({ tipo: 'renegociar', contrato: k.id, proposta: f.proposta });
      expect(e.gestaoDividas.pendente(c, k.id)).toBeDefined();
      expect(() => a.comando({ tipo: 'renegociar', contrato: k.id, proposta: f.proposta })).toThrow();
    }
    if (e.gestaoDividas.director(c)) {
      a.comando({ tipo: 'delegar', modo: 'delegar', mandato: { ...MANDATO_PADRAO, liquidarMax: 1e6 } });
      expect(e.gestaoDividas.modo.get(c)).toBe('delegar');
      a.comando({ tipo: 'delegar', modo: 'eu' });
      expect(e.gestaoDividas.modo.get(c)).toBe('eu');
    }
    a.avancar(); a.avancar();
    const b = new Sessao(fonte());
    await b.carregar(a.registo!);
    expect(b.w!.economia!.clubes.caixa[c]).toBeCloseTo(s.caixa[c], 0);
    expect(JSON.stringify(b.w!.economia!.dividas.de(c))).toBe(JSON.stringify(e.dividas.de(c)));
  }, 240000);
});

describe('Bloco 6: IA, consequências dos atrasos e estabilidade', () => {
  it('atrasos: o dono recebe por último; aviso no 1.º mês; sanções por credor a partir do 2.º; acabam ao regularizar', async () => {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, d = dia();
    const c = w.ligas[0].clubes[3];
    const credores = ['dono', 'camara', 'clubes', 'banco', 'fisco', 'laboral'] as const; // fora de ordem de propósito
    e.dividas.porClube[c] = credores.map((cr, i) => novoContrato(`d${c}-80${i}`, cr, 6e6, 0.005, 60, d - 100, 'gerado'));
    e.dividas.sincronizar(s, c);
    const P = e.dividas.de(c)[0].prestacao;
    const k = (cr: string) => e.dividas.de(c).find((x) => x.credor === cr)!;
    const ev = (de: number) => e.eventos.filter((x) => x.clube === c && x.tipo === 'atraso' && x.dia >= de).map((x) => x.texto);
    // Mês 1: a caixa (com o descoberto tolerado, DECISIONS 263) chega para laboral e fisco (pagos primeiro); banco, clubes,
    // câmara e dono ficam por pagar → só avisos.
    s.caixa[c] = 2.5 * P - s.descoberto(c);
    e.dividas.pagarMes(s, c);
    expect(k('laboral').porPagar).toBe(false);
    expect(k('fisco').porPagar).toBe(false);
    expect(k('dono').porPagar).toBe(true);
    atrasosMes(e, c, d);
    expect(k('banco').emAtraso).toBe(1);
    expect(k('laboral').emAtraso).toBe(0);
    expect(ev(d).filter((t) => t.startsWith('Aviso de'))).toHaveLength(4);
    expect(ev(d).some((t) => t.includes('Banco') && t.includes('penhora das receitas de TV'))).toBe(true);
    expect(e.donoRetrai.has(c)).toBe(false);
    // Mês 2: caixa abaixo do descoberto → sanções nos que já tinham aviso; aviso no laboral e no fisco.
    const capBanco = k('banco').capital;
    s.caixa[c] = -1e6 - s.descoberto(c);
    e.dividas.pagarMes(s, c);
    const aposPagar = k('banco').capital;
    atrasosMes(e, c, d + 30);
    expect(k('banco').capital).toBeGreaterThan(aposPagar); // juro de mora
    expect(k('banco').capital).toBeLessThan(capBanco + 1);
    // 18/12/2026: a queixa dos clubes não proíbe por si; só a dívida a clubes e atletas acima de 1,5× a receita.
    expect(ev(d + 30).some((t) => t.startsWith('Clubes e atletas: queixa'))).toBe(true);
    expect(e.donoRetrai.has(c)).toBe(false); // o dono só corta ao 3.º mês
    expect(k('laboral').emAtraso).toBe(1);
    expect(ev(d + 30).some((t) => t.startsWith('Aviso de Acordos laborais'))).toBe(true);
    // Mês 3: laboral (greve e sanção) e fisco (penhora, e pontos no 3.º mês seguido do banco: penhora de TV).
    const multas = s.contas[c * N_RUB + IDX_RUBRICA.multas];
    const capFisco = k('fisco').capital;
    e.dividas.pagarMes(s, c);
    atrasosMes(e, c, d + 60);
    expect(s.contas[c * N_RUB + IDX_RUBRICA.multas]).toBeGreaterThan(multas);
    expect(k('fisco').capital).toBeLessThan(capFisco - 1);
    expect(ev(d + 60).some((t) => t.includes('penhora') && t.includes('TV'))).toBe(true);
    expect(e.donoRetrai.has(c)).toBe(true);
    // Regulariza: acabam as sanções (um evento por credor sancionado).
    s.caixa[c] = 50e6;
    e.dividas.pagarMes(s, c);
    atrasosMes(e, c, d + 90);
    expect(e.dividas.de(c).every((x) => x.emAtraso === 0)).toBe(true);
    expect(ev(d + 90).filter((t) => t.includes('regularizadas')).length).toBeGreaterThanOrEqual(4);
    for (const x of e.dividas.de(c)) for (const v of [x.capital, x.prestacao]) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); }
  }, 60000);

  it('IA: renegoceia com as mesmas regras e o mandato do arquétipo (nunca fora dele); determinística', async () => {
    const corre = async () => {
      const w = await mundo();
      const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
      const c = clubeEmCrise(w, (x) => e.controlador(x).tipo === 'ia');
      e.dividas.porClube[c] = [novoContrato(`d${c}-900`, 'banco', 89.6e6, 0.009, 108, dia() - 400, 'gerado')];
      e.dividas.sincronizar(s, c);
      s.caixa[c] = -1e6;
      g.mensal(dia());
      const p = g.pedidos.find((x) => x.clube === c)!;
      expect(p.origem).toBe('ia');
      const k = g.contrato(c, p.contrato)!;
      expect(foraDoMandato(mandatoIA(e, c), p.proposta, termos(k, p.proposta, g.contexto(c, dia())))).toBe('');
      // Nenhum pedido da IA (em todo o mundo) sai do mandato do seu clube.
      for (const q of g.pedidos.filter((x) => x.origem === 'ia')) {
        const kq = g.contrato(q.clube, q.contrato)!;
        expect(foraDoMandato(mandatoIA(e, q.clube), q.proposta, termos(kq, q.proposta, g.contexto(q.clube, dia())))).toBe('');
      }
      // Resposta do credor e, havendo contraproposta, decisão da IA na mesma semana: nada fica pendurado.
      g.processar(p.respostaDia);
      expect(['aceite', 'recusada', 'fechada', 'pendente']).toContain(p.estado);
      return JSON.stringify({ p: g.pedidos.filter((x) => x.clube === c), k: e.dividas.de(c) });
    };
    expect(await corre()).toBe(await corre());
  }, 120000);

  it('angariação junto dos adeptos: 30–50 % participam, 20–35 € em geral (até 100 €); 50+1 muito mais; 2.ª só em casos extremos; depois venda de acções', async () => {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, d = dia();
    const c = w.ligas[0].clubes[2];
    const prep = (tipo: 'adeptos' | 'familia') => { s.adeptos[c] = 300; s.fidelidade[c] = 14; s.receitaPrevista[c] = 60e6; s.caixa[c] = -1e6; e.donos[c] = { ...e.donos[c], tipo }; e.angariacao.delete(c); };
    // Valores e participação dentro das faixas (muitos dias = muitas campanhas independentes).
    prep('familia');
    const porAdepto: number[] = [];
    for (let k = 0; k < 400; k++) { e.angariacao.delete(c); porAdepto.push(angariar(e, c, d + k) / (300e3)); }
    porAdepto.sort((a, b) => a - b);
    const med = porAdepto[200];
    expect(med).toBeGreaterThan(0.3 * 20); // participação ≥ 30 % × ~20 €
    expect(med).toBeLessThan(0.5 * 35);
    expect(porAdepto[399]).toBeLessThanOrEqual(0.5 * ANGARIACAO.euros_max);
    expect(porAdepto[0]).toBeGreaterThanOrEqual(0.3 * ANGARIACAO.euros_min);
    // Mesma base, mesma semente: o clube dos sócios (50+1) angaria o dobro; mais adeptos, mais dinheiro.
    prep('familia'); const vf = angariar(e, c, d);
    prep('adeptos'); const va = angariar(e, c, d);
    expect(va).toBe(Math.round(vf * ANGARIACAO.multiplicador_50_1));
    prep('familia'); s.adeptos[c] = 600; expect(angariar(e, c, d)).toBeCloseTo(2 * vf, -1);
    // Encadeamento da IA: 1.ª campanha; 2.ª só em caso extremo, 90 dias depois; depois, venda de acções (não 50+1).
    prep('familia');
    const ev = () => e.eventos.filter((x) => x.clube === c && x.dia >= d).map((x) => x.texto);
    iaCriseFinanceira(e, c, d, true);
    expect(e.angariacao.get(c)).toHaveLength(1);
    iaCriseFinanceira(e, c, d + 30, true); // cedo demais
    expect(e.angariacao.get(c)).toHaveLength(1);
    s.caixa[c] = -1e5; // crise, mas não extrema → nada de 2.ª campanha: passa à venda parcial de acções
    const dono = e.donos[c].nome;
    const caixa0 = s.caixa[c];
    iaCriseFinanceira(e, c, d + 100, true);
    expect(e.angariacao.get(c)).toHaveLength(1);
    expect(e.accoesVendidas.get(c)).toBeGreaterThanOrEqual(ACCOES_CRISE.parcial_min);
    expect(e.accoesVendidas.get(c)).toBeLessThanOrEqual(ACCOES_CRISE.parcial_max);
    expect(s.caixa[c]).toBeGreaterThan(caixa0);
    expect(e.donos[c].nome).toBe(dono);
    // Nova época, caso extremo: 1.ª campanha, 2.ª campanha (60 %), e se a crise persiste, venda total (novo dono).
    s.caixa[c] = -0.2 * 60e6;
    iaCriseFinanceira(e, c, d + 500, true);
    iaCriseFinanceira(e, c, d + 600, true);
    expect(e.angariacao.get(c)).toHaveLength(2);
    expect(ev().some((t) => t.startsWith('2.ª campanha'))).toBe(true);
    s.caixa[c] = -0.2 * 60e6;
    iaCriseFinanceira(e, c, d + 700, true);
    expect(e.donos[c].nome).not.toBe(dono);
    expect(e.accoesVendidas.has(c)).toBe(false);
    // 50+1 nunca vende acções.
    prep('adeptos');
    expect(venderAccoes(e, c, d + 2000)).toBeNull();
  });

  it('períodos de espera: 90 dias depois de uma recusa, 12 meses depois de um acordo, 2 épocas depois de um acordo caducado', async () => {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, g = e.gestaoDividas, d = dia();
    const c = w.ligas[1].clubes[2];
    // Recusa: o fisco fora de programas quase nunca aceita uma redução grande.
    e.dividas.porClube[c] = [novoContrato(`d${c}-700`, 'fisco', 4e6, 0.004, 120, d - 400, 'gerado')];
    e.dividas.sincronizar(s, c);
    g.programaFisco.clear();
    const p = g.propor(c, `d${c}-700`, { reducao: 0.4, meses: 240, entrada: 0, garantias: [], carencia: 0 }, d);
    if (typeof p === 'string') throw new Error(p);
    g.processar(p.respostaDia);
    expect(p.estado).toBe('recusada');
    const kf = g.contrato(c, `d${c}-700`)!;
    expect(podeRenegociar(kf, p.respostaDia + 89)).toMatch(/90 dias/);
    expect(podeRenegociar(kf, p.respostaDia + 90)).toBe('');
    expect(g.propor(c, kf.id, p.proposta, p.respostaDia + 30)).toMatch(/90 dias/);
    // Acordo: 12 meses.
    const kb = banco();
    const pr: Proposta = { reducao: 0.15, meses: kb.meses, entrada: 0, garantias: [], carencia: 0 };
    aplicarAcordo(kb, termos(kb, pr, crise), pr, d);
    expect(podeRenegociar(kb, d + 364)).toMatch(/12 meses/);
    expect(podeRenegociar(kb, d + 365)).toBe('');
    // Acordo que caduca (3 prestações em atraso): juro agravado e 2 épocas sem renegociar.
    const kc = { ...banco(), id: `d${c}-701`, renegociacoes: 1, atrasos: 3 };
    e.dividas.porClube[c] = [kc];
    const juro = kc.juro;
    g.mensal(d);
    expect(kc.caducou).toBe(true);
    expect(kc.juro).toBeCloseTo(juro * (1 + RENEGOCIACAO.falha_agrav_juro), 8);
    expect(podeRenegociar(kc, d + 729)).toMatch(/2 épocas/);
    expect(podeRenegociar(kc, d + 730)).toBe('');
  }, 60000);

  it('migração de saves: uma gravação de uma versão anterior do motor carrega, com contratos, carteira e ecrã de Finanças', async () => {
    const fonte = () => fontePacotes();
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2027);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[9].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    for (let i = 0; i < 3; i++) a.avancar();
    // Gravação "antiga": outra versão do motor e sem nenhum comando do Prompt 12.
    const antigo = JSON.parse(JSON.stringify(a.registo!));
    antigo.versaoMotor = '2026.11-p11';
    antigo.comandos = antigo.comandos.filter((x: { tipo: string }) => !['liquidar', 'carteira', 'salarioPresidente', 'renegociar', 'contraproposta', 'delegar', 'aprovar', 'pedirVerba'].includes(x.tipo));
    const b = new Sessao(fonte());
    await b.carregar(antigo);
    const e = b.w!.economia!, c = b.clube;
    expect(e.dividas.de(c).length).toBeGreaterThan(0);
    expect(Math.abs(e.dividas.soma(c) - (e.clubes.dividaBanco[c] + e.clubes.dividaDono[c] + e.clubes.dividaOutros[c]))).toBeLessThan(1);
    expect(e.carteira?.clube).toBe(c);
    const v = b.vista({ ecra: 'financas' });
    if (v.ecra !== 'financas') throw new Error();
    expect(v.dados.p12.dividas.contratos.length).toBe(e.dividas.de(c).length);
    expect(b.w!.economia!.clubes.caixa[c]).toBeCloseTo(a.w!.economia!.clubes.caixa[c], 0);
  }, 240000);
});
