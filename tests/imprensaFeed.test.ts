// Prompt 16, Bloco C: imprensa no jogo (feed, rumores, relatório semanal, resultados e destaques da jornada).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { vistaImprensa } from '../src/jogo/vistaImprensa.ts';
import { IMPRENSA_FEED } from '../src/config/imprensaFeed.ts';
import type { JogoR } from '../src/engine/competitions/base.ts';

const dia1Ago = (ano: number) => Math.floor(Date.UTC(ano, 7, 1) / 864e5);
let w: World, sim: Simulador, cUtil: number, ms = 0, semanas = 0, inicio = 0;
const todos = () => [...sim.temporadas.values()].flatMap((t) => t.jogos);

beforeAll(async () => {
  w = await mundo();
  cUtil = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(cUtil);
  sim = new Simulador(w);
  inicio = sim.segunda;
  const im = w.imprensa!, orig = im.semana.bind(im);
  im.semana = (...a) => { const t0 = performance.now(); orig(...a); ms += performance.now() - t0; semanas++; };
  while (sim.segunda < dia1Ago(2026) + 77) sim.simularSemana();
}, 400000);

describe('imprensa', () => {
  it('um relatório por semana; o último item é sempre como a imprensa vê o meu clube; fora de época é curto', () => {
    const rs = w.imprensa!.relatorios;
    expect(rs.length).toBe(Math.round((sim.segunda - inicio) / 7));
    for (const r of rs) {
      expect(r.itens.at(-1)!.cat).toBe('meu_clube');
      if (r.foraEpoca || r.pausa) expect(r.itens.length).toBeLessThanOrEqual(IMPRENSA_FEED.fora_epoca_itens);
      for (const x of r.itens) expect(x.texto).not.toMatch(/undefined|NaN|\$\{/);
    }
    expect(rs.some((r) => !r.foraEpoca && r.itens.some((x) => x.cat === 'equipa'))).toBe(true);
  });

  it('não inventa factos: hat-tricks, expulsões e transferências existem no motor; rumores vêm marcados', () => {
    const st = w.jogadores!, jogos = todos(), im = w.imprensa!;
    // O jogador de cada item é o da ligação (as frases variam; ver frases.ts).
    const porId = new Map<string, number>();
    for (let j = 0; j < st.n; j++) porId.set(st.ids[j], j);
    const idsDe = (x: { ligacao: unknown; texto: string }) => { const l = x.ligacao as { ecra: string; id: string }; expect(l.ecra).toBe('jogador'); const j = porId.get(l.id)!; expect(x.texto).toContain(st.nomes[j]); return [j]; };
    const comEv = (pred: (j: JogoR) => boolean) => jogos.some(pred);
    let hat = 0, exp = 0, merc = 0, rum = 0;
    for (const x of im.itens) {
      if (x.cat === 'hat_trick') {
        hat++;
        const ids = idsDe(x);
        expect(comEv((j) => !!j.ev && [0, 1].some((k) => ids.some((id) => j.ev!.m[k].filter((m) => m === id).length >= IMPRENSA_FEED.hat_trick)))).toBe(true);
      }
      if (x.cat === 'expulsao') {
        exp++;
        const ids = idsDe(x);
        expect(comEv((j) => !!j.ev && [0, 1].some((k) => ids.some((id) => j.ev!.v[k].includes(id))))).toBe(true);
      }
      if (x.cat === 'mercado') {
        merc++;
        const ids = idsDe(x);
        expect(w.mercado!.registo.some((r) => ids.includes(r.jogador) && x.texto.includes(w.clubes[r.para].nome))).toBe(true);
      }
      if (x.tipo === 'rumor') { rum++; expect(x.titulo.startsWith('Rumor')).toBe(true); expect(x.texto).toMatch(/Nada confirmado/); }
      if (x.cat === 'rumor') expect(x.tipo).toBe('rumor');
    }
    console.log(`feed: ${im.itens.length} itens · hat-tricks ${hat} · expulsões ${exp} · mercado ${merc} · rumores ${rum} · ${(ms / semanas).toFixed(2)} ms/semana`);
    expect(hat + exp + merc).toBeGreaterThan(0);
  });

  it('resultados da jornada: todos os jogos da minha liga e selector com outras ligas e taças', () => {
    const v = vistaImprensa(w, cUtil, [...sim.temporadas.values()], 0);
    const R = v.resultados;
    const L = w.ligaPorId('POR1');
    expect(R.comp).toBe('POR1');
    expect(R.jogos.length).toBe(Math.floor(L.clubes.length / 2));
    expect(R.comps.length).toBeGreaterThan(5);
    expect(R.comps.some((x) => x.id !== 'POR1' && x.grupo === R.comps.find((y) => y.id === 'POR1')!.grupo)).toBe(true);
    // Outra liga e uma jornada anterior.
    const outra = R.comps.find((x) => x.id !== 'POR1')!.id;
    const v2 = vistaImprensa(w, cUtil, [...sim.temporadas.values()], 0, { comp: outra, ronda: 1 });
    expect(v2.resultados.comp).toBe(outra);
    expect(v2.resultados.jogos.length).toBeGreaterThan(0);
    expect(v.conferencias.disponivel).toBe(false);
  });

  it('o tom acompanha a realidade: quem ganhou tudo não é criticado; quem perdeu tudo não é elogiado', () => {
    const im = w.imprensa!, L = im.ligaDe(cUtil, sim.temporadas.values())!;
    let n = 0;
    for (const k of L.comp.clubes) {
      const ult = L.comp.jogos.filter((j) => j.r && (j.casa === k || j.fora === k)).slice(-5);
      const pts = ult.reduce((s, j) => s + (j.r!.gc === j.r!.gf && !j.r!.pen ? 1 : (j.casa === k) === (j.r!.gc > j.r!.gf) ? 3 : 0), 0);
      const t = im.tom(k, L.comp);
      if (pts >= 13) { n++; expect(['elogio', 'neutro']).toContain(t.tom); }
      if (pts <= 1) { n++; expect(['critica', 'pressao', 'neutro']).toContain(t.tom); }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('custo: abaixo de 5 ms por semana', () => {
    expect(ms / semanas).toBeLessThan(5);
  });
});
