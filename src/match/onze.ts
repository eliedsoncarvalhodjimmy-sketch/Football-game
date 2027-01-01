// IA do treinador para o onze (Fase 2, Bloco B): formação, papéis e onze, pesando o estilo
// preferido, o plantel disponível e a adaptabilidade. O adaptável muda de plano quando o
// plantel não serve o estilo; o teimoso insiste e paga (factor de ajuste nos modificadores).
import { IDX_PAPEL, IDX_POS, PAPEIS_DA_POSICAO, FAMILIARIDADE, N_POS, POSICOES as POS_NOMES } from '../config/papeis.ts';
import { FORMACAO_POR_ID, type Formacao } from '../config/tacticas.ts';
import { TREINADORES as T } from '../config/treinadores.ts';
import { ROTACAO as Q, TENDENCIA } from '../config/rotacao.ts';
import { FADIGA, LEITURA } from '../config/cargaFisica.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { cargaEm, cargaMuscular, desgasteJogo, diasDescanso, efeitoCarga, efeitoFusos, fadigaJogo, fraccaoRecuperacao, limiteMinutos, zonaRecaida, type Carga, type ViagemDia } from './carga.ts';
import { ORIENTACOES } from '../config/balneario.ts';
import { BANCO } from '../config/criterioTreinador.ts';
import { VIAGENS } from '../config/viagens.ts';
import { escolherBanco } from './criterio.ts';
import type { Rng } from '../core/rng.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Treinador } from '../coaches/store.ts';
import { TAB_FAM, factorLugar, calcularRatings, pontuacoes, type CacheRatings, type MemoPontuacao } from './ratings.ts';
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
  /** Suplentes que o treinador se comprometeu a pôr em campo (pedidos do presidente; 30/12/2026). */
  entram?: number[];
  /** Força do onze escolhido: ataque + defesa. */
  valor?: number;
  /** Titulares habituais que descansaram por ordem do presidente. */
  descansam?: number[];
}

/** Sorteio estável (0–1) de um par de números. */
function hash01(a: number, b: number): number { let h = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

export function disponivel(st: PlayerStore, j: number, dia: number): boolean {
  // Prompt 32: também não está quem anda pela selecção, de férias depois de um torneio ou já jogou hoje noutro escalão.
  return st.indisponivelAte[j] <= dia && st.suspensao[j] === 0 && st.selecaoAte[j] < dia && st.feriasAte[j] <= dia && st.esforco[j] !== dia;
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

/** O máximo que se ganha passando o candidato `e`, que está no lugar `a`, para outro lugar. */
function ganhoTroca(V: readonly Float64Array[], act: Float64Array, fixo: Uint8Array, a: number, e: number): number {
  let g = -Infinity;
  for (let b = 0; b < 11; b++) if (b !== a && !fixo[b]) { const v = V[b][e]; if (v >= 0 && v - act[b] > g) g = v - act[b]; }
  return g;
}

/** Listas de trabalho de uma escolha do onze, reaproveitadas entre escolhas (milhares por semana): `escolherOnze` devolve-as todas no fim. */
const LISTAS: Float64Array[] = [];
let emUso = 0;
function listaTrabalho(n: number): Float64Array {
  let l = LISTAS[emUso];
  if (!l || l.length < n) l = LISTAS[emUso] = new Float64Array(Math.max(n, 128));
  emUso++;
  return l;
}

/** Preenche um plano com os melhores jogadores disponíveis, em conjunto (escolha por lugar e depois trocas até não haver ganho). `pesos`: o
 *  que cada um vale hoje (rendimento previsto − custo + minutos; 1 = neutro) e `pesosGR` o mesmo para os guarda-redes. `linhas` guarda o valor
 *  dos mesmos candidatos em cada posição e papel entre planos (só vale com os mesmos candidatos e pesos); `base`, o mesmo antes dos pesos. */
export function preencher(st: PlayerStore, candidatos: number[], plano: Plano, pesos?: Float32Array, pesosGR?: Float32Array, linhas?: Map<number, Float64Array>, base?: Map<number, Float64Array>, porOvr = false): { jogadores: number[]; valor: number } {
  const n = candidatos.length;
  const usados = new Uint8Array(n);
  const jogadores: number[] = new Array(11);
  let valor = 0;
  const naturais = new Int32Array(12);
  for (let k = 0; k < n; k++) naturais[st.posNat[candidatos[k]]]++;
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
    // O valor sem pesos (guardado em `base`) não muda com o que cada um vale hoje: serve às várias tentativas do mesmo onze.
    const v = base ? listaTrabalho(n) : new Float64Array(n), pp0 = querGR ? pesosGR : pesos;
    let b = base?.get(chave);
    if (!b) {
      b = base ? listaTrabalho(2 * n) : new Float64Array(2 * n);
      for (let k = 0; k < n; k++) {
        const j = candidatos[k];
        if (querGR !== (st.posNat[j] === GR)) { b[2 * k + 1] = -1; continue; }
        // Na baliza o treinador escolhe o melhor guarda-redes, não o mais talhado para o papel; o papel adapta-se depois.
        const pp = querGR ? melhorPapelGR(st, j) : papel;
        b[2 * k] = porOvr ? st.ovrPos(j, pos) * TAB_FAM[st.fam[j * N_POS + pos]] : st.adequacao(j, pp) * factorLugar(st, j, pos, pp); b[2 * k + 1] = preferenciaPosicao(st, j, pos);
      }
      base?.set(chave, b);
    }
    for (let k = 0; k < n; k++) v[k] = b[2 * k + 1] < 0 ? -1 : b[2 * k] * (pp0 ? pp0[k] : 1) * b[2 * k + 1];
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
      // O máximo que se ganha passando quem está em `a` para outro lugar: quem do banco nem assim compensa não se experimenta.
      let g = ganhoTroca(V, act, fixo, a, em[a]);
      for (let k = 0; k < n; k++) {
        if (usados[k]) continue;
        const ak = Va[k], ea = em[a], aa = act[a];
        if (ak > aa + 1e-9) { usados[ea] = 0; usados[k] = 1; em[a] = k; act[a] = ak; mudou = true; g = ganhoTroca(V, act, fixo, a, k); continue; }
        if (ak < 0 || ak + g < aa) continue;
        for (let b = 0; b < 11; b++) {
          if (b === a || fixo[b]) continue;
          const ba = V[b][ea];
          if (ba >= 0 && ba + ak > aa + act[b] + 1e-9) { usados[em[b]] = 0; usados[k] = 1; em[b] = ea; em[a] = k; act[b] = ba; act[a] = ak; mudou = true; g = ganhoTroca(V, act, fixo, a, k); break; }
        }
      }
    }
  }
  for (let s = 0; s < 11; s++) { jogadores[s] = candidatos[em[s]]; valor += fixo[s] ? 5 : V[s][em[s]]; }
  return { jogadores, valor };
}

/** Um jogo que vem a seguir (dia e importância 0–1). */
export interface ProximoJogo { dia: number; imp: number }

/** O que orienta a escolha do onze: orientações do presidente aceites pelo treinador (18/12/2026; só no clube do utilizador: peso de cada
 *  jogador e esquema, sempre ou com um bónus), critério do treinador, e o contexto do jogo (Prompt 32). */
export interface OrientacaoOnze { peso?: (j: number) => number;
  /** Pedidos aceites de utilizar mais alguém ou os jovens: quem joga de início, vai ao banco e entra, entre os disponíveis. */
  apostar?: (cand: readonly number[], imp: number) => { titulares: number[]; banco: number[]; entram: number[] } | null;
  formacao?: string; bonusFormacao?: number;
  /** Ordens do presidente (01/01/2027): o melhor onze por OVR (sem rotação nem critério; `pesoOrdem`: só quem ele pediu para poupar), ou
   *  quem descansa e quem continua do onze habitual. */
  maisForte?: boolean; pesoOrdem?: (j: number) => number;
  rodar?: (cand: readonly number[], imp: number, certos: readonly number[]) => { descansam: number[]; mantem: number[] };
  /** Importância do jogo (0–1), jogos que se seguem, tendência do treinador para rodar (0–100), jogo de taça e viagem de ida distante. */
  importancia?: number; proximos?: readonly ProximoJogo[]; tendencia?: number; taca?: boolean; ida?: ViagemDia | null;
  /** Limite de minutos pedido pelo presidente para um jogador (90 = nenhum). */
  limite?: (j: number) => number;
  /** Prompt 31: ciência do desporto do clube (com pouca, o treinador vê a condição com erro) e erro de quem avalia o plantel (treinador e
   *  adjuntos), com uma chave estável: um mau avaliador troca jogadores parecidos. */
  ciencia?: number; erro?: number; chave?: number;
  /** Só interessa a força do onze: não escolhe o banco. */
  semBanco?: boolean }

/** Tendência do treinador para rodar (0–100; Prompt 32, 4.3): adaptabilidade, gestão de pessoas, trabalho com jovens e estilo, com uma
 *  variação própria e estável. */
export function tendenciaRodar(t: Treinador, extra = 0): number {
  const T1 = TENDENCIA, a = t.atributos;
  let h = 0;
  for (let k = 0; k < t.id.length; k++) h = (Math.imul(h, 31) + t.id.charCodeAt(k)) | 0;
  const v = T1.base + T1.adaptabilidade * (a.adaptabilidade - 10) + T1.gestao * (a.gestao - 10) + T1.jovens * (a.desenvolvimento - 10) + (T1.estilo[t.perfil] ?? 0) + T1.ruido * (2 * hash01(h, 77) - 1) + extra;
  return Math.max(0, Math.min(100, v));
}

/** O que o treinador pesa em cada candidato: `ef` rendimento previsto hoje (fracção ≤ 0, com a condição que ele vê), `custo` de o usar,
 *  `minutos` que lhe convém dar, `vermelho` = condição abaixo de 75 ou risco vermelho, `criterio` = forma, moral, promessas e orientações. */
export interface PesoCandidato { ef: number; custo: number; minutos: number; vermelho: boolean; criterio: number }

const xa: Carga = { c: 0, f: 0, r: 0 }, xSem: Carga = { c: 0, f: 0, r: 0 }, xCom: Carga = { c: 0, f: 0, r: 0 };
export function pesarCandidato(st: PlayerStore, j: number, dia: number, o: OrientacaoOnze): PesoCandidato {
  const imp = o.importancia ?? 0.7, x = cargaEm(st, j, dia, o.ida, xa), M = Q.minutos;
  let criterio = o.peso ? o.peso(j) : 1;
  if (o.erro) criterio *= 1 + o.erro * (2 * hash01(j, o.chave ?? 0) - 1);
  const c0 = x.c;
  // Ciência do desporto fraca: o treinador vê a condição com erro.
  if ((o.ciencia ?? 0) < 0) x.c = Math.max(0, Math.min(100, x.c + Q.erro_condicao * -o.ciencia! * (2 * hash01(j, dia) - 1)));
  const recaida = zonaRecaida(st, j, dia), risco = cargaMuscular(x, diasDescanso(st, j, dia), recaida);
  let ef = efeitoCarga(x, efeitoFusos(Math.max(st.jetAte[j], o.ida?.jetAte ?? 0), dia));
  // Chegou de uma viagem distante há menos de 48 horas: raramente é titular.
  if (st.chegada[j] > 0 && dia - st.chegada[j] < VIAGENS.chegada.dias && dia >= st.chegada[j]) ef -= 1 - VIAGENS.chegada.peso;
  // Custo: o que perde nos jogos que se seguem se jogar hoje, mais o risco de lesão, pesado pela importância deles face à de hoje.
  let custo = 0;
  if (o.proximos?.length) {
    const pos = POS_NOMES[st.posNat[j]], dg = desgasteJogo(st, j, pos, 85, 1, x.r), fg = fadigaJogo(pos, 85, diasDescanso(st, j, dia));
    const rr = fraccaoRecuperacao(st.atr[j * N_ATR + IDX.ffn], st.idade(j, dia), x.f), c = x.c, f = x.f, r = x.r;
    for (const p of o.proximos) {
      const g = p.dia - dia, q = (1 - rr) ** g, z = (1 - FADIGA.desce_dia) ** g;
      xSem.c = 100 - (100 - c) * q; xSem.f = f * z; xSem.r = r;
      xCom.c = 100 - (100 - c + dg) * q; xCom.f = (f + fg) * z; xCom.r = r;
      custo += Math.min(Q.peso_max, p.imp / Math.max(0.2, imp)) * (efeitoCarga(xSem) - efeitoCarga(xCom) + Q.risco * (cargaMuscular(xCom, g, recaida) - 1));
    }
    const T1 = Q.tendencia;
    custo *= Q.escala * (T1.minimo + ((T1.maximo - T1.minimo) * (o.tendencia ?? 50)) / 100);
    x.c = c; x.f = f; x.r = r;
  }
  // Necessidade de minutos: ritmo por ganhar, jovens e suplentes em baixo, mais nos jogos pouco importantes.
  const folga = 1 - imp + M.base;
  let minutos = 0;
  if (x.r < M.ritmo) minutos += M.bonus_ritmo * folga * Math.min(1, (M.ritmo - x.r) / M.ritmo_amplitude);
  if (st.idade(j, dia) < M.idade_jovem + 1) minutos += M.bonus_jovem * folga;
  if (st.moral[j] <= M.moral) minutos += M.bonus_moral * folga;
  const lim = Math.min(limiteMinutos(st, j), o.limite?.(j) ?? 90);
  if (lim <= Q.regresso.minutos) custo += 1 - Q.regresso.peso;
  return { ef, custo, minutos, vermelho: x.c < Q.condicao_minima || risco >= LEITURA.risco_vermelho || c0 < Q.condicao_minima - Q.erro_condicao, criterio };
}
const pesoDe = (p: PesoCandidato, imp: number) => Math.max(0.05, p.criterio * (1 + p.ef) * (1 - Math.min(0.6, p.custo) + p.minutos) * (p.vermelho && imp <= Q.sempre ? Q.peso_vermelho : 1));

/** Os cinco do eixo central de um onze: guarda-redes, os dois centrais, o melhor médio e o ponta-de-lança. */
export function eixoCentral(st: PlayerStore, plano: Plano, jogadores: readonly number[]): number[] {
  const l = plano.formacao.lugares, de = (ps: string[]) => jogadores.filter((_, s) => ps.includes(l[s].pos)).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  return [...de(['GR']).slice(0, 1), ...de(['DC']).slice(0, 2), ...de(['MDC', 'MC', 'MO']).slice(0, 1), ...de(['PL']).slice(0, 1)];
}

export function escolherOnze(st: PlayerStore, plantel: number[], t: Treinador, dia: number, rng: Rng, forcar?: Plano, cache?: CacheRatings, orient: OrientacaoOnze = {}): EscolhaOnze {
  let cand = plantel.filter((j) => st.clube[j] >= 0 && disponivel(st, j, dia));
  if (cand.length < 11) cand = plantel.filter((j) => st.clube[j] >= 0); // emergência: joga quem houver
  const fo = orient.formacao && FORMACAO_POR_ID[orient.formacao] ? orient.formacao : undefined;
  const planoOrient = fo ? planoDe(fo, fo === t.formacoes[0] ? t.papeis : {}) : undefined;
  if (!forcar && planoOrient && !orient.bonusFormacao) forcar = planoOrient;
  // Jogo de baixa importância (24/12/2026): às vezes o treinador testa a 2.ª formação.
  const imp = orient.importancia ?? 0.7, forte = !!orient.maisForte;
  if (!forte && !orient.rodar && orient.importancia !== undefined && imp < Q.baixa && !forcar && t.formacoes.length > 1 && rng.next() < Q.formacao_teste) forcar = planoDe(t.formacoes[1]);
  let ap = orient.apostar?.(cand, imp) ?? null;
  // Com a ordem de jogar a equipa mais forte, quem foi pedido ou é da academia não tira o lugar a ninguém: entra do banco.
  if (forte && ap) ap = { titulares: [], banco: [...ap.titulares, ...ap.banco], entram: [...ap.titulares, ...ap.entram].slice(0, ORIENTACOES.aposta.max_entram) };
  const rod = orient.rodar?.(cand, imp, ap?.titulares ?? []), certo = new Set(ap?.titulares);
  const planos = forcar ? [forcar] : planosDoTreinador(t);
  if (!forcar && planoOrient && !planos.some((p) => p.formacao.id === fo)) planos.push(planoOrient);
  // Prompt 32, 4.2: rendimento previsto hoje − custo de o usar + necessidade de minutos.
  const tend = orient.tendencia ?? tendenciaRodar(t), o = { ...orient, tendencia: tend };
  const pc = cand.map((j) => pesarCandidato(st, j, dia, o)), pesos = Float32Array.from(pc, (p, k) => (forte ? (orient.pesoOrdem?.(cand[k]) ?? 1) * (limiteMinutos(st, cand[k]) <= Q.regresso.minutos ? Q.regresso.peso : 1) : pesoDe(p, imp)));
  const pesosGR = forte || rod ? pesosGuardaRedes(st, cand, 1, tend, false, new Set([...certo, ...(rod?.mantem ?? [])])) : pesosGuardaRedes(st, cand, imp, tend, !!orient.taca, certo);
  if (rod) cand.forEach((j, k) => { if (rod.descansam.includes(j)) pesos[k] *= 1e-3; else if (rod.mantem.includes(j)) pesos[k] = Math.max(1, pesos[k]) * ORIENTACOES.ordem.rodar.mantem; });
  if (certo.size) cand.forEach((j, k) => { if (certo.has(j)) pesos[k] = Math.max(1, pesos[k]) * ORIENTACOES.aposta.forca; });
  // Cada plano é preenchido com os melhores jogadores e avaliado pela força da equipa (ratings do onze, em cache).
  const memo: MemoPontuacao = new Map(), listas0 = emUso, pontos0 = pontuacoes.marca(), linhas = new Map<number, Float64Array>(), base0 = new Map<number, Float64Array>();
  const avaliar = (p0: Plano, jogadores?: number[]) => {
    const js = jogadores ?? preencher(st, cand, p0, pesos, pesosGR, linhas, base0, forte).jogadores;
    // O guarda-redes joga no seu melhor papel (16/12/2026): o treinador escolhe o melhor e adapta-lhe o papel.
    const s = p0.formacao.lugares.findIndex((l) => l.pos === 'GR'), rg = s >= 0 ? melhorPapelGR(st, js[s]) : -1;
    const p = rg < 0 || rg === p0.papeis[s] ? p0 : { ...p0, papeis: p0.papeis.map((x, i) => (i === s ? rg : x)) };
    const onze = { formacao: p.formacao, papeis: p.papeis, jogadores: js, instrucoes: t.instrucoes };
    const r = cache ? cache.obter(t.clube, st, onze, memo) : calcularRatings(st, onze, memo);
    return { p, jogadores: js, valor: r.forcaAtaque + r.forcaDefesa };
  };
  const avaliados = planos.map((p) => avaliar(p));
  // Esquema orientado aceite em parte: o treinador considera-o com um bónus.
  if (!forcar && fo && orient.bonusFormacao) for (const a of avaliados) if (a.p.formacao.id === fo) a.valor *= 1 + orient.bonusFormacao;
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
  // Equipa mais forte: dos esquemas do treinador, aquele em que os onze somam mais OVR (com os papéis que mais rendem).
  if (forte) {
    const soma = (a: (typeof avaliados)[number]) => a.jogadores.reduce((s, j, k) => { const p = IDX_POS[a.p.formacao.lugares[k].pos]; return s + st.ovrPos(j, p) * TAB_FAM[st.fam[j * N_POS + p]]; }, 0);
    escolhido = avaliados.reduce((a, b) => { const d = soma(b) - soma(a); return d > 1e-6 || (d > -1e-6 && b.valor > a.valor) ? b : a; });
    mudou = escolhido !== pref;
  }
  const ajuste = escolhido.valor / melhor.valor;
  // Fora dos jogos menores: alterações ao onze-tipo com limite e pelo menos 3 dos 5 do eixo central.
  if (!forte && !rod && imp > Q.importante && pc.some((p) => p.custo > 0.02 || p.vermelho)) {
    // Quem está abaixo dos mínimos não conta como onze-tipo; os outros voltam aos poucos ao peso sem custos.
    const base = Float32Array.from(pc, (p) => p.criterio * (p.vermelho && imp <= Q.sempre ? Q.peso_vermelho : 1)).map((x, k) => (certo.has(cand[k]) ? pesos[k] : x)), tipo = preencher(st, cand, escolhido.p, base, undefined, undefined, base0).jogadores, eixo = eixoCentral(st, escolhido.p, tipo);
    const demais = (js: readonly number[]) => tipo.filter((j) => !js.includes(j)).length > Q.max_alteracoes || eixo.filter((j) => js.includes(j)).length < Math.min(Q.eixo_minimo, eixo.length);
    let js = escolhido.jogadores;
    for (let k = 1; k <= 4 && demais(js); k++) js = preencher(st, cand, escolhido.p, pesos.map((x, i) => x + ((base[i] - x) * k) / 4), pesosGR, undefined, base0).jogadores;
    if (js !== escolhido.jogadores) escolhido = avaliar(escolhido.p, js);
  }
  emUso = listas0; pontuacoes.libertar(pontos0);
  const usados = new Set(escolhido.jogadores);
  // Quem descansa só vai ao banco se faltar gente.
  let livres = cand.filter((j) => !usados.has(j));
  if (rod) { const sem = livres.filter((j) => !rod.descansam.includes(j)), dos = livres.filter((j) => rod.descansam.includes(j)).sort((a, b) => st.ovrNat(a) - st.ovrNat(b) || a - b); livres = [...sem, ...dos.slice(0, Math.max(0, BANCO.lugares - sem.length))]; }
  const banco = orient.semBanco ? [] : escolherBanco(st, livres, Math.min(...escolhido.jogadores.map((j) => st.ovrNat(j))), dia, ap?.banco);
  return {
    ...(ap?.entram.length ? { entram: ap.entram.filter((j) => banco.includes(j)) } : {}),
    onze: { formacao: escolhido.p.formacao, papeis: escolhido.p.papeis, jogadores: escolhido.jogadores, instrucoes: t.instrucoes },
    plano: escolhido.p, mudou, ajuste, banco, valor: escolhido.valor, ...(rod ? { descansam: rod.descansam.filter((j) => !usados.has(j)) } : {}),
  };
}

/** Guarda-redes: rodam por taça e estatuto, quase nunca por cansaço. Nas primeiras rondas da taça, o n.º 2 joga se o treinador costuma rodar
 *  e ele não for muito pior. */
function pesosGuardaRedes(st: PlayerStore, cand: readonly number[], imp: number, tend: number, taca: boolean, certo: ReadonlySet<number>): Float32Array | undefined {
  const G = Q.gr;
  if (certo.size && cand.some((j) => certo.has(j) && st.posNat[j] === IDX_POS.GR)) return Float32Array.from(cand, (j) => (certo.has(j) ? ORIENTACOES.aposta.forca : 1));
  if (!taca || imp >= G.importancia || tend < G.tendencia) return undefined;
  const gr = cand.map((_, k) => k).filter((k) => st.posNat[cand[k]] === IDX_POS.GR).sort((a, b) => st.ovrNat(cand[b]) - st.ovrNat(cand[a]) || a - b);
  if (gr.length < 2 || st.ovrNat(cand[gr[0]]) - st.ovrNat(cand[gr[1]]) > G.diferenca) return undefined;
  const p = new Float32Array(cand.length).fill(1);
  p[gr[0]] = G.peso;
  return p;
}
