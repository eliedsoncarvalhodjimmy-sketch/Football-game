// 31/12/2026 (utilizador): Sub-18 e Sub-21 nunca passam de 30, sem jogadores de 19 anos no Sub-18 e com até 3 jogadores com
// mais de 21 anos no Sub-21 (para ele e para a IA); o intake de Junho é triado.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ESC } from '../src/academia/academia.ts';
import { vistaAcademia } from '../src/jogo/vistasA3.ts';
import { ESCALOES, LIMITES_JUVENIS as LJ } from '../src/config/academia.ts';
import { Rng } from '../src/core/rng.ts';

describe('escalões jovens', () => {
  it('uma época inteira: todos os clubes da IA dentro dos limites em todas as semanas, também depois do intake', async () => {
    const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' }), sim = new Simulador(w), st = w.jogadores!, ac = w.academia!;
    let velhos = 0, intake = 0;
    for (let s = 0; s < 57; s++) {
      const dom = sim.segunda + 6;
      sim.simularSemana();
      for (let c = 0; c < w.clubes.length; c++) {
        if (w.liga[c] < 0) continue;
        expect(ac.sub18[c].length).toBeLessThanOrEqual(ESCALOES.sub18.maximo);
        expect(ac.sub21[c].length).toBeLessThanOrEqual(ESCALOES.sub21.maximo);
        expect(ac.sub18[c].filter((j) => st.idade(j, dom) >= 19).length).toBe(0);
        const v = ac.velhosSub21(c, dom);
        // Só passa dos 3 quem não pode sair (pré-contrato assinado ou emprestado por outro clube).
        if (v > LJ.velhos_maximo) expect(ac.sub21[c].filter((j) => st.idade(j, dom) >= 22 && (w.mercado!.comprometido(j) || w.mercado!.contratos.emprestimo.has(j))).length).toBeGreaterThanOrEqual(v - LJ.velhos_maximo);
        if (s === 56) { velhos += v; if (ac.ultimoIntake[c]?.dia > 0) intake += ac.ultimoIntake[c].jogadores.length; expect(ac.sub18[c].length).toBeGreaterThanOrEqual(LJ.minimo_sub18 - 2); }
      }
    }
    expect(velhos).toBeGreaterThan(200); // a IA também usa os lugares dos mais velhos
    expect(intake).toBeGreaterThan(3000);
  }, 900000);

  describe('clube do utilizador', () => {
    let a: Sessao;
    beforeAll(async () => {
      a = new Sessao(fontePacotes());
      const paises = await a.novoMundo(2026);
      a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
    }, 300000);

    it('desce até 3 jogadores com mais de 21 anos ao Sub-21; o 4.º é recusado com o motivo', () => {
      const w = a.w!, ac = w.academia!, st = w.jogadores!, c = a.clube;
      const velhos = w.plantel[c].filter((j) => st.idade(j, a.hoje) >= 23 && !w.mercado!.contratos.emprestimo.has(j)).slice(0, 4);
      while (ac.sub21[c].length > 20) ac.libertar(ac.sub21[c][0], a.hoje);
      const livres = LJ.velhos_maximo - ac.velhosSub21(c, a.hoje);
      for (const j of velhos.slice(0, livres)) { a.comando({ tipo: 'despromover', jogador: st.ids[j] }); expect(ac.escalao[j]).toBe(ESC.sub21); }
      expect(() => a.comando({ tipo: 'despromover', jogador: st.ids[velhos[livres]] })).toThrow(/3 jogadores com mais de 21/);
      expect(ac.excedente.has(c)).toBe(false);
    });

    it('acima dos limites a academia propõe, avisa e dá um prazo; sem decisão, resolve', () => {
      const w = a.w!, ac = w.academia!, st = w.jogadores!, c = a.clube, rng = Rng.de(9, 'teste-escaloes');
      while (ac.sub18[c].length < 32) ac.sub18[c].push(ac.criarJovem(c, 16, { pot: 50, ovr18: 40 }, a.hoje, rng, ESC.sub18, w.clubes[c].pais));
      const faz19 = ac.sub18[c][0];
      st.nasc[faz19] = a.hoje - Math.ceil(19.01 * 365.25);
      a.avancar();
      expect(ac.escalao[faz19]).toBe(ESC.sub21);
      const p = ac.excedente.get(c)!;
      expect(p.jogadores.length).toBe(ac.sub18[c].length - 30);
      const v = vistaAcademia(w, c, a.hoje).excedente!;
      expect(v.prazo.length).toBeGreaterThan(3);
      expect(v.jogadores.every((x) => x.motivo.includes('30'))).toBe(true);
      expect(w.gabinete!.mensagens.some((m) => m.titulo.startsWith('Academia: jogadores a mais'))).toBe(true);
      expect(p.prazo! - p.dia).toBe(LJ.prazo_dias);
      p.prazo = a.hoje + 1; // salta para o fim do prazo
      a.avancar(); a.avancar();
      expect(ac.sub18[c].length).toBeLessThanOrEqual(30);
      expect(ac.excedente.has(c)).toBe(false);
    }, 300000);
  });
});
