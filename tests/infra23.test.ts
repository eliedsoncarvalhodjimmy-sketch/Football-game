// Prompt 23, secção 8: infraestruturas realistas — 50 épocas aceleradas (semente 2026 + 5), efeitos máximos dos blocos,
// Departamento de Scouting, migração dos níveis antigos, desempenho e tamanho da gravação.
// Bandas (fixadas por nós, registadas em DECISIONS.md):
//  - estádios novos: ≥ 1 em 50 anos no mundo; por liga e década ≤ tecto da IA (3 nas principais, 1 nas outras) + 2 por licença;
//  - ampliações por liga e década ≤ 10; renovações 0,5–3 por clube em 50 anos; fechos de sectores ≤ 0,5 por clube;
//  - licenças perdidas raras mas presentes (≥ 1 nas 6 sementes; ≤ 1% dos clubes-ano por semente); sanções ≤ 5 por semente;
//  - clubes pequenos sem estádio gigante (máximo ≤ 1,15 × o maior pequeno do arranque);
//  - Qualidade/Condição por escalão estáveis (ΔQ ≤ 1,5; C entre 45 e 90 depois da 1.ª década; ordem dos escalões mantida);
//  - projectos cancelados + atrasados raros (≤ 5% dos projectos; ≥ 1 nas 6 sementes);
//  - ocupação de cada liga a ±10 pontos percentuais da do arranque (calibrada pelo Prompt 22) e a ±15% relativos;
//    pressão máxima ≤ 6.
import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import { mundo } from './helpers.ts';
import { simularInfra, type Estat23 } from './infra23Acelerado.ts';
import { G, N23, maxOlheiros, tectoOlheiro, precisaoScout, nivelInstalacao } from '../src/economia/infra23.ts';
import {
  efeitoCamposTreino, efeitoGinasio, efeitoClinica, efeitoReabilitacao, fraccaoVizinhos, reconciliar23, semana23,
} from '../src/economia/infra23Motor.ts';
import { SCOUTING_DEP } from '../src/config/infraestruturas/scouting.ts';
import { N_INFRA } from '../src/club/store.ts';
import { TIPOS_INFRA } from '../src/config/infraestruturas.ts';

const SEMENTES = [2026, 7, 101, 555, 9001, 31337];
const ANOS = 50;

describe('Prompt 23 — infraestruturas em 50 épocas', () => {
  const res: { semente: number; st: Estat23; clubes: number }[] = [];

  it('simula 50 épocas em 6 sementes dentro das bandas', async () => {
    for (const semente of SEMENTES) {
      const w = await mundo(semente);
      const clubes = w.ligas.reduce((a, L) => a + L.clubes.filter((c) => c < w.economia!.clubes.n).length, 0);
      res.push({ semente, st: simularInfra(w, ANOS), clubes });
    }
    let lic = 0, problemas = 0, novos = 0;
    for (const { semente, st, clubes } of res) {
      const msg = `semente ${semente}`;
      const tot = (m: Map<string, number[]>) => [...m.values()].flat().reduce((a, b) => a + (b ?? 0), 0);
      novos += tot(st.novos);
      for (const [l, v] of st.novos) for (const n of v) expect(n ?? 0, `${msg} novos ${l}`).toBeLessThanOrEqual(5);
      for (const [l, v] of st.ampliacoes) for (const n of v) expect(n ?? 0, `${msg} ampliações ${l}`).toBeLessThanOrEqual(10);
      const renov = tot(st.renovacoes) / clubes;
      expect(renov, `${msg} renovações/clube`).toBeGreaterThanOrEqual(0.5);
      expect(renov, `${msg} renovações/clube`).toBeLessThanOrEqual(3);
      expect(st.reducoes / clubes, `${msg} fechos/clube`).toBeLessThanOrEqual(0.5);
      expect(st.licencasPerdidas, `${msg} licenças perdidas`).toBeLessThanOrEqual(0.01 * clubes * ANOS);
      expect(st.sancoes, `${msg} sanções`).toBeLessThanOrEqual(5);
      lic += st.licencasPerdidas;
      expect(st.capMaxPequeno, `${msg} clube pequeno`).toBeLessThanOrEqual(1.15 * st.capMaxPequeno0);
      const pb = st.cancelados + st.atrasados;
      expect(pb, `${msg} cancelados+atrasados`).toBeLessThanOrEqual(0.05 * st.projectos);
      problemas += pb;
      expect(st.pressaoMax, `${msg} pressão`).toBeLessThanOrEqual(6);
      for (const [l, o0] of st.ocupacao0) {
        const o1 = st.ocupacaoFim.get(l)!;
        expect(Math.abs(o1 - o0), `${msg} ocupação ${l} ${o0.toFixed(3)}→${o1.toFixed(3)}`).toBeLessThanOrEqual(0.1);
        expect(Math.abs(o1 / o0 - 1), `${msg} ocupação relativa ${l} ${o0.toFixed(3)}→${o1.toFixed(3)}`).toBeLessThanOrEqual(0.15);
      }
      for (const [nv, a] of st.qcPorEscalao) {
        const ini = a[0], fim = a[a.length - 1];
        expect(Math.abs(fim.q - ini.q), `${msg} ΔQ escalão ${nv}`).toBeLessThanOrEqual(1.5);
        for (const v of a) { expect(v.c, `${msg} C escalão ${nv}`).toBeGreaterThanOrEqual(45); expect(v.c).toBeLessThanOrEqual(90); }
      }
      const q = (nv: number) => st.qcPorEscalao.get(nv)!.at(-1)!.q;
      if (st.qcPorEscalao.has(2)) expect(q(1), `${msg} ordem Q`).toBeGreaterThan(q(2));
      if (st.qcPorEscalao.has(3)) expect(q(2), `${msg} ordem Q`).toBeGreaterThan(q(3));
    }
    expect(novos, 'estádios novos (6 sementes)').toBeGreaterThanOrEqual(1);
    expect(lic, 'licenças perdidas (6 sementes)').toBeGreaterThanOrEqual(1);
    expect(problemas, 'cancelados+atrasados (6 sementes)').toBeGreaterThanOrEqual(1);
    if (process.env.FUTCEO_RELATORIO23) {
      const plano = (m: Map<string, number[]>) => Object.fromEntries([...m].map(([l, v]) => [l, Array.from({ length: 5 }, (_, i) => v[i] ?? 0)]));
      writeFileSync(process.env.FUTCEO_RELATORIO23, JSON.stringify(res.map(({ semente, st, clubes }) => ({
        semente, clubes, novos: plano(st.novos), ampliacoes: plano(st.ampliacoes), renovacoes: plano(st.renovacoes),
        reducoes: st.reducoes, avisos: st.avisos, licencasPerdidas: st.licencasPerdidas, sancoes: st.sancoes, cancelados: st.cancelados,
        atrasados: st.atrasados, projectos: st.projectos, porOrigem: st.porOrigem, motivos: Object.fromEntries(st.motivos),
        pressaoMax: st.pressaoMax, capMaxPequeno: st.capMaxPequeno, capMaxPequeno0: st.capMaxPequeno0, subidas: st.subidas, ms: st.ms,
        qc: Object.fromEntries(st.qcPorEscalao), ocupacao0: Object.fromEntries(st.ocupacao0), ocupacaoFim: Object.fromEntries(st.ocupacaoFim),
      })), null, 1));
    }
  }, 1_800_000);

  it('desempenho: semana das infraestruturas do mundo ≪ 2 s; 50 épocas < 60 s', () => {
    for (const { st } of res) {
      expect(st.ms / (ANOS * 52), 'ms por semana do mundo').toBeLessThan(50);
      expect(st.ms).toBeLessThan(60_000);
    }
  });
});

describe('Prompt 23 — efeitos, scouting, migração e gravação', () => {
  it('efeitos máximos dos blocos (Q 10, C 100) e mínimos (Q 1, C 0)', async () => {
    const w = await mundo(2026), e = w.economia!, x = e.clubes.p23, c = 0, o = c * N23;
    for (let b = 0; b < 6; b++) { x[o + G.Q + b] = 10; x[o + G.C + b] = 100; }
    expect(efeitoCamposTreino(e, c)).toBeCloseTo(2, 6); // +2 pontos ≈ +8% de evolução
    expect(efeitoGinasio(e, c)).toBeCloseTo(1.1, 6);
    expect(efeitoClinica(e, c)).toBeCloseTo(0.8, 6); // −20% lesões
    expect(efeitoReabilitacao(e, c)).toBeCloseTo(0.95, 6); // −25% recaídas (20% das lesões)
    expect(fraccaoVizinhos(e, c)).toBeCloseTo(0.2, 6);
    for (let b = 0; b < 6; b++) { x[o + G.Q + b] = 1; x[o + G.C + b] = 0; }
    expect(efeitoCamposTreino(e, c)).toBeLessThan(-1);
    expect(efeitoClinica(e, c)).toBeGreaterThan(1.1);
    expect(fraccaoVizinhos(e, c)).toBeLessThan(0.05);
  }, 60_000);

  it('Departamento de Scouting: máximo de olheiros, tecto e precisão (Q 3 vs Q 9)', () => {
    expect(maxOlheiros(3)).toBe(6);
    expect(maxOlheiros(9)).toBe(13);
    expect(tectoOlheiro(3, 60)).toBe(9);
    expect(tectoOlheiro(9, 60)).toBe(18);
    expect(tectoOlheiro(9, 100, 2)).toBe(20);
    expect(tectoOlheiro(3, 20, 0)).toBe(7);
    const cob = (q: number) => Math.min(1, SCOUTING_DEP.cobertura_base + SCOUTING_DEP.cobertura_por_q * q);
    const ganho = (q: number, jovens: boolean) => 0.5 + precisaoScout(12, cob(q), 1, jovens);
    const rj = ganho(9, true) / ganho(3, true), rs = ganho(9, false) / ganho(3, false);
    // Nos jovens a cobertura pesa 75%: o departamento faz mais diferença do que nos seniores (30%).
    expect(rj).toBeGreaterThan(1.3);
    expect(rs).toBeGreaterThan(1.05);
    expect(rj).toBeGreaterThan(rs);
  }, 60_000);

  it('migração: gravação sem p23 mantém os níveis antigos das instalações', async () => {
    const w = await mundo(2026), e = w.economia!, s = e.clubes;
    const niveis = Array.from(s.infra);
    s.p23 = new Float64Array(0);
    reconciliar23(e);
    expect(s.p23.length).toBe(s.n * N23);
    for (let c = 0; c < s.n; c++) for (const t of ['treino', 'medico', 'academia'] as const) {
      const i = c * N_INFRA + TIPOS_INFRA.indexOf(t);
      expect(Math.abs(nivelInstalacao(s.p23, c * N23, t) - niveis[i]), `clube ${c} ${t}`).toBeLessThanOrEqual(1);
    }
    // Níveis alterados numa gravação antiga (completada com o modelo): a Qualidade é refeita para bater certo.
    const c = 3, it_ = c * N_INFRA + TIPOS_INFRA.indexOf('treino');
    s.infra[it_] = s.infra[it_] >= 9 ? 3 : 9;
    const alvo = s.infra[it_];
    reconciliar23(e);
    expect(Math.abs(nivelInstalacao(s.p23, c * N23, 'treino') - alvo)).toBeLessThanOrEqual(1);
  }, 60_000);

  it('gravação: p23 ocupa n × 82 × 8 bytes (< 1,5 MB) e a semana é determinística', async () => {
    const a = await mundo(2026), b = await mundo(2026);
    expect(a.economia!.clubes.p23.byteLength).toBe(a.economia!.clubes.n * N23 * 8);
    expect(a.economia!.clubes.p23.byteLength).toBeLessThan(1.5e6);
    const dia = Math.floor(Date.UTC(a.epoca, 8, 1) / 864e5);
    for (const w of [a, b]) for (let c = 0; c < w.economia!.clubes.n; c++) semana23(w.economia!, c, dia, 1);
    expect(Array.from(a.economia!.clubes.caixa)).toEqual(Array.from(b.economia!.clubes.caixa));
    expect(Array.from(a.economia!.clubes.p23)).toEqual(Array.from(b.economia!.clubes.p23));
  }, 60_000); // dois mundos: o tempo por omissão (5 s) só bastava quando o temporizador não chegava a disparar
});
