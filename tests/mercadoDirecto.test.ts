// Prompt 16, Bloco D: jornalista de mercado (verdade + taxa declarada de rumores errados), Here we go!, fugas das
// negociações do utilizador, Top 50 da janela, Deadline Day e custo da semana durante a janela. Também a variedade das
// frases da imprensa (Bloco C, item 6).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ROMANO, TOP50 } from '../src/config/romano.ts';
import { janelaDe, topJanela, deadlineDay } from '../src/imprensa/janelas.ts';
import { FRASES, forma } from '../src/imprensa/frases.ts';
import { vistaImprensa } from '../src/jogo/vistaImprensa.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { DEADLINE } from '../src/config/romano.ts';

const dia1Ago = (ano: number) => Math.floor(Date.UTC(ano, 7, 1) / 864e5);
let w: World, sim: Simulador, cUtil: number;
/** Negócios reais vistos em cada semana (id → jogador, comprador). */
const vistos = new Map<number, { j: number; c: number }>();
const hwgPorSemana: number[] = [];
/** Critério do "Here we go!" avaliado na própria semana (o OVR muda depois com a idade). */
const hwgCriterio: boolean[] = [];
const tempos: { segunda: number; ms: number; janela: boolean }[] = [];
let negUtil = -1, pedidoAntes = 0;

beforeAll(async () => {
  w = await mundo();
  cUtil = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(cUtil);
  sim = new Simulador(w);
  w.mercado!.util = new MercadoUtilizador(w, w.mercado!, cUtil);
  const ro = w.romano!, orig = ro.semana.bind(ro);
  ro.semana = (segunda: number) => {
    for (const n of w.mercado!.negocios) vistos.set(n.id, { j: n.jogador, c: n.comprador });
    const antes = ro.itens.filter((x) => x.fase === 'here_we_go').length;
    orig(segunda);
    const novos = ro.itens.filter((x) => x.fase === 'here_we_go').slice(antes);
    hwgPorSemana.push(novos.length);
    for (const x of novos) hwgCriterio.push(ro.hereWeGo(x.jogador, x.para, x.dia));
  };
  const m = w.mercado!;
  while (sim.segunda < dia1Ago(2026) + 77) {
    // Uma negociação do utilizador aberta cedo na janela de Verão, que fica parada na fase do clube (para a fuga).
    if (negUtil < 0 && m.janelaAberta(cUtil, sim.segunda + 1) && m.util) {
      const st = w.jogadores!;
      const alvo = [...Array(st.n).keys()].filter((j) => st.clube[j] >= 0 && st.clube[j] !== cUtil && w.liga[st.clube[j]] === w.liga[cUtil] && !m.podeInscrever(j, cUtil))
        .sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
      if (alvo !== undefined) { const n = m.util.abrir(alvo, 'transferencia', sim.segunda + 1); negUtil = n.id; pedidoAntes = n.pedido; }
    }
    const t0 = performance.now(), seg = sim.segunda, aberta = m.janelaAberta(cUtil, seg + 3);
    sim.simularSemana();
    tempos.push({ segunda: seg, ms: performance.now() - t0, janela: aberta });
  }
}, 600000);

describe('jornalista de mercado', () => {
  it('só publica o que acontece: oficiais e Here we go! estão no registo; interesse/conversas/acordos são negócios reais', () => {
    const ro = w.romano!, reg = w.mercado!.registo;
    let fin = 0, prog = 0;
    for (const it of ro.itens) {
      expect(it.texto).not.toMatch(/undefined|NaN|\$\{/);
      if (it.fase === 'oficial' || it.fase === 'here_we_go') {
        fin++;
        expect(it.errado).toBeFalsy();
        expect(reg.some((r) => r.neg === it.neg && r.jogador === it.jogador && r.para === it.para)).toBe(true);
      } else if (!it.errado && (it.fase === 'interesse' || it.fase === 'conversas' || it.fase === 'acordo_clubes' || it.fase === 'acordo_total')) {
        prog++;
        const v = vistos.get(it.neg!);
        expect(v && v.j === it.jogador && v.c === it.para).toBe(true);
      }
    }
    console.log(`jornalista: ${ro.itens.length} itens · ${fin} confirmações finais · ${prog} em curso`);
    expect(fin).toBeGreaterThan(0);
  });

  it('rumores errados: perto da taxa declarada e todos caem', () => {
    const ro = w.romano!, fim = sim.segunda;
    // Primeiras notícias de um negócio (interesse ou conversas): as reais e as erradas.
    const primeiras = ro.itens.filter((x) => x.fase === 'interesse' || (x.fase === 'conversas' && !x.errado));
    const errados = primeiras.filter((x) => x.errado);
    const taxa = errados.length / primeiras.length;
    console.log(`primeiras notícias: ${primeiras.length} · erradas ${errados.length} (${(taxa * 100).toFixed(1)} %; declarado ${ROMANO.taxa_errados * 100} %)`);
    expect(taxa).toBeGreaterThan(0.05);
    expect(taxa).toBeLessThan(0.2);
    for (const x of errados) if (x.dia + ROMANO.cai_dias[1] + 7 < fim) expect(x.caiu).toBe(true);
    // A vista não mostra um rumor errado antes de cair.
    const v = vistaImprensa(w, cUtil, [...sim.temporadas.values()], 0, {}, 0, sim.segunda);
    const vivos = new Set(errados.filter((x) => !x.caiu).map((x) => x.id));
    expect(v.mercado.itens.some((x) => vivos.has(x.id))).toBe(false);
  });

  it('Here we go!: só pelo critério (OVR > 84 ou jovem de potencial enorme num clube grande) e com máximo por semana', () => {
    const st = w.jogadores!, ro = w.romano!;
    const hwg = ro.itens.filter((x) => x.fase === 'here_we_go');
    expect(hwgCriterio.length).toBe(hwg.length);
    for (const ok of hwgCriterio) expect(ok).toBe(true);
    expect(Math.max(0, ...hwgPorSemana)).toBeLessThanOrEqual(ROMANO.hwg_max_semana);
    console.log(`Here we go!: ${hwg.length} (${hwg.map((x) => `${st.nomes[x.jogador]} ${st.ovrNat(x.jogador)}`).join('; ')})`);
  });

  it('negociação do utilizador: descoberta com atraso, sem valores, e a fuga sobe o pedido', () => {
    const ro = w.romano!, u = w.mercado!.util!;
    expect(negUtil).toBeGreaterThan(0);
    const n = u.negs.find((x) => x.id === negUtil)!;
    const fuga = ro.itens.find((x) => x.fase === 'fuga' && x.jogador === n.jogador);
    if (!fuga) { console.log('fuga: não descoberta antes do fecho (probabilidade semanal)'); return; }
    expect(fuga.dia - n.inicio).toBeGreaterThanOrEqual(ROMANO.descobre_dias);
    expect(fuga.texto).not.toMatch(/€/);
    if (n.fase === 'clube' || n.historico.some((h) => h.texto.includes('saiu na imprensa'))) {
      expect(n.pedido).toBeGreaterThan(pedidoAntes);
      console.log(`fuga: pedido ${pedidoAntes} → ${n.pedido} (+${((n.pedido / pedidoAntes - 1) * 100).toFixed(1)} %)`);
    }
  });
});

describe('Top 50 e Deadline Day', () => {
  it('o Top 50 da janela de Verão é o registo ordenado (sem empréstimos)', () => {
    const chave = `${2026}-V`;
    const { top, emprestimos } = topJanela(w, chave);
    const esperado = w.mercado!.registo.filter((r) => janelaDe(r.dia)?.chave === chave && r.tipo !== 'emprestimo' && r.tipo !== 'pre_contrato' && r.fee > 0)
      .sort((a, b) => b.fee - a.fee || a.dia - b.dia || a.jogador - b.jogador).slice(0, TOP50.tamanho);
    expect(top.length).toBeGreaterThan(10);
    expect(top).toEqual(esperado);
    expect(top.every((r) => r.tipo !== 'emprestimo')).toBe(true);
    expect(emprestimos.every((r) => r.tipo === 'emprestimo')).toBe(true);
    const v = vistaImprensa(w, cUtil, [...sim.temporadas.values()], 0, { janela: chave }, 0, sim.segunda);
    expect(v.top50.linhas.map((x) => x.fee)).toEqual(top.map((r) => r.fee));
    expect(v.top50.recorde!.fee).toBeGreaterThanOrEqual(top[0].fee);
    console.log(`Top 50 Verão 2026: 1.º ${v.top50.linhas[0].nome} ${v.top50.linhas[0].fee} · 50.º ${v.top50.linhas.at(-1)!.fee} · empréstimos ${emprestimos.length}`);
  });

  it('a janela tem o pico no Deadline Day', () => {
    const dd = deadlineDay(w, cUtil, sim.segunda)!;
    expect(dd).not.toBeNull();
    // Negócios que dependem da janela (transferências, cláusulas e empréstimos; os livres assinam fora dela).
    const reg = w.mercado!.registo.filter((r) => janelaDe(r.dia)?.chave === '2026-V' && r.tipo !== 'pre_contrato' && r.tipo !== 'livre');
    const porDia = new Map<number, number>();
    for (const r of reg) porDia.set(r.dia, (porDia.get(r.dia) ?? 0) + 1);
    const noDia = porDia.get(dd.dia) ?? 0;
    const outros = [...porDia].filter(([d]) => d !== dd.dia).map(([, n]) => n);
    console.log(`Deadline Day ${new Date(dd.dia * 864e5).toISOString().slice(0, 10)}: ${noDia} negócios (máx. noutro dia ${Math.max(...outros)}; média ${(reg.length / porDia.size).toFixed(1)}) · fatia com preço ${(dd.fatia * 100).toFixed(1)} % · pânico ${dd.linhas.filter((l) => l.panico).length} · caídos ${dd.linhas.filter((l) => l.tipo === 'caiu').length}`);
    expect(noDia).toBeGreaterThanOrEqual(Math.max(...outros));
    expect(dd.fatia).toBeGreaterThanOrEqual(DEADLINE.fatia_min);
    expect(dd.fatia).toBeLessThanOrEqual(DEADLINE.fatia_max);
    // Linhas por ordem de hora, entre as 9h e a meia-noite.
    for (let i = 1; i < dd.linhas.length; i++) expect(dd.linhas[i].minutos).toBeGreaterThanOrEqual(dd.linhas[i - 1].minutos);
  });

  // Regra do utilizador (16/12/2026): um dia pode levar até 20 s (ideal 15 s), mesmo na janela; aqui mede-se a semana inteira.
  it('custo: semana mundial durante a janela abaixo de 20 s', () => {
    const jan = tempos.filter((t) => t.janela), fora = tempos.filter((t) => !t.janela);
    const med = (xs: typeof tempos) => xs.reduce((s, t) => s + t.ms, 0) / Math.max(1, xs.length);
    console.log(`semana: janela média ${med(jan).toFixed(0)} ms (máx ${Math.max(...jan.map((t) => t.ms)).toFixed(0)}) · fora ${med(fora).toFixed(0)} ms · ${jan.length}/${tempos.length} semanas com janela`);
    expect(Math.max(...jan.map((t) => t.ms))).toBeLessThan(20_000);
  });
});

describe('variedade das frases', () => {
  it('nenhuma categoria repete a mesma forma duas semanas seguidas', () => {
    for (const cat of Object.keys(FRASES)) {
      expect(FRASES[cat].length).toBeGreaterThanOrEqual(2);
      for (let p = 2900; p < 2960; p++) for (let i = 0; i < 3; i++) expect(forma(cat, p + 1, i)).not.toBe(forma(cat, p, i));
    }
  });

  it('nos relatórios reais, o texto sobre o meu clube nunca é igual na semana seguinte', () => {
    const rs = w.imprensa!.relatorios;
    let comp = 0;
    for (let i = 1; i < rs.length; i++) {
      const a = rs[i - 1].itens.at(-1)!.texto, b = rs[i].itens.at(-1)!.texto;
      if (a.includes('ainda não começou') || b.includes('ainda não começou')) continue;
      comp++;
      expect(b).not.toBe(a);
    }
    expect(comp).toBeGreaterThan(3);
  });
});
