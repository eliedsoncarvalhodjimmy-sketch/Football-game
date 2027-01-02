// Tabelas: vista "Plantel e projecção" (24/12/2026). Projecção a 1 de Agosto (ligas) e 1 de Setembro (Europa), fixa toda
// a época; nota = 40% força (plantel + treinador) + 30% última posição (Europa: ranking UEFA) + 30% folha salarial;
// promovidos logo abaixo do último que ficou, despromovidos à frente; antes da data, Proj. vazia; gravações antigas.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { calcularProjecao } from '../src/competicoes/projecao.ts';
import { vistaCompeticoes } from '../src/jogo/vistasA4.ts';
import { htmlCompeticoes, type UiComp } from '../src/ui/ecrasA4.ts';
import { PROJECAO } from '../src/config/projecao.ts';
import { completarObjecto, recolherModelos } from '../src/jogo/instantaneo.ts';
import type { RegistoEpoca } from '../src/engine/history.ts';
import type { World } from '../src/engine/world.ts';

const diaDe = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 864e5);
const ui = (x: Partial<UiComp> = {}): UiComp => ({ comp: '', tab: 'Classificação', premio: '', pesq: '', aberto: false, ...x });

describe('Projecção da classificação', () => {
  let w: World, sim: Simulador;
  const ate = (iso: string) => { while (sim.segunda + sim.diaSemana < diaDe(iso)) sim.simularDia(); };

  it('antes de 1 de Agosto: Proj. vazia com a data prevista; o resto das colunas preenchido', async () => {
    w = await mundo(2026); sim = new Simulador(w);
    ate('2026-07-20');
    const t = sim.temporadas.get('ago_mai')!;
    expect(Object.keys(w.projecoes)).toEqual([]);
    const v = vistaCompeticoes(w, 0, t, sim.historico, 'POR1', diaDe('2026-07-20'));
    expect(v.projecao).toEqual({ data: '1 ago 2026', feita: false, europa: false });
    expect(v.tabela!.every((x) => x.proj === null && x.jog > 15 && x.nac >= 0 && x.nac <= x.jog && x.idade > 18 && x.idade < 35 && x.folha > 0)).toBe(true);
    const h = htmlCompeticoes(v, ui({ vistaTab: 'proj' }));
    expect(h).toContain('Plantel e projecção');
    expect(h).toContain('Projecção a 1 ago 2026');
    expect(h).toContain('<b>—</b>');
  }, 300000);

  it('1 de Agosto nas ligas e 1 de Setembro na Europa; nota 40/30/30; fixa apesar de a folha mudar', async () => {
    ate('2026-08-02');
    const p = w.projecoes.POR1;
    expect(p.dia).toBe(diaDe('2026-08-01'));
    expect(p.europa).toBe(false);
    expect(w.projecoes.UCL).toBeUndefined();
    const n = p.linhas.length;
    expect(p.linhas.map((l) => l.proj).sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    for (const l of p.linhas) expect(l.nota).toBeCloseTo(PROJECAO.pesos.forca * l.rf + PROJECAO.pesos.ultima * l.ru + PROJECAO.pesos.folha * l.rs, 1);
    for (let i = 1; i < n; i++) expect(p.linhas[i].nota).toBeGreaterThanOrEqual(p.linhas[i - 1].nota);
    const copia = JSON.stringify(p);
    ate('2026-09-03');
    expect(JSON.stringify(w.projecoes.POR1)).toBe(copia);
    const u = w.projecoes.UCL;
    expect(u.dia).toBe(diaDe('2026-09-01'));
    expect(u.europa).toBe(true);
    // Europa: a "última posição" é a ordem no ranking UEFA de clubes.
    const rk = w.economia!.rankingCoeficiente();
    const porRk = [...u.linhas].sort((a, b) => (rk.get(a.c) ?? 1e4) - (rk.get(b.c) ?? 1e4) || a.c - b.c);
    expect(porRk.map((l) => l.ru)).toEqual(porRk.map((_, i) => i + 1));
    // A folha salarial mostrada é a actual; a projecção não muda com ela.
    const t = sim.temporadas.get('ago_mai')!;
    const c0 = p.linhas[0].c;
    // Compara-se com a folha do próprio dia: entre 1 de Agosto e 3 de Setembro o clube pode vender ou comprar.
    const antes = vistaCompeticoes(w, c0, t, sim.historico, 'POR1', diaDe('2026-09-03')).tabela!.find((x) => x.id === w.clubes[c0].id)!.folha;
    for (const j of w.plantel[c0]) w.jogadores!.salario[j] *= 2;
    const v = vistaCompeticoes(w, c0, t, sim.historico, 'POR1', diaDe('2026-09-03'));
    const linha = v.tabela!.find((x) => x.id === w.clubes[c0].id)!;
    expect(linha.folha).toBeGreaterThan(antes * 1.9);
    expect(linha.proj!.pos).toBe(1);
    expect(v.projecao).toEqual({ data: '1 ago 2026', feita: true, europa: false });
    const h = htmlCompeticoes(v, ui({ vistaTab: 'proj', projDet: w.clubes[c0].id }));
    expect(h).toContain('Força do plantel e treinador (40%)');
    expect(h).toContain('Última posição (30%)');
    expect(h).toContain('Folha salarial (30%)');
    expect(h).toContain('Projecção feita a 1 ago 2026');
    for (const j of w.plantel[c0]) w.jogadores!.salario[j] /= 2;
  }, 300000);

  it('última posição: despromovidos à frente, quem ficou pela ordem, promovidos logo abaixo do último que ficou', () => {
    const l1 = w.ligas.find((l) => l.regras.id === 'POR1')!, l2 = w.ligas.find((l) => l.regras.id === 'POR2')!;
    const a = l1.clubes.slice(0, 6), b = l2.clubes.slice(0, 4);
    const linha = (clube: number) => ({ clube, pj: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, pts: 0 });
    // Época anterior: em POR1 a[0..5] (a[5] desceu); em POR2 b[0..3] (b[0] e b[1] subiram).
    const reg = { grupo: 'ago_mai', epoca: 2025, tabelas: { POR1: a.map(linha), POR2: b.map(linha) } } as unknown as RegistoEpoca;
    const nova1 = [b[1], a[3], b[0], a[0], a[2], a[1], a[4]];
    const r1 = calcularProjecao(w, nova1, 2026, 0, false, reg);
    const ru = (c: number) => r1.linhas.find((l) => l.c === c)!.ru;
    expect([a[0], a[1], a[2], a[3], a[4], b[0], b[1]].map(ru)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const nova2 = [b[2], a[5], b[3]];
    const r2 = calcularProjecao(w, nova2, 2026, 0, false, reg);
    expect([a[5], b[2], b[3]].map((c) => r2.linhas.find((l) => l.c === c)!.ru)).toEqual([1, 2, 3]);
  });

  it('determinista e gravações antigas: o campo nasce vazio (Proj. à espera da próxima data)', async () => {
    const w2 = await mundo(2026), s2 = new Simulador(w2);
    while (s2.segunda + s2.diaSemana < diaDe('2026-08-02')) s2.simularDia();
    expect(JSON.stringify(w2.projecoes.POR1)).toBe(JSON.stringify(w.projecoes.POR1));
    const antigo = { ...(w2 as unknown as Record<string, unknown>) };
    delete antigo.projecoes;
    const novo = await mundo(2026);
    expect(completarObjecto(antigo, recolherModelos({ w: novo }).get('World'), 'World')).toBeNull();
    expect(antigo.projecoes).toEqual({});
  }, 300000);
});
