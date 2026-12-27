// 18/12/2026: condição física — intensidade do treino, recuperação pelo fisioterapeuta, rotação do treinador e rendimento.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { condicaoActual, factorRotacao } from '../src/match/onze.ts';
import { sincMembro } from '../src/staff/ligacao.ts';
import { INTENSIDADE_TREINO } from '../src/config/condicao.ts';
import { MODIFICADORES as M } from '../src/config/ratings.ts';

describe('Condição física', () => {
  it('treino, fisioterapeuta e médico mudam a recuperação; a escolha grava-se; o treinador poupa os cansados', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, c = a.clube, e = w.economia!, st = w.jogadores!, sm = e.staff;
    const dia = a.hoje;
    const j = w.plantel[c].find((x) => st.clube[x] === c)!;
    // Um jogador que jogou há 2 dias com 60 de condição.
    st.condicao[j] = 60; st.ultimoJogo[j] = dia - 2;
    const rec = (esc: 'leve' | 'normal' | 'intensa') => { a.comando({ tipo: 'intensidadeTreino', escolha: esc }); return condicaoActual(st, j, dia) - 60; };
    const leve = rec('leve'), normal = rec('normal'), intensa = rec('intensa');
    expect(leve).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(intensa);
    expect(leve / normal).toBeCloseTo(INTENSIDADE_TREINO.leve.recuperacao, 1);
    // Intensidade: desenvolvimento e lesões.
    expect(e.bonusTreino(c) - (a.comando({ tipo: 'intensidadeTreino', escolha: 'leve' }), e.bonusTreino(c))).toBeCloseTo(2, 5);
    a.comando({ tipo: 'intensidadeTreino', escolha: 'intensa' });
    const lesInt = e.factorTaxaLesao(c);
    a.comando({ tipo: 'intensidadeTreino', escolha: 'normal' });
    expect(lesInt).toBeGreaterThan(e.factorTaxaLesao(c));
    // Prompt 31: a recuperação diária é da preparação física (±10%, atributo da ficha).
    const F = w.fichas, pre = sm.porClube[c].filter((m) => m.cargo === 'preparador_fisico');
    const por = (v: number) => { for (const m of pre) F.editar(F.linha(m.id), { atr: { fisico: v } }); for (const m of pre) sincMembro(w, m); e.actualizarCondicao(dia, c); return condicaoActual(st, j, dia); };
    const mau = por(5), bom = por(19);
    expect(bom - 60).toBeGreaterThan((mau - 60) * 1.05); expect(bom - 60).toBeLessThan((mau - 60) * 1.25);
    // Vista da táctica: a escolha e os efeitos.
    a.comando({ tipo: 'intensidadeTreino', escolha: 'auto' });
    const v = a.vista({ ecra: 'tactica' });
    if (v.ecra !== 'tactica') throw new Error();
    expect(v.dados.treino.escolha).toBe('auto');
    expect(v.dados.treino.preparador?.condicao).toBe(19);
    expect(v.dados.treino.opcoes.length).toBe(4);
    // A escolha é um comando: entra na gravação e o treinador decide quando é "auto".
    a.comando({ tipo: 'intensidadeTreino', escolha: 'leve' });
    expect(e.clubes.treino[c]).toBe(1);
    expect(() => a.comando({ tipo: 'intensidadeTreino', escolha: 'xpto' as never })).toThrow();
    // Rotação graduada: mais cansado vale menos; acima do limiar não perde nada.
    expect(factorRotacao(95)).toBe(1);
    expect(factorRotacao(80)).toBeLessThan(1);
    expect(factorRotacao(60)).toBeLessThan(factorRotacao(75));
    // Rendimento: um onze a 70% perde mais do que antes (8% no máximo) e o limiar é 90.
    expect(Math.min(M.cansaco.limite, (M.cansaco.limiar - 70) * M.cansaco.por_ponto)).toBeGreaterThan(0.08);
  }, 120_000);
});
