// 25/12/2026: entrosamento da equipa — quatro componentes; arranque pelo tempo do treinador; os atributos dele decidem
// quanto tempo leva a passar as ideias; gravação e gravações antigas.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ENTROSAMENTO as E } from '../src/config/entrosamento.ts';
import { ATRIBUTOS_TREINADOR } from '../src/config/treinadores.ts';
import { entrosamentoOnze, iniciarCoesao, mesesParaIdeias, onzeHabitual, quimica, semanaCoesao, sincronizarCoesao, velocidadeTreinador, efeitoEntrosamento, alvoResultado } from '../src/equipa/entrosamento.ts';
import { htmlEntrosamento } from '../src/ui/ecrasA4.ts';
import { htmlPlantel } from '../src/ui/ecras.ts';
import type { Treinador } from '../src/coaches/store.ts';

const a = new Sessao(fontePacotes());
beforeAll(async () => {
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
}, 300_000);
const media = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length;

describe('Entrosamento da equipa', () => {
  it('arranque: mede-se pelo tempo do treinador no clube e pelos resultados recentes; o ecrã mostra as quatro partes', () => {
    const w = a.w!, d = a.hoje, cs = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0);
    const anos = (c: number) => (d - w.coesao!.clubes[c]!.desde) / 365;
    const m = (f: (c: number) => boolean) => media(cs.filter(f).map((c) => entrosamentoOnze(w, c, onzeHabitual(w, c), d).total));
    const novo = m((c) => anos(c) < 0.5), um = m((c) => anos(c) >= 0.5 && anos(c) < 1.5), muitos = m((c) => anos(c) >= 1.5);
    console.log(`novo ${novo.toFixed(1)}, ~1 ano ${um.toFixed(1)}, 2+ anos ${muitos.toFixed(1)}`);
    expect(novo).toBeLessThan(um - 5); expect(um).toBeLessThan(muitos + 1);
    const todos = m(() => true);
    expect(todos).toBeGreaterThan(55); expect(todos).toBeLessThan(72);
    // Momento recente (dados reais): melhores resultados, mais entrosamento.
    const c = a.clube, r0 = JSON.stringify(w.coesao), ent0 = w.jogadores!.entrosamento.slice();
    const ar = w.arranqueReal; w.arranqueReal = { momento: new Map([[c, 0.2]]) } as never; const alto = (iniciarCoesao(w, d), w.coesao!.clubes[c]!.resultados);
    w.arranqueReal = { momento: new Map([[c, -0.2]]) } as never; const baixo = (iniciarCoesao(w, d), w.coesao!.clubes[c]!.resultados);
    w.arranqueReal = ar; w.coesao = JSON.parse(r0); w.jogadores!.entrosamento.set(ent0);
    expect(alto).toBeGreaterThan(E.resultados.neutro + 15); expect(baixo).toBeLessThan(E.resultados.neutro - 15);
    // Staff (treinador principal) e Plantel → Entrosamento (com a lista dos jogadores).
    const vs = a.vista({ ecra: 'staff' }), vp = a.vista({ ecra: 'plantel' });
    if (vs.ecra !== 'staff' || vp.ecra !== 'plantel') throw new Error();
    expect(vs.dados.entrosamento!.partes.length).toBe(4);
    expect(htmlEntrosamento(vs.dados.entrosamento)).toContain('Aceitação das tácticas');
    expect(vp.dados.entrosamento!.equipa).toEqual(vs.dados.entrosamento);
    expect(vp.dados.entrosamento!.jogadores.length).toBe(vp.dados.principal.length);
    expect(vp.dados.entrosamento!.jogadores.filter((x) => x.titular).length).toBe(11);
    const h = htmlPlantel(vp.dados, { tab: 'entrosamento', filtro: 'Todos', pesquisa: '' });
    expect(h).toContain('data-tabp="entrosamento" class="on"'); expect(h).toContain('Jogador a jogador');
    expect(Object.values(E.pesos).reduce((x, y) => x + y, 0)).toBeCloseTo(1);
  }, 120_000);

  it('um treinador novo: quem tem melhores atributos passa as ideias mais depressa e chega mais longe; a filosofia próxima custa menos', () => {
    const w = a.w!, st = w.jogadores!, d = a.hoje, cs = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0).slice(0, 24);
    const guarda = { ent: st.entrosamento.slice(), mm: st.minMes.slice(), co: JSON.stringify(w.coesao!.clubes), liga: w.liga.slice(), tr: w.motor!.treinadores.slice() };
    const correr = (x: number, distante: boolean) => {
      st.entrosamento.set(guarda.ent); w.coesao!.clubes = JSON.parse(guarda.co);
      for (let c = 0; c < w.clubes.length; c++) if (!cs.includes(c)) w.liga[c] = -1;
      const meses: number[] = [];
      cs.forEach((c, i) => {
        for (const j of w.plantel[c]) { st.entrosamento[j] = 78; st.minMes[j] = 270; }
        const e = w.coesao!.clubes[c]!; e.filosofia = 80;
        const t = structuredClone(guarda.tr[c]) as Treinador; t.id = `novo${x}${i}`; delete t.daCasa;
        for (const k of ATRIBUTOS_TREINADOR) t.atributos[k] = x;
        t.perfil = distante ? (['catenaccio', 'bloco_medio', 'contra_ataque', 'jogo_directo'].includes(e.estilo) ? 'tiki_taka' : 'catenaccio') : e.estilo;
        meses.push(mesesParaIdeias(w, c, t)); w.motor!.treinadores[c] = t; sincronizarCoesao(w, c, d);
      });
      const m = () => media(cs.map((c) => { const y = entrosamentoOnze(w, c, onzeHabitual(w, c), d); return y.tactica * 0.5 + y.filosofia * 0.5; }));
      const v = [m()];
      for (let k = 1; k <= 52; k++) { semanaCoesao(w, 20733 + (k % 8) * 7, []); if (k === 13 || k === 26 || k === 52) v.push(m()); }
      for (let c = 0; c < w.clubes.length; c++) w.liga[c] = guarda.liga[c];
      const vel = media(cs.map((c) => velocidadeTreinador(w, c, w.motor!.treinadores[c])));
      const mes = media(meses);
      cs.forEach((c) => (w.motor!.treinadores[c] = guarda.tr[c]));
      return { v, vel, mes };
    };
    const elite = correr(17, true), medio = correr(11, true), fraco = correr(6, true), igual = correr(11, false);
    st.entrosamento.set(guarda.ent); w.coesao!.clubes = JSON.parse(guarda.co);
    st.minMes.set(guarda.mm);
    console.log('elite', elite, 'médio', medio, 'fraco', fraco, 'mesma filosofia', igual);
    // A equipa perde ao mudar; recupera ao longo de meses, conforme o treinador.
    expect(medio.v[0]).toBeLessThan(60);
    for (let k = 1; k < 4; k++) { expect(elite.v[k]).toBeGreaterThan(medio.v[k] + 3); expect(medio.v[k]).toBeGreaterThan(fraco.v[k] + 3); }
    const caminho = (r: typeof elite, k: number) => (r.v[k] - r.v[0]) / (r.v[3] - r.v[0]);
    expect(caminho(elite, 2)).toBeGreaterThan(caminho(fraco, 2));
    expect(elite.vel).toBeGreaterThan(medio.vel); expect(medio.vel).toBeGreaterThan(fraco.vel);
    expect(elite.mes).toBeLessThan(medio.mes); expect(medio.mes).toBeLessThan(fraco.mes);
    expect(elite.mes).toBeLessThan(8); expect(fraco.mes).toBeGreaterThan(12); expect(igual.mes).toBeLessThan(4);
    expect(igual.v[0]).toBeGreaterThan(medio.v[0] + 15);
  }, 300_000);

  it('química, resultados e efeito: equipas juntas há mais anos e a ganhar contra o esperado têm mais; a gravação e as antigas', async () => {
    const w = a.w!, k = w.mercado!.contratos, js = onzeHabitual(w, a.clube), d = a.hoje, ch = js.map((j) => k.chegada[j]), fo = js.map((j) => k.formadoClube[j]);
    js.forEach((j) => { k.chegada[j] = d; k.formadoClube[j] = -1; }); const novos = quimica(w, js, d);
    js.forEach((j) => (k.chegada[j] = d - 4 * 365)); const velhos = quimica(w, js, d);
    js.forEach((j, i) => { k.chegada[j] = ch[i]; k.formadoClube[j] = fo[i]; });
    expect(velhos).toBeGreaterThan(novos + 25);
    expect(alvoResultado(1, 0.3)).toBeGreaterThan(alvoResultado(1, 0.9)); expect(alvoResultado(0, 0.9)).toBeLessThan(alvoResultado(0, 0.3));
    expect(efeitoEntrosamento(100)).toBe(0.05); expect(efeitoEntrosamento(0)).toBe(-0.05);
    for (let i = 0; i < 9; i++) a.avancarDia();
    const reg = JSON.parse(JSON.stringify(a.registo));
    const b = new Sessao(fontePacotes()); await b.carregar(reg);
    expect(b.w!.coesao).toEqual(w.coesao);
    const x = w.jogadores!, y = b.w!.jogadores!; let dif = 0;
    for (let j = 0; j < x.n; j++) if (x.entrosamento[j] !== y.entrosamento[j]) dif++;
    expect(dif).toBe(0);
  }, 300_000);
});
