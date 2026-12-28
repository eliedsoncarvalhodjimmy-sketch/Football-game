// 18/12/2026: balneário — orientações ao treinador, queixas por falta de minutos, capitão, folga e bónus.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { orientacaoOnze } from '../src/balneario/orientacoes.ts';
import { satisfacaoBonus, BONUS, ORIENTACOES } from '../src/config/balneario.ts';

describe('Balneário', () => {
  it('orientações, capitão, queixas, folga e bónus; a gravação reconstrói-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[4].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, c = a.clube, st = w.jogadores!, b = w.balneario!, m = w.motor!, k = w.mercado!.contratos;
    const dia = a.hoje;
    const pl = w.plantel[c].filter((j) => st.clube[j] === c);

    // Orientações: o treinador decide; aceite ou em parte, o jogador pesa mais na escolha do onze.
    const alvo = [...pl].sort((x, y) => st.ovrNat(x) - st.ovrNat(y))[0];
    a.comando({ tipo: 'orientar', orientacao: 'jogador', activa: true, jogador: st.ids[alvo] });
    a.comando({ tipo: 'orientar', orientacao: 'jovens', activa: true });
    a.comando({ tipo: 'orientar', orientacao: 'formacao', activa: true, formacao: '4-4-2' });
    expect(m.orientacoes.length).toBe(3);
    const oj = m.orientacoes.find((o) => o.tipo === 'jogador')!;
    const or = orientacaoOnze(w, c, dia);
    if (oj.decisao !== 'ignora') expect(or?.peso?.(alvo)).toBeGreaterThan(1);
    if (oj.decisao === 'aceita') expect(or!.peso!(alvo)).toBeGreaterThanOrEqual(ORIENTACOES.jogador.aceita);
    expect(m.relacao!.capital).toBeLessThan(50);
    const vt = a.vista({ ecra: 'tactica' });
    if (vt.ecra !== 'tactica') throw new Error();
    expect(vt.dados.orientacoes.map((o) => o.tipo).sort()).toEqual(['formacao', 'jogador', 'jovens']);
    a.comando({ tipo: 'orientar', orientacao: 'jovens', activa: false });
    expect(m.orientacoes.some((o) => o.tipo === 'jovens')).toBe(false);

    // Capitão: visível no plantel; o presidente troca-o e o antigo perde moral.
    const vp = a.vista({ ecra: 'plantel' });
    if (vp.ecra !== 'plantel') throw new Error();
    const cap0 = b.capitaoActual(dia);
    expect(vp.dados.capitao?.id).toBe(st.ids[cap0]);
    const novo = pl.find((j) => j !== cap0)!, moral0 = st.moral[cap0];
    a.comando({ tipo: 'capitao', jogador: st.ids[novo] });
    expect(b.capitaoActual(dia)).toBe(novo);
    expect(st.moral[cap0]).toBeLessThan(moral0);

    // A gravação: as orientações e o capitão voltam a aplicar-se ao carregar (antes de mexer no estado à mão).
    a.avancar();
    const r = new Sessao(fontePacotes());
    await r.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(r.w!.balneario!.capitaoActual(r.hoje)).toBe(novo);
    expect(r.w!.motor!.orientacoes).toEqual(m.orientacoes);
    expect(r.w!.economia!.clubes.caixa[c]).toBe(w.economia!.clubes.caixa[c]);

    // Queixas: descontentes pedem minutos, empréstimo ou venda no dia 10; o presidente responde.
    const zangado = pl.filter((j) => j !== novo && st.idade(j, dia) > 24).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[5];
    k.descontentamento[zangado] = 75;
    for (let n = 0; n < 40 && !b.pedidos.some((p) => p.j === zangado); n++) a.avancarDia();
    const q = b.pedidos.find((p) => p.j === zangado)!;
    expect(q).toBeTruthy();
    expect(q.tipo).toBe('venda');
    const vr = a.vista({ ecra: 'reunioes' });
    if (vr.ecra !== 'reunioes') throw new Error();
    const msg = vr.dados.mensagens.find((x) => x.pedido?.id === q.id)!;
    expect(msg.quem?.nome).toBe(st.nomes[zangado]);
    expect(msg.pedido!.opcoes.map((o) => o.id)).toEqual(['aceitar', 'recusar']);
    a.comando({ tipo: 'responderPedido', pedido: q.id, accao: 'aceitar' });
    expect(k.listado[zangado]).toBe(1);
    expect(() => a.comando({ tipo: 'responderPedido', pedido: q.id, accao: 'recusar' })).toThrow();

    // Bónus: a satisfação cresce com os valores; abaixo do limiar, o plantel fica pior.
    expect(satisfacaoBonus(1000, 400, 1000, 400)).toBeGreaterThanOrEqual(BONUS.aceita);
    expect(satisfacaoBonus(300, 0, 1000, 400)).toBeLessThan(BONUS.aceita);
    expect(satisfacaoBonus(5000, 2000, 1000, 400)).toBe(100);

    // Folga: com o plantel muito cansado e sem jogo à vista, o treinador dá folga ou o capitão pede-a.
    for (const j of pl) { st.condicao[j] = 50; st.fadiga[j] = 80; st.diaCarga[j] = a.hoje; st.ultimoJogo[j] = a.hoje; }
    const antes = b.pedidos.length, folga0 = b.ultimaFolga;
    for (let n = 0; n < 20 && b.ultimaFolga === folga0; n++) a.avancarDia();
    expect(b.ultimaFolga > folga0 || b.pedidos.length > antes).toBe(true);

  }, 400_000);
});
