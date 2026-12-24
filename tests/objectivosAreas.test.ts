// Objectivos por áreas e Planeamento de Mercado (24/12/2026).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { AREAS, OBJ_AREAS } from '../src/config/objectivosAreas.ts';
import { objectivosAreas, horizonte, confianca, avaliarArea, type ObjArea } from '../src/gabinete/objectivosAreas.ts';
import { vistaReunioes } from '../src/jogo/vistaGabinete.ts';

describe('objectivos por áreas', () => {
  it('reunião com prioridades, curto/médio/longo, rolagem, confiança e Planeamento de Mercado', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    for (let k = 0; k < 60 && !a.w!.gabinete!.reuniaoObj; k++) a.avancarDia();
    const w = a.w!, g = w.gabinete!, r = g.reuniaoObj!, c = a.clube;
    expect(r.areas).toBeTruthy();
    expect(r.areas!.prioridades.length).toBe(AREAS.length);
    const hs = new Set(r.areas!.lista.map((o) => horizonte(o, r.ano)));
    for (const h of ['curto', 'medio', 'longo']) expect(hs.has(h as never)).toBe(true);
    for (const ar of ['base', 'infra', 'financeiro', 'nacional']) expect(r.areas!.lista.some((o) => o.area === ar)).toBe(true);
    for (const o of r.areas!.lista) { expect(o.opcoes.length).toBeGreaterThan(0); expect(o.rec).toBeLessThan(o.opcoes.length); expect(o.real[o.rec]).toBe('realista'); }
    // A vista da reunião tem as opções e os pareceres por área.
    const v = vistaReunioes(w, c, a.hoje, 0, a.sim!.temporadas.get('ago_mai')).objectivos!;
    expect(v.aberta!.vArea!.lista.length).toBe(r.areas!.lista.length);
    expect(v.aberta!.vArea!.pareceres.nacional.texto.length).toBeGreaterThan(10);
    // O presidente muda prioridades e um objectivo de longo prazo; uma escolha inválida é recusada.
    const longo = r.areas!.lista.find((o) => horizonte(o, r.ano) === 'longo' && o.opcoes.length > 1)!;
    const prioridades = [1, 3, 2, 4, 5];
    await expect(Promise.resolve().then(() => a.comando({ tipo: 'objectivos', escolha: { ...r.proposta, prioridades: [0, 1, 1, 1, 1] } }))).rejects.toThrow();
    a.comando({ tipo: 'objectivos', escolha: { ...r.proposta, prioridades, extras: { ...r.proposta.extras, [longo.id]: longo.opcoes.length - 1 } } });
    const o = g.objectivos.get(r.ano)!;
    expect(o.prioridades).toEqual(prioridades);
    expect(o.areas!.find((x) => x.id === longo.id)!.escolha).toBe(longo.opcoes.length - 1);
    // Rolagem: na época seguinte o médio de 3 anos fica médio (2 anos), o longo de 5 fica longo (4); quem acaba passa a curto.
    const medio = o.areas!.find((x) => horizonte(x, r.ano) === 'medio')!;
    const prox = objectivosAreas(w, c, a.hoje + 365, r.ano + 1, { receita: r.base.receita, esperada: r.esperada }, r.liga, r.ligaId, 1, o.areas!);
    expect(prox.find((x) => x.id === medio.id)).toBeTruthy();
    expect(horizonte(prox.find((x) => x.id === medio.id)!, r.ano + 1)).toBe('medio');
    expect(horizonte(prox.find((x) => x.id === medio.id)!, r.ano + 2)).toBe('curto');
    expect(prox.find((x) => x.id === longo.id)!.escolha).toBe(longo.opcoes.length - 1);
    expect(prox.some((x) => x.id === o.areas!.find((y) => horizonte(y, r.ano) === 'curto')!.id)).toBe(false);
    // Confiança: tudo cumprido numa área crítica pesa mais do que numa de prioridade muito baixa.
    const l = (area: (typeof AREAS)[number], pct: number) => ({ id: area, area, horizonte: 'curto' as const, objectivo: '', actual: '', estado: 'em curso' as const, pct, ate: '' });
    const alta = confianca([1, 5, 5, 5, 5], [], [l('base', 100), l('nacional', 0)]).total, baixa = confianca([5, 5, 5, 1, 5], [], [l('base', 100), l('nacional', 0)]).total;
    expect(alta).toBeGreaterThan(baixa);
    // Planeamento de Mercado: abre a 30 de Junho (ou logo a seguir aos objectivos) com orçamento, vendas e posições.
    for (let k = 0; k < 10 && !g.planeamento; k++) a.avancarDia();
    const p = g.planeamento!;
    expect(p).toBeTruthy();
    expect(a.hoje).toBeGreaterThanOrEqual(Math.round(Date.UTC(r.ano, OBJ_AREAS.planeamento.mes, OBJ_AREAS.planeamento.dia) / 864e5));
    expect(p.orcamento.transferencias).toBeGreaterThanOrEqual(0);
    expect(g.mensagens.some((m) => m.tipo === 'planeamento')).toBe(true);
    const vp = vistaReunioes(w, c, a.hoje, 0, a.sim!.temporadas.get('ago_mai')).planeamento!;
    expect(vp.aberto).toBe(true);
    // Retira a primeira posição, acrescenta um guarda-redes e não aprova vendas.
    const pos = p.posicoes.map((q, i) => ({ pos: q.pos, n: q.n, idadeMax: q.idadeMax, valorMax: q.valorMax, retirada: i === 0 }));
    if (!pos.some((q) => q.pos === 'GR')) pos.push({ pos: 'GR', n: 1, idadeMax: 27, valorMax: 1e6, retirada: false });
    a.comando({ tipo: 'planeamento', escolha: { posicoes: pos, vendas: [] } });
    expect(p.decidido).toBeGreaterThan(0);
    const plano = w.mercado!.recrutamento.porClube.get(c)!;
    if (pos[0].pos !== 'GR' && p.posicoes.length > 1) expect(plano.prioridades.some((x) => x.pos === pos[0].pos)).toBe(false);
    expect(plano.prioridades.some((x) => x.pos === 'GR')).toBe(true);
    expect(p.vendas.every((x) => !x.aprovada)).toBe(true);
    // Avaliação dos objectivos de área no dia.
    for (const x of o.areas!) { const la = avaliarArea(x as ObjArea, a.hoje); expect(['cumprido', 'em curso', 'falhado']).toContain(la.estado); expect(la.pct).toBeGreaterThanOrEqual(0); expect(la.pct).toBeLessThanOrEqual(100); }
    const vd = vistaReunioes(w, c, a.hoje, 0, a.sim!.temporadas.get('ago_mai')).objectivos!;
    expect(vd.decididos!.vArea!.confianca.total).toBeGreaterThanOrEqual(0);
  }, 600000);
});
