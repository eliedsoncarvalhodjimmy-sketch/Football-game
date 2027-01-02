// DECISIONS 278: treinadores e staff envelhecem e reformam-se aos 70–75 (casos especiais até 80);
// alguns jogadores reformados passam a treinadores ou staff.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { Rng } from '../src/core/rng.ts';
import { reformaSe, longevo, janelaReforma } from '../src/pessoas/carreira.ts';
import { REFORMA_PESSOAS as R } from '../src/config/carreiraPessoas.ts';

describe('reforma de treinadores e staff', () => {
  it('ninguém se reforma antes dos 70; aos 75 todos, salvo os casos especiais (até 80)', () => {
    const rng = new Rng(7);
    let especiais = 0;
    for (let k = 0; k < 5000; k++) {
      const id = `p${k}`;
      const [i0, i1] = janelaReforma(1, id);
      if (longevo(1, id)) { especiais++; expect([i0, i1]).toEqual([R.inicio + R.especial_adiamento, R.fim + R.especial_adiamento]); }
      else expect([i0, i1]).toEqual([R.inicio, R.fim]);
      expect(reformaSe(1, id, 69, rng)).toBe(false);
      expect(reformaSe(1, id, i1, rng)).toBe(true);
    }
    expect(especiais / 5000).toBeGreaterThan(0.02);
    expect(especiais / 5000).toBeLessThan(0.07);
    expect(longevo(1, 'qualquer', R.especial_reputacao)).toBe(true);
  });

  it('numa época: a idade avança, os de 75 saem (o cargo é reposto) e há ex-jogadores no mercado de treinadores e staff', async () => {
    const w = await mundo();
    const e = w.economia!;
    const ts = w.motor!.treinadores;
    const cs = [...Array(w.clubes.length).keys()].filter((c) => w.liga[c] >= 0);
    // Treinadores: metade a 74 (passam a 75 → reforma obrigatória, salvo especiais).
    const velhos = cs.slice(0, 40).filter((c) => !longevo(w.semente, ts[c].id, ts[c].reputacao));
    for (const c of velhos) ts[c].idade = 74;
    const novos = cs.slice(40, 80).map((c) => [c, ts[c], ts[c].idade ?? 50] as const);
    // Staff: um membro por clube a 75 (reforma obrigatória, salvo especiais).
    const staffVelho = cs.slice(0, 40).map((c) => e.staff.porClube[c].find((m) => !longevo(w.semente, m.id))!).filter(Boolean);
    for (const m of staffVelho) m.idade = 75;
    const idadeStaff = new Map(cs.slice(40, 80).flatMap((c) => e.staff.porClube[c]).map((m) => [m, m.idade]));
    const nStaff = new Map(cs.map((c) => [c, e.staff.porClube[c].length]));
    new Simulador(w).simularEpoca();

    for (const c of velhos) expect(ts[c].idade ?? 0).toBeLessThan(75);
    // (Clubes de calendários que ainda não fecharam nesta época não envelhecem: conta-se a maioria.)
    const mantidos = novos.filter(([c, t]) => ts[c] === t);
    expect(mantidos.filter(([, t, i]) => t.idade === i + 1).length).toBeGreaterThan(0.8 * mantidos.length);
    for (const [, t, i] of mantidos) expect([i, i + 1]).toContain(t.idade);
    for (const m of staffVelho) expect(e.staff.porClube.some((x) => x?.includes(m))).toBe(false);
    const ficaram = [...idadeStaff].filter(([m]) => m.clube >= 0 && e.staff.porClube[m.clube]?.includes(m));
    expect(ficaram.filter(([m, i]) => m.idade === i + 1).length).toBeGreaterThan(0.8 * ficaram.length);
    for (const [m, i] of ficaram) expect([i, i + 1]).toContain(m.idade);
    // O cargo é reposto nos clubes da IA (os que saem dos campeonatos dispersam o staff: Prompt 30).
    for (const c of cs) if (w.liga[c] >= 0 && c !== w.motor!.clubeUtilizador) expect(e.staff.porClube[c].length).toBeGreaterThanOrEqual(nStaff.get(c)! - 1);
    // Ninguém (empregado ou livre) acima do seu limite.
    const todos = [...ts, ...e.mercadoT.livres];
    for (const t of todos) expect(t.idade ?? 50).toBeLessThanOrEqual(janelaReforma(w.semente, t.id, t.reputacao)[1]);
    for (const m of [...e.staff.porClube.flat(), ...e.staff.livres]) expect(m.idade).toBeLessThanOrEqual(janelaReforma(w.semente, m.id)[1] + 1);

    // Ex-jogadores: a mesma pessoa (nome, id do jogador reformado), livres para contratar.
    const st = w.jogadores!;
    const exT = e.mercadoT.livres.filter((t) => t.exJogador);
    const exS = e.staff.livres.filter((m) => m.exJogador);
    expect(exT.length).toBeGreaterThan(5);
    expect(exS.length).toBeGreaterThan(5);
    for (const p of [...exT, ...exS]) {
      const j = st.idx(p.exJogador!)!;
      expect(st.clube[j]).toBe(-2);
      expect(p.nome).toBe(st.nomes[j]);
      expect(p.idade ?? 0).toBeGreaterThanOrEqual(30);
    }
    expect(exS.some((m) => m.cargo === 'treinador_gr' || m.cargo === 'coach' || m.cargo === 'treinador_assistente')).toBe(true);
    expect(new Set([...exT, ...exS].map((p) => p.id)).size).toBe(exT.length + exS.length);
  }, 120000);

  it('quem já chegou à idade da reforma não é contratado por outro clube (escapava à reforma no fecho da época)', async () => {
    const w = await mundo(), mt = w.economia!.mercadoT, ts = w.motor!.treinadores, dia = Date.UTC(2027, 5, 20) / 864e5;
    const c = [...Array(w.clubes.length).keys()].filter((k) => w.liga[k] >= 0).sort((a, b) => w.reputacao[b] - w.reputacao[a])[0];
    // Toda a gente no mercado e nos outros clubes está no limite: só pode vir alguém novo.
    for (const t of [...mt.livres, ...ts]) t.idade = R.fim + R.especial_adiamento;
    const todos = new Set([...mt.livres, ...ts]);
    for (let k = 0; k < 5; k++) { const t = mt.procurar(c, dia, Rng.de(1, 'velhos', k)); expect(t.idade ?? 0).toBeLessThan(R.fim); expect(todos.has(t)).toBe(false); }
  }, 120000);
});
