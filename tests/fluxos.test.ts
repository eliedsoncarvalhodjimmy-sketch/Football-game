// Prompt 18, Bloco 3: atractividade (Champions > Liga Europa > Conference; região) e fluxos de transferências (5 épocas).
// Testes de comportamento, não regras: os fluxos emergem da atractividade e da riqueza dos compradores. As metas foram
// fixadas com o utilizador na Paragem D (METAS_FLUXOS, DECISIONS 285).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ATRACTIVIDADE as A, METAS_FLUXOS as MF } from '../src/config/atractividade.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { europeia, regiaoClube, type Regiao } from '../src/mercado/atractividade.ts';
import { pontuarProposta } from '../src/mercado/decisaoJogador.ts';

let w: World;
type Mov = { de: Regiao; para: Regiao; idade: number; ovr: number; pot: number; pacote: string };
const movs: Mov[] = [];
const pedidos: Record<string, [number, number]> = { perdeu: [0, 0], manteve: [0, 0] };
beforeAll(async () => {
  w = await mundo();
  const sim = new Simulador(w), m = w.mercado!, st = w.jogadores!;
  const grupos = [...sim.temporadas.keys()];
  let r0 = 0, outubro = -1;
  while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < 5)) {
    sim.simularSemana();
    for (; r0 < m.registo.length; r0++) {
      const r = m.registo[r0];
      if (r.tipo === 'emprestimo' || r.de < 0 || r.para < 0) continue;
      movs.push({ de: regiaoClube(w, r.de), para: regiaoClube(w, r.para), idade: r.idade, ovr: r.ovr, pot: st.pot[r.jogador], pacote: w.liga[r.para] >= 0 ? w.ligas[w.liga[r.para]].pacote : '' });
    }
    // Em cada Outubro: pedidos de saída dos 5 melhores de cada clube da 1.ª divisão, por evolução do peso continental.
    const dt = new Date(sim.segunda * 864e5);
    if (dt.getUTCMonth() === 9 && outubro !== dt.getUTCFullYear()) {
      outubro = dt.getUTCFullYear();
      const at = m.atractividade;
      for (let c = 0; c < w.clubes.length; c++) {
        if (w.liga[c] < 0 || w.ligas[w.liga[c]].regras.nivel !== 1) continue;
        const a = at.abril[c], b = at.europa[c];
        const g = a - b >= A.perda_europa_queda ? 'perdeu' : a >= 0.8 && b >= 0.8 ? 'manteve' : '';
        if (!g) continue;
        const top = m.plantel(c).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(0, 5);
        pedidos[g][0] += top.length; pedidos[g][1] += top.filter((x) => m.contratos.listado[x] === 2).length;
      }
    }
  }
}, 1_800_000);

describe('atractividade (Prompt 18, Bloco 3)', () => {
  it('Champions acima da Liga Europa, e esta acima da Conference; os jovens pesam mais a Europa do que os veteranos', () => {
    const c = A.competicao;
    expect(c.UCL).toBeGreaterThan(c.UEL);
    expect(c.UEL).toBeGreaterThan(c.UECL);
    const at = w.mercado!.atractividade;
    expect(at.factorEuropa(19, 12)).toBeGreaterThan(at.factorEuropa(27, 12));
    expect(at.factorEuropa(27, 12)).toBeGreaterThan(at.factorEuropa(33, 12));
    expect(at.factorEuropa(24, 16)).toBeGreaterThan(at.factorEuropa(24, 6));
  });

  it('o mesmo salário num clube com Champions pontua mais do que num sem Europa (o prestígio compensa salário)', () => {
    const m = w.mercado!, st = w.jogadores!, at = m.atractividade, dia = w.mercado!['hoje'] as number;
    at.actualizar(dia);
    const n = w.clubes.length;
    const com = [...Array(n).keys()].filter((c) => w.liga[c] >= 0 && at.europa[c] >= 0.8);
    const sem = [...Array(n).keys()].filter((c) => w.liga[c] >= 0 && at.europa[c] === 0 && europeia(at.regiao[c]));
    expect(com.length).toBeGreaterThan(5);
    const j = [...Array(st.n).keys()].find((x) => st.clube[x] >= 0 && st.idade(x, dia) >= 22 && st.idade(x, dia) <= 26 && europeia(at.regiao[st.clube[x]]) && at.europa[st.clube[x]] === 0)!;
    expect(j).toBeDefined();
    const p = (c: number) => pontuarProposta(w, m, j, { clube: c, salario: st.salario[j] * 1.2, minutos: 0.6 }, dia).parcelas;
    expect(p(com[0]).europa).toBeGreaterThan(0);
    expect(p(sem[0]).europa).toBe(0);
  });
});

describe('fluxos de transferências (5 épocas, metas da Paragem D)', () => {
  const sai = (f: (x: Mov) => boolean) => movs.filter((x) => x.de !== x.para && f(x));
  const fr = (xs: Mov[], f: (x: Mov) => boolean) => xs.filter(f).length / xs.length;
  it('jovens da América do Sul e jovens de potencial de fora da Europa vão sobretudo para a Europa', () => {
    const sul = sai((x) => x.de === 'sul_america' && x.idade <= 23);
    expect(sul.length).toBeGreaterThan(20);
    expect(fr(sul, (x) => europeia(x.para))).toBeGreaterThanOrEqual(MF.sul_jovens_europa);
    const j = sai((x) => !europeia(x.de) && x.idade <= 23 && x.pot >= A.relevante_pot);
    expect(j.length).toBeGreaterThan(15);
    expect(fr(j, (x) => europeia(x.para))).toBeGreaterThanOrEqual(MF.potencial_europa);
  });

  it('transferências intercontinentais: a Europa é o destino principal', () => {
    const inter = movs.filter((x) => europeia(x.de) !== europeia(x.para) || (!europeia(x.de) && x.de !== x.para));
    expect(fr(inter, (x) => europeia(x.para))).toBeGreaterThanOrEqual(MF.intercontinental_europa);
  });

  it('da Europa para fora saem sobretudo veteranos (entre os relevantes); jovens quase nunca; estrelas não', () => {
    const s = sai((x) => europeia(x.de) && !europeia(x.para) && x.ovr >= A.relevante_ovr);
    expect(s.length).toBeGreaterThan(10);
    expect(fr(s, (x) => x.idade >= 28)).toBeGreaterThanOrEqual(MF.saida_veteranos[DATA_SOURCE] ?? MF.saida_veteranos.gerado);
    expect(fr(s, (x) => x.idade <= 21)).toBeLessThan(0.15);
    expect(s.filter((x) => x.ovr >= 84 && x.idade <= 29).length).toBeLessThanOrEqual(MF.estrelas_max);
  });

  it('perder a Europa faz os melhores pedir para sair mais do que manter a Champions', () => {
    const t = (g: string) => pedidos[g][1] / Math.max(1, pedidos[g][0]);
    expect(pedidos.perdeu[0]).toBeGreaterThan(30);
    expect(t('perdeu')).toBeGreaterThanOrEqual(MF.perda_vs_manteve * t('manteve'));
  });

  it('veteranos que deixam a Europa vão para a MLS, Ásia, Golfo ou América do Sul', () => {
    const v = sai((x) => europeia(x.de) && !europeia(x.para) && x.idade >= 31);
    expect(v.length).toBeGreaterThan(5);
    expect(new Set(v.map((x) => x.para)).size).toBeGreaterThanOrEqual(2);
  });

  it('as ligas pequenas e médias vendem aos topos e a Premier League compra de várias regiões', () => {
    const sobe = movs.filter((x) => (x.de === 'trampolim' || x.de === 'europa') && x.para === 'topo5').length;
    const desce = movs.filter((x) => x.de === 'topo5' && (x.para === 'trampolim' || x.para === 'europa')).length;
    expect(sobe).toBeGreaterThan(desce);
    expect(new Set(movs.filter((x) => x.pacote === 'eng').map((x) => x.de)).size).toBeGreaterThanOrEqual(4);
  });
});
