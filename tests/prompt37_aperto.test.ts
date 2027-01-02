// Prompt 37, secção 8: os clubes da IA olham para as contas do ano antes de faltar o dinheiro (src/economia/aperto37.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { APERTO37 as K } from '../src/config/custos37.ts';
import { IA_MERCADO as IA } from '../src/config/negociacao.ts';
import { actualizarAperto, aperto, reservaDefice, saudePlano } from '../src/economia/aperto37.ts';
import { precoPedido } from '../src/mercado/valor.ts';
import { folgaFinanciamento } from '../src/club/financas.ts';
import type { World } from '../src/engine/world.ts';

let w: World, c = -1;
beforeAll(async () => {
  w = await mundo();
  const e = w.economia!;
  // Um clube saudável e com pouco crédito além da caixa.
  c = w.clubes.findIndex((_, i) => w.liga[i] >= 0 && e.clubes.saude[i] === 0 && folgaFinanciamento(e, i) < 0.3 * e.clubes.receitaPrevista[i] && w.mercado!.plantel(i).length > 20);
}, 60000);

describe('prompt 37: a IA antecipa a falta de dinheiro', () => {
  it('com as contas fechadas não há aperto; com um défice grande e pouca caixa há, e a IA planeia como se já estivesse em crise', () => {
    const e = w.economia!, s = e.clubes, folha = s.folha[c], caixa = s.caixa[c], R = s.receitaPrevista[c];
    s.folha[c] = 0; s.caixa[c] = R; actualizarAperto(e, c);
    expect(aperto(e, c)).toBe(0); expect(reservaDefice(e, c)).toBe(0); expect(saudePlano(e, c)).toBe(s.saude[c]);
    s.folha[c] = 1.5 * R; s.caixa[c] = 0.01 * R; actualizarAperto(e, c);
    expect(folgaFinanciamento(e, c)).toBeLessThan(R);
    expect(aperto(e, c)).toBe(2);
    expect(reservaDefice(e, c)).toBeGreaterThan(0.5 * R);
    expect(saudePlano(e, c)).toBe(K.saude[2]); expect(IA.prudencia_saude[saudePlano(e, c)]).toBe(0);
    // A saúde verdadeira, a das sanções, não muda.
    expect(s.saude[c]).toBe(0);
    s.folha[c] = folha; s.caixa[c] = caixa; actualizarAperto(e, c);
  });

  it('quem tem o dinheiro a acabar pede menos pelos jogadores que pôs à venda', () => {
    const e = w.economia!, s = e.clubes, m = w.mercado!, j = m.plantel(c)[12], d = w.clubes.findIndex((_, i) => i !== c && w.liga[i] >= 0), dia = m.hoje || 20636;
    const folha = s.folha[c], caixa = s.caixa[c], lis = m.contratos.listado[j];
    m.contratos.listado[j] = 1; s.caixa[c] = 3 * s.receitaPrevista[c]; s.folha[c] = 0; actualizarAperto(e, c);
    const antes = precoPedido(w, m, j, d, dia).preco;
    s.folha[c] = 1.5 * s.receitaPrevista[c]; s.caixa[c] = 0; actualizarAperto(e, c);
    expect(precoPedido(w, m, j, d, dia).preco).toBeLessThan(antes);
    s.folha[c] = folha; s.caixa[c] = caixa; m.contratos.listado[j] = lis; actualizarAperto(e, c);
  });

  it('o clube do utilizador nunca é tocado', () => {
    const e = w.economia!, s = e.clubes, folha = s.folha[c], motor = w.motor as unknown as { clubeUtilizador?: number };
    expect(motor).toBeTruthy();
    const u = motor.clubeUtilizador;
    motor.clubeUtilizador = c; s.folha[c] = 2 * s.receitaPrevista[c]; actualizarAperto(e, c);
    expect(aperto(e, c)).toBe(0); expect(reservaDefice(e, c)).toBe(0); expect(saudePlano(e, c)).toBe(s.saude[c]);
    motor.clubeUtilizador = u; s.folha[c] = folha; actualizarAperto(e, c);
  });
});
