// 15/12/2026: treino para mudar de posição (8 a 24 semanas); no fim muda a posição natural e os atributos ajustam-se.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { TREINO_POSICAO } from '../src/config/treinoPosicao.ts';
import { POSICOES, N_POS } from '../src/config/papeis.ts';
import { N_ATR } from '../src/config/atributos.ts';

describe('Treino de posição', () => {
  it('semanas entre 8 e 24; a familiaridade sobe; no fim muda a posição e os atributos; a gravação reconstrói-se', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, c = a.clube;
    const j = w.plantel[c].find((k) => POSICOES[st.posNat[k]] === 'MC') ?? w.plantel[c].find((k) => POSICOES[st.posNat[k]] !== 'GR')!;
    const gr = w.plantel[c].find((k) => POSICOES[st.posNat[k]] === 'GR')!;
    const v = a.vista({ ecra: 'jogador', jogador: st.ids[j] });
    if (v.ecra !== 'jogador') throw new Error();
    const ops = v.dados.treinoPos!.opcoes;
    expect(ops.some((o) => o.pos === 'GR')).toBe(false);
    for (const o of ops) { expect(o.semanas).toBeGreaterThanOrEqual(TREINO_POSICAO.semanas[0]); expect(o.semanas).toBeLessThanOrEqual(TREINO_POSICAO.semanas[1]); }
    // Uma posição desconhecida demora mais do que uma em que já é competente.
    const fam = (p: string) => st.fam[j * N_POS + POSICOES.indexOf(p as never)];
    const ord = [...ops].sort((x, y) => fam(x.pos) - fam(y.pos));
    expect(ord[0].semanas).toBeGreaterThanOrEqual(ord.at(-1)!.semanas);
    expect(() => a.comando({ tipo: 'treinoPosicao', jogador: st.ids[gr], posicao: 'PL' })).toThrow();
    // A mais curta: até ao fim.
    const o = [...ops].sort((x, y) => x.semanas - y.semanas)[0], para = POSICOES.indexOf(o.pos as never);
    const atr0 = Array.from(st.atr.slice(j * N_ATR, (j + 1) * N_ATR)), f0 = fam(o.pos);
    a.comando({ tipo: 'treinoPosicao', jogador: st.ids[j], posicao: o.pos });
    a.avancar();
    expect(st.posNat[j]).not.toBe(para);
    expect(fam(o.pos)).toBeGreaterThanOrEqual(f0);
    for (let k = 0; k < o.semanas + 1 && w.treinoPosicao!.treinos.has(j); k++) a.avancar();
    expect(w.treinoPosicao!.treinos.has(j)).toBe(false);
    expect(st.posNat[j]).toBe(para);
    expect(fam(o.pos)).toBeGreaterThanOrEqual(TREINO_POSICAO.final);
    const dif = Array.from(st.atr.slice(j * N_ATR, (j + 1) * N_ATR)).map((x, k) => x - atr0[k]);
    expect(dif.some((x) => x !== 0)).toBe(true);
    expect(Math.max(...dif.map(Math.abs))).toBeLessThanOrEqual(TREINO_POSICAO.amplitude * 2 + 2); // + evolução mensal
    const b = new Sessao(fontePacotes());
    await b.carregar(JSON.parse(JSON.stringify(a.registo)));
    const sb = b.w!.jogadores!;
    expect(sb.posNat[j]).toBe(para);
    expect(Array.from(sb.atr.slice(j * N_ATR, (j + 1) * N_ATR))).toEqual(Array.from(st.atr.slice(j * N_ATR, (j + 1) * N_ATR)));
  }, 600_000);
});
