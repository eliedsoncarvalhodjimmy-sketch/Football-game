// Estado gravado (18/12/2026): carregar abre o estado da última semana gravada e refaz só o resto. A carreira
// restaurada tem de continuar exactamente como a original (as funções religadas: play-offs, taças, selecções, carteira).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { gravarEstado, chaveEstado } from '../src/storage/estadoGravado.ts';
import { impressao } from '../src/jogo/instantaneo.ts';

/** Impressão digital do mundo (jogadores, finanças, competições, mercado, mensagens). */
function digest(s: Sessao) {
  const w = s.w!, st = w.jogadores!, e = w.economia!;
  const temps = [...s.sim!.temporadas.values()].map((t) => t.jogos.map((j) => (j.r ? `${j.casa}-${j.fora}:${j.r.gc}-${j.r.gf}` : '')).join(','));
  return {
    resumo: JSON.stringify({ ...s.resumo(), notificacoes: 0, imprensaNovos: 0, hereWeGo: null, tarefas: s.resumo().tarefas.filter((t) => t.tipo !== 'gabinete') }),
    jogadores: impressao([st.clube, st.moral, st.eGolos, st.eJogos, st.numero].map((a) => Array.from(a.subarray(0, st.n)).join()).join('|') + Array.from({ length: st.n }, (_, j) => st.ovrNat(j)).join()),
    caixa: impressao(Array.from(e.clubes.caixa).map((x) => Math.round(x)).join()),
    temporadas: impressao(temps.join('#')),
    mercado: impressao(JSON.stringify(w.mercado!.registo)),
    gabinete: impressao(JSON.stringify(w.gabinete!.mensagens)),
    selecoes: impressao(JSON.stringify(w.selecoes?.convocatorias ?? [])),
  };
}

describe('estado gravado', () => {
  it('restaurar da semana 20 e refazer o resto dá o mesmo que a carreira original, também na época seguinte', async () => {
    const activo = JOGO_2D.activo;
    (JOGO_2D as { activo: boolean }).activo = false;
    try {
      const a = new Sessao(fontePacotes());
      const paises = await a.novoMundo(2026);
      a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
      const st = a.w!.jogadores!, epoca0 = a.resumo().epoca;
      let gravado = false, ms = 0;
      a.aoFimSemana = () => {
        if (a.registo!.semanas !== 20) return;
        const t0 = performance.now();
        const g = a.estadoGravado()!;
        try { void gravarEstado(chaveEstado(a.registo!.semente, a.registo!.clube), g.estado); gravado = true; } finally { g.repor(); }
        ms = performance.now() - t0;
      };
      const pl = () => a.w!.plantel[a.clube].filter((j) => st.clube[j] === a.clube);
      for (let k = 0; k < 30; k++) {
        if (k === 3) a.comando({ tipo: 'marcador', marcador: 'penaltis', jogador: st.ids[pl()[4]] });
        if (k === 24) a.comando({ tipo: 'marcador', marcador: 'penaltis', jogador: st.ids[pl()[2]] });
        for (let d = 0; d < 7; d++) a.avancarDia();
      }
      for (let d = 0; d < 3; d++) a.avancarDia();
      expect(gravado).toBe(true);
      console.log(`gravar o estado: ${ms.toFixed(0)} ms`);
      const b = new Sessao(fontePacotes());
      const t0 = performance.now();
      await b.carregar(JSON.parse(JSON.stringify(a.registo)));
      console.log(`carregar a partir da semana 20: ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      expect(b.semanasRestauradas).toBe(20);
      expect(digest(b)).toEqual(digest(a));
      // Os ecrãs abrem no mundo restaurado.
      for (const ecra of ['plantel', 'financas', 'infra', 'calendario', 'reunioes', 'staff', 'mercado', 'competicoes', 'selecoes', 'imprensa'] as const)
        expect(() => b.vista({ ecra } as Parameters<Sessao['vista']>[0]), ecra).not.toThrow();
      // Uma gravação mais antiga (antes da semana 20) ou com outros comandos refaz-se do início.
      const antiga = JSON.parse(JSON.stringify({ ...a.registo, semanas: 4, dias: 0, comandos: a.registo!.comandos.filter((c) => c.semana < 4) }));
      const c = new Sessao(fontePacotes());
      await c.carregar(antiga);
      expect(c.semanasRestauradas).toBe(0);
      const outra = JSON.parse(JSON.stringify(a.registo));
      outra.comandos = outra.comandos.slice(1);
      const d2 = new Sessao(fontePacotes());
      await d2.carregar({ ...outra, semanas: 21, dias: 0, comandos: outra.comandos.filter((x: { semana: number }) => x.semana < 21) });
      expect(d2.semanasRestauradas).toBe(0);
      // Continuam iguais até à época seguinte (play-offs, taças, fases finais continentais, selecções, viragem).
      for (let k = 0; k < 30; k++) for (let d = 0; d < 7; d++) { a.avancarDia(); b.avancarDia(); }
      expect(b.resumo().epoca).not.toBe(epoca0);
      expect(digest(b)).toEqual(digest(a));
      expect(b.registo!.semanas).toBe(a.registo!.semanas);
      // Na época seguinte (fase de liga europeia, novas taças) o estado também se grava.
      let ok = false;
      b.aoFimSemana = () => { const g = b.estadoGravado()!; g.repor(); ok = g.estado.classes.length > 0; };
      for (let d = 0; d < 4; d++) b.avancarDia();
      expect(ok).toBe(true);
    } finally { (JOGO_2D as { activo: boolean }).activo = activo; }
  }, 900000);

  it('com o motor 2D: o estado grava-se depois de um jogo do utilizador e a função do jogo volta a funcionar', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
    let n = 0;
    a.aoFimSemana = () => { const g = a.estadoGravado()!; try { void gravarEstado(chaveEstado(a.registo!.semente, a.registo!.clube), g.estado); n++; } finally { g.repor(); } };
    for (let k = 0; k < 7; k++) a.avancar();
    expect(n).toBe(7);
    expect(Object.keys(a.registo!.jogos2d ?? {}).length).toBeGreaterThan(0);
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.semanasRestauradas).toBe(7);
    expect(typeof b.w!.motor!.jogo2d).toBe('function');
    expect(b.ultimoJogo2D?.chave).toBe(a.ultimoJogo2D?.chave);
    // A app fecha entre gravar o estado do fim da semana e gravar a carreira (30/12/2026): abre-se no estado, sem refazer nada.
    for (let d = 0; d < 6; d++) a.avancarDia();
    const atrasado = JSON.parse(JSON.stringify(a.registo));
    expect(atrasado.dias).toBe(6);
    a.avancarDia();
    expect(n).toBe(8);
    const c = new Sessao(fontePacotes());
    await c.carregar(JSON.parse(JSON.stringify(atrasado)));
    expect(c.semanasRestauradas).toBe(8);
    expect(c.registo).toEqual(a.registo);
    expect(digest(c)).toEqual(digest(a));
    // Se a gravação tem uma ordem que o estado não conhece, o estado não serve.
    const outra = { ...atrasado, comandos: [...atrasado.comandos, { semana: 7, dia: 5, tipo: 'marcador', dados: { tipo: 'marcador', marcador: 'penaltis', jogador: a.w!.jogadores!.ids[a.w!.plantel[a.clube][3]] } }] };
    const d2 = new Sessao(fontePacotes());
    await d2.carregar(JSON.parse(JSON.stringify(outra)));
    expect(d2.semanasRestauradas).toBe(0);
  }, 600000);
});
