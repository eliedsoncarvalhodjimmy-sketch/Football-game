// 28/12/2026 (Prompt 32): a carga na carreira (pedidos, vistas, avisos, gravação) e uma época mundial com as bandas de rotação.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { impressao } from '../src/jogo/instantaneo.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { AVISOS_CARGA } from '../src/config/profundidade.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { cargaEm } from '../src/match/carga.ts';
import type { PlayerStore } from '../src/players/store.ts';
import { COM_FM27, mundo } from './helpers.ts';

const MEDIDAS = ['condicao', 'fadiga', 'ritmo', 'diaCarga', 'esforco', 'vRec', 'vFad', 'vDia', 'jetAte', 'eKm', 'chegada', 'regresso', 'moral', 'eMinutos', 'eJogos', 'eLesoes', 'indisponivelAte'] as const;
const corpo = (st: PlayerStore) => impressao(MEDIDAS.map((k) => Array.from((st[k] as Float32Array).subarray(0, st.n)).join()).join('|'));

describe('A carga na carreira', () => {
  it('pedidos ao treinador e nível da viagem ficam na gravação; as vistas não mudam nada; os avisos não se repetem', async () => {
    const activo = JOGO_2D.activo;
    (JOGO_2D as { activo: boolean }).activo = false;
    try {
      const a = new Sessao(fontePacotes()), paises = await a.novoMundo(2026);
      a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
      const w = a.w!, st = w.jogadores!, id = (k: number) => st.ids[w.plantel[a.clube].filter((j) => st.clube[j] === a.clube && st.posNat[j] !== 0)[k]];
      for (let k = 0; k < 16; k++) {
        if (k === 9) {
          a.comando({ tipo: 'nivelViagem', nivel: 'fretado' });
          a.comando({ tipo: 'orientar', orientacao: 'rotacao', activa: true, alvo: 'muita' });
          a.comando({ tipo: 'orientar', orientacao: 'prioridade', activa: true, alvo: 'europa' });
          a.comando({ tipo: 'orientar', orientacao: 'poupar', activa: true, jogador: id(3) });
          a.comando({ tipo: 'orientar', orientacao: 'limitar', activa: true, jogador: id(5), minutos: 60 });
        }
        a.avancar();
      }
      expect(w.motor!.nivelViagem).toBe('fretado');
      const antes = corpo(st), msg = w.gabinete!.mensagens.length;
      const v = a.vista({ ecra: 'carga' }) as unknown as { dados: { proximos: { onze: unknown[] }[]; feitos: unknown[]; orientacoes?: unknown[] } };
      a.vista({ ecra: 'plantel' }); a.vista({ ecra: 'jogador', jogador: id(0) } as never); a.vista({ ecra: 'tactica' } as never);
      expect(v.dados.proximos.length).toBeGreaterThan(1);
      expect(v.dados.feitos.length).toBeGreaterThan(5);
      expect(corpo(st)).toBe(antes);
      expect(w.gabinete!.mensagens.length).toBe(msg);
      // Avisos: o mesmo texto não volta antes do intervalo.
      const vistos = new Map<string, number>();
      for (const m of [...w.gabinete!.mensagens].filter((x) => x.tipo === 'carga').sort((x, y) => x.dia - y.dia)) for (const l of m.linhas) {
        expect(m.dia - (vistos.get(l) ?? -999), l).toBeGreaterThanOrEqual(AVISOS_CARGA.intervalo_dias);
        vistos.set(l, m.dia);
      }
      const b = new Sessao(fontePacotes());
      await b.carregar(JSON.parse(JSON.stringify(a.registo)));
      expect(corpo(b.w!.jogadores!)).toBe(antes);
      expect(JSON.stringify((b.vista({ ecra: 'carga' }) as unknown as { dados: unknown }).dados)).toBe(JSON.stringify(v.dados));
    } finally { (JOGO_2D as { activo: boolean }).activo = activo; }
  }, 300_000);
});

describe('Digressão de pré-época', () => {
  it('conta uma só viagem: ida antes do primeiro jogo e volta depois do último, para toda a comitiva', async () => {
    const a = new Sessao(fontePacotes()), paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'eng')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, st = w.jogadores!, plano = () => w.pretemporada!.planos.get(w.epoca);
    while (!plano()?.amigaveis.length || plano()!.amigaveis.some((x) => !x.resultado)) { a.avancar(); if (a.hoje > Date.UTC(2026, 8, 1) / 864e5) break; }
    const tour = plano()!.amigaveis.filter((x) => x.local === 'neutro'), longe = tour.filter((x) => x.viagem);
    expect(tour.length).toBe(2);
    expect(longe.length).toBe(1);
    const km = w.plantel[a.clube].filter((j) => st.clube[j] === a.clube).map((j) => Math.round(st.eKm[j] / longe[0].viagem!.km));
    expect(km.filter((x) => x === 2).length).toBeGreaterThanOrEqual(15);
    expect(Math.max(...km)).toBeLessThanOrEqual(2);
  }, 200_000);
});

describe('Uma época mundial', () => {
  it('rotação nas bandas; quem tem Europa roda mais e as taças ainda mais; voltar de mais de 8 000 km cansa', async () => {
    const w = await mundo(2026), sim = new Simulador(w), st = w.jogadores!;
    const onzes = new Map<number, { cat: number; xi: number[] }[]>();
    const temp = () => [...sim.temporadas.values()].at(-1)!;
    const longe: number[] = [], perto: number[] = [], km = new Float64Array(st.eKm.length), sel = new Int32Array(st.eKm.length), jogos = new Int32Array(st.eKm.length), jA = new Int32Array(st.eKm.length), sA = new Int32Array(st.eKm.length);
    const proto = Object.getPrototypeOf(temp()) as { ladosJogo: (j: never) => ReturnType<ReturnType<typeof temp>['ladosJogo']> }, orig = proto.ladosJogo;
    proto.ladosJogo = function (this: ReturnType<typeof temp>, j: never) {
      const r = orig.call(this, j), cat = this.catComp((j as { comp: string }).comp);
      for (const l of [r.casa, r.fora]) { const a = onzes.get(l.clube) ?? []; a.push({ cat, xi: [...l.escolha.onze.jogadores] }); onzes.set(l.clube, a); }
      return r;
    };
    try {
      for (let s = 0; s < 51; s++) {
        sim.simularSemana();
        const dia = temp().base + 7 * (s + 1);
        for (let j = 0; j < st.n; j++) {
          const dk = st.eKm[j] - km[j], ds = st.eSelJogos[j] - sel[j];
          if (ds > 0 && st.clube[j] >= 0) { const c = cargaEm(st, j, dia).c; if (dk > 16_000) longe.push(c); else if (dk === 0) perto.push(c); }
          km[j] = st.eKm[j]; sel[j] = st.eSelJogos[j];
          if (st.eJogos[j] > jA[j]) jogos[j] += st.eJogos[j] - jA[j]; if (st.eSelJogos[j] > sA[j]) jogos[j] += st.eSelJogos[j] - sA[j];
          jA[j] = st.eJogos[j]; sA[j] = st.eSelJogos[j];
        }
      }
    } finally { proto.ladosJogo = orig; }
    const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), fora = (a: number[], b: number[]) => a.filter((j) => !b.includes(j)).length;
    const inglesa = new Set(w.ligaPorId('ENG1').clubes), eng: number[] = [], europa: number[] = [], outros: number[] = [], tacas: number[] = [];
    const comEuropa = new Set([...onzes].filter(([, l]) => l.some((x) => x.cat === 3)).map(([c]) => c)), ligasEuropa = new Set([...comEuropa].map((c) => w.liga[c]));
    for (const [c, l] of onzes) {
      const L = l.filter((x) => x.cat === 0); if (L.length < 20) continue;
      const r = m(L.slice(1).map((x, k) => fora(x.xi, L[k].xi)));
      if (inglesa.has(c)) eng.push(r);
      if (comEuropa.has(c)) { europa.push(r); l.forEach((x, k) => { if (x.cat === 1 && k > 0) tacas.push(fora(x.xi, l[k - 1].xi)); }); } else if (ligasEuropa.has(w.liga[c])) outros.push(r);
    }
    const top = [...jogos].sort((a, b) => b - a).slice(0, 10);
    console.log('ENG1', m(eng).toFixed(2), Math.min(...eng).toFixed(2), Math.max(...eng).toFixed(2), 'Europa', m(europa).toFixed(2), 'outros', m(outros).toFixed(2), 'taças', m(tacas).toFixed(2), 'top 10', top.join(' '), 'selecção', m(longe).toFixed(1), longe.length, m(perto).toFixed(1), perto.length);
    expect(m(eng)).toBeGreaterThanOrEqual(1.5); expect(m(eng)).toBeLessThanOrEqual(3);
    // O mundo gerado tem planteis menos equilibrados: a banda por clube verifica-se com os dados reais.
    if (COM_FM27) { expect(Math.min(...eng)).toBeGreaterThanOrEqual(1); expect(Math.max(...eng)).toBeLessThanOrEqual(3.5); }
    expect(m(europa)).toBeGreaterThan(m(outros)); expect(m(tacas)).toBeGreaterThan(m(europa));
    expect(top[9]).toBeGreaterThanOrEqual(65); expect(top[0]).toBeLessThanOrEqual(76);
    expect(longe.length).toBeGreaterThan(20); expect(m(longe)).toBeLessThan(m(perto));
  }, 400_000);
});
