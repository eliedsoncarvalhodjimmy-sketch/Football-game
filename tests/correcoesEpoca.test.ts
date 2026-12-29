// Correcções depois de uma época com um clube grande (22/12/2026): tectos dos patrocínios, logos do histórico,
// penáltis com série, estatísticas por competição.
import { describe, expect, it, beforeAll } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { F, N_F, comercialAno, tectoContrato } from '../src/economia/adeptos22.ts';
import { coresHistorico, type VistaCompeticoes } from '../src/jogo/vistasA4.ts';
import { desempatePenaltis, prepararLados } from '../src/match/rapido.ts';
import { Rng } from '../src/core/rng.ts';
import type { World } from '../src/engine/world.ts';

let a: Sessao, w: World;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'esp')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  w = a.w!;
  // Até haver jogos da liga (a época começa em Julho).
  const liga = w.ligas[0].regras.id;
  for (let k = 0; k < 20 && ![...a.sim!.temporadas.values()].some((t) => t.jogos.some((j) => j.comp === liga && j.ev)); k++) a.avancar();
}, 300000);

describe('patrocínios: tectos mundiais por contrato', () => {
  it('nenhum principal, secundários ou equipamento passa do tecto; o total do ano 0 fica no comercial', () => {
    const x = w.economia!.clubes.p22, ano = w.epoca;
    for (let c = 0; c < w.clubes.length; c++) {
      const o = c * N_F;
      if (!x[o + F.INICIADO]) continue;
      expect(x[o + F.PRINC]).toBeLessThanOrEqual(tectoContrato('principal', ano) * 1.0001);
      expect(x[o + F.SEC]).toBeLessThanOrEqual(tectoContrato('secundarios', ano) * 1.0001);
      expect(x[o + F.KIT]).toBeLessThanOrEqual(tectoContrato('equipamento', ano) * 1.0001);
      expect(comercialAno(x, o)).toBeGreaterThan(0);
    }
    expect(tectoContrato('principal', 2030)).toBeGreaterThan(tectoContrato('principal', 2026));
  });
});

describe('histórico: nome guardado → clube do mundo', () => {
  it('prefere o de maior reputação entre os que contêm o nome; «A / B» usa o primeiro', () => {
    const f = coresHistorico(w);
    const forte = w.clubes.map((_, i) => i).sort((p, q) => w.reputacao[q] - w.reputacao[p])[0];
    const nome = w.clubes[forte].nome;
    const palavra = nome.split(' ').sort((p, q) => q.length - p.length)[0];
    expect(f(nome)).toBe(w.clubes[forte].cores);
    // Uma palavra do nome do clube mais forte do mundo liga a ele (nunca a um mais fraco com a mesma palavra).
    const r = f(palavra);
    expect(r).not.toBeNull();
    const i = w.clubes.findIndex((k) => k.cores === r);
    expect(w.reputacao[i]).toBeGreaterThanOrEqual(w.reputacao[forte]);
    expect(f(`${nome} / Clube Inexistente`)).toBe(w.clubes[forte].cores);
    expect(f('Clube Que Não Existe XYZ')).toBeNull();
  });
});

describe('penáltis: série para o ecrã', () => {
  it('a série tem os remates pela ordem e bate com o resultado; o sorteio não muda', () => {
    const c0 = w.ligas[0].clubes[0], c1 = w.ligas[0].clubes[1], dia = a.hoje;
    for (let s = 0; s < 20; s++) {
      const [ca, fo] = prepararLados(w, c0, c1, dia, Rng.de(1, 'lados', s));
      const info: { tentativas: number; serie?: [0 | 1, number, 0 | 1][] } = { tentativas: 0, serie: [] };
      const r = desempatePenaltis(w, ca, fo, Rng.de(7, 'pen', s), info);
      const r2 = desempatePenaltis(w, ca, fo, Rng.de(7, 'pen', s));
      expect(r2).toEqual(r);
      const m0 = info.serie!.filter((x) => x[0] === 0 && x[2]).length, m1 = info.serie!.filter((x) => x[0] === 1 && x[2]).length;
      // Empate ao fim de 30 rondas dá +1 à casa (regra antiga); senão a série bate com o resultado.
      if (m0 !== m1) expect([m0, m1]).toEqual(r);
      expect(info.serie!.length).toBe(info.tentativas * 2);
    }
  });
});

describe('estatísticas por competição', () => {
  it('os marcadores da liga contam só os golos da liga (≤ golos da época)', () => {
    const t = [...a.sim!.temporadas.values()][0];
    const id = w.ligas[0].regras.id;
    const v = (a.vista({ ecra: 'competicoes', comp: id }) as { dados: VistaCompeticoes }).dados;
    const st = w.jogadores!;
    let golosLiga = 0;
    for (const j of t.jogos) if (j.comp === id && j.ev) golosLiga += j.ev.m[0].length + j.ev.m[1].length;
    expect(golosLiga).toBeGreaterThan(0);
    for (const x of v.marcadores) {
      expect(x.j).toBeGreaterThan(0); // 29/12/2026 (pedido do utilizador): com os jogos do jogador nesta prova
      // Pode haver dois jogadores com o mesmo nome no clube: conta o que marcou mais.
      const ks = [...Array(st.n).keys()].filter((q) => st.nomes[q] === x.nome && w.clubes[st.clube[q]]?.nome === x.clube);
      if (ks.length) expect(x.g).toBeLessThanOrEqual(Math.max(...ks.map((q) => st.eGolos[q])));
    }
    expect(v.marcadores.reduce((s, x) => s + x.g, 0)).toBeLessThanOrEqual(golosLiga);
    expect(t.jogos.filter((j) => j.ev).every((j) => Array.isArray(j.ev!.a))).toBe(true);
  });
});
