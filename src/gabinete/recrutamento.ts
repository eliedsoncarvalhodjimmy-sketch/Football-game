// Chefe de recrutamento do clube do utilizador (14/12/2026): necessidades do plantel, alvos por posição (3 por
// necessidade, com preço estimado e opinião), relatórios de jovens e alertas de mercado. Só leitura do mundo.
import { GABINETE as G } from '../config/gabinete.ts';
import { POSICOES } from '../config/papeis.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { valorMercado } from '../mercado/valor.ts';
import { Rng } from '../core/rng.ts';
import { FOCO_MERCADO, type FocoMercado } from '../config/focoMercado.ts';
import { correspondeFoco, focoDe } from '../scouting/focoMercado.ts';
import { elegivel } from '../mercado/politicaClube.ts';
import type { World } from '../engine/world.ts';

export interface NecessidadeG { zona: string; motivo: 'qualidade' | 'profundidade' | 'sucessao' | 'alternativa'; texto: string; nivelTitular: number;
  /** Só esta posição (sem ela, toda a zona). */ pos?: string }
export interface Alvo { j: number; estimado: number; preco: number; opiniao: string }

const ZONA_DE = new Map<string, string>(Object.entries(G.zonas).flatMap(([z, ps]) => ps.map((p) => [p, z] as [string, string])));
export const zonaDe = (w: World, j: number) => ZONA_DE.get(POSICOES[w.jogadores!.posNat[j]]) ?? 'MED';

export function plantelUtil(w: World, c: number): number[] {
  const st = w.jogadores!;
  return (w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
}

/** Média do onze (os 11 melhores pelo nível). */
export function mediaOnze(w: World, c: number): number {
  const st = w.jogadores!;
  const o = plantelUtil(w, c).map((j) => st.ovrNat(j)).sort((a, b) => b - a).slice(0, 11);
  return o.length ? o.reduce((s, x) => s + x, 0) / o.length : 0;
}

/** Necessidades do plantel por zona, na formação do treinador (as mais urgentes primeiro). */
export function necessidades(w: World, c: number, dia: number): NecessidadeG[] {
  const st = w.jogadores!, t = w.motor?.treinadores[c];
  const f = FORMACAO_POR_ID[t?.formacoes?.[0] ?? '4-3-3'] ?? FORMACAO_POR_ID['4-3-3'];
  const tit = new Map<string, number>();
  for (const l of f.lugares) { const z = ZONA_DE.get(l.pos) ?? 'MED'; tit.set(z, (tit.get(z) ?? 0) + 1); }
  const pl = plantelUtil(w, c);
  const media = mediaOnze(w, c);
  const N = G.necessidades;
  const out: (NecessidadeG & { u: number })[] = [];
  for (const [z, n] of tit) {
    const js = pl.filter((j) => zonaDe(w, j) === z && st.indisponivelAte[j] <= dia + 60).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
    const titulares = js.slice(0, n);
    const nivel = titulares.length ? titulares.reduce((s, j) => s + st.ovrNat(j), 0) / titulares.length : 0;
    const nome = G.nome_zona[z], plural = G.plural_zona[z];
    const precisa = Math.max(n + 1, Math.ceil(n * N.profundidade));
    if (js.length < precisa) out.push({ zona: z, motivo: 'profundidade', texto: `Só temos ${js.length} ${js.length === 1 ? nome : plural} utilizáve${js.length === 1 ? 'l' : 'is'} para ${n} lugar${n === 1 ? '' : 'es'} no ${f.id}.`, nivelTitular: nivel, u: 10 + precisa - js.length });
    else if (media - nivel > N.qualidade) out.push({ zona: z, motivo: 'qualidade', texto: `Os ${plural} titulares estão ${Math.round(media - nivel)} pontos abaixo da média do onze.`, nivelTitular: nivel, u: media - nivel });
    else if (titulares[0] !== undefined && st.idade(titulares[0], dia) >= N.sucessao_idade) out.push({ zona: z, motivo: 'sucessao', texto: `${st.nomes[titulares[0]]} tem ${Math.floor(st.idade(titulares[0], dia))} anos: é altura de preparar o sucessor.`, nivelTitular: nivel, u: 1 });
  }
  return out.sort((a, b) => b.u - a.u).slice(0, N.maximo).map(({ u: _u, ...x }) => x);
}

/** Necessidade de uma posição do plano de mercado (27/12/2026): o nível é o do titular mais fraco dessa posição. */
export function necessidadeDaPosicao(w: World, c: number, q: { pos: string; motivo: NecessidadeG['motivo']; porque: string }): NecessidadeG {
  const st = w.jogadores!, t = w.motor?.treinadores[c], f = FORMACAO_POR_ID[t?.formacoes?.[0] ?? '4-3-3'] ?? FORMACAO_POR_ID['4-3-3'];
  const n = Math.max(1, f.lugares.filter((l) => l.pos === q.pos).length);
  const js = plantelUtil(w, c).filter((j) => POSICOES[st.posNat[j]] === q.pos).map((j) => st.ovrNat(j)).sort((a, b) => b - a);
  return { zona: ZONA_DE.get(q.pos) ?? 'MED', pos: q.pos, motivo: q.motivo, texto: q.porque, nivelTitular: js[n - 1] ?? js.at(-1) ?? 0 };
}

export const nomeClubeDe = (w: World, j: number) => (w.jogadores!.clube[j] >= 0 ? w.clubes[w.jogadores!.clube[j]].nome : 'livre');
/** Custo de um alvo em texto (0: livre ou empréstimo). */
export const custoAlvo = (a: Alvo) => (a.preco > 0 ? `~${(a.preco / 1e6).toFixed(1)} M€` : 'sem custo de compra');

/** Atributo do chefe de recrutamento (o de maior nível do cargo); 10 sem chefe. */
function chefe(w: World, c: number): { id: string; capacidade: number; potencial: number } {
  const m = [...(w.economia?.staff.porClube[c] ?? [])].filter((x) => x.cargo === 'chefe_recrutamento').sort((a, b) => b.nivel - a.nivel)[0];
  return { id: m?.id ?? 'sem-chefe', capacidade: m?.atributos.avaliacao_habilidade ?? 10, potencial: m?.atributos.avaliacao_potencial ?? 10 };
}

/** Estimativa do chefe (o erro diminui com o atributo de avaliação; o mesmo jogador dá sempre a mesma estimativa). */
function estimar(w: World, chefeId: string, j: number, real: number, atributo: number): number {
  const [e1, e20] = G.erro_estimativa;
  const erro = e1 + ((e20 - e1) * (Math.min(20, Math.max(1, atributo)) - 1)) / 19;
  const r = Rng.de(w.semente, 'estimativa', chefeId, w.jogadores!.ids[j]);
  return Math.round(real + (r.next() * 2 - 1) * erro);
}

export function orcamento(w: World, c: number): number {
  return Math.max(G.alvos.preco_minimo, (w.economia?.clubes.orcTransferencias[c] ?? 0) * G.alvos.orcamento_mult);
}

const fimEpoca = (dia: number) => { const d = new Date(dia * 864e5); const ano = d.getUTCMonth() >= 6 ? d.getUTCFullYear() + 1 : d.getUTCFullYear(); return Date.UTC(ano, 5, 30) / 864e5; };

/** Alvos para uma necessidade: 3 jogadores de outros clubes, com preço estimado e a opinião do chefe. */
export function alvosPara(w: World, c: number, n: NecessidadeG, dia: number, excluir = new Set<number>()): Alvo[] {
  // Abordagem de mercado do presidente (27/12/2026): primeiro os que lhe correspondem; o resto completa a lista.
  const foco = focoDe(w, c), com = foco ? alvosAte(w, c, n, dia, excluir, orcamento(w, c), foco) : [];
  if (com.length >= G.alvos.por_necessidade) return com;
  const fora = new Set([...excluir, ...com.map((a) => a.j)]);
  return [...com, ...alvosGerais(w, c, n, dia, fora)].slice(0, G.alvos.por_necessidade);
}

function alvosGerais(w: World, c: number, n: NecessidadeG, dia: number, excluir: Set<number>): Alvo[] {
  const r = alvosAte(w, c, n, dia, excluir, orcamento(w, c));
  // Ninguém dentro do orçamento: o chefe mostra os melhores até ao triplo, avisando que passam do orçamento.
  return r.length ? r : alvosAte(w, c, n, dia, excluir, orcamento(w, c) * G.alvos.acima_orcamento).map((a) => ({ ...a, opiniao: `${a.opiniao}; acima do orçamento actual` }));
}

function alvosAte(w: World, c: number, n: NecessidadeG, dia: number, excluir: Set<number>, teto: number, foco: FocoMercado | null = null): Alvo[] {
  const st = w.jogadores!, A = G.alvos, ch = chefe(w, c), inf = w.economia?.inflacao ?? 1;
  const media = mediaOnze(w, c);
  // Sem ninguém na posição, o nível pedido é o de uma alternativa.
  const minimo = n.motivo === 'profundidade' || !n.nivelTitular ? media - A.margem_profundidade : n.nivelTitular + A.ganho_min;
  const serve = foco ? correspondeFoco(w, c, foco, dia) : null, gratis = foco === 'livres' || foco === 'emprestimos';
  const folga = foco === 'jovens' ? FOCO_MERCADO.jovens.margem_nivel : 0, idadeMax = foco === 'veteranos' ? FOCO_MERCADO.veteranos.idade[1] + 1 : A.idade_max;
  const cands: { j: number; s: number; preco: number }[] = [];
  for (let j = 0; j < st.n; j++) {
    const k = st.clube[j];
    if ((k < 0 && !(k === -3 && foco === 'livres')) || k === c || excluir.has(j) || (n.pos ? POSICOES[st.posNat[j]] !== n.pos : zonaDe(w, j) !== n.zona)) continue;
    const ovr = st.ovrNat(j);
    if (ovr < minimo - folga || st.idade(j, dia) > idadeMax) continue;
    if (serve && (!serve(j) || !elegivel(w, c, j) || (folga && ovr < minimo && st.pot[j] < media + A.ganho_min))) continue;
    const preco = gratis ? 0 : valorMercado(w, j, dia, inf);
    if (preco > teto) continue;
    cands.push({ j, s: ((foco === 'jovens' ? st.pot[j] - media : ovr - minimo) + folga + 1) / Math.sqrt(1 + preco / 1e6), preco });
  }
  cands.sort((a, b) => b.s - a.s || a.j - b.j);
  const fim = fimEpoca(dia);
  return cands.slice(0, A.por_necessidade).map(({ j, preco }) => {
    const est = estimar(w, ch.id, j, st.ovrNat(j), ch.capacidade);
    const id = st.idade(j, dia), k = st.clube[j];
    const notas: string[] = [];
    if (foco === 'livres') notas.push(k < 0 ? 'livre: só salário e prémio' : 'acaba contrato: dá para assinar já para a próxima época');
    if (foco === 'emprestimos') notas.push('disponível por empréstimo');
    if (foco === 'pouco_utilizados') notas.push(`joga pouco no ${w.clubes[k].nome}`);
    notas.push(est >= media + 2 ? 'titular imediato' : est >= n.nivelTitular ? 'luta pelo lugar' : 'boa alternativa');
    if (id <= 22) notas.push('com margem para crescer');
    if (k >= 0 && foco !== 'livres' && st.fimContrato[j] > 0 && st.fimContrato[j] <= fim) notas.push('contrato a acabar, deve sair barato');
    if (k >= 0 && w.economia && w.economia.calcularSaude(k) === 2) notas.push(`o ${w.clubes[k].nome} está em crise e precisa de vender`);
    if (preco > orcamento(w, c) * 0.8 && preco <= orcamento(w, c)) notas.push('esgota quase todo o orçamento');
    return { j, estimado: est, preco: Math.round(preco / 1e5) * 1e5, opiniao: notas.join('; ') };
  });
}

/** Relatório de jovens: os de maior potencial (estimado) até à idade do relatório, ao alcance do orçamento. */
export function jovensTalentos(w: World, c: number, dia: number): Alvo[] {
  const st = w.jogadores!, J = G.jovens, ch = chefe(w, c), inf = w.economia?.inflacao ?? 1;
  const media = mediaOnze(w, c), teto = orcamento(w, c);
  const cands: { j: number; pot: number; preco: number }[] = [];
  for (let j = 0; j < st.n; j++) {
    const k = st.clube[j];
    if (k < 0 || k === c || st.idade(j, dia) > J.idade || st.pot[j] < media + J.margem_pot) continue;
    const preco = valorMercado(w, j, dia, inf);
    if (preco > teto) continue;
    cands.push({ j, pot: st.pot[j], preco });
  }
  cands.sort((a, b) => b.pot - a.pot || a.preco - b.preco || a.j - b.j);
  return cands.slice(0, J.n).map(({ j, preco }) => {
    const pot = estimar(w, ch.id + ':pot', j, st.pot[j], ch.potencial);
    return { j, estimado: pot, preco: Math.round(preco / 1e5) * 1e5, opiniao: `${Math.floor(st.idade(j, dia))} anos, joga no ${w.clubes[st.clube[j]].nome}; potencial estimado ${pot}, hoje ${estimar(w, ch.id, j, st.ovrNat(j), ch.capacidade)}.` };
  });
}

/** Alertas de mercado: contratos a acabar, clubes em crise com jogadores úteis e interesse nos nossos jogadores. */
export function alertas(w: World, c: number, dia: number): { contratos: Alvo[]; crise: Alvo[]; interesse: string[] } {
  const st = w.jogadores!, A = G.alertas, ch = chefe(w, c), inf = w.economia?.inflacao ?? 1;
  const media = mediaOnze(w, c), fim = fimEpoca(dia);
  const contratos: { j: number; o: number }[] = [], crise: { j: number; o: number }[] = [];
  const emCrise = new Map<number, boolean>();
  for (let j = 0; j < st.n; j++) {
    const k = st.clube[j];
    if (k < 0 || k === c) continue;
    const o = st.ovrNat(j);
    if (o < media - A.margem_nivel || st.idade(j, dia) > G.alvos.idade_max + 2) continue;
    if (st.fimContrato[j] > 0 && st.fimContrato[j] <= fim) contratos.push({ j, o });
    let cr = emCrise.get(k);
    if (cr === undefined) { cr = !!w.economia && w.economia.calcularSaude(k) === 2; emCrise.set(k, cr); }
    if (cr) crise.push({ j, o });
  }
  const top = (l: { j: number; o: number }[], txt: (j: number) => string) => l.sort((a, b) => b.o - a.o || a.j - b.j).slice(0, A.por_tipo)
    .map(({ j }) => ({ j, estimado: estimar(w, ch.id, j, st.ovrNat(j), ch.capacidade), preco: Math.round(valorMercado(w, j, dia, inf) / 1e5) * 1e5, opiniao: txt(j) }));
  const interesse: string[] = [];
  const vistos = new Set<number>();
  for (const n of w.mercado?.negocios ?? []) {
    if (n.vendedor !== c || vistos.has(n.jogador) || st.clube[n.jogador] !== c) continue;
    vistos.add(n.jogador);
    interesse.push(`O ${w.clubes[n.comprador].nome} está interessado em ${st.nomes[n.jogador]}.`);
    if (interesse.length >= A.por_tipo) break;
  }
  return {
    contratos: top(contratos, (j) => `Contrato com o ${w.clubes[st.clube[j]].nome} acaba no fim da época: pode sair barato ou a custo zero.`),
    crise: top(crise, (j) => `O ${w.clubes[st.clube[j]].nome} está em crise financeira e pode aceitar menos.`),
    interesse,
  };
}

/** O que o chefe de recrutamento diz na reunião de pré-temporada (cruza os pedidos com os alvos). */
export function falaRecrutamentoPretemporada(w: World, c: number, dia: number): string[] {
  const st = w.jogadores!, ns = necessidades(w, c, dia);
  if (!ns.length) return ['O plantel está equilibrado: não vejo nenhuma posição a precisar de reforço urgente.'];
  const out: string[] = [];
  const usados = new Set<number>();
  for (const n of ns) {
    const a = alvosPara(w, c, n, dia, usados)[0];
    if (a) usados.add(a.j);
    out.push(`${n.texto} ${a ? `Tenho o ${st.nomes[a.j]} (${nomeClubeDe(w, a.j)}, nível estimado ${a.estimado}, ${custoAlvo(a)}): ${a.opiniao}.` : 'Com este orçamento não encontro ninguém melhor.'}`);
  }
  return out;
}
