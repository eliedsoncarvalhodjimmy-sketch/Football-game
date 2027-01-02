// Treinadores cobiçados e treinadores que querem sair (01/01/2027): destaque por épocas seguidas acima do esperado, cláusula
// com tecto, assédio entre clubes da IA no fim da época e, no clube do utilizador, uma abordagem com prazo para decidir.
import { estatutoClube } from '../club/estatuto.ts';
import { ASSEDIO as A, CLAUSULA_TREINADOR as CL, DESTAQUE_TREINADOR as D } from '../config/assedio.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Treinador } from './store.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const sig = (x: number) => 1 / (1 + Math.exp(-x));
export const dinheiro = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);
const dataPt = (d: number) => new Date(d * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Destaque 0–1: pelo menos duas épocas seguidas acima do esperado; conta mais num treinador com menos de 45 anos. */
export function destaque(t: Treinador): number {
  const xs = (t.epocas ?? []).slice(-D.guarda);
  if (xs.length < D.minimas || xs.slice(-D.minimas).some((x) => x < D.cada)) return 0;
  const m = xs.reduce((a, x) => a + x, 0) / xs.length;
  return clamp((m - D.media[0]) / (D.media[1] - D.media[0]), 0, 1) * ((t.idade ?? 50) < D.jovem ? 1 : D.velho);
}

/** Cláusula (ou compensação) com tecto: nunca passa de 30 M€, e só os salários mais altos do mundo se aproximam. */
export function clausulaTreinador(t: Treinador, salario: number, anos: number): number {
  const x = salario * (CL.fixo + CL.por_ano * Math.max(0, anos)) * (1 + CL.destaque * destaque(t));
  return Math.round((CL.tecto * (1 - Math.exp(-x / CL.tecto))) / CL.arredonda) * CL.arredonda;
}
export const comTecto = (x: number) => Math.min(CL.tecto, x);
export const anosDeContrato = (t: Treinador, dia: number) => Math.max(1, Math.round(((t.contratoFim ?? dia) - dia) / 365));

/** Gravações antigas: as cláusulas calculadas pela regra anterior (salário × anos × 1,5, sem tecto) descem para a nova. */
export function reverClausula(t: Treinador, dia: number) {
  if (!(t.clausula! > 0) || !(t.salario! > 0)) return;
  const nova = clausulaTreinador(t, t.salario!, anosDeContrato(t, dia));
  if (t.clausula! > nova * (1 + CL.destaque)) t.clausula = nova;
}

/** Vontade de trocar o clube dele pelo clube `c` (0–1). */
export function vontade(w: World, t: Treinador, c: number): number {
  const V = A.vontade, f = w.fichas, i = f.linha(t.id), tr = (k: 'loyalty' | 'ambition') => (i < 0 ? 10 : f.traco(i, k)) - 10;
  return sig((estatutoClube(w, c) - estatutoClube(w, t.clube) - V.neutro) / V.escala + V.moral * (60 - (t.moral ?? 70)) - V.traco * tr('loyalty') + V.traco * tr('ambition') + (t.querSair ? V.pediu : 0));
}

/** Clube da IA que o quer e tem o lugar em aberto, ou −1. Os clubes vêm por ordem do que ele ganha com a troca. */
export function pretendente(w: World, t: Treinador, dia: number, rng: Rng, fora: ReadonlySet<number> = new Set()): number {
  const e = w.economia!, o = t.clube, ts = w.motor!.treinadores, eu = w.motor!.clubeUtilizador, L = A.lugar;
  const cl = t.clausula ?? 0, cand: { c: number; v: number }[] = [];
  for (let c = 0; c < w.clubes.length; c++) {
    const dr = estatutoClube(w, c) - estatutoClube(w, o), a = ts[c];
    if (c === o || c === eu || w.liga[c] < 0 || fora.has(c) || dr < A.salto[0] || dr > A.salto[1] || !a || a.clube !== c) continue;
    if (cl > A.receita * e.clubes.receitaPrevista[c] || cl > e.clubes.caixa[c]) continue;
    const k = e.ia.confianca[c] ?? 60, desde = a.carreira?.at(-1)?.desde ?? 0;
    // Quem acabou de contratar, ou tem também um treinador em destaque, não procura outro.
    if (dia - desde < A.casa_dias || destaque(a) > 0 || !(k < L.confianca || ((a.contratoFim ?? Infinity) - dia < L.dias && k < L.confianca_contrato) || ((a.reputacao ?? 50) < (t.reputacao ?? 50) - L.abaixo && k < 80))) continue;
    const pais = w.clubes[c].pais === w.clubes[o].pais || w.clubes[c].pais === t.pais;
    if (!cobicavel(w, t, c, dia)) continue;
    const v = e.mercadoT.pontuar(t, c) + A.vaga.soma * destaque(t) + (pais ? A.mesmo_pais : 0) - e.mercadoT.pontuar(a, c);
    if (v > A.margem) cand.push({ c, v: v + dr / 20 + 0.5 * rng.next() });
  }
  cand.sort((x, y) => y.v - x.v || x.c - y.c);
  for (const x of cand.slice(0, A.tentativas)) if (rng.chance(Math.max(0.2, vontade(w, t, x.c)) * e.mercadoT.probAceitar(t, x.c))) return x.c;
  return -1;
}

const CONF = new WeakMap<object, { liga: Map<number, string>; pais: Map<string, string> }>();
function confederacoes(w: World) {
  let m = CONF.get(w.pacotes);
  if (!m) CONF.set(w.pacotes, m = { liga: new Map(w.pacotes.flatMap((p) => p.ligas.map((l) => [l, p.manifest.confederacao] as const))), pais: new Map(w.pacotes.map((p) => [p.manifest.id, p.manifest.confederacao])) });
  return m;
}

/** O clube `c` pode ir buscar este treinador empregado: não acabou de chegar, e para outro continente só volta ao dele ou,
 *  conforme o sítio, vai ganhar bem mais. */
export function cobicavel(w: World, t: Treinador, c: number, dia: number): boolean {
  if (dia - (t.carreira?.at(-1)?.desde ?? 0) < A.casa_dias) return false;
  const { liga, pais } = confederacoes(w), la = liga.get(w.liga[c]) ?? '';
  if (la === liga.get(w.liga[t.clube]) || la === pais.get(t.pais ?? '')) return true;
  return Rng.de(w.semente, 'de-fora', t.id, w.clubes[c].id).chance(A.de_fora[la] ?? 0.3) && w.economia!.mercadoT.salario(t, c) >= A.outro_continente * (t.salario ?? 0);
}

/** O clube `c` paga a cláusula e fica com ele; o treinador que lá estava sai e o clube de origem procura outro. */
export function levar(w: World, t: Treinador, c: number, dia: number) {
  const e = w.economia!, mt = e.mercadoT, o = t.clube, cl = comTecto(t.clausula ?? 0);
  e.clubes.lancar(c, 'indemnizacoes', cl); e.clubes.lancar(o, 'outras', cl);
  mt.sair(o, t, dia, 'saiu_para_outro', false);
  e.registar(dia, o, 'treinador_sai', `${t.nome} sai para o ${w.clubes[c].nome} (cláusula de ${(cl / 1e6).toFixed(1)} M€)`, cl);
  mt.despedir(c, dia, 'mutuo_acordo', Rng.de(w.semente, 'assedio-troca', w.clubes[c].id, dia), `chega ${t.nome}`, t);
  e.ia.vaga(o, dia, Rng.de(w.semente, 'vaga', w.clubes[o].id, dia));
  if (o === w.motor!.clubeUtilizador) provisorio(w, o, dia);
}

/** Fim da época, entre clubes da IA: os treinadores em destaque (e os que pediram para sair) são cobiçados. */
export function assedioAnual(w: World, dia: number) {
  const eu = w.motor!.clubeUtilizador, mexidos = new Set<number>();
  const xs = w.motor!.treinadores.filter((t, c) => t && t.clube === c && c !== eu && w.liga[c] >= 0).map((t) => ({ t, d: Math.max(destaque(t), t.querSair ? 0.5 : 0) }))
    .filter((x) => x.d > 0).sort((a, b) => b.d - a.d || a.t.id.localeCompare(b.t.id));
  for (const { t, d } of xs) {
    const rng = Rng.de(w.semente, 'assedio', t.id, dia);
    // Quem perdeu o lugar nesta mesma ronda já não tem clube.
    if (t.clube < 0 || mexidos.has(t.clube) || !rng.chance(A.prob * d)) continue;
    const c = pretendente(w, t, dia, rng, mexidos);
    if (c < 0) continue;
    mexidos.add(c); mexidos.add(t.clube);
    levar(w, t, c, dia);
  }
}

// ---------------------------------------------------------------- pedidos de saída

/** Porque é que deixou de acreditar no projecto: o peso e o motivo principal. */
export function descrenca(w: World, t: Treinador, c: number): { peso: number; motivo: string } {
  const X = A.descrenca, r = w.motor!.clubeUtilizador === c ? w.motor!.relacao : null, sobe = (x: number, [a, b]: [number, number]) => clamp((x - a) / (b - a), 0, 1);
  const m: [number, string][] = [
    [X.moral_peso * sobe(t.moral ?? 70, X.moral), 'sente que as suas ideias e os seus pedidos não contam'],
    [r ? X.conflito_peso * sobe(r.conflito, X.conflito) : 0, 'a relação com a presidência está desgastada'],
    [destaque(t) >= X.cresceu && w.reputacao[c] < X.cresceu_reputacao ? X.cresceu_peso : 0, 'acha que já deu aqui tudo o que podia e quer um projecto maior'],
    [(w.economia!.clubes.saude[c] ?? 0) >= 2 ? X.crise_peso : 0, 'não vê futuro com o clube em crise financeira'],
  ];
  const pior = m.reduce((a, x) => (x[0] > a[0] ? x : a));
  return { peso: m.reduce((a, x) => a + x[0], 0), motivo: pior[1] };
}

/** Todos os meses: pede para sair? (nos clubes da IA a direcção deixa-o ir ou fica à espera de quem pague a cláusula). Devolve se saiu. */
export function pedirSaida(w: World, c: number, dia: number): boolean {
  const t = w.motor!.treinadores[c], X = A.descrenca, doUtil = w.motor!.clubeUtilizador === c, mt = w.economia!.mercadoT;
  if (dia - (t.carreira?.at(-1)?.desde ?? 0) < X.casa_dias || dia - (t.querSair ?? -1e6) < X.intervalo_dias) return false;
  const { peso, motivo } = descrenca(w, t, c);
  if (peso < X.minimo) { if (t.querSair && peso === 0) delete t.querSair; return false; }
  const rng = Rng.de(w.semente, 'quer-sair', t.id, dia);
  if (!rng.chance(X.prob * peso)) return false;
  if (doUtil) {
    if (mt.abordagensT.length) return false;
    t.querSair = dia;
    abrir(w, t, -1, dia, motivo);
    return false;
  }
  t.querSair = dia;
  if (rng.chance(X.deixa)) { mt.demissao(c, dia, rng, `pediu para sair: ${motivo}`); return true; }
  w.economia!.registar(dia, c, 'conflito', `${t.nome} pede para sair: ${motivo}; o clube só o liberta pela cláusula de ${dinheiro(t.clausula ?? 0)}`);
  return false;
}

// ---------------------------------------------------------------- clube do utilizador

export type DecisaoTreinador = 'contrato' | 'deixar' | 'esperar';
/** Um clube quer o nosso treinador (`clube`), ou é ele que pede para sair (`clube` = −1). */
export interface AbordagemTreinador {
  id: number; treinador: string; nome: string; clube: number; dia: number; prazo: number; motivo: string;
  clausula: number; /** Vontade de sair (0–1) e probabilidade de ficar com o contrato que lhe podemos propor. */ vontade: number; p: number; salario: number; anos: number;
}

function provisorio(w: World, c: number, dia: number) {
  const t = w.motor!.treinadores[c];
  t.provisorioAte = dia + A.provisorio_dias;
  w.gabinete?.publicar({ dia, autor: 'director', tipo: 'treinador', titulo: `${t.nome} é o novo treinador`, linhas: [
    `A direcção contratou ${t.nome} para não ficarmos sem treinador.`, `Se preferires outro, podes trocá-lo no Staff sem pagar indemnização até ${dataPt(t.provisorioAte)}.`] });
}

function abrir(w: World, t: Treinador, clube: number, dia: number, motivo: string) {
  const e = w.economia!, mt = e.mercadoT, c = t.clube, U = A.utilizador, v = clube >= 0 ? vontade(w, t, clube) : clamp(0.55 + 0.35 * descrenca(w, t, c).peso, 0, 0.95);
  const la = clube >= 0 ? mt.salario(t, clube) : Infinity, sal = Math.round(Math.max(t.salario ?? 0, mt.salario(t, c), Math.min((t.salario ?? 0) * (1 + U.aumento), la * U.ate)) / 1000) * 1000;
  const extra = 0.5 * clamp(sal / Math.max(1, t.salario ?? 1) - 1, 0, 0.5);
  const a: AbordagemTreinador = { id: ++mt.seqAbordagemT, treinador: t.id, nome: t.nome, clube, dia, prazo: dia + U.prazo_dias, motivo, clausula: comTecto(t.clausula ?? 0), vontade: v,
    p: Math.round(100 * clamp(U.fica.base - U.fica.peso * v + extra, U.limites[0], U.limites[1])) / 100, salario: sal, anos: U.anos };
  mt.abordagensT.push(a); mt.ultimaAbordagemT = dia;
  const quem = clube >= 0 ? w.clubes[clube].nome : '';
  w.gabinete?.publicar({ dia, autor: clube >= 0 ? 'director' : 'treinador', tipo: 'treinador', trein: a.id, titulo: clube >= 0 ? `O ${quem} quer levar ${t.nome}` : `${t.nome} quer sair`, linhas: clube >= 0 ? [
    `O ${quem} quer contratar ${t.nome} e está disposto a pagar a cláusula de rescisão de ${dinheiro(a.clausula)}.`,
    v >= 0.65 ? 'Ele vê nisto um grande passo na carreira e inclina-se a aceitar.' : v >= 0.4 ? 'Ele está dividido.' : 'Ele gosta de estar cá e não tem pressa de sair.',
    `Se não fizeres nada até ${dataPt(a.prazo)}, decide ele.`] : [
    `Presidente, pedi esta conversa porque deixei de acreditar no projecto: ${motivo.replace(/^sente que as suas ideias e os seus pedidos/, 'sinto que as minhas ideias e os meus pedidos').replace(/^acha/, 'acho').replace('quer um', 'quero um').replace(/^não vê/, 'não vejo')}.`,
    `Peço que me deixem sair. Se não chegarmos a acordo, só saio quando alguém pagar a cláusula de ${dinheiro(a.clausula)}.`, `Espero uma resposta até ${dataPt(a.prazo)}.`] });
}

/** Uma vez por mês: um clube maior com o lugar em aberto pode vir buscar o treinador do utilizador. */
export function assedioUtilizador(w: World, dia: number) {
  const c = w.motor!.clubeUtilizador, t = w.motor!.treinadores[c], mt = w.economia!.mercadoT, U = A.utilizador;
  if (c < 0 || !t || t.clube !== c || w.liga[c] < 0 || mt.abordagensT.length || dia - mt.ultimaAbordagemT < U.intervalo_dias || dia - (t.carreira?.at(-1)?.desde ?? 0) < 300) return;
  const excesso = clamp(((t.reputacao ?? 50) - w.reputacao[c] - U.excesso[0]) / (U.excesso[1] - U.excesso[0]), 0, 1), x = Math.max(destaque(t), U.excesso_peso * excesso, t.querSair ? 0.6 : 0);
  if (x < U.minimo) return;
  const mes = new Date(dia * 864e5).getUTCMonth(), rng = Rng.de(w.semente, 'assedio-utilizador', t.id, dia);
  if (!rng.chance(x * (mes >= 4 && mes <= 6 ? U.verao : U.resto))) return;
  const de = pretendente(w, t, dia, rng);
  if (de >= 0) abrir(w, t, de, dia, 'outro clube');
}

const resolver = (w: World, a: AbordagemTreinador, texto: string, dia: number, avisa: boolean) => {
  const mt = w.economia!.mercadoT;
  mt.abordagensT = mt.abordagensT.filter((x) => x !== a);
  mt.resolvidasT = [{ id: a.id, texto }, ...mt.resolvidasT].slice(0, A.registo);
  if (avisa) w.mercado?.util?.avisar(dia, texto);
  return texto;
};

/** Cumpre a decisão do presidente (ou a do treinador, no fim do prazo). Devolve o que aconteceu. */
export function decidirTreinador(w: World, id: number, d: DecisaoTreinador, dia: number, automatica = false): string {
  const mt = w.economia!.mercadoT, a = mt.abordagensT.find((x) => x.id === id), c = w.motor!.clubeUtilizador, t = w.motor!.treinadores[c], U = A.utilizador;
  if (!a) throw new Error('Este assunto já foi resolvido.');
  if (!t || t.id !== a.treinador) { resolver(w, a, 'O assunto ficou resolvido.', dia, false); throw new Error(`${a.nome} já não é o nosso treinador.`); }
  const rng = Rng.de(w.semente, 'decidir-treinador', t.id, a.dia), quem = a.clube >= 0 ? w.clubes[a.clube].nome : '', r = w.motor!.relacao;
  const contra = () => { t.moral = clamp((t.moral ?? 70) + U.moral_contra, 0, 100); if (r) r.conflito = clamp(r.conflito + U.conflito_contra, 0, 100); };
  if (d === 'contrato' && rng.chance(a.p)) {
    t.salario = a.salario; t.contratoFim = Math.max(t.contratoFim ?? 0, fimDaEpoca(dia, a.anos)); t.clausula = clausulaTreinador(t, a.salario, a.anos);
    t.moral = clamp((t.moral ?? 70) + U.moral_fica, 0, 100); delete t.querSair;
    if (a.clube < 0) t.moral = Math.max(t.moral, 60);
    return resolver(w, a, `${t.nome} fica: assinou até ${new Date(t.contratoFim * 864e5).getUTCFullYear()}, por ${dinheiro(a.salario)} por ano. A cláusula passa a ${dinheiro(t.clausula)}.`, dia, true);
  }
  const recusou = d === 'contrato' ? `${t.nome} recusou o novo contrato` : '';
  if (a.clube < 0) {
    if (d === 'deixar') {
      const txt = `${t.nome} saiu por mútuo acordo, sem custos para ninguém.`;
      mt.sair(c, t, dia, 'mutuo_acordo'); w.economia!.registar(dia, c, 'treinador_sai', `${t.nome} sai por mútuo acordo, a seu pedido`);
      w.economia!.ia.vaga(c, dia, Rng.de(w.semente, 'vaga', w.clubes[c].id, dia)); provisorio(w, c, dia);
      return resolver(w, a, txt, dia, true);
    }
    contra();
    return resolver(w, a, `${recusou ? `${recusou} e` : t.nome} continua contrariado: só sai quando um clube pagar a cláusula de ${dinheiro(t.clausula ?? 0)}.`, dia, true);
  }
  if (d !== 'deixar' && !recusou && !rng.chance(a.vontade)) return resolver(w, a, `${automatica ? 'Sem resposta tua, ' : ''}${t.nome} decidiu ficar. O ${quem} procura outro treinador.`, dia, true);
  // O outro clube já pode ter mudado de ideias ou ficado sem dinheiro.
  if (w.economia!.clubes.caixa[a.clube] < a.clausula) return resolver(w, a, `O ${quem} desistiu de ${t.nome}: já não tem como pagar a cláusula.`, dia, true);
  const txt = `${recusou ? `${recusou} e escolheu o` : `${t.nome} vai para o`} ${quem}. Recebemos ${dinheiro(comTecto(t.clausula ?? 0))} pela cláusula de rescisão.`;
  resolver(w, a, txt, dia, true);
  levar(w, t, a.clube, dia);
  return txt;
}

/** Fim de uma época (30 de Junho), daqui a `anos` anos. */
function fimDaEpoca(dia: number, anos: number): number {
  const d = new Date(dia * 864e5), y = d.getUTCFullYear() + (d.getUTCMonth() >= 5 ? 1 : 0);
  return Date.UTC(y + anos - 1, 5, 30) / 864e5;
}

/** Todos os dias: caem as conversas sem sentido e, passado o prazo, decide o treinador. */
export function diaTreinadores(w: World, dia: number) {
  const mt = w.economia?.mercadoT, c = w.motor?.clubeUtilizador ?? -1;
  if (!mt || c < 0) return;
  for (const a of [...mt.abordagensT]) {
    if (w.motor!.treinadores[c]?.id !== a.treinador) resolver(w, a, 'O assunto ficou resolvido.', dia, false);
    else if (dia >= a.prazo) decidirTreinador(w, a.id, 'esperar', dia, true);
  }
}

/** O que a interface mostra de uma decisão por tomar. */
export interface VistaAbordagemTreinador { id: number; nome: string; clube: string | null; prazo: string; clausula: string; contrato: string; resposta: string; fica: string }
export function vistaAbordagemTreinador(a: AbordagemTreinador, w: World): VistaAbordagemTreinador {
  return { id: a.id, nome: a.nome, clube: a.clube >= 0 ? w.clubes[a.clube].nome : null, prazo: dataPt(a.prazo), clausula: dinheiro(a.clausula), contrato: `${a.anos} anos · ${dinheiro(a.salario)}/ano`,
    resposta: a.p >= 0.7 ? 'deve aceitar' : a.p >= 0.4 ? 'está dividido' : 'inclina-se a sair', fica: a.vontade >= 0.65 ? 'O mais provável é sair' : a.vontade >= 0.4 ? 'Tanto pode sair como ficar' : 'O mais provável é ficar' };
}
