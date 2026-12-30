// Plano juvenil, bloco 3: missões do olheiro de jovens, países elegíveis e perfis por país.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { PAISES_SCOUT, PERFIS_PAIS, QUALIDADES, CUSTO_SEMANA, MISSOES } from '../src/config/scoutingJovem.ts';
import { ATRIBUTOS, N_ATR } from '../src/config/atributos.ts';
import { CONFEDERACAO_PAIS } from '../src/config/paises.ts';
import { linguaDoPais } from '../src/players/nomesPessoas.ts';
import { qualidadesPerfil } from '../src/players/gerador.ts';

let w: World;
const dia = Math.floor(Date.UTC(2026, 9, 5) / 864e5);
beforeAll(async () => { w = await mundo(); }, 60000);

describe('países elegíveis e perfis', () => {
  it('lista do mapa (+ Angola, Senegal, Camarões, Costa do Marfim; sem Guatemala, Honduras, El Salvador)', () => {
    for (const p of ['ANG', 'SEN', 'CMR', 'CIV', 'POR', 'BRA', 'JPN', 'AUS', 'RSA', 'KSA', 'ISR', 'GHA']) expect(PAISES_SCOUT[p]).toBeTruthy();
    for (const p of ['GUA', 'HON', 'SLV', 'BLR', 'CPV', 'MLT', 'IRN']) expect(PAISES_SCOUT[p]).toBeUndefined();
    for (const [k, x] of Object.entries(PAISES_SCOUT)) {
      expect(PERFIS_PAIS[x.perfil]).toBeTruthy();
      expect(CONFEDERACAO_PAIS[k]).toBeTruthy();
      expect(linguaDoPais(k)).toBeTruthy();
      for (const q of PERFIS_PAIS[x.perfil]) for (const a of QUALIDADES[q]) expect(ATRIBUTOS.some((y) => y.id === a)).toBe(true);
    }
  });

  it('o perfil é uma tendência: ~60% dos jovens seguem-no; os brasileiros driblam mais do que os nórdicos', () => {
    const st = w.jogadores!, ac = w.academia!;
    let seg = 0, n = 0;
    const dri = { BRA: [0, 0], NOR: [0, 0] } as Record<string, [number, number]>;
    for (let c = 0; c < w.clubes.length; c++) for (const j of ac.jovens(c)) {
      const p = st.paises[st.pais[j]];
      if (!PAISES_SCOUT[p]) continue;
      n++; if (qualidadesPerfil(st.ids[j], p).length) seg++;
      if (dri[p] && st.posNat[j] !== 0) { dri[p][0] += st.atr[j * N_ATR + 1]; dri[p][1]++; }
    }
    expect(seg / n).toBeGreaterThan(0.5);
    expect(seg / n).toBeLessThan(0.7);
    expect(dri.BRA[0] / dri.BRA[1]).toBeGreaterThan(dri.NOR[0] / dri.NOR[1]);
  });
});

describe('missões', () => {
  it('custo por semana: o próprio país, África e Américas mais baratas que a Europa; Ásia a mais cara', () => {
    const m = w.academia!.missoes;
    const c = w.ligaPorId('POR1').clubes[0];
    expect(m.custoSemana(c, 'POR')).toBe(CUSTO_SEMANA.proprio_pais);
    expect(m.custoSemana(c, 'SEN')).toBeLessThan(m.custoSemana(c, 'ESP'));
    expect(m.custoSemana(c, 'BRA')).toBeLessThan(m.custoSemana(c, 'ESP'));
    expect(m.custoSemana(c, 'JPN')).toBeGreaterThan(m.custoSemana(c, 'ESP'));
    expect(m.custo(c, 'BRA', 12)).toBe(12 * m.custoSemana(c, 'BRA'));
  });

  it('uma missão por olheiro de jovens; até 6 nomes sem clube e 2 com clube, na posição pedida; contratar', () => {
    const ac = w.academia!, m = ac.missoes, st = w.jogadores!, e = w.economia!;
    const c = w.ligaPorId('POR1').clubes[2];
    // Garante 2 olheiros de jovens.
    const base = e.staff.porClube[c].find((x) => x.cargo === 'olheiro')!;
    e.staff.porClube[c] = e.staff.porClube[c].filter((x) => x.cargo !== 'olheiro_jovens');
    expect(m.enviar(c, { pais: 'BRA', posicao: 'Avançados', semanas: 4 }, dia)).toBe('o clube não tem olheiros de jovens');
    for (const k of [1, 2]) e.staff.porClube[c].push({ ...base, id: `oj${k}`, cargo: 'olheiro_jovens', atributos: { avaliacao: 14, scout_quantidade: 14, adaptabilidade: 12, determinacao: 10 } });
    const caixa = e.clubes.caixa[c];
    const a = m.enviar(c, { pais: 'BRA', posicao: 'Avançados', semanas: 8 }, dia);
    const b = m.enviar(c, { pais: 'NGA', posicao: 'Todas', semanas: 12 }, dia);
    expect(typeof a).toBe('object'); expect(typeof b).toBe('object');
    expect(m.enviar(c, { pais: 'ESP', posicao: 'Médios', semanas: 2 }, dia)).toBe('todos os olheiros de jovens estão em missão');
    expect(m.enviar(c, { pais: 'GUA', posicao: 'Médios', semanas: 2 }, dia)).toBe('país sem rede de scouting');
    expect(e.clubes.caixa[c]).toBeLessThan(caixa);
    for (let s = dia; s <= dia + 12 * 7 + 7; s += 7) m.semana(s);
    for (const mi of [a, b] as Exclude<typeof a, string>[]) {
      expect(mi.estado).toBe('concluida');
      const r = m.relatorio(mi, dia + 100);
      expect(r.length).toBeLessThanOrEqual(8);
      for (const x of r) { expect(x.idade).toBeGreaterThanOrEqual(15); expect(x.idade).toBeLessThan(19); expect(x.altura).toBeGreaterThan(150); expect(x.ovr[1] - x.ovr[0]).toBeGreaterThanOrEqual(2); }
    }
    // Avançados no Brasil: só avançados.
    for (const x of m.relatorio(a as never, dia + 100)) expect(['ED', 'EE', 'PL']).toContain(x.posicao);
    // Nigéria: os jovens sem clube estão fora do mundo até assinarem (podem recusar: tenta-se com cada um).
    const nb = (b as Exclude<typeof b, string>).nomes.filter((x) => x.chave);
    expect(nb.length).toBeGreaterThan(0);
    expect(nb.every((x) => x.jogador < 0)).toBe(true);
    const sim = nb.find((x) => typeof m.contratar(c, x.chave!, dia + 100) === 'number')!;
    expect(sim).toBeTruthy();
    expect(st.clube[sim.jogador]).toBe(c);
    expect(ac.jovens(c)).toContain(sim.jogador);
    expect(m.relatorio(b as never, dia + 100).find((x) => x.jogador === sim.jogador)!.estado).toBe('contratado');
    // Os olheiros ficam livres outra vez.
    expect(m.livres(c).length).toBe(2);
  });
});

describe('missões por meses (24/12/2026)', () => {
  it('3 meses: um relatório por mês, sempre com nomes novos; depois os olheiros ficam livres', () => {
    const m = w.academia!.missoes, e = w.economia!;
    const c = w.ligaPorId('POR1').clubes[5];
    const base = e.staff.porClube[c].find((x) => x.cargo === 'olheiro')!;
    e.staff.porClube[c] = e.staff.porClube[c].filter((x) => x.cargo !== 'olheiro_jovens');
    e.staff.porClube[c].push({ ...base, id: 'ojm', cargo: 'olheiro_jovens', atributos: { avaliacao: 14, scout_quantidade: 14, adaptabilidade: 12, determinacao: 10 } });
    expect(m.enviar(c, { pais: 'BRA', posicao: 'Todas', meses: 2 }, dia)).toBe('duração inválida');
    const mi = m.enviar(c, { pais: 'BRA', posicao: 'Todas', meses: 3 }, dia) as Exclude<ReturnType<typeof m.enviar>, string>;
    expect(typeof mi).toBe('object');
    expect(mi.fim - mi.inicio).toBe(3 * MISSOES.dias_por_mes);
    m.semana(dia + 35);
    expect(mi.relatorios!.length).toBe(1);
    expect(mi.estado).not.toBe('concluida');
    for (let s = dia + 42; s <= dia + 3 * 30 + 7; s += 7) m.semana(s);
    expect(mi.relatorios!.length).toBe(3);
    expect(mi.estado).toBe('concluida');
    const porMes = [0, 1, 2].map((k) => mi.nomes.filter((x) => x.rel === k).map((x) => x.chave ?? x.jogador));
    for (const l of porMes) expect(l.length).toBeGreaterThan(0);
    expect(new Set(porMes.flat()).size).toBe(porMes.flat().length);
    expect(m.livres(c).length).toBe(1);
  });
});
