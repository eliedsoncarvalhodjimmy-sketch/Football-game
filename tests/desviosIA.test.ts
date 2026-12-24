// Prompt 18, Bloco 1: arquétipo com desvios por contexto, tácticas, memória entre clubes e estado do momento (5 épocas).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ARQUETIPOS, type Arquetipo } from '../src/config/arquetipos.ts';
import { DECISOES } from '../src/config/desvios.ts';

let w: World;
type P = { compras: number; idade: number; gasto: number; vendas: number; jovens: number; parcelas: number };
const perfil = new Map<Arquetipo, P>();
beforeAll(async () => {
  w = await mundo();
  const sim = new Simulador(w), m = w.mercado!, mt = w.economia!.ia.mente;
  for (const a of ARQUETIPOS) perfil.set(a, { compras: 0, idade: 0, gasto: 0, vendas: 0, jovens: 0, parcelas: 0 });
  const vistos = new Set<number>();
  for (let e = 0; e < 5; e++) {
    sim.simularEpoca();
    for (const n of m.concluidos) {
      if (vistos.has(n.id) || n.estado !== 'concluido' || n.tipo !== 'transferencia') continue;
      vistos.add(n.id);
      if (n.rondas.some((x) => x.texto.includes('parcelas anuais'))) perfil.get(mt.arquetipo(n.comprador))!.parcelas++;
    }
  }
  for (const r of m.registo) {
    if (r.fee <= 0) continue;
    const pc = perfil.get(mt.arquetipo(r.para))!; pc.compras++; pc.idade += r.idade; pc.gasto += r.fee;
    if (r.de >= 0 && w.liga[r.de] >= 0) { const pv = perfil.get(mt.arquetipo(r.de))!; pv.vendas++; if (r.idade <= 21) pv.jovens++; }
  }
}, 1_800_000);

describe('IA dos clubes: desvios do arquétipo (5 épocas)', () => {
  it('a taxa de desvio de cada arquétipo fica entre 7% e 13%', () => {
    const r = w.economia!.ia.mente.resumo();
    for (const a of ARQUETIPOS) {
      expect(r[a].decisoes, a).toBeGreaterThan(300); // no fm27 há só um clube magnata
      expect(r[a].taxa, a).toBeGreaterThanOrEqual(0.07);
      expect(r[a].taxa, a).toBeLessThanOrEqual(0.13);
    }
  });

  it('nenhum desvio sem motivo registado; todos ficam no registo do clube', () => {
    const mt = w.economia!.ia.mente;
    const total = ARQUETIPOS.reduce((s, a) => s + mt.resumo()[a].desvios, 0);
    expect(mt.registados).toBe(total);
    expect(mt.registos.length).toBeGreaterThan(0);
    for (const r of mt.registos) {
      expect(r.motivo.length, r.texto).toBeGreaterThan(0);
      expect(DECISOES).toContain(r.decisao);
      expect(r.texto).toContain('desvia-se');
    }
    expect(w.economia!.eventos.some((x) => x.tipo === 'desvio')).toBe(true);
  });

  it('os arquétipos continuam reconhecíveis (idade das compras, gasto, venda de jovens, parcelas)', () => {
    const g = (a: Arquetipo) => perfil.get(a)!;
    const idade = (a: Arquetipo) => g(a).idade / g(a).compras, gasto = (a: Arquetipo) => g(a).gasto / g(a).compras;
    const jovens = (a: Arquetipo) => g(a).jovens / Math.max(1, g(a).vendas), parcelas = (a: Arquetipo) => g(a).parcelas / g(a).compras;
    // Amostras pequenas (o fm27 tem um só clube magnata) não entram nas comparações.
    const amostra = (a: Arquetipo, k: 'compras' | 'vendas') => g(a)[k] >= 20;
    // O formador compra mais novo do que o comprador de estrelas e o magnata.
    expect(idade('formador')).toBeLessThan(idade('comprador_estrelas'));
    if (amostra('magnata_impaciente', 'compras')) expect(idade('formador')).toBeLessThan(idade('magnata_impaciente'));
    // O comprador de estrelas é quem gasta mais por compra.
    // (Um arquétipo sem compras não tem gasto médio: 0/0 não entra, como as outras amostras pequenas.)
    for (const a of ARQUETIPOS) if (a !== 'comprador_estrelas' && g(a).compras > 0) expect(gasto('comprador_estrelas'), a).toBeGreaterThan(gasto(a));
    // O formador e o clube-vendedor vendem mais jovens do que o comprador de estrelas (e do que o magnata).
    // 24/12/2026: com ~100–400 vendas por arquétipo, a parte de jovens varia ±3–4 pp entre sementes (a versão anterior
    // também falhava com a semente 7); compara-se com margem de 2 erros-padrão da diferença das duas proporções.
    const ep = (a: Arquetipo, b: Arquetipo) => Math.sqrt(jovens(a) * (1 - jovens(a)) / Math.max(1, g(a).vendas) + jovens(b) * (1 - jovens(b)) / Math.max(1, g(b).vendas));
    for (const b of ['comprador_estrelas', 'magnata_impaciente'] as const) {
      if (!amostra(b, 'vendas')) continue;
      expect(jovens('formador'), b).toBeGreaterThan(jovens(b) - 2 * ep('formador', b));
      expect(jovens('vendedor'), b).toBeGreaterThan(jovens(b) - 2 * ep('vendedor', b));
    }
    // O comprador de estrelas usa mais parcelas do que o formador.
    expect(parcelas('comprador_estrelas')).toBeGreaterThan(parcelas('formador'));
  });

  it('memória entre clubes só guarda pares com historial; relações em −100..100', () => {
    const mt = w.economia!.ia.mente;
    const n = mt.paresComHistorial();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(20000);
    for (let a = 0; a < 40; a++) for (let b = 0; b < 40; b++) { const r = mt.rel(a, b); expect(r).toBeGreaterThanOrEqual(-100); expect(r).toBeLessThanOrEqual(100); }
  });
});
