// Prompt 30: staff com OVR e POT 1–100, 22 atributos do FM, evolução por idade, mercado e ligação ao jogo.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Rng } from '../src/core/rng.ts';
import { alcancePot, FichasStaff, nivelDoOvr, ovrDoCa, ovrDoNivel, potDoPa, type ContextoRevisao } from '../src/staff/fichas.ts';
import { ficharExJogador, nivelFicha, sincMembro, sincTreinador } from '../src/staff/ligacao.ts';
import { fichasFm, topoDe } from '../src/fm27/fichasStaff.ts';
import { ATRIBUTOS_FM, EVOLUCAO_STAFF as EV, FORMULA, GRUPOS_STAFF, NOVOS_STAFF as NV, type AtributoFM } from '../src/config/staffOvr.ts';
import { ATRIBUTOS_TREINADOR } from '../src/config/treinadores.ts';
import { prepararLados } from '../src/match/rapido.ts';
import { MODIFICADORES } from '../src/config/ratings.ts';

let w: World, F: FichasStaff;
beforeAll(async () => { w = await mundo(); F = w.fichas; }, 90000);
const pct = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const media = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

describe('fichas do staff', () => {
  it('toda a gente tem ficha: 22 atributos 1–20, OVR e POT 1–100, POT ≥ OVR; sem objectos por pessoa', () => {
    const e = w.economia!, ids = [...w.motor!.treinadores.map((t) => t.id), ...e.mercadoT.livres.map((t) => t.id), ...e.staff.livres.map((m) => m.id), ...e.staff.porClube.flat().filter(Boolean).map((m) => m.id),
      ...e.direccao.dds.filter(Boolean).map((d) => d!.id), ...e.direccao.livres.map((d) => d.id), ...[...(w.selecoes?.treinadores.values() ?? [])].map((t) => t.id), ...w.quadro.ids];
    expect(ids.every((id) => F.tem(id))).toBe(true);
    for (const [, i] of F.todas()) {
      for (const a of ATRIBUTOS_FM) { const v = F.a(i, a.id); if (v < 1 || v > 20) throw new Error(`${a.id} ${v}`); }
      if (F.ovr[i] < 1 || F.pot[i] > 100 || F.pot[i] < F.ovr[i]) throw new Error(`${F.ovr[i]}/${F.pot[i]}`);
    }
    expect(F.atr).toBeInstanceOf(Uint8Array); expect(F.pers).toBeInstanceOf(Uint8Array); expect(F.hist[0].v).toBeInstanceOf(Uint8Array);
  });

  it('âncora CA → OVR, alcance do potencial pela idade e nível derivado', () => {
    expect([40, 80, 100, 140, 160, 180].map(ovrDoCa)).toEqual([28, 50, 60, 80, 88, 95]);
    for (let c = 1; c < 200; c++) expect(ovrDoCa(c + 1)).toBeGreaterThanOrEqual(ovrDoCa(c));
    expect(alcancePot(30)).toBe(0.75); expect(alcancePot(70)).toBe(0); expect(alcancePot(35)).toBeCloseTo(0.7, 5);
    expect(potDoPa(80, 100, 40)).toBe(80); // o POT nunca fica abaixo do OVR
    expect(nivelDoOvr(35)).toBe(1); expect(nivelDoOvr(62)).toBe(10); expect(nivelDoOvr(99)).toBe(20); expect(ovrDoNivel(10)).toBe(62);
    const t = w.motor!.treinadores[0];
    expect(nivelFicha(w, t.id)).toBeCloseTo(nivelDoOvr(F.ovrDe(t.id)), 6);
  });

  it('+5 num atributo que conta sobe o OVR; num que não conta, não muda', () => {
    const f = new FichasStaff(7);
    GRUPOS_STAFF.forEach((g) => {
      const pesos = FORMULA[g].pesos as Partial<Record<AtributoFM, number>>, conta = Object.entries(pesos).sort((a, b) => b[1]! - a[1]!)[0][0] as AtributoFM, nao = ATRIBUTOS_FM.find((a) => !pesos[a.id])!.id;
      const i = f.criar(`x_${g}`, { grupo: g, ovr: 60, pot: 95, atr: ATRIBUTOS_FM.map(() => 10) }), o = f.ovr[i];
      expect(o).toBe(60);
      f.editar(i, { atr: { [nao]: 15 } }); expect(f.ovr[i], `${g} ${nao}`).toBe(o);
      f.editar(i, { atr: { [conta]: 15 } }); expect(f.ovr[i], `${g} ${conta}`).toBeGreaterThan(o);
    });
  });

  it('noutra função: fórmula da nova função × aptidão, sem passar do potencial; volta igual', () => {
    const f = new FichasStaff(7), i = f.criar('a', { grupo: 'treinador', ovr: 80, pot: 85, apt: Array.from({ length: 14 }, (_, k) => (k === 0 ? 20 : 1)) });
    f.mudarGrupo(i, 'fisio'); expect(f.ovr[i]).toBeLessThan(60);
    f.mudarGrupo(i, 'treinador'); expect(f.ovr[i]).toBe(80);
  });

  it('o editor: mudar o OVR mexe no ajuste pessoal e não nos atributos; OVR ≤ POT', () => {
    const f = new FichasStaff(7), i = f.criar('a', { grupo: 'olheiro', ovr: 60, pot: 70 }), antes = Array.from(f.atr.slice(i * 22, i * 22 + 22));
    f.editar(i, { ovr: 78 });
    expect(f.ovr[i]).toBe(78); expect(f.pot[i]).toBe(78); expect(Array.from(f.atr.slice(i * 22, i * 22 + 22))).toEqual(antes);
  });

  it('ex-jogadores começam entre 35 e 62, com a determinação e o carácter do jogador', () => {
    for (let k = 0; k < 60; k++) {
      const i = ficharExJogador(w, `ex_${k}`, 'treinador', { idade: 36, det: 4 + (k % 17), lid: 20, pers: [10, 18, 10, 10, 17, 10, 10, 5], atr: { determinacao: 4 + (k % 17), conhecimento_tactico: 20 } });
      expect(F.ovr[i]).toBeGreaterThanOrEqual(NV.ex_jogador.ovr[0]); expect(F.ovr[i]).toBeLessThanOrEqual(NV.ex_jogador.ovr[1]);
      expect(F.a(i, 'determinacao')).toBe(4 + (k % 17)); expect(F.traco(i, 'professionalism')).toBe(17); expect(F.pot[i]).toBeGreaterThanOrEqual(F.ovr[i]);
      F.apagar(`ex_${k}`);
    }
  });
});

describe('evolução em 50 épocas', () => {
  it('ninguém passa do potencial nem de ±4 por época; poucos chegam ao potencial; depois dos 64 cai; o carácter conta; determinística', () => {
    const corre = () => {
      const f = new FichasStaff(3), rng = Rng.de(3, 'carreiras'), n = 1500, idade = Array.from({ length: n }, () => rng.int(26, 44)), dif: number[] = [], velhos: number[] = [], auge = new Array(n).fill(0), pot0: number[] = [];
      for (let k = 0; k < n; k++) { const o = 45 + rng.next() * 25; const i = f.criar(`p${k}`, { grupo: GRUPOS_STAFF[k % GRUPOS_STAFF.length], ovr: o, pot: f.potGerado(`p${k}`, o, idade[k], false) }); pot0.push(f.pot[i]); }
      for (let ano = 0; ano < 50; ano++) for (let k = 0; k < n; k++) {
        if (idade[k] >= 72) continue;
        const x: ContextoRevisao = { idade: idade[k]++, desempenho: rng.normal(0, 3), ambiente: 0.05, treinador: k % GRUPOS_STAFF.length === 0, empregado: true };
        const d = f.rever(k, x, EV.janeiro, ano + 0.5, false) + f.rever(k, x, 1 - EV.janeiro, ano, true);
        dif.push(Math.abs(d)); if (x.idade > 64) velhos.push(d);
        if (f.ovr[k] > f.pot[k] || f.pot[k] !== pot0[k]) throw new Error('acima do potencial');
        auge[k] = Math.max(auge[k], f.ovr[k]);
      }
      return { f, dif, velhos, no: auge.filter((o, k) => o >= pot0[k]).length / n };
    };
    const a = corre(), b = corre();
    expect(Array.from(a.f.ovr)).toEqual(Array.from(b.f.ovr));
    expect(Math.max(...a.dif)).toBeLessThanOrEqual(4.15);
    expect(a.dif.filter((d) => d > 3.05).length / a.dif.length).toBeLessThan(0.01);
    expect(a.no).toBeLessThan(0.3);
    expect(media(a.velhos)).toBeLessThan(-0.4);
    console.log(`chegam ao potencial ${(100 * a.no).toFixed(1)}%; depois dos 64: ${media(a.velhos).toFixed(2)} por época`);
  }, 120000);

  it('sem trabalho mais de 12 meses perde; personalidade fraca evolui menos', () => {
    const f = new FichasStaff(5), corre = (pers: number, meses: number) => {
      let s = 0;
      for (let k = 0; k < 300; k++) { const i = f.criar(`z${k}`, { grupo: 'treinador', ovr: 60, pot: 90, atr: ATRIBUTOS_FM.map(() => 10), pers: Array(8).fill(pers) }); f.desemprego[i] = meses; s += f.rever(i, { idade: 38, desempenho: 0, ambiente: 0, treinador: true, empregado: meses === 0 }, 1, 1, true); }
      return s / 300;
    };
    expect(corre(18, 0)).toBeGreaterThan(corre(3, 0) + 0.2);
    expect(corre(10, 0) - corre(10, 14)).toBeGreaterThan(0.3); expect(corre(10, 14)).toBeGreaterThan(corre(10, 30) + 0.2);
  });
});

describe('efeito no jogo', () => {
  it('o mesmo plantel com staff de OVR 90 em vez de 50: vantagem real, dentro do limite de 15%', () => {
    const dia = Math.floor(Date.UTC(2026, 9, 1) / 864e5), dif: number[] = [];
    const por = (c: number, v: number) => {
      const t = w.motor!.treinadores[c], gente = [t.id, ...w.economia!.staff.porClube[c].map((m) => m.id)];
      for (const id of gente) { const i = F.linha(id); F.editar(i, { atr: Object.fromEntries(ATRIBUTOS_FM.map((a) => [a.id, v >= 90 ? 17 : 8])), ovr: v }); }
      for (const m of w.economia!.staff.porClube[c]) sincMembro(w, m);
      sincTreinador(w, t);
      const l = prepararLados(w, c, w.ligas[0].clubes[(w.ligas[0].clubes.indexOf(c) + 1) % 12], dia, Rng.de(1, c))[0];
      // Prompt 31: os atributos do staff entram por `staff` (multiplicadores finais do modo rápido).
      return l.mod + (l.staff!.atq + l.staff!.def) / 2;
    };
    for (const c of w.ligas[0].clubes.slice(0, 12)) {
      const mau = por(c, 50), bom = por(c, 90);
      expect(Math.abs(bom)).toBeLessThanOrEqual(MODIFICADORES.limite_total + 1e-9);
      dif.push(bom - mau);
    }
    console.log(`vantagem média do staff 90 sobre o 50: ${(100 * media(dif)).toFixed(1)}%`);
    expect(media(dif)).toBeGreaterThan(0.02); expect(media(dif)).toBeLessThan(0.15);
  });
  it('os 7 atributos do treinador saem dos 22 (1–20)', () => {
    for (const t of w.motor!.treinadores) for (const a of ATRIBUTOS_TREINADOR) { expect(t.atributos[a]).toBeGreaterThanOrEqual(1); expect(t.atributos[a]).toBeLessThanOrEqual(20); }
  });
});

describe.skipIf(!COM_FM27)('dados reais (modo fm27)', () => {
  it('âncora: OVR inicial = CA convertido (±1), menos os da tabela do topo, que a respeitam', async () => {
    const v = await mundo(), f = v.fichas;
    let n = 0;
    for (const [, i] of f.todas()) {
      if (!f.uid[i]) continue;
      const p = fichasFm().get(f.uid[i])!, t = topoDe(p.uid); n++;
      if (t) { expect([f.ovr[i], f.pot[i]]).toEqual([t.ovr, t.pot]); continue; }
      if (Math.abs(f.ovr[i] - ovrDoCa(p.ca)) > 1 && f.grupo[i] === f.grupo0[i]) throw new Error(`${p.uid}: ${f.ovr[i]} vs ${ovrDoCa(p.ca)}`);
    }
    expect(n).toBeGreaterThan(20000);
  }, 60000);
  it('distribuição do save: mediana ~60, p90 ~75, p99 ~84; topo raro; ligas na ordem certa', () => {
    const o = [...fichasFm().values()].map((p) => Math.round(ovrDoCa(p.ca)));
    expect(Math.abs(pct(o, 0.5) - 60)).toBeLessThanOrEqual(1); expect(Math.abs(pct(o, 0.9) - 75)).toBeLessThanOrEqual(1); expect(Math.abs(pct(o, 0.99) - 84)).toBeLessThanOrEqual(1);
    const n90 = o.filter((x) => x >= 90).length; expect(n90).toBeGreaterThan(18); expect(n90).toBeLessThan(36);
    const f = (id: string) => media(w.ligaPorId(id).clubes.map((c) => F.ovrDe(w.motor!.treinadores[c].id)));
    for (const [id, x] of [['ENG1', 83], ['ESP1', 80], ['ITA1', 80], ['GER1', 77], ['FRA1', 76], ['ENG4', 62]] as const) expect(Math.abs(f(id) - x), id).toBeLessThanOrEqual(2.5);
  }, 60000);
});
