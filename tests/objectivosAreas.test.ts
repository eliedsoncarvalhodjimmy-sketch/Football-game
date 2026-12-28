// Objectivos por áreas e Planeamento de Mercado (24/12/2026; só curto prazo e abordagem de mercado desde 27/12/2026).
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { AREAS, OBJ_AREAS } from '../src/config/objectivosAreas.ts';
import { FOCOS, FOCO_MERCADO, idadeFoco } from '../src/config/focoMercado.ts';
import { confianca, avaliarArea, soCurtoPrazo, type ObjArea } from '../src/gabinete/objectivosAreas.ts';
import { migrarPlaneamento, type PlanoMercado } from '../src/gabinete/planeamento.ts';
import { alvosPara, necessidadeDaPosicao } from '../src/gabinete/recrutamento.ts';
import { correspondeFoco, ligasTopo, recomendarFoco } from '../src/scouting/focoMercado.ts';
import { vistaReunioes } from '../src/jogo/vistaGabinete.ts';

describe('objectivos por áreas', () => {
  it('reunião só com objectivos da época, confiança e Planeamento de Mercado com abordagem', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    for (let k = 0; k < 60 && !a.w!.gabinete!.reuniaoObj; k++) a.avancarDia();
    const w = a.w!, g = w.gabinete!, r = g.reuniaoObj!, c = a.clube, st = w.jogadores!, m = w.mercado!;
    const t = () => a.sim!.temporadas.get('ago_mai');
    expect(r.areas!.prioridades.length).toBe(AREAS.length);
    // Só curto prazo: todos são da época que se planeia.
    expect(r.areas!.lista.length).toBeGreaterThan(0);
    for (const o of r.areas!.lista) { expect(o.ano0).toBe(r.ano); expect(o.id.endsWith(`@${r.ano}-${r.ano}`)).toBe(true); expect(o.rec).toBeLessThan(o.opcoes.length); expect(o.real[o.rec]).toBe('realista'); }
    for (const ar of ['base', 'financeiro']) expect(r.areas!.lista.some((o) => o.area === ar)).toBe(true);
    const v = vistaReunioes(w, c, a.hoje, 0, t()).objectivos!;
    expect(v.aberta!.vArea!.lista.length).toBe(r.areas!.lista.length);
    expect(v.aberta!.vArea!.pareceres.nacional.texto.length).toBeGreaterThan(10);
    // Prioridades e um objectivo mudados; uma prioridade inválida é recusada; um objectivo de longo prazo (comando antigo) ignora-se.
    const o1 = r.areas!.lista.find((o) => o.opcoes.length > 1)!, prioridades = [1, 3, 2, 4, 5];
    await expect(Promise.resolve().then(() => a.comando({ tipo: 'objectivos', escolha: { ...r.proposta, prioridades: [0, 1, 1, 1, 1] } }))).rejects.toThrow();
    a.comando({ tipo: 'objectivos', escolha: { ...r.proposta, prioridades, extras: { ...r.proposta.extras, [o1.id]: o1.opcoes.length - 1, [`liga_lugar@${r.ano}-${r.ano + 4}`]: 1 } } });
    const o = g.objectivos.get(r.ano)!;
    expect(o.prioridades).toEqual(prioridades);
    expect(o.areas!.find((x) => x.id === o1.id)!.escolha).toBe(o1.opcoes.length - 1);
    // Gravações antigas: os objectivos de médio e longo prazo saem.
    const velho = { ...o1, id: 'x', tipo: 'epocas_cont', ate: r.ano + 2 } as unknown as ObjArea, curtoVelho = { ...o1, ate: r.ano } as unknown as ObjArea;
    expect(soCurtoPrazo([velho, curtoVelho]).map((x) => x.id)).toEqual([o1.id]);
    // Confiança: tudo cumprido numa área crítica pesa mais do que numa de prioridade muito baixa.
    const l = (area: (typeof AREAS)[number], pct: number) => ({ id: area, area, objectivo: '', actual: '', estado: 'em curso' as const, pct });
    const alta = confianca([1, 5, 5, 5, 5], [], [l('base', 100), l('nacional', 0)]).total, baixa = confianca([5, 5, 5, 1, 5], [], [l('base', 100), l('nacional', 0)]).total;
    expect(alta).toBeGreaterThan(baixa);

    // Planeamento de Mercado: abre a 30 de Junho com as posições (motivo, perfil e prioridade) e uma abordagem recomendada.
    for (let k = 0; k < 10 && !g.planeamento; k++) a.avancarDia();
    const p = g.planeamento!;
    expect(a.hoje).toBeGreaterThanOrEqual(Math.round(Date.UTC(r.ano, OBJ_AREAS.planeamento.mes, OBJ_AREAS.planeamento.dia) / 864e5));
    expect(p.posicoes.length).toBeGreaterThan(0);
    for (const q of p.posicoes) { expect(q.prioridade).toBeGreaterThanOrEqual(1); expect(q.prioridade).toBeLessThanOrEqual(5); expect(q.porque.length).toBeGreaterThan(5); expect(q.idade[0]).toBeLessThan(q.idade[1]); }
    expect(p.posicoes.map((q) => q.prioridade)).toEqual(p.posicoes.map((q) => q.prioridade).sort((x, y) => x - y));
    expect(FOCOS).toContain(p.recomendado);
    expect(recomendarFoco(w, c, p.dia).foco).toBe(p.recomendado);
    const vp = vistaReunioes(w, c, a.hoje, 0, t()).planeamento!;
    expect(vp.aberto).toBe(true);
    expect('orcamento' in vp || 'vendas' in vp).toBe(false);
    // Um planeamento gravado no formato antigo passa ao novo sem perder a data.
    const antigo = { ano: p.ano, dia: p.dia, decidido: 0, modo: null, orcamento: {}, vendas: [], posicoes: [] } as unknown as PlanoMercado;
    const mig = migrarPlaneamento(w, c, antigo, o, a.hoje);
    expect(mig.dia).toBe(p.dia); expect(mig.recomendado).toBe(p.recomendado); expect(mig.posicoes.length).toBe(p.posicoes.length);

    expect(() => a.comando({ tipo: 'planeamento', escolha: { foco: 'xpto' as never } })).toThrow();
    const listados = m.plantel(c).filter((j) => m.contratos.listado[j]).length, nMsg = g.mensagens.length;
    a.comando({ tipo: 'planeamento', escolha: { foco: 'livres' } });
    expect(p.foco).toBe('livres'); expect(p.decidido).toBeGreaterThan(0);
    expect(m.plantel(c).filter((j) => m.contratos.listado[j]).length).toBe(listados); // ninguém é posto à venda pela reunião
    const plano = m.recrutamento.porClube.get(c)!;
    expect(plano.foco).toBe('livres');
    expect(plano.prioridades.length).toBe(p.posicoes.length);
    expect(g.mensagens.length).toBeGreaterThan(Math.min(nMsg, 1));

    // Cada abordagem muda os nomes que o chefe traz: os que correspondem vêm primeiro.
    const dia = a.hoje, n = necessidadeDaPosicao(w, c, p.posicoes[0]);
    let comNomes = 0;
    for (const f of FOCOS) {
      plano.foco = f;
      const al = alvosPara(w, c, n, dia), serve = correspondeFoco(w, c, f, dia), ok = al.map((x) => serve(x.j));
      expect(al.length).toBeLessThanOrEqual(3);
      expect(new Set(al.map((x) => x.j)).size).toBe(al.length);
      if (ok[0]) comNomes++;
      if (f === 'livres' || f === 'emprestimos') for (const x of al) if (x.preco === 0) expect(serve(x.j)).toBe(true);
    }
    expect(comNomes).toBeGreaterThanOrEqual(3);
    // As ligas dos olheiros acompanham a abordagem e a revisão de Janeiro mantém-na.
    plano.foco = 'ligas_alternativas';
    const topo = ligasTopo(w);
    m.recrutamento.definir(c, dia, true);
    expect(m.recrutamento.porClube.get(c)!.foco).toBe('ligas_alternativas');
    m.recrutamento.porClube.get(c)!.foco = 'jovens';
    m.recrutamento.definir(c, dia, true);
    for (const q of m.recrutamento.porClube.get(c)!.prioridades) expect(q.idade).toEqual([17, FOCO_MERCADO.jovens.idade]);
    expect(idadeFoco('veteranos', [18, 26])).toEqual([...FOCO_MERCADO.veteranos.idade]);
    expect(topo.size).toBe(FOCO_MERCADO.ligas_alternativas.topo);
    // Os clubes da IA não têm abordagem (planeiam como antes).
    expect([...m.recrutamento.porClube].filter(([k, x]) => k !== c && x.foco).length).toBe(0);
    void st;
    // Avaliação dos objectivos de área no dia.
    for (const x of o.areas!) { const la = avaliarArea(x, a.hoje); expect(['cumprido', 'em curso', 'falhado']).toContain(la.estado); expect(la.pct).toBeGreaterThanOrEqual(0); expect(la.pct).toBeLessThanOrEqual(100); }
    const vd = vistaReunioes(w, c, a.hoje, 0, t()).objectivos!;
    expect(vd.decididos!.vArea!.confianca.total).toBeGreaterThanOrEqual(0);
  }, 600000);

  it('comandos antigos do planeamento (posições e vendas) continuam a aplicar-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[4].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    for (let k = 0; k < 70 && !a.w!.gabinete!.planeamento; k++) a.avancarDia();
    const w = a.w!, p = w.gabinete!.planeamento!, tira = p.posicoes[0]?.pos;
    const pos = p.posicoes.map((q, i) => ({ pos: q.pos as string, n: 1, idadeMax: 29, valorMax: 0, retirada: i === 0 }));
    if (!pos.some((q) => q.pos === 'GR')) pos.push({ pos: 'GR', n: 1, idadeMax: 27, valorMax: 1e6, retirada: false });
    a.comando({ tipo: 'planeamento', escolha: { posicoes: pos, vendas: [] } as never });
    const plano = w.mercado!.recrutamento.porClube.get(a.clube)!;
    if (tira && tira !== 'GR') expect(plano.prioridades.some((x) => x.pos === tira)).toBe(false);
    if (tira !== 'GR') expect(plano.prioridades.some((x) => x.pos === 'GR')).toBe(true);
    expect(p.foco).toBe(p.recomendado);
  }, 600000);
});
