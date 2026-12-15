// Treino para mudar de posição (15/12/2026): só no clube do utilizador; a familiaridade sobe todos os dias e, no fim,
// a posição natural muda e os atributos ajustam-se aos pesos do OVR da posição nova. Determinístico (semente própria).
import { Rng } from '../core/rng.ts';
import { TREINO_POSICAO as T } from '../config/treinoPosicao.ts';
import { N_POS, POSICOES } from '../config/papeis.ts';
import { ATRIBUTOS, N_ATR } from '../config/atributos.ts';
import { PESOS_OVR, GRUPO_OVR } from '../config/ovr.ts';
import type { PlayerStore } from './store.ts';
import type { World } from '../engine/world.ts';

export interface TreinoPos { j: number; de: number; para: number; inicio: number; fim: number; famIni: number }

const pesosNorm = (pos: number) => {
  const w = PESOS_OVR[GRUPO_OVR[POSICOES[pos]]].w as Record<string, number | undefined>;
  const v = ATRIBUTOS.map((a) => w[a.id] ?? 0), s = v.reduce((t, x) => t + x, 0) || 1;
  return v.map((x) => x / s);
};

/** Variação esperada (contínua) de cada atributo ao passar de `de` para `para`: o maior |Δ| vale `amplitude`. */
export function variacaoAtributos(de: number, para: number): number[] {
  const a = pesosNorm(de), b = pesosNorm(para), d = b.map((x, k) => x - a[k]);
  const m = Math.max(...d.map(Math.abs)) || 1;
  return d.map((x) => (x / m) * T.amplitude);
}

export class TreinoPosicao {
  treinos = new Map<number, TreinoPos>();
  constructor(public w: World, public c: number) {}

  idade(j: number, dia: number) { return Math.floor((dia - this.w.jogadores!.nasc[j]) / 365.25); }

  semanas(j: number, para: number, dia: number): number {
    const st = this.w.jogadores!, f = st.fam[j * N_POS + para], ver = st.oculto(j, 'ver') || 10;
    const base = T.semanas[0] + ((T.semanas[1] - T.semanas[0]) * (20 - Math.min(20, Math.max(1, f)))) / 19;
    const s = base - (ver - 10) * T.versatilidade_semanas + Math.max(0, this.idade(j, dia) - T.idade_limite) * T.idade_semanas;
    return Math.round(Math.min(T.semanas[1], Math.max(T.semanas[0], s)));
  }

  /** Porque não pode (null = pode). */
  impedimento(j: number, para: number): string | null {
    const st = this.w.jogadores!;
    if (st.clube[j] !== this.c) return 'Só jogadores do teu plantel.';
    if (para < 0 || para >= N_POS) return 'Posição desconhecida.';
    if (para === st.posNat[j]) return 'Já é a posição natural dele.';
    if ((POSICOES[para] === 'GR') !== (POSICOES[st.posNat[j]] === 'GR')) return 'Um guarda-redes não muda para o campo, nem ao contrário.';
    return null;
  }

  iniciar(j: number, para: number, dia: number) {
    const st = this.w.jogadores!;
    const s = this.semanas(j, para, dia);
    this.treinos.set(j, { j, de: st.posNat[j], para, inicio: dia, fim: dia + s * 7, famIni: st.fam[j * N_POS + para] });
  }

  /** Avança um dia: sobe a familiaridade; no último dia muda a posição e ajusta os atributos. */
  dia(d: number) {
    const st = this.w.jogadores!;
    for (const t of [...this.treinos.values()]) {
      if (st.clube[t.j] !== this.c) { this.treinos.delete(t.j); continue; }
      const p = Math.min(1, (d - t.inicio) / (t.fim - t.inicio));
      const k = t.j * N_POS + t.para;
      st.fam[k] = Math.max(st.fam[k], Math.round(t.famIni + (T.final - t.famIni) * p));
      if (d >= t.fim) this.concluir(t, d);
    }
  }

  private concluir(t: TreinoPos, d: number) {
    const st = this.w.jogadores!, j = t.j, rng = Rng.de(this.w.semente, 'treino-posicao', st.ids[j], t.inicio);
    const ver = st.oculto(j, 'ver') || 10, velho = this.idade(j, d) > T.idade_limite;
    const v = variacaoAtributos(t.de, t.para), base = j * N_ATR;
    for (let k = 0; k < v.length; k++) {
      let x = v[k] > 0 ? v[k] * (0.5 + ver / 20) * (velho ? T.ganho_veterano : 1) : v[k] * (1.5 - ver / 20);
      x = Math.trunc(x) + (rng.next() < Math.abs(x - Math.trunc(x)) ? Math.sign(x) : 0); // arredondamento estocástico
      if (x) st.atr[base + k] = Math.min(20, Math.max(1, st.atr[base + k] + x));
    }
    st.fam[j * N_POS + t.de] = Math.max(st.fam[j * N_POS + t.de], T.antiga_minima);
    st.fam[j * N_POS + t.para] = Math.max(st.fam[j * N_POS + t.para], T.final);
    st.posNat[j] = t.para;
    st.recalcular(j);
    this.w.motor?.cache.limpar();
    this.treinos.delete(j);
  }
}

/** Previsão para a ficha: semanas, OVR actual (na posição natural) e estimado na posição nova no fim do treino,
 *  e os atributos que mais sobem e descem (variação esperada, sem o arredondamento aleatório). */
export function previsaoTreino(tp: TreinoPosicao, j: number, para: number, dia: number) {
  const st = tp.w.jogadores!, ver = st.oculto(j, 'ver') || 10, velho = tp.idade(j, dia) > T.idade_limite;
  const de = st.posNat[j], v = variacaoAtributos(de, para), base = j * N_ATR;
  const fx = v.map((x) => (x > 0 ? x * (0.5 + ver / 20) * (velho ? T.ganho_veterano : 1) : x * (1.5 - ver / 20)));
  const novo = Array.from({ length: N_ATR }, (_, k) => Math.min(20, Math.max(1, st.atr[base + k] + fx[k])));
  const ord = ATRIBUTOS.map((a, k) => ({ nome: a.nome as string, d: novo[k] - st.atr[base + k] })).filter((x) => Math.abs(x.d) >= 0.5);
  return {
    semanas: tp.semanas(j, para, dia),
    ovrAntes: st.ovrPos(j, de),
    /** OVR actual na posição nova (sem o treino). */
    ovrAgora: st.ovrPos(j, para),
    ovrDepois: ovrCom(st, j, novo, para),
    sobem: ord.filter((x) => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 3).map((x) => x.nome),
    descem: ord.filter((x) => x.d < 0).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.nome),
  };
}

/** OVR na posição `pos` com outros atributos (aplica, lê e repõe; a mesma fórmula do plantel nos dois modos). */
function ovrCom(st: PlayerStore, j: number, atr: number[], pos: number): number {
  const base = j * N_ATR, antes = st.atr.slice(base, base + N_ATR);
  for (let k = 0; k < N_ATR; k++) st.atr[base + k] = Math.round(atr[k]);
  st.recalcular(j);
  const o = st.ovrPos(j, pos);
  st.atr.set(antes, base);
  st.recalcular(j);
  return o;
}
