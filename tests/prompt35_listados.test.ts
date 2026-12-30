// Prompt 35, secção 6: interesse pelos jogadores listados (metas, filtros, condições, oferecer a clubes, regras da FIFA).
import { describe, expect, it } from 'vitest';
import { LISTADOS as L } from '../src/config/listados.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { Simulador } from '../src/engine/simulador.ts';
import type { World } from '../src/engine/world.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { vistaMercado } from '../src/jogo/vistasA3.ts';
import { avaliar, candidatos, contagemFifa, interessados, sugestoes, talento, type Condicoes, type ModoLista } from '../src/mercado/listados.ts';
import { valorMercado } from '../src/mercado/valor.ts';
import { mundo } from './helpers.ts';

const DIA = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / 864e5;
type Conta = { n: number; ok: number; soma: number };

/** Metas da secção 6.4 num dia: fracção com pelo menos um interessado no prazo, por tipo de listado e tamanho do clube. */
function metas(w: World, dia: number, passo: number): Map<string, Conta> {
  const m = w.mercado!, st = w.jogadores!, out = new Map<string, Conta>();
  const cl = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0).sort((a, b) => w.reputacao[b] - w.reputacao[a]);
  const medir = (k: string, g: string, j: number, modo: ModoLista, cond: Condicoes, prazo: number) => {
    const n = interessados(m, j, modo, cond, dia, 0).filter((x) => x.dia <= dia + prazo).length;
    for (const x of [k, `${k}:${g}`]) { const q = out.get(x) ?? { n: 0, ok: 0, soma: 0 }; q.n++; q.ok += n ? 1 : 0; q.soma += n; out.set(x, q); }
  };
  cl.forEach((c, i) => {
    if (i % passo) return;
    const pl = m.planos.porClube.get(c), g = ['grande', 'medio', 'pequeno'][Math.min(2, Math.floor((3 * i) / cl.length))];
    for (const j of m.plantel(c)) {
      if (!pl || m.contratos.emprestimo.has(j)) continue;
      const jovem = st.idade(j, dia) <= 21, v = valorMercado(w, j, dia, w.economia!.inflacao);
      if (jovem && !pl.lugar.get(j)?.titular) medir(talento(w, j, c, dia) >= L.talento_minimo ? 'talento' : 'jovem', g, j, 'emprestimo', {}, talento(w, j, c, dia) >= L.talento_minimo ? 10 : 14);
      if (!jovem && !pl.lugar.has(j)) {
        medir('excedentario', g, j, 'venda', { preco: v }, 21); medir('partilhado', g, j, 'emprestimo', { salario: 0.5 }, 21); medir('caro', g, j, 'venda', { preco: 1.5 * v }, 21);
        const sal = candidatos(m, j, 'venda', { preco: v }, dia, undefined, true).map((x) => m.salarioMercado(j, x.c, dia)).sort((a, b) => a - b), s0 = st.salario[j];
        if (sal.length) { st.salario[j] = Math.max(s0, 2.2 * sal[sal.length >> 1]); medir('salario', g, j, 'venda', { preco: v }, 21); st.salario[j] = s0; }
      }
    }
  });
  return out;
}

describe('prompt 35: interesse pelos listados', () => {
  it('5 épocas: metas da secção 6.4, volume de negócios, empréstimos internacionais, regras da FIFA e lugares', async () => {
    const w = await mundo(2026), sim = new Simulador(w), m = w.mercado!, st = w.jogadores!, tot = new Map<string, Conta>();
    let transf = 0, empr = 0, visto = 0, maisDe = 0, entradas = 0;
    const pais = (c: number) => w.clubes[c].pais;
    for (let k = 0; k < 5; k++) {
      while (sim.segunda < DIA(2026 + k, 7, 5)) sim.simularSemana();
      for (const [x, q] of metas(w, sim.segunda, 9)) { const t = tot.get(x) ?? { n: 0, ok: 0, soma: 0 }; t.n += q.n; t.ok += q.ok; t.soma += q.soma; tot.set(x, t); }
      while (sim.segunda < DIA(2027 + k, 6, 1)) {
        sim.simularSemana();
        for (; visto < m.registo.length; visto++) {
          const r = m.registo[visto];
          if (r.de < 0 || r.para < 0 || pais(r.de) === pais(r.para)) continue;
          transf++; if (r.tipo === 'emprestimo') empr++;
        }
      }
      console.log('[parcial]', 2026 + k, ['talento', 'jovem', 'excedentario', 'partilhado', 'salario', 'caro'].map((x) => `${x} ${(100 * tot.get(x)!.ok / tot.get(x)!.n).toFixed(0)}%`).join(' '), `empréstimos ${(100 * empr / transf).toFixed(0)}%`);
      // FIFA: no máximo 6 cedidos, 6 recebidos e 3 entre os mesmos dois clubes por época.
      const f = contagemFifa(m, sim.segunda);
      expect(Math.max(0, ...f.ced.values())).toBeLessThanOrEqual(L.fifa.cedidos); expect(Math.max(0, ...f.rec.values())).toBeLessThanOrEqual(L.fifa.recebidos); expect(Math.max(0, ...f.par.values())).toBeLessThanOrEqual(L.fifa.mesmo_par);
      for (const [j, em] of m.contratos.emprestimo) if (em.dono !== st.clube[j]) { entradas++; if (m.plantel(st.clube[j]).filter((x) => st.posNat[x] === st.posNat[j]).length > L.mesmo_lugar + L.lugar_extra) maisDe++; }
    }
    const p = (k: string) => tot.get(k)!.ok / Math.max(1, tot.get(k)!.n), med = (k: string) => tot.get(k)!.soma / Math.max(1, tot.get(k)!.n);
    console.log('[listados]', [...tot].sort().map(([k, q]) => `${k} ${(100 * q.ok / q.n).toFixed(0)}% (${(q.soma / q.n).toFixed(1)}; n${q.n})`).join(' · '), `| empréstimos ${(100 * empr / transf).toFixed(0)}% das ${transf} internacionais | lugares a mais ${maisDe}/${entradas}`);
    expect(p('talento')).toBeGreaterThanOrEqual(0.9); expect(med('talento')).toBeGreaterThanOrEqual(3); expect(med('talento')).toBeLessThanOrEqual(8);
    expect(p('jovem')).toBeGreaterThanOrEqual(0.72); expect(p('excedentario')).toBeGreaterThanOrEqual(0.72); expect(p('partilhado')).toBeGreaterThanOrEqual(0.75);
    for (const k of ['jovem', 'excedentario', 'partilhado']) { expect(med(k)).toBeGreaterThanOrEqual(1); expect(med(k)).toBeLessThanOrEqual(4); }
    expect(p('salario')).toBeGreaterThan(0.2); expect(p('salario')).toBeLessThan(0.5); expect(p('caro')).toBeLessThan(0.15);
    expect(empr / transf).toBeGreaterThanOrEqual(0.15); expect(empr / transf).toBeLessThanOrEqual(0.3);
  }, 900_000);

  it('utilizador: listar anuncia, condições, oferecer a clubes, razão do director, proposta, taxa e chamada em Janeiro', async () => {
    (JOGO_2D as { activo: boolean }).activo = false;
    const a = new Sessao(fontePacotes()), paises = await a.novoMundo(2026);
    a.comecar(paises.find((x) => x.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube, id = (j: number) => st.ids[j];
    while (a.hoje < DIA(2026, 7, 2)) a.avancarDia();
    const livre = (j: number) => m.vendivelEm(j) <= a.hoje && !m.contratos.emprestimo.has(j) && st.fimContrato[j] > DIA(2027, 7, 15);
    const pl = m.plantel(c).filter(livre), plano = m.planos.porClube.get(c)!;
    const quantos = (j: number, q: ModoLista, k: Condicoes = {}) => candidatos(m, j, q, k, a.hoje, undefined, true).length;
    const jovens = pl.filter((j) => st.idade(j, a.hoje) <= 23 && !plano.lugar.get(j)?.titular).sort((x, y) => quantos(y, 'emprestimo') - quantos(x, 'emprestimo')), jv = jovens[0];
    const velho = pl.filter((j) => j !== jv && st.idade(j, a.hoje) > 24).sort((x, y) => quantos(y, 'venda') - quantos(x, 'venda'))[0];
    // Caro de mais: 10 dias depois o director desportivo explica, com a razão verdadeira.
    const caro = pl.filter((j) => j !== jv && j !== velho && st.idade(j, a.hoje) > 24)[0];
    a.comando({ tipo: 'listar', jogador: id(caro), listado: true }); a.comando({ tipo: 'condicoesLista', jogador: id(caro), cond: { preco: 3 * valorMercado(w, caro, a.hoje, w.economia!.inflacao) } });
    a.comando({ tipo: 'listar', jogador: id(velho), listado: true });
    a.comando({ tipo: 'emprestar', jogador: id(jv), sim: true });
    a.comando({ tipo: 'condicoesLista', jogador: id(jv), cond: { salario: 0.5, taxa: 20_000, chamar: true } });
    expect(() => a.comando({ tipo: 'oferecerClubes', jogador: id(pl.find((j) => ![jv, velho, caro].includes(j))!), clubes: null })).toThrow(/venda|empréstimo/);
    // Oferecer a clubes escolhidos: respondem em 1 a 4 dias; quem não serve diz porquê.
    const longe = w.clubes.map((_, d) => d).filter((d) => w.liga[d] >= 0 && d !== c && !avaliar(m, jv, d, 'emprestimo', { salario: 0.5 }, a.hoje).ok)[0];
    const alvo = [longe, ...sugestoes(m, jv, a.hoje, 5)];
    a.comando({ tipo: 'oferecerClubes', jogador: id(jv), clubes: alvo.map((d) => w.clubes[d].id) });
    expect(() => a.comando({ tipo: 'oferecerClubes', jogador: id(jv), clubes: Array(11).fill(w.clubes[longe].id) })).toThrow(/10/);
    const d0 = a.hoje;
    while (a.hoje < d0 + 6) a.avancarDia();
    const an = m.anuncios.get(jv);
    if (an) { for (const x of an.lista.filter((q) => alvo.includes(q.c))) expect(x.estado).not.toBe('por_vir'); const r = an.lista.find((x) => x.c === longe)!; expect(r.estado).toBe('recusou'); expect(r.motivo).toBeTruthy(); }
    // A primeira proposta de empréstimo traz as condições; aceita-se e a taxa entra na caixa.
    let feito = false; const texto: string[] = [];
    for (let k = 0; k < 40 && (!feito || a.hoje < d0 + 24); k++) {
      // Se o acordo aceite cair (o jogador pode recusar), responde-se ao seguinte.
      if (feito && !m.contratos.emprestimo.has(jv) && !m.negocios.some((n) => n.jogador === jv && n.tipo === 'emprestimo' && n.estado !== 'oferta' && n.estado !== 'falhou')) feito = false;
      const v = vistaMercado(w, c, a.hoje);
      for (const o of v.recebidas.filter((q) => q.aguarda && q.jogador === id(jv))) {
        const n = m.negocios.find((q) => q.id === o.negocio)!;
        if (n.emprestimo?.taxa && !feito) { expect(n.emprestimo.salario).toBeCloseTo(0.5, 2); expect(n.emprestimo.chamar).toBe(true); a.comando({ tipo: 'responderOferta', negocio: o.negocio, resposta: 'aceitar' }); feito = true; }
      }
      texto.push(...v.noMercado.anuncios.filter((x) => x.id === id(caro)).map((x) => x.razao ?? ''));
      a.avancarDia();
    }
    expect(feito).toBe(true);
    expect(texto.find(Boolean) ?? '').toMatch(/preço|caro|vale cerca/i);
    expect(m.registo.some((r) => r.jogador === velho && r.de === c) || m.negocios.concat(m.concluidos).some((n) => n.jogador === velho && n.vendedor === c && n.tipo === 'transferencia')).toBe(true);
    while (!m.contratos.emprestimo.has(jv) && a.hoje < DIA(2026, 9, 1)) a.avancarDia();
    const em = m.contratos.emprestimo.get(jv)!;
    expect(em.dono).toBe(c); expect(em.chamar).toBe(true);
    expect(() => a.comando({ tipo: 'chamarEmprestado', jogador: id(jv) })).toThrow(/Janeiro/);
    while (a.hoje < DIA(2027, 1, 1)) if (a.sim!.diaSemana === 0 && a.hoje + 7 <= DIA(2027, 1, 1)) a.avancar(); else a.avancarDia();
    a.comando({ tipo: 'chamarEmprestado', jogador: id(jv) });
    expect(st.clube[jv]).toBe(c);
  }, 600_000);
});
