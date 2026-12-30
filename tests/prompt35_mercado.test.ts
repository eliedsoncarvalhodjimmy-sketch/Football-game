// Prompt 35, secção 5: a janela abre ao dia, seja qual for o dia da semana (1 de Julho e 1 de Janeiro), para o utilizador e
// para a IA; na véspera a proposta é recusada. A simulação pára no dia da abertura.
import { describe, expect, it } from 'vitest';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes as fonte } from '../src/data/fonteNode.ts';

const dia = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / 864e5;

describe('prompt 35: abertura do mercado', () => {
  it('assina a 1 de Julho e a 1 de Janeiro de 5 anos seguidos; recusado na véspera; a IA negoceia desde o dia 1', async () => {
    const a = new Sessao(fonte());
    const paises = await a.novoMundo(2026);
    const clube = paises.find((p) => p.id === 'por')!.ligas[0].clubes[2];
    a.comecar(clube.id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, m = w.mercado!, c = a.clube, e = w.economia!;
    const ate = (d: number) => { while (a.hoje + 7 <= d && a.sim!.diaSemana === 0) a.avancar(); while (a.hoje < d) a.avancarDia(); };
    const semana = new Set<number>();
    let assinados = 0;
    for (let k = 0; k < 10; k++) {
      const abre = k % 2 ? dia(2027 + (k - 1) / 2, 1, 1) : dia(2026 + k / 2, 7, 1);
      ate(abre - 1);
      semana.add(new Date(abre * 864e5).getUTCDay());
      expect(m.janelaAberta(c, a.hoje)).toBe(false);
      const antes = new Set(a.marcasAtencao().keys());
      const alvos = [...w.liga].flatMap((l, d) => (l >= 0 && d !== c && w.reputacao[d] < w.reputacao[c] - 5 && w.clubes[d].pais === w.clubes[c].pais ? m.plantel(d) : []))
        .filter((j) => st.idade(j, a.hoje) < 30 && !m.contratos.emprestimo.has(j) && m.vendivelEm(j) <= a.hoje && !m.interessados(j).length && st.fimContrato[j] > abre + 300)
        .sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(30, 90);
      expect(() => a.comando({ tipo: 'negociar', jogador: st.ids[alvos[0]], negocio: 'transferencia' })).toThrow(/janela/i);
      a.avancarDia();
      expect(a.hoje).toBe(abre);
      // Aviso novo no próprio dia: é o que faz parar a simulação.
      const novos = [...a.marcasAtencao()].filter(([x]) => !antes.has(x));
      expect(novos.some(([, x]) => x.texto.startsWith('Mercado aberto'))).toBe(true);
      e.clubes.caixa[c] = Math.max(e.clubes.caixa[c], 80e6); e.clubes.orcTransferencias[c] = 60e6; e.clubes.orcSalarios[c] = Math.max(e.clubes.orcSalarios[c], e.clubes.folha[c] + 2e7);
      let feito = -1;
      for (const j of alvos) {
        try {
          a.comando({ tipo: 'negociar', jogador: st.ids[j], negocio: 'transferencia' });
          const n = m.util!.negs.find((x) => x.jogador === j)!;
          for (let q = 0; q < 6 && n.fase === 'clube'; q++) a.comando({ tipo: 'propostaClube', id: n.id, valor: Math.ceil(n.pedido * 1.05), vendaFutura: 0, parcelas: 'vista', troca: null });
          for (let q = 0; q < 6 && n.fase === 'jogador'; q++) { const p = n.pede!; a.comando({ tipo: 'propostaJogador', id: n.id, proposta: { papel: p.papel, anos: 3, salario: Math.round(p.salario * 1.1), premio: p.premio, agente: p.agente, clausula: 0, bonus: null } }); }
          if (n.fase === 'registo') { feito = j; break; }
        } catch { /* este não quer vir: tenta-se outro */ }
      }
      expect(feito, `sem acordo a ${new Date(abre * 864e5).toISOString().slice(0, 10)}`).toBeGreaterThanOrEqual(0);
      a.avancarDia();
      // Exames e registo no próprio dia: é jogador do clube, com registo datado do dia da abertura.
      const reg = m.registo.filter((r) => r.jogador === feito).at(-1);
      if (st.clube[feito] === c) { assinados++; expect(reg?.dia).toBe(abre); }
      else expect(m.util!.negs.find((x) => x.jogador === feito)?.historico.at(-1)?.texto ?? '').toMatch(/exames|inscrev/i);
      ate(abre + 5);
      // A IA abre negócios desde o dia 1 e nenhum antes dele (fora livres e pré-contratos).
      const ia = [...m.negocios, ...m.concluidos].filter((n) => n.tipo !== 'livre' && n.tipo !== 'pre_contrato' && n.inicio >= abre - 6 && n.comprador !== c);
      expect(ia.filter((n) => n.inicio < abre && !m.janelaAberta(n.comprador, n.inicio)).length).toBe(0);
      expect(ia.some((n) => n.inicio <= abre + 2)).toBe(true);
    }
    expect(semana.size).toBeGreaterThanOrEqual(5);
    expect(assinados).toBeGreaterThanOrEqual(9);
  }, 900000);
});
