// NXGN 50 (Prompt 16, Bloco B; DECISIONS 270): os 50 jovens mais promissores do mundo, publicada a 1 de Agosto.
// Ranking pelo potencial, nível actual, trajectória e minutos, com ruído pequeno e determinístico. Cobre o mundo inteiro
// (clubes das ligas, academias, livres e clubes fora das ligas). A lista é pública mas nunca mostra o potencial: guarda-o
// (e o OVR) só para o histórico e os testes; a vista mostra o que os olheiros do utilizador sabem.
import { hash32 } from '../core/rng.ts';
import { NXGN } from '../config/nxgn.ts';
import type { World } from '../engine/world.ts';

export interface EntradaNxgn { j: number; rank: number; clube: number; idade: number; ovr: number; pot: number }
export interface ListaNxgn { ano: number; dia: number; entradas: EntradaNxgn[] }

function gauss(a: number, b: number): number {
  const u = (hash32('nxgn', a, b) + 1) / 4294967297, v = (hash32('nxgn2', b, a) + 1) / 4294967297;
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export class Nxgn {
  listas: ListaNxgn[] = [];
  /** Jogadores da lista em vigor (visibilidade). */
  private actual = new Set<number>();

  constructor(public w: World) {}

  /** Pontuação de um candidato (sem ruído). */
  pontuacao(j: number, dia: number): number {
    const st = this.w.jogadores!;
    const idade = st.idade(j, dia), ovr = st.ovrNat(j);
    const traj = ovr - 50 + NXGN.pontos_por_ano * (NXGN.idade_maxima - idade);
    const min = Math.min(1, st.wMinutos[j] / NXGN.minutos_referencia);
    return st.pot[j] + NXGN.peso_ovr * ovr + NXGN.peso_trajectoria * traj + NXGN.peso_minutos * min;
  }

  /** Publica a lista do ano (chamado a 1 de Agosto, antes de abrir a janela dos prémios, com os minutos da época). */
  publicar(dia: number) {
    const w = this.w, st = w.jogadores!;
    const ano = new Date(dia * 864e5).getUTCFullYear();
    if (this.listas.some((l) => l.ano === ano)) return;
    const limite = dia - (NXGN.idade_maxima + 1) * 365.25;
    const cand: { j: number; s: number }[] = [];
    for (let j = 0; j < st.n; j++) {
      if (st.clube[j] === -2 || st.nasc[j] <= limite) continue;
      cand.push({ j, s: this.pontuacao(j, dia) + NXGN.ruido * gauss(j, ano) });
    }
    cand.sort((a, b) => b.s - a.s || a.j - b.j);
    const porPais = new Map<number, number>(), escolhidos: typeof cand = [];
    for (const x of cand) {
      if (escolhidos.length >= NXGN.tamanho) break;
      const p = st.pais[x.j], n = porPais.get(p) ?? 0;
      if (n >= NXGN.max_por_pais) continue;
      porPais.set(p, n + 1); escolhidos.push(x);
    }
    const entradas = escolhidos.map((x, i) => ({ j: x.j, rank: i + 1, clube: st.clube[x.j], idade: Math.floor(st.idade(x.j, dia)), ovr: st.ovrNat(x.j), pot: st.pot[x.j] }));
    this.listas.push({ ano, dia, entradas });
    this.actual = new Set(entradas.map((e) => e.j));
  }

  /** Está na lista em vigor (sobe o valor e o interesse, até à lista seguinte). */
  naLista(j: number): boolean { return this.actual.has(j); }

  ultima(): ListaNxgn | null { return this.listas.at(-1) ?? null; }
  lista(ano: number): ListaNxgn | null { return this.listas.find((l) => l.ano === ano) ?? null; }

  /** Movimento face à lista do ano anterior: 'novo' ou a diferença de lugares (+ = subiu). */
  movimento(ano: number, j: number): number | 'novo' {
    const ant = this.lista(ano - 1)?.entradas.find((e) => e.j === j);
    const agora = this.lista(ano)?.entradas.find((e) => e.j === j);
    if (!ant || !agora) return 'novo';
    return ant.rank - agora.rank;
  }

  /** Quem saiu da lista do ano anterior (ainda com idade para estar nela). */
  sairam(ano: number): EntradaNxgn[] {
    const ant = this.lista(ano - 1), agora = this.lista(ano);
    if (!ant || !agora) return [];
    const st = this.w.jogadores!, ids = new Set(agora.entradas.map((e) => e.j));
    return ant.entradas.filter((e) => !ids.has(e.j) && st.idade(e.j, agora.dia) < NXGN.idade_maxima + 1);
  }

  /** Quem falhou: esteve numa lista há x anos ou mais e tem hoje OVR abaixo do limiar. */
  falharam(dia: number): { lista: number; e: EntradaNxgn; ovrAgora: number }[] {
    const st = this.w.jogadores!, ano = new Date(dia * 864e5).getUTCFullYear();
    const out: { lista: number; e: EntradaNxgn; ovrAgora: number }[] = [];
    const vistos = new Set<number>();
    for (const l of this.listas) {
      if (ano - l.ano < NXGN.falhou_anos) continue;
      for (const e of l.entradas) if (!vistos.has(e.j) && st.clube[e.j] !== -2 && st.ovrNat(e.j) < NXGN.falhou_ovr) { vistos.add(e.j); out.push({ lista: l.ano, e, ovrAgora: st.ovrNat(e.j) }); }
    }
    return out;
  }

  bytes(): number { return this.listas.length * NXGN.tamanho * 24; }
}
