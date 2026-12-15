// 16/12/2026: centro de notificações — reunião, lesões, contratos a acabar, mercado; lidas na gravação.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';

describe('Notificações', () => {
  it('lista o que pede atenção, conta as por ler, marca lidas (também na gravação) e leva ao ecrã certo', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, c = a.clube;
    let l = a.notificacoes();
    expect(l.some((x) => x.tipo === 'pretemporada' && x.ecra === 'reunioes')).toBe(true);
    expect(a.resumo().notificacoes).toBe(l.filter((x) => !x.lida).length);
    // Lesão: aparece com a ficha do jogador como destino.
    const j = w.plantel[c].find((k) => st.clube[k] === c)!;
    st.indisponivelAte[j] = a.hoje + 20; st.lesaoDias[j] = 20; st.lesaoTipo[j] = 1;
    l = a.notificacoes();
    const les = l.find((x) => x.tipo === 'lesao')!;
    expect(les.ecra).toBe('jogador');
    expect(les.alvo).toBe(st.ids[j]);
    expect(les.lida).toBe(false);
    // Marcar como lida; todas.
    const n0 = a.resumo().notificacoes;
    a.notificacoes([les.chave]);
    expect(a.resumo().notificacoes).toBe(n0 - 1);
    st.indisponivelAte[j] = 0; st.lesaoTipo[j] = 0;
    a.notificacoes('todas');
    expect(a.resumo().notificacoes).toBe(0);
    // O que nasce de uma acção do utilizador não fica por ler (aqui: aprovar o plano de pré-temporada).
    const v = a.vista({ ecra: 'reunioes' });
    if (v.ecra !== 'reunioes') throw new Error();
    a.comando({ tipo: 'planoPretemporada', amigaveis: v.dados.pre.amigaveis.map((x) => ({ adversario: x.adversario, dia: x.dia, local: x.local })) });
    expect(a.resumo().notificacoes).toBe(0);
    // A gravação guarda as lidas.
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.resumo().notificacoes).toBe(0);
    // Uns dias depois aparecem novas (mercado, gabinete, finanças…) e contam como por ler.
    for (let k = 0; k < 14; k++) a.avancarDia();
    const novas = a.notificacoes().filter((x) => !x.lida);
    expect(a.resumo().notificacoes).toBe(novas.length);
    for (const x of novas) expect(x.ecra.length).toBeGreaterThan(0);
  }, 300_000);
});
