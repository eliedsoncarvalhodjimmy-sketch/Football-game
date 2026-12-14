// 14/12/2026: simulação dia a dia (o calendário avança um dia de cada vez, pára nos avisos e pede autorização no dia de jogo).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';

describe('simulação dia a dia', () => {
  it('o jogo do utilizador só se joga no dia anunciado; avisos novos aparecem; comandos a meio da semana reconstroem-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[4].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const c = a.clube;
    let jogosUtil = 0, avisos = 0, comandoDado = false;
    for (let k = 0; k < 7 * 9 && jogosUtil < 2; k++) {
      const hoje = a.jogoHoje(), dia = a.hoje, antes = a.marcasAtencao();
      const jogos = a.avancarDia();
      const meus = jogos.filter((j) => j.casa === c || j.fora === c);
      // Cada jogo do utilizador foi anunciado antes do dia (é aí que a interface pede autorização) e joga-se nesse dia.
      for (const j of meus) { expect(hoje).not.toBeNull(); expect(j.diaAbs).toBe(dia); jogosUtil++; }
      if (hoje && !meus.length) throw new Error(`jogo anunciado para ${dia} e não jogado`);
      avisos += [...a.marcasAtencao().keys()].filter((x) => !antes.has(x)).length;
      if (!comandoDado && a.sim!.diaSemana === 3 && jogosUtil === 0) {
        const tv = a.vista({ ecra: 'tactica' });
        if (tv.ecra !== 'tactica') throw new Error();
        a.comando({ tipo: 'sugerir', formacao: tv.dados.formacoes.find((f) => f !== tv.dados.formacao)!, instrucoes: { pressao: 1 } });
        comandoDado = true;
      }
    }
    expect(jogosUtil).toBe(2);
    expect(avisos).toBeGreaterThan(0);
    expect(a.registo!.comandos.some((x) => x.dia === 3)).toBe(true);
    // A meio de uma semana: grava-se e reconstrói-se igual.
    while (a.sim!.diaSemana === 0 || a.sim!.diaSemana === 6) a.avancarDia();
    expect(a.registo!.dias).toBe(a.sim!.diaSemana);
    const r1 = a.resumo();
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.sim!.diaSemana).toBe(a.sim!.diaSemana);
    expect(b.resumo()).toEqual(r1);
    // Avançar acaba a semana a meio.
    a.avancar();
    expect(a.sim!.diaSemana).toBe(0);
    expect(a.registo!.dias).toBe(0);
  }, 600000);
});
