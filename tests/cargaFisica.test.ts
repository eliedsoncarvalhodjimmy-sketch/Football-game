// Prompt 32: carga física, viagens e risco de lesão (tabelas da especificação e sentidos).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PlayerStore } from '../src/players/store.ts';
import { IDX, N_ATR } from '../src/config/atributos.ts';
import { ESCOLHAS_TREINO } from '../src/config/condicao.ts';
import { EFEITO_CARGA, LESOES_CARGA, RITMO } from '../src/config/cargaFisica.ts';
import { VIAGENS, NIVEIS_VIAGEM, NIVEIS_VIAGEM_IDS } from '../src/config/viagens.ts';
import { aplicarJogo, cargaEm, consolidar, desgasteJogo, efeitoCarga, efeitoEquipa, efeitoFusos, factorEstilo, fadigaDosMinutos, inicioLiga, limiteMinutos, marcarViagem, migrarCarga, parteDoJogo, riscoLesao, type Carga } from '../src/match/carga.ts';
import { definirGeo, distancia, efeitoViagem, fusosQueContam, viagem } from '../src/viagens/geo.ts';
import { custoViagem, idaEVolta } from '../src/viagens/clubes.ts';
import { parseCsv } from '../src/data/csv.ts';
import { IDX_POS } from '../src/config/papeis.ts';
import { Rng } from '../src/core/rng.ts';

const DIA = inicioLiga(2026) + 60;
/** Um jogador mediano (13 em tudo, 12 de forma natural) numa equipa com treino leve. */
function um(op: { ffn?: number; res?: number; idade?: number; treino?: string } = {}) {
  const st = new PlayerStore(16), j = 0;
  st.n = 1; st.clube[j] = 0; st.recupClube = new Float32Array(1).fill(1); st.treinoClube = new Uint8Array([ESCOLHAS_TREINO.indexOf((op.treino ?? 'leve') as 'leve')]);
  for (let a = 0; a < N_ATR; a++) st.atr[j * N_ATR + a] = 13;
  st.atr[IDX.ffn] = op.ffn ?? 12; st.atr[IDX.res] = op.res ?? 13;
  st.nasc[j] = Math.round(DIA - (op.idade ?? 26) * 365.25);
  st.condicao[j] = 100; st.fadiga[j] = 0; st.ritmo[j] = 85; st.diaCarga[j] = DIA; st.esforco[j] = DIA - 7;
  return st;
}
/** Sem folga na semana, para reproduzir a tabela só com treino leve. */
const jogar = (st: PlayerStore, d: number, min = 90, pos = 'MC') => aplicarJogo(st, 0, d, pos, min, 1, RITMO.jogo);

beforeAll(() => definirGeo(parseCsv(readFileSync('data/geo/paises.csv', 'utf8'))));

describe('condição e fadiga (2.1 a 2.4)', () => {
  it('recuperação do médio-centro mediano: 81, 89, 94, 96, 98 e 99 aos 7 dias', () => {
    const st = um(); jogar(st, DIA);
    for (const [d, v] of [[1, 81], [2, 89], [3, 94], [4, 96], [5, 98], [7, 99]]) expect(Math.abs(cargaEm(st, 0, DIA + d).c - v), `${d} dias`).toBeLessThanOrEqual(2);
  });
  it('fadiga antes de cada jogo: 21 (1 por semana), 64 (2 por semana), 74 (de 3 em 3 dias); 14 dias sem jogar: 72 → 44', () => {
    const regime = (dias: number[]) => { const st = um(); let d = DIA, k = 0; while (d < DIA + 200) { jogar(st, d); d += dias[k++ % dias.length]; } return cargaEm(st, 0, d).f; };
    expect(Math.abs(regime([7]) - 21)).toBeLessThanOrEqual(2);
    expect(Math.abs((regime([3, 4]) + regime([4, 3])) / 2 - 64)).toBeLessThanOrEqual(3);
    expect(Math.abs(regime([3]) - 74)).toBeLessThanOrEqual(2);
    const st = um(); st.fadiga[0] = 72; expect(Math.abs(cargaEm(st, 0, DIA + 14).f - 44)).toBeLessThanOrEqual(2);
  });
  it('resistência, forma natural, idade, fadiga, estilo, staff e treino mexem no sentido certo', () => {
    const cond = (st: PlayerStore) => { jogar(st, DIA); return cargaEm(st, 0, DIA + 2).c; };
    const base = cond(um());
    expect(cond(um({ res: 18 }))).toBeGreaterThan(base); expect(cond(um({ ffn: 18 }))).toBeGreaterThan(base); expect(cond(um({ idade: 36 }))).toBeLessThan(base); expect(cond(um({ idade: 20 }))).toBeGreaterThan(base);
    const st = um(); st.recupClube[0] = 1.15; expect(cond(st)).toBeGreaterThan(base);
    const f = um(); f.fadiga[0] = 90; expect(cond(f)).toBeLessThan(base);
    const semana = (t: string) => { const s = um({ treino: t }); jogar(s, DIA); return cargaEm(s, 0, DIA + 7); };
    expect(semana('intensa').f).toBeGreaterThan(semana('leve').f); expect(semana('intensa').c).toBeLessThan(semana('leve').c);
    expect(factorEstilo({ pressao: 1, ritmo: 1 } as never, 'gegenpressen')).toBeCloseTo(1.12); for (const p of [-1, 0, 1]) for (const r of [-1, 0, 1]) { const x = factorEstilo({ pressao: p, ritmo: r } as never, 'catenaccio'); expect(x).toBeGreaterThanOrEqual(0.93); expect(x).toBeLessThanOrEqual(1.08); }
    const s = um(); expect(desgasteJogo(s, 0, 'MC', 90, 1, 85)).toBeCloseTo(33); expect(desgasteJogo(s, 0, 'GR', 90, 1, 85)).toBeCloseTo(10); expect(desgasteJogo(s, 0, 'MC', 200, 1, 85)).toBeCloseTo(44);
    expect(desgasteJogo(s, 0, 'MC', 90, 1, 50) / 33).toBeCloseTo(1.1); expect(desgasteJogo(s, 0, 'MC', 90, 1, 85, 90) / 33).toBeCloseTo(1.08);
    expect(parteDoJogo(90)).toBeCloseTo(1); expect((parteDoJogo(90) - parteDoJogo(70)) / 20).toBeGreaterThan(parteDoJogo(70) / 70);
  });
  it('ritmo: +12 por jogo, parado mais de 7 dias perde 1,5 por dia, e as férias não descem de 35', () => {
    const st = um(); st.ritmo[0] = 60; jogar(st, DIA); expect(st.ritmo[0]).toBeCloseTo(72); expect(cargaEm(st, 0, DIA + 7).r).toBeCloseTo(72); expect(cargaEm(st, 0, DIA + 9).r).toBeCloseTo(69);
    const v = um(), ini = inicioLiga(2027); v.diaCarga[0] = ini - 78; v.esforco[0] = ini - 80; v.fadiga[0] = 60;
    const f = cargaEm(v, 0, ini - 36); expect(f.r).toBeCloseTo(35, 0); expect(f.f).toBeLessThan(20);
    const p = cargaEm(v, 0, ini - 1); expect(p.r).toBeGreaterThan(74); expect(p.r).toBeLessThan(86);
  });
  it('o valor de um dia não depende de quando se guardou o estado', () => {
    const a = um({ treino: 'normal' }), b = um({ treino: 'normal' }); jogar(a, DIA); jogar(b, DIA);
    for (let d = 1; d < 10; d++) consolidar(b, 0, DIA + d);
    const x = { ...cargaEm(a, 0, DIA + 10) }, y = { ...cargaEm(b, 0, DIA + 10) };
    expect(x.c).toBeCloseTo(y.c, 3); expect(x.f).toBeCloseTo(y.f, 3); expect(x.r).toBeCloseTo(y.r, 3);
  });
});

describe('rendimento e lesões (2.5 e 2.6)', () => {
  it('tabelas e tectos em 1 000 combinações', () => {
    const z = { c: 100, f: 0, r: 100 };
    for (const [c, v] of [[95, 0], [90, -0.01], [85, -0.025], [80, -0.045], [70, -0.09]]) expect(efeitoCarga({ ...z, c })).toBeCloseTo(v);
    for (const [f, v] of [[35, 0], [50, -0.01], [70, -0.03], [90, -0.05]]) expect(efeitoCarga({ ...z, f })).toBeCloseTo(v);
    for (const [r, v] of [[80, 0], [60, -0.02], [40, -0.05], [20, -0.08]]) expect(efeitoCarga({ ...z, r })).toBeCloseTo(v);
    const rng = Rng.de(1, 'carga'), st = um();
    for (let k = 0; k < 1000; k++) {
      const js: Carga[] = Array.from({ length: 11 }, () => ({ c: rng.next() * 100, f: rng.next() * 100, r: rng.next() * 100 })), ef = js.map((x) => efeitoCarga(x, efeitoFusos(DIA + rng.int(0, 14), DIA)));
      for (const e of ef) { expect(e).toBeLessThanOrEqual(0); expect(e).toBeGreaterThanOrEqual(-EFEITO_CARGA.jogador_max); }
      expect(efeitoEquipa(ef)).toBeGreaterThanOrEqual(-EFEITO_CARGA.equipa_max);
      st.esforco[0] = DIA - rng.int(1, 10); st.zonaLesao[0] = rng.int(0, 4); st.zonaDesde[0] = DIA - rng.int(0, 90);
      const r = riscoLesao(st, 0, DIA, js[0], 0.4 + rng.next() * 2);
      expect(r.total).toBeGreaterThanOrEqual(LESOES_CARGA.limites[0]); expect(r.total).toBeLessThanOrEqual(LESOES_CARGA.limites[1]); expect(r.muscular + r.contacto).toBeCloseTo(r.total);
    }
  });
  it('o cansaço pesa nas musculares e quase nada nas de contacto', () => {
    const st = um(), bom = { c: 98, f: 20, r: 90 }, mau = { c: 72, f: 70, r: 90 };
    st.esforco[0] = DIA - 7; const a = riscoLesao(st, 0, DIA, bom, 1); st.esforco[0] = DIA - 3; const b = riscoLesao(st, 0, DIA, mau, 1);
    expect(b.muscular / a.muscular).toBeCloseTo(1.32 * 1.25 * 1.2, 1); expect(b.contacto / a.contacto).toBeLessThan(1.12);
  });
  it('regresso de lesão longa: minutos a subir em 3 a 5 jogos', () => {
    const st = um(), l: number[] = []; for (st.regresso[0] = 5; st.regresso[0] > 0; st.regresso[0]--) l.push(limiteMinutos(st, 0)); l.push(limiteMinutos(st, 0));
    expect([...l].sort((a, b) => a - b)).toEqual(l); expect(l[0]).toBe(30); expect(l.at(-1)).toBe(90);
  });
});

describe('viagens (3)', () => {
  const pares: [string, string, number, number][] = [['ENG', 'ESP', 1356, 1], ['POR', 'TUR', 3313, 3], ['POR', 'KAZ', 6600, 5], ['BRA', 'ARG', 1682, 0], ['BRA', 'ECU', 4300, 2], ['EGY', 'ANG', 4720, 1], ['MAR', 'RSA', 7619, 1], ['KSA', 'JPN', 8827, 6], ['ESP', 'BRA', 8377, 4], ['ENG', 'ARG', 11140, 3], ['ITA', 'AUS', 16398, 9]];
  it.each(pares)('%s–%s: %i km (±2%%), %i fusos', (a, b, km, fusos) => { const d = distancia(a, b)!; expect(Math.abs(d.km / km - 1)).toBeLessThan(0.02); expect(d.fusos).toBe(fusos); });
  it('mesmo país ou menos de 2 500 km: nenhum efeito', () => {
    expect(viagem('BRA', 'BRA')).toBeNull(); expect(viagem('USA', 'USA')).toBeNull(); expect(viagem('ENG', 'ESP')).toBeNull(); expect(idaEVolta('POR', 'GER', DIA, 'normal')).toBeNull();
    expect(efeitoViagem(null)).toEqual({ recuperacao: 1, fadiga: 0 });
  });
  it('classes de distância, níveis e fusos', () => {
    const e = (a: string, b: string, n: 'economico' | 'normal' | 'fretado' = 'normal') => efeitoViagem(viagem(a, b), n);
    expect(e('POR', 'TUR')).toEqual({ recuperacao: 0.85, fadiga: 1 }); expect(e('POR', 'KAZ').recuperacao).toBeCloseTo(0.65); expect(e('ENG', 'ARG').fadiga).toBe(3.5);
    expect(1 - e('ENG', 'ARG', 'fretado').recuperacao).toBeCloseTo(0.6 * 0.7); expect(e('ENG', 'ARG', 'economico').fadiga).toBeCloseTo(3.5 * 1.15);
    expect(fusosQueContam(viagem('EGY', 'ANG'))).toBe(0); expect(efeitoFusos(DIA + 3, DIA)).toBeCloseTo(-0.015); expect(efeitoFusos(DIA + 12, DIA)).toBe(-VIAGENS.fusos.maximo); expect(efeitoFusos(DIA, DIA)).toBe(0);
    for (const n of NIVEIS_VIAGEM_IDS) expect(custoViagem(9000, n)).toBeGreaterThan(custoViagem(3000, n)); expect(NIVEIS_VIAGEM.fretado.custo).toBeGreaterThan(NIVEIS_VIAGEM.economico.custo);
  });
  it('a viagem distante atrasa a recuperação na ida e na volta e soma fadiga', () => {
    const casa = um(), longe = um(), v = idaEVolta('ENG', 'ARG', DIA + 4, 'normal')!;
    for (const [s, x] of [[casa, null], [longe, v]] as const) { jogar(s, DIA); aplicarJogo(s, 0, DIA + 4, 'MC', 90, 1, RITMO.jogo, x?.ida); if (x) marcarViagem(s, 0, x.volta); }
    expect(longe.condicao[0]).toBeLessThan(casa.condicao[0]);
    const a = { ...cargaEm(casa, 0, DIA + 6) }, b = { ...cargaEm(longe, 0, DIA + 6) };
    expect(b.c).toBeLessThan(a.c - 2); expect(b.f - a.f).toBeGreaterThan(5); expect(longe.eKm[0]).toBeGreaterThan(20000);
  });
});

it('gravação antiga: condição 95, ritmo 75 e fadiga pelos minutos do mês (25 sem eles)', () => {
  const st = um(); st.n = 2; const v = st as unknown as Record<string, unknown>;
  for (const k of ['condicao', 'ritmo', 'fadiga']) v[k] = new Uint8Array(16).fill(60);
  st.posNat[0] = st.posNat[1] = IDX_POS.MC; st.minMes[0] = 720; st.diaCarga.fill(12345); migrarCarga(st, DIA);
  expect([st.condicao[0], st.ritmo[0], st.fadiga[1]]).toEqual([95, 75, 25]); expect(st.fadiga[0]).toBeGreaterThan(30); expect(st.fadiga[0]).toBeLessThan(75); expect(st.diaCarga[1]).toBe(DIA);
  expect(fadigaDosMinutos('MC', 720)).toBeGreaterThan(fadigaDosMinutos('MC', 270)); st.condicao[0] = 50; migrarCarga(st, DIA + 1); expect(st.condicao[0]).toBe(50);
});
