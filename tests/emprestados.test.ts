// Emprestados (17/12/2026): relatório mensal do treinador adjunto, separador Emprestados no plantel e devolução ao dono
// de quem se lesiona com gravidade (≥ EMPRESTIMOS.devolucao_lesao_dias).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { Gabinete } from '../src/gabinete/gabinete.ts';
import { emprestadosDe, baseEmprestimo } from '../src/mercado/emprestados.ts';
import { vistaPlantel } from '../src/jogo/vistas.ts';
import { EMPRESTIMOS } from '../src/config/contratosJogador.ts';

let w: World, c: number, dia: number;
type Priv = { mover(j: number, de: number, para: number, dia: number): void; devolucoesPorLesao(s: number): void };

beforeAll(async () => {
  w = await mundo();
  c = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(c);
  dia = new Simulador(w).segunda;
  w.mercado!.util = new MercadoUtilizador(w, w.mercado!, c);
}, 120000);

/** Empresta j do clube `de` ao clube `para` (como o motor faz ao concluir). */
function emprestar(j: number, de: number, para: number) {
  const m = w.mercado!, st = w.jogadores!;
  (m as unknown as Priv).mover(j, de, para, dia);
  m.contratos.emprestimo.set(j, { dono: de, ate: dia + 300, salarioReceptor: 0.6, opcao: 0, obrigacao: false, minutos: 0, base: baseEmprestimo(w, j), ovr0: st.ovrNat(j) });
}

describe('emprestados', () => {
  it('o adjunto manda o relatório mensal e o plantel mostra-os, com os números desde a saída', () => {
    const m = w.mercado!, st = w.jogadores!, outro = w.ligaPorId('POR1').clubes[5];
    const j = m.plantel(c).filter((x) => !m.contratos.emprestimo.has(x)).at(-1)!;
    st.eJogos[j] = 3; st.eMinutos[j] = 200; st.eGolos[j] = 1;
    emprestar(j, c, outro);
    st.eJogos[j] += 4; st.eMinutos[j] += 310; st.eGolos[j] += 2; st.eAssist[j] += 1;
    const e = emprestadosDe(w, c, dia).find((x) => x.j === j)!;
    expect(e).toMatchObject({ clube: outro, jogos: 4, minutos: 310, golos: 2, assist: 1, lesoes: 0, lesaoDias: 0 });
    const g = new Gabinete(w, c);
    g.emprestados(dia);
    const msg = g.mensagens.at(-1)!;
    expect(msg).toMatchObject({ autor: 'adjunto', tipo: 'emprestados' });
    expect(msg.jogadores!.find((x) => x.j === j)!.texto).toMatch(/4 J · 310′ · 2 G · 1 A · sem lesões · OVR/);
    const v = vistaPlantel(w, c, dia);
    expect(v.emprestados.map((x) => x.id)).toContain(st.ids[j]);
    expect(v.principal.map((x) => x.id)).not.toContain(st.ids[j]);
  });

  it('lesão grave: a IA pode devolvê-lo ao dono (uma avaliação por lesão); com o utilizador, decide ele', () => {
    const m = w.mercado!, st = w.jogadores!, L = w.ligaPorId('POR1').clubes;
    // Dez emprestados entre clubes da IA, todos com lesão de 4 meses.
    const js: number[] = [];
    for (let k = 0; k < 10; k++) {
      const de = L[2 + (k % 5)], para = L[8 + (k % 5)];
      const j = m.plantel(de).filter((x) => !m.contratos.emprestimo.has(x))[k];
      emprestar(j, de, para);
      st.indisponivelAte[j] = dia + 120;
      js.push(j);
    }
    (m as unknown as Priv).devolucoesPorLesao(dia);
    const devolvidos = js.filter((j) => !m.contratos.emprestimo.has(j));
    expect(devolvidos.length).toBeGreaterThan(0);
    expect(devolvidos.length).toBeLessThan(10);
    for (const j of devolvidos) expect(m.plantel(st.clube[j])).toContain(j);
    // Os que ficaram não voltam a ser avaliados pela mesma lesão.
    const ficaram = js.filter((j) => m.contratos.emprestimo.has(j));
    for (const j of ficaram) expect(m.contratos.emprestimo.get(j)!.lesaoVista).toBe(dia + 120);
    // Emprestado ao utilizador: só se devolve com lesão grave, e por decisão dele.
    const u = m.util!, dono = L[12];
    const k = m.plantel(dono).filter((x) => !m.contratos.emprestimo.has(x))[0];
    emprestar(k, dono, c);
    st.indisponivelAte[k] = dia + 30;
    expect(u.impedimentoDevolver(k, dia)).toMatch(/lesão/);
    st.indisponivelAte[k] = dia + EMPRESTIMOS.devolucao_lesao_dias + 10;
    (m as unknown as Priv).devolucoesPorLesao(dia);
    expect(m.contratos.emprestimo.has(k)).toBe(true);
    expect(u.avisos.at(-1)!.texto).toMatch(/podes devolvê-lo/);
    expect(u.impedimentoDevolver(k, dia)).toBeNull();
    u.devolver(k, dia);
    expect(st.clube[k]).toBe(dono);
    expect(m.contratos.emprestimo.has(k)).toBe(false);
  });
});
