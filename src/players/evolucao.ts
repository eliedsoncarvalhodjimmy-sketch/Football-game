// Evolução mensal, aposentação e reposição dos jogadores.
// Os atributos são inteiros (Uint8); a evolução fraccionária aplica-se por
// arredondamento estocástico (cada atributo sobe 1 ponto com probabilidade igual
// à fracção), o que mantém o valor esperado sem guardar acumuladores.
import { Rng } from '../core/rng.ts';
import { N_ATR, IDX, ATRIBUTOS } from '../config/atributos.ts';
import { PAPEIS_DA_POSICAO, POSICOES, IDX_POS, type Posicao } from '../config/papeis.ts';
import { EVOLUCAO as E } from '../config/evolucao.ts';
import { GERACAO_JOGADORES as G } from '../config/geracaoJogadores.ts';
import { PESOS_PAPEL, PESOS_OVR_POS, type PlayerStore } from './store.ts';
import { ESCALA_OVR } from '../config/ovr.ts';
import { OVR_FM } from '../config/fm27.ts';
import { gerarJogador, ovrAlvoClube } from './gerador.ts';
import { eArea, efeitoDeclinio, efeitosClube, reparticaoTreino } from '../staff/efeitos.ts';
import type { World } from '../engine/world.ts';

/**
 * Atributos relevantes de cada posição: peso > 0 em algum papel; no modo fm27, mais os que pesam no OVR (Prompt 13)
 * a partir de E.peso_ovr_relevante (assim os atributos novos do FM27 — coragem, forma física natural, … — evoluem).
 */
const RELEVANTES: number[][] = POSICOES.map((p, pi) => {
  const s = new Set<number>();
  for (const r of PAPEIS_DA_POSICAO[p]) PESOS_PAPEL[r].forEach((w, k) => { if (w > 0) s.add(k); });
  const q = PESOS_OVR_POS[pi];
  if (OVR_FM) q.idx.forEach((k, n) => { if (q.w[n] >= E.peso_ovr_relevante) s.add(k); });
  return OVR_FM ? [...s].sort((a, b) => a - b) : [...s];
});
/** OVR ganho quando todos os atributos relevantes sobem 1 ponto (converte a variação de OVR em pontos de atributo). */
const SENSIBILIDADE: number[] = POSICOES.map((_, pi) => {
  if (!OVR_FM) return 99 / 19; // modo gerado: 1 ponto de adequação = 99/19 de OVR, como antes
  const q = PESOS_OVR_POS[pi];
  let s = 0;
  q.idx.forEach((k, n) => { if (RELEVANTES[pi].includes(k)) s += q.w[n]; });
  return ESCALA_OVR.beta * s;
});
/** Os outros atributos de cada posição (Prompt 13): evoluem a E.secundarios_fraccao do ritmo; os de GR só nos GR. */
const SECUNDARIOS: number[][] = POSICOES.map((p, pi) =>
  ATRIBUTOS.map((_, k) => k).filter((k) => !RELEVANTES[pi].includes(k) && (p === 'GR' || ATRIBUTOS[k].grupo !== 'guarda_redes')));
const FISICOS = new Set(E.declinio_fisico.map((id) => IDX[id as keyof typeof IDX]));
const MENTAIS_TARDIOS = new Set(E.mentais_tardios.map((id) => IDX[id as keyof typeof IDX]));
const GR = IDX_POS.GR;

export interface ContextoEvolucao {
  /** Fracção dos minutos possíveis jogados no último mês (0–1). */
  parteMinutos: (i: number) => number;
  /** Desenvolvimento de jovens do treinador principal do clube (1–20). */
  desenvolvimentoTreinador: (clube: number, jogador?: number) => number;
  /** Multiplicador do crescimento (ex.: jovem titular numa liga competitiva, Bloco C). */
  multCrescimento?: (i: number) => number;
  /** Ajuste aditivo mensal (ex.: âncora da liga, Bloco C). */
  ajuste?: (i: number) => number;
}

/** Variação mensal esperada de OVR (sem ruído), exposta para os testes e as curvas. */
export function variacaoEsperada(idade: number, gr: boolean, ovr: number, pot: number, prof: number, amb: number, parte: number, dev: number, mult = 1, multDeclinio = 1): number {
  const cresc = mult * E.taxa_crescimento(idade) * Math.max(0, pot - ovr) * E.factor_minutos(parte) * E.factor_treinador(dev) * E.factor_personalidade(prof, amb);
  const decl = E.declinio(gr ? idade - E.atraso_gr : idade) * E.protecao_prof(prof) * multDeclinio;
  return cresc - decl;
}

/** Soma dos pesos dos papéis de cada posição (constante, calculada uma vez). */
const PESOS_POSICAO: Map<number, number>[] = [];

/** Repartição do treino numa posição, acertada para a soma não mudar: o que se ganha a mais numa área perde-se nas outras
 *  (pelos pesos no OVR nos atributos que contam para a posição; pela média nos outros). */
export function focoDaPosicao(foco: Float64Array, pos: number): Float64Array {
  const out = Float64Array.from(foco), rel = RELEVANTES[pos], q = PESOS_OVR_POS[pos];
  let pesos = OVR_FM ? new Map<number, number>() : PESOS_POSICAO[pos];
  if (OVR_FM) q.idx.forEach((k, n) => pesos.set(k, q.w[n]));
  else if (!pesos) {
    pesos = PESOS_POSICAO[pos] = new Map();
    for (const r of PAPEIS_DA_POSICAO[POSICOES[pos]]) PESOS_PAPEL[r].forEach((w, k) => pesos.set(k, (pesos.get(k) ?? 0) + w));
  }
  for (const [ks, peso] of [[rel, (k: number) => pesos.get(k) ?? 0], [SECUNDARIOS[pos], () => 1]] as const) {
    let a = 0, b = 0;
    for (const k of ks) { const p = peso(k); a += p; b += p * foco[k]; }
    if (b > 0) for (const k of ks) out[k] = (foco[k] * a) / b;
  }
  return out;
}

/** Aplica uma variação de OVR a um jogador, distribuída pelos atributos da posição natural. */
export function aplicarVariacao(st: PlayerStore, i: number, delta: number, idade: number, rng: Rng, foco?: Float64Array | null) {
  const p = st.posNat[i];
  const rel = RELEVANTES[p];
  const dA = Math.abs(delta) / SENSIBILIDADE[p]; // em pontos de atributo (1–20), pela fórmula do OVR
  const base = i * N_ATR;
  let mudou = false;
  const sec = SECUNDARIOS[p], fs = E.secundarios_fraccao;
  if (delta > 0) {
    for (const k of rel) if (rng.next() < dA * (foco ? foco[k] : 1) && st.atr[base + k] < 20) { st.atr[base + k]++; mudou = true; }
    for (const k of sec) if (rng.next() < dA * fs * (foco ? foco[k] : 1) && st.atr[base + k] < 20) { st.atr[base + k]++; mudou = true; }
  } else if (delta < 0) {
    for (const k of rel) {
      const f = FISICOS.has(k) ? 1.6 : MENTAIS_TARDIOS.has(k) ? 0.3 : 0.9;
      if (rng.next() < dA * f && st.atr[base + k] > 1) { st.atr[base + k]--; mudou = true; }
    }
    for (const k of sec) {
      const f = FISICOS.has(k) ? 1.6 : MENTAIS_TARDIOS.has(k) ? 0.3 : 0.9;
      if (rng.next() < dA * f * fs && st.atr[base + k] > 1) { st.atr[base + k]--; mudou = true; }
    }
    // Os mentais ainda podem subir um pouco depois dos 30.
    if (idade < 34) for (const k of MENTAIS_TARDIOS) if (rng.next() < 0.02 && st.atr[base + k] < 20) { st.atr[base + k]++; mudou = true; }
  }
  if (!mudou) return;
  st.recalcular(i);
  // Ninguém ultrapassa o potencial.
  let guarda = 0;
  while (st.ovrNat(i) > st.pot[i] && guarda++ < 40) {
    const k = rel[Math.floor(rng.next() * rel.length)];
    if (st.atr[base + k] > 1) { st.atr[base + k]--; st.recalcular(i); }
  }
}

/** Parte dos minutos por omissão (antes do motor do Bloco B): pela ordem no plantel. */
export function parteMinutosPorOrdem(w: World, st: PlayerStore): (i: number) => number {
  const parte = new Float32Array(st.n);
  for (const pl of w.plantel) {
    const ord = [...pl].sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
    ord.forEach((j, r) => { parte[j] = r < 14 ? E.parte_minutos_padrao.titular : E.parte_minutos_padrao.suplente; });
  }
  return (i) => parte[i];
}

/** Evolução de um mês para todos os jogadores com clube. */
export function evoluirMes(w: World, st: PlayerStore, dia: number, ctx: ContextoEvolucao, so?: (i: number) => boolean) {
  const rng = Rng.de(w.semente, 'evolucao', dia);
  // Staff de cada clube (Prompt 31): para onde vai a evolução (por posição) e quanto se atrasa o declínio.
  const focos = new Map<number, Float64Array[] | null>(), reps = new Map<number, Float64Array>(), sm = w.economia?.staff, velhos = new Map<number, number>();
  const foco = (c: number, pos: number) => {
    let f = focos.get(c);
    if (f === undefined) { f = sm?.porClube[c]?.length ? [] : null; focos.set(c, f); }
    if (!f || f[pos]) return f && f[pos];
    let rep = reps.get(c);
    if (!rep) reps.set(c, (rep = reparticaoTreino(efeitosClube(w, c))));
    return (f[pos] = focoDaPosicao(rep, pos));
  };
  const velho = (c: number) => { let v = velhos.get(c); if (v === undefined) velhos.set(c, (v = efeitoDeclinio(eArea(w, c, 'fisico')))); return v; };
  for (let i = 0; i < st.n; i++) {
    if (st.clube[i] < 0) continue;
    if (so && !so(i)) continue;
    const idade = st.idade(i, dia);
    const gr = st.posNat[i] === GR;
    const esperado = variacaoEsperada(idade, gr, st.ovrNat(i), st.pot[i], st.oculto(i, 'prof'), st.oculto(i, 'amb'), ctx.parteMinutos(i), ctx.desenvolvimentoTreinador(st.clube[i], i), ctx.multCrescimento?.(i) ?? 1, velho(st.clube[i])) + (ctx.ajuste?.(i) ?? 0);
    const delta = esperado + rng.normal(0, E.ruido);
    if (Math.abs(delta) < 0.01) continue;
    aplicarVariacao(st, i, delta, idade, rng, delta > 0 ? foco(st.clube[i], st.posNat[i]) : null);
  }
}

/**
 * Fim de época de um clube: aposentações e reposição para manter a composição do plantel.
 * (Os novos jogadores são gerados; a academia real chega no Prompt 4.)
 */
export function renovarPlantel(w: World, st: PlayerStore, c: number, dia: number, rng: Rng, epoca: number, repor = true): { aposentados: number[]; novos: number[] } {
  const aposentados: number[] = [];
  const restantes: number[] = [];
  for (const j of w.plantel[c]) {
    const idade = st.idade(j, dia);
    if (st.clube[j] === c && rng.chance(E.prob_aposentacao(idade, st.posNat[j] === GR) * (E.aposentacao_topo.find((x) => st.ovrNat(j) >= x.ovr)?.factor ?? 1))) { st.clube[j] = -2; aposentados.push(j); }
    else if (st.clube[j] === c) restantes.push(j);
  }
  // Com a academia (Prompt 4, Bloco C) não há reposição gerada: as vagas enchem-se com promoções e com o mercado.
  if (!repor) { w.plantel[c] = restantes; return { aposentados, novos: [] }; }
  // Repõe as posições que faltam face à composição-modelo.
  const falta = new Map<Posicao, number>();
  for (const slot of G.composicao) { const pos = (slot === 'ED|EE' ? 'ED' : slot) as Posicao; falta.set(pos, (falta.get(pos) ?? 0) + 1); }
  for (const j of restantes) {
    let pos = POSICOES[st.posNat[j]];
    if (pos === 'EE' || pos === 'ED') pos = (falta.get('ED') ?? 0) > 0 ? 'ED' : 'EE';
    falta.set(pos, (falta.get(pos) ?? 0) - 1);
  }
  const L = ovrAlvoClube(w, c);
  // Âncora: se o plantel derivou face ao que tinha na geração (relativamente ao nível do clube), a reposição compensa.
  const ref = w.ovrReferencia?.[c];
  const media = restantes.reduce((s, j) => s + st.ovrNat(j), 0) / Math.max(1, restantes.length);
  const deriva = ref === undefined || Number.isNaN(ref) || !restantes.length ? 0 : Math.max(-G.reposicao_ancora.maximo, Math.min(G.reposicao_ancora.maximo, media - L - ref));
  const novos: number[] = [];
  let k = 0;
  for (const [pos0, n] of falta) {
    for (let x = 0; x < n; x++) {
      const pos = pos0 === 'ED' && rng.chance(0.5) ? 'EE' : pos0;
      // Reposição: sobretudo jovens (18–23) abaixo do nível do clube, com potencial à volta dele.
      const idade = 18 + rng.next() * 5;
      const t0 = L - 3 - G.reposicao_ancora.ganho * deriva + rng.normal(0, G.ruido_ovr);
      const t = Math.max(15, t0 - G.atraso_jovem(idade));
      const pot = Math.min(99, Math.max(t, t0 + 0.5 * G.margem_potencial(idade) + rng.normal(0, G.ruido_potencial)));
      const pais = w.clubes[c].pais;
      novos.push(gerarJogador(st, rng, { id: `${w.clubes[c].id}_r${epoca}_${++k}`, pais, pos, idade, dia, ovr: t, potencial: pot, clube: c }));
    }
  }
  w.plantel[c] = [...restantes, ...novos];
  return { aposentados, novos };
}

/** Guarda, por clube, a média do OVR do plantel menos o nível do clube (âncora da reposição). */
export function registarReferencia(w: World, st: PlayerStore, c: number) {
  if (!w.ovrReferencia || w.ovrReferencia.length < w.clubes.length) {
    const n = new Float32Array(w.clubes.length).fill(NaN);
    if (w.ovrReferencia) n.set(w.ovrReferencia);
    w.ovrReferencia = n;
  }
  const js = w.plantel[c] ?? [];
  w.ovrReferencia[c] = js.length ? js.reduce((s, j) => s + st.ovrNat(j), 0) / js.length - ovrAlvoClube(w, c) : NaN;
}
