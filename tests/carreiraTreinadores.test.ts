// Carreira dos treinadores no perfil (31/12/2026): jogos, V/E/D, golos e títulos por passagem.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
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

  it('um jogo decidido nos penáltis conta como empate', () => {
    const e: { r?: number[] } = {};
    somarJogo(e, 1, 1, 10); somarJogo(e, 3, 0, 12);
    expect(e.r).toEqual([2, 1, 1, 0, 4, 1, 10, 12]);
  });
});
