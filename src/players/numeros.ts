// Números das camisolas (17/12/2026). Cada jogador tem um número (st.numero) e o clube a que pertence (st.numeroClube).
// `numerosDoClube` é uma função pura do estado: mantém os números já fixados no clube e dá aos que chegaram o número que
// usavam (se estiver livre), um clássico da posição ou o primeiro livre. `fixarNumeros` grava-os (todas as semanas, no
// mercado): é aí que uma estrela que chega pede o número que usava; na IA fica com ele (quem o tinha perde moral), no
// clube do utilizador fica o pedido para ele decidir. Só lê e escreve o mundo de forma determinística.
import type { World } from '../engine/world.ts';
import { NUMEROS as N } from '../config/numeros.ts';
import { POSICOES } from '../config/papeis.ts';
import { Rng } from '../core/rng.ts';

/** Membros do clube: equipa principal (por OVR) e depois a academia. */
function membros(w: World, c: number): { j: number; academia: boolean }[] {
  const st = w.jogadores!, ac = w.academia;
  const princ = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  const vistos = new Set(princ);
  const jov = [...(ac?.sub21[c] ?? []), ...(ac?.sub18[c] ?? [])].filter((j) => st.clube[j] === c && !vistos.has(j)).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  return [...princ.map((j) => ({ j, academia: false })), ...jov.map((j) => ({ j, academia: true }))];
}

/** Os mesmos membros, sem ordem (quem está nas duas listas conta como da equipa principal). */
function membrosSemOrdem(w: World, c: number): number[] {
  const st = w.jogadores!, ac = w.academia, r = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c), n = r.length;
  for (const L of [ac?.sub21[c], ac?.sub18[c]]) if (L) for (const j of L) if (st.clube[j] === c) { let k = 0; while (k < n && r[k] !== j) k++; if (k === n) r.push(j); }
  return r;
}

/** Primeiro número livre para j: o preferido, um clássico da posição, ou o primeiro livre do intervalo. */
function escolher(w: World, j: number, academia: boolean, usados: Set<number>, preferido = true): number {
  const st = w.jogadores!;
  if (preferido && st.numero[j] > 0 && !usados.has(st.numero[j])) return st.numero[j];
  if (!academia) for (const n of N.por_posicao[POSICOES[st.posNat[j]]] ?? []) if (!usados.has(n)) return n;
  for (let n = academia ? N.livre_academia : N.livre_desde; n <= 99; n++) if (!usados.has(n)) return n;
  for (let n = 1; n <= 99; n++) if (!usados.has(n)) return n;
  return 0;
}

/** Números do clube (jogador → número), sem gravar nada. */
export function numerosDoClube(w: World, c: number): Map<number, number> {
  const st = w.jogadores!, res = new Map<number, number>(), usados = new Set<number>();
  const todos = membrosSemOrdem(w, c);
  // 1. Os já fixados no clube (por ordem de chegada; num conflito fica o primeiro).
  const chegada = w.mercado?.contratos.chegada;
  const fixos = todos.filter((j) => st.numeroClube[j] === c + 1 && st.numero[j] > 0).sort((a, b) => (chegada?.[a] ?? 0) - (chegada?.[b] ?? 0) || a - b);
  for (const j of fixos) if (!usados.has(st.numero[j])) { res.set(j, st.numero[j]); usados.add(st.numero[j]); }
  // 2. Os outros (chegados, promovidos, sem número): pela ordem do plantel.
  if (res.size < todos.length) for (const m of membros(w, c)) if (!res.has(m.j)) { const n = escolher(w, m.j, m.academia, usados); if (n) { res.set(m.j, n); usados.add(n); } }
  return res;
}

/** Número de j no clube dele (0 se não tem clube). */
export function numeroDe(w: World, j: number): number {
  const c = w.jogadores!.clube[j];
  return c >= 0 ? (numerosDoClube(w, c).get(j) ?? 0) : 0;
}

/** Importância de j no plantel (pela ordem de OVR da equipa principal). */
function ordem(w: World, c: number, j: number): number {
  const st = w.jogadores!;
  return (w.plantel[c] ?? []).filter((x) => st.clube[x] === c && st.ovrNat(x) > st.ovrNat(j)).length;
}

/** Moral perdida por quem fica sem o número. */
export function perdaMoralNumero(w: World, c: number, j: number, dia: number): number {
  const o = ordem(w, c, j), P = N.perda_moral;
  const base = o < N.estrela_ordem ? P.estrela : o < N.importante_ordem ? P.importante : P.outro;
  const anos = (dia - (w.mercado?.contratos.chegada[j] ?? dia)) / 365;
  return base + (anos >= N.antiguidade_anos ? N.antiguidade : 0);
}

/** Muda o número de j para n no clube c; quem o tinha fica com o número antigo de j (ou outro livre) e perde moral.
 *  Devolve quem o tinha (ou −1). */
export function mudarNumero(w: World, c: number, j: number, n: number, dia: number): number {
  const st = w.jogadores!;
  if (!(n >= 1 && n <= 99)) throw new Error('O número vai de 1 a 99.');
  if (st.clube[j] !== c) throw new Error('O jogador não é do clube.');
  const actuais = numerosDoClube(w, c);
  const antigo = actuais.get(j) ?? 0;
  if (antigo === n) return -1;
  let dono = -1;
  for (const [x, m] of actuais) if (m === n && x !== j) dono = x;
  if (dono >= 0) {
    const usados = new Set([...actuais.values()].filter((m) => m !== antigo));
    usados.add(n);
    const novo = antigo && !usados.has(antigo) ? antigo : escolher(w, dono, false, usados, false);
    st.moral[dono] = Math.max(1, st.moral[dono] - perdaMoralNumero(w, c, dono, dia));
    st.numero[dono] = novo; st.numeroClube[dono] = c + 1;
  }
  st.numero[j] = n; st.numeroClube[j] = c + 1;
  return dono;
}

/** Números que vagaram (25/12/2026): na IA, uma vez por ano e com a janela aberta, um dos melhores do plantel troca o seu
 *  número pelo melhor número clássico da posição que esteja livre. Devolve quantos mudaram. */
export function herdarNumeros(w: World, c: number, dia: number): number {
  const st = w.jogadores!, H = N.heranca, rng = Rng.de(w.semente, 'numeros', w.clubes[c].id, dia);
  const res = numerosDoClube(w, c), usados = new Set(res.values());
  for (const j of (w.plantel[c] ?? []).filter((x) => st.clube[x] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, H.herdeiros)) {
    const cl = N.por_posicao[POSICOES[st.posNat[j]]] ?? [], i = cl.indexOf(res.get(j) ?? 0);
    const livre = (i < 0 ? cl : cl.slice(0, i)).find((n) => n <= 11 && !usados.has(n));
    if (livre === undefined || !rng.chance(H.prob)) continue;
    mudarNumero(w, c, j, livre, dia);
    return 1;
  }
  return 0;
}

/** Grava os números do clube. As estrelas que chegaram pedem o número que usavam: na IA ficam com ele; no clube do
 *  utilizador (`pedido`), fica o pedido. Trocas entre jogadores só com a janela aberta (`aberta`, 25/12/2026): fora dela
 *  quem chega (livre, promovido) fica com um número que esteja disponível. */
export function fixarNumeros(w: World, c: number, dia: number, pedido?: (j: number, n: number, dono: number) => void, aberta = true) {
  const st = w.jogadores!;
  // Quase sempre não chegou ninguém: só se ordena o plantel quando é preciso.
  if (membrosSemOrdem(w, c).every((j) => st.numeroClube[j] === c + 1)) return;
  const novos = membros(w, c).filter((m) => st.numeroClube[m.j] !== c + 1);
  const res = numerosDoClube(w, c);
  const por = new Map([...res].map(([x, n]) => [n, x]));
  for (const m of novos) {
    const quer = st.numero[m.j], n = res.get(m.j) ?? 0;
    const dono = quer > 0 && quer !== n ? por.get(quer) : undefined;
    st.numero[m.j] = n; st.numeroClube[m.j] = n ? c + 1 : 0;
    // Estrela que chega e cujo número está ocupado por alguém do clube.
    if (dono === undefined || m.academia || ordem(w, c, m.j) >= N.estrela_ordem || st.numeroClube[dono] !== c + 1) continue;
    if (pedido) pedido(m.j, quer, dono);
    else if (aberta) { mudarNumero(w, c, m.j, quer, dia); st.moral[m.j] = Math.min(20, st.moral[m.j] + N.ganho_pedido); }
  }
}
