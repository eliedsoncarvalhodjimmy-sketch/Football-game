// O que o treinador faz com «Utilizar mais» e «Apostar nos jovens / da academia» (30/12/2026). Antes o pedido só somava uns pontos ao valor
// do jogador, o que nunca chegava para tirar o lugar a um titular, e quem estava nos Sub-21/Sub-18 nem era visto. Agora o treinador que
// aceita tem uma conta a cumprir: jogos a titular, lugar no banco e entrada a meio. Só leitura, sem sorteios, só no clube do utilizador.
import { ORIENTACOES } from '../config/balneario.ts';
import { FAMILIARIDADE, IDX_POS, N_POS } from '../config/papeis.ts';
import { ROTACAO as Q } from '../config/rotacao.ts';
import { LEITURA } from '../config/cargaFisica.ts';
import { CHAMADA } from '../config/criterioTreinador.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { cargaEm, cargaMuscular, diasDescanso, zonaRecaida } from '../match/carga.ts';
import { disponivel } from '../match/onze.ts';
import { orientacoesActivas } from './orientacoes.ts';
import type { OrientacaoDada } from '../match/motorMundo.ts';
import type { World } from '../engine/world.ts';

const A = ORIENTACOES.aposta, GR = IDX_POS.GR;

export interface Aposta { /** Jogam de início hoje. */ titulares: number[]; /** Têm lugar no banco. */ banco: number[]; /** Entram durante o jogo se não forem titulares. */ entram: number[] }

const pedidos = (w: World, c: number) => orientacoesActivas(w, c).filter((o) => o.tipo === 'jogador' || o.tipo === 'jovens' || o.tipo === 'academia');

/** Quanto o treinador cumpre de um pedido de grupo: aceite, em parte, ou uma ordem. */
const nivelPedido = (o: OrientacaoDada) => (o.ordem ? 'ordem' : (o.decisao as 'aceita' | 'parcial'));

/** Pertence ao grupo de um pedido de grupo. */
export function doGrupo(w: World, c: number, dia: number, tipo: 'jovens' | 'academia', j: number): boolean {
  const st = w.jogadores!, i = st.idade(j, dia), k = w.mercado?.contratos;
  if (tipo === 'jovens') return i < ORIENTACOES.jovens.idade + 1;
  return i < ORIENTACOES.academia.idade + 1 && !!k && (k.nossaAcademia.has(j) || k.formadoClube[j] === c);
}

/** O 11.º melhor de uma lista: o nível de um titular. */
function nivelTitular(w: World, js: readonly number[]): number {
  const o = js.map((j) => w.jogadores!.ovrNat(j)).sort((a, b) => b - a);
  return o[Math.min(10, o.length - 1)] ?? 0;
}
/** Quem o treinador vê primeiro num grupo: a qualidade de hoje e uma parte do que falta crescer. */
const ordemGrupo = (w: World) => { const st = w.jogadores!, v = (j: number) => st.ovrNat(j) + A.grupo.potencial * Math.max(0, st.pot[j] - st.ovrNat(j)); return (a: number, b: number) => v(b) - v(a) || a - b; };

/** Juniores que sobem à convocatória por um pedido do presidente (além dos que já lá estão). */
export function sobemPorAposta(w: World, c: number, dia: number, plantel: readonly number[]): number[] {
  const os = pedidos(w, c), st = w.jogadores, ac = w.academia;
  if (!os.length || !st || !ac) return [];
  const dentro = new Set(plantel), jun = ac.jovens(c).filter((j) => st.clube[j] === c && !dentro.has(j) && st.idade(j, dia) >= CHAMADA.idade_min && disponivel(st, j, dia)), r = new Set<number>();
  for (const o of os) {
    if (o.tipo === 'jogador') { if (o.j !== undefined && jun.includes(o.j)) r.add(o.j); continue; }
    const tipo = o.tipo as 'jovens' | 'academia', d = nivelPedido(o), n = A.grupo.banco[d] + (d === 'ordem' ? A.grupo.titulares.ordem : 0);
    const todos = [...plantel.filter((j) => disponivel(st, j, dia)), ...jun].filter((j) => st.posNat[j] !== GR && doGrupo(w, c, dia, tipo, j)).sort(ordemGrupo(w));
    // Os que já são titulares por mérito não ocupam a vaga de um jovem que precisa da aposta.
    const ref = nivelTitular(w, plantel);
    for (const j of todos.filter((x) => st.ovrNat(x) < ref).slice(0, n)) if (!dentro.has(j)) r.add(j);
  }
  return [...r];
}

/** Parte dos jogos em que o treinador quer dar a titularidade a um jogador pedido. */
export function quotaTitular(dif: number, decisao: OrientacaoDada['decisao']): number {
  const q = A.jogador.quota.find(([d]) => dif <= d)?.[1] ?? A.jogador.quota[A.jogador.quota.length - 1][1];
  return decisao === 'aceita' ? q : decisao === 'parcial' ? q * A.jogador.parcial : 0;
}

/** A escolha do treinador para o jogo de hoje entre os `cand` disponíveis (null: nenhum pedido activo). */
export function apostasDoJogo(w: World, c: number, dia: number, cand: readonly number[], imp: number, formacao?: string): Aposta | null {
  const os = pedidos(w, c), st = w.jogadores!;
  if (!os.length) return null;
  const poupar = new Set(orientacoesActivas(w, c).filter((o) => o.tipo === 'poupar').map((o) => o.j)), pode = new Set(cand.filter((j) => !poupar.has(j)));
  const ref = nivelTitular(w, cand), nivelJogo = imp < Q.baixa ? 'baixa' : imp > Q.sempre ? 'alta' : 'normal';
  const lugares = (FORMACAO_POR_ID[formacao ?? ''] ?? FORMACAO_POR_ID[w.motor!.treinadores[c].formacoes[0]]).lugares.map((l) => IDX_POS[l.pos]);
  const r: Aposta = { titulares: [], banco: [], entram: [] };
  // Tem lugar no esquema? Primeiro o natural, depois um onde já sabe jogar.
  const lugar = (j: number) => {
    let k = lugares.findIndex((p) => p === st.posNat[j]);
    if (k < 0) k = lugares.findIndex((p) => p >= 0 && p !== GR && st.posNat[j] !== GR && st.fam[j * N_POS + p] >= FAMILIARIDADE.competente);
    return k;
  };
  const fresco = (j: number) => { const x = cargaEm(st, j, dia); return x.c >= Q.condicao_minima && cargaMuscular(x, diasDescanso(st, j, dia), zonaRecaida(st, j, dia)) < LEITURA.risco_vermelho; };
  const titular = (j: number) => { const k = lugar(j); if (k < 0 || r.titulares.length >= A.max_titulares || !fresco(j)) return false; lugares[k] = -1; r.titulares.push(j); return true; };
  const suplente = (j: number, entra: boolean) => { if (!r.banco.includes(j)) r.banco.push(j); if (entra && st.posNat[j] !== GR && !r.entram.includes(j) && r.entram.length < A.max_entram) r.entram.push(j); };
  // Jogadores pedidos pelo nome: o que falta para a conta de jogos a titular decide o dia; nos jogos grandes só quem está perto do nível.
  for (const o of os) if (o.tipo === 'jogador' && o.j !== undefined && pode.has(o.j)) {
    const j = o.j, dif = ref - st.ovrNat(j), falta = quotaTitular(dif, o.decisao) * ((o.jogos ?? 0) + 1) - (o.tit ?? 0);
    if (falta >= A.jogador.limiar[nivelJogo === 'alta' && dif <= A.jogador.perto ? 'normal' : nivelJogo] && titular(j)) continue;
    suplente(j, o.decisao === 'aceita' || nivelJogo !== 'alta');
  }
  // Grupos: tantos de início (além de quem já lá está por mérito), no banco e a entrar.
  for (const tipo of ['academia', 'jovens'] as const) {
    const o = os.find((x) => x.tipo === tipo), d = o && nivelPedido(o);
    if (!d) continue;
    const G = A.grupo, js = [...pode].filter((j) => doGrupo(w, c, dia, tipo, j)), merito = js.filter((j) => st.ovrNat(j) >= ref).length;
    const lista = js.filter((j) => st.ovrNat(j) < ref && st.posNat[j] !== GR).sort(ordemGrupo(w));
    const ja = lista.filter((j) => r.titulares.includes(j)).length;
    // Uma ordem conta só os jovens que ainda não são titulares por mérito: são eles que precisam dos minutos.
    let n = (d === 'ordem' ? G.titulares.ordem : Math.max(d === 'aceita' ? 1 : 0, G.titulares[d] - merito)) + (nivelJogo === 'baixa' ? 1 : 0) - ja;
    for (const j of lista) if (n > 0 && !r.titulares.includes(j) && ref - st.ovrNat(j) <= G.margem[nivelJogo] && titular(j)) n--;
    const resto = lista.filter((j) => !r.titulares.includes(j)).slice(0, G.banco[d]);
    resto.forEach((j, k) => suplente(j, k < G.entram[d]));
  }
  r.banco = r.banco.filter((j) => !r.titulares.includes(j)); r.entram = r.entram.filter((j) => !r.titulares.includes(j));
  return r;
}

/** Conta do que o treinador cumpriu: chama-se antes do jogo e a função devolvida depois de os minutos estarem na ficha. */
export function contarApostas(w: World, c: number, dia: number, podiam: readonly number[], titulares: readonly number[]): () => void {
  const os = pedidos(w, c), st = w.jogadores!, pode = new Set(podiam.filter((j) => disponivel(st, j, dia)));
  const quem = os.map((o) => (o.tipo === 'jogador' ? [o.j!].filter((j) => pode.has(j)) : [...pode].filter((j) => doGrupo(w, c, dia, o.tipo as 'jovens' | 'academia', j))));
  const antes = quem.map((js) => js.map((j) => st.eMinutos[j]));
  return () => os.forEach((o, i) => {
    if (!quem[i].length) return;
    const m = quem[i].map((j, k) => st.eMinutos[j] - antes[i][k]);
    o.jogos = (o.jogos ?? 0) + 1; o.tit = (o.tit ?? 0) + quem[i].filter((j) => titulares.includes(j)).length;
    o.usados = (o.usados ?? 0) + m.filter((x) => x > 0).length; o.min = (o.min ?? 0) + m.reduce((a, b) => a + b, 0);
  });
}

/** Juniores guardados para a equipa principal: não jogam pelo escalão deles enquanto o pedido estiver activo. */
export function guardadosParaA(w: World, c: number, dia: number): Set<number> {
  return new Set(c === w.motor?.clubeUtilizador ? sobemPorAposta(w, c, dia, (w.plantel[c] ?? []).filter((j) => w.jogadores!.clube[j] === c)) : []);
}

/** O que o treinador promete fazer com um pedido aceite (texto para o presidente). */
export function promessaTreinador(w: World, c: number, o: OrientacaoDada): string | undefined {
  const st = w.jogadores!, G = A.grupo;
  if (o.decisao === 'ignora') return undefined;
  if (o.tipo === 'jogador' && o.j !== undefined) {
    const ref = nivelTitular(w, (w.plantel[c] ?? []).filter((j) => st.clube[j] === c)), q = Math.round(quotaTitular(ref - st.ovrNat(o.j), o.decisao) * 10);
    return `Titular em cerca de ${Math.max(1, q)} em cada 10 jogos${st.posNat[o.j] === GR ? '' : ' e a entrar nos outros'}.`;
  }
  const d = o.decisao, quem = o.tipo === 'academia' ? 'da academia' : `até aos ${ORIENTACOES.jovens.idade} anos`;
  if (o.tipo !== 'jovens' && o.tipo !== 'academia') return undefined;
  if (o.ordem) return `Os ${G.titulares.ordem + G.banco.ordem} principais jovens da academia que ainda não são titulares têm minutos em todos os jogos: ${G.titulares.ordem} de início, se estiverem perto do nível exigido, e até ${G.entram.ordem} a entrar.`;
  return d === 'aceita' ? `Pelo menos ${G.titulares.aceita} jovens ${quem} no onze quase sempre, contando com os que já são titulares, e mais ${G.entram.aceita} a entrar.` : `Um jovem ${quem} no onze ou a entrar em cada jogo, e mais nos jogos menos importantes.`;
}

/** Porque é que um jogador pedido não pode jogar agora (undefined: pode). */
export function impedimento(w: World, c: number, dia: number, j: number): string | undefined {
  const st = w.jogadores!;
  if (st.clube[j] !== c) return 'já não está no clube';
  if (st.indisponivelAte[j] > dia) return 'está lesionado';
  if (st.suspensao[j] > 0) return 'está castigado';
  if (st.selecaoAte[j] >= dia) return 'está na selecção';
  if (st.feriasAte[j] > dia) return 'está de férias';
  if (st.idade(j, dia) < CHAMADA.idade_min) return `só pode jogar pela equipa principal aos ${CHAMADA.idade_min} anos`;
  const L = w.economia?.listasLiga.get(c);
  if (L && !L.aberta && (w.plantel[c] ?? []).includes(j) && !L.ids.has(j) && st.idade(j, dia) >= 21) return 'ficou fora da lista da liga: não pode jogar até a janela reabrir';
  if (cargaEm(st, j, dia).c < Q.condicao_minima) return 'está cansado: joga quando recuperar';
  return undefined;
}
