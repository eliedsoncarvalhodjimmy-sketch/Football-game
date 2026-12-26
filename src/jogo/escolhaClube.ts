// Prompt 29: dados do ecrã "Escolhe o teu clube". Só lê o mundo acabado de gerar (reputação, adeptos, academia, finanças e
// o objectivo que o dono fixa); as escalas são percentis no mundo e os limites estão em config/titulos.ts.
import type { World } from '../engine/world.ts';
import { ESCOLHA_CLUBE as K } from '../config/titulos.ts';
import { TIPOS_INFRA } from '../config/infraestruturas.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { N_INFRA } from '../club/store.ts';
import { fundacao } from '../club/ficha.ts';
import { contar, fundacaoReal, titulosDoClube, type Contadores } from '../historico/palmares.ts';

/** Grau da escala: 0 = Muito baixa … 4 = Muito alta; null = sem dados. */
export type Grau = 0 | 1 | 2 | 3 | 4 | null;
export interface CartaoClube {
  estrelas: number;
  fundacao: number | null;
  titulos: Contadores;
  verba: number | null;
  expectativa: string | null;
  adeptos: Grau; formacao: Grau; estabilidade: Grau;
}

export const estrelasReputacao = (rep: number) => K.estrelas.find(([min]) => rep >= min)![1];

/** Percentil (0–100) de cada valor entre todos, com os empates a meio. */
export function percentis(v: number[]): number[] {
  const o = [...v].sort((a, b) => a - b), n = o.length;
  const pos = (x: number, igual: boolean) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (o[m] < x || (igual && o[m] === x)) lo = m + 1; else hi = m; } return lo; };
  return v.map((x) => (n ? (50 * (pos(x, false) + pos(x, true))) / n : 0));
}
export const grauDe = (p: number): Grau => { let g = 0; K.percentis.forEach((min, i) => { if (p >= min) g = i; }); return g as Grau; };

/** A frase do objectivo que o dono fixa para a época. */
export function fraseExpectativa(w: World, c: number): string | null {
  const o = w.economia?.objectivos[c], E = K.expectativa as Record<string, string>;
  if (!o) return null;
  const l = w.liga[c] >= 0 ? w.ligas[w.liga[c]] : null, uefa = w.pacotes.find((p) => p.manifest.id === l?.pacote)?.manifest.confederacao === 'UEFA';
  if (o === 'título') return (l?.regras.nivel ?? 1) > 1 ? E['título_inferior'] : uefa && w.reputacao[c] >= Number(K.expectativa.tudo_reputacao) ? E.tudo : E['título'];
  if (o === 'competições europeias') return uefa ? E[o] : E.continentais;
  if (o.startsWith('top ')) return `Acabar nos ${o.slice(4)} primeiros`;
  return E[o] ?? null;
}

/** Cartão de cada clube com liga (índice do clube → cartão). Feito uma vez, quando o mundo fica pronto. */
export function cartoesClubes(w: World): Map<number, CartaoClube> {
  const ids = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0), e = w.economia, s = e?.clubes;
  const X = K.estabilidade, iA = TIPOS_INFRA.indexOf('academia');
  const grau = (f: (c: number) => number): Grau[] => (e ? percentis(ids.map(f)).map(grauDe) : ids.map(() => null));
  const adeptos = grau((c) => s!.adeptos[c]);
  const formacao = grau((c) => s!.infra[c * N_INFRA + iA]);
  const estabilidade = grau((c) => { const r = Math.max(1, s!.receitaPrevista[c]); return (X.caixa * s!.caixa[c]) / r - (X.divida * Math.max(0, s!.divida(c) - s!.dividaDono[c])) / r - X.saude * e!.calcularSaude(c); });
  const out = new Map<number, CartaoClube>();
  ids.forEach((c, i) => out.set(c, {
    estrelas: estrelasReputacao(w.reputacao[c]),
    fundacao: DATA_SOURCE === 'fm27' ? fundacaoReal(w, c) : fundacao(w, c),
    titulos: contar(w, c, titulosDoClube(w, c)),
    verba: s ? Math.max(0, Math.round(s.orcTransferencias[c])) : null,
    expectativa: fraseExpectativa(w, c), adeptos: adeptos[i], formacao: formacao[i], estabilidade: estabilidade[i],
  }));
  return out;
}
