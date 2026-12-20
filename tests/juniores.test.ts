// 18/12/2026: juniores — tecto de valor no Sub-18, crescimento por escalão, decisões da IA (promover/ritmo), destaques
// das competições juvenis, relatório quinzenal do chefe juvenil e pedidos dos treinadores dos escalões.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JUNIORES as JN } from '../src/config/academia.ts';
import { ESC } from '../src/academia/academia.ts';
import { valorMercado } from '../src/mercado/valor.ts';
import { valorAlvo } from '../src/mercado/valores.ts';
import { POSICOES } from '../src/config/papeis.ts';

describe('Juniores', () => {
  it('valor, crescimento, IA, destaques, relatório quinzenal e pedidos', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, ac = w.academia!, c = a.clube;
    // Tecto no Sub-18 e crescimento por escalão.
    let sub18 = 0;
    for (let k = 0; k < w.clubes.length; k++) for (const j of ac.sub18[k] ?? []) {
      sub18++;
      expect(valorMercado(w, j, a.hoje)).toBeLessThanOrEqual(JN.tecto_valor_sub18 + 1);
      expect(ac.multEscalao(j, a.hoje)).toBe(1);
    }
    expect(sub18).toBeGreaterThan(100);
    const novo21 = ac.sub21.flat().find((j) => st.idade(j, a.hoje) < JN.idade_sub21_novos + 1);
    if (novo21 !== undefined) expect(ac.multEscalao(novo21, a.hoje)).toBeCloseTo(1 + JN.bonus_sub21_novos);

    for (let k = 0; k < 10; k++) a.avancar();
    // IA: ritmo no Sub-21 para quem não joga e nenhum júnior valioso parado com lugar na equipa principal.
    expect(ac.ritmo.size).toBeGreaterThan(10);
    expect(ac.ritmo.has(c)).toBe(false);
    expect([...ac.ritmo.values()].flat().some((j) => ac.ligas.jogos[j] > 0)).toBe(true);
    expect(ac.promovidos.some((p) => p.motivo === 'valor') || ac.sub21.flat().every((j) => valorAlvo(w, j, a.hoje, 1) < JN.ia.promover_valor)).toBe(true);
    // Destaques de todas as ligas, seguidos por outros clubes.
    expect(ac.destaques.size).toBeGreaterThan(20);
    expect([...ac.interesse.values()].some((n) => n > 0)).toBe(true);
    // Relatório quinzenal do chefe juvenil.
    const g = w.gabinete!;
    const rel = g.mensagens.filter((m) => m.tipo === 'juvenil' && m.autor === 'juvenil');
    expect(rel.length).toBeGreaterThanOrEqual(2);
    expect(rel.at(-1)!.linhas.some((l) => /Sub-21/.test(l))).toBe(true);
    // Pedido: sem guarda-redes no Sub-21, o treinador pede ao chefe de recrutamento para falar com o presidente.
    ac.sub21[c] = ac.sub21[c].filter((j) => POSICOES[st.posNat[j]] !== 'GR');
    g.pedidosJuvenis(a.hoje + 200);
    const ped = g.mensagens.at(-1)!;
    expect(ped.autor).toBe('recrutamento');
    expect(ped.titulo).toMatch(/Sub-21/);
    expect(ped.linhas.some((l) => /guarda-redes/.test(l))).toBe(true);
    expect(ped.jogadores?.some((x) => ac.escalao[x.j] === ESC.sub18 || ac.escalao[x.j] === ESC.nenhum)).toBe(true);
  }, 900_000);
});
