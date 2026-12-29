// Alvos viáveis (25/12/2026, pedido do utilizador): antes de abrir um negócio, o clube da IA vê se o pode concluir (inscrição,
// plantel do vendedor, preço que o vendedor vai mesmo pedir) e não insiste em quem já lhe falhou. Só leitura do estado; as
// contagens ficam numa memória por dia, fora da gravação.
import { GIGANTES, PLANO_PLANTEL as P, RIVAL_DIRECTO } from '../config/negociacao.ts';
import { PROMOCAO } from '../config/academia.ts';
import { PRECO } from '../config/valor.ts';
import { grupoPos, precoPedido, valorMercado } from './valor.ts';
import { saoRivais } from '../match/rapido.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';

interface Contagem { dia: number; n: number; saidas: Map<number, number>; falhados: Set<number>; fala: number }
const memoria = new WeakMap<Mercado, Contagem>();
const CHAVE = 1e6;

/** 1 de Junho da época em curso e início da janela (Junho ou Janeiro). */
function inicios(dia: number): [number, number] {
  const d = new Date(dia * 864e5), a = d.getUTCFullYear(), m = d.getUTCMonth();
  return [Date.UTC(m >= 5 ? a : a - 1, 5, 1) / 864e5, Date.UTC(a, m >= 5 ? 5 : 0, 1) / 864e5];
}

function contar(m: Mercado, dia: number): Contagem {
  let x = memoria.get(m);
  if (!x || x.dia !== dia) x = { dia, n: -1, saidas: new Map(), falhados: new Set(), fala: -1 };
  if (x.n !== m.registo.length) {
    x.saidas.clear();
    const [epoca] = inicios(dia);
    for (let i = m.registo.length - 1; i >= 0; i--) {
      const r = m.registo[i];
      if (r.dia < epoca) break;
      if (r.tipo === 'formacao') continue;
      if (r.de >= 0) x.saidas.set(r.de, (x.saidas.get(r.de) ?? 0) + 1);
    }
    x.n = m.registo.length;
  }
  if (x.fala !== m.estat.falhados) {
    x.falhados.clear();
    for (let i = m.concluidos.length - 1; i >= 0; i--) {
      const n = m.concluidos[i];
      if (n.estado === 'falhou' && dia - n.dia <= P.sem_repetir_dias) x.falhados.add(n.comprador * CHAVE + n.jogador);
    }
    x.fala = m.estat.falhados;
  }
  memoria.set(m, x);
  return x;
}

/** Jogadores que saíram do clube desde 1 de Junho (vendas, cláusulas, empréstimos e livres). */
export const saidasEpoca = (m: Mercado, c: number, dia: number) => contar(m, dia).saidas.get(c) ?? 0;
/** Jogadores que entraram no clube na janela em curso. */
export function entradasJanela(m: Mercado, c: number, dia: number): number {
  const [epoca, janela] = inicios(dia);
  let x = entradas.get(m);
  if (!x || x.janela !== janela || x.n !== m.registo.length) {
    entradas.set(m, (x = { janela, n: m.registo.length, por: new Map() }));
    for (let i = m.registo.length - 1; i >= 0 && m.registo[i].dia >= epoca; i--) {
      const r = m.registo[i];
      if (r.tipo !== 'formacao' && r.para >= 0 && r.dia >= janela) x.por.set(r.para, (x.por.get(r.para) ?? 0) + 1);
    }
  }
  return x.por.get(c) ?? 0;
}
/** Memória própria: só muda com a janela e com os negócios fechados (não com o dia). */
const entradas = new WeakMap<Mercado, { janela: number; n: number; por: Map<number, number> }>();
/** O clube já falhou um negócio com este jogador há pouco tempo? */
export const falhouHaPouco = (m: Mercado, c: number, j: number, dia: number) => contar(m, dia).falhados.has(c * CHAVE + j);

/** O vendedor deixa sair o jogador? (plantel mínimo, posição, rival, regra dos 6 meses) */
export function podeSair(w: World, m: Mercado, j: number, c: number, dia: number, ordem: number): boolean {
  const st = w.jogadores!, v = st.clube[j];
  if (v < 0 || m.contratos.listado[j] === 3) return true;
  if (m.vendivelEm(j) > dia) return false;
  const g = grupoPos(st.posNat[j]);
  let n = 0, total = 0;
  for (const x of w.plantel[v] ?? []) if (st.clube[x] === v) { total++; if (grupoPos(st.posNat[x]) === g) n++; }
  if (total <= 22) return false;
  if (n <= PROMOCAO.minimos_posicao[g]) return false;
  return !(ordem < RIVAL_DIRECTO.top && saoRivais(w, v, c));
}

/** Preço que o vendedor da IA vai mesmo pedir: o preço pedido com os mínimos dos insubstituíveis, dos gigantes e dos concorrentes directos. */
export function precoEsperado(w: World, m: Mercado, j: number, c: number, dia: number, ordem: number): { preco: number; valor: number } {
  const pp = precoPedido(w, m, j, c, dia, 1), v = w.jogadores!.clube[j];
  if (m.contratos.listado[j] === 3 || v < 0) return pp;
  const plano = m.planos.porClube.get(v), titular = !!plano?.lugar.get(j)?.titular;
  let mult = 0;
  if (plano?.insubstituiveis.has(j) || (titular && m.planos.abaixoDaLiga(v))) mult = P.insubstituivel_multiplo;
  const G = GIGANTES, rv = w.reputacao[v];
  if (titular && rv >= G.reputacao_min && w.economia!.clubes.saude[v] < G.crise_saude) mult = Math.max(mult, 1 + (G.multiplo_max - 1) * Math.min(1, (rv - G.reputacao_min) / (G.reputacao_max - G.reputacao_min)));
  if (ordem < RIVAL_DIRECTO.top && w.liga[v] === w.liga[c] && w.reputacao[c] >= rv - RIVAL_DIRECTO.margem_reputacao) mult = Math.max(mult, RIVAL_DIRECTO.multiplo);
  return mult ? { valor: pp.valor, preco: Math.min(PRECO.preco_maximo, Math.max(pp.preco, Math.round(valorMercado(w, j, dia, w.economia!.inflacao) * mult / 10000) * 10000)) } : pp;
}
