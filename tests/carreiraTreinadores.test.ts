// Carreira dos treinadores no perfil (31/12/2026): jogos, V/E/D, golos e títulos por passagem.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { definirCarreirasReais, normNome } from '../src/engine/arranqueReal.ts';
import { Simulador } from '../src/engine/simulador.ts';
import type { World } from '../src/engine/world.ts';
import { migrarRegistoTreinadores, R, somarJogo } from '../src/coaches/registo.ts';
import type { Treinador } from '../src/coaches/store.ts';
import { vistaCarreiraTreinador } from '../src/jogo/vistaCarreira.ts';
import { htmlCarreiraTreinador } from '../src/ui/ecrasA4.ts';

let w: World, sim: Simulador, jogos = 0;
const todos = (): Treinador[] => [...w.motor!.treinadores, ...w.economia!.mercadoT.livres, ...w.selecoes!.treinadores.values()].filter(Boolean);
beforeAll(async () => {
  w = await mundo(2026);
  sim = new Simulador(w);
  while (!sim.historico.length) jogos += sim.simularSemana().length;
  for (let k = 0; k < 9; k++) jogos += sim.simularSemana().length;
}, 300000);

describe('carreira dos treinadores', () => {
  it('cada jogo conta uma vez para o treinador de cada lado, e as contas batem certo', () => {
    let n = 0;
    for (const t of todos()) for (const e of [...(t.carreira ?? []), ...(t.selecoes ?? [])]) if (e.r) {
      expect(e.r[R.v] + e.r[R.e] + e.r[R.d]).toBe(e.r[R.j]);
      if ('clube' in e) n += e.r[R.j];
    }
    // Só faltam as passagens de quem se reformou entretanto (sai do jogo).
    expect(n).toBeLessThanOrEqual(2 * jogos);
    expect(n).toBeGreaterThan(2 * jogos * 0.9);
    // Quem começou a época e continua no clube tem os mesmos jogos que o clube.
    const reg = sim.historico[0], t = sim.temporadas.get('ago_mai')!;
    let vistos = 0;
    w.motor!.treinadores.forEach((tr, c) => {
      const e = tr?.carreira?.at(-1);
      if (w.liga[c] < 0 || !e || (tr.carreira!.length !== 1) || e.clube !== c || e.desde > Date.UTC(2026, 6, 1) / 864e5) return;
      let q = 0; for (let k = 0; k < reg.jogos!.dados.length; k += 7) if (reg.jogos!.dados[k + 2] === c || reg.jogos!.dados[k + 3] === c) q++;
      for (const j of t.jogos) if (j.casa === c || j.fora === c) q++;
      expect(e.r?.[R.j] ?? 0).toBe(q); vistos++;
    });
    expect(vistos).toBeGreaterThan(100);
  });

  it('o título fica no treinador que estava no banco, com o ano; a mudança de clube começa contas novas', () => {
    const reg = sim.historico[0], com = todos().flatMap((t) => (t.carreira ?? []).flatMap((e) => (e.tit ?? []).map((x) => ({ id: x[0], clube: e.clube, t }))));
    let certos = 0;
    for (const [id, c] of Object.entries(reg.campeoes)) {
      const l = com.filter((x) => x.id === id);
      expect(l.length).toBeLessThanOrEqual(1);
      if (l.length) { expect(l[0].clube).toBe(c); certos++; }
    }
    expect(certos).toBeGreaterThan(Object.keys(reg.campeoes).length * 0.8);
    const liga = Object.keys(reg.campeoes).find((id) => com.some((x) => x.id === id && x.t.carreira!.length === 1))!, dono = com.find((x) => x.id === liga)!;
    const v = vistaCarreiraTreinador(w, dono.t, sim.temporadas.get('ago_mai'));
    expect(v.linhas.flatMap((x) => x.titulos).some((x) => x.anos.includes(2027))).toBe(true);
    expect(v.total.titulos).toBeGreaterThan(0);
    const h = htmlCarreiraTreinador(v);
    for (const x of ['Vitórias', 'Empates', 'Derrotas', 'Golos marcados', 'Golos sofridos', '2027']) expect(h).toContain(x);
    const mudou = todos().find((t) => (t.carreira?.length ?? 0) > 1 && t.carreira!.at(-1)!.r);
    expect(mudou).toBeDefined();
    const m = vistaCarreiraTreinador(w, mudou!);
    expect(m.total.j).toBe(mudou!.carreira!.reduce((s, e) => s + (e.r?.[R.j] ?? 0), 0));
  });

  it('seleccionadores: jogos da selecção na linha da selecção', () => {
    const L = [...w.selecoes!.treinadores.entries()];
    expect(L.every(([s, t]) => t.selecoes?.at(-1)?.selecao === s && t.selecoes.at(-1)!.ate === undefined)).toBe(true);
    expect(L.filter(([, t]) => (t.selecoes!.at(-1)!.r?.[R.j] ?? 0) > 0).length).toBeGreaterThan(L.length * 0.8);
    expect(vistaCarreiraTreinador(w, L[0][1]).linhas[0].selecao).toBe(true);
  });

  it('gravação antiga: os jogos e títulos refazem-se dos jogos guardados', () => {
    const antes = new Map(todos().map((t) => [t.id, JSON.stringify([t.carreira?.map((e) => e.r?.slice(0, 6) ?? 0), t.selecoes?.map((e) => e.r?.slice(0, 6) ?? 0)])]));
    const titulos = () => todos().flatMap((t) => (t.carreira ?? []).flatMap((e) => (e.tit ?? []).map((x) => `${t.id}|${e.clube}|${x.join('|')}`))).sort();
    const tit = titulos();
    for (const t of todos()) { for (const e of t.carreira ?? []) { delete e.r; delete e.tit; } delete t.selecoes; }
    w.registoTreinadores = 0;
    migrarRegistoTreinadores(w, sim.historico, sim.temporadas.values());
    let iguais = 0, n = 0;
    for (const t of todos()) { n++; if (JSON.stringify([t.carreira?.map((e) => e.r?.slice(0, 6) ?? 0), t.selecoes?.map((e) => e.r?.slice(0, 6) ?? 0)]) === antes.get(t.id)) iguais++; }
    console.log('iguais', iguais, 'de', n, 'títulos', titulos().length, 'de', tit.length);
    expect(iguais / n).toBeGreaterThan(0.85);
    const novos = new Set(titulos());
    expect(tit.filter((x) => novos.has(x)).length / tit.length).toBeGreaterThan(0.9);
    const x = JSON.stringify(todos().map((t) => t.carreira));
    migrarRegistoTreinadores(w, sim.historico, sim.temporadas.values());
    expect(JSON.stringify(todos().map((t) => t.carreira))).toBe(x);
  });

  it('carreira real de antes do jogo: soma-se à passagem que continua e junta as anteriores, sem repetir títulos', () => {
    const inicio = Date.UTC(2026, 5, 23) / 864e5, c = w.motor!.treinadores.findIndex((x, k) => !!x && w.liga[k] >= 0 && x.carreira?.length === 1 && x.carreira[0].clube === k && x.carreira[0].desde < inicio && !!x.carreira[0].tit?.length), t = w.motor!.treinadores[c]!;
    const origem = t.origem, sem = vistaCarreiraTreinador(w, t), outro = w.clubes.find((x, k) => k !== c && w.liga[k] >= 0)!;
    t.origem = 'real';
    definirCarreirasReais({ [normNome(t.nome)]: [
      { equipa: outro.nome, desde: 2015, ate: 2018, j: 100, v: 50, e: 30, d: 20, gm: 150, gs: 90, titulos: [['Taça da Terra', [2016, 2017]]] },
      { equipa: 'Terra Antiga', selecao: true, desde: 2018, ate: 2020, j: 10, v: 4, e: 3, d: 3, gm: null, gs: null },
      { equipa: w.clubes[c].nome, desde: 2020, ate: null, j: 200, v: 120, e: 40, d: 40, gm: 400, gs: 200, titulos: [['Taça da Terra', [2022]]] }] });
    try {
      const v = vistaCarreiraTreinador(w, t), a = v.linhas.find((l) => l.clube === w.clubes[c].id)!, s0 = sem.linhas[0];
      expect(v.linhas.map((l) => l.nome)).toEqual([w.clubes[c].nome, 'Terra Antiga', outro.nome]);
      expect([a.desde, a.ate, a.j, a.v, a.gm]).toEqual([2020, null, 200 + s0.j, 120 + s0.v, 400 + s0.gm]);
      expect(a.titulos.reduce((s, x) => s + x.anos.length, 0)).toBe(1 + s0.titulos.reduce((s, x) => s + x.anos.length, 0));
      expect(v.total.j).toBe(310 + sem.total.j); expect(v.total.titulos).toBe(3 + sem.total.titulos);
      expect(v.contaDesde).toBeNull(); expect(v.semDados).not.toContain(w.clubes[c].nome);
      const h = htmlCarreiraTreinador(v); expect(h).toContain('2016, 2017'); expect(h).toContain('>–<'); expect(h).toContain('não se conhecem os golos');
      // Passagem de que só se conhecem o clube e os anos: traços em vez de números, e o total não muda.
      definirCarreirasReais({ [normNome(t.nome)]: [{ equipa: 'Terra Antiga', desde: 2012, ate: 2014, j: null, v: null, e: null, d: null, gm: null, gs: null }, { equipa: outro.nome, desde: 2015, ate: 2018, j: 100, v: 50, e: 30, d: 20, gm: 150, gs: 90 }] });
      const q = vistaCarreiraTreinador(w, t), hq = htmlCarreiraTreinador(q); expect(q.total.j).toBe(100 + sem.total.j); expect(q.linhas.at(-1)).toMatchObject({ nome: 'Terra Antiga', semJogos: true, j: 0 });
      expect(hq.split('>–<').length - 1).toBe(6); expect(hq).toContain('não se conhecem os números');
      // Sem golos conhecidos em nenhuma passagem, o total também leva traço (e não zero).
      const so = { j: 10, v: 5, e: 3, d: 2, gm: 0, gs: 0 };
      expect(htmlCarreiraTreinador({ linhas: [{ nome: 'Terra Antiga', desde: 2012, ate: 2014, ...so, titulos: [], semGolos: true }], total: { ...so, titulos: 0 }, contaDesde: null, semDados: [] }).split('>–<').length - 1).toBe(4);
      // Mudou de equipa no Verão em que o jogo começa: a data de chegada não se sobrepõe à passagem anterior.
      definirCarreirasReais({ [normNome(t.nome)]: [{ equipa: outro.nome, desde: 2019, ate: 2026, j: 50, v: 20, e: 10, d: 20, gm: 60, gs: 60 }] });
      const m = vistaCarreiraTreinador(w, t); expect(m.linhas.map((l) => [l.nome, l.desde, l.ate])).toEqual([[w.clubes[c].nome, 2026, null], [outro.nome, 2019, 2026]]); expect(m.contaDesde).toBeNull();
      t.origem = 'gerado' as never; expect(vistaCarreiraTreinador(w, t).linhas.length).toBe(sem.linhas.length); // só para as pessoas reais
    } finally { t.origem = origem; definirCarreirasReais(null); }
  });

  it('um jogo decidido nos penáltis conta como empate', () => {
    const e: { r?: number[] } = {};
    somarJogo(e, 1, 1, 10); somarJogo(e, 3, 0, 12);
    expect(e.r).toEqual([2, 1, 1, 0, 4, 1, 10, 12]);
  });
});
