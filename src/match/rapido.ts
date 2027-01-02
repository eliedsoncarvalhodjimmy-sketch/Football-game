// Modo rápido com jogadores (Fase 2, Bloco B): os mesmos ratings e modificadores do modo
// detalhado → golos esperados (fórmula da Fase 1) → Poisson com Dixon-Coles. Depois distribui
// marcadores, assistências, remates, cartões, lesões, notas e minutos, e actualiza o estado
// dos jogadores (condição, moral, forma, entrosamento, lesões, suspensões).
import { eArea, erroOnze } from '../staff/efeitos.ts';
import { factorCartoes, staffDoJogo, type StaffLado } from './staffJogo.ts';
import { BALNEARIO_STAFF as BS, EM_JOGO, PALESTRA } from '../config/staffEfeitos.ts';
import { IFM } from '../config/staffOvr.ts';
import { ORIENTACOES } from '../config/balneario.ts';
import { SUBSTITUICOES } from '../config/criterioTreinador.ts';
import { chamados, maxTrocas, pesoTreinador, sector, situacao, troca } from './criterio.ts';
import { DECISAO } from '../config/decisaoJogador.ts';
import { modificadorCasa, N23 } from '../economia/infra23.ts';
import { aplicarEstilos, estiloDe } from './estilos.ts';
import { entrosamentoOnze, efeitoEntrosamento } from '../equipa/entrosamento.ts';
import { Rng } from '../core/rng.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { IDX_PAPEL, PAPEIS_DA_POSICAO, POSICOES } from '../config/papeis.ts';
import { PESO_ASSIST_PAPEL, AUTORES, PESO_MARCADOR_PAPEL } from '../config/motor.ts';
import { MODIFICADORES as M } from '../config/ratings.ts';
import { correcaoDeriva } from '../players/deriva.ts';
import { ESTADO as E } from '../config/estado.ts';
import { LESOES_CARGA as LC, RITMO } from '../config/cargaFisica.ts';
import { ROTACAO, SUBS_CARGA } from '../config/rotacao.ts';
import { aplicarJogo, cargaEm, consolidar, desgasteJogo, efeitoEquipa, efeitoJogador, factorEstilo, jogosRegresso, limiteMinutos, marcarViagem, riscoLesao, sortearZona, zonaRecaida } from './carga.ts';
import { politicaRotacao } from '../balneario/orientacoes.ts';
import type { ViagemClube } from '../viagens/clubes.ts';
import { RAPIDO } from '../config/motor.ts';
import { ESTATISTICAS_JANELA } from '../config/premios.ts';
import { passagem } from '../premios/janela.ts';
import { pesoArranque } from '../engine/arranqueReal.ts';
import { ARRANQUE_REAL } from '../config/arranqueReal.ts';
import { N_CAT, N_CAT_COMP } from '../players/store.ts';
import { passagens } from '../players/passagens.ts';
import { inspiracao, revelacao } from './autores.ts';
import { golosEsperados, sortearGolos } from '../engine/match/quickSim.ts';
import { GOLOS_LIGA, RITMO_LIGAS, SIMULACAO_ONZE } from '../config/simulacao.ts';
import { escolherOnze, tendenciaRodar, type EscolhaOnze, type OrientacaoOnze, type ProximoJogo } from './onze.ts';
import { orientacaoOnze } from '../balneario/orientacoes.ts';
import { pontuacao, type RatingsEquipa } from './ratings.ts';
import { valorAccao } from './accoes.ts';
import { pesoJuventude } from './juventude.ts';
import { JUVENTUDE_ONZE } from '../config/juventudeOnze.ts';
import { factorFaltas, factorRiscoLesao, factorDuracaoLesao, factorLideranca, factorImportante, factorAdaptabilidade, desvioConsistencia } from './efeitos.ts';
import { POSICOES as POS_IDX } from '../config/papeis.ts';
import type { PlayerStore } from '../players/store.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from '../coaches/store.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export interface Lado {
  clube: number;
  escolha: EscolhaOnze;
  ratings: RatingsEquipa;
  /** Modificador total (fracção, limitado a ±15%) e as suas parcelas. */
  mod: number;
  parcelas: Record<string, number>;
  forcaAtaque: number;
  forcaDefesa: number;
  /** O staff neste jogo (Prompt 31): o modo rápido lê os multiplicadores, o motor 2D as fases e os duelos. */
  staff?: StaffLado | null;
  /** Prompt 32: viagem distante, próximo jogo e limites de minutos deste lado. */
  /** Prompt 35: público do jogo face ao habitual em casa (multiplica pouco os golos da casa; 1 = o habitual). */
  ambiente?: number;
  /** Jovens de um onze muito jovem sem líderes experientes: variam mais (src/match/juventude.ts). */
  jovens?: number[];
  viagem?: ViagemClube | null; proximos?: readonly ProximoJogo[]; importancia?: number; limite?: (j: number) => number; perfil?: string;
  /** O que pesou na escolha e quem podia ser escolhido (para explicar as alterações). */
  orient?: OrientacaoOnze; convocaveis?: readonly number[];
}

/** O que se sabe do jogo para um dos lados (Prompt 32): importância, jogos que se seguem, taça e viagem distante. */
export interface ContextoJogo { /** Peso extra de cada jogador na escolha do onze (políticas de rotação nos testes). */ peso?: (j: number) => number; importancia?: number; proximos?: readonly ProximoJogo[]; taca?: boolean; viagem?: ViagemClube | null;
  /** Que jogo é para as ordens do presidente: o próximo (por omissão), um dos seguintes (previsões) ou um amigável. */ jogo?: 'proximo' | 'seguinte' | 'amigavel' }

const piso0 = (w: World, p: number | undefined) => (p === undefined ? -1 : w.sementeMundo !== undefined ? p * ARRANQUE_REAL.piso_sorteio : p);
/** Forma da época de um clube (o "choque de forma" da Fase 1), em fracção da força. */
export function formaEpoca(w: World, c: number, dia?: number): number {
  const l = w.liga[c];
  const g = l >= 0 ? w.ligas[l].regras.epoca.calendario : 'ago_mai';
  const rng = Rng.de(w.semente, 'formaEpoca', w.clubes[c].id, g, w.epocaPorGrupo[g] ?? w.epoca);
  const f = clamp(rng.normal(0, M.forma_epoca.desvio), -M.forma_epoca.limite, M.forma_epoca.limite);
  // Arranque realista da 1.ª época (fm27): o momento do relatório substitui a forma sorteada e desvanece depois.
  const a = w.arranqueReal, m = a?.momento.get(c);
  // Gigantes (29/12/2026): na 1.ª época nunca abaixo do piso.
  const piso = a?.piso && (w.epocaPorGrupo[g] ?? w.epoca) === a.epoca ? piso0(w, a.piso.get(c)) : -1;
  if (m === undefined || dia === undefined || g !== 'ago_mai') return Math.max(piso, f);
  // Com sorteio próprio (01/01/2027), o momento conhecido pesa só em parte: cada carreira conta a sua história.
  const k = pesoArranque(w, dia) * (w.sementeMundo !== undefined ? ARRANQUE_REAL.peso_sorteio : 1);
  return Math.max(piso, m * k + f * (1 - k));
}

/** Modificadores de uma equipa para um jogo (cada um com limite; total limitado a ±15%). */
export function modificadores(w: World, st: PlayerStore, c: number, t: Treinador, e: EscolhaOnze, dia: number, viagem?: ViagemClube | null): { total: number; parcelas: Record<string, number> } {
  const js = e.onze.jogadores;
  let moral = 0, forma = 0, nForma = 0;
  for (const j of js) {
    moral += st.moral[j];
    for (let k = 0; k < 5; k++) { const n = st.forma[j * 5 + k]; if (n) { forma += n / 10; nForma++; } }
  }
  moral /= js.length;
  const fm = nForma ? forma / nForma : M.forma.referencia;
  const p: Record<string, number> = {
    moral: clamp((moral - M.moral.referencia) * M.moral.por_ponto, -M.moral.limite, M.moral.limite),
    forma: clamp((fm - M.forma.referencia) * M.forma.por_ponto, -M.forma.limite, M.forma.limite),
    // Carga física (Prompt 32): condição, fadiga, ritmo e fusos de cada titular; na equipa, no máximo −6%.
    carga: efeitoEquipa(js.map((j) => efeitoJogador(st, j, dia, viagem?.ida))),
    // 25/12/2026: táctica, química, filosofia e resultados (src/equipa/entrosamento.ts).
    entrosamento: efeitoEntrosamento(entrosamentoOnze(w, c, js, dia).total),
    // Liderança do capitão (o maior do onze), Prompt 13: soma à moral, dentro do limite total.
    lideranca: factorLideranca(Math.max(...js.map((j) => st.atr[j * N_ATR + IDX.lid]))),
    // Treinador: só a adequação do onze ao plano; os atributos dele e do staff entram por `staffDoJogo` (Prompt 31).
    treinador: clamp(((e.ajuste - 1) / 0.1) * M.treinador.adequacao, -M.treinador.limite, M.treinador.limite),
  };
  // Titulares descontentes rendem menos (25/12/2026).
  const desc = w.mercado?.contratos.descontentamento;
  if (desc) { let x = 0; for (const j of js) x += Math.max(0, (desc[j] ?? 0) - DECISAO.moral_descontente) / (100 - DECISAO.moral_descontente); if (x) p.insatisfacao = -x * DECISAO.rendimento; }
  const total = clamp(Object.values(p).reduce((s, x) => s + x, 0), -M.limite_total, M.limite_total);
  // Forma da época (equivalente ao choque de forma da Fase 1): nível do clube na época, fora do tecto dos modificadores de jogo.
  p.forma_epoca = formaEpoca(w, c, dia);
  return { total, parcelas: p };
}

/** Tudo o que orienta a escolha do onze de um clube num jogo: critério do treinador, orientações do presidente e contexto (só leitura: o jogo, a
 *  antevisão, a táctica e o calendário de carga usam a mesma). */
export function orientacaoCompleta(w: World, c: number, dia: number, ctx: ContextoJogo = {}): OrientacaoOnze {
  const { importancia, proximos, viagem } = ctx, t = w.motor!.treinadores[c];
  // Orientações do presidente aceites pelo treinador (18/12/2026; só no clube do utilizador).
  // Importância do jogo (24/12/2026): gestão do plantel por todos os treinadores.
  const o0 = c === w.motor!.clubeUtilizador ? orientacaoOnze(w, c, dia, ctx.jogo) : undefined;
  // 25/12/2026: a forma, a moral, as promessas e a continuidade também contam (src/match/criterio.ts).
  const crit = pesoTreinador(w, importancia), criterio = ctx.peso ? (j: number) => crit(j) * ctx.peso!(j) : crit, po = o0?.peso;
  const orient = { ...(o0 ?? {}), peso: po ? (j: number) => po(j) * criterio(j) : criterio, ...(importancia === undefined ? {} : { importancia }), proximos, taca: ctx.taca, ida: viagem?.ida, tendencia: tendenciaRodar(t, politicaRotacao(w, c)), ciencia: eArea(w, c, 'ciencia'), erro: erroOnze(w, c), chave: c * 10000 + Math.floor(dia / 30) };
  return orient;
}

export function prepararLado(w: World, c: number, dia: number, rng: Rng, plantel = w.plantel[c], usarSugestao = true, ctx: ContextoJogo = {}): Lado {
  const { importancia, proximos, viagem } = ctx, st = w.jogadores!, t = w.motor!.treinadores[c], orient = orientacaoCompleta(w, c, dia, usarSugestao ? ctx : { ...ctx, jogo: 'amigavel' });
  // Faltam jogadores (lesões, castigos, inscrição): sobem jovens dos Sub-21/Sub-18 só para este jogo (a pré-temporada, sem
  // sugestões, já traz os jovens dela).
  const ch = usarSugestao ? chamados(w, c, dia, plantel, importancia !== undefined && importancia < ROTACAO.baixa) : [];
  if (ch.length) plantel = [...plantel, ...ch];
  const sug = usarSugestao && c === w.motor!.clubeUtilizador ? w.motor!.consumirSugestao(st, plantel, dia, rng, orient) : null;
  const escolha = sug ? sug.escolha : escolherOnze(st, plantel, t, dia, rng, undefined, w.motor!.cache, orient);
  const ratings = w.motor!.cache.obter(c, st, escolha.onze);
  const { total, parcelas } = modificadores(w, st, c, t, escolha, dia, viagem);
  const corr = correcaoDeriva(w, c);
  // Consistência (Prompt 13): o rendimento do onze varia de jogo para jogo (média dos desvios ÷ √11), média 1.
  // Onze muito jovem sem líderes experientes (01/01/2027): cada jovem varia mais e o grupo inteiro pode ter um dia mau.
  const jv = pesoJuventude(st, escolha.onze.jogadores, dia), nJ = escolha.onze.jogadores.length;
  const dInd = escolha.onze.jogadores.reduce((x, j) => x + desvioConsistencia(st.oculto(j, 'cst')) * (jv.peso && st.idade(j, dia) < JUVENTUDE_ONZE.idade + 1 ? 1 + JUVENTUDE_ONZE.desvio_jovem * jv.peso : 1), 0) / nJ / Math.sqrt(nJ);
  const dc = jv.peso ? Math.hypot(dInd, JUVENTUDE_ONZE.desvio_grupo * jv.peso) : dInd;
  parcelas.consistencia = clamp(rng.normal(0, dc), -3 * dc, 3 * dc);
  if (jv.peso) parcelas.juventude = -JUVENTUDE_ONZE.rendimento * jv.peso;
  const f = (1 + total) * (1 + parcelas.forma_epoca) * (1 + parcelas.consistencia) * (1 + (parcelas.juventude ?? 0));
  return { clube: c, escolha, ratings, mod: total, parcelas, ...(jv.peso ? { jovens: escolha.onze.jogadores.filter((j) => st.idade(j, dia) < JUVENTUDE_ONZE.idade + 1) } : {}), forcaAtaque: (ratings.forcaAtaque + corr) * f, forcaDefesa: (ratings.forcaDefesa + corr) * f, viagem, proximos, importancia, limite: orient.limite, perfil: t.perfil, orient, convocaveis: plantel };
}

/** Prepara os dois lados de um jogo e aplica os estilos tácticos (adequação e neutralização). */
export function prepararLados(w: World, c: number, f: number, dia: number, rng: Rng, planteis?: [number[], number[]], ctx?: [ContextoJogo, ContextoJogo]): [Lado, Lado] {
  const casa = prepararLado(w, c, dia, rng, planteis?.[0], true, ctx?.[0]), fora = prepararLado(w, f, dia, rng, planteis?.[1], true, ctx?.[1]);
  const tr = w.motor!.treinadores;
  aplicarEstilos(w.jogadores!, casa, fora, estiloDe(tr[c]?.perfil), estiloDe(tr[f]?.perfil));
  casa.staff = staffDoJogo(w, casa, f, dia, true, ctx?.[0].importancia); fora.staff = staffDoJogo(w, fora, c, dia, false, ctx?.[1].importancia);
  return [casa, fora];
}

export function saoRivais(w: World, a: number, b: number): boolean {
  return w.clubes[a].rivais.includes(w.clubes[b].id);
}

/** Factor da força de `c` contra `adv`: quem vem de uma liga bem menos exigente sente a diferença (RITMO_LIGAS). */
export function ritmoLigas(w: World, c: number, adv: number): number {
  const a = w.liga[c], b = w.liga[adv];
  if (a < 0 || b < 0 || w.clubes[c].pais === w.clubes[adv].pais) return 1;
  const d = w.ligas[b].regras.forca_desportiva - w.ligas[a].regras.forca_desportiva - RITMO_LIGAS.folga;
  return d > 0 ? 1 - Math.min(RITMO_LIGAS.maximo, (RITMO_LIGAS.por_10 * d) / 10) : 1;
}

/** Golos esperados de um jogo entre dois lados preparados. */
export function xgJogo(w: World, casa: Lado, fora: Lado, neutro: boolean, rng: Rng): [number, number] {
  const sc = casa.staff, sf = fora.staff;
  const rc = ritmoLigas(w, casa.clube, fora.clube), rf = ritmoLigas(w, fora.clube, casa.clube);
  let [l, m] = golosEsperados(rc * casa.forcaAtaque * (1 + (sc?.atq ?? 0)), rc * casa.forcaDefesa * (1 + (sc?.def ?? 0)), rf * fora.forcaAtaque * (1 + (sf?.atq ?? 0)), rf * fora.forcaDefesa * (1 + (sf?.def ?? 0)), neutro, SIMULACAO_ONZE);
  // Bolas paradas e guarda-redes (Prompt 31): mexem nos golos, não na força.
  l *= (sc?.golos ?? 1) * (sf?.sofridos ?? 1); m *= (sf?.golos ?? 1) * (sc?.sofridos ?? 1);
  l *= comRevelacao(w, casa); m *= comRevelacao(w, fora);
  if (!neutro) l *= 1 + M.casa.estadio_cheio * Math.min(1, w.clubes[casa.clube].capacidade / 40000);
  const lg = w.liga[casa.clube];
  if (lg >= 0 && lg === w.liga[fora.clube]) { const g = GOLOS_LIGA[w.ligas[lg].regras.id] ?? 1; l *= g; m *= g; }
  // Prompt 23: relvado, estado do estádio e pista (pequeno).
  if (!neutro && w.economia && casa.clube < w.economia.clubes.n) l *= modificadorCasa(w.economia.clubes.p23, casa.clube * N23);
  if (!neutro) l *= casa.ambiente ?? 1;
  if (saoRivais(w, casa.clube, fora.clube)) {
    // Jogos importantes (Prompt 13): nos derbies, quem cresce nos grandes jogos ataca melhor (±5%).
    const imp = (l: Lado) => factorImportante(l.escolha.onze.jogadores.reduce((x, j) => x + w.jogadores!.oculto(j, 'jim'), 0) / l.escolha.onze.jogadores.length);
    l *= 1 + imp(casa); m *= 1 + imp(fora);
    const s = M.rivalidade.desvio_xg;
    l *= Math.exp(rng.normal(0, s) - (s * s) / 2);
    m *= Math.exp(rng.normal(0, s) - (s * s) / 2);
  }
  return [l, m];
}

// ---------------------------------------------------------------------------
// Distribuição de golos, assistências, cartões, lesões, notas e minutos.

const PESO_MARCADOR: number[] = (() => {
  const v = new Array(30).fill(0.05);
  for (const [k, x] of Object.entries(PESO_MARCADOR_PAPEL)) v[IDX_PAPEL[k]] = x;
  return v;
})();
const PESO_ASSIST: number[] = (() => {
  const v = new Array(30).fill(0.1);
  for (const [k, x] of Object.entries(PESO_ASSIST_PAPEL)) v[IDX_PAPEL[k]] = x;
  return v;
})();
/** Nota típica de cada papel (AUTORES). */
const tipicas = (t: Record<string, number>) => { const v = new Array(30).fill(12); for (const k of Object.keys(PESO_MARCADOR_PAPEL)) v[IDX_PAPEL[k]] = t[k.split('_')[0]]; return v as number[]; };
const TIPICA_GOLO = tipicas(AUTORES.golo.tipica), TIPICA_ASSIST = tipicas(AUTORES.assist.tipica);

/** A equipa cria mais com a revelação da época no onze. */
const comRevelacao = (w: World, l: Lado) => 1 + AUTORES.revelacao.equipa * Math.max(0, ...l.escolha.onze.jogadores.map((j) => revelacao(w, j)));
const PESO_CARTAO_POS: Record<string, number> = { GR: 0.2, DC: 1.3, DD: 1.2, DE: 1.2, ALD: 1.1, ALE: 1.1, MDC: 1.4, MC: 1.0, MO: 0.8, ED: 0.7, EE: 0.7, PL: 0.7 };

export interface Participacao {
  j: number;
  papel: number;
  pos: string;
  minutos: number;
  titular: boolean;
}

function escolherPonderado(rng: Rng, itens: Participacao[], pesos: ArrayLike<number>, excluir = -1): Participacao | null {
  let s = 0;
  for (let k = 0; k < itens.length; k++) if (itens[k].j !== excluir) s += pesos[k];
  if (s <= 0) return null;
  let r = rng.next() * s;
  for (let k = 0; k < itens.length; k++) if (itens[k].j !== excluir && (r -= pesos[k]) < 0) return itens[k];
  return null;
}

/** Quem bate os penáltis ou os cantos: o melhor nesse atributo entre os que estavam em campo num minuto ao acaso. */
function batedor(st: PlayerStore, parts: Participacao[], atr: number, rng: Rng): Participacao | null {
  const minuto = rng.next() * Math.max(...parts.map((p) => p.minutos));
  let m: Participacao | null = null, v = -1;
  for (const p of parts) {
    if (p.pos === 'GR' || (p.titular ? p.minutos < minuto : false) || (!p.titular && minuto < Math.max(...parts.map((q) => q.minutos)) - p.minutos)) continue;
    const x = st.atr[p.j * N_ATR + atr] + st.ovrNat(p.j) / 100;
    if (x > v) { v = x; m = p; }
  }
  return m;
}

/** Minutos das substituições planeadas de uma equipa (algumas ao intervalo; no máximo as que o banco permite). */
export function planoSubstituicoes(rng: Rng, banco: number): number[] {
  const R = RAPIDO, n = Math.min(R.substituicoes_max, banco, R.substituicoes_media + (rng.chance(R.sub_mais) ? 1 : 0) - (rng.chance(R.sub_menos) ? 1 : 0));
  return Array.from({ length: Math.max(0, n) }, () => (rng.chance(R.sub_intervalo) ? 46 : rng.int(R.minuto_sub[0], R.minuto_sub[1])));
}

/** Participações (titulares e suplentes) com os minutos, incluindo as substituições automáticas do treinador. */
export function participacoes(st: PlayerStore, lado: Lado, duracao: number, dia: number, rng: Rng, dif = 0): Participacao[] {
  const e = lado.escolha;
  const lst: Participacao[] = e.onze.jogadores.map((j, s) => ({ j, papel: e.onze.papeis[s], pos: e.onze.formacao.lugares[s].pos, minutos: duracao, titular: true }));
  // Substituições: os jogadores de campo mais cansados saem, do intervalo em diante (máximo 5).
  const minutosSub = planoSubstituicoes(rng, e.banco.length);
  // Prompt 32, 4.4: sai primeiro quem chegar mais cansado ao minuto 90, mais ainda com um jogo importante a seguir; a ganhar por dois
  // depois dos 60 poupam-se as peças principais; quem tem minutos limitados sai no seu limite.
  const ordem = ordemDeSaida(st, lado, dia), rd = new Map(lst.map((p) => [p.j, ordem(p.j, p.pos, dif, minutosSub[0] ?? 90) + rng.next() * 1e-3]));
  const cansados = lst.filter((p) => p.pos !== 'GR').sort((a, b) => rd.get(b.j)! - rd.get(a.j)!);
  const limitados = new Map(cansados.map((p) => [p.j, minutosMax(st, lado, p.j)]).filter(([, m]) => m < 90) as [number, number][]);
  const banco = [...e.banco];
  // 25/12/2026: a perder entra um avançado, a ganhar por um fecha-se, com o jogo decidido entram os jovens e quem joga menos.
  const feitas: Record<string, number> = {};
  // Suplentes prometidos ao presidente (30/12/2026): entram primeiro e a tempo de jogar.
  const certos = new Set((e.entram ?? []).filter((j) => banco.includes(j)));
  if (certos.size) { minutosSub.sort((a, b) => a - b); while (minutosSub.length < certos.size) minutosSub.push(ORIENTACOES.aposta.minuto); }
  const nSubs = minutosSub.length;
  { let k = 0; for (const p of cansados) { const m = limitados.get(p.j); if (m === undefined || k >= nSubs) break; minutosSub[k++] = m; } }
  for (let k = 0; k < nSubs && cansados.length; k++) {
    const grupo = (b: number) => sector(POSICOES[st.posNat[b]]), sit = situacao(dif, minutosSub[k]);
    if (certos.size && !limitados.has(cansados[0].j)) {
      const entra = [...certos][0], p0 = POSICOES[st.posNat[entra]], s = [(p: Participacao) => p.pos === p0, (p: Participacao) => sector(p.pos) === grupo(entra), () => true].map((f) => cansados.findIndex(f)).find((i) => i >= 0)!;
      const sai = cansados.splice(s, 1)[0], min = Math.min(minutosSub[k], ORIENTACOES.aposta.minuto);
      certos.delete(entra); banco.splice(banco.indexOf(entra), 1); sai.minutos = min;
      lst.push({ j: entra, papel: sai.papel, pos: sai.pos, minutos: duracao - min, titular: false });
      continue;
    }
    const tr = (feitas[sit] ?? 0) < maxTrocas(sit) ? troca(sit) : null;
    const ixT = tr ? banco.findIndex((b) => grupo(b) === tr.entra) : -1, ixS = ixT >= 0 && !limitados.has(cansados[0].j) ? cansados.findIndex((p) => sector(p.pos) === tr!.sai) : -1;
    if (ixS >= 0) {
      const sai = cansados.splice(ixS, 1)[0], entra = banco.splice(ixT, 1)[0], pn = st.posNat[entra];
      feitas[sit] = (feitas[sit] ?? 0) + 1;
      sai.minutos = minutosSub[k];
      lst.push({ j: entra, papel: PAPEIS_DA_POSICAO[POSICOES[pn]].reduce((a, r) => (st.adequacao(entra, r) > st.adequacao(entra, a) ? r : a)), pos: POSICOES[pn], minutos: duracao - minutosSub[k], titular: false });
      continue;
    }
    const sai = cansados.shift()!, mesmos = banco.map((b, i) => i).filter((i) => grupo(banco[i]) === sector(sai.pos) && grupo(banco[i]) !== 'G');
    const ix = !mesmos.length ? -1 : sit !== 'decidido' ? mesmos[0]
      : mesmos.reduce((a, i) => { const v = (x: number) => (st.idade(banco[x], dia) <= SUBSTITUICOES.idade_jovem ? 0 : 1e6) + st.eMinutos[banco[x]]; return v(i) < v(a) ? i : a; });
    const entra = ix >= 0 ? banco.splice(ix, 1)[0] : banco.find((b) => POSICOES[st.posNat[b]] !== 'GR');
    if (entra === undefined) break;
    if (ix < 0) banco.splice(banco.indexOf(entra), 1);
    const minuto = minutosSub[k];
    sai.minutos = minuto;
    lst.push({ j: entra, papel: sai.papel, pos: sai.pos, minutos: duracao - minuto, titular: false });
  }
  return lst;
}

/** Minutos que este jogador pode fazer (regresso de lesão ou pedido do presidente aceite; 90 = sem limite). */
export const minutosMax = (st: PlayerStore, lado: Lado, j: number) => Math.min(limiteMinutos(st, j), lado.limite?.(j) ?? 90);

/** Pontos a mais na prioridade de saída (Prompt 32, 4.4): quem é peça principal e tem um jogo importante a seguir; com o jogo ganho por dois depois
 *  dos 60, as peças principais; e quem tem minutos limitados. A mesma conta para o modo rápido e para o 2D. */
export function extraDeSaida(st: PlayerStore, lado: Lado, dia: number): (j: number, dif: number, minuto: number) => number {
  const S = SUBS_CARGA, prox = lado.proximos?.[0], aSeguir = prox && prox.dia - dia <= S.dias_proximo ? S.proximo_importante * Math.max(0, prox.imp - (lado.importancia ?? 0.7) + 0.3) : 0;
  const js = lado.escolha.onze.jogadores, med = js.reduce((s, j) => s + st.ovrNat(j), 0) / js.length;
  return (j, dif, minuto) => {
    const melhor = Math.max(0, Math.min(1, (st.ovrNat(j) - med + 4) / 8));
    return aSeguir * melhor + (dif >= S.poupar.diferenca && minuto >= S.poupar.minuto ? S.poupar.bonus * melhor : 0) + (minutosMax(st, lado, j) < 90 ? S.limite_minutos : 0);
  };
}
/** Prioridade de saída no modo rápido: os pontos de condição que faltarão ao minuto 90 mais os de cima. */
export function ordemDeSaida(st: PlayerStore, lado: Lado, dia: number): (j: number, pos: string, dif: number, minuto: number) => number {
  const eq = desgasteEquipa(lado), extra = extraDeSaida(st, lado, dia);
  return (j, pos, dif, minuto) => { const c = cargaEm(st, j, dia, lado.viagem?.ida); return 100 - c.c + desgasteJogo(st, j, pos, 90, eq, c.r) + 0.1 * c.f + extra(j, dif, minuto); };
}
/** Desgaste da equipa: estilo × preparação física do staff (Prompt 31). */
export const desgasteEquipa = (lado: Lado) => factorEstilo(lado.escolha.onze.instrucoes, lado.perfil) * (1 - EM_JOGO.desgaste * (lado.staff?.e[IFM.fisico] ?? 0));

export interface ResumoLado {
  /** Quem entrou em campo (titulares e suplentes usados). */
  participantes?: number[];
  golos: number;
  remates: number;
  marcadores: number[];
  assistencias: number[];
  amarelos: number[];
  vermelhos: number[];
  lesoes: number[];
}

/** Distribui os acontecimentos de uma equipa e actualiza estatísticas e estado. */
/** O que aconteceu de facto num jogo jogado no motor 2D (Fase 6): substitui o sorteio de marcadores, assistências,
 *  remates, cartões e minutos. Os jogadores vão pelo índice no PlayerStore. */
export interface DetalheLado {
  marcadores: number[]; assistencias: number[]; rematesPor: [number, number][]; amarelos: number[]; vermelhos: number[];
  /** Minutos dos titulares (quem sai ou é expulso joga até esse minuto). */
  minutos: [number, number][];
  /** 17/12/2026 (centro de jogo): suplentes que entraram (jogador, lugar no onze, minutos jogados), lesionados durante o
   *  jogo e as notas do jogo (as mesmas que o ecrã mostrou). Gravações antigas não os têm: sorteia-se como antes. */
  entradas?: [number, number, number][];
  lesoes?: number[];
  notas?: [number, number][];
}

/** Probabilidade de um jogador se lesionar num jogo de 90 minutos (Prompt 32, 2.6): parte muscular (carga, idade, zona em risco) e de contacto;
 *  propensão, forma natural, Ciência do desporto, Fisioterapia e reabilitação por cima; multiplicador final entre 0,5 e 3. */
export function probLesaoJogo(w: World, j: number, clube: number, dia: number, ida?: ViagemClube['ida'] | null): { p: number; muscular: number } {
  const st = w.jogadores!, perfil = E.lesao_por_propensao(st.oculto(j, 'les')) * factorRiscoLesao(10, st.atr[j * N_ATR + IDX.ffn]) * (w.economia?.factorTaxaLesao(clube) ?? 1);
  const r = riscoLesao(st, j, dia, cargaEm(st, j, dia, ida), perfil);
  return { p: E.lesao_base_por_jogo * LC.normalizacao * r.total, muscular: r.total > 0 ? r.muscular / r.total : 0 };
}

/** Contexto do jogo para a janela dos prémios (Prompt 8): categoria da competição, jogo grande, xG do adversário. */
export interface CtxJanela { cat: number; grande: boolean; xgContra: number; penaltisDefendidos?: number; repAdv: number }

/** Goleadores do relatório (arranque realista da 1.ª época): peso de marcador maior, a desvanecer como o momento. */
function marcadorArranque(w: World, j: number, dia: number): number {
  const k = w.arranqueReal?.marcador.get(j);
  return k === undefined ? 1 : 1 + (k - 1) * pesoArranque(w, dia);
}

export function registarLado(w: World, lado: Lado, golos: number, sofridos: number, xg: number, duracao: number, dia: number, rng: Rng, rival: boolean, d?: DetalheLado, ctx?: CtxJanela, golosProl = 0, catComp = -1, comp = ''): ResumoLado {
  const st = w.jogadores!;
  const eStaff = (a: keyof typeof IFM) => lado.staff?.e[IFM[a]] ?? 0;
  const parts = d ? detalheParticipacoes(lado, d, duracao) : participacoes(st, lado, duracao, dia, rng, golos - sofridos);
  const r: ResumoLado = { participantes: parts.map((x) => x.j), golos, remates: 0, marcadores: [], assistencias: [], amarelos: [], vermelhos: [], lesoes: [] };
  // Pesos de cada participante, calculados uma vez por jogo.
  const pRemate: number[] = [], pGolo: number[] = [], pAssist: number[] = [], pCartao: number[] = [];
  for (const x of parts) {
    const fm = x.minutos / duracao;
    const fin = pontuacao(st, x.j, 'finalizacao'), nota = fin / TIPICA_GOLO[x.papel];
    pRemate.push(fm * PESO_MARCADOR[x.papel] * (0.5 + fin / 20));
    pGolo.push(fm * PESO_MARCADOR[x.papel] * nota ** AUTORES.golo.expoente * inspiracao(w, x.j, 'golo', nota) * marcadorArranque(w, x.j, dia));
    pAssist.push(fm * PESO_ASSIST[x.papel] * (pontuacao(st, x.j, 'criacao') / TIPICA_ASSIST[x.papel]) ** AUTORES.assist.expoente * inspiracao(w, x.j, 'assist'));
    pCartao.push(fm * (PESO_CARTAO_POS[x.pos] ?? 1) * factorFaltas(st.atr[x.j * N_ATR + IDX.agr], st.oculto(x.j, 'jsu'), st.atr[x.j * N_ATR + IDX.des]));
  }
  if (d) registarDetalhe(st, r, d);
  // Remates: golos + falhados (conversão-alvo ≈ 11%).
  const falhados = d ? 0 : rng.poisson(Math.max(0.3, xg * (1 / RAPIDO.conversao - 1)));
  if (!d) r.remates = golos + falhados;
  for (let k = 0; !d && k < r.remates; k++) {
    const p = escolherPonderado(rng, parts, pRemate);
    if (p) st.eRemates[p.j]++;
  }
  // 22/12/2026: no motor 2D o prolongamento não é jogado; os golos dele (`golosProl`) ganham autor como no modo rápido.
  for (let g = 0; g < (d ? golosProl : golos); g++) {
    if (rng.chance(RAPIDO.autogolos)) continue; // autogolo do adversário
    // Penálti: marca quem os bate, sem assistência.
    const penalti = rng.chance(AUTORES.penaltis), m = penalti ? batedor(st, parts, IDX.pen, rng) : escolherPonderado(rng, parts, pGolo);
    if (!m) continue;
    st.eGolos[m.j]++;
    r.marcadores.push(m.j);
    if (!penalti && rng.chance(RAPIDO.golos_com_assistencia / (1 - AUTORES.penaltis))) {
      const canto = rng.chance(AUTORES.cantos) ? batedor(st, parts, IDX.can, rng) : null;
      const a = canto && canto.j !== m.j ? canto : escolherPonderado(rng, parts, pAssist, m.j);
      if (a) { st.eAssist[a.j]++; r.assistencias.push(a.j); }
    }
  }
  // Cartões (mais com rivalidade; a autoridade do treinador segura os protestos).
  const fCart = (rival ? M.rivalidade.cartoes : 1) * factorCartoes(eStaff('autoridade'));
  const nAm = d ? 0 : rng.poisson(RAPIDO.amarelos_por_equipa * fCart);
  for (let k = 0; k < nAm; k++) {
    const p = escolherPonderado(rng, parts, pCartao);
    if (!p) continue;
    st.eAmarelos[p.j]++;
    r.amarelos.push(p.j);
    st.amarelos[p.j]++;
    if (st.amarelos[p.j] % E.amarelos_suspensao === 0) st.suspensao[p.j]++;
  }
  if (!d && rng.chance(RAPIDO.vermelhos_por_equipa * fCart)) {
    const p = escolherPonderado(rng, parts, pCartao);
    if (p) { st.eVermelhos[p.j]++; r.vermelhos.push(p.j); st.suspensao[p.j] += E.jogos_vermelho; }
  }
  // Os suspensos que não jogaram cumprem um jogo de castigo.
  const jogaram = new Set(parts.map((p) => p.j));
  for (const L of [w.plantel[lado.clube], w.academia?.sub21[lado.clube], w.academia?.sub18[lado.clube]]) if (L) for (const j of L) if (st.suspensao[j] > 0 && !jogaram.has(j) && !r.vermelhos.includes(j)) st.suspensao[j]--;
  const pesoJ = -(lado.parcelas.juventude ?? 0) / JUVENTUDE_ONZE.rendimento;
  // Lesões, condição, notas, moral, forma, entrosamento, estatísticas.
  const res = golos > sofridos ? 1 : golos < sofridos ? -1 : 0;
  // Moral (Prompt 31): a gestão de pessoas abranda as quedas, a motivação apressa o regresso ao normal; a palestra pode correr bem ou mal.
  const refMoral = E.moral_inicial, fQueda = 1 - BS.queda * eStaff('gestao'), rev = E.moral_reversao * (1 + BS.recuperacao * eStaff('motivacao')), ida = lado.viagem?.ida, eqDesgaste = desgasteEquipa(lado);
  const rp = lado.staff ? Rng.de(w.semente, 'palestra', lado.clube, dia) : null;
  // Expulsão: os que ficam gastam mais (os minutos com dez; no modo rápido, a meio do que falta).
  const comDez = r.vermelhos.length ? Math.max(0, ...r.vermelhos.map((j) => duracao - (d?.minutos.find((x) => x[0] === j)?.[1] ?? duracao / 2))) : 0;
  for (const p of parts) {
    const j = p.j;
    const pl = probLesaoJogo(w, j, lado.clube, dia, ida), recaida = zonaRecaida(st, j, dia);
    // Jogo 2D com lesões decididas durante o jogo: quem se lesionou lá; a gravidade sorteia-se aqui.
    if (d?.lesoes ? d.lesoes.includes(j) : rng.chance(pl.p * (p.minutos / 90))) {
      let u = rng.next();
      const g = E.gravidade.find((x) => (u -= x.p) < 0) ?? E.gravidade[0];
      st.indisponivelAte[j] = dia + Math.max(1, Math.round(rng.int(g.dias[0], g.dias[1]) * factorDuracaoLesao(st.atr[j * N_ATR + IDX.ffn]) * (w.economia?.factorLesao(lado.clube) ?? 1)));
      st.lesaoTipo[j] = E.gravidade.indexOf(g) + 1;
      st.lesaoDias[j] = st.indisponivelAte[j] - dia;
      st.eLesoes[j]++;
      r.lesoes.push(j);
    }
    // Prompt 32: condição, fadiga e ritmo depois do jogo (com a viagem de ida) e a volta marcada para amanhã.
    if (st.regresso[j] > 0) st.regresso[j]--;
    aplicarJogo(st, j, dia, p.pos, p.minutos, eqDesgaste, RITMO.jogo, ida, r.vermelhos.includes(j) ? 0 : comDez);
    st.ultimoJogo[j] = dia;
    if (r.lesoes.includes(j)) {
      // Lesão: muscular (zona, com a recaída mais provável) ou de contacto; uma paragem longa pede minutos limitados no regresso.
      const rz = Rng.de(w.semente, 'zona-lesao', j, dia), musc = rz.chance(pl.muscular);
      st.zonaLesao[j] = musc ? sortearZona(rz.next(), recaida) : 0; st.zonaDesde[j] = musc ? st.indisponivelAte[j] : 0;
      st.regresso[j] = jogosRegresso(st.indisponivelAte[j] - dia);
    }
    // Adaptabilidade (Prompt 13): aprende as posições em que joga mais depressa (a táctica, na semana: semanaCoesao).
    const fa = factorAdaptabilidade(st.oculto(j, 'adp'));
    const ip = POS_IDX.indexOf(p.pos as (typeof POS_IDX)[number]);
    if (ip >= 0 && st.fam[j * POS_IDX.length + ip] < 18 && rng.chance(0.05 * fa * (p.minutos / 90))) st.fam[j * POS_IDX.length + ip]++;
    const dm = E.moral_por_resultado * res * (res < 0 ? fQueda : 1) - (st.moral[j] < refMoral ? rev : E.moral_reversao) * (st.moral[j] - refMoral);
    const base = Math.floor(dm);
    st.moral[j] = clamp(st.moral[j] + base + (rng.next() < dm - base ? 1 : 0), 1, 20);
    if (rp && p.titular) { const pl = lado.staff!.palestra; if (rp.chance(pl.certa ? PALESTRA.moral_certa : PALESTRA.moral_errada)) st.moral[j] = clamp(st.moral[j] + (pl.certa ? 1 : -1), 1, 20); }
    // Nota: base + resultado + golos e assistências + golos sofridos (defesas e GR), com variância pela consistência.
    const nGol = r.marcadores.filter((x) => x === j).length;
    const nAss = r.assistencias.filter((x) => x === j).length;
    const defensivo = p.pos === 'GR' || ['DC', 'DD', 'DE', 'ALD', 'ALE', 'MDC'].includes(p.pos);
    let nota = 6.6 + 0.3 * res + 0.9 * nGol + 0.5 * nAss;
    if (defensivo) nota += sofridos === 0 ? (p.pos === 'GR' ? 0.6 : 0.4) : -0.2 * sofridos * (p.pos === 'GR' ? 1.5 : 1);
    if (r.vermelhos.includes(j)) nota -= 1.5;
    nota += rng.normal(0, 0.6 * (1.3 - (st.oculto(j, 'cst') / 20) * 0.6) * (pesoJ && st.idade(j, dia) < JUVENTUDE_ONZE.idade + 1 ? 1 + JUVENTUDE_ONZE.nota * pesoJ : 1));
    nota = clamp(nota, 3, 10);
    // Jogo 2D (17/12/2026): a nota é a do jogo, a mesma que o centro de jogo mostrou.
    const nd = d?.notas?.find((x) => x[0] === j);
    if (nd) nota = clamp(nd[1], 3, 10);
    for (let k = 0; k < 4; k++) st.forma[j * 5 + k] = st.forma[j * 5 + k + 1];
    st.forma[j * 5 + 4] = Math.round(nota * 10);
    st.eJogos[j]++;
    if (p.titular) st.eTitular[j]++;
    st.eMinutos[j] += p.minutos;
    st.minMes[j] += p.minutos;
    st.eNotas[j] += Math.round(nota * 10);
    if (p.pos === 'GR') st.eSofridos[j] += sofridos;
    if (catComp >= 0) { const ik = j * N_CAT_COMP + catComp; st.kJogos[ik]++; st.kMinutos[ik] += p.minutos; st.kNotas[ik] += Math.round(nota * 10); if (comp) passagens(w).somar(j, lado.clube, comp, { jogos: 1, minutos: p.minutos, notas: Math.round(nota * 10) }); }
    if (ctx) {
      const k = passagem(w, j, lado.clube);
      st.wJogos[j]++;
      if (p.titular) st.wTitular[j]++;
      st.wMinutos[j] = Math.min(65535, st.wMinutos[j] + p.minutos);
      st.wNotas[j] += Math.round(nota * 10);
      const ic = (j * 2 + k) * N_CAT + ctx.cat;
      st.wMinCat[ic] = Math.min(65535, st.wMinCat[ic] + p.minutos);
      if (ctx.grande) { st.wGrandes[j]++; st.wNotasGrandes[j] += Math.round(nota * 10); }
      st.wRepAdv[j] += ctx.repAdv;
    }
  }
  // A comitiva inteira viaja (onze e banco); o resto do plantel guarda o estado de tempos a tempos (o cálculo fica curto).
  if (lado.viagem) for (const j of [...lado.escolha.onze.jogadores, ...lado.escolha.banco]) { consolidar(st, j, dia, ida); marcarViagem(st, j, lado.viagem.volta); }
  for (const j of w.plantel[lado.clube] ?? []) if (dia - st.diaCarga[j] >= 7) consolidar(st, j, dia);
  if (catComp >= 0) {
    for (const j of r.marcadores) { st.kGolos[j * N_CAT_COMP + catComp]++; if (comp) passagens(w).somar(j, lado.clube, comp, { golos: 1 }); }
    for (const j of r.assistencias) { st.kAssist[j * N_CAT_COMP + catComp]++; if (comp) passagens(w).somar(j, lado.clube, comp, { assist: 1 }); }
  }
  if (ctx) registarJanelaLado(w, lado, parts, r, sofridos, dia, ctx);
  return r;
}

/** Janela dos prémios: golos, assistências, cartões e as estatísticas que o motor não gera jogada a jogada (remates à
 *  baliza sofridos, defesas, xG sofrido, jogos sem sofrer, erros). Usa um sorteio próprio: não mexe no resultado. */
function registarJanelaLado(w: World, lado: Lado, parts: Participacao[], r: ResumoLado, sofridos: number, dia: number, ctx: CtxJanela) {
  const st = w.jogadores!, EJ = ESTATISTICAS_JANELA;
  for (const j of r.marcadores) st.wGolos[j]++;
  for (const j of r.assistencias) st.wAssist[j]++;
  for (const j of r.amarelos) st.wAmarelos[j]++;
  for (const j of r.vermelhos) st.wVermelhos[j]++;
  const rj = Rng.de(w.semente, 'janela', lado.clube, dia, sofridos, Math.round(ctx.xgContra * 100));
  const gr = parts.filter((x) => x.pos === 'GR').sort((a, b) => b.minutos - a.minutos)[0];
  if (gr) {
    const alvo = sofridos + rj.poisson(Math.max(0, EJ.remates_baliza_por_xg * ctx.xgContra - sofridos));
    st.wRematesSofridos[gr.j] = Math.min(65535, st.wRematesSofridos[gr.j] + alvo);
    st.wDefesas[gr.j] = Math.min(65535, st.wDefesas[gr.j] + alvo - sofridos);
    st.wXgSofrido[gr.j] = Math.min(65535, st.wXgSofrido[gr.j] + Math.round(ctx.xgContra * 10));
    if (sofridos === 0 && gr.minutos >= EJ.sem_sofrer_minutos) st.wSemSofrer[gr.j]++;
    if (ctx.penaltisDefendidos) st.wPenaltisDefendidos[gr.j] += ctx.penaltisDefendidos;
  }
  // Erros que levam a golo: um defensor (ou o GR), pela falta de compostura.
  const def = parts.filter((x) => x.pos === 'GR' || ['DC', 'DD', 'DE', 'ALD', 'ALE', 'MDC'].includes(x.pos));
  if (def.length) for (let g = 0; g < sofridos; g++) {
    if (!rj.chance(EJ.prob_erro_por_golo)) continue;
    const pesos = def.map((x) => 1 + (20 - st.atr[x.j * N_ATR + IDX.cmp]) / 10);
    let u = rj.next() * pesos.reduce((a, b) => a + b, 0), k = 0;
    while (k < def.length - 1 && (u -= pesos[k]) > 0) k++;
    st.wErros[def[k].j]++;
  }
}

/** Participações a partir do motor 2D: os titulares, com os minutos jogados (prolongamento: todos até ao fim). */
function detalheParticipacoes(lado: Lado, d: DetalheLado, duracao: number): Participacao[] {
  const e = lado.escolha, min = new Map(d.minutos);
  const tit = e.onze.jogadores.map((j, s) => ({ j, papel: e.onze.papeis[s], pos: e.onze.formacao.lugares[s].pos, minutos: Math.min(duracao, (min.get(j) ?? 90) + (min.get(j) === 90 ? duracao - 90 : 0)), titular: true }));
  const sup = (d.entradas ?? []).map(([j, s, m]) => ({ j, papel: e.onze.papeis[s], pos: e.onze.formacao.lugares[s].pos, minutos: Math.min(duracao, m + (duracao - 90)), titular: false }));
  return [...tit, ...sup];
}

/** Estatísticas reais do jogo 2D: remates por jogador, marcadores, assistências, cartões e suspensões. */
function registarDetalhe(st: PlayerStore, r: ResumoLado, d: DetalheLado) {
  for (const [j, n] of d.rematesPor) { st.eRemates[j] += n; r.remates += n; }
  for (const j of d.marcadores) { st.eGolos[j]++; r.marcadores.push(j); }
  for (const j of d.assistencias) { st.eAssist[j]++; r.assistencias.push(j); }
  for (const j of d.amarelos) {
    st.eAmarelos[j]++; r.amarelos.push(j); st.amarelos[j]++;
    if (st.amarelos[j] % E.amarelos_suspensao === 0) st.suspensao[j]++;
  }
  for (const j of d.vermelhos) { st.eVermelhos[j]++; r.vermelhos.push(j); st.suspensao[j] += E.jogos_vermelho; }
}

/** Penáltis (desempate) com os 5 melhores marcadores contra o guarda-redes. */
export function desempatePenaltis(w: World, casa: Lado, fora: Lado, rng: Rng, info?: { tentativas: number; serie?: [0 | 1, number, 0 | 1][] }): [number, number] {
  const st = w.jogadores!;
  // Acção "penálti" (Prompt 13): marcadores pela acção; duelo contra o guarda-redes, na escala de antes (0,012 por ponto).
  const prob = (atacante: Lado, defensor: Lado) => {
    const gr = defensor.escolha.onze.jogadores[0];
    const marc = [...atacante.escolha.onze.jogadores].sort((a, b) => valorAccao(st, b, 'penalti') - valorAccao(st, a, 'penalti'));
    // O marcador de penáltis escolhido pelo utilizador bate o primeiro.
    const fixo = w.motor!.marcadorFixo(atacante.clube, 'penaltis');
    if (fixo !== undefined && marc.includes(fixo)) marc.unshift(...marc.splice(marc.indexOf(fixo), 1));
    const defesa = valorAccao(st, gr, 'penalti', 'def'), treino = EM_JOGO.penalti * (defensor.staff?.e[IFM.guarda_redes] ?? 0);
    return (k: number): [number, number] => {
      const j = marc[k % marc.length];
      return [j, clamp(RAPIDO.penalti_base + 0.012 * (valorAccao(st, j, 'penalti') - defesa) - treino, 0.55, 0.9)];
    };
  };
  const pc = prob(casa, fora), pf = prob(fora, casa);
  // Série (22/12/2026, para o ecrã): [lado, marcador, marcou], pela ordem dos remates; o sorteio é o mesmo de antes.
  const serie = info?.serie;
  const bater = (lado: 0 | 1, k: number) => { const [j, p] = (lado ? pf : pc)(k); const ok = rng.next() < p; serie?.push([lado, j, ok ? 1 : 0]); return ok; };
  let a = 0, b = 0;
  for (let k = 0; k < 5; k++) { if (bater(0, k)) a++; if (bater(1, k)) b++; }
  let k = 5;
  for (; a === b && k < 30; k++) { if (bater(0, k)) a++; if (bater(1, k)) b++; }
  if (info) info.tentativas = k;
  if (a === b) a++;
  return [a, b];
}

/** Golos de um jogo no modo rápido (90 minutos), a partir dos lados preparados. */
export function golosRapido(w: World, casa: Lado, fora: Lado, neutro: boolean, rng: Rng): { gc: number; gf: number; xg: [number, number] } {
  const xg = xgJogo(w, casa, fora, neutro, rng);
  const [gc, gf] = sortearGolos(xg[0], xg[1], rng, SIMULACAO_ONZE.rho, SIMULACAO_ONZE);
  return { gc, gf, xg };
}

export const _interno = { PESO_MARCADOR, PESO_ASSIST };
