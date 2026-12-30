// Carga física dos jogadores (Prompt 32): condição, fadiga acumulada e ritmo de jogo. O estado guarda-se com a data; o valor de um
// dia calcula-se quando é preciso (ninguém percorre os jogadores todos os dias). A mesma função serve o modo rápido, o detalhado e o 2D.
import { DESGASTE as D, RECUPERACAO as R, FADIGA as F, RITMO as T, CARGA_INICIAL, SEMANA_TREINO, EFEITO_CARGA as E, LESOES_CARGA as L, type Tabela, type TipoDia } from '../config/cargaFisica.ts';
import { ESCOLHAS_TREINO, type IntensidadeTreino } from '../config/condicao.ts';
import { VIAGENS as V } from '../config/viagens.ts';
import { CALENDARIO } from '../config/calendario.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { baseDias } from '../engine/calendar/datas.ts';
import { POSICOES } from '../config/papeis.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Instrucoes } from '../config/tacticas.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Interpolação numa tabela crescente. */
export function interpolar(t: Tabela, x: number): number {
  if (x <= t[0][0]) return t[0][1];
  for (let k = 1; k < t.length; k++) if (x <= t[k][0]) { const p = t[k - 1], q = t[k], a = p[0], va = p[1]; return va + ((q[1] - va) * (x - a)) / (q[0] - a); }
  return t[t.length - 1][1];
}

// ---------------------------------------------------------------- calendário: férias e pré-época
const inicios = new Map<number, number>();
/** Dia da 1.ª jornada da época que começa no ano `ano` (calendário único). */
export function inicioLiga(ano: number): number {
  let d = inicios.get(ano);
  if (d === undefined) inicios.set(ano, (d = baseDias(ano) + 7 * CALENDARIO.modelos.ago_mai.primeira_semana + 5));
  return d;
}
/** 1.ª jornada mais próxima à frente (ou a de hoje). */
function proximaLiga(dia: number): number { const ano = Math.floor(1970 + dia / 365.2425), a = inicioLiga(ano); return dia <= a ? a : inicioLiga(ano + 1); }

// ---------------------------------------------------------------- estado de um dia
export interface Carga { c: number; f: number; r: number }
/** Uma viagem feita num dia: recuperação nesse dia (×), fadiga (+), dia a partir do qual já não há fusos por adaptar, quilómetros. */
export interface ViagemDia { dia: number; recuperacao: number; fadiga: number; jetAte: number; km: number }

export const nomeTreino = (codigo: number): IntensidadeTreino => (codigo > 0 && codigo < ESCOLHAS_TREINO.length ? (ESCOLHAS_TREINO[codigo] as IntensidadeTreino) : 'normal');

/** Fracção recuperada num dia de treino leve, sem viagens nem staff (2.2), com esta fadiga. */
export function fraccaoRecuperacao(ffn: number, idade: number, fadiga: number): number {
  return clamp(R.base + R.fisico.por_ponto * (ffn - R.fisico.neutro) - R.idade.por_ano * Math.max(0, idade - R.idade.acima) + (idade < R.jovem.ate + 1 ? R.jovem.bonus : 0) - R.fadiga.por_ponto * Math.max(0, fadiga - R.fadiga.acima), R.limites[0], R.limites[1]);
}

/** Semana de treino por código: o que se recupera em cada dia (×) e que dias são fortes (0 = segunda depois do jogo). */
const DIAS_TREINO = ESCOLHAS_TREINO.map((_, k) => { const s = SEMANA_TREINO[nomeTreino(k)]; return { rec: s.map((t) => R.dia[t]), forte: s.map((t) => t === 'forte') }; });

/** Estado do jogador no dia `dia` (antes de qualquer jogo desse dia). `ida`: viagem ainda não guardada (a do jogo que se prepara). Só leitura. */
export function cargaEm(st: PlayerStore, j: number, dia: number, ida?: ViagemDia | null, sai: Carga = { c: 0, f: 0, r: 0 }): Carga {
  let c = st.condicao[j], f = st.fadiga[j], r = st.ritmo[j];
  const d0 = st.diaCarga[j];
  if (d0 > 0 && dia > d0) {
    const cl = st.clube[j], ffn = st.atr[j * N_ATR + IDX.ffn], idade = (d0 - st.nasc[j]) / 365.25;
    const staff = cl >= 0 ? st.recupClube[cl] || 1 : 1, semana = DIAS_TREINO[cl >= 0 ? st.treinoClube[cl] ?? 0 : 0] ?? DIAS_TREINO[0];
    const ult = st.esforco[j], lesao = st.indisponivelAte[j], sel = st.selecaoAte[j], fer = st.feriasAte[j], vd = st.vDia[j];
    const util = cl >= 0 && cl === st.clubeAmigaveis;
    let liga = proximaLiga(d0 + 1);
    const fixo = R.base + R.fisico.por_ponto * (ffn - R.fisico.neutro) - R.idade.por_ano * Math.max(0, idade - R.idade.acima) + (idade < R.jovem.ate + 1 ? R.jovem.bonus : 0);
    // As constantes lêem-se uma vez: o ciclo corre milhões de vezes por semana.
    const { acima, por_ponto } = R.fadiga, [r0, r1] = R.limites, { folga, leve } = R.dia, desce = 1 - F.desce_dia, forte = F.treino_forte, ano = 365.2425;
    const { dias: preDias, tecto, por_dia } = T.pre_epoca, porUtil = util ? T.pre_epoca_utilizador : 1, { dias_antes, sem_jogar } = T.ferias, semJogo = T.folga_dias, perda = T.perda_dia, chaoLesao = T.chao.lesao, chaoFerias = T.chao.ferias, chaoTreino = T.chao.treino;
    const idaDia = ida ? ida.dia : -1;
    for (let d = d0 + 1; d <= dia; d++) {
      if (d > liga) liga = inicioLiga(Math.floor(1970 + liga / ano) + 1);
      const g = d - ult, faltam = liga - d, lesionado = d < lesao;
      const pre = faltam < preDias && d >= fer;
      const ferias = d < fer || (!pre && faltam < dias_antes && g > sem_jogar && d > sel);
      const k = ferias || lesionado || d <= sel ? -1 : (g - 1) % 7;
      const x = f > acima ? fixo - por_ponto * (f - acima) : fixo;
      let rr = (x < r0 ? r0 : x > r1 ? r1 : x) * (ferias ? folga : k < 0 ? leve : semana.rec[k]) * staff;
      f *= desce;
      if (k >= 0 && semana.forte[k]) f += forte;
      if (d === vd) { rr *= st.vRec[j]; f += st.vFad[j]; }
      if (d === idaDia) { rr *= ida!.recuperacao; f += ida!.fadiga; }
      c += (100 - c) * rr;
      if (pre && !lesionado) { if (r < tecto) r += (tecto - r) * por_dia * porUtil; }
      else if (g > semJogo) { const chao = lesionado ? chaoLesao : ferias ? chaoFerias : chaoTreino; if (r > chao) r = Math.max(chao, r - perda); }
    }
    if (f > 100) f = 100;
  }
  sai.c = c; sai.f = f; sai.r = r;
  return sai;
}

const tmp: Carga = { c: 0, f: 0, r: 0 };
/** Condição, fadiga e ritmo de hoje. */
export const condicaoActual = (st: PlayerStore, j: number, dia: number) => cargaEm(st, j, dia, null, tmp).c;
export const fadigaActual = (st: PlayerStore, j: number, dia: number) => cargaEm(st, j, dia, null, tmp).f;
export const ritmoActual = (st: PlayerStore, j: number, dia: number) => cargaEm(st, j, dia, null, tmp).r;

/** Guarda o estado de hoje (a partir daqui conta-se deste dia). */
export function consolidar(st: PlayerStore, j: number, dia: number, ida?: ViagemDia | null) {
  if (dia <= st.diaCarga[j]) return;
  const x = cargaEm(st, j, dia, ida, tmp);
  if (!st.diaCarga[j]) { if (ida && ida.dia <= dia) x.f = Math.min(100, x.f + ida.fadiga); }
  st.condicao[j] = x.c; st.fadiga[j] = x.f; st.ritmo[j] = x.r; st.diaCarga[j] = dia;
  if (ida) { if (ida.jetAte > st.jetAte[j]) st.jetAte[j] = ida.jetAte; st.eKm[j] += ida.km; }
}

/** Marca uma viagem futura (a volta). Uma de cada vez: a que estivesse marcada e já passou conta-se antes. */
export function marcarViagem(st: PlayerStore, j: number, v: ViagemDia) {
  st.vDia[j] = v.dia; st.vRec[j] = v.recuperacao; st.vFad[j] = v.fadiga;
  if (v.jetAte > st.jetAte[j]) st.jetAte[j] = v.jetAte;
  st.eKm[j] += v.km;
}

// ---------------------------------------------------------------- jogo
/** Factor do estilo da equipa no desgaste, pelas instruções (a pressão e o ritmo do estilo já estão nelas). */
export function factorEstilo(i: Pick<Instrucoes, 'pressao' | 'ritmo'>, perfil?: string): number {
  const S = D.estilo;
  return perfil === 'gegenpressen' ? S.gegenpressen : clamp(1 + S.pressao * i.pressao + S.ritmo * i.ritmo, S.limites[0], S.limites[1]);
}
/** Condição que um jogador perde num jogo (2.1). `equipa`: estilo × staff; `minutosDez`: minutos com dez em campo. */
export function desgasteJogo(st: PlayerStore, j: number, pos: string, minutos: number, equipa: number, ritmo: number, minutosDez = 0): number {
  const o = j * N_ATR, res = st.atr[o + IDX.res], ctr = st.atr[o + IDX.ctr], m = Math.min(D.minutos_max, minutos);
  return (D.posicao[pos] ?? D.referencia) * (1 - D.resistencia.por_ponto * (res - D.resistencia.neutro)) * equipa
    * (1 + clamp(D.trabalho.por_ponto * (ctr - D.trabalho.neutro), -D.trabalho.limite, D.trabalho.limite)) * (ritmo < D.sem_ritmo.abaixo ? 1 + D.sem_ritmo.extra : 1)
    * ((m + D.com_dez * Math.min(m, minutosDez)) / 90);
}
/** Parte do desgaste de 90 minutos já feita ao minuto `min`: gradual, a acelerar depois dos 70. */
export function parteDoJogo(min: number): number {
  const q = D.fim_de_jogo, f = (m: number) => Math.min(m, q.minuto) + q.factor * Math.max(0, m - q.minuto);
  return f(Math.max(0, min)) / f(90);
}
/** Fadiga que um jogo soma (2.3). `descanso`: dias desde o jogo anterior. */
export const fadigaJogo = (pos: string, minutos: number, descanso: number) => F.por_jogo * ((D.posicao[pos] ?? D.referencia) / D.referencia) * (minutos / 90) * (descanso < F.menos_de_dias ? F.factor_curto : 1);

/** Dias desde o último jogo (de clube, selecção ou formação); sem jogos, muitos. */
export const diasDescanso = (st: PlayerStore, j: number, dia: number) => (st.esforco[j] > 0 ? Math.max(0, dia - st.esforco[j]) : 99);

/** Aplica um jogo ao corpo: condição, fadiga, ritmo e a data. `antes`: o estado à entrada (já com a viagem de ida). */
export function aplicarJogo(st: PlayerStore, j: number, dia: number, pos: string, minutos: number, equipa: number, ritmoPor90: number, ida?: ViagemDia | null, minutosDez = 0) {
  if (minutos <= 0) return;
  consolidar(st, j, dia, ida);
  if (!st.diaCarga[j]) st.diaCarga[j] = dia;
  const desc = diasDescanso(st, j, dia), d = desgasteJogo(st, j, pos, minutos, equipa, st.ritmo[j], minutosDez);
  st.condicao[j] = Math.max(0, st.condicao[j] - d);
  st.fadiga[j] = Math.min(100, st.fadiga[j] + fadigaJogo(pos, minutos, desc));
  st.ritmo[j] = Math.min(100, st.ritmo[j] + ritmoPor90 * (minutos / 90));
  if (minutos >= F.minutos_jogo) st.esforco[j] = dia;
}

// ---------------------------------------------------------------- rendimento (2.5)
/** Perda pelos fusos ainda por adaptar no dia (fracção ≤ 0). */
export function efeitoFusos(jetAte: number, dia: number): number { return jetAte > dia ? -Math.min(V.fusos.maximo, V.fusos.por_fuso * (jetAte - dia)) : 0; }
/** Efeito no rendimento do jogador (fracção ≤ 0), no máximo −12%. */
export function efeitoCarga(x: Carga, fusos = 0): number {
  return Math.max(-E.jogador_max, interpolar(E.condicao, x.c) + interpolar(E.fadiga, x.f) + interpolar(E.ritmo, x.r) + fusos);
}
/** Efeito num jogador, no dia do jogo (com a viagem de ida, se houver). */
export function efeitoJogador(st: PlayerStore, j: number, dia: number, ida?: ViagemDia | null): number {
  return efeitoCarga(cargaEm(st, j, dia, ida, tmp), efeitoFusos(Math.max(st.jetAte[j], ida?.jetAte ?? 0), dia));
}
/** Efeito na equipa: a média do onze, no máximo −6%. */
export function efeitoEquipa(efeitos: readonly number[]): number {
  return efeitos.length ? Math.max(-E.equipa_max, efeitos.reduce((a, b) => a + b, 0) / efeitos.length) : 0;
}
/** Motor 2D: factor de um atributo com este efeito (velocidade e concentração sofrem mais, a técnica pouco). */
export const factorAtributo = (id: string, efeito: number) => 1 + efeito * (E.atributos[id] ?? E.atributo_padrao);

// ---------------------------------------------------------------- lesões (2.6)
const ZT = L.zonas.reduce((s, z) => s + z[1], 0);
/** Multiplicador muscular da carga (sem propensão nem staff): descanso, condição, fadiga, ritmo e recaída. */
export function cargaMuscular(x: Carga, descanso: number, recaida = 0): number {
  let m = 1;
  for (const q of L.descanso) if (descanso <= q.ate) { m *= q.x; break; }
  for (const q of L.condicao) if (x.c < q.abaixo) { m *= q.x; break; }
  for (const q of L.fadiga) if (x.f > q.acima) { m *= q.x; break; }
  if (x.r < L.ritmo.abaixo) m *= L.ritmo.x;
  // Recaída: só a zona lesionada pesa mais.
  if (recaida > 0) m *= 1 + (L.recaida.x - 1) * (L.zonas[recaida - 1][1] / ZT);
  return m;
}
/** Zona muscular ainda em risco de recaída (1 a 4; 0 = nenhuma). */
export const zonaRecaida = (st: PlayerStore, j: number, dia: number) => (st.zonaLesao[j] > 0 && dia - st.zonaDesde[j] < L.recaida.dias && dia >= st.zonaDesde[j] ? st.zonaLesao[j] : 0);

/** Multiplicadores de lesão de um jogador num jogo: muscular, de contacto e o total (0,5 a 3). `perfil`: propensão × forma natural × staff. */
export function riscoLesao(st: PlayerStore, j: number, dia: number, x: Carga, perfil: number): { muscular: number; contacto: number; total: number } {
  const carga = cargaMuscular(x, diasDescanso(st, j, dia), zonaRecaida(st, j, dia));
  const idade = 1 + Math.min(L.idade.max, L.idade.por_ano * Math.max(0, st.idade(j, dia) - L.idade.acima));
  const m = L.muscular * carga * idade, k = (1 - L.muscular) * (1 + L.contacto * (carga - 1)), t = (m + k) * perfil, total = clamp(t, L.limites[0], L.limites[1]);
  const q = t > 0 ? total / (m + k) : 0;
  return { muscular: m * q, contacto: k * q, total };
}
/** Zona da lesão (índice nas zonas musculares, 1 a 4), com a da recaída mais provável. `u` em 0–1. */
export function sortearZona(u: number, recaida: number): number {
  const pesos = L.zonas.map((z, k) => z[1] * (k + 1 === recaida ? L.recaida.x : 1)), s = pesos.reduce((a, b) => a + b, 0);
  let r = u * s;
  for (let k = 0; k < pesos.length; k++) if ((r -= pesos[k]) < 0) return k + 1;
  return pesos.length;
}
/** Jogos de regresso com minutos limitados depois de uma paragem de `dias`. */
export const jogosRegresso = (dias: number) => L.regresso.jogos.find((q) => dias >= q[0])?.[1] ?? 0;
/** Limite de minutos do jogador no próximo jogo (90 = sem limite). */
export const limiteMinutos = (st: PlayerStore, j: number) => { const n = st.regresso[j]; return n > 0 ? L.regresso.minutos[Math.min(n, L.regresso.minutos.length) - 1] : 90; };

/** Ritmo de jogo previsto à 1.ª jornada com `n` amigáveis de `minutos` espalhados pela pré-época (clube do utilizador). */
export function ritmoPrevisto(n: number, minutos: number, inicio: number = T.chao.ferias): number {
  let r = inicio;
  const d = T.pre_epoca.dias;
  for (let k = 0; k < d; k++) { if (r < T.pre_epoca.tecto) r += (T.pre_epoca.tecto - r) * T.pre_epoca.por_dia * T.pre_epoca_utilizador; r += (n / d) * T.amigavel * (minutos / 90); }
  return Math.min(100, r);
}

/** Mundo novo: toda a gente vem de férias, a caminho da pré-época. */
export function iniciarCarga(st: PlayerStore, dia: number) {
  const I = CARGA_INICIAL.mundo;
  for (let j = 0; j < st.n; j++) {
    st.condicao[j] = I.condicao; st.fadiga[j] = I.fadiga; st.ritmo[j] = I.ritmo; st.diaCarga[j] = dia; st.esforco[j] = dia - I.sem_jogar;
  }
}
/** Gravação anterior ao Prompt 32: condição 95, ritmo 75 e a fadiga pelos minutos dos últimos 30 dias (os do mês; sem eles, 25). */
export function migrarCarga(st: PlayerStore, dia: number): boolean {
  // As de antes guardavam a condição em inteiros de um byte: é assim que se reconhecem.
  if (!((st.condicao as unknown) instanceof Uint8Array)) return false;
  const G = CARGA_INICIAL.gravacao, n = st.condicao.length;
  for (const k of ['condicao', 'ritmo', 'fadiga', 'vRec', 'vFad'] as const) st[k] = new Float32Array(n);
  for (const k of ['diaCarga', 'esforco', 'vDia', 'jetAte', 'eKm', 'selecaoAte', 'chegada', 'feriasAte', 'zonaDesde'] as const) st[k] = new Int32Array(n);
  st.zonaLesao = new Uint8Array(n); st.regresso = new Uint8Array(n);
  for (let j = 0; j < st.n; j++) {
    const m = st.minMes[j];
    st.condicao[j] = G.condicao; st.ritmo[j] = G.ritmo; st.fadiga[j] = m > 0 ? Math.min(100, fadigaDosMinutos(POSICOES[st.posNat[j]], m)) : G.fadiga;
    st.diaCarga[j] = dia; st.esforco[j] = st.ultimoJogo[j] > 0 && st.ultimoJogo[j] <= dia ? st.ultimoJogo[j] : dia - 7;
  }
  return true;
}
/** Fadiga de quem fez estes minutos nos últimos 30 dias, a um ritmo regular (e outro tanto no mês anterior). */
export function fadigaDosMinutos(pos: string, minutos: number): number {
  const G = CARGA_INICIAL.gravacao, jogos = minutos / 90, g = G.dias / Math.max(1, jogos);
  let f = 0;
  for (let k = 0; k < 2 * Math.round(jogos); k++) f = (f + fadigaJogo(pos, 90, g)) * (1 - F.desce_dia) ** g;
  return f;
}

/** Quanto muda a condição até amanhã sem jogar (seta de tendência). */
export function tendenciaCondicao(st: PlayerStore, j: number, dia: number): number { const a = cargaEm(st, j, dia).c; return Math.round((cargaEm(st, j, dia + 1).c - a) * 10) / 10; }

/** Dia em que a condição volta a `alvo` se não jogar (até 40 dias à frente). */
export function diaEmQue(st: PlayerStore, j: number, dia: number, alvo: number): number {
  const x: Carga = { c: 0, f: 0, r: 0 };
  for (let d = dia; d < dia + 40; d++) if (cargaEm(st, j, d, null, x).c >= alvo) return d;
  return dia + 40;
}
