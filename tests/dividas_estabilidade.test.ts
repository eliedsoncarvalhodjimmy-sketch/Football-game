// Prompt 12, Bloco 6: 10 épocas do mundo inteiro com dívida por contratos, renegociação da IA e consequências dos
// atrasos — sem vaga de falências, sem dívidas a desaparecer, sem valores negativos nem NaN. Semana do mundo: mediana de
// 3 corridas da mesma época até 2 s e nenhuma semana acima de 3,5 s (config/desempenho.ts, DECISIONS 262).
import { describe, expect, it } from 'vitest';
import { DESEMPENHO } from '../src/config/desempenho.ts';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';

describe('Bloco 6: 10 épocas', () => {
  it('sem vaga de falências nem dívidas a desaparecer; a IA renegoceia; nenhum valor negativo ou NaN', async () => {
    const w = await mundo();
    const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
    const sim = new Simulador(w);
    const clubes = w.ligas.flatMap((l) => l.clubes);
    const n = clubes.length;
    const grupos = [...sim.temporadas.keys()];
    const admin: number[] = [], crise: number[] = [];
    let semanaMax = 0, adminAntes = 0, aceitesIA = 0;
    const vistos = new Set<number>();
    for (let k = 1; k <= 10; k++) {
      while (grupos.some((gr) => sim.historico.filter((r) => r.grupo === gr).length < k)) {
        const t = performance.now();
        sim.simularSemana();
        semanaMax = Math.max(semanaMax, performance.now() - t);
        for (const p of g.pedidos) if (p.origem === 'ia' && p.estado === 'aceite' && !vistos.has(p.id)) { vistos.add(p.id); aceitesIA++; }
      }
      const a = e.eventos.filter((x) => x.tipo === 'administracao').length;
      admin.push(a - adminAntes);
      adminAntes = a;
      // Clubes em jogo nesta época (os que saem para o exterior deixam de ter saúde actualizada); saúde do último fecho de mês.
      crise.push(w.ligas.flatMap((l) => l.clubes).filter((c) => s.saude[c] >= 2).length);
      // Saldos coerentes com os contratos (nenhuma dívida some sem pagamento) e nada negativo ou NaN.
      for (const c of clubes) {
        expect(Number.isFinite(s.caixa[c])).toBe(true);
        expect(Math.abs(e.dividas.soma(c) - (s.dividaBanco[c] + s.dividaDono[c] + s.dividaOutros[c]))).toBeLessThan(1);
        for (const x of e.dividas.de(c)) for (const v of [x.capital, x.prestacao, x.juro, x.meses, x.final]) {
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
    console.log(`administrações por época ${admin.join('/')} · clubes em crise ${crise.join('/')} · acordos da IA ${aceitesIA} · semana máx ${Math.round(semanaMax)} ms`);
    // Sem vaga: cada época dentro da faixa da Fase 3 (no máximo 1,5 % dos clubes em administração); no total, no máximo 6 %
    // (antes do Prompt 12 eram 26–37 em 10 épocas, 3–4 %); clubes em crise ou administração abaixo de 18 % (antes do
    // Prompt 12 até ~124, 14 %; com as campanhas dos adeptos e a venda de acções ~80, 9 %: docs/relatorios/financas_dividas.md).
    for (const a of admin) expect(a).toBeLessThanOrEqual(0.015 * n);
    expect(admin.reduce((t, x) => t + x, 0)).toBeLessThanOrEqual(0.06 * n);
    expect(Math.max(...crise)).toBeLessThan(0.18 * n);
    // A dívida não desaparece do mundo: continua a haver contratos com outros credores além do banco e do dono.
    expect(clubes.filter((c) => e.dividas.de(c).some((x) => x.credor !== 'banco' && x.credor !== 'dono')).length).toBeGreaterThan(0.05 * n);
    expect(aceitesIA).toBeGreaterThan(0.2 * n);
    expect(semanaMax).toBeLessThan(DESEMPENHO.semana_teto_ms);
  }, 900000);

  it('semana do mundo: mediana de 3 corridas da mesma época dentro do alvo, nenhuma semana acima do teto', async () => {
    // A semana mais lenta de uma corrida varia ~±0,3 s com a carga da máquina; a mesma semente repete o mesmo trabalho,
    // por isso a mediana de 3 corridas mede o motor e não o ruído.
    const maximos: number[] = [];
    for (let i = 0; i < DESEMPENHO.semana_corridas; i++) {
      const sim = new Simulador(await mundo());
      let max = 0;
      const n = sim.historico.length;
      while (sim.historico.length === n) {
        const t = performance.now();
        sim.simularSemana();
        max = Math.max(max, performance.now() - t);
      }
      maximos.push(max);
    }
    const mediana = [...maximos].sort((a, b) => a - b)[Math.floor(maximos.length / 2)];
    console.log(`semana máx por corrida ${maximos.map(Math.round).join('/')} ms · mediana ${Math.round(mediana)} ms`);
    expect(mediana).toBeLessThanOrEqual(DESEMPENHO.semana_alvo_ms);
    for (const m of maximos) expect(m).toBeLessThan(DESEMPENHO.semana_teto_ms);
  }, 900000);
});
