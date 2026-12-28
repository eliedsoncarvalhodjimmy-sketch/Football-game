// 28/12/2026 (Prompt 32, secção 8): plantel curto contra plantel largo e políticas de rotação extremas, num calendário de 55 jogos.
import { beforeAll, describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng.ts';
import type { World } from '../src/engine/world.ts';
import { diaInicioMundo } from '../src/engine/world.ts';
import { escolherOnze } from '../src/match/onze.ts';
import { golosEsperados } from '../src/engine/match/quickSim.ts';
import { SIMULACAO_ONZE } from '../src/config/simulacao.ts';
import { prepararLado, probLesaoJogo, registarLado } from '../src/match/rapido.ts';
import { IDX, IDX_OCU, N_ATR, N_OCU } from '../src/config/atributos.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { PROFUNDIDADE as P } from '../src/config/profundidade.ts';
import { mundo } from './helpers.ts';

const JOGOS = 55, INTERVALOS = [3, 4, 3, 4, 7, 3, 4, 7, 14];
type Politica = 'treinador' | 'nunca' | 'sempre';
interface Resultado { pontos: number; depois: number; musculares: number }

const ORDEM = POSICOES.map((p) => (p === 'DC' || p === 'PL' ? 3 : p === 'MC' || p === 'MDC' ? 2 : p === 'ED' || p === 'EE' ? 1 : 0));
let w: World, c = 0, dia0 = 0, F = 0, largo24: number[] = [];
beforeAll(async () => { w = await mundo(2026); c = [...w.ligaPorId('ENG1').clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0]; dia0 = diaInicioMundo() + 45;
  const ref = prepararLado(w, c, dia0, Rng.de(2), w.plantel[c], false); F = (ref.forcaAtaque + ref.forcaDefesa) / 2; largo24 = plantelDe(24);
  // Mesma propensão a lesões, forma natural, resistência, idade e moral em todos: só o número de jogadores e a política mudam.
  const st = w.jogadores!;
  for (const j of largo24) { st.ocu[j * N_OCU + IDX_OCU.les] = 10; st.atr[j * N_ATR + IDX.ffn] = 14; st.atr[j * N_ATR + IDX.res] = 14; st.nasc[j] = dia0 - 26 * 365; st.moral[j] = 12; } });

/** Pontos esperados de um jogo com estas médias de golos. */
function pontosEsperados(a: number, b: number): number {
  const p = (l: number) => { const v = [Math.exp(-l)]; for (let k = 1; k < 12; k++) v.push((v[k - 1] * l) / k); return v; }, x = p(a), y = p(b);
  let s = 0;
  for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) s += x[i] * y[k] * (i > k ? 3 : i === k ? 1 : 0);
  return s;
}

/** Uma época de 55 jogos contra um adversário igual ao onze-tipo, com o plantel dado; a época não deixa rasto no mundo. */
function epoca(plantel: number[], politica: Politica, rep: number): Resultado {
  const st = w.jogadores!, chaves = Object.keys(st).filter((k) => { const v = (st as never)[k] as unknown; return ArrayBuffer.isView(v); });
  const copia = chaves.map((k) => ((st as never)[k] as Float32Array).slice()), t = w.motor!.treinadores[c];
  const tipo = new Set(escolherOnze(st, w.plantel[c], t, dia0, Rng.de(1)).onze.jogadores);
  const out: Resultado = { pontos: 0, depois: 0, musculares: 0 }, dias: number[] = [];
  let dia = dia0, ant: number[] = [];
  for (let k = 0; k < JOGOS; k++) { dias.push(dia); dia += INTERVALOS[k % INTERVALOS.length]; }
  const imp = (k: number) => (k % 3 === 1 ? 0.55 : 0.75);
  for (let k = 0; k < JOGOS; k++) {
    const d = dias[k], peso = politica === 'treinador' ? undefined : politica === 'nunca' ? (j: number) => (tipo.has(j) ? 6 : 1) : (j: number) => (st.posNat[j] !== 0 && ant.includes(j) ? 0.2 : 1);
    const l = prepararLado(w, c, d, Rng.de(3, rep, k), plantel, false, { importancia: imp(k), proximos: [1, 2].filter((q) => k + q < JOGOS).map((q) => ({ dia: dias[k + q], imp: imp(k + q) })), ...(peso ? { peso } : {}) });
    l.escolha.onze.jogadores.length = 11;
    const [a, b] = golosEsperados(l.forcaAtaque, l.forcaDefesa, F, F, true, SIMULACAO_ONZE), pts = pontosEsperados(a, b);
    out.pontos += pts; if (d - dia0 > 195) out.depois += pts;
    ant = [...l.escolha.onze.jogadores];
    // Lesões musculares esperadas (risco × minutos): sem o ruído do sorteio, que precisaria de milhares de épocas.
    const min = plantel.map((j) => st.eMinutos[j]), risco = plantel.map((j) => { const q = probLesaoJogo(w, j, c, d); return q.p * q.muscular; });
    registarLado(w, l, 1, 1, 1.3, 90, d, Rng.de(4, rep, k), false);
    plantel.forEach((j, i) => { out.musculares += (risco[i] * (st.eMinutos[j] - min[i])) / 90; st.suspensao[j] = 0; });
  }
  chaves.forEach((k, i) => ((st as never)[k] as Float32Array).set(copia[i]));
  return out;
}
const media = (plantel: number[], politica: Politica, n = 150): Resultado => {
  const r = Array.from({ length: n }, (_, k) => epoca(plantel, politica, k)), m = (f: (x: Resultado) => number) => r.reduce((s, x) => s + f(x), 0) / n;
  return { pontos: m((x) => x.pontos), depois: m((x) => x.depois), musculares: m((x) => x.musculares) };
};
/** O onze-tipo, outro guarda-redes e alternativas prontas (até `P.margem` pontos abaixo do titular da posição; 2.ª volta: mais um ponto). */
function plantelDe(n: number): number[] {
  const st = w.jogadores!, t = w.motor!.treinadores[c], e = escolherOnze(st, w.plantel[c], t, dia0, Rng.de(1)).onze.jogadores, out = [...e];
  const titulares = [...e].sort((a, b) => +(st.posNat[b] === 0) - +(st.posNat[a] === 0));
  // Por ordem: guarda-redes, depois um por lugar, a começar pelo eixo e pelo ataque.
  const ordem = [titulares[0], ...titulares.slice(1).sort((a, b) => ORDEM[st.posNat[b]] - ORDEM[st.posNat[a]] || a - b)];
  for (let v = 0; out.length < n; v++) for (const tit of ordem) {
    if (out.length >= n || (v > 0 && st.posNat[tit] === 0)) continue;
    const alvo = st.ovrNat(tit) - P.margem + 2 - v;
    let m = -1;
    for (let j = 0; j < st.n; j++) if (st.posNat[j] === st.posNat[tit] && !out.includes(j) && st.clube[j] >= 0 && st.idade(j, dia0) >= 22 && st.idade(j, dia0) <= 29 && Math.abs(st.ovrNat(j) - alvo) < (m < 0 ? 99 : Math.abs(st.ovrNat(m) - alvo))) m = j;
    out.push(m);
  }
  return out;
}

describe('Plantel e rotação em 55 jogos', () => {
  it('24 contra 16 jogadores com o mesmo onze: o curto perde pontos depois de Fevereiro e tem mais lesões musculares', () => {
    const largo = media(largo24, 'treinador'), curto = media(largo24.slice(0, 16), 'treinador');
    expect(curto.depois).toBeLessThan(largo.depois);
    expect(curto.musculares).toBeGreaterThan(largo.musculares);
  }, 300_000);

  it('nem repetir sempre o onze nem rodar sempre tudo é a melhor política', () => {
    const pl = largo24, eq = media(pl, 'treinador'), nunca = media(pl, 'nunca'), sempre = media(pl, 'sempre');
    expect(eq.pontos).toBeGreaterThan(nunca.pontos);
    expect(eq.pontos).toBeGreaterThan(sempre.pontos);
  }, 300_000);
});
