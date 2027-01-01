// Prompt 16, Bloco A: direcção dos clubes (presidente e director desportivo).
import { ATRIBUTOS_FM } from '../src/config/staffOvr.ts';
import { sincDD } from '../src/staff/ligacao.ts';
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ARQUETIPOS_PRESIDENTE, ATRIBUTOS_DD, EFEITO_PRESIDENTE } from '../src/config/direccao.ts';
import { nivelDD } from '../src/direccao/direccao.ts';
import { valorMercado } from '../src/mercado/valor.ts';

const DIA0 = Math.floor(Date.UTC(2026, 6, 1) / 864e5);
let w: World;
beforeAll(async () => { w = await mundo(); w.economia!.direccao.garantir(DIA0); }, 60000);

/**
 * Mesmo mundo, clubes alternados por reputação: metade com todos os atributos do DD a 4, a outra metade a 18.
 * Devolve, por grupo, o pago ÷ valor de mercado nas compras e o recebido ÷ valor nas vendas (transferências da época).
 */
async function epocaFracoForte() {
  const v = await mundo();
  const dr = v.economia!.direccao;
  dr.garantir(DIA0);
  const cs = [...Array(v.clubes.length).keys()].filter((c) => v.liga[c] >= 0).sort((x, y) => v.reputacao[y] - v.reputacao[x] || x - y);
  const grupo = new Map<number, 'fraco' | 'forte'>();
  cs.forEach((c, i) => { grupo.set(c, i % 2 ? 'fraco' : 'forte'); v.fichas.editar(v.fichas.linha(dr.dd(c)!.id), { atr: Object.fromEntries(ATRIBUTOS_FM.map((a) => [a.id, i % 2 ? 4 : 18])) }); sincDD(v, dr.dd(c)!); });
  // A época inteira, recolhida semana a semana (01/01/2027): `concluidos` é podado durante a época e só guarda os últimos; só contam os negócios feitos.
  const sim = new Simulador(v), m = v.mercado!, vistos = new Set<number>(), feitos: { n: (typeof m.concluidos)[number]; val: number }[] = [];
  const epocas = () => sim.historico.filter((x) => x.grupo === 'ago_mai').length, n0 = epocas();
  while (epocas() === n0) {
    sim.simularSemana();
    for (const n of m.concluidos) if (!vistos.has(n.id)) { vistos.add(n.id); if (n.tipo === 'transferencia' && n.estado === 'concluido' && n.vendedor >= 0 && n.comprador >= 0 && n.oferta > 0) feitos.push({ n, val: valorMercado(v, n.jogador, n.dia, v.economia!.inflacao) }); }
  }
  const r = { fraco: { compras: 0, pago: 0, vCompras: 0, vendas: 0, recebido: 0, vVendas: 0, rc: [] as number[], rv: [] as number[] }, forte: { compras: 0, pago: 0, vCompras: 0, vendas: 0, recebido: 0, vVendas: 0, rc: [] as number[], rv: [] as number[] } };
  for (const { n, val } of feitos) {
    const gc = grupo.get(n.comprador), gv = grupo.get(n.vendedor);
    if (gc) { r[gc].compras++; r[gc].pago += n.oferta; r[gc].vCompras += val; r[gc].rc.push(n.oferta / val); }
    if (gv) { r[gv].vendas++; r[gv].recebido += n.oferta; r[gv].vVendas += val; r[gv].rv.push(n.oferta / val); }
  }
  return r;
}

describe('direcção dos clubes', () => {
  it('todos os clubes das ligas têm presidente e director desportivo; arquétipos e atributos válidos', () => {
    const dr = w.economia!.direccao;
    let n = 0;
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      n++;
      const p = dr.presidente(c)!, d = dr.dd(c)!;
      expect(p, w.clubes[c].id).toBeTruthy();
      expect(d, w.clubes[c].id).toBeTruthy();
      expect(ARQUETIPOS_PRESIDENTE).toContain(p.arquetipo);
      for (const a of ATRIBUTOS_DD) expect(d.atributos[a]).toBeGreaterThanOrEqual(1), expect(d.atributos[a]).toBeLessThanOrEqual(20);
      expect(p.nome.length).toBeGreaterThan(3);
    }
    expect(n).toBeGreaterThan(100);
    // Os cinco arquétipos aparecem.
    expect(new Set(dr.presidentes.filter(Boolean).map((p) => p!.arquetipo)).size).toBe(5);
  });

  it('origem: no modo gerado tudo é "gerado"; no fm27 a maioria vem dos dados reais', () => {
    const dr = w.economia!.direccao;
    const ps = dr.presidentes.filter((x): x is NonNullable<typeof x> => !!x), ds = dr.dds.filter((x): x is NonNullable<typeof x> => !!x);
    const fm = (xs: { origem: string }[]) => xs.filter((x) => x.origem === 'fm27').length / xs.length;
    if (COM_FM27) { expect(fm(ps)).toBeGreaterThan(0.5); expect(fm(ds)).toBeGreaterThan(0.5); }
    else { expect(fm(ps)).toBe(0); expect(fm(ds)).toBe(0); }
  });

  it('determinismo: a mesma semente dá a mesma direcção', async () => {
    const v = await mundo();
    v.economia!.direccao.garantir(DIA0);
    const a = w.economia!.direccao, b = v.economia!.direccao;
    for (let c = 0; c < w.clubes.length; c++) {
      expect(b.presidente(c)?.nome).toBe(a.presidente(c)?.nome);
      expect(b.presidente(c)?.arquetipo).toBe(a.presidente(c)?.arquetipo);
      expect(b.dd(c)?.atributos).toEqual(a.dd(c)?.atributos);
    }
  }, 60000);

  it('o DD é melhor nos clubes de maior reputação (em média)', () => {
    const dr = w.economia!.direccao;
    const cs = [...Array(w.clubes.length).keys()].filter((c) => w.liga[c] >= 0 && dr.dd(c)).sort((x, y) => w.reputacao[y] - w.reputacao[x]);
    const media = (xs: number[]) => xs.reduce((s, c) => s + nivelDD(dr.dd(c)!), 0) / xs.length;
    const k = Math.floor(cs.length / 4);
    expect(media(cs.slice(0, k))).toBeGreaterThan(media(cs.slice(-k)));
  });

  it('efeitos do presidente: neutros sem arquétipo; o ambicioso sobe o objectivo e a pressão, o prudente desce', () => {
    const dr = w.economia!.direccao;
    const c = w.ligaPorId('POR1').clubes[0];
    dr.presidenteUtilizador(c, 'Teste', DIA0);
    expect(dr.efeito(c)).toEqual({ orcamento: 1, divida: 0, paciencia: 1, idolo: 1, objectivo: 0, pressao: 0 });
    expect(EFEITO_PRESIDENTE.ambicioso.objectivo).toBeGreaterThan(EFEITO_PRESIDENTE.prudente.objectivo);
    expect(EFEITO_PRESIDENTE.ambicioso.pressao).toBeGreaterThan(EFEITO_PRESIDENTE.prudente.pressao);
    expect(dr.historico.get(c)!.at(-1)!.texto).toContain('Teste assume a presidência');
  });

  it('o utilizador despede e contrata um DD livre; o despedido vai para os livres', () => {
    const dr = w.economia!.direccao;
    const c = w.ligaPorId('POR1').clubes[1];
    const antigo = dr.dd(c)!;
    dr.despedirDD(c, DIA0, 'teste');
    expect(dr.dd(c)).toBeUndefined();
    expect(dr.livres).toContain(antigo);
    const novo = dr.contratarDD(c, antigo.id, DIA0 + 1, 'teste');
    expect(novo).toBe(antigo);
    expect(dr.dd(c)).toBe(antigo);
    expect(dr.livres).not.toContain(antigo);
  });

  it('mudanças ao longo das épocas: há DD despedidos ou reformados e o histórico regista o porquê', async () => {
    const v = await mundo();
    const sim = new Simulador(v);
    sim.simularEpocas(2);
    const dr = v.economia!.direccao;
    const entradas = [...dr.historico.values()].flat();
    expect(entradas.some((h) => /novo director desportivo/.test(h.texto))).toBe(true);
    for (let c = 0; c < v.clubes.length; c++) if (v.liga[c] >= 0) { expect(dr.presidente(c)).toBeTruthy(); expect(dr.dd(c)).toBeTruthy(); }
    // As abordagens da IA guardam o porquê (DD e necessidade).
    expect(v.mercado!.concluidos.some((n) => n.porque?.startsWith('DD '))).toBe(true);
  }, 300000);

  it('DD fraco (4) contra DD forte (18), no mesmo mundo: o forte paga menos nas compras e recebe mais nas vendas', async () => {
    const r = await epocaFracoForte();
    // Mediana por negócio (a soma era dominada por meia dúzia de estrelas com prémio de jóia/insubstituível, alheio ao DD).
    const med = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b); return o[o.length >> 1]; };
    const q = (x: typeof r.forte) => ({ compra: med(x.rc), venda: med(x.rv) });
    console.log(`fraco: ${r.fraco.compras} compras (mediana pago/valor ${q(r.fraco).compra.toFixed(3)}), ${r.fraco.vendas} vendas (mediana recebido/valor ${q(r.fraco).venda.toFixed(3)}) · forte: ${r.forte.compras} compras (${q(r.forte).compra.toFixed(3)}), ${r.forte.vendas} vendas (${q(r.forte).venda.toFixed(3)})`);
    expect(r.fraco.compras).toBeGreaterThan(20);
    expect(r.forte.compras).toBeGreaterThan(20);
    expect(q(r.forte).compra).toBeLessThan(q(r.fraco).compra);
    expect(q(r.forte).venda).toBeGreaterThan(q(r.fraco).venda);
  }, 400000);
});
