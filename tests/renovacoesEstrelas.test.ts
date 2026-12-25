// 24/12/2026 (teste de 5 épocas com os dados reais): estrelas que acabavam sem clube.
//   1. uma renovação da IA nunca encurta o contrato;
//   2. "quero um clube mais forte" mede-se contra o n-ésimo clube do mundo (perto do topo não há desafio maior);
//   3. as estrelas livres são conhecidas de todos e um clube à altura que reforcem aborda-as (não ficam 400 dias livres).
// 25/12/2026: 4. as estrelas dos grandes clubes renovam quase sempre (o clube insiste e paga o que pedem).
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { FIM_CONTRATO as FC } from '../src/config/contratosJogador.ts';
import { IA_MERCADO as IA } from '../src/config/negociacao.ts';
import type { World } from '../src/engine/world.ts';

let w: World, sim: Simulador;
beforeAll(async () => { w = await mundo(2026); sim = new Simulador(w); }, 120000);

describe('renovações e estrelas livres (24/12/2026)', () => {
  it('recusa por ambição: nunca num clube ao nível do topo do mundo; possível num clube bem abaixo', () => {
    const m = w.mercado!, st = w.jogadores!, dia = sim.segunda;
    const topo = m.reputacaoTopo(dia);
    expect(topo).toBe([...w.reputacao].sort((a, b) => b - a)[FC.recusa.topo_n - 1]);
    const grande = w.clubes.findIndex((_, c) => w.reputacao[c] >= topo && w.liga[c] >= 0);
    const melhor = [...Array(st.clube.length).keys()].filter((j) => st.clube[j] >= 0).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
    const clubeDele = st.clube[melhor];
    try {
      st.clube[melhor] = grande;
      expect(m.recusaRenovar(melhor, grande, dia)).toBe(0);
      const pequeno = w.clubes.findIndex((_, c) => w.liga[c] >= 0 && 35 + 0.6 * w.reputacao[c] < st.ovrNat(melhor) - 15 && 35 + 0.6 * w.reputacao[c] < 35 + 0.6 * topo - 15);
      expect(m.recusaRenovar(melhor, pequeno, dia)).toBeGreaterThan(0);
    } finally { st.clube[melhor] = clubeDele; }
  });

  it('uma estrela livre assina num clube que reforça em poucas semanas; nenhuma renovação encurta um contrato', () => {
    const m = w.mercado!, st = w.jogadores!;
    const dia0 = sim.segunda + sim.diaSemana;
    // A estrela: o melhor jogador com até 30 anos de um clube da IA, posta livre.
    const j = [...Array(st.clube.length).keys()].filter((x) => st.clube[x] >= 0 && st.idade(x, dia0) <= 30 && w.liga[st.clube[x]] >= 0)
      .sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
    const de = st.clube[j];
    w.plantel[de] = w.plantel[de].filter((x) => x !== j);
    m.tornarLivre(j, dia0);
    expect(m.livresTopo(sim.segunda + 7)[0]).toBe(j);
    const antes = new Map<number, [number, number]>();
    for (let x = 0; x < st.clube.length; x++) if (st.clube[x] >= 0) antes.set(x, [st.clube[x], st.fimContrato[x]]);
    for (let d = 0; d < 7 * 6 && st.clube[j] < 0; d++) sim.simularDia();
    expect(st.clube[j]).toBeGreaterThanOrEqual(0);
    expect(st.ovrNat(j)).toBeGreaterThanOrEqual(m.planos.obter(st.clube[j], sim.segunda).nivel);
    // E num clube à altura (não no primeiro pequeno que aparece).
    expect(35 + 0.6 * w.reputacao[st.clube[j]]).toBeGreaterThanOrEqual(Math.min(st.ovrNat(j), 35 + 0.6 * m.reputacaoTopo(sim.segunda)) - IA.estrela_livre.margem_prestigio);
    // Até aos 30 anos, uma estrela mundial só vai para uma liga do topo (25/12/2026: nunca Boca ou River aos 23).
    const forca = (c: number) => w.ligas[w.liga[c]].regras.forca_desportiva, max = Math.max(...w.ligas.map((l) => l.regras.forca_desportiva));
    expect(forca(st.clube[j])).toBeGreaterThanOrEqual(max - IA.estrela_livre.liga.forca);
    // Quem ficou no mesmo clube nunca viu o fim do contrato recuar.
    let recuou = 0;
    for (const [x, [c, f]] of antes) if (st.clube[x] === c && st.fimContrato[x] < f) recuou++;
    expect(recuou).toBe(0);
  }, 180000);

  it('estrelas dos grandes clubes no último ano: quase todas renovam (ou são vendidas) em 2 meses', () => {
    const m = w.mercado!, st = w.jogadores!, EG = IA.estrela_grande;
    const dia0 = sim.segunda + sim.diaSemana;
    const alvo: [number, number, number][] = [];
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || w.reputacao[c] < EG.reputacao || m.util?.clube === c) continue;
      const pl = w.plantel[c].filter((j) => st.clube[j] === c && !m.contratos.emprestimo.has(j)).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 5);
      for (const j of pl) if (st.idade(j, dia0) <= EG.idade_max - 1 && m.contratos.preContrato[j] < 0) { st.fimContrato[j] = dia0 + 300; alvo.push([j, c, st.fimContrato[j]]); }
    }
    expect(alvo.length).toBeGreaterThan(10);
    for (let d = 0; d < 63; d++) sim.simularDia();
    const sairiam = alvo.filter(([j, c, f]) => st.clube[j] === c && st.fimContrato[j] <= f).length;
    expect(sairiam / alvo.length).toBeLessThanOrEqual(0.1);
  }, 180000);
});
