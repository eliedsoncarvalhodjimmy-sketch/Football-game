// Conhecimento Táctico (CT) do treinador por fase (docs/tactics/estilos, secção 0) e o efeito no motor 2D.
import { describe, expect, it } from 'vitest';
import { ctTreinador, mediaCt } from '../src/coaches/ct.ts';
import { CT, CT_MINIMO, FASES_CT } from '../src/config/match2d/ct.ts';
import { deficeCt } from '../src/engine/match2d/ct.ts';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { ESTILOS_2D } from '../src/config/match2d/estilos.ts';

const tr = (id: string, tactica: number, perfil = 'tiki_taka') => ({ id, perfil, atributos: { tactica } });

describe('CT do treinador: 7 valores, o Conhecimento táctico é a média', () => {
  it('os dados do utilizador: 8 estilos × 7 fases, mínimos entre 1 e 20', () => {
    expect(Object.keys(CT_MINIMO)).toHaveLength(8);
    for (const m of Object.values(CT_MINIMO)) for (const f of FASES_CT) { expect(m[f]).toBeGreaterThanOrEqual(1); expect(m[f]).toBeLessThanOrEqual(20); }
    expect(CT_MINIMO.futebol_total.ATQ_CRIACAO).toBe(17);
    expect(CT_MINIMO.jogo_direto.ATQ_CONSTRUCAO).toBe(6);
  });

  it('derivados: deterministas, entre 1 e 20, com média igual ao atributo e variação entre fases', () => {
    for (const tac of [3, 8, 12, 17, 20]) for (let k = 0; k < 20; k++) {
      const t = tr(`t${k}`, tac), ct = ctTreinador(t);
      expect(ctTreinador(t)).toEqual(ct);
      for (const f of FASES_CT) { expect(ct[f]).toBeGreaterThanOrEqual(1); expect(ct[f]).toBeLessThanOrEqual(20); }
      if (tac > 4 && tac < 17) expect(Math.abs(mediaCt(ct) - tac)).toBeLessThan(0.5);
    }
    const varia = Array.from({ length: 20 }, (_, k) => { const ct = ctTreinador(tr(`v${k}`, 12)); return Math.max(...FASES_CT.map((f) => ct[f])) - Math.min(...FASES_CT.map((f) => ct[f])); });
    expect(varia.reduce((s, x) => s + x, 0) / varia.length).toBeGreaterThan(3);
  });

  it('guardados: usam-se tal como estão', () => {
    const ct = Object.fromEntries(FASES_CT.map((f, i) => [f, 5 + i])) as Record<string, number>;
    expect(ctTreinador({ ...tr('g', 10), ct })).toEqual(ct);
  });
});

describe('CT no motor 2D: abaixo do mínimo a fase degrada (proporcional), não desaparece', () => {
  const motor = (ct?: number, estilo: 'tiki_taka' | 'neutro' = 'tiki_taka') => new Motor2D({ semente: 'ct', equipas: [
    { nome: 'A', formacao: '4-3-3', estilo, ct: ct === undefined ? undefined : Object.fromEntries(FASES_CT.map((f) => [f, ct])), jogadores: gerarEquipa2D('a', 70, '4-3-3') },
    { nome: 'B', formacao: '4-3-3', estilo: 'neutro', jogadores: gerarEquipa2D('b', 70, '4-3-3') }] });

  it('défice: 0 no mínimo ou acima, cresce até 1 a `escala_queda` pontos abaixo; o neutro e sem CT não degradam', () => {
    const ct = (v: number) => Object.fromEntries(FASES_CT.map((f) => [f, v]));
    expect(deficeCt('tiki_taka', ct(15), 'ATQ_CRIACAO')).toBe(0);
    expect(deficeCt('tiki_taka', ct(12), 'ATQ_CRIACAO')).toBeCloseTo(3 / CT.escala_queda);
    expect(deficeCt('tiki_taka', ct(1), 'ATQ_CRIACAO')).toBe(1);
    expect(deficeCt('neutro', ct(1), 'ATQ_CRIACAO')).toBe(0);
    expect(deficeCt('tiki_taka', undefined, 'ATQ_CRIACAO')).toBe(0);
  });

  it('com CT baixo, os atributos mentais descem na fase; com CT alto ou sem CT, ficam iguais', () => {
    const baixo = motor(4), alto = motor(20), sem = motor();
    const j = (m: Motor2D) => m.estado.jogadores.find((x) => x.equipa === 0 && x.chave !== 'GR')!;
    expect(baixo.estado.equipas[0].defice).toBeGreaterThan(0);
    expect(j(baixo).attrs.dec!).toBeLessThan(j(baixo).attrsBase!.dec!);
    expect(j(baixo).attrs.fin).toBe(j(baixo).attrsBase!.fin); // só os mentais
    expect(alto.estado.equipas[0].defice).toBe(0);
    expect(j(alto).attrs.dec).toBe(j(alto).attrsBase!.dec);
    expect(sem.estado.equipas[0].param).toBe(ESTILOS_2D.tiki_taka);
  });

  it('sem CT os atributos nunca mudam (nem pela fase nem pelas jogadas); com CT 20 não há défice em nenhuma fase', () => {
    const a = motor(), b = motor(20);
    for (let k = 0; k < 6000; k++) {
      a.passo(); b.passo();
      if (k % 50 === 0) for (const j of a.estado.jogadores) expect(j.attrsBase === undefined || j.attrs === j.attrsBase).toBe(true);
      expect(b.estado.equipas[0].defice).toBe(0);
    }
  });

  it('com CT baixo a equipa demora a reconhecer a fase nova', () => {
    const m = motor(1);
    let atrasos = 0;
    for (let k = 0; k < 6000; k++) { m.passo(); if (m.estado.equipas[0].faseAlvo) atrasos++; }
    expect(atrasos).toBeGreaterThan(20);
  });
});

describe('jogadas ensaiadas e CT: disparam pela situação; o CT decide a eficiência e a eficácia', () => {
  const jogoGegen = (ct: number) => {
    const m = new Motor2D({ semente: 'jg', equipas: [
      { nome: 'A', formacao: '4-3-3', estilo: 'gegenpressen', ct: Object.fromEntries(FASES_CT.map((f) => [f, ct])), jogadores: gerarEquipa2D('a', 70, '4-3-3') },
      { nome: 'B', formacao: '4-3-3', estilo: 'neutro', jogadores: gerarEquipa2D('b', 70, '4-3-3') }] });
    return m;
  };

  it('qualidade: (CT − mínimo) ÷ 6 entre −1 e 1; sem CT, 0', async () => {
    const { qualidadeJogada } = await import('../src/engine/match2d/jogadas.ts');
    const { JOGADAS } = await import('../src/config/match2d/fase5.ts');
    const jg = JOGADAS.find((j) => j.id === 'GEGEN-01')!; // mínimo 15, defesa organizada
    const eq = (v?: number) => ({ ct: v === undefined ? undefined : { DEF_ORGANIZADA: v } }) as never;
    expect(qualidadeJogada(eq(15), jg)).toBe(0);
    expect(qualidadeJogada(eq(18), jg)).toBeCloseTo(0.5);
    expect(qualidadeJogada(eq(1), jg)).toBe(-1);
    expect(qualidadeJogada(eq(), jg)).toBe(0);
  });

  it('com CT alto ou baixo, as jogadas do estilo disparam (o CT não as desliga); durante a jogada os atributos-chave sobem ou descem', () => {
    for (const [ct, sinal] of [[20, 1], [5, -1]] as const) {
      const m = jogoGegen(ct);
      let visto = false;
      for (let k = 0; k < 18000; k++) {
        m.passo();
        const a = m.estado.equipas[0].jogada;
        if (!visto && a?.id === 'GEGEN-01' && m.estado.tick < a.ate) {
          const ext = m.estado.jogadores.find((j) => j.equipa === 0 && /^(ED|EE)$/.test(j.chave))!;
          expect(Math.sign(ext.attrs.res! - ext.attrsBase!.res!)).toBe(sinal);
          visto = true;
        }
      }
      expect(visto, `GEGEN-01 com CT ${ct}`).toBe(true);
      expect(m.registo.filter((x) => x.tipo === 'jogada' && x.equipa === 0).length).toBeGreaterThan(10);
    }
  });
});
