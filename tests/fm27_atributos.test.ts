// Prompt 13, Bloco 1: atributos do FM27, posições, potencial e OVR calibrado.
// Os testes que leem o CSV real saltam-se quando data/fm27/ não existe (repositório público).
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ATRIBUTOS, OCULTOS, N_ATR, IDX } from '../src/config/atributos.ts';
import { MAPA_ATRIBUTOS, MAPA_OCULTOS, FICHEIROS_FM27 } from '../src/config/fm27.ts';
import { PESOS_OVR, GRUPO_OVR } from '../src/config/ovr.ts';
import { POSICOES, IDX_POS } from '../src/config/papeis.ts';
import { ovrContinuo } from '../src/players/store.ts';
import { mapearPosicoes, potencialDePa, converterJogadorFm, ovrFm, colunasSemCorrespondencia } from '../src/fm27/jogador.ts';
import { parseCsv } from '../src/data/csv.ts';

const COLUNAS_FM = 'crossing,dribbling,finishing,heading,long_shots,marking,off_the_ball,passing,penalty_taking,tackling,vision,handling,aerial_reach,command_of_area,communication,kicking,throwing,anticipation,decisions,one_on_ones,positioning,reflexes,first_touch,technique,flair,corners,teamwork,work_rate,long_throws,eccentricity,rushing_out,punching,acceleration,free_kick_taking,strength,stamina,pace,jumping_reach,leadership,dirtiness,balance,bravery,consistency,aggression,agility,important_matches,injury_proneness,versatility,natural_fitness,determination,composure,concentration'.split(',');

function linha(v: number, extra: Record<string, string> = {}): Record<string, string> {
  const r: Record<string, string> = { posicao: 'MC', posicoes_secundarias: '', pe_esquerdo: '8', pe_direito: '20', CA: '120', PA: '150', fm_uid: '42' };
  for (const c of COLUNAS_FM) r[c] = String(v);
  return { ...r, ...extra };
}

describe('Prompt 13 — atributos do FM27', () => {
  it('as 52 colunas de atributos do CSV têm correspondência, sem repetições', () => {
    expect(COLUNAS_FM.length).toBe(52);
    expect(colunasSemCorrespondencia(['nome', ...COLUNAS_FM, 'equipa'])).toEqual([]);
    const destinos = [...Object.values(MAPA_ATRIBUTOS), ...Object.values(MAPA_OCULTOS)];
    expect(new Set(destinos).size).toBe(destinos.length);
    for (const id of Object.values(MAPA_ATRIBUTOS)) expect(ATRIBUTOS.some((a) => a.id === id)).toBe(true);
    for (const id of Object.values(MAPA_OCULTOS)) expect(OCULTOS.some((a) => a.id === id)).toBe(true);
    expect(N_ATR).toBe(50);
  });

  it('posições: WBR/WBL são alas (natural e secundária); a primeira é a natural', () => {
    expect(mapearPosicoes('WBR', '')).toEqual({ nat: 'ALD', sec: [] });
    expect(mapearPosicoes('DR;WBR', '')).toEqual({ nat: 'DD', sec: ['ALD'] });
    expect(mapearPosicoes('DL', 'WBL;ML')).toEqual({ nat: 'DE', sec: ['ALE', 'EE'] });
    expect(mapearPosicoes('AMR;MR', 'AMR')).toEqual({ nat: 'ED', sec: [] });
    expect(mapearPosicoes('STC', 'AMC')).toEqual({ nat: 'PL', sec: ['MO'] });
    expect(mapearPosicoes('XYZ', '')).toBeNull();
  });

  it('derivados, pés e ocultos gerados (determinísticos por fm_uid)', () => {
    const r = linha(10, { passing: '16', technique: '12', vision: '8', kicking: '14', first_touch: '11', corners: '15', free_kick_taking: '9', pe_esquerdo: '17', pe_direito: '16' });
    const j = converterJogadorFm(r)!;
    expect(j.atr[IDX.plo]).toBe(Math.round(0.5 * 16 + 0.25 * 12 + 0.25 * 8));
    expect(j.atr[IDX.jpe]).toBe(Math.round((14 + 11 + 16) / 3));
    expect(j.atr[IDX.bpa]).toBe(12);
    expect(j.pe).toBe(2); // pé fraco 16 ≥ 15: ambos
    expect(converterJogadorFm(r)!.ocu).toEqual(j.ocu);
    expect(converterJogadorFm({ ...r, fm_uid: '43' })!.ocu).not.toEqual(j.ocu);
  });

  it('potencial: monótono no PA, nunca abaixo do OVR, máximo 95', () => {
    expect(potencialDePa(200, 60)).toBe(95);
    expect(potencialDePa(60, 70)).toBe(70);
    for (let pa = 40; pa < 200; pa += 10) expect(potencialDePa(pa + 10, 1)).toBeGreaterThanOrEqual(potencialDePa(pa, 1));
  });

  it('OVR calibrado: sobe com os atributos e com o pé fraco; pesos não negativos', () => {
    for (const g of Object.values(PESOS_OVR)) for (const w of Object.values(g.w)) expect(w!).toBeGreaterThan(0);
    for (const p of POSICOES) {
      const pos = IDX_POS[p];
      const a = new Uint8Array(N_ATR).fill(10), b = new Uint8Array(N_ATR).fill(14);
      expect(ovrContinuo(b, 0, 8, pos)).toBeGreaterThan(ovrContinuo(a, 0, 8, pos));
      expect(ovrContinuo(a, 0, 15, pos)).toBeGreaterThan(ovrContinuo(a, 0, 5, pos));
      expect(GRUPO_OVR[p]).toBeDefined();
    }
    const fraco = converterJogadorFm(linha(8))!, forte = converterJogadorFm(linha(16))!;
    expect(ovrFm(forte)).toBeGreaterThan(ovrFm(fraco));
  });

  const csv = `${FICHEIROS_FM27.pasta}/${FICHEIROS_FM27.jogadores}`;
  it.skipIf(!existsSync(csv))('CSV real: R² do CA × OVR por grupo cumpre os mínimos e os melhores ficam entre 90 e 93', () => {
    const rows = parseCsv(readFileSync(csv, 'utf8').replace(/^﻿/, '')).filter((r) => r.equipa === 'principal');
    const pts: { g: string; ca: number; o: number }[] = [];
    for (const r of rows) { const j = converterJogadorFm(r); if (j) pts.push({ g: GRUPO_OVR[j.posNat], ca: j.ca, o: ovrFm(j) }); }
    const r2 = (gs: string[]) => {
      const xs = pts.filter((x) => gs.includes(x.g)), n = xs.length;
      const mx = xs.reduce((s, x) => s + x.ca, 0) / n, my = xs.reduce((s, x) => s + x.o, 0) / n;
      let sxy = 0, sxx = 0, syy = 0;
      for (const x of xs) { sxy += (x.ca - mx) * (x.o - my); sxx += (x.ca - mx) ** 2; syy += (x.o - my) ** 2; }
      return (sxy * sxy) / (sxx * syy);
    };
    expect(r2(['GR'])).toBeGreaterThanOrEqual(0.85);
    for (const gs of [['DC'], ['LAT', 'ALA'], ['MDC'], ['MC'], ['MO'], ['EXT'], ['PL']]) expect(r2(gs)).toBeGreaterThanOrEqual(0.95);
    const top = pts.map((x) => x.o).sort((a, b) => b - a);
    expect(top[0]).toBeGreaterThanOrEqual(90);
    expect(top[0]).toBeLessThanOrEqual(93);
  });
});
