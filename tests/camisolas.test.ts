// Vendas de camisolas (17/12/2026): ordem de grandeza pela massa de adeptos, sazonalidade, contratação estrela,
// economia igual em média e relatório mensal do director comercial com o top 5.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { VendasCamisolas, unidadesAno, precoCamisola, receitaMediaAno } from '../src/economia/camisolas.ts';
import { Gabinete } from '../src/gabinete/gabinete.ts';
import { vistaFinancas } from '../src/jogo/vistasA4.ts';
import { temImportacaoFm27 } from '../src/data/fonteNode.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';

let w: World, c: number, segunda: number;
const maior = (l: string) => { const s = w.economia!.clubes; return w.ligaPorId(l).clubes.slice().sort((a, b) => s.adeptos[b] - s.adeptos[a])[0]; };
const inicioJulho = (d: number) => { const x = new Date(d * 864e5); const a = x.getUTCMonth() >= 6 ? x.getUTCFullYear() + 1 : x.getUTCFullYear(); return Date.UTC(a, 6, 1) / 864e5; };

beforeAll(async () => {
  w = await mundo();
  c = maior('POR1');
  w.motor!.definirClubeUtilizador(c);
  segunda = inicioJulho(new Simulador(w).segunda);
}, 120000);

function ano(v: VistaCam, clube: number, d0: number) {
  let rec = 0;
  for (let k = 0; k < 52; k++) rec += v.semana(w, clube, d0 + 7 * k);
  return rec;
}
type VistaCam = VendasCamisolas;

describe('camisolas', () => {
  it.skipIf(!(temImportacaoFm27() && DATA_SOURCE === 'fm27'))('ordem de grandeza (fm27) pela massa de adeptos e pela riqueza; preço da liga', () => {
    const big = unidadesAno(w, maior('ENG1')), por = unidadesAno(w, c), afr = unidadesAno(w, maior('AFR1'));
    console.log(`ENG1 ${Math.round(big)} · POR1 ${Math.round(por)} · AFR1 ${Math.round(afr)} · preços ${precoCamisola(w, maior('ENG1'))}/${precoCamisola(w, c)}/${precoCamisola(w, maior('AFR1'))} €`);
    expect(big).toBeGreaterThan(1e6); expect(big).toBeLessThan(4e6);
    expect(por).toBeGreaterThan(1e5); expect(por).toBeLessThan(6e5);
    const pequeno = w.ligaPorId('POR1').clubes.slice().sort((a, b) => w.economia!.clubes.adeptos[a] - w.economia!.clubes.adeptos[b])[0];
    expect(unidadesAno(w, pequeno)).toBeLessThan(2e4);
    expect(precoCamisola(w, maior('ENG1'))).toBeGreaterThan(precoCamisola(w, maior('AFR1')));
  });

  it('uma época: total perto da média, dezembro e agosto acima de junho, receita igual em média, top 5', () => {
    const v = new VendasCamisolas();
    const rec = ano(v, c, segunda);
    expect(v.unidades / unidadesAno(w, c)).toBeGreaterThan(0.8);
    expect(v.unidades / unidadesAno(w, c)).toBeLessThan(1.2);
    expect(rec / receitaMediaAno(w, c)).toBeGreaterThan(0.8);
    expect(rec / receitaMediaAno(w, c)).toBeLessThan(1.2);
    const u = (m: number) => v.meses.find((x) => x.mes === m)!.unidades;
    expect(u(11)).toBeGreaterThan(u(5) * 2.5);
    expect(u(7)).toBeGreaterThan(u(5) * 2.5);
    expect(v.top()).toHaveLength(5);
    expect(v.semNome).toBeGreaterThan(0.15 * v.unidades);
  });

  it('contratação estrela: vendas a mais e entra no top', () => {
    const st = w.jogadores!, m = w.mercado!;
    const base = new VendasCamisolas();
    const r0 = base.semana(w, c, segunda + 70);
    const origem = maior('ENG1');
    const estrela = w.plantel[origem].filter((j) => st.clube[j] === origem).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
    (m as unknown as { mover(j: number, de: number, para: number, dia: number): void }).mover(estrela, origem, c, segunda + 63);
    const v = new VendasCamisolas();
    const r1 = v.semana(w, c, segunda + 70);
    expect(r1).toBeGreaterThan(r0 * 1.2);
    expect(v.top(1)[0][0]).toBe(estrela);
  });

  it('o director comercial manda o relatório do mês com o top 5; Finanças mostra a época', () => {
    const e = w.economia!;
    e.camisolas = new VendasCamisolas();
    for (let k = 0; k < 6; k++) e.camisolas.semana(w, c, segunda + 7 * k);
    const g = new Gabinete(w, c);
    g.camisolas(Date.UTC(new Date(segunda * 864e5).getUTCFullYear(), 7, 3) / 864e5);
    const msg = g.mensagens.at(-1)!;
    expect(msg).toMatchObject({ autor: 'comercial', tipo: 'camisolas' });
    expect(msg.linhas[0]).toMatch(/em julho vendemos [\d\s ]+ camisolas a \d+ €/);
    expect(msg.jogadores).toHaveLength(5);
    const f = vistaFinancas(w, c, segunda + 42, '2027/28');
    expect(f.camisolas!.unidades).toBe(e.camisolas.unidades);
    expect(f.camisolas!.top).toHaveLength(5);
  });
});
