// Estatísticas da época por passagem (29/12/2026): uma linha por jogador, clube e competição. Quem muda de clube a meio da
// época leva os totais dele, mas os jogos, golos e assistências ficam no clube e na liga onde os fez. Recomeça todas as épocas.
import type { World } from '../engine/world.ts';
import { N_CAT_COMP } from './store.ts';

/** Prova de um jogo sem a fase (play-off, eliminatórias): a Champions é uma só. */
export function provaBase(comp: string): string {
  let b = bases.get(comp);
  if (b === undefined) bases.set(comp, (b = comp.replace(/_(pe|ko)$/, '')));
  return b;
}
const bases = new Map<string, string>();

export interface Passagem { j: number; clube: number; comp: string; jogos: number; minutos: number; golos: number; assist: number; /** Soma das notas × 10. */ notas: number }

const COLUNAS = ['pJog', 'pAnt', 'pClube', 'pComp', 'pJogos', 'pMinutos', 'pGolos', 'pAssist', 'pNotas'] as const;

export class Passagens {
  n = 0;
  pJog = new Int32Array(1024); pAnt = new Int32Array(1024); pClube = new Int32Array(1024); pComp = new Uint8Array(1024);
  pJogos = new Uint8Array(1024); pMinutos = new Uint16Array(1024); pGolos = new Uint8Array(1024); pAssist = new Uint8Array(1024); pNotas = new Uint16Array(1024);
  /** Última linha de cada jogador (−1 = nenhuma). */
  ult = new Int32Array(0);
  comps: string[] = [];

  /** Linha do jogador neste clube e nesta prova (cria-a se for a primeira vez). */
  private linha(j: number, clube: number, comp: string): number {
    let k = this.comps.indexOf(comp);
    if (k < 0) k = this.comps.push(comp) - 1;
    if (j >= this.ult.length) { const u = new Int32Array(Math.max(j + 1, Math.ceil(this.ult.length * 1.25), 1024)).fill(-1); u.set(this.ult); this.ult = u; }
    for (let i = this.ult[j]; i >= 0; i = this.pAnt[i]) if (this.pClube[i] === clube && this.pComp[i] === k) return i;
    if (this.n === this.pJog.length) this.redimensionar(Math.ceil(this.n * 1.25));
    const i = this.n++;
    this.pJog[i] = j; this.pAnt[i] = this.ult[j]; this.ult[j] = i; this.pClube[i] = clube; this.pComp[i] = k;
    return i;
  }

  private redimensionar(k: number) {
    for (const c of COLUNAS) {
      const a = this[c], b = new (a.constructor as new (n: number) => typeof a)(k);
      b.set(a as never); (this as Record<string, unknown>)[c] = b;
    }
  }

  somar(j: number, clube: number, comp: string, x: { jogos?: number; minutos?: number; golos?: number; assist?: number; notas?: number }) {
    const i = this.linha(j, clube, provaBase(comp));
    if (x.jogos) this.pJogos[i] += x.jogos;
    if (x.minutos) this.pMinutos[i] += x.minutos;
    if (x.golos) this.pGolos[i] += x.golos;
    if (x.assist) this.pAssist[i] += x.assist;
    if (x.notas) this.pNotas[i] += x.notas;
  }

  private ler(i: number): Passagem {
    return { j: this.pJog[i], clube: this.pClube[i], comp: this.comps[this.pComp[i]], jogos: this.pJogos[i], minutos: this.pMinutos[i], golos: this.pGolos[i], assist: this.pAssist[i], notas: this.pNotas[i] };
  }

  /** Linhas de um jogador, da mais antiga para a mais recente. */
  de(j: number): Passagem[] {
    const out: Passagem[] = [];
    for (let i = j < this.ult.length ? this.ult[j] : -1; i >= 0; i = this.pAnt[i]) out.push(this.ler(i));
    return out.reverse();
  }

  /** Jogos, golos e assistências de um jogador por um clube, em todas as provas. */
  noClube(j: number, clube: number): { jogos: number; golos: number; assist: number } {
    const s = { jogos: 0, golos: 0, assist: 0 };
    for (let i = j < this.ult.length ? this.ult[j] : -1; i >= 0; i = this.pAnt[i]) if (this.pClube[i] === clube) { s.jogos += this.pJogos[i]; s.golos += this.pGolos[i]; s.assist += this.pAssist[i]; }
    return s;
  }

  /** Uma prova: uma linha por jogador (quem jogou nela por dois clubes soma os dois; `clubes` pela ordem em que lá jogou). */
  daProva(comp: string): (Omit<Passagem, 'clube' | 'comp'> & { clubes: number[] })[] {
    const k = this.comps.indexOf(comp), m = new Map<number, Omit<Passagem, 'clube' | 'comp'> & { clubes: number[] }>();
    if (k < 0) return [];
    for (let i = 0; i < this.n; i++) {
      if (this.pComp[i] !== k) continue;
      let x = m.get(this.pJog[i]);
      if (!x) m.set(this.pJog[i], (x = { j: this.pJog[i], clubes: [], jogos: 0, minutos: 0, golos: 0, assist: 0, notas: 0 }));
      x.clubes.push(this.pClube[i]); x.jogos += this.pJogos[i]; x.minutos += this.pMinutos[i]; x.golos += this.pGolos[i]; x.assist += this.pAssist[i]; x.notas += this.pNotas[i];
    }
    return [...m.values()];
  }

  /** Época nova: recomeça do zero (e devolve a memória). */
  limpar() {
    this.n = 0; this.comps = []; this.ult = new Int32Array(0);
    for (const c of COLUNAS) (this as Record<string, unknown>)[c] = new (this[c].constructor as new (n: number) => unknown)(1024);
  }
}

/** Registo da época em curso (criado no primeiro jogo). */
export const passagens = (w: World): Passagens => (w.passagens ??= new Passagens());

interface JogoComAutores { comp: string; casa: number; fora: number; diaAbs?: number; r?: unknown; ev?: { m: [number[], number[]]; a?: [number[], number[]] } }

/** Gravações de antes deste registo, com a época a meio: os golos e as assistências saem dos jogos guardados (dizem o clube);
 *  os jogos e os minutos vêm dos contadores por tipo de prova e, em quem mudou de clube, repartem-se pelos jogos que cada
 *  clube fez enquanto ele lá esteve (aproximação: a gravação antiga não dizia quem jogou cada jogo). */
export function migrarPassagens(w: World, jogos: JogoComAutores[], catDe: (comp: string) => number, inicio: number) {
  if (w.passagens || !w.jogadores) return;
  const st = w.jogadores, p = passagens(w);
  /** Jogos feitos por clube e tipo de prova, por ordem de data. */
  const porClube = new Map<number, { dia: number; comp: string }[]>();
  for (const g of jogos) {
    if (!g.r) continue;
    const cat = catDe(g.comp);
    if (cat < 0) continue;
    for (const c of [g.casa, g.fora]) { const k = c * N_CAT_COMP + cat, l = porClube.get(k); if (l) l.push({ dia: g.diaAbs ?? 0, comp: g.comp }); else porClube.set(k, [{ dia: g.diaAbs ?? 0, comp: g.comp }]); }
  }
  /** Mudanças de clube nesta época. */
  const mudou = new Map<number, { dia: number; de: number }[]>();
  for (const r of w.mercado?.registo ?? []) if (r.dia >= inicio && r.de >= 0 && r.de !== r.para) { const l = mudou.get(r.jogador); if (l) l.push(r); else mudou.set(r.jogador, [r]); }
  for (let j = 0; j < st.n; j++) for (let cat = 0; cat < N_CAT_COMP; cat++) {
    const i = j * N_CAT_COMP + cat, n = st.kJogos[i];
    if (!n) continue;
    const etapas: { clube: number; de: number; ate: number }[] = [];
    let de = -Infinity;
    for (const t of mudou.get(j) ?? []) { etapas.push({ clube: t.de, de, ate: t.dia }); de = t.dia; }
    if (st.clube[j] >= 0) etapas.push({ clube: st.clube[j], de, ate: Infinity });
    // Quantos jogos de cada prova fez cada clube enquanto o jogador lá esteve.
    const partes = new Map<string, { clube: number; comp: string; n: number }>();
    let total = 0;
    for (const e of etapas) for (const g of porClube.get(e.clube * N_CAT_COMP + cat) ?? []) {
      if (g.dia < e.de || g.dia >= e.ate) continue;
      const comp = provaBase(g.comp), k = `${e.clube}|${comp}`, x = partes.get(k);
      if (x) x.n++; else partes.set(k, { clube: e.clube, comp, n: 1 });
      total++;
    }
    let restoN = n, restoM = st.kMinutos[i], restoT = st.kNotas[i], falta = total;
    for (const x of partes.values()) {
      const f = x.n / falta, a = Math.round(restoN * f), m = Math.round(restoM * f), t = Math.round(restoT * f);
      if (a) p.somar(j, x.clube, x.comp, { jogos: a, minutos: m, notas: t });
      if (a) { restoN -= a; restoM -= m; restoT -= t; }
      falta -= x.n;
    }
  }
  for (const g of jogos) if (g.ev && catDe(g.comp) >= 0) for (const k of [0, 1] as const) {
    const c = k ? g.fora : g.casa;
    for (const j of g.ev.m[k]) p.somar(j, c, g.comp, { golos: 1 });
    for (const j of g.ev.a?.[k] ?? []) p.somar(j, c, g.comp, { assist: 1 });
  }
}
