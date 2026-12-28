// 15/12/2026: amigáveis no calendário e renovação negociada do staff e do treinador do utilizador.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { RENOVACAO, RENOVACAO_STAFF } from '../src/config/negociacaoUtilizador.ts';

describe('Renovações do staff e amigáveis no calendário', () => {
  it('os amigáveis aparecem no calendário; staff e treinador negoceiam (contraproposta, ruptura, acordo); a gravação reconstrói-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, c = a.clube, sm = w.economia!.staff;
    // Amigáveis: os do plano proposto estão no calendário, com o tipo próprio.
    const cal = a.vista({ ecra: 'calendario' });
    if (cal.ecra !== 'calendario') throw new Error();
    const pre = w.pretemporada!.plano(w.pretemporada!.t!.ano)!;
    const amig = cal.dados.jogos.filter((j) => j.tipo === 'amig');
    expect(amig.map((j) => j.dia)).toEqual(pre.amigaveis.map((x) => x.dia).sort((x, y) => x - y));
    // Staff: os membros com contrato curto (≤ anos_maximos) podem renovar; os outros não. Sem mexer no mundo à mão
    // (a gravação só tem os comandos).
    let v = a.vista({ ecra: 'staff' });
    if (v.ecra !== 'staff') throw new Error();
    const membros = v.dados.departamentos.flatMap((d) => d.membros);
    const curtos = sm.porClube[c].filter((x) => (x.contratoFim - a.hoje) / 365 <= RENOVACAO.anos_maximos);
    expect(curtos.length).toBeGreaterThanOrEqual(2);
    const [m, m2] = curtos, t = w.motor!.treinadores[c];
    const longe = sm.porClube[c].find((x) => (x.contratoFim - a.hoje) / 365 > RENOVACAO.anos_maximos);
    if (longe) {
      expect(membros.find((x) => x.id === longe.id)!.renov!.pode).toMatch(/anos ou menos/);
      expect(() => a.comando({ tipo: 'renovarStaff', membro: longe.id, salario: 1e9, anos: 3 })).toThrow();
    }
    const r = membros.find((x) => x.id === m.id)!.renov!;
    expect(r.pode).toBeNull();
    expect(r.pedido.salario).toBeGreaterThan(m.salario * (1 + RENOVACAO_STAFF.aumento - 3 * RENOVACAO_STAFF.ruido));
    // Contraproposta: oferecer 90% do pedido nos anos que prefere → baixa o pedido sem passar o piso.
    a.comando({ tipo: 'renovarStaff', membro: m.id, salario: Math.round(0.9 * r.pedido.salario), anos: r.pedido.anos, premio: Math.round(0.9 * r.pedido.premio) });
    expect(r.pedido.premio).toBeGreaterThan(0);
    const n = sm.renovacoes.get(m.id)!;
    expect(n.hist[0].resposta).toBe('contra');
    expect(n.pedido.salario).toBeLessThan(r.pedido.salario);
    expect(n.pedido.salario).toBeGreaterThanOrEqual(Math.round(RENOVACAO_STAFF.piso * r.pedido.salario / 1000) * 1000);
    expect(n.pedido.premio).toBeLessThanOrEqual(r.pedido.premio); // prémios pequenos arredondam aos milhares
    // Aceitar o novo pedido: salário e contrato mudam.
    const caixa = w.economia!.clubes.caixa[c], anoFim = new Date(m.contratoFim * 864e5).getUTCFullYear();
    a.comando({ tipo: 'renovarStaff', membro: m.id, salario: n.pedido.salario, anos: n.pedido.anos, premio: n.pedido.premio });
    expect(n.estado).toBe('aceite');
    expect(w.economia!.clubes.caixa[c]).toBeLessThan(caixa); // prémio de assinatura pago
    expect(m.salario).toBe(n.pedido.salario);
    expect(new Date(m.contratoFim * 864e5).getUTCFullYear()).toBe(anoFim + n.pedido.anos); // soma-se ao contrato actual
    // Ruptura: propostas ridículas acumulam tensão até romper; depois não se pode negociar durante a pausa.
    for (let k = 0; k < 10 && sm.renovacoes.get(m2.id)?.estado !== 'rompida'; k++) a.comando({ tipo: 'renovarStaff', membro: m2.id, salario: 1000, anos: 3 });
    expect(sm.renovacoes.get(m2.id)!.estado).toBe('rompida');
    expect(() => a.comando({ tipo: 'renovarStaff', membro: m2.id, salario: 1e9, anos: 3 })).toThrow(/não quer falar/);
    // Treinador (se o contrato for curto): aceita o pedido; a cláusula acompanha o novo contrato.
    v = a.vista({ ecra: 'staff' });
    if (v.ecra !== 'staff') throw new Error();
    const rt = v.dados.treinador.renov, fimT = t.contratoFim ?? a.hoje;
    if (rt.pode === null) {
      // 3 anos (passa sempre o contrato actual, ≤ 2 anos) pelo exigido para 3 anos.
      a.comando({ tipo: 'renovarStaff', membro: 'treinador', salario: rt.exigidoPorAnos[2], anos: 3, premio: rt.pedido.premio });
      expect(sm.renovacoes.get(t.id)!.estado).toBe('aceite');
      expect(t.salario).toBe(rt.exigidoPorAnos[2]);
      expect(t.contratoFim!).toBeGreaterThan(fimT);
    } else expect(() => a.comando({ tipo: 'renovarStaff', membro: 'treinador', salario: 1e9, anos: 3 })).toThrow();
    // A gravação reconstrói o mesmo estado.
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    const sb = b.w!.economia!.staff;
    expect(sb.porClube[c].find((x) => x.id === m.id)!.salario).toBe(m.salario);
    expect(sb.renovacoes.get(m2.id)?.estado).toBe('rompida');
    expect(b.w!.motor!.treinadores[c].salario).toBe(t.salario);
  }, 300_000);
});
