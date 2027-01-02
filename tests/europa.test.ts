// 02/01/2027 (pedido do utilizador): desempenho europeu conforme a liga, estrelas que sobem para as cinco principais, rivais, e ecrãs pequenos.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ritmoLigas, saoRivais } from '../src/match/rapido.ts';
import { correcaoDeriva } from '../src/players/deriva.ts';
import { estatutoClube } from '../src/club/estatuto.ts';
import { pontuarProposta } from '../src/mercado/decisaoJogador.ts';
import { montra } from '../src/mercado/montra.ts';
import { CONHECIMENTO } from '../src/config/scouting.ts';
import { RIVAL_DIRECTO } from '../src/config/negociacao.ts';
import { naoVende } from '../src/mercado/bomSenso.ts';
import { RITMO_LIGAS } from '../src/config/simulacao.ts';
import { ESTATUTO } from '../src/config/atractividade.ts';

describe('provas europeias e mercado', () => {
  it('com dados reais não há bónus de força pela reputação, nem numa gravação antiga que o traga', async () => {
    const w = await mundo(2026); w.motor!.correcao[0] = 6;
    w.fonte = 'gerado'; expect(correcaoDeriva(w, 0)).toBe(6);
    w.fonte = 'fm27'; expect(correcaoDeriva(w, 0)).toBe(0);
  }, 60000);
  it('ritmo das ligas: só pesa entre países e com ligas bem diferentes, e nunca passa do máximo', async () => {
    const w = await mundo(2026), de = (id: string) => w.ligaPorId(id).clubes[0], f = (id: string) => w.ligaPorId(id).regras.forca_desportiva;
    expect(ritmoLigas(w, w.ligaPorId('POR1').clubes[1], de('POR1'))).toBe(1);
    expect(ritmoLigas(w, de('ENG1'), de('POR1'))).toBe(1);
    const ligas = w.ligas.filter((l) => /1$/.test(l.regras.id) && l.regras.id !== 'ENG1');
    for (const l of ligas) {
      const r = ritmoLigas(w, l.clubes[0], de('ENG1')), d = f('ENG1') - l.regras.forca_desportiva - RITMO_LIGAS.folga;
      expect(r).toBeCloseTo(d > 0 ? 1 - Math.min(RITMO_LIGAS.maximo, (RITMO_LIGAS.por_10 * d) / 10) : 1, 9);
    }
    // Um grande português perde pouco; não é impossível ir longe.
    expect(ritmoLigas(w, de('POR1'), de('ENG1'))).toBeGreaterThan(0.95);
  }, 60000);
  it('estatuto: sair de um grande de fora para um bom clube das cinco ligas é subir', async () => {
    const w = await mundo(2026), sim = new Simulador(w), st = w.jogadores!, por = w.ligaPorId('POR1').clubes.reduce((a, b) => (w.reputacao[b] > w.reputacao[a] ? b : a)), ing = w.ligaPorId('ENG1').clubes[0];
    w.reputacao[por] = 88; w.reputacao[ing] = 82;
    expect(estatutoClube(w, ing)).toBe(82); expect(estatutoClube(w, por)).toBeLessThan(82); expect(estatutoClube(w, por)).toBeGreaterThanOrEqual(88 - ESTATUTO.maximo);
    const j = [...w.plantel[por]].sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0], p = (c: number) => pontuarProposta(w, w.mercado!, j, { clube: c, salario: st.salario[j], minutos: 0.7 }, sim.segunda).parcelas;
    expect(p(ing).prestigio).toBeGreaterThan(0); expect(p(ing).descida).toBe(0);
  }, 60000);
  it('montra: só figuras até à idade limite, de clubes fortes de fora das cinco ligas', async () => {
    const w = await mundo(2026), sim = new Simulador(w), st = w.jogadores!, M = CONHECIMENTO.montra, dia = sim.segunda, l = montra(w, dia), por = new Map<number, number>();
    expect(l.length).toBeGreaterThan(0); expect(montra(w, dia)).toBe(l);
    for (const j of l) { const c = st.clube[j]; por.set(c, (por.get(c) ?? 0) + 1); expect(w.reputacao[c]).toBeGreaterThanOrEqual(M.reputacao); expect(w.ligas[w.liga[c]].regras.forca_desportiva).toBeLessThan(ESTATUTO.liga); expect(st.idade(j, dia)).toBeLessThanOrEqual(M.idade); }
    expect(Math.max(...por.values())).toBeLessThanOrEqual(M.por_clube);
  }, 60000);
  it('nem em crise um clube vende uma figura ao rival; a outro clube vende', async () => {
    const w = await mundo(2026), sim = new Simulador(w), st = w.jogadores!, m = w.mercado!, dia = sim.segunda;
    let a = -1, b = -1;
    for (let c = 0; c < w.clubes.length && a < 0; c++) if (w.liga[c] >= 0) for (const r of w.clubes[c].rivais) { const k = w.idxOu(r); if (k >= 0 && w.liga[k] >= 0 && saoRivais(w, c, k)) { a = c; b = k; break; } }
    const outro = w.clubes.findIndex((_, c) => c !== a && w.liga[c] >= 0 && !saoRivais(w, a, c));
    w.economia!.clubes.saude[a] = 3;
    const top = w.plantel[a].filter((j) => st.clube[j] === a).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(0, RIVAL_DIRECTO.top);
    for (const j of top) {
      for (const l of [0, 3]) { m.contratos.listado[j] = l; expect(naoVende(w, m, j, b, dia)).toContain('rival'); expect(naoVende(w, m, j, outro, dia)).toBeNull(); }
    }
  }, 60000);
});

describe('ecrãs pequenos', () => {
  it('todas as tabelas estão dentro de um bloco que cabe no ecrã e que existe no CSS', () => {
    const dir = new URL('../src/ui/', import.meta.url).pathname, css = readFileSync(`${dir}estilo.css`, 'utf8'), blocos = new Set<string>();
    for (const f of readdirSync(dir)) if (f.endsWith('.ts')) for (const m of readFileSync(dir + f, 'utf8').matchAll(/class="([\w -]+)"[^<>]*>\s*<table/g)) m[1].split(' ').filter((c) => /^tab/.test(c)).forEach((c) => blocos.add(c));
    expect(blocos.size).toBeGreaterThan(1);
    for (const c of blocos) expect(css, c).toMatch(new RegExp(`\\.${c}[ ,{][^}]*(overflow-x: ?auto|\\{[^}]*overflow-x: ?auto)`));
  });
});
