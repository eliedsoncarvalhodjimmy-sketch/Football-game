// Calendário com a fase de liga UEFA antes do sorteio e cartão do dia; Reuniões com arquivar e eliminar (16/12/2026).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { htmlReunioes, uiReunioesInicial } from '../src/ui/ecraReunioes.ts';
import { GABINETE } from '../src/config/gabinete.ts';

describe('calendário e reuniões', () => {
  it('a fase de liga aparece no calendário antes do sorteio; as mensagens arquivam-se e eliminam-se', async () => {
    const a = new Sessao(fontePacotes());
    await a.novoMundo(2026);
    const id = a.w!.clubes[a.w!.qualificados.get('UCL')![0].clube].id;
    a.comecar(id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const cal = () => { const v = a.vista({ ecra: 'calendario' }); if (v.ecra !== 'calendario') throw new Error(); return v.dados; };
    const ucl = cal().jogos.filter((j) => j.comp === 'UCL');
    expect(ucl.length).toBe(8);
    expect(ucl.every((j) => j.porSortear && j.tipo === 'ucl')).toBe(true);
    // Depois do sorteio, os jogos verdadeiros substituem as jornadas por sortear.
    for (let k = 0; k < 16 && cal().jogos.some((j) => j.comp === 'UCL' && j.porSortear); k++) a.avancar();
    const depois = cal().jogos.filter((j) => j.comp === 'UCL');
    expect(depois.length).toBe(8);
    expect(depois.some((j) => j.porSortear)).toBe(false);

    const reu = () => { const v = a.vista({ ecra: 'reunioes' }); if (v.ecra !== 'reunioes') throw new Error(); return v.dados; };
    let v = reu();
    expect(v.mensagens.length).toBeGreaterThan(2);
    const hoje = a.hoje;
    const recentes = a.w!.gabinete!.mensagens.filter((m) => hoje - m.dia <= GABINETE.arquivar_apos_dias);
    // As antigas passam sozinhas para Arquivadas.
    expect(v.mensagens.filter((m) => !m.arquivada).length).toBe(recentes.length);
    // Pedidos do balneário em aberto nunca vão para o arquivo: escolhe outras.
    const [m1, m2] = v.mensagens.filter((m) => m.pedido?.estado !== "aberto");
    await a.comando({ tipo: 'mensagens', ids: [m1.id], accao: 'arquivar' });
    await a.comando({ tipo: 'mensagens', ids: [m2.id], accao: 'eliminar' });
    v = reu();
    expect(v.mensagens.find((m) => m.id === m1.id)!.arquivada).toBe(true);
    expect(v.mensagens.some((m) => m.id === m2.id)).toBe(false);
    const ui = uiReunioesInicial();
    expect(htmlReunioes(v, ui)).not.toContain(`data-reu-arq="${m1.id}"`);
    ui.filtro = 'arquivadas';
    expect(htmlReunioes(v, ui)).toContain(`data-reu-arq="${m1.id}"`);
    await a.comando({ tipo: 'mensagens', ids: [m1.id], accao: 'desarquivar' });
    expect(reu().mensagens.find((m) => m.id === m1.id)!.arquivada).toBe(false);
  }, 900_000);
});
