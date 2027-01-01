import { fontePacotes } from '../src/data/fonteNode.ts';
// Negociações do utilizador (18/12/2026): a troca sai no fecho do acordo (e volta se o negócio cair); o clube recusa
// trocas que não lhe interessam e pode pedir um jogador, venda futura ou mais à vista; o agente, depois do primeiro
// ajuste de salário, pede outras coisas (prémio, bónus, cláusula) ou mantém a posição; despromover com 25 no plantel.
import { describe, expect, it } from 'vitest';
import { DECISAO } from '../src/config/decisaoJogador.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { NEG_CLUBE, NEG_JOGADOR } from '../src/config/negociacaoUtilizador.ts';
import { avaliarClube, avaliarJogador, faltasJogador } from '../src/mercado/mercadoUtilizador.ts';
import { vistaNegociacao } from '../src/jogo/vistasA3.ts';
import { vistaJogador } from '../src/jogo/vistas.ts';
import { htmlNegociacao, rascunhoInicial } from '../src/ui/ecrasA3.ts';
import { ESC } from '../src/academia/academia.ts';
import { ateJulho } from './helpers.ts';

async function sessao() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  ateJulho(a);
  a.w!.economia!.clubes.caixa[a.clube] = 5e8;
  return a;
}

describe('negociações: troca e contra-propostas (18/12/2026)', () => {
  it('regras puras: exigências do clube e do agente', () => {
    expect(NEG_CLUBE.parcelas.length).toBe(5);
    expect(Math.max(...NEG_CLUBE.venda_futura_opcoes)).toBe(50);
    const p = { valor: 1e7, vendaFutura: 0, parcelas: 'longo', troca: null };
    expect(avaliarClube(9e6, p, 0).ok).toBe(true);
    const r = avaliarClube(9e6, p, 0, { vendaFutura: 15, vista: 0.4, troca: null });
    expect(r.ok).toBe(false);
    expect(r.faltas).toEqual(['15% de venda futura', 'pelo menos 40% à vista']);
    expect(avaliarClube(9e6, { ...p, vendaFutura: 15, parcelas: 'metade' }, 0, { vendaFutura: 15, vista: 0.4, troca: null }).ok).toBe(true);
    const pe = { salario: 1e6, premio: 3e5, agente: 1e5, papel: 'Importante' as const, exige: { premio: 4e5, bonus: { tipo: 'Golos' as const, valor: 12000 }, clausula: { obrigatoria: true, maximo: 3e7 } } };
    const pr = { papel: 'Importante' as const, anos: 3, salario: 1e6, premio: 3e5, agente: 1e5, clausula: 0, bonus: null };
    expect(faltasJogador(pe.exige, pr).length).toBe(3);
    expect(avaliarJogador(pe, pr, 1e7, 'PL').ok).toBe(false);
    const cumpre = { ...pr, premio: 4e5, clausula: 2e7, bonus: { tipo: 'Golos' as const, modo: 'Por cada' as const, n: 10, valor: 12000 } };
    expect(faltasJogador(pe.exige, cumpre)).toEqual([]);
    expect(avaliarJogador(pe, cumpre, 1e7, 'PL').ok).toBe(true);
    // Cláusula só com máximo: sem cláusula cumpre; acima do máximo não.
    expect(faltasJogador({ clausula: { obrigatoria: false, maximo: 5e7 } }, pr)).toEqual([]);
    expect(faltasJogador({ clausula: { obrigatoria: false, maximo: 5e7 } }, { ...pr, clausula: 9e7 }).length).toBe(1);
  });

  it('troca: sai no fecho do acordo, fica depois do registo; troca recusada não se repete; volta se o negócio cair', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube, u = m.util!;
    const outro = w.ligas[w.liga[c]].clubes.find((x) => x !== c)!;
    const alvo = m.plantel(outro).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(6).find((x) => m.interesseJogador(x, a.clube, a.hoje, 'transferencia').total >= DECISAO.limiar)!;
    // Um jogador que interessa (perto da média do vendedor) e um que não (o mais fraco do plantel).
    const meus = u.trocaveis().sort((x, y) => st.ovrNat(y) - st.ovrNat(x));
    const bom = meus.slice(3).find((x) => u.interessaTroca(x, outro, a.sim!.segunda))!;
    const mau = [...meus].reverse().find((x) => !u.interessaTroca(x, outro, a.sim!.segunda))!;
    expect(bom).toBeDefined(); expect(mau).toBeDefined();
    a.comando({ tipo: 'negociar', jogador: st.ids[alvo], negocio: 'transferencia' });
    const n = u.negs.at(-1)!;
    a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: st.ids[mau] });
    expect(n.fase).toBe('clube');
    expect(n.recusadas).toContain(mau);
    expect(n.fala).toContain('Não nos interessa');
    expect(() => a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: st.ids[mau] })).toThrow(/recusou/);
    expect(vistaNegociacao(w, c, n.id, a.sim!.segunda).trocas.some((t) => t.id === st.ids[mau])).toBe(false);
    a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: st.ids[bom] });
    expect(n.fase).toBe('jogador');
    const boa = { papel: n.pede!.papel, anos: 3, salario: n.pede!.salario, premio: n.pede!.premio, agente: n.pede!.agente, clausula: n.clausulaInicial ?? 0, bonus: null };
    a.comando({ tipo: 'propostaJogador', id: n.id, proposta: boa });
    expect(n.fase).toBe('registo');
    expect(st.clube[bom]).toBe(outro);
    expect(m.plantel(c)).not.toContain(bom);
    for (let k = 0; k < 3 && n.fase !== 'concluida'; k++) a.avancar();
    expect(n.fase).toBe('concluida');
    expect(st.clube[alvo]).toBe(c);
    expect(st.clube[bom]).toBe(outro);
    // Negócio que cai depois do acordo: a troca volta.
    const b = await sessao();
    const w2 = b.w!, st2 = w2.jogadores!, m2 = w2.mercado!, u2 = m2.util!;
    const outro2 = w2.ligas[w2.liga[b.clube]].clubes.find((x) => x !== b.clube)!;
    const alvo2 = m2.plantel(outro2).sort((x, y) => st2.ovrNat(y) - st2.ovrNat(x)).slice(6).find((x) => m2.interesseJogador(x, b.clube, b.hoje, 'transferencia').total >= DECISAO.limiar)!;
    const bom2 = u2.trocaveis().sort((x, y) => st2.ovrNat(y) - st2.ovrNat(x)).slice(3).find((x) => u2.interessaTroca(x, outro2, b.sim!.segunda))!;
    b.comando({ tipo: 'negociar', jogador: st2.ids[alvo2], negocio: 'transferencia' });
    const n2 = u2.negs.at(-1)!;
    b.comando({ tipo: 'propostaClube', id: n2.id, valor: Math.ceil(n2.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: st2.ids[bom2] });
    b.comando({ tipo: 'propostaJogador', id: n2.id, proposta: { papel: n2.pede!.papel, anos: 3, salario: n2.pede!.salario, premio: n2.pede!.premio, agente: n2.pede!.agente, clausula: n2.clausulaInicial ?? 0, bonus: null } });
    expect(st2.clube[bom2]).toBe(outro2);
    const neg = m2.negocios.find((x) => x.id === n2.negocio)!;
    m2.negocios.splice(m2.negocios.indexOf(neg), 1);
    m2.falhar(neg, 'teste');
    expect(st2.clube[bom2]).toBe(b.clube);
    expect(m2.plantel(b.clube)).toContain(bom2);
  }, 300000);

  it('contra-propostas variadas do clube e do agente; cumprir as exigências fecha o negócio', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube, u = m.util!;
    const tiposClube = new Set<string>(), tiposAgente = new Set<string>();
    const outros = w.ligas[w.liga[c]].clubes.filter((x) => x !== c).slice(0, 12);
    let ecraClube = false, ecraAgente = false;
    let fechouComExigencias = false;
    for (const o of outros) {
      const alvo = m.plantel(o).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(8).find((x) => m.vendivelEm(x) <= a.hoje && m.interesseJogador(x, a.clube, a.hoje, 'transferencia').total >= DECISAO.limiar)!;
      a.comando({ tipo: 'negociar', jogador: st.ids[alvo], negocio: 'transferencia' });
      const n = u.negs.at(-1)!;
      for (let k = 0; k < 6 && n.fase === 'clube'; k++) {
        a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.round(n.pedido * (k ? 0.97 : 0.9) / 1e4) * 1e4, vendaFutura: 0, parcelas: k % 2 ? 'longo' : 'vista', troca: null });
        if (n.exige && n.fase === 'clube' && !ecraClube) { const v = vistaNegociacao(w, c, n.id, a.sim!.segunda); expect(htmlNegociacao(v, rascunhoInicial(v))).toContain('Exigências do clube'); ecraClube = true; }
      }
      for (const h of n.historico) {
        if (h.texto.includes('venda futura')) tiposClube.add('venda_futura');
        if (h.texto.includes('à vista')) tiposClube.add('vista');
        if (h.texto.includes('na troca')) tiposClube.add('troca');
      }
      if (n.exige?.vendaFutura) expect(n.exige.vendaFutura).toBeLessThanOrEqual(50);
      if (n.exige?.vista) expect(n.exige.vista).toBeGreaterThanOrEqual(0.3);
      // Agente: depois de concordar com o clube, propostas relutantes (salário a 80%, e depois parado).
      const b = await sessao();
      const w2 = b.w!, st2 = w2.jogadores!, u2 = w2.mercado!.util!;
      const alvo2 = w2.mercado!.plantel(o).sort((x, y) => st2.ovrNat(y) - st2.ovrNat(x)).slice(8).find((x) => w2.mercado!.vendivelEm(x) <= b.hoje && w2.mercado!.interesseJogador(x, b.clube, b.hoje, 'transferencia').total >= DECISAO.limiar)!;
      b.comando({ tipo: 'negociar', jogador: st2.ids[alvo2], negocio: 'transferencia' });
      const n2 = u2.negs.at(-1)!;
      b.comando({ tipo: 'propostaClube', id: n2.id, valor: Math.ceil(n2.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: null });
      if (n2.fase !== 'jogador') continue;
      const s0 = n2.pede!.salario;
      for (let k = 0; k < 3 && n2.fase === 'jogador'; k++) b.comando({ tipo: 'propostaJogador', id: n2.id, proposta: { papel: n2.pede!.papel, anos: 3, salario: Math.round(s0 * (0.8 + 0.01 * Math.min(k, 2)) / 1e3) * 1e3, premio: n2.pede!.premio * 0.8, agente: n2.pede!.agente, clausula: n2.clausulaInicial ?? 0, bonus: null } });
      for (const h of n2.historico) {
        if (h.texto.includes('prémio de assinatura')) tiposAgente.add('premio');
        if (h.texto.includes('bónus')) tiposAgente.add('bonus');
        if (h.texto.includes('cláusula')) tiposAgente.add('clausula');
        if (h.texto.includes('mantém a posição')) tiposAgente.add('manter');
      }
      // Cumprir tudo o que o agente pede fecha.
      if (n2.fase === 'jogador' && n2.pede!.exige) {
        const pe = n2.pede!, ex = pe.exige!;
        const v = vistaNegociacao(w2, b.clube, n2.id, b.sim!.segunda);
        expect(htmlNegociacao(v, rascunhoInicial(v))).toContain('O agente exige');
        ecraAgente = true;
        b.comando({ tipo: 'propostaJogador', id: n2.id, proposta: { papel: pe.papel, anos: 3, salario: pe.salario, premio: Math.max(pe.premio, ex.premio ?? 0), agente: pe.agente, clausula: ex.clausula?.obrigatoria ? ex.clausula.maximo : ex.clausula ? 0 : n2.sugereClausula || 0, bonus: ex.bonus ? { tipo: ex.bonus.tipo, modo: 'Por cada', n: 10, valor: ex.bonus.valor } : null } });
        expect(n2.fase).toBe('registo');
        fechouComExigencias = true;
      }
    }
    console.log('clube', [...tiposClube], 'agente', [...tiposAgente], fechouComExigencias);
    expect(tiposClube.size).toBeGreaterThanOrEqual(2);
    expect(tiposAgente.size).toBeGreaterThanOrEqual(2);
    expect(fechouComExigencias && ecraAgente).toBe(true);
    expect(ecraClube || tiposClube.size === 0).toBe(true);
    expect(NEG_JOGADOR.exige.pesos.salario).toBeGreaterThan(0);
  }, 600000);

  it('despromover: jogador da equipa principal até aos 21 anos desce ao Sub-21 com 25 no plantel', async () => {
    const a = await sessao();
    const w = a.w!, st = w.jogadores!, c = a.clube, dia = a.sim!.segunda, ac = w.academia!;
    const pl = w.plantel[c].filter((x) => st.clube[x] === c);
    // Plantel com 25: corta os excedentes mais velhos para a lista de outro clube (só para o teste).
    const jovem = pl.filter((x) => st.idade(x, dia) < 22 && ac.escalao[x] === ESC.nenhum).sort((x, y) => st.ovrNat(x) - st.ovrNat(y))[0];
    expect(jovem).toBeDefined();
    while (w.plantel[c].filter((x) => st.clube[x] === c).length > 25) {
      const x = w.plantel[c].find((y) => y !== jovem && st.clube[y] === c)!;
      w.plantel[c] = w.plantel[c].filter((y) => y !== x); st.clube[x] = -1;
    }
    const v = vistaJogador(w, jovem, dia, c);
    expect(v.despromover).toBe('Sub-21');
    if (ac.vagaEscalao(c, ESC.sub21)) expect(v.despromoverMotivo).toBeTruthy();
    else {
      expect(v.despromoverMotivo).toBeUndefined();
      a.comando({ tipo: 'despromover', jogador: st.ids[jovem] });
      expect(ac.escalao[jovem]).toBe(ESC.sub21);
    }
  }, 300000);
});
