// 18/12/2026: arquivo da pré-temporada a 1 de Agosto e eliminação 45 dias depois; o treinador testa todo o plantel e
// chama 10–12 jovens; injecções com orçamento de transferências e empréstimos do Presidente fora da insolvência.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { GABINETE } from '../src/config/gabinete.ts';
import { PRETEMPORADA } from '../src/config/pretemporada.ts';
import { arquivoPretemporada } from '../src/gabinete/gabinete.ts';
import { vistaPretemporada } from '../src/jogo/vistaGabinete.ts';
import { racioDivida } from '../src/club/financas.ts';
import { dividaPresidente, mesesPorPrestacao } from '../src/economia/carteira.ts';

async function sessao() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  return a;
}

describe('Presidente: arquivo, pré-temporada e carteira', () => {
  it('pré-temporada arquivada a 1 de Agosto; arquivadas eliminadas 45 dias depois', async () => {
    const a = await sessao();
    const w = a.w!, g = w.gabinete!;
    const ago = Date.UTC(2026, 7, 1) / 864e5;
    expect(arquivoPretemporada(ago - 20)).toBe(ago);
    expect(arquivoPretemporada(ago)).toBe(ago);
    expect(arquivoPretemporada(ago + 1)).toBe(Date.UTC(2027, 7, 1) / 864e5);
    const pre = g.pôr({ dia: ago - 20, autor: 'treinador', tipo: 'pretemporada', titulo: 'x', linhas: [] });
    const outra = g.pôr({ dia: ago - 20, autor: 'treinador', tipo: 'alertas', titulo: 'y', linhas: [] });
    const mao = g.pôr({ dia: ago - 30, autor: 'treinador', tipo: 'alertas', titulo: 'z', linhas: [] });
    const m = (id: number) => g.mensagens.find((x) => x.id === id);
    g.arrumar([mao], 'arquivar', ago - 25);
    expect(g.arquivada(m(pre)!, ago - 1)).toBe(false);
    expect(g.arquivada(m(pre)!, ago)).toBe(true);
    expect(g.arquivada(m(outra)!, ago)).toBe(false);
    expect(g.arquivadaEm(m(outra)!)).toBe(ago - 20 + GABINETE.arquivar_apos_dias + 1);
    expect(g.arquivadaEm(m(mao)!)).toBe(ago - 25);
    // 45 dias depois do arquivamento saem sozinhas.
    g.dia(ago - 25 + GABINETE.eliminar_arquivadas_dias - 1, [], undefined);
    expect(m(mao)).toBeTruthy();
    g.dia(ago - 25 + GABINETE.eliminar_arquivadas_dias, [], undefined);
    expect(m(mao)).toBeUndefined();
    expect(m(pre)).toBeTruthy();
    g.dia(ago + GABINETE.eliminar_arquivadas_dias, [], undefined);
    expect(m(pre)).toBeUndefined();
    // A reunião de pré-temporada deixa de aparecer a 1 de Agosto.
    const p = w.pretemporada!.plano(w.pretemporada!.t!.ano)!;
    const fim = arquivoPretemporada(p.aberto);
    expect(vistaPretemporada(w, a.clube, fim - 1).existe).toBe(true);
    expect(vistaPretemporada(w, a.clube, fim).existe).toBe(false);
  }, 600_000);

  it('na pré-temporada joga todo o plantel principal e 10 a 12 jovens', async () => {
    const a = await sessao();
    const w = a.w!, pt = w.pretemporada!, st = w.jogadores!;
    const v = a.vista({ ecra: 'reunioes' });
    if (v.ecra !== 'reunioes') throw new Error();
    expect(v.dados.pre.falaTreinador.some((x) => /testar todo o plantel/.test(x))).toBe(true);
    const conv = pt.convocados(a.hoje);
    expect(conv.length).toBeGreaterThanOrEqual(Math.min(PRETEMPORADA.jovens.minimo, w.academia!.jovens(a.clube).length));
    expect(conv.length).toBeLessThanOrEqual(PRETEMPORADA.jovens.maximo);
    const p = pt.plano(pt.t!.ano)!;
    for (let k = 0; k < 10 && !p.relatorio; k++) a.avancar();
    expect(p.relatorio).toBeTruthy();
    const jogaram = new Set(p.notas.keys());
    const disponiveis = p.plantelInicial.filter((j) => st.clube[j] === a.clube && st.indisponivelAte[j] <= p.aberto);
    expect(disponiveis.filter((j) => !jogaram.has(j))).toEqual([]);
    const jovens = [...jogaram].filter((j) => w.academia!.escalao[j] !== 0 && !p.plantelInicial.includes(j));
    expect(jovens.length).toBeGreaterThanOrEqual(Math.min(PRETEMPORADA.jovens.minimo, conv.length));
    expect(jovens.length).toBeLessThanOrEqual(PRETEMPORADA.jovens.maximo);
  }, 900_000);

  it('empréstimo do Presidente: prazo ou prestação, soma ao orçamento e fica fora do rácio da dívida', async () => {
    const a = await sessao();
    const e = a.w!.economia!, s = e.clubes, c = a.clube;
    e.carteira!.mover(a.hoje, 'abertura', 50e6, 'teste');
    const orc0 = s.orcTransferencias[c], r0 = racioDivida(e, c), div0 = s.divida(c);
    await a.comando({ tipo: 'carteira', accao: 'emprestar', valor: 10e6, prestacao: 400e3, orcamento: true });
    const k = e.dividas.de(c).find((x) => x.origem === 'carteira')!;
    expect(k.meses).toBe(mesesPorPrestacao(10e6, 0, 400e3));
    expect(k.meses).toBe(25);
    expect(s.orcTransferencias[c]).toBe(orc0 + 10e6);
    expect(s.divida(c)).toBeCloseTo(div0 + 10e6, 0);
    expect(dividaPresidente(e, c)).toBeCloseTo(10e6, 0);
    // A caixa sobe 10 M€: o rácio não pode subir por causa do empréstimo.
    expect(racioDivida(e, c)).toBeLessThanOrEqual(r0 + 1e-9);
    await a.comando({ tipo: 'prazoPresidente', contrato: k.id, meses: 50 });
    expect(k.meses).toBe(50);
    expect(k.prestacao).toBeCloseTo(k.capital / 50, 0);
    await a.comando({ tipo: 'carteira', accao: 'doar', valor: 1e6, orcamento: true });
    expect(s.orcTransferencias[c]).toBe(orc0 + 11e6);
    expect(mesesPorPrestacao(1e6, 0.01, 5e3)).toBeNull();
  }, 600_000);
});
