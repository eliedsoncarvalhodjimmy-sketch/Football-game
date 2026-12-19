// 19/12/2026: filosofia de jogo do clube — nasce do estilo do treinador, guia as contratações dos treinadores e pode mudar.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { CARGOS_COM_ESTILO, afinidadeEstilo } from '../src/config/filosofiaJogo.ts';
import { ESTILOS_IDS } from '../src/config/estilos.ts';

describe('Filosofia de jogo do clube', () => {
  it('estilo inicial do treinador, staff técnico com o estilo do clube, compat favorece o estilo, o utilizador muda e a gravação mantém', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, ia = w.economia!.ia!, c = a.clube, sm = w.economia!.staff;
    let iguais = 0, comClube = 0, staffT = 0, staffIg = 0;
    for (let k = 0; k < w.clubes.length; k++) {
      if (w.liga[k] < 0) continue;
      expect(ESTILOS_IDS).toContain(ia.estilo[k]);
      const t = w.motor!.treinadores[k];
      if (t) { comClube++; if (t.perfil === ia.estilo[k]) iguais++; }
      for (const m of sm.porClube[k] ?? []) if (CARGOS_COM_ESTILO.includes(m.cargo) && m.estilo) { staffT++; if (m.estilo.estilo === ia.estilo[k]) staffIg++; }
    }
    expect(iguais / comClube).toBeGreaterThan(0.95);
    expect(staffIg / staffT).toBeGreaterThan(0.6);
    // O mesmo estilo pesa mais do que um estilo próximo, e este mais do que um distante.
    expect(afinidadeEstilo('tiki_taka', 'tiki_taka')).toBeGreaterThan(afinidadeEstilo('tiki_taka', 'futebol_total'));
    expect(afinidadeEstilo('tiki_taka', 'futebol_total')).toBeGreaterThan(afinidadeEstilo('tiki_taka', 'catenaccio'));
    expect(ia.compat(c, ia.estilo[c])).toBeGreaterThan(ia.compat(c, ESTILOS_IDS.find((e) => afinidadeEstilo(ia.estilo[c], e) < 1)!));
    // O utilizador muda a filosofia; a ficha do clube mostra-a e a gravação reconstrói-se.
    const novo = ESTILOS_IDS.find((e) => e !== ia.estilo[c])!;
    a.comando({ tipo: 'filosofiaJogo', estilo: novo });
    expect(ia.estilo[c]).toBe(novo);
    const v = a.vista({ ecra: 'clube', clube: w.clubes[c].id });
    if (v.ecra !== 'clube') throw new Error();
    expect(v.dados.filosofia?.id).toBe(novo);
    a.avancar();
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    expect(b.w!.economia!.ia!.estilo[c]).toBe(novo);
  }, 300_000);
});
