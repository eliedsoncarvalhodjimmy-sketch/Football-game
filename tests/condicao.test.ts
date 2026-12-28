// 18/12/2026: condição física — intensidade do treino, recuperação e rendimento (28/12/2026: com o modelo de carga do Prompt 32).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { cargaEm, condicaoActual, efeitoCarga } from '../src/match/carga.ts';
import { pesarCandidato } from '../src/match/onze.ts';
import { sincMembro } from '../src/staff/ligacao.ts';

describe('Condição física', () => {
  it('treino, fisioterapeuta e médico mudam a recuperação; a escolha grava-se; o treinador poupa os cansados', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, c = a.clube, e = w.economia!, st = w.jogadores!, sm = e.staff;
    const dia = a.hoje;
    const j = w.plantel[c].find((x) => st.clube[x] === c)!;
    // Um jogador que jogou há 2 dias com 60 de condição.
    st.condicao[j] = 60; st.ultimoJogo[j] = dia - 2; st.esforco[j] = dia - 2; st.diaCarga[j] = dia - 2;
    const rec = (esc: 'leve' | 'normal' | 'intensa') => { a.comando({ tipo: 'intensidadeTreino', escolha: esc }); return condicaoActual(st, j, dia) - 60; };
    const leve = rec('leve'), normal = rec('normal'), intensa = rec('intensa');
    expect(leve).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(intensa);
    // Intensidade: desenvolvimento e lesões.
    expect(e.bonusTreino(c) - (a.comando({ tipo: 'intensidadeTreino', escolha: 'leve' }), e.bonusTreino(c))).toBeCloseTo(2, 5);
    a.comando({ tipo: 'intensidadeTreino', escolha: 'intensa' });
    // Prompt 32: as lesões do treino intenso vêm da carga (mais fadiga e menos condição no jogo seguinte), não de um segundo multiplicador.
    const risco = () => { const x = cargaEm(st, j, dia + 5); return { f: x.f, c: x.c }; }, ri = risco();
    a.comando({ tipo: 'intensidadeTreino', escolha: 'leve' });
    const rl = risco();
    expect(ri.f).toBeGreaterThan(rl.f); expect(ri.c).toBeLessThan(rl.c);
    a.comando({ tipo: 'intensidadeTreino', escolha: 'normal' });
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
    // Escolha do onze: mais cansado rende menos hoje.
    const ef = (c0: number) => { st.condicao[j] = c0; st.diaCarga[j] = dia; return pesarCandidato(st, j, dia, {}).ef; };
    expect(ef(98)).toBeGreaterThan(ef(80)); expect(ef(80)).toBeGreaterThan(ef(60));
    // Rendimento por jogador (2.5): 70 de condição custa 9%, 95 não custa nada.
    expect(efeitoCarga({ c: 70, f: 20, r: 85 })).toBeCloseTo(-0.09, 5);
    expect(efeitoCarga({ c: 96, f: 20, r: 85 })).toBeCloseTo(0, 9);
  }, 120_000);
});
