// Prompt 13, Bloco 3: tabela de acções, cache, marcadores de bolas paradas e gravações de outra versão do motor.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import type { World } from '../src/engine/world.ts';
import { ACCOES, IDS_ACCOES, MARCADORES } from '../src/config/accoes.ts';
import { ATRIBUTOS, OCULTOS, IDX, N_ATR } from '../src/config/atributos.ts';
import { CacheAccoes, valorAccao, duelo, escolherMarcador, factorPeFraco } from '../src/match/accoes.ts';
import { DETALHADO } from '../src/config/motor.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { avisoVersao } from '../src/jogo/versao.ts';
import { VERSAO_MOTOR } from '../src/config/interface.ts';

let w: World;
beforeAll(async () => { w = await mundo(); }, 60000);

describe('acções (Prompt 13, Bloco 3)', () => {
  it('pesos de cada lado somam 1 e só usam atributos conhecidos', () => {
    const ids = new Set<string>([...ATRIBUTOS.map((a) => a.id), ...OCULTOS.map((o) => o.id)]);
    for (const a of IDS_ACCOES) {
      const d = ACCOES[a] as { ataque: Record<string, number>; defesa?: Record<string, number> };
      for (const lado of [d.ataque, d.defesa]) {
        if (!lado) continue;
        expect(Object.values(lado).reduce((s, x) => s + x, 0), a).toBeCloseTo(1, 6);
        for (const k of Object.keys(lado)) expect(ids.has(k), `${a}: ${k}`).toBe(true);
      }
    }
  });

  it('duelo: 0,5 + K × diferença, limitada a ±10', () => {
    expect(duelo(12, 12)).toBe(0.5);
    expect(duelo(15, 10)).toBeCloseTo(0.5 + 5 * DETALHADO.K, 9);
    expect(duelo(30, 1)).toBeCloseTo(0.5 + DETALHADO.diferenca_max * DETALHADO.K, 9);
    expect(duelo(1, 30)).toBeCloseTo(0.5 - DETALHADO.diferenca_max * DETALHADO.K, 9);
  });

  it('a cache dá o mesmo que o cálculo directo e só recalcula depois de invalidada', () => {
    const st = w.jogadores!, cache = new CacheAccoes(st);
    const js = w.plantel[w.ligaPorId('ENG1').clubes[0]].slice(0, 8);
    for (const j of js) for (const a of IDS_ACCOES) {
      expect(cache.at(j, a)).toBeCloseTo(valorAccao(st, j, a), 4);
      expect(cache.def(j, a)).toBeCloseTo(valorAccao(st, j, a, 'def'), 4);
    }
    const n = cache.calculos;
    cache.at(js[0], 'drible');
    expect(cache.calculos).toBe(n);
    cache.invalidar(js[0]);
    cache.at(js[0], 'drible');
    expect(cache.calculos).toBe(n + 1);
  });

  it('pé fraco: ambidestro sem perda; pé fraco 1 contra 20 perde uso × perda máxima', () => {
    const st = w.jogadores!, j = w.plantel[w.ligaPorId('ENG1').clubes[1]][3];
    const [e, d] = [st.peEsq[j], st.peDir[j]];
    st.peEsq[j] = 20; st.peDir[j] = 20;
    expect(factorPeFraco(st, j)).toBe(1);
    st.peEsq[j] = 1;
    expect(factorPeFraco(st, j)).toBeCloseTo(1 - 0.25 * 0.3, 9);
    st.peEsq[j] = e; st.peDir[j] = d;
  });

  it('marcadores: o melhor pela acção, sem o GR; o fixo passa à frente quando está em campo', () => {
    const st = w.jogadores!, onze = w.plantel[w.ligaPorId('ENG1').clubes[2]].slice(0, 11);
    for (const tipo of Object.keys(MARCADORES) as (keyof typeof MARCADORES)[]) {
      const m = escolherMarcador(st, onze, tipo);
      expect(st.posNat[m]).not.toBe(0);
      for (const j of onze) if (st.posNat[j] !== 0) expect(valorAccao(st, m, MARCADORES[tipo])).toBeGreaterThanOrEqual(valorAccao(st, j, MARCADORES[tipo]));
      const outro = onze.find((j) => j !== m && st.posNat[j] !== 0)!;
      expect(escolherMarcador(st, onze, tipo, outro)).toBe(outro);
      const sem = onze.filter((j) => j !== outro);
      expect(escolherMarcador(st, sem, tipo, outro)).toBe(escolherMarcador(st, sem, tipo));
    }
  });

  it('o marcador escolhido pelo utilizador fica na gravação e volta na reconstrução; de outro clube é recusado', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const st = a.w!.jogadores!, pl = a.w!.plantel[a.clube].filter((j) => st.posNat[j] !== 0);
    const pior = [...pl].sort((x, y) => valorAccao(st, x, 'penalti') - valorAccao(st, y, 'penalti'))[0];
    a.comando({ tipo: 'marcador', marcador: 'penaltis', jogador: st.ids[pior] });
    expect(a.w!.motor!.marcadorFixo(a.clube, 'penaltis')).toBe(pior);
    const outroClube = a.w!.plantel[(a.clube + 1) % a.w!.clubes.length][0];
    expect(() => a.comando({ tipo: 'marcador', marcador: 'livres', jogador: st.ids[outroClube] })).toThrow();
    a.avancar();
    const b = new Sessao(fontePacotes());
    await b.carregar(a.registo!);
    expect(b.w!.motor!.marcadorFixo(b.clube, 'penaltis')).toBe(pior);
    expect(b.comandosSaltados).toBe(0);
    a.comando({ tipo: 'marcador', marcador: 'penaltis', jogador: null });
    expect(a.w!.motor!.marcadorFixo(a.clube, 'penaltis')).toBeUndefined();
  }, 120000);

  it('gravação de outra versão do motor: aviso; abre, salta comandos inválidos e passa à versão actual', async () => {
    expect(avisoVersao({ versaoMotor: VERSAO_MOTOR })).toBeNull();
    expect(avisoVersao({ versaoMotor: '2026.01-antiga' })).toMatch(/outra versão do motor/);
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[3].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    a.avancar();
    const reg = { ...a.registo!, versaoMotor: '2026.01-antiga', comandos: [...a.registo!.comandos, { semana: 0, tipo: 'marcador' as const, dados: { tipo: 'marcador' as const, marcador: 'cantos' as const, jogador: 'inexistente' } }] };
    const b = new Sessao(fontePacotes());
    await b.carregar(reg);
    expect(b.comandosSaltados).toBe(1);
    expect(b.registo!.versaoMotor).toBe(VERSAO_MOTOR);
    expect(b.registo!.comandos.length).toBe(a.registo!.comandos.length);
  }, 120000);

  it('na ficha, um atributo de bola parada mexe na acção certa (+6 pontos sobe o valor)', () => {
    const st = w.jogadores!, j = w.plantel[w.ligaPorId('ENG1').clubes[3]].find((x) => st.posNat[x] !== 0)!;
    for (const [id, a] of [['pen', 'penalti'], ['liv', 'livre'], ['can', 'canto'], ['llo', 'lancamento_longo'], ['cor', 'aereo']] as const) {
      const k = j * N_ATR + IDX[id], antes = st.atr[k], v0 = valorAccao(st, j, a);
      st.atr[k] = Math.min(20, antes + 6);
      expect(valorAccao(st, j, a), id).toBeGreaterThan(v0);
      st.atr[k] = antes;
    }
  });
});
