// IA do treinador para o onze (Fase 2, Bloco B): formação, papéis e onze, pesando o estilo
// preferido, o plantel disponível e a adaptabilidade. O adaptável muda de plano quando o
// plantel não serve o estilo; o teimoso insiste e paga (factor de ajuste nos modificadores).
import { IDX_PAPEL, IDX_POS, PAPEIS_DA_POSICAO, FAMILIARIDADE, N_POS } from '../config/papeis.ts';
import { FORMACAO_POR_ID, type Formacao } from '../config/tacticas.ts';
import { TREINADORES as T } from '../config/treinadores.ts';
import { ESTADO } from '../config/estado.ts';
import { CONDICAO as C, GESTAO_PLANTEL as GP } from '../config/condicao.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { factorRecuperacao } from './efeitos.ts';
import { LESOES_STAFF as LS } from '../config/staffEfeitos.ts';
import { escolherBanco } from './criterio.ts';
import type { Rng } from '../core/rng.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Treinador } from '../coaches/store.ts';
import { factorLugar, calcularRatings, type CacheRatings } from './ratings.ts';
import type { Onze } from './ratings.ts';

export interface Plano {
  formacao: Formacao;
  papeis: number[];
  /** Papéis ajustados ao plantel (variante do plano preferido). */
  adaptado?: boolean;
}

export interface EscolhaOnze {
  onze: Onze;
  plano: Plano;
  /** O treinador trocou o plano preferido por outro. */
  mudou: boolean;
  /** Valor do plano escolhido ÷ valor do melhor plano possível (≤ 1): adequação da táctica ao plantel. */
  ajuste: number;
  banco: number[];
}

/** Condição física actual (com a recuperação desde o último jogo). */
/** Dia a partir do qual o jogador recupera: o do último jogo ou, se se lesionou nele, o do regresso (24/12/2026). */
export function inicioRecuperacao(st: PlayerStore, j: number): number {
  const ult = st.ultimoJogo[j];
  return ult && st.lesaoTipo[j] > 0 && st.indisponivelAte[j] - st.lesaoDias[j] === ult ? st.indisponivelAte[j] : ult;
}

export function condicaoActual(st: PlayerStore, j: number, dia: number): number {
  const ult = inicioRecuperacao(st, j);
  const tecto = tectoCondicao(st, j, dia);
  if (!ult) return Math.min(st.condicao[j], tecto);
  // Forma física natural (Prompt 13): recupera mais depressa ou mais devagar.
  // Clube (18/12/2026): fisioterapeuta, preparador físico, departamento médico e intensidade do treino.
  // Moral (24/12/2026): um jogador feliz recupera um pouco melhor.
  const fc = st.recupClube[st.clube[j]] || 1;
  const fm = 1 + C.moral * (st.moral[j] - ESTADO.moral_inicial);
  return Math.min(tecto, Math.max(st.condicao[j], Math.min(100, st.condicao[j] + Math.max(0, dia - ult) * ESTADO.recuperacao_por_dia * factorRecuperacao(st.atr[j * N_ATR + IDX.ffn]) * fc * fm)));
}

/** Fadiga acumulada hoje (24/12/2026): a do último jogo, a descer exponencialmente. */
export function fadigaActual(st: PlayerStore, j: number, dia: number): number {
  const ult = st.ultimoJogo[j], f = st.fadiga?.[j] ?? 0;
  return ult && dia > ult ? f * Math.exp(-(dia - ult) / C.fadiga_tau) : f;
}

/** Ritmo de jogo hoje (24/12/2026): desce depois de `ritmo_folga` dias sem jogar. */
export function ritmoActual(st: PlayerStore, j: number, dia: number): number {
  const ult = inicioRecuperacao(st, j);
  // Sem jogar, o treino segura o ritmo em `ritmo_treino` (só uma lesão o leva abaixo disso).
  return ult ? Math.max(Math.min(st.ritmo[j], C.ritmo_treino), st.ritmo[j] - Math.max(0, dia - ult - C.ritmo_folga) * C.ritmo_perda_dia) : st.ritmo[j];
}

/** Condição máxima possível hoje: a fadiga acumulada e a falta de ritmo não deixam chegar aos 100%. */
export function tectoCondicao(st: PlayerStore, j: number, dia: number): number {
  return 100 - fadigaActual(st, j, dia) * C.fadiga_tecto - Math.max(0, C.ritmo_tecto.abaixo - ritmoActual(st, j, dia)) * C.ritmo_tecto.por_ponto;
}

/** Limiar de rotação (condição abaixo da qual o treinador poupa): um clube que mede bem o esforço poupa mais cedo quem está
 *  em risco (`eCiencia`: efeito da área «Ciência do desporto»). */
export const limiarRotacao = (eCiencia = 0) => T.rotacao.limiar + T.rotacao.neutro + LS.rotacao * eCiencia;

/** Factor de rotação de um jogador com esta condição (1 = sem penalização). */
export const factorRotacao = (cond: number, limiar: number = T.rotacao.limiar) => 1 - Math.min(T.rotacao.maximo, Math.max(0, (limiar - cond) * T.rotacao.por_ponto));

/** Sorteio estável (0–1) de um par de números. */
function hash01(a: number, b: number): number { let h = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export function disponivel(st: PlayerStore, j: number, dia: number): boolean {
  return st.indisponivelAte[j] <= dia && st.suspensao[j] === 0;
}

export function planoDe(formacaoId: string, papeisExtra: Record<number, string> = {}): Plano {
  const f = FORMACAO_POR_ID[formacaoId];
  return { formacao: f, papeis: f.lugares.map((l, s) => IDX_PAPEL[papeisExtra[s] ?? l.papel]) };
}

/** Planos que o treinador considera: o preferido primeiro, depois as alternativas do perfil. */
export function planosDoTreinador(t: Treinador): Plano[] {
  return t.formacoes.map((f, k) => planoDe(f, k === 0 ? t.papeis : {}));
}

const PAPEIS_GR = PAPEIS_DA_POSICAO.GR;
function melhorPapelGR(st: PlayerStore, j: number): number {
  return PAPEIS_GR.reduce((m, r) => (st.adequacao(j, r) > st.adequacao(j, m) ? r : m), PAPEIS_GR[0]);
}

/** Preferência do treinador pela posição natural (19/12/2026): 1 na natural; quase natural e competente valem um pouco
 *  menos; desconfortável é último recurso. */
export function preferenciaPosicao(st: PlayerStore, j: number, pos: number): number {
  if (st.posNat[j] === pos) return 1;
  const f = st.fam[j * N_POS + pos], P = T.posicao;
  return f >= P.quase ? P.f_quase : f >= FAMILIARIDADE.competente ? P.f_competente : T.aversao_desconfortavel;
}

/** Preenche um plano com os melhores jogadores disponíveis (escolha gulosa por lugar). `linhas` guarda o valor dos mesmos
 *  candidatos em cada posição e papel entre planos (só vale com os mesmos candidatos, condições, limiar e pesos). */
export function preencher(st: PlayerStore, candidatos: number[], plano: Plano, dia: number, condicoes?: Float32Array, limiar?: number, pesos?: Float32Array, linhas?: Map<number, Float64Array>): { jogadores: number[]; valor: number } {
  const n = candidatos.length;
  const usados = new Uint8Array(n);
  const jogadores: number[] = new Array(11);
  let valor = 0;
  // Factor de rotação por candidato (condição física), calculado uma vez.
  const rot = new Float32Array(n);
  const naturais = new Int32Array(12);
  for (let k = 0; k < n; k++) {
    const c = condicoes ? condicoes[k] : condicaoActual(st, candidatos[k], dia);
    rot[k] = factorRotacao(c, limiar) * (pesos ? pesos[k] : 1);
    naturais[st.posNat[candidatos[k]]]++;
  }
  // Ordem: guarda-redes, depois os lugares com menos candidatos naturais.
  const lugares = plano.formacao.lugares;
  const ordem = lugares.map((_, s) => s).sort((a, b) => {
    if (lugares[a].pos === 'GR') return -1;
    if (lugares[b].pos === 'GR') return 1;
    return naturais[IDX_POS[lugares[a].pos]] - naturais[IDX_POS[lugares[b].pos]];
  });
  const GR = IDX_POS.GR;
  // Valor de cada candidato em cada lugar (−1: não pode, GR só na baliza).
  const V = lugares.map((l, s) => {
    const pos = IDX_POS[l.pos], papel = plano.papeis[s], querGR = pos === GR, chave = papel * N_POS + pos;
    const feita = linhas?.get(chave);
    if (feita) return feita;
    const v = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const j = candidatos[k];
      if (querGR !== (st.posNat[j] === GR)) { v[k] = -1; continue; }
      // Na baliza o treinador escolhe o melhor guarda-redes, não o mais talhado para o papel; o papel adapta-se depois.
      const pp = querGR ? melhorPapelGR(st, j) : papel;
      v[k] = st.adequacao(j, pp) * factorLugar(st, j, pos, pp) * (querGR ? 1 : rot[k]) * preferenciaPosicao(st, j, pos);
    }
    linhas?.set(chave, v);
    return v;
  });
  const em = new Int32Array(11).fill(-1), fixo = new Uint8Array(11);
  for (const s of ordem) {
    const Vs = V[s];
    let melhor = -1, mv = -1;
    for (let k = 0; k < n; k++) if (!usados[k] && Vs[k] > mv) { mv = Vs[k]; melhor = k; }
    if (melhor < 0) { // sem jogador adequado (plantel curto): qualquer um
      melhor = usados.indexOf(0);
      if (melhor < 0) melhor = 0;
      fixo[s] = 1;
    }
    usados[melhor] = 1;
    em[s] = melhor;
  }
  // Melhoria local (18/12/2026): a escolha gulosa punha um médio criativo na ala e deixava o extremo no banco. Trocas
  // entre lugares, entradas do banco e "este passa para ali e entra um do banco" até não haver ganho.
  // `act[s]`: valor de quem está no lugar s.
  const act = new Float64Array(11);
  for (let s = 0; s < 11; s++) act[s] = fixo[s] ? -1 : V[s][em[s]];
  for (let volta = 0, mudou = true; mudou && volta < 6; volta++) {
    mudou = false;
    for (let a = 0; a < 11; a++) {
      if (fixo[a]) continue;
      const Va = V[a];
      for (let b = a + 1; b < 11; b++) {
        if (fixo[b]) continue;
        const ab = Va[em[b]], ba = V[b][em[a]];
        if (ab < 0 || ba < 0) continue;
        if (ab + ba > act[a] + act[b] + 1e-9) { const t = em[a]; em[a] = em[b]; em[b] = t; act[a] = ab; act[b] = ba; mudou = true; }
      }
      for (let k = 0; k < n; k++) {
        if (usados[k]) continue;
        const ak = Va[k], ea = em[a], aa = act[a];
        if (ak > aa + 1e-9) { usados[ea] = 0; usados[k] = 1; em[a] = k; act[a] = ak; mudou = true; continue; }
        if (ak < 0) continue;
        for (let b = 0; b < 11; b++) {
          if (b === a || fixo[b]) continue;
          const ba = V[b][ea];
          if (ba >= 0 && ba + ak > aa + act[b] + 1e-9) { usados[em[b]] = 0; usados[k] = 1; em[b] = ea; em[a] = k; act[b] = ba; act[a] = ak; mudou = true; break; }
        }
      }
    }
  }
  for (let s = 0; s < 11; s++) { jogadores[s] = candidatos[em[s]]; valor += fixo[s] ? 5 : V[s][em[s]]; }
  return { jogadores, valor };
}

/** Orientações do presidente aceites pelo treinador (18/12/2026; só no clube do utilizador): peso de cada jogador na
 *  escolha e esquema táctico (sempre, ou em parte: entra nas opções com um bónus ao valor do plano). */
export interface OrientacaoOnze { peso?: (j: number) => number; formacao?: string; bonusFormacao?: number;
  /** Importância do jogo (0–1; 24/12/2026): muda o limiar de rotação, dá ritmo aos jovens e testa a 2.ª formação. */
  importancia?: number;
  /** Prompt 31: ciência do desporto do clube (limiar de rotação) e erro de quem avalia o plantel (treinador e adjuntos), com
   *  uma chave estável: um mau avaliador troca jogadores parecidos. */
  ciencia?: number; erro?: number; chave?: number }

export function escolherOnze(st: PlayerStore, plantel: number[], t: Treinador, dia: number, rng: Rng, forcar?: Plano, cache?: CacheRatings, orient?: OrientacaoOnze): EscolhaOnze {
  let cand = plantel.filter((j) => st.clube[j] >= 0 && disponivel(st, j, dia));
  if (cand.length < 11) cand = plantel.filter((j) => st.clube[j] >= 0); // emergência: joga quem houver
  const fo = orient?.formacao && FORMACAO_POR_ID[orient.formacao] ? orient.formacao : undefined;
  const planoOrient = fo ? planoDe(fo, fo === t.formacoes[0] ? t.papeis : {}) : undefined;
  if (!forcar && planoOrient && !orient!.bonusFormacao) forcar = planoOrient;
  // Jogo de baixa importância (24/12/2026): às vezes o treinador testa a 2.ª formação.
  const imp = orient?.importancia, baixa = imp !== undefined && imp < GP.baixa;
  if (baixa && !forcar && t.formacoes.length > 1 && rng.next() < GP.formacao_teste) forcar = planoDe(t.formacoes[1]);
  const planos = forcar ? [forcar] : planosDoTreinador(t);
  if (!forcar && planoOrient && !planos.some((p) => p.formacao.id === fo)) planos.push(planoOrient);
  const condicoes = Float32Array.from(cand, (j) => condicaoActual(st, j, dia));
  // Gestão do plantel (24/12/2026): nos jogos menos importantes o treinador poupa mais cedo (limiar mais alto), dá ritmo
  // aos jovens e a quem joga pouco e às vezes testa a 2.ª formação; nos decisivos joga com os melhores mesmo cansados.
  const limiar = limiarRotacao(orient?.ciencia) + (imp === undefined ? 0 : (GP.referencia - imp) * GP.limiar_por_importancia);
  const erro = orient?.erro ?? 0;
  const pesos = orient?.peso || erro || imp !== undefined ? Float32Array.from(cand, (j) => (orient?.peso ? orient.peso(j) : 1) * (erro ? 1 + erro * (2 * hash01(j, orient!.chave ?? 0) - 1) : 1)
    * (baixa && (st.idade(j, dia) <= GP.idade_jovem || ritmoActual(st, j, dia) < GP.ritmo_baixo) ? 1 + GP.bonus_ritmo : 1)
    * (imp !== undefined ? 1 - GP.poupar * (1 - imp) ** 2 * Math.min(1, fadigaActual(st, j, dia) / GP.fadiga_ref) : 1)) : undefined;
  // Cada plano é preenchido com os melhores jogadores e avaliado pela força da equipa (ratings do onze, em cache).
  const linhas = new Map<number, Float64Array>();
  const avaliar = (p0: Plano, jogadores?: number[]) => {
    const js = jogadores ?? preencher(st, cand, p0, dia, condicoes, limiar, pesos, linhas).jogadores;
    // O guarda-redes joga no seu melhor papel (16/12/2026): o treinador escolhe o melhor e adapta-lhe o papel.
    const s = p0.formacao.lugares.findIndex((l) => l.pos === 'GR'), rg = s >= 0 ? melhorPapelGR(st, js[s]) : -1;
    const p = rg < 0 || rg === p0.papeis[s] ? p0 : { ...p0, papeis: p0.papeis.map((x, i) => (i === s ? rg : x)) };
    const onze = { formacao: p.formacao, papeis: p.papeis, jogadores: js, instrucoes: t.instrucoes };
    const r = cache ? cache.obter(t.clube, st, onze) : calcularRatings(st, onze);
    return { p, jogadores: js, valor: r.forcaAtaque + r.forcaDefesa };
  };
  const avaliados = planos.map((p) => avaliar(p));
  // Esquema orientado aceite em parte: o treinador considera-o com um bónus.
  if (!forcar && fo && orient?.bonusFormacao) for (const a of avaliados) if (a.p.formacao.id === fo) a.valor *= 1 + orient.bonusFormacao;
  // Variante do plano preferido com os papéis ajustados aos jogadores escolhidos (ex.: finalizador em vez de falso 9).
  if (!forcar) {
    const pref0 = avaliados[0];
    const papeis = pref0.p.papeis.map((papel, s) => {
      const pos = pref0.p.formacao.lugares[s].pos;
      const j = pref0.jogadores[s];
      return PAPEIS_DA_POSICAO[pos].reduce((m, r) => (st.adequacao(j, r) > st.adequacao(j, m) ? r : m), papel);
    });
    if (papeis.some((r, s) => r !== pref0.p.papeis[s])) avaliados.push(avaliar({ formacao: pref0.p.formacao, papeis, adaptado: true }, pref0.jogadores));
  }
  const pref = avaliados[0];
  const melhor = avaliados.reduce((a, b) => (b.valor > a.valor ? b : a));
  let escolhido = pref;
  let mudou = false;
  if (melhor !== pref && melhor.valor > pref.valor * (1 + T.limiar_mudanca)) {
    const p = Math.pow(t.atributos.adaptabilidade / 20, T.expoente_adaptabilidade);
    if (rng.next() < p) { escolhido = melhor; mudou = true; }
  }
  const usados = new Set(escolhido.jogadores);
  const banco = escolherBanco(st, cand.filter((j) => !usados.has(j)), Math.min(...escolhido.jogadores.map((j) => st.ovrNat(j))), dia);
  return {
    onze: { formacao: escolhido.p.formacao, papeis: escolhido.p.papeis, jogadores: escolhido.jogadores, instrucoes: t.instrucoes },
    plano: escolhido.p, mudou, ajuste: escolhido.valor / melhor.valor, banco,
  };
}
