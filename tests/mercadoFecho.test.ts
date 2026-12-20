// Prompt 6 (fecho, pedido do utilizador): titulares dos gigantes ficam (preço e recusa do jogador), poder de compra pelo
// clube (não pela liga), limite tipo PSR com amortização, e receitas provisórias dos gigantes de fora de Inglaterra.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import { diaInicioMundo, type World } from '../src/engine/world.ts';
import { GIGANTES } from '../src/config/negociacao.ts';
import { PRECO } from '../src/config/valor.ts';
import { pontuarProposta } from '../src/mercado/decisaoJogador.ts';
import { valorMercado, tectoCaro } from '../src/mercado/valor.ts';
import { Rng } from '../src/core/rng.ts';
import type { Mercado, Negocio } from '../src/mercado/mercado.ts';

let w: World, m: Mercado;
const dia = diaInicioMundo() + 5;
const gigante = (id: string) => [...w.ligaPorId(id).clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0];
beforeAll(async () => { w = await mundo(); m = w.mercado!; }, 60000);

describe('mercado, fecho do Prompt 6', () => {
  it('receitas (Prompt 20, Bloco 1): os clubes ligados às âncoras de Real Madrid, Barcelona, Bayern e PSG ficam a ±10% da âncora', () => {
    const e = w.economia!, s = e.clubes;
    for (const nome of ['Real Madrid', 'Barcelona', 'Bayern', 'PSG']) {
      const lg = e.ligacoes.find((x) => x.ancora.clube_id === nome)!;
      expect(lg.clube).not.toBeNull();
      const a = lg.ancora.receita_recorrente_eur;
      const modelo = s.receitaPrevista[lg.clube!] + (a - e.alvoReceita.get(lg.clube!)!);
      expect(Math.abs(modelo / a - 1)).toBeLessThanOrEqual(0.1);
    }
    // O poder de compra vem do clube: o gigante espanhol está no mesmo escalão do maior inglês (ou acima).
    expect(m.poderCompra(gigante('ESP1')).tecto).toBeGreaterThanOrEqual(m.poderCompra(gigante('ENG1')).tecto);
  });

  it('titular de um gigante: o clube só o vende muito acima do valor; o jogador recusa descer de reputação', () => {
    const st = w.jogadores!, c = gigante('ESP1');
    const p = m.planos.calcular(c, dia);
    // Titular de campo (com os dados do FM27 o gigante pode ter só 2 GR no plantel e não vender o titular por isso).
    const j = [...p.lugar.entries()].find(([, l]) => l.titular && l.pos !== 'GR')![0];
    const pequeno = [...w.ligaPorId('POR1').clubes].sort((a, b) => w.reputacao[a] - w.reputacao[b])[0];
    expect(w.reputacao[c] - w.reputacao[pequeno]).toBeGreaterThanOrEqual(GIGANTES.descida.diferenca);
    // (a) Preço: oferta igual ao valor, o vendedor pede ≥ multiplo × o valor.
    const valor = valorMercado(w, j, dia, w.economia!.inflacao);
    const n: Negocio = { id: 7e6, tipo: 'transferencia', jogador: j, vendedor: c, comprador: pequeno, estado: 'oferta', oferta: valor, pedido: 0, maximo: valor, salario: 0, estatuto: 'rotacao', dia, inicio: dia, rondas: [], interesseVisto: true }; // só o preço (o interesse do jogador: interesseVenda.test)
    m.negocios.push(n);
    m.ronda(n, Rng.de(1, 'gigante', n.id));
    const mult = 1 + (GIGANTES.multiplo_max - 1) * Math.min(1, (w.reputacao[c] - GIGANTES.reputacao_min) / (GIGANTES.reputacao_max - GIGANTES.reputacao_min));
    // (O limite dos negócios caros, PRECO.caro, também se aplica: com os valores do Prompt 25 o titular pode passar dele.)
    expect(n.pedido).toBeGreaterThanOrEqual(tectoCaro(valor, Math.min(PRECO.preco_maximo, Math.round(valor * mult / 10000) * 10000)) - 10000);
    m.negocios = m.negocios.filter((x) => x !== n);
    // (b) O jogador: a proposta de um clube muito mais pequeno leva a penalização de descida; com salário enorme não.
    const sal = st.salario[j];
    const r1 = pontuarProposta(w, m, j, { clube: pequeno, salario: sal * 1.2, minutos: 1 }, dia);
    expect(r1.parcelas.descida).toBeLessThan(0);
    const r2 = pontuarProposta(w, m, j, { clube: pequeno, salario: sal * GIGANTES.descida.salario_enorme, minutos: 1 }, dia);
    expect(r2.parcelas.descida).toBe(0);
  });

  it('limite tipo PSR: o custo do plantel soma salários e a amortização das transferências (preço ÷ anos de contrato)', () => {
    const st = w.jogadores!, c = gigante('ENG1');
    const j = m.plantel(c)[0];
    const antes = m.custoPlantel(c, dia);
    m.contratos.amortAnual[j] = 20e6; m.contratos.amortAte[j] = dia + 365;
    expect(m.custoPlantel(c, dia)).toBeCloseTo(antes + 20e6, -3);
    expect(m.custoPlantel(c, dia + 400)).toBeCloseTo(antes, -3);
    m.contratos.amortAnual[j] = 0; m.contratos.amortAte[j] = 0;
    void st;
  });
});
