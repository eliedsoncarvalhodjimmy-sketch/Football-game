// Prompt 35, secção 4: várias obras ao mesmo tempo. Uma por bloco, scouting e estádio em paralelo; cada uma começa, paga e
// acaba na sua data; escolha múltipla com o dinheiro como único limite; cancelar; gravações antigas continuam.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { G, N23, N23_ANTES, N_BLOCOS } from '../src/economia/infra23.ts';
import { semana23, reconciliar23, decidirObraIA, obraBloco } from '../src/economia/infra23Motor.ts';
import { lancarObras, cancelarObra, obrasEmCurso, opcoesObra, parcelas, saldoCom, saldoComObras, type ItemObra } from '../src/economia/obras35.ts';
import { INSTALACOES } from '../src/config/infraestruturas/instalacoes.ts';
import { OBRAS_IA, TIPOS_INFRA } from '../src/config/infraestruturas.ts';
import { N_INFRA } from '../src/club/store.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';

let w: World;
beforeAll(async () => { w = await mundo(); }, 120000);
const DIA = 20640; // 6/7/2026 (segunda-feira)
const TODAS: ItemObra[] = [0, 1, 2, 3, 4, 5].map((bloco) => ({ alvo: 'bloco' as const, bloco, modo: bloco % 2 ? 2 as const : 1 as const }));
const limpo = (c: number) => { const s = w.economia!.clubes; for (let g: number = G.BO_TIPO; g < N23; g++) s.p23[c * N23 + g] = 0; for (const g of [G.PJ_TIPO, G.PJ_FASE, G.PJ_FIM]) s.p23[c * N23 + g] = 0; for (let b = 0; b < N_BLOCOS; b++) { s.p23[c * N23 + G.Q + b] = 5; s.p23[c * N23 + G.C + b] = 60; } const k = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento'); s.obraFim[k] = s.obraSemanal[k] = 0; s.infra[k] = 5; s.caixa[c] = 5e8; };

describe('Prompt 35: obras em simultâneo', () => {
  it('7 obras (6 blocos + scouting) e o estádio começam juntas, pagam o custo certo e acabam cada uma na sua data', () => {
    const e = w.economia!, s = e.clubes, c = w.ligaPorId('POR1').clubes[4], x = s.p23, o = c * N23;
    limpo(c);
    const r = lancarObras(e, c, [...TODAS, { alvo: 'scouting' }, { alvo: 'estadio', projecto: 3 }], DIA);
    expect(r.recusadas).toEqual([]);
    expect(r.feitas).toHaveLength(8);
    const l = obrasEmCurso(e, c, DIA);
    expect(l).toHaveLength(8);
    const kr = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento');
    const fim = new Map(l.filter((q) => q.alvo === 'bloco').map((q) => [q.bloco, q])), acabou = new Map<number, number>(), pago = new Map<number, number>();
    expect(new Set([...fim.values()].map((q) => q.fim)).size).toBeGreaterThan(1);
    const antes = [0, 1, 2, 3, 4, 5].map((b) => x[o + G.Q + b]);
    for (let d = DIA, n = 0; n < 130; n++, d += 7) {
      const p0 = [0, 1, 2, 3, 4, 5].map((b) => x[o + G.BO_PAGO + b]);
      semana23(e, c, d, 1);
      for (let b = 0; b < 6; b++) {
        if (x[o + G.BO_FIM + b]) { pago.set(b, x[o + G.BO_PAGO + b]); expect(x[o + G.BO_PAGO + b]).toBeGreaterThan(p0[b]); }
        else if (!acabou.has(b)) { acabou.set(b, d); expect(x[o + G.Q + b]).toBe(antes[b] + (b % 2 ? 0 : 1)); }
      }
    }
    for (let b = 0; b < 6; b++) {
      const q = fim.get(b)!;
      expect(acabou.get(b)! + 7).toBeGreaterThanOrEqual(q.fim);
      expect(acabou.get(b)!).toBeLessThan(q.fim);
      // Antes da última semana faltava no máximo uma parcela: a última acerta o total.
      expect(q.custo - pago.get(b)!).toBeGreaterThanOrEqual(-1);
      expect(q.custo - pago.get(b)!).toBeLessThanOrEqual(q.semanal * 1.01 + 1);
    }
    expect(s.obraFim[kr]).toBeGreaterThan(DIA);
    expect(s.p23[o + G.SC_CUSTO]).toBeGreaterThan(0);
  });

  it('uma obra por bloco; quem não paga a primeira parcela fica de fora e as outras avançam', () => {
    const e = w.economia!, s = e.clubes, c = w.ligaPorId('POR1').clubes[5];
    limpo(c);
    const op = opcoesObra(e, c), b0 = op.find((q) => q.id === 'b0:1')!, b2 = op.find((q) => q.id === 'b2:2')!;
    s.caixa[c] = b0.entrada + b2.entrada * 0.5;
    const r = lancarObras(e, c, [TODAS[0], { alvo: 'bloco', bloco: 0, modo: 2 }, { alvo: 'bloco', bloco: 2, modo: 2 }], DIA);
    expect(r.feitas).toHaveLength(1);
    // Prompt 37: a falta de caixa diz também quando entra dinheiro.
    expect(r.recusadas.map((q) => q.motivo)).toEqual(['só uma obra por bloco', expect.stringMatching(/^Sem dinheiro para a primeira parcela\./)]);
    expect(opcoesObra(e, c).find((q) => q.id === 'b0:2')!.bloqueio).toBe('Já está em obra');
    expect(opcoesObra(e, c).find((q) => q.id === 'b1:2')!.nome).toBeTruthy();
    expect(() => lancarObras(e, c, [{ alvo: 'bloco', bloco: 9, modo: 1 }], DIA)).toThrow();
  });

  it('parcelas somam o custo; o saldo previsto desce exactamente pelas parcelas', () => {
    const p = parcelas({ custo: 100, mensal: 30, espera: 2 }, 12);
    expect(p.slice(0, 7)).toEqual([0, 0, 30, 30, 30, 10, 0]);
    expect(saldoCom([50, 60, 70, 80], [{ custo: 100, mensal: 30, espera: 1 }])).toEqual([50, 30, 10, -10]);
    const e = w.economia!, c = w.ligaPorId('POR1').clubes[5];
    expect(saldoComObras(e, c, DIA)).toHaveLength(12);
  });

  it('cancelar: pára de pagar, paga a indemnização e o bloco fica livre', () => {
    const e = w.economia!, s = e.clubes, c = w.ligaPorId('POR1').clubes[6];
    limpo(c);
    lancarObras(e, c, TODAS, DIA);
    semana23(e, c, DIA, 1);
    const q = obrasEmCurso(e, c, DIA + 7).find((y) => y.bloco === 3)!, cx = s.caixa[c];
    expect(cancelarObra(e, c, 'bloco', 3, DIA + 7)).toBeNull();
    expect(cx - s.caixa[c]).toBeCloseTo(INSTALACOES.cancelar.obra * (q.custo - q.pago), 0);
    expect(obrasEmCurso(e, c, DIA + 7).map((y) => y.bloco)).toEqual([0, 1, 2, 4, 5]);
    expect(cancelarObra(e, c, 'bloco', 3, DIA + 7)).toBeTruthy();
  });

  it('IA: nunca mais de 3 obras em instalações ao mesmo tempo', () => {
    const e = w.economia!, s = e.clubes, c = w.ligaPorId('ENG1').clubes[3];
    limpo(c);
    for (const q of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const ob = decidirObraIA(e, c, DIA + 30 * q);
      if (ob && !('scouting' in ob)) obraBloco(e, c, ob.bloco, ob.modo, DIA);
      else if (ob) e.iniciarObra(c, 'recrutamento', DIA);
      s.caixa[c] = 5e8;
      expect(obrasEmCurso(e, c, DIA).filter((y) => y.alvo !== 'estadio').length).toBeLessThanOrEqual(OBRAS_IA.simultaneas);
    }
    expect(OBRAS_IA.simultaneas).toBe(3);
  });

  it('gravação antiga: as obras em curso continuam, no bloco certo e com a mesma parcela', () => {
    const e = w.economia!, s = e.clubes, novo = s.p23, c = 7;
    const velho = new Float64Array(s.n * N23_ANTES);
    for (let i = 0; i < s.n; i++) velho.set(novo.subarray(i * N23, i * N23 + N23_ANTES), i * N23_ANTES);
    const o = c * N23_ANTES;
    velho[o + G.BP_BLOCO + 1] = 4; velho[o + G.BP_TIPO + 1] = 2; velho[o + G.BP_FIM + 1] = DIA + 70; velho[o + G.BP_SEMANAL + 1] = 12345;
    s.p23 = velho;
    reconciliar23(e);
    expect(s.p23.length).toBe(s.n * N23);
    expect(s.p23[c * N23 + G.BO_TIPO + 3]).toBe(2);
    const cx = s.caixa[c], q = obrasEmCurso(e, c, DIA).find((y) => y.bloco === 3)!;
    expect(q.fim).toBe(DIA + 70); expect(q.semanal).toBe(12345); expect(cx).toBe(s.caixa[c]);
    s.p23 = novo;
  });

  it('comando do utilizador: várias de uma vez no próprio dia, cancelar uma, e a carreira repete-se igual', async () => {
    const a = new Sessao(fontePacotes()), paises = await a.novoMundo(2026);
    const id = paises.flatMap((p) => p.ligas).find((l) => l.id === 'POR1')!.clubes[0].id;
    a.comecar(id, { nome: 'Presidente', perfilDono: 'dono-banca' } as never);
    const e = a.w!.economia!, ops = opcoesObra(e, a.clube).filter((q) => !q.bloqueio && q.id !== 'e1' && q.id !== 'e2'), vistos = new Set<string>();
    const itens: ItemObra[] = ops.filter((q) => q.grupo[0] === 'b' && !vistos.has(q.grupo) && vistos.add(q.grupo)).map((q) => ({ alvo: 'bloco', bloco: Number(q.grupo[1]), modo: Number(q.id[3]) as 1 | 2 }));
    expect(itens.length).toBeGreaterThan(1);
    a.comando({ tipo: 'obras', itens });
    const l = obrasEmCurso(e, a.clube, a.hoje);
    expect(l.length).toBeGreaterThan(1);
    for (const q of l) expect(q.inicio).toBe(a.hoje);
    a.comando({ tipo: 'cancelarObra', alvo: 'bloco', bloco: l[0].bloco });
    expect(obrasEmCurso(e, a.clube, a.hoje)).toHaveLength(l.length - 1);
    expect(() => a.comando({ tipo: 'cancelarObra', alvo: 'bloco', bloco: l[0].bloco })).toThrow();
  }, 120000);
});
