// 18/12/2026: plano de recrutamento da época (todos os clubes, pelo arquétipo), resumo semanal dos conselhos, eliminar
// relatórios de missão e conselhos, alternativa mais barata com idade ±2 e o mesmo perfil.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { CONSELHOS } from '../src/config/conselhos.ts';
import { PLANO_RECRUTAMENTO as PR } from '../src/config/planoRecrutamento.ts';

describe('Plano de recrutamento e conselhos', () => {
  it('todos os clubes com plano; mensagem do plano e resumo semanal; eliminar conselhos; alternativas parecidas', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    for (let k = 0; k < 4; k++) a.avancar();
    const w = a.w!, st = w.jogadores!, rec = w.mercado!.recrutamento, e = w.economia!;
    const clubes = w.ligas.flatMap((l) => l.clubes);
    expect(clubes.every((c) => rec.porClube.has(c))).toBe(true);
    // O perfil segue o arquétipo (excepto quem estava abaixo do nível da liga quando o plano foi feito: rendimento).
    let com = 0, iguais = 0;
    for (const c of clubes) {
      const p = rec.porClube.get(c)!;
      const arq = e.ia.arquetipo[c] as keyof typeof PR.perfil_arquetipo;
      if (PR.perfil_arquetipo[arq]) { com++; if (p.perfil === PR.perfil_arquetipo[arq]) iguais++; }
      expect(['jovem', 'rendimento']).toContain(p.perfil);
      expect(p.prioridades.length).toBeLessThanOrEqual(PR.maximo);
      expect(p.ligas.length).toBeGreaterThan(0);
    }
    expect(iguais).toBeGreaterThan(0.6 * com);
    const g = w.gabinete!;
    expect(g.mensagens.some((m) => m.tipo === 'plano')).toBe(true);
    const v = a.vista({ ecra: 'scouting' });
    if (v.ecra !== 'scouting') throw new Error();
    expect(v.dados.plano).toBeTruthy();

    const cons = w.mercado!.conselhos;
    if (cons.caixa.length) expect(g.mensagens.some((m) => m.tipo === 'conselhos')).toBe(true);
    for (const x of cons.caixa.filter((k) => k.tipo === 'alternativa' && k.alvo !== undefined)) {
      expect(st.posNat[x.jogador]).toBe(st.posNat[x.alvo!]);
      expect(Math.abs(st.idade(x.jogador, a.hoje) - st.idade(x.alvo!, a.hoje))).toBeLessThanOrEqual(CONSELHOS.alternativa_idade + 0.2);
    }
    if (cons.caixa.length) {
      const id = cons.caixa[0].id, n = cons.caixa.length;
      await a.comando({ tipo: 'eliminarConselho', id });
      expect(cons.caixa.length).toBe(n - 1);
      expect(cons.caixa.some((x) => x.id === id)).toBe(false);
    }
    const ms = w.academia!.missoes.missoes.find((x) => x.clube === a.clube && x.estado !== 'concluida');
    if (ms) expect(() => a.comando({ tipo: 'eliminarMissao', id: ms.id })).toThrow(/concluída/);
  }, 900_000);
});
