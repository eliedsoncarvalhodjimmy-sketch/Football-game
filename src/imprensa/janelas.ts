// Top 50 das contratações de cada janela e o Deadline Day (Prompt 16, Bloco D; DECISIONS 272). Tudo a partir do registo
// de transferências do mercado (Top 50 = o registo ordenado; sem empréstimos, com lista própria) e do último dia da janela
// da liga do utilizador (a linha do dia, hora a hora, é uma reconstrução determinística dos negócios desse dia).
import { hash32 } from '../core/rng.ts';
import { DEADLINE, TOP50 } from '../config/romano.ts';
import type { World } from '../engine/world.ts';

export type Registo = NonNullable<World['mercado']>['registo'][number];
export interface Janela { chave: string; nome: string; epoca: string; tipo: 'Verão' | 'Inverno' }

/** Janela de um dia: Verão (Jun–Set) da época que começa nesse ano; Inverno (Dez–Fev) da época em curso. */
export function janelaDe(dia: number): Janela | null {
  const d = new Date(dia * 864e5), m = d.getUTCMonth() + 1, a = d.getUTCFullYear();
  const [v0, v1] = TOP50.verao;
  if (m >= v0 && m <= v1) return { chave: `${a}-V`, nome: `Verão ${a}`, epoca: `${a}/${String(a + 1).slice(2)}`, tipo: 'Verão' };
  const [i0, i1] = TOP50.inverno;
  if (m >= i0 || m <= i1) { const e = m >= i0 ? a : a - 1; return { chave: `${e + 1}-I`, nome: `Inverno ${e}/${String(e + 1).slice(2)}`, epoca: `${e}/${String(e + 1).slice(2)}`, tipo: 'Inverno' }; }
  return null;
}

/** Contratações de uma janela (com preço; os empréstimos à parte), as maiores primeiro. */
export function topJanela(w: World, chave: string): { top: Registo[]; emprestimos: Registo[] } {
  const reg = (w.mercado?.registo ?? []).filter((r) => janelaDe(r.dia)?.chave === chave && r.tipo !== 'pre_contrato' && new Date(r.dia * 864e5).getUTCFullYear() >= TOP50.inicio);
  const top = reg.filter((r) => r.tipo !== 'emprestimo' && r.fee > 0).sort((a, b) => b.fee - a.fee || a.dia - b.dia || a.jogador - b.jogador).slice(0, TOP50.tamanho);
  const emprestimos = reg.filter((r) => r.tipo === 'emprestimo').sort((a, b) => b.valor - a.valor || a.jogador - b.jogador).slice(0, TOP50.tamanho);
  return { top, emprestimos };
}

/** Janelas com contratações (as mais recentes primeiro) e o recorde absoluto. */
export function janelasComRegisto(w: World): { janelas: Janela[]; recorde: Registo | null } {
  const vistas = new Map<string, Janela>();
  let recorde: Registo | null = null;
  for (const r of w.mercado?.registo ?? []) {
    const j = janelaDe(r.dia);
    if (!j || new Date(r.dia * 864e5).getUTCFullYear() < TOP50.inicio) continue;
    vistas.set(j.chave, j);
    if (r.tipo !== 'emprestimo' && r.tipo !== 'pre_contrato' && (!recorde || r.fee > recorde.fee)) recorde = r;
  }
  return { janelas: [...vistas.values()].sort((a, b) => (a.chave < b.chave ? 1 : -1)), recorde };
}

export interface LinhaDeadline { hora: string; minutos: number; tipo: 'contratacao' | 'emprestimo' | 'livre' | 'caiu'; panico: boolean; r?: Registo; texto: string }

/** Deadline Day da liga do clube `c`: o último dia da janela que contém (ou acabou antes de) `dia`. */
export function deadlineDay(w: World, c: number, dia: number): { dia: number; linhas: LinhaDeadline[]; fatia: number; totalJanela: number; noDia: number } | null {
  const m = w.mercado;
  if (!m || w.liga[c] < 0) return null;
  // Último dia da janela aberta agora, ou da última janela que fechou.
  let fim = -1;
  if (m.janelaAberta(c, dia)) fim = m.fimJanela(c, dia);
  else for (let d = dia; d > dia - 200; d--) if (m.janelaAberta(c, d)) { fim = d; break; }
  if (fim < 0) return null;
  let ini = fim;
  while (m.janelaAberta(c, ini - 1) && fim - ini < 200) ini--;
  const st = w.jogadores!;
  const nome = (k: number) => (k >= 0 ? w.clubes[k].nome : 'sem clube');
  const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);
  // A janela da liga vale para todos os clubes dessa liga: conta-se o mundo inteiro (o dia é o mesmo nas grandes ligas).
  const naJanela = (m.registo ?? []).filter((r) => r.dia >= ini && r.dia <= fim && r.tipo !== 'pre_contrato');
  const comPreco = naJanela.filter((r) => r.tipo !== 'emprestimo' && r.fee > 0);
  const doDia = naJanela.filter((r) => r.dia === fim);
  const hora = (k: number) => { const min = DEADLINE.hora_inicio * 60 + (hash32('deadline', w.semente, k) % ((DEADLINE.hora_fim - DEADLINE.hora_inicio) * 60)); return { min, txt: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` }; };
  const linhas: LinhaDeadline[] = doDia.map((r) => {
    const h = hora(r.neg ?? r.jogador), panico = r.fee > 0 && r.valor > 0 && r.fee >= DEADLINE.panico * r.valor;
    const tipo = r.tipo === 'emprestimo' ? 'emprestimo' : r.tipo === 'livre' ? 'livre' : 'contratacao';
    const texto = tipo === 'emprestimo' ? `${st.nomes[r.jogador]} chega ao ${nome(r.para)} por empréstimo (${nome(r.de)}).`
      : tipo === 'livre' ? `${st.nomes[r.jogador]} assina pelo ${nome(r.para)} a custo zero.`
        : `${st.nomes[r.jogador]}: do ${nome(r.de)} para o ${nome(r.para)} por ${M(r.fee)}${panico ? ' (pânico de última hora: bem acima do valor)' : ''}.`;
    return { hora: h.txt, minutos: h.min, tipo, panico, r, texto };
  });
  // Negócios que caíram ao fecho (papéis fora de horas ou a janela fechou a meio da negociação).
  for (const k of m.caidosFecho) if (k.dia === fim) {
    const h = hora(hash32('dd-caiu', k.jogador, k.para) % 100000 + 7919);
    linhas.push({ hora: h.txt, minutos: h.min, tipo: 'caiu', panico: false, texto: `Caiu ao soar o fecho: ${st.nomes[k.jogador]} já não vai do ${nome(k.de)} para o ${nome(k.para)} (${k.motivo}).` });
  }
  linhas.sort((a, b) => a.minutos - b.minutos);
  return { dia: fim, linhas, fatia: comPreco.length ? comPreco.filter((r) => r.dia === fim).length / comPreco.length : 0, totalJanela: comPreco.length, noDia: doDia.length };
}
