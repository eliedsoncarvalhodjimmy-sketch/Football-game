// Modo detalhado (Fase 2, Bloco B): só o jogo do utilizador. Minuto a minuto, por posses.
//  1. A posse divide-se pela construção contra a pressão adversária.
//  2. Cada ataque passa por duelos encadeados: progressão (passe/drible contra posicionamento,
//     desarme, intercepção), criação (passe/visão/cruzamento contra marcação/posicionamento) e remate.
//  3. P(duelo) = 0,5 + K × diferença efectiva, diferença limitada a ±10 (19 contra 11 → ~70%).
//  4. xG pelo tipo de ocasião; o duelo finalizador contra o guarda-redes ajusta-o no máximo ±30%.
//  5. Cada remate é golo com probabilidade igual ao seu xG final (sem Poisson por cima).
// Emite eventos (minuto, jogador, posição no campo) para o relato, as estatísticas e o futuro replay 2D.
import { IDX, N_ATR, type IdAtributo } from '../config/atributos.ts';
import { IDX_PAPEL } from '../config/papeis.ts';
import { DETALHADO as D } from '../config/motor.ts';
import { factorCartoes } from './staffJogo.ts';
import { EM_JOGO } from '../config/staffEfeitos.ts';
import { IFM } from '../config/staffOvr.ts';
import { CONTRIBUICAO, SINERGIA_FALSO9 } from '../config/ratings.ts';
import { PAPEIS } from '../config/papeis.ts';
import type { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Lado } from './rapido.ts';
import { COMPOSICAO_DETALHADO, LANCAMENTO_LONGO_MINIMO } from '../config/accoes.ts';
import { valorAccao, escolherMarcador, type CacheAccoes } from './accoes.ts';
import { JUVENTUDE_ONZE } from '../config/juventudeOnze.ts';
import { factorFaltas, desvioConsistencia, factorImportante, factorDeterminacao, factorLideranca, factorComunicacao, probErro, probSocar, factorCriatividade, perdaCriatividade, factorExcentricidade } from './efeitos.ts';
import type { IdAccao } from '../config/accoes.ts';

export type TipoEvento = 'posse' | 'passe' | 'duelo' | 'remate' | 'golo' | 'falta' | 'cartao' | 'penalti' | 'canto' | 'lesao' | 'substituicao' | 'intervalo' | 'fim';

export interface Evento {
  min: number;
  tipo: TipoEvento;
  equipa: 0 | 1;
  jogador?: number;
  /** Outro jogador envolvido (defensor do duelo, assistente, quem entra numa substituição). */
  outro?: number;
  x: number;
  y: number;
  /** Detalhe: tipo de ocasião, xG, resultado do duelo, cor do cartão... */
  info?: string;
  xg?: number;
}

export interface EstatEquipa {
  golos: number;
  remates: number;
  aBaliza: number;
  xg: number;
  posses: number;
  ataques: number;
  progressoesGanhas: number;
  progressoesPerdidas: number;
  ocasioesCriadas: number;
  grandesOcasioes: number;
  /** Remates de jogadores de papéis de médio interior (para o teste do falso 9). */
  rematesInteriores: number;
  /** Bolas perdidas pelo avançado-centro na progressão. */
  perdasDoNove: number;
  faltas: number;
  amarelos: number;
  vermelhos: number;
  cantos: number;
  penaltis: number;
}

export interface ResultadoDetalhado {
  golos: [number, number];
  remates: [number, number];
  xg: [number, number];
  posse: [number, number];
  estat: [EstatEquipa, EstatEquipa];
  eventos: Evento[];
  marcadores: { equipa: 0 | 1; jogador: number; min: number; assist?: number }[];
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const novoEstat = (): EstatEquipa => ({ golos: 0, remates: 0, aBaliza: 0, xg: 0, posses: 0, ataques: 0, progressoesGanhas: 0, progressoesPerdidas: 0, ocasioesCriadas: 0, grandesOcasioes: 0, rematesInteriores: 0, perdasDoNove: 0, faltas: 0, amarelos: 0, vermelhos: 0, cantos: 0, penaltis: 0 });

/** Valores (1–20) de um jogador nas acções do motor. */
interface Actor {
  j: number;
  slot: number;
  papel: number;
  x: number;
  y: number;
  prog: number; // passe, primeiro toque, drible, decisões
  pen: number; // drible, aceleração, agilidade, primeiro toque, movimentação
  press: number; // posicionamento, desarme, antecipação, capacidade de trabalho
  cria: number; // passe, visão, cruzamento, técnica, movimentação
  marc: number; // marcação, posicionamento, concentração, antecipação
  fin: number; // finalização, compostura, movimentação
  rld: number; // remate de longe
  cab: number; // cabeceamento, impulsão, força
  gk: number; // GR: oposição à finalização
  /** Prompt 13: oposição do GR a cada tipo de remate e aos cruzamentos; duelo aéreo a defender. */
  gkLonge: number;
  gkIso: number;
  gkPen: number;
  gkLivre: number;
  gkCruz: number;
  cabDef: number;
  iso: number;
  /** Multiplicador das faltas (agressividade, jogo sujo, desarme). */
  agr: number;
  /** Marcadores: valor nas acções de bola parada. */
  penal: number;
  livre: number;
  canto: number;
  cri: number;
  dec: number;
  con: number;
  soc: number;
  peg: number;
  exc: number;
  com: number;
  // Pesos de escolha para cada acção.
  wProg: number;
  wPress: number;
  wCria: number;
  wMarc: number;
  wFin: number;
  ativo: boolean;
}

const INTERIORES = new Set([IDX_PAPEL.mc_b2b, IDX_PAPEL.mo_che, IDX_PAPEL.mc_cri]);
const F9 = IDX_PAPEL.pl_f9;
const NOVE = new Set([IDX_PAPEL.pl_fin, IDX_PAPEL.pl_f9, IDX_PAPEL.pl_piv, IDX_PAPEL.pl_pre]);

/** Combinação de acções (config/accoes.ts, COMPOSICAO_DETALHADO): soma ponderada dos valores das acções. */
function comp(st: PlayerStore, j: number, c: Readonly<Record<string, number>>, cache?: CacheAccoes): number {
  let s = 0, t = 0;
  for (const [k, p] of Object.entries(c)) {
    const [a, lado] = k.split('.') as [IdAccao, 'at' | 'def'];
    s += p * (cache ? (lado === 'at' ? cache.at(j, a) : cache.def(j, a)) : valorAccao(st, j, a, lado));
    t += p;
  }
  return s / t;
}

function actores(st: PlayerStore, lado: Lado, mod: number, casa: boolean, rng: Rng, importante: boolean, cache?: CacheAccoes): Actor[] {
  const e = lado.escolha;
  const bonus = casa ? D.casa_pontos : 0;
  // Sinergia do falso 9 (interiores rematam mais quando há um falso 9 adequado).
  let sinergia = 0;
  e.onze.papeis.forEach((p, s) => { if (p === F9) sinergia = clamp((st.adequacao(e.onze.jogadores[s], F9) - SINERGIA_FALSO9.adequacao_minima) / (SINERGIA_FALSO9.adequacao_referencia - SINERGIA_FALSO9.adequacao_minima), 0, 1.2); });
  // Liderança do capitão (o maior do onze): todos jogam um pouco acima (ou abaixo).
  const lid = factorLideranca(Math.max(...e.onze.jogadores.map((j) => st.atr[j * N_ATR + IDX.lid])));
  const C = COMPOSICAO_DETALHADO;
  // Onze muito jovem sem líderes experientes (01/01/2027): como no modo rápido (src/match/juventude.ts).
  const pj = -(lado.parcelas.juventude ?? 0) / JUVENTUDE_ONZE.rendimento, jovens = new Set(pj ? lado.jovens : []);
  const grupo = pj ? (lado.parcelas.juventude ?? 0) + rng.normal(0, JUVENTUDE_ONZE.desvio_grupo * pj) : 0;
  return e.onze.jogadores.map((j, s) => {
    const papel = e.onze.papeis[s];
    const l = e.onze.formacao.lugares[s];
    // Consistência (rendimento do dia) e jogos importantes (finais, derbies), por jogador.
    const dia = 1 + grupo + rng.normal(0, desvioConsistencia(st.oculto(j, 'cst')) * (jovens.has(j) ? 1 + JUVENTUDE_ONZE.desvio_jovem * pj : 1)) + (importante ? factorImportante(st.oculto(j, 'jim')) : 0);
    const f = lado.ratings.factores[s] * (1 + mod) * (1 + lid) * dia;
    const c = CONTRIBUICAO[PAPEIS[papel].id] ?? {};
    const v = (x: number) => x * f + bonus;
    const a = (k: IdAccao, ld: 'at' | 'def' = 'at') => (cache ? (ld === 'at' ? cache.at(j, k) : cache.def(j, k)) : valorAccao(st, j, k, ld));
    const interior = INTERIORES.has(papel) ? SINERGIA_FALSO9.finalizacao_interiores * sinergia : 0;
    const x = (k: IdAtributo) => st.atr[j * N_ATR + IDX[k]];
    return {
      j, slot: s, papel, x: l.x, y: l.y,
      prog: v(comp(st, j, C.progressao, cache)),
      pen: v(comp(st, j, C.penetracao, cache)),
      press: v(comp(st, j, C.pressao, cache)),
      cria: v(comp(st, j, C.criacao, cache)),
      marc: v(comp(st, j, C.marcacao, cache)),
      fin: v(a('finalizacao')),
      iso: v(a('isolado')),
      rld: v(a('remate_longe')),
      cab: v(a('aereo')),
      cabDef: v(a('aereo', 'def')),
      gk: v(a('finalizacao', 'def')),
      gkLonge: v(a('remate_longe', 'def')),
      gkIso: v(a('isolado', 'def')),
      gkPen: v(a('penalti', 'def')),
      gkLivre: v(a('livre', 'def')),
      gkCruz: v(a('cruzamento_gr', 'def')),
      agr: factorFaltas(x('agr'), st.oculto(j, 'jsu'), x('des')),
      // Pressão: nos penáltis dos jogos importantes, ±5% (além do peso que já tem na acção).
      penal: v(a('penalti') * (1 + (importante ? factorImportante(st.oculto(j, 'pre')) : 0))),
      livre: v(a('livre')),
      canto: v(a('canto')),
      cri: x('cri'), dec: x('dec'), con: x('con'), soc: x('soc'), peg: x('peg'), exc: x('exc'), com: x('com'),
      wProg: (c.construcao ?? 0) + 0.6 * (c.criacao ?? 0) + 0.05,
      wPress: (c.pressao ?? 0) + 0.4 * (c.transicao ?? 0) + 0.02,
      wCria: (c.criacao ?? 0) + 0.3 * (c.construcao ?? 0) + 0.02,
      wMarc: (c.defesa_area ?? 0) + 0.5 * (c.transicao ?? 0) + 0.02,
      wFin: (c.finalizacao ?? 0) + interior + 0.03,
      ativo: true,
    };
  });
}

function escolher(rng: Rng, as: Actor[], peso: (a: Actor) => number, excluir?: Actor): Actor {
  let s = 0;
  for (const a of as) if (a.ativo && a !== excluir && a.papel !== IDX_PAPEL.gr_cla && a.papel !== IDX_PAPEL.gr_lib) s += peso(a);
  let r = rng.next() * s;
  for (const a of as) if (a.ativo && a !== excluir && a.papel !== IDX_PAPEL.gr_cla && a.papel !== IDX_PAPEL.gr_lib && (r -= peso(a)) < 0) return a;
  return as[as.length - 1];
}

/** Sinergia do falso 9 (0–1,2) de um lado: adequação do jogador no papel de falso 9. */
function sinergiaF9(st: PlayerStore, lado: Lado): number {
  const e = lado.escolha;
  let s = 0;
  e.onze.papeis.forEach((p, k) => { if (p === F9) s = clamp((st.adequacao(e.onze.jogadores[k], F9) - SINERGIA_FALSO9.adequacao_minima) / (SINERGIA_FALSO9.adequacao_referencia - SINERGIA_FALSO9.adequacao_minima), 0, 1.2); });
  return s;
}

/**
 * Centro dos duelos de campo (Prompt 13, Bloco 4): diferença média (ataque − defesa) de cada duelo nos jogadores de campo
 * dos plantéis principais do mundo. Subtrai-se em cada duelo: as bases (base_progressao, base_penetracao, base_criacao)
 * passam a ser a probabilidade de um atacante médio contra um defensor médio, nos dados gerados e nos do FM27 — as escalas
 * das duas fontes não são iguais (no FM27 o atacante médio fica ~1 ponto mais perto do defensor médio). Calcula-se uma
 * vez por época (os atributos mudam devagar); determinístico (só depende do estado do mundo).
 */
const CENTRO = new WeakMap<World, { epoca: number; prog: number; pen: number; cria: number }>();
export function centroDuelos(w: World): { prog: number; pen: number; cria: number } {
  const c = CENTRO.get(w);
  if (c && c.epoca === w.epoca) return c;
  const st = w.jogadores!, cache = w.motor?.cache.accoes(st);
  const m = { prog: 0, press: 0, pen: 0, cria: 0, marc: 0 };
  let n = 0;
  for (let k = 0; k < w.plantel.length; k++) {
    if (w.liga[k] < 0) continue;
    for (const j of w.plantel[k]) {
      if (st.clube[j] !== k || st.posNat[j] === 0) continue;
      m.prog += comp(st, j, COMPOSICAO_DETALHADO.progressao, cache); m.press += comp(st, j, COMPOSICAO_DETALHADO.pressao, cache); m.pen += comp(st, j, COMPOSICAO_DETALHADO.penetracao, cache);
      m.cria += comp(st, j, COMPOSICAO_DETALHADO.criacao, cache); m.marc += comp(st, j, COMPOSICAO_DETALHADO.marcacao, cache);
      n++;
    }
  }
  const r = n ? { epoca: w.epoca, prog: (m.prog - m.press) / n, pen: (m.pen - m.marc) / n, cria: (m.cria - m.marc) / n } : { epoca: w.epoca, prog: 0, pen: 0, cria: 0 };
  CENTRO.set(w, r);
  return r;
}

/** Probabilidade de o atacante ganhar o duelo. */
export function probDuelo(atacante: number, defensor: number): number {
  return 0.5 + D.K * clamp(atacante - defensor, -D.diferenca_max, D.diferenca_max);
}

export function jogoDetalhado(w: World, casa: Lado, fora: Lado, neutro: boolean, rng: Rng, opts: { eventos?: boolean; importante?: boolean } = {}): ResultadoDetalhado {
  const st = w.jogadores!;
  const comEventos = opts.eventos !== false;
  const lados = [casa, fora];
  const nivel = (l: Lado) => (1 + l.mod) * (1 + (l.parcelas.forma_epoca ?? 0)) - 1;
  const cache = w.motor?.cache.accoes(st);
  const centro = centroDuelos(w);
  const imp = !!opts.importante;
  const eq = [actores(st, casa, nivel(casa), !neutro, rng, imp, cache), actores(st, fora, nivel(fora), false, rng, imp, cache)];
  // Determinação média do onze (reacção em desvantagem) e comunicação do GR (erros colectivos).
  const det = lados.map((l) => factorDeterminacao(l.escolha.onze.jogadores.reduce((x, j) => x + st.atr[j * N_ATR + IDX.det], 0) / l.escolha.onze.jogadores.length));
  const comGr = eq.map((e) => factorComunicacao(e[0].com));
  // Especialista de lançamentos longos (acção "lançamento longo" acima do mínimo) de cada equipa.
  const lancV = [0, 0];
  const lanc = eq.map((A, t) => {
    let m: Actor | null = null;
    for (const a of A) { if (a.slot === 0) continue; const v = cache ? cache.at(a.j, 'lancamento_longo') : valorAccao(st, a.j, 'lancamento_longo'); if (v >= LANCAMENTO_LONGO_MINIMO && v > lancV[t]) { lancV[t] = v; m = a; } }
    return m;
  });
  const marcadorDe = (A: Actor[], tipo: 'penaltis' | 'livres' | 'cantos') => {
    const em = A.filter((a) => a.ativo && a.slot > 0);
    const j = escolherMarcador(st, em.map((a) => a.j), tipo, w.motor!.marcadorFixo(lados[A === eq[0] ? 0 : 1].clube, tipo), true, cache);
    return em.find((a) => a.j === j) ?? em[0];
  };
  const est: [EstatEquipa, EstatEquipa] = [novoEstat(), novoEstat()];
  const sin = [sinergiaF9(st, casa), sinergiaF9(st, fora)];
  // Prompt 31: a autoridade do treinador nos cartões; preparação, palestra e análise no termo de equipa; bolas paradas e GR nos remates.
  const eS = (t: number, a: keyof typeof IFM) => lados[t].staff?.e[IFM[a]] ?? 0;
  const fCart = lados.map((_, t) => factorCartoes(eS(t, 'autoridade')));
  const ev: Evento[] = [];
  const marcadores: ResultadoDetalhado['marcadores'] = [];
  const emitir = (e: Evento) => { if (comEventos) ev.push(e); };
  const gr = (t: number) => eq[t][0];
  // Divisão da posse: construção da equipa contra a pressão do adversário (ratings 1–20).
  const posseCasa = clamp(0.5 + (neutro ? 0 : D.posse_casa) + D.k_posse * ((casa.ratings.r.construcao - fora.ratings.r.pressao) - (fora.ratings.r.construcao - casa.ratings.r.pressao)) / 2, 0.3, 0.7);
  const golos: [number, number] = [0, 0];
  const nPosses = D.posses_por_jogo;
  // Ritmo do jogo (partilhado pelas duas equipas): há jogos mais abertos e mais fechados.
  const sr = D.ritmo_jogo_desvio;
  const ritmoJogo = Math.exp(rng.normal(0, sr) - (sr * sr) / 2);
  let subsFeitas = [0, 0];

  for (let k = 0; k < nPosses; k++) {
    const min = Math.min(90, Math.floor((k * 90) / nPosses) + 1);
    if (k === Math.floor(nPosses / 2)) emitir({ min: 45, tipo: 'intervalo', equipa: 0, x: 50, y: 50 });
    // Substituições automáticas do treinador entre os 60 e os 80 minutos (até 3 por equipa no modo detalhado).
    if (min >= 60 && min <= 80 && k % 6 === 0) {
      for (const t of [0, 1] as const) {
        if (subsFeitas[t] >= 3 || !rng.chance(0.25)) continue;
        const banco = lados[t].escolha.banco.filter((b) => !eq[t].some((a) => a.j === b));
        if (!banco.length) continue;
        const sai = eq[t].filter((a) => a.ativo && a.slot > 0)[rng.int(0, 9)];
        if (!sai) continue;
        // Entra o suplente da mesma posição natural; senão, o primeiro de campo (o GR suplente só entra para o GR).
        const entra = banco.find((b) => st.posNat[b] === st.posNat[sai.j]) ?? banco.find((b) => st.posNat[b] !== 0);
        if (entra === undefined) continue;
        subsFeitas[t]++;
        emitir({ min, tipo: 'substituicao', equipa: t, jogador: entra, outro: sai.j, x: 50, y: t ? 100 : 0 });
        sai.j = entra; // o suplente herda o lugar e o papel (valores do titular, simplificação)
      }
    }
    const t: 0 | 1 = rng.next() < posseCasa ? 0 : 1;
    const o: 0 | 1 = t === 0 ? 1 : 0;
    const A = eq[t], B = eq[o];
    // Termo de equipa (ratings do onze, os mesmos do modo rápido): alinha a sensibilidade à diferença de qualidade.
    let termo = (D.peso_forca_equipa * (lados[t].forcaAtaque * (1 + (lados[t].staff?.atq ?? 0)) - lados[o].forcaDefesa * (1 + (lados[o].staff?.def ?? 0)))) / 10;
    // Determinação: a perder, a equipa reage (pontos de atributo em proporção do valor médio do onze).
    if (golos[t] < golos[o]) termo += det[t] * 10;
    const dir = t === 0 ? 1 : -1;
    const X = (x: number) => (t === 0 ? x : 100 - x);
    est[t].posses++;
    // Estado do jogo: quem ganha recua (ataca menos), quem perde arrisca mais.
    const vant = golos[t] - golos[o];
    const fEstado = vant > 0 ? 1 - D.estado_jogo.lider * Math.min(vant, 3) : vant < 0 ? 1 + D.estado_jogo.perdedor * Math.min(-vant, 2) : 1;
    // Jogo já com muitos golos: as duas equipas gerem mais (amortece as goleadas, como no modo rápido).
    const fTotal = Math.max(0.3, 1 - D.amortecimento_golos * Math.max(0, golos[0] + golos[1] - 3))
      // Empatados na última meia hora: os dois treinadores ficam mais cautelosos.
      * (vant === 0 && min >= D.cautela_empate.minuto ? 1 - D.cautela_empate.reducao : 1);
    if (!rng.chance(Math.min(0.98, D.inicio_ataque * fEstado * ritmoJogo * fTotal))) continue;
    est[t].ataques++;
    // 1. Progressão.
    const port = escolher(rng, A, (a) => a.wProg);
    const pres = escolher(rng, B, (a) => a.wPress);
    const pProg = probDuelo(port.prog - centro.prog + termo, pres.press) + (D.base_progressao - 0.5);
    if (rng.next() >= pProg) {
      est[t].progressoesPerdidas++;
      if (NOVE.has(port.papel)) est[t].perdasDoNove++;
      emitir({ min, tipo: 'duelo', equipa: t, jogador: port.j, outro: pres.j, x: X(port.x + 10 * dir * 0), y: port.y, info: 'progressão perdida' });
      // Falta do defensor ao ganhar o duelo?
      if (rng.chance(D.falta_por_duelo * pres.agr)) {
        est[o].faltas++;
        emitir({ min, tipo: 'falta', equipa: o, jogador: pres.j, outro: port.j, x: X(port.x), y: port.y });
        if (rng.chance(D.amarelo_por_falta * fCart[o])) { est[o].amarelos++; emitir({ min, tipo: 'cartao', equipa: o, jogador: pres.j, x: X(port.x), y: port.y, info: 'amarelo' }); }
      }
      // Remate de longe apressado.
      if (rng.chance(D.remate_apos_falha)) rematar('longe', escolher(rng, A, (a) => a.rld * (a.wFin + 0.2)), undefined);
      continue;
    }
    est[t].progressoesGanhas++;
    emitir({ min, tipo: 'passe', equipa: t, jogador: port.j, x: X(55), y: port.y, info: 'progressão' });
    // 1b. Penetração no último terço (drible/velocidade contra marcação/posicionamento).
    const pen = escolher(rng, A, (a) => a.wCria + 0.5 * a.wFin);
    const def = escolher(rng, B, (a) => a.wMarc + 0.3 * a.wPress);
    if (rng.next() >= probDuelo(pen.pen - centro.pen + termo, def.marc) + (D.base_penetracao - 0.5)) {
      emitir({ min, tipo: 'duelo', equipa: t, jogador: pen.j, outro: def.j, x: X(68), y: pen.y, info: 'penetração travada' });
      if (rng.chance(D.remate_apos_falha)) rematar('longe', escolher(rng, A, (a) => a.rld * (a.wFin + 0.2)), undefined);
      continue;
    }
    // 2. Criação.
    const criador = escolher(rng, A, (a) => a.wCria, undefined);
    const marcador = escolher(rng, B, (a) => a.wMarc);
    // Criatividade: o criador tenta mais vezes o imprevisto (mais variância); com decisões baixas perde mais bolas.
    const fc = factorCriatividade(criador.cri);
    const pCria = probDuelo(criador.cria - centro.cria + termo + (fc - 1) * 10 * (rng.next() - 0.5) * 2, marcador.marc) + (D.base_criacao - 0.5) - perdaCriatividade(criador.cri, criador.dec);
    let criou = rng.next() < pCria;
    // Concentração e decisões do marcador (sobretudo nos últimos 15 minutos), com a comunicação do GR: erro que deixa passar.
    if (!criou && rng.chance(probErro(marcador.con, marcador.dec, min) * comGr[o])) {
      criou = true;
      emitir({ min, tipo: 'duelo', equipa: o, jogador: marcador.j, outro: criador.j, x: X(75), y: criador.y, info: 'erro de concentração' });
    }
    // Tabelinha com o falso 9 (se houver um adequado): segunda tentativa de criação.
    if (!criou && sin[t] > 0 && rng.chance(SINERGIA_FALSO9.tabelinha * sin[t])) {
      const nove = A.find((a) => a.papel === F9 && a.ativo)!;
      emitir({ min, tipo: 'passe', equipa: t, jogador: criador.j, outro: nove.j, x: X(72), y: 50, info: 'tabelinha com o falso 9' });
      criou = rng.next() < probDuelo(nove.cria - centro.cria + termo, marcador.marc) + (D.base_criacao - 0.5);
    }
    if (!criou) {
      emitir({ min, tipo: 'duelo', equipa: t, jogador: criador.j, outro: marcador.j, x: X(75), y: criador.y, info: 'criação travada' });
      if (rng.chance(D.falta_por_duelo * marcador.agr)) {
        est[o].faltas++;
        if (rng.chance(D.falta_na_area)) {
          est[t].penaltis++;
          emitir({ min, tipo: 'penalti', equipa: t, jogador: criador.j, outro: marcador.j, x: X(88), y: 50 });
          rematar('penalti', marcadorDe(A, 'penaltis'), undefined);
          continue;
        }
        if (rng.chance(D.amarelo_por_falta * fCart[o])) { est[o].amarelos++; emitir({ min, tipo: 'cartao', equipa: o, jogador: marcador.j, x: X(75), y: criador.y, info: 'amarelo' }); }
        // Livre perigoso.
        if (rng.chance(0.3)) rematar('livre', marcadorDe(A, 'livres'), undefined);
        continue;
      }
      if (rng.chance(D.canto_por_ataque_falhado)) {
        est[t].cantos++;
        emitir({ min, tipo: 'canto', equipa: t, x: X(100), y: rng.chance(0.5) ? 0 : 100 });
        // Canto: o marcador cruza; o GR pode sair (agarrar ou socar); se não, duelo aéreo na área.
        const marc = marcadorDe(A, 'cantos'), g = gr(o);
        const pSai = clamp(0.25 * (1 + (g.gkCruz - marc.canto) / 20) * factorExcentricidade(g.exc), 0.05, 0.6);
        if (rng.chance(pSai)) {
          const soca = rng.chance(probSocar(g.soc, g.peg));
          emitir({ min, tipo: 'duelo', equipa: o, jogador: g.j, outro: marc.j, x: X(96), y: 50, info: soca ? 'GR soca o canto' : 'GR agarra o canto' });
          if (soca && rng.chance(0.3)) rematar('longe', escolher(rng, A, (a) => a.rld * (a.wFin + 0.2)), undefined);
        } else {
          const cab = escolher(rng, A, (a) => a.cab), dfd = escolher(rng, B, (a) => a.cabDef + a.wMarc);
          if (rng.next() < probDuelo(cab.cab + (marc.canto - 10) * 0.3, dfd.cabDef)) rematar('canto', cab, marc);
          else emitir({ min, tipo: 'duelo', equipa: o, jogador: dfd.j, outro: cab.j, x: X(94), y: 50, info: 'corte de cabeça' });
        }
      }
      // Lançamento longo no último terço (só com um especialista acima do mínimo): segue para o duelo aéreo.
      else if (lanc[t] && rng.chance(D.lancamento_longo_por_ataque_falhado)) {
        const cab = escolher(rng, A, (a) => a.cab), dfd = escolher(rng, B, (a) => a.cabDef + a.wMarc);
        emitir({ min, tipo: 'passe', equipa: t, jogador: lanc[t]!.j, outro: cab.j, x: X(85), y: rng.chance(0.5) ? 0 : 100, info: 'lançamento longo' });
        if (rng.next() < probDuelo(cab.cab + (lancV[t] - 10) * 0.3, dfd.cabDef)) rematar('canto', cab, lanc[t]!);
      }
      continue;
    }
    est[t].ocasioesCriadas++;
    // 3. Remate.
    const u = rng.next();
    const tipo = u < D.ocasioes.grande.p ? 'grande' : u < D.ocasioes.grande.p + D.ocasioes.normal.p ? 'normal' : 'longe';
    const remata = tipo === 'longe' ? escolher(rng, A, (a) => a.rld * (a.wFin + 0.3), criador) : escolher(rng, A, (a) => a.wFin, criador);
    rematar(tipo, remata, criador);

    function rematar(tipoR: string, quem: Actor, assist?: Actor) {
      let xg: number;
      let ataque: number;
      let defGr = gr(o).gk;
      if (tipoR === 'penalti') { xg = D.penalti_xg; ataque = quem.penal; defGr = gr(o).gkPen; }
      else if (tipoR === 'canto') { xg = D.xg_canto[0] + rng.next() * (D.xg_canto[1] - D.xg_canto[0]); ataque = quem.cab; defGr = gr(o).gkCruz; }
      else if (tipoR === 'livre') { xg = 0.04 + rng.next() * 0.04; ataque = quem.livre; defGr = gr(o).gkLivre; }
      else {
        const oc = D.ocasioes[tipoR as 'grande' | 'normal' | 'longe'];
        xg = oc.xg[0] + rng.next() * (oc.xg[1] - oc.xg[0]);
        // Grande ocasião = isolado (finalização contra o um-contra-um); de longe, o remate de longe.
        ataque = tipoR === 'longe' ? quem.rld : tipoR === 'grande' ? quem.iso : quem.fin;
        defGr = tipoR === 'longe' ? gr(o).gkLonge : tipoR === 'grande' ? gr(o).gkIso : gr(o).gk;
      }
      // Duelo finalizador contra o guarda-redes: ajuste moderado (±30% no máximo).
      const ajuste = clamp((probDuelo(ataque, defGr) - 0.5) * 2, -1, 1) * D.ajuste_gr_max;
      // Penálti: o duelo marcador × GR mexe na mesma escala do modo rápido (0,012 por ponto).
      xg = tipoR === 'penalti' ? clamp(D.penalti_xg + 0.012 * (ataque - defGr), 0.55, 0.9) : clamp(xg * (1 + ajuste), 0.01, 0.95);
      // Prompt 31: bolas paradas (±10%), GR (±2 p.p. nos penáltis; ±1% das defesas nos outros remates).
      if (tipoR === 'penalti') xg = clamp(xg - EM_JOGO.penalti * eS(o, 'guarda_redes'), 0.5, 0.92);
      else xg *= (tipoR === 'canto' || tipoR === 'livre' ? 1 + EM_JOGO.bolas_paradas * (eS(t, 'bolas_paradas') - eS(o, 'bolas_paradas')) : 1) * (1 - EM_JOGO.defesas * EM_JOGO.defesas_por_golo * eS(o, 'guarda_redes'));
      est[t].remates++;
      est[t].xg += xg;
      if (tipoR === 'grande') est[t].grandesOcasioes++;
      if (INTERIORES.has(quem.papel)) est[t].rematesInteriores++;
      const golo = rng.next() < xg;
      if (golo || rng.chance(0.42)) est[t].aBaliza++;
      emitir({ min, tipo: 'remate', equipa: t, jogador: quem.j, outro: assist?.j, x: X(tipoR === 'longe' ? 72 : 88), y: quem.y, info: tipoR, xg: Math.round(xg * 100) / 100 });
      if (golo) {
        golos[t]++;
        est[t].golos++;
        marcadores.push({ equipa: t, jogador: quem.j, min, assist: assist && tipoR !== 'penalti' ? assist.j : undefined });
        emitir({ min, tipo: 'golo', equipa: t, jogador: quem.j, outro: assist?.j, x: X(97), y: 50, info: tipoR });
      }
    }
  }
  emitir({ min: 90, tipo: 'fim', equipa: 0, x: 50, y: 50 });
  const tp = est[0].posses + est[1].posses;
  return {
    golos, remates: [est[0].remates, est[1].remates], xg: [est[0].xg, est[1].xg],
    posse: [Math.round((100 * est[0].posses) / tp), Math.round((100 * est[1].posses) / tp)], estat: est, eventos: ev, marcadores,
  };
}
