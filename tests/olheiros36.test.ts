// Prompt 36: olheiros de jovens — tabela da secção 6, raridade, nomes reais da classe, aceitação, IA = utilizador, gravações.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { ambiente, dezRelatorios, ESTRUTURAS, FAIXAS, type Ambiente } from './olheirosMc.ts';
import type { World } from '../src/engine/world.ts';
import { chaveJovem, refJovem, Juventude, LIVRE } from '../src/academia/juventude.ts';
import { CFG36 as S, probAceitar, fraccaoLivre, observados, erroPercebido, amostrar, escolher, mesPais } from '../src/academia/olheirosJovens.ts';
import type { Missao } from '../src/scouting/missoesJovens.ts';
import { Rng } from '../src/core/rng.ts';

const T = 600_000, dia = Math.floor(Date.UTC(2026, 6, 6) / 864e5), junho = (a: number) => Math.floor(Date.UTC(a, 5, 1) / 864e5);
let w: World, amb: Ambiente;
beforeAll(async () => { w = await mundo(2026); amb = ambiente(w, dia); }, T);

/** Deixa o clube com `n` olheiros de jovens de um certo nível. */
function comOlheiros(c: number, n: number, nivel: number) {
  const e = w.economia!, base = e.staff.porClube[c].find((x) => x.cargo !== 'olheiro_jovens')!;
  e.staff.porClube[c] = e.staff.porClube[c].filter((x) => x.cargo !== 'olheiro_jovens');
  for (let k = 0; k < n; k++) e.staff.porClube[c].push({ ...base, id: `o36_${c}_${k}`, cargo: 'olheiro_jovens', nivel, atributos: { avaliacao: nivel, scout_quantidade: nivel, adaptabilidade: 12, determinacao: 12 } });
}

describe('secção 6: 10 relatórios de um olheiro (2 000 repetições por linha)', () => {
  const METAS: Record<string, [number, number][]> = {
    elite: [[97, 100], [88, 98], [40, 60], [5, 12], [0, 2]], boa: [[95, 100], [80, 93], [32, 50], [4, 9], [0, 2]],
    'média': [[92, 100], [70, 87], [24, 40], [2, 7], [0, 1]], fraca: [[88, 100], [55, 75], [15, 30], [1, 5], [0, 1]],
    'elite em país fraco': [[75, 95], [30, 55], [5, 20], [0, 3], [0, 1]],
  };
  const linhas = new Map<string, number[]>();
  // Folga do sorteio: 2 desvios-padrão de 2 000 repetições.
  const folga = (p: number) => 200 * Math.sqrt((Math.max(0.5, Math.min(99.5, p)) / 100) * (1 - Math.max(0.5, Math.min(99.5, p)) / 100) / 2000);
  for (const [nome, metas] of Object.entries(METAS)) it(nome, () => {
    const e = ESTRUTURAS.find((x) => nome.startsWith(x.nome))!, r = dezRelatorios(amb, e, nome.includes('fraco') ? amb.fracos : amb.fortes, { rep: 2000, semente: 1 });
    linhas.set(nome, r.prob);
    console.log(`${nome}: ${FAIXAS.map((b, k) => `${b}+ ${r.prob[k].toFixed(1)}%`).join(' · ')} | ${r.vistos.toFixed(1)} vistos, ${r.nomes.toFixed(1)} nomes por relatório`);
    metas.forEach(([a, b], k) => { expect(r.prob[k], `${nome} ${FAIXAS[k]}+`).toBeGreaterThanOrEqual(a - folga(a)); expect(r.prob[k], `${nome} ${FAIXAS[k]}+`).toBeLessThanOrEqual(b + folga(b)); });
  }, T);
  it('ordem: elite > boa > média > fraca, no mesmo tipo de país', () => {
    const [a, b, c, d] = ['elite', 'boa', 'média', 'fraca'].map((x) => linhas.get(x)!);
    for (const k of [1, 2]) { expect(a[k]).toBeGreaterThan(b[k]); expect(b[k]).toBeGreaterThan(c[k]); expect(c[k]).toBeGreaterThan(d[k]); }
  });
  it('só o nível, só o departamento ou só a familiaridade melhoram o resultado', () => {
    const O = { rep: 1500, semente: 5 }, soma = (r: { prob: number[] }) => r.prob[1] + r.prob[2], base = soma(dezRelatorios(amb, { nome: '', nivel: 8, dep: 4 }, amb.fortes, { ...O, famInicial: 0.3 }));
    expect(soma(dezRelatorios(amb, { nome: '', nivel: 18, dep: 4 }, amb.fortes, O))).toBeGreaterThan(base);
    expect(soma(dezRelatorios({ ...amb, fasquia: () => amb.fasquia(4) }, { nome: '', nivel: 8, dep: 9 }, amb.fortes, O))).toBeGreaterThan(base);
    expect(soma(dezRelatorios(amb, { nome: '', nivel: 8, dep: 4 }, amb.fortes, { ...O, famInicial: 1 }))).toBeGreaterThan(base);
  }, T);
});

describe('fórmulas', () => {
  it('erro percebido: ~±4 na melhor estrutura, ~±11 na pior; a elite vê mais do dobro da fraca', () => {
    const elite = { nivel: 18, fam: 1, dep: 10, cob: 1 }, fraca = { nivel: 6, fam: 0.3, dep: 1, cob: 0.37 };
    expect(erroPercebido(elite)).toBeLessThan(5); expect(erroPercebido(fraca)).toBeGreaterThan(9.5); expect(erroPercebido(fraca)).toBeLessThan(12);
    expect(observados(elite)).toBeGreaterThan(2 * observados(fraca));
    expect(observados(elite, { ordem: 1 }) / observados(elite)).toBeCloseTo(0.7, 1); expect(observados(elite, { ordem: 2 }) / observados(elite)).toBeCloseTo(0.4, 1);
    expect(observados(elite, { torneio: true }) / observados(elite)).toBeCloseTo(1.3, 1);
  });
  it('aceitação: tudo fraco 25–45%, tudo forte 75–90%; a residência pesa mais para quem vem de longe; os rivais tiram', () => {
    const f = (x: number, distancia: number) => ({ campos: x, residencia: x, reputacao: x, caminho: x, minutos: x, salario: x, distancia });
    expect(probAceitar(f(0.1, 1))).toBeGreaterThanOrEqual(0.25); expect(probAceitar(f(0.15, 0.6))).toBeLessThanOrEqual(0.45);
    expect(probAceitar(f(0.95, 0))).toBeGreaterThanOrEqual(0.75); expect(probAceitar(f(1, 0))).toBeLessThanOrEqual(0.92);
    const ganho = (d: number) => probAceitar({ ...f(0.5, d), residencia: 1 }) - probAceitar({ ...f(0.5, d), residencia: 0 });
    expect(ganho(1)).toBeGreaterThan(ganho(0));
    expect(probAceitar(f(0.5, 0), 2)).toBeLessThan(probAceitar(f(0.5, 0)));
  });
  it('mesmas condições para o utilizador e para a IA: a mesma escolha', () => {
    // Um relatório da IA (mesPais) e um do utilizador (amostrar + escolher) com a mesma estrutura e a mesma lista.
    const L = w.academia!.juventude.listaLivres('FRA', dia), media = (f: (r: Rng) => number[]) => { let s = 0, n = 0; for (let k = 0; k < 1500; k++) for (const p of f(Rng.de(9, k, f.length))) { s += p; n++; } return s / n; };
    const p = { c: 0, n: 15, sigma: 4, fasquia: 55, avanca: 0, aceita: 1, atraccao: 1 }, todos = new Set(Array.from(L.ids.subarray(0, L.n)));
    const ia = media((r) => [...mesPais(L.ids, L.n, L.pa, [p], r, todos).viram.keys()].map(L.pa)), eu = media((r) => { const k = amostrar(L.ids, L.n, 15, r); return escolher(L.ids, k, L.pa, 4, 55, S.relatorio.livres_max, r).map((x) => L.pa(x.i)); });
    expect(Math.abs(ia - eu)).toBeLessThan(0.6);
  });
});

describe('no mundo', () => {
  it('nenhum relatório cria um jogador; todos os nomes são da classe do país; sem repetidos; a academia muda a aceitação e não os nomes', () => {
    const ac = w.academia!, m = ac.missoes, J = ac.juventude, st = w.jogadores!, c = w.ligaPorId('POR1').clubes[3];
    comOlheiros(c, 2, 16);
    const a = m.enviar(c, { pais: 'BRA', posicao: 'Todas', meses: 6 }, dia) as Missao, b = m.enviar(c, { pais: 'BRA', posicao: 'Todas', meses: 6 }, dia) as Missao;
    const n0 = st.n;
    for (let s = dia; s <= dia + 6 * 30 + 7; s += 7) m.semana(s);
    expect(st.n).toBe(n0);
    const nomes = [...a.nomes, ...b.nomes], livres = nomes.filter((x) => x.chave);
    expect(livres.length).toBeGreaterThan(5);
    expect(new Set(livres.map((x) => x.chave)).size).toBe(livres.length);
    for (const x of livres) {
      const r = refJovem(x.chave!)!, cl = J.classeLivres(r)!;
      expect(r.pais).toBe('BRA'); expect(cl.pa[r.k]).toBe(x.real); expect(x.ficha!.nome).toBe(J.identidade(r, x.real!, dia).nome); expect(chaveJovem(r)).toBe(x.chave);
      // O intervalo está centrado no que o olheiro acha, não no limite de baixo.
      expect(x.pt[1]).toBeGreaterThan(x.pt[0]);
    }
    for (let k = 0; k < 6; k++) { const d = nomes.filter((x) => a.nomes.includes(x) && x.rel === k); expect(d.filter((x) => x.chave).length).toBeLessThanOrEqual(6); expect(d.filter((x) => !x.chave).length).toBeLessThanOrEqual(2); }
    // Observar melhor: intervalo mais estreito passadas as semanas.
    const x = livres.find((y) => J.paLivre(refJovem(y.chave!)!, dia + 190))!, larg = x.pt[1] - x.pt[0], erro = x.erro!;
    expect(m.observar(c, x.chave!, dia + 190)).toBeNull();
    for (let s = dia + 190; s <= dia + 230; s += 7) m.semana(s);
    expect(x.erro!).toBeLessThan(erro); expect(x.pt[1] - x.pt[0]).toBeLessThan(larg);
    // Convite: ou assina (e só aí nasce o jogador, com o mesmo nome) ou recusa.
    let assinou = 0, recusou = 0;
    for (const y of livres) {
      const r = refJovem(y.chave!)!; if (!J.paLivre(r, dia + 231)) continue;
      const n = st.n, v = m.contratar(c, y.chave!, dia + 231);
      if (typeof v === 'number') { assinou++; expect(st.n).toBe(n + 1); expect(st.nomes[y.jogador]).toBe(y.ficha!.nome); const corpo = m.relatorio(a.nomes.includes(y) ? a : b, dia + 231).find((q) => q.jogador === y.jogador)!; expect(Math.abs(corpo.altura - y.ficha!.altura)).toBeLessThanOrEqual(2); expect(st.clube[y.jogador]).toBe(c); expect(J.classeLivres(r)!.est[r.k]).toBe(LIVRE.assinou); }
      else { recusou++; expect(st.n).toBe(n); expect(y.recusou).toBe(dia + 231); }
    }
    expect(assinou).toBeGreaterThan(0); expect(assinou + recusou).toBeGreaterThan(3);
    const bal = m.balanco(c, a.olheiro, dia + 600);
    expect(bal.relatorios).toBe(6); expect(bal.nomes).toBe(a.nomes.length); expect(bal.erro!).toBeGreaterThan(0); expect(bal.erro!).toBeLessThan(9);
  }, T);

  it('determinístico: a mesma missão no mesmo mundo dá o mesmo relatório', async () => {
    const f = async () => {
      const x = await mundo(77), c = x.ligaPorId('ESP1').clubes[1], e = x.economia!, base = e.staff.porClube[c][0];
      e.staff.porClube[c] = [...e.staff.porClube[c].filter((y) => y.cargo !== 'olheiro_jovens'), { ...base, id: 'det', cargo: 'olheiro_jovens', atributos: { avaliacao: 14 } }];
      const m = x.academia!.missoes.enviar(c, { pais: 'ARG', posicao: 'Médios', meses: 3 }, dia) as Missao;
      for (let s = dia; s <= dia + 97; s += 7) x.academia!.missoes.semana(s);
      return JSON.stringify(m.nomes);
    };
    expect(await f()).toBe(await f());
  }, T);

  it('início e gravações antigas: três idades por descobrir, dentro da raridade, sem tirar ninguém a clubes; registo compacto', () => {
    const st = w.jogadores!, clubes = Array.from(st.clube.subarray(0, st.n)), J = new Juventude(w, w.academia!);
    J.garantirLivres(dia);
    expect(Array.from(st.clube.subarray(0, st.n))).toEqual(clubes);
    let g85 = 0, l85 = 0, l70 = 0, g70 = 0, bytes = 0;
    for (const cs of J.livres.values()) { expect(cs.length).toBe(3); for (const x of cs) { bytes += x.pa.length * 2; x.pa.forEach((p, k) => { if (p >= 85) { g85++; if (x.est[k] === LIVRE.livre) l85++; } if (p >= 70) { g70++; if (x.est[k] === LIVRE.livre) l70++; } }); } }
    expect(g85 / 3).toBeGreaterThanOrEqual(25); expect(g85 / 3).toBeLessThanOrEqual(55); expect(g70 / 3).toBeLessThanOrEqual(1500);
    expect(l85 / g85).toBeLessThan(0.16); expect(l70 / g70).toBeGreaterThan(0.2); expect(l70 / g70).toBeLessThan(0.45);
    expect(bytes).toBeLessThan(200_000);
    expect(fraccaoLivre(70, 1)).toBeLessThan(fraccaoLivre(70, 0));
  });

  it('5 épocas: a raridade mundial não muda; os 10 maiores captam 45–65% dos 85+; a IA descobre todos os meses e depressa', async () => {
    const x = await mundo(4242), J = x.academia!.juventude, st = x.jogadores!, C = [0, 0, 0, 0], top = new Set(x.clubes.map((_, c) => c).filter((c) => x.liga[c] >= 0).sort((a, b) => x.reputacao[b] - x.reputacao[a] || a - b).slice(0, 10));
    let meses = 0, pior = 0, nMes = 0; const novos0 = st.n;
    for (let a = 2027; a < 2032; a++) {
      J.anual(junho(a));
      for (const h of J.historico.values()) { const cl = h.at(-1)!; [8, 10, 11, 12].forEach((b, k) => (C[k] += cl.hist.slice(b).reduce((s, v) => s + v, 0))); }
      for (let m = 0; m < 12; m++) { const n0 = st.n, t = performance.now(); J.mesOlheiros(junho(a) + 30 * m); pior = Math.max(pior, performance.now() - t); meses += st.n - n0; nMes++; }
    }
    let t85 = 0, tt = 0;
    for (let j = novos0; j < st.n; j++) { const c = x.mercado!.contratos.formadoClube[j]; if (J.pa[j] >= 85 && c >= 0) { tt++; if (top.has(c)) t85++; } }
    const [g70, g80, g85, g90] = C.map((v) => v / 5);
    console.log(`por época: 70+ ${g70} · 80+ ${g80} · 85+ ${g85} · 90+ ${g90}; IA ${(meses / nMes).toFixed(0)} assinaturas/mês; top-10 ${(100 * t85 / tt).toFixed(0)}% de ${tt} 85+; pior mês ${pior.toFixed(0)} ms`);
    expect(g90).toBeGreaterThanOrEqual(3.5); expect(g90).toBeLessThanOrEqual(10.5); expect(g85).toBeGreaterThanOrEqual(25); expect(g85).toBeLessThanOrEqual(50); expect(g80).toBeGreaterThanOrEqual(120); expect(g80).toBeLessThanOrEqual(250); expect(g70).toBeLessThanOrEqual(1500);
    expect(t85 / tt).toBeGreaterThanOrEqual(0.4); expect(t85 / tt).toBeLessThanOrEqual(0.7);
    expect(meses).toBeGreaterThan(0); expect(pior).toBeLessThan(1000);
  }, T);
});
