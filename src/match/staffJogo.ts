// O staff dentro de um jogo (Prompt 31, 3.2 e 3.3): preparação da semana por fase, análise do adversário, palestra e os
// efeitos de cada atributo. Calcula-se uma vez por jogo, com sorteio próprio (não mexe no resto do jogo). O modo rápido usa
// os multiplicadores finais (`atq`, `def`, `golos`, `sofridos`); o motor 2D usa os mesmos números nas fases e nos duelos
// (`staff2D`). Nunca os dois no mesmo jogo.
import { Rng } from '../core/rng.ts';
import { FASES_CT } from '../config/match2d/ct.ts';
import { CT_ATRIBUTOS, ECRA_STAFF as EC, EM_JOGO as J, PALESTRA as PL, PREPARACAO as PR, RAPIDO_STAFF as RS, TECTOS, TROCA_EQUIPA_TECNICA as TR } from '../config/staffEfeitos.ts';
import { IFM, type AtributoFM } from '../config/staffOvr.ts';
import { MODIFICADORES } from '../config/ratings.ts';
import { faseChave } from '../coaches/ct.ts';
import { ctClube, efeitosClube, entre3, type EfeitosClube } from '../staff/efeitos.ts';
import type { Fase } from '../engine/match2d/tipos.ts';
import type { World } from '../engine/world.ts';
import type { Lado } from './rapido.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
type PorFase = Record<Fase, number>;

export interface StaffLado {
  /** Efeito das 22 áreas (−1 a +1), pela ordem de ATRIBUTOS_FM. */
  e: number[];
  /** Preparação da semana por fase (0–100; 50 = neutra) e dias desde o último jogo. */
  prep: PorFase; dias: number;
  /** Fase a que a semana deu mais horas. */
  foco: Fase;
  analise: { fase: Fase; certa: boolean };
  palestra: { certa: boolean; peso: number; efeito: number };
  /** Modo rápido: fracções da força (treinador principal e resto do staff, nos tectos) e factores dos golos. */
  principal: number; atq: number; def: number; golos: number; sofridos: number;
}

/** O que o motor 2D precisa do staff de uma equipa (fracções dos atributos ou das probabilidades). */
export interface Staff2D {
  /** Por fase: preparação da semana e, se a análise acertou, o ponto fraco explorado. */
  fase: Partial<Record<Fase, number>>;
  palestra: number; aPerder: number;
  /** Correcção ao intervalo: fase e fracção. */
  correccao: { fase: Fase; mais: number };
  reaccaoMin: number; determinacao: number;
  desgaste: number; defesas: number; penalti: number; bolasParadas: number; cartoes: number;
  /** Minutos a mais (ou a menos) até o treinador rever a táctica. */
  revisao: number;
}

const eDe = (x: { e: ArrayLike<number> }, a: AtributoFM) => x.e[IFM[a]];
/** Efeito das áreas que trabalham uma fase. */
export const eFase = (x: { e: ArrayLike<number> }, f: Fase) => { const as = CT_ATRIBUTOS.fase[f]; return as.reduce((s, a) => s + eDe(x, a), 0) / as.length; };

/** Fase defensiva do adversário → fase com que se explora. */
const EXPLORA: [Fase, Fase][] = [['DEF_ORGANIZADA', 'ATQ_CRIACAO'], ['TRANS_ATQ_DEF', 'TRANS_DEF_ATQ'], ['BOLA_PARADA', 'BOLA_PARADA']];
/** Ponto fraco real de um clube: a fase sem bola em que o treinador dele sabe menos → a fase com que se explora. */
export function pontoFraco(w: World, adv: number): Fase {
  const ct = ctClube(w, adv);
  return ct ? EXPLORA.reduce((a, b) => (ct[b[0]] < ct[a[0]] ? b : a))[1] : 'ATQ_CRIACAO';
}
/** Probabilidade de o analista acertar. */
export const probAnalise = (e: number) => entre3(J.analise.acerta, e);

/** Horas do treino da semana por fase: a fase-chave do estilo, a que o plantel e o treinador fazem pior, a que serve
 *  contra o adversário e a que o presidente pediu. À volta de zero: o que se dá a umas tira-se às outras. */
export function planoSemana(w: World, c: number, adv = -1): { horas: PorFase; foco: Fase } {
  const H = PR.horas, t = w.motor?.treinadores[c], ct = ctClube(w, c), h = Object.fromEntries(FASES_CT.map((f) => [f, 0])) as PorFase;
  const chave = t ? faseChave(t.perfil) : null;
  if (chave) h[chave] += H.chave;
  if (ct) h[FASES_CT.reduce((a, f) => (ct[f] < ct[a] ? f : a))] += H.fraca;
  if (adv >= 0) h[pontoFraco(w, adv)] += H.adversario;
  const p = w.motor?.clubeUtilizador === c ? w.motor.focoTreino : null;
  if (p && p.fase in h && p.ate >= (w.economia?.diaActual ?? 0)) h[p.fase as Fase] += H.pedida * (p.decisao === 'aceita' ? 1 : p.decisao === 'parcial' ? PR.sugestao.parcial : 0);
  const med = FASES_CT.reduce((s, f) => s + h[f], 0) / FASES_CT.length, max = Math.max(...FASES_CT.map((f) => h[f] - med), 1e-9);
  const foco = FASES_CT.reduce((a, f) => (h[f] > h[a] ? f : a));
  for (const f of FASES_CT) h[f] = (h[f] - med) / max;
  return { horas: h, foco };
}

/** Preparação de cada fase para o jogo do dia `dia` (0–100; 50 neutra), pelo tempo de treino, pelas áreas e pelas horas. */
export function preparacaoSemana(w: World, c: number, dia: number, onze: readonly number[], x: EfeitosClube = efeitosClube(w, c), adv = -1): { prep: PorFase; dias: number; foco: Fase } {
  const st = w.jogadores!, ultimo = onze.reduce((m, j) => Math.max(m, st.ultimoJogo[j]), 0), dias = clamp(ultimo > 0 ? dia - ultimo : 7, 0, 7);
  const treino = clamp((dias - PR.dias_fora) / PR.dias_cheios, 0, 1);
  // Presença: quem esteve parado (lesão) parte da semana treinou menos.
  const presenca = onze.length ? onze.reduce((s, j) => s + 1 - clamp((st.indisponivelAte[j] - (dia - dias)) / Math.max(1, dias), 0, 1), 0) / onze.length : 1;
  const { horas, foco } = planoSemana(w, c, adv);
  // Equipa técnica nova: a preparação cai e volta ao normal em poucas semanas.
  const t = w.motor?.treinadores[c], u = t?.carreira?.[t.carreira.length - 1];
  const novo = [u && u.clube === c && t!.carreira!.length > 1 ? dia - u.desde : TR.dias, ...(w.economia?.staff.porClube[c] ?? []).filter((m) => m.cargo === 'treinador_assistente' && m.desde !== undefined).map((m) => dia - m.desde!)];
  const quebra = TR.preparacao * clamp(1 - Math.min(...novo) / TR.dias, 0, 1);
  const prep = Object.fromEntries(FASES_CT.map((f) => [f, clamp(50 + 50 * treino * presenca * clamp(PR.por_area * eFase(x, f) + PR.por_foco * horas[f], -1, 1) - quebra, 0, 100)])) as PorFase;
  return { prep, dias, foco };
}

/** O staff de um clube para um jogo. `null` sem staff (mundos de teste sem economia). */
export function staffDoJogo(w: World, lado: Lado, adv: number, dia: number, casa: boolean, importancia = 0.7): StaffLado | null {
  const c = lado.clube;
  if (!w.economia?.staff.porClube[c]?.length || !w.fichas) return null;
  const x = efeitosClube(w, c), rng = Rng.de(w.semente, 'staff-jogo', w.clubes[c].id, dia);
  const { prep, dias, foco } = preparacaoSemana(w, c, dia, lado.escolha.onze.jogadores, x, adv);
  // Análise do adversário: certa, explora o ponto fraco; errada, aponta para outra fase (sem ganho nem perda).
  const fraco = pontoFraco(w, adv), certa = rng.chance(probAnalise(eDe(x, 'analise_dados'))), outras = EXPLORA.map((q) => q[1]).filter((f) => f !== fraco);
  const analise = { fase: certa ? fraco : outras[rng.int(0, outras.length - 1)], certa };
  // Palestra.
  const em = eDe(x, 'motivacao'), eg = eDe(x, 'gestao'), tom = rng.chance(clamp(PL.certa + PL.por_motivacao * em + PL.por_gestao * eg, 0.05, 0.98));
  const peso = 1 + (casa ? 0 : PL.fora) + (importancia >= PL.importancia_final ? PL.final : importancia <= PL.importancia_baixa ? PL.sem_importancia : 0);
  const palestra = { certa: tom, peso, efeito: PL.efeito * peso * (tom ? 1 + J.palestra_gestao * eg : -(1 - J.palestra_gestao * eg)) };
  const s: StaffLado = { e: Array.from(x.e), prep, dias, foco, analise, palestra, principal: 0, atq: 0, def: 0, golos: 1, sofridos: 1 };
  // Modo rápido: multiplicadores finais, dentro dos tectos do treinador principal, do resto do staff e do total do jogo.
  let p = palestra.efeito;
  for (const [a, v] of Object.entries(RS.principal)) p += v! * eDe(x, a as AtributoFM);
  s.principal = clamp(p, -TECTOS.jogo_principal, TECTOS.jogo_principal);
  const fase = faseStaff(s), soma = (q: Partial<PorFase>) => Object.entries(q).reduce((y, [f, v]) => y + RS.fases * v! * (fase[f as Fase] ?? 0), 0);
  const lim = (v: number) => { const tudo = s.principal + clamp(v + RS.fisico * eDe(x, 'fisico'), -TECTOS.jogo_staff, TECTOS.jogo_staff); return clamp(lado.mod + tudo, -MODIFICADORES.limite_total, MODIFICADORES.limite_total) - lado.mod; };
  s.atq = lim(soma(RS.ataque)); s.def = lim(soma(RS.defesa));
  const bp = J.bolas_paradas * J.parte_bolas_paradas * eDe(x, 'bolas_paradas') + J.parte_bolas_paradas * (fase.BOLA_PARADA ?? 0);
  s.golos = 1 + bp;
  s.sofridos = 1 - J.bolas_paradas * J.parte_bolas_paradas * eDe(x, 'bolas_paradas') - J.defesas * J.defesas_por_golo * eDe(x, 'guarda_redes');
  return s;
}

/** Efeito da preparação e da análise em cada fase (fracção). */
export function faseStaff(s: StaffLado): Partial<PorFase> {
  const o = Object.fromEntries(FASES_CT.map((f) => [f, PR.efeito * ((s.prep[f] - 50) / 50)])) as PorFase;
  if (s.analise.certa) o[s.analise.fase] += J.analise.ganho;
  for (const f of FASES_CT) o[f] = clamp(o[f], -TECTOS.jogo_staff, TECTOS.jogo_staff);
  return o;
}

/** O staff de um lado para o motor 2D. */
export function staff2D(s: StaffLado | null | undefined, ct: Partial<PorFase> | undefined): Staff2D | undefined {
  if (!s) return undefined;
  const e = (a: AtributoFM) => eDe(s, a);
  // Ao intervalo corrige-se a fase pior preparada e menos sabida.
  const jogo = FASES_CT.filter((f) => f !== 'BOLA_PARADA'), fraca = jogo.reduce((a, f) => ((ct?.[f] ?? 10) + s.prep[f] / 10 < (ct?.[a] ?? 10) + s.prep[a] / 10 ? f : a));
  return {
    fase: faseStaff(s), palestra: s.palestra.efeito, aPerder: PL.a_perder, correccao: { fase: fraca, mais: J.correccao * e('tactico') },
    reaccaoMin: J.reaccao_min - J.reaccao_mais * e('motivacao'), determinacao: J.determinacao * e('determinacao'),
    desgaste: 1 - J.desgaste * e('fisico'), defesas: J.defesas * e('guarda_redes'), penalti: J.penalti * e('guarda_redes'), bolasParadas: J.bolas_paradas * e('bolas_paradas'),
    cartoes: factorCartoes(e('autoridade')), revisao: -J.revisao_min * e('conhecimento_tactico'),
  };
}
/** Cartões da equipa pela autoridade do treinador (só a parte dos protestos e da indisciplina). */
export const factorCartoes = (e: number) => 1 - J.cartoes * J.parte_protestos * e;

/** O staff no último jogo do clube do utilizador, para o pós-jogo (só o que se passou mesmo). */
export interface RegistoStaffJogo { chave: string; dia: number; adv: number; casa: boolean; frases: string[] }

export const NOME_FASE: Record<Fase, string> = {
  ATQ_CONSTRUCAO: 'construção', ATQ_CRIACAO: 'criação', ATQ_FINALIZACAO: 'finalização', TRANS_ATQ_DEF: 'reacção à perda', DEF_ORGANIZADA: 'defesa organizada',
  TRANS_DEF_ATQ: 'contra-ataque', BOLA_PARADA: 'bolas paradas',
};
/** Ponto fraco do adversário a que corresponde a fase explorada. */
export const PONTO_FRACO: Partial<Record<Fase, string>> = { ATQ_CRIACAO: 'a defesa organizada', TRANS_DEF_ATQ: 'as costas quando perdem a bola', BOLA_PARADA: 'as bolas paradas' };

/** Pós-jogo do clube do utilizador: até três frases sobre o staff, só do que se passou mesmo neste jogo. `lances` e
 *  `defendidos` vêm do motor 2D (no modo rápido não há; ficam a palestra, a preparação e a análise). */
export function frasesStaff(w: World, lado: Lado, eu: 0 | 1, golos: readonly [number, number], lances?: readonly { min: number; e: 0 | 1; tipo: string; j: number; bp?: string }[], defendidos?: readonly [number, number]): string[] {
  const s = lado.staff, st = w.jogadores!;
  if (!s) return [];
  const x = efeitosClube(w, lado.clube), t = w.motor!.treinadores[lado.clube], e = (a: AtributoFM) => eDe(s, a);
  const resp = (a: AtributoFM) => { const id = x.resp[IFM[a]]; return id ? nomeStaff(w, lado.clube, id) : null; };
  const gm = golos[eu], gs = golos[1 - eu as 0 | 1], out: [number, string][] = [], L = lances ?? [];
  const bpA = L.find((l) => l.tipo === 'golo' && l.e === eu && l.bp), bpS = L.find((l) => l.tipo === 'golo' && l.e !== eu && l.bp), nBp = resp('bolas_paradas');
  if (bpA && e('bolas_paradas') >= EC.algum && nBp) out.push([3, `O golo de ${st.nomes[bpA.j]} (${bpA.min}′) nasceu de um ${bpA.bp}: é trabalho de ${nBp} nas bolas paradas.`]);
  if (bpS && e('bolas_paradas') <= -EC.algum) out.push([3, `Sofremos num ${bpS.bp} (${bpS.min}′): as bolas paradas são um ponto fraco do nosso staff.`]);
  const nGr = resp('guarda_redes');
  if (defendidos?.[eu] && e('guarda_redes') >= EC.algum && nGr) out.push([4, `Penálti defendido: há trabalho de ${nGr} com os guarda-redes.`]);
  // A perder aos 70 minutos e ainda marcou.
  const M = J.determinacao_minuto, aos = (m: number, q: 0 | 1) => L.filter((l) => (l.tipo === 'golo' || l.tipo === 'autogolo') && l.e === q && l.min <= m).length;
  const outro = (1 - eu) as 0 | 1, tarde = L.filter((l) => l.tipo === 'golo' && l.e === eu && l.min > M).length;
  if (tarde && aos(M, eu) < aos(M, outro) && e('determinacao') >= EC.algum) out.push([3.5, `A perder aos ${M}′, a equipa ainda marcou: a determinação de ${t.nome} passa para o balneário.`]);
  // Análise do adversário.
  const an = resp('analise_dados'), pf = PONTO_FRACO[s.analise.fase] ?? NOME_FASE[s.analise.fase];
  if (s.analise.certa && gm > 0 && gm >= gs && an) out.push([2, `A análise de ${an} acertou: o ponto fraco deles era mesmo ${pf}.`]);
  else if (!s.analise.certa && gm < gs) out.push([2, `A análise do adversário falhou: preparámos ${pf} e o ponto fraco deles era outro.`]);
  if (!s.palestra.certa && gm <= gs) out.push([2.5, `A palestra de ${t.nome} não caiu bem e a equipa entrou pior.`]);
  else if (s.palestra.certa && s.palestra.peso >= 1 + PL.fora + PL.final - 1e-9 && gm > gs) out.push([2.2, `${t.nome} acertou na palestra num jogo grande fora de casa.`]);
  // Preparação da semana: a fase mais longe do normal, se bateu certo com o resultado.
  const f = FASES_CT.reduce((a, k) => (Math.abs(s.prep[k] - 50) > Math.abs(s.prep[a] - 50) ? k : a)), dif = s.prep[f] - 50;
  if (dif >= EC.preparacao && gm > gs) out.push([1.5, `A semana de treino notou-se: a ${NOME_FASE[f]} chegou muito bem preparada (${Math.round(s.prep[f])}/100).`]);
  else if (dif <= -EC.preparacao && gm < gs) out.push([1.5, `A ${NOME_FASE[f]} chegou mal preparada ao jogo (${Math.round(s.prep[f])}/100)${s.dias <= 4 ? ': só houve ' + s.dias + ' dias entre jogos' : ''}.`]);
  return out.sort((a, b) => b[0] - a[0]).slice(0, EC.frases_jogo).map((q) => q[1]);
}
/** Nome de quem trabalha no clube (treinador, staff, quadro alargado ou director desportivo). */
export function nomeStaff(w: World, c: number, id: string): string | null {
  const t = w.motor?.treinadores[c], d = w.economia?.direccao?.dds[c];
  if (t?.id === id) return t.nome;
  if (d?.id === id) return d.nome;
  const m = w.economia?.staff.porClube[c]?.find((x) => x.id === id);
  if (m) return m.nome;
  const i = w.quadro.indice(id);
  return i >= 0 ? w.quadro.nomes[i] : null;
}
