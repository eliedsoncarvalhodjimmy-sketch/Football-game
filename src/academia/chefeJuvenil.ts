// Trabalho do chefe de desenvolvimento juvenil no clube do utilizador (01/01/2027, pedido do utilizador): sobe jovens do Sub-18
// ao Sub-21 quando se justifica, renova os contratos de quem interessa e avisa antes de outro clube abordar um jovem nosso.
// Nessa altura o presidente escolhe: contrato profissional ou saída com a compensação de formação.
import { CHEFE_JUVENIL as C, CONTRATO_JUNIOR as CJ, JUNIORES as JN, LIMITES_JUVENIS as LJ, ALICIAMENTO as AL } from '../config/academia.ts';
import { CONTRATO as CONTRATO_J } from '../config/contratosJogador.ts';
import { POSICOES } from '../config/papeis.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import { elegivel } from '../mercado/politicaClube.ts';
import { ovrAlvoClube } from '../players/gerador.ts';
import { Rng } from '../core/rng.ts';
import { fimDeEpoca } from '../economia/contratos.ts';
import { valorBruto } from '../mercado/valor.ts';
import { eArea } from '../staff/efeitos.ts';
import type { World } from '../engine/world.ts';
import type { Mensagem } from '../gabinete/gabinete.ts';
import { ESC } from './academia.ts';

export interface Abordagem {
  id: number; jogador: number; /** Clube que se prepara para o abordar. */ clube: number; dia: number; prazo: number;
  /** Sem contrato profissional, ou com ele a acabar (pré-contrato noutro clube). */
  motivo: 'sem_contrato' | 'fim_contrato';
  salario: number; fim: number; compensacao: number; /** Probabilidade de assinar connosco. */ p: number;
  /** O que o chefe aconselha, e faz se não houver resposta. */ conselho: 'contrato' | 'deixar';
}
export type Decisao = 'contrato' | 'deixar';
export interface FeitoChefe { jogador: number; texto: string; grupo: string }

const GRUPO = (p: string) => (p === 'GR' ? 'GR' : ['DC', 'DD', 'DE', 'ALD', 'ALE'].includes(p) ? 'DEF' : ['PL', 'ED', 'EE'].includes(p) ? 'AVA' : 'MED');
const NOME_G: Record<string, string> = { GR: 'guarda-redes', DEF: 'defesas', MED: 'médios', AVA: 'avançados' };
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const euros = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;
const dataPt = (d: number) => new Date(d * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export const chefeJuvenil = (w: World, c: number) => w.economia?.staff.membros(c, 'chefe_juvenil')[0];

/** Livre para qualquer decisão do chefe: é nosso, não está emprestado nem assinou por outro clube. */
function nosso(w: World, j: number, c: number): boolean {
  const m = w.mercado, em = m?.contratos.emprestimo.get(j);
  return w.jogadores!.clube[j] === c && !em && !m?.comprometido(j);
}

/** Vale a pena segurar: potencial acima do corte de qualidade da academia, com `margem` a mais. */
function interessa(w: World, j: number, c: number, dia: number, margem = 0): boolean {
  const ac = w.academia!, x = ac.conselho(j, dia);
  return x !== 'libertar' && x !== 'vender' && w.jogadores!.pot[j] >= ac.potencialEsperado(c, dia) + margem;
}

/** Contrato que o clube oferece a um jovem: o mínimo da liga, ou parte do salário de mercado se já valer mais. */
function termos(w: World, j: number, c: number, dia: number): { salario: number; fim: number } {
  const st = w.jogadores!, m = w.mercado!, idade = st.idade(j, dia);
  const salario = Math.round(Math.max(st.salario[j], w.academia!.salarioMinimoJunior(c), CONTRATO_J.jovem_fraccao * m.salarioMercado(j, c, dia)) / 1000) * 1000;
  const anos = idade < CJ.idade ? C.contrato.anos_menor : Math.round(clamp(C.contrato.ate_idade - idade, C.contrato.minimo, C.contrato.anos));
  return { salario, fim: fimDeEpoca(w, c, dia + 60, anos) };
}

function assinar(w: World, j: number, c: number, dia: number, t: { salario: number; fim: number }) {
  const st = w.jogadores!, k = w.mercado!.contratos;
  if (!st.salario[j]) { k.aumentoJogos[j] = CONTRATO_J.jovem_aumento_jogos; if (k.formadoClube[j] < 0) k.formadoClube[j] = c; k.chegada[j] ||= dia; }
  st.salario[j] = t.salario; st.fimContrato[j] = t.fim;
}

// ---------------------------------------------------------------- todos os meses

/** Sobe do Sub-18 ao Sub-21 quem já tem nível ou valor para isso, ou quem falta na posição. */
export function promocoes(w: World, c: number, dia: number): FeitoChefe[] {
  const ac = w.academia!, st = w.jogadores!, P = C.promover, out: FeitoChefe[] = [];
  const pos = (j: number) => GRUPO(POSICOES[st.posNat[j]]);
  const podem = ac.sub18[c].filter((j) => nosso(w, j, c) && st.idade(j, dia) >= P.idade && !ac.desceu.some((x) => x.jogador === j && dia - x.dia < P.espera_dias))
    .sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
  const sobe = (j: number, texto: string) => { ac.subirAoSub21(j); out.push({ jogador: j, texto, grupo: 'Subiram ao Sub-21' }); };
  const ha = () => out.length < P.maximo && !ac.vagaEscalao(c, ESC.sub21) && ac.sub18[c].length > LJ.minimo_sub18;
  for (const j of podem) {
    if (!ha()) break;
    const x = ac.conselho(j, dia);
    if (x === 'promover_sub21' || x === 'promover_principal') sobe(j, 'já joga ao nível do Sub-21');
    else if (valorBruto(w, j, dia) >= JN.ia.subir_sub21_valor) sobe(j, 'o Sub-18 já é pouco para o que vale');
  }
  // O que falta no Sub-21: uma posição descoberta ou gente para competir.
  for (const j of podem) {
    if (!ha()) break;
    if (ac.escalao[j] !== ESC.sub18 || st.idade(j, dia) < LJ.sobe_idade) continue;
    const s21 = ac.sub21[c].filter((x) => st.clube[x] === c), g = pos(j), n = s21.filter((x) => pos(x) === g).length;
    // Não se tapa um buraco no Sub-21 abrindo outro no Sub-18.
    if (ac.sub18[c].filter((x) => pos(x) === g).length <= JN.pedidos.minimos[g]) continue;
    if (n < JN.pedidos.minimos[g]) sobe(j, `faltavam ${NOME_G[g]} no Sub-21`);
    else if (s21.length < JN.pedidos.minimo_escalao) sobe(j, 'o Sub-21 estava curto');
  }
  return out;
}

/** Renova os contratos dos jovens que interessam e acabam dentro do prazo, dentro da folga salarial. */
export function renovacoes(w: World, c: number, dia: number): FeitoChefe[] {
  const ac = w.academia!, st = w.jogadores!, m = w.mercado!, s = w.economia!.clubes, R = C.renovar, out: FeitoChefe[] = [];
  let folga = Math.max(0, s.orcSalarios[c] - s.folha[c]);
  const js = ac.jovens(c).filter((j) => nosso(w, j, c) && st.salario[j] > 0 && st.fimContrato[j] > dia && st.fimContrato[j] - dia <= R.dias && !m.contratos.listado[j]
    && !m.util?.activa(j) && !ac.abordagens.some((a) => a.jogador === j) && interessa(w, j, c, dia, R.margem) && !m.querSair(j, c, dia)).sort((a, b) => st.pot[b] - st.pot[a] || a - b);
  for (const j of js) {
    if (out.length >= R.maximo) break;
    const t = termos(w, j, c, dia), mais = t.salario - st.salario[j];
    if (t.fim <= st.fimContrato[j] || mais > folga) continue;
    folga -= mais;
    assinar(w, j, c, dia, t);
    out.push({ jogador: j, texto: `contrato até ${new Date(t.fim * 864e5).getUTCFullYear()} · ${euros(t.salario)}/ano`, grupo: 'Renovaram' });
  }
  return out;
}

/** O mês do chefe: o que fez sozinho, com a autonomia que tem. Sem chefe ninguém trata disto. */
export function mesChefeJuvenil(w: World, c: number, dia: number): FeitoChefe[] {
  const ac = w.academia;
  if (!ac || !w.mercado || !w.economia || !chefeJuvenil(w, c)) return [];
  ac.desceu = ac.desceu.filter((x) => dia - x.dia < C.promover.espera_dias);
  return [...(ac.chefe.promover ? promocoes(w, c, dia) : []), ...(ac.chefe.renovar ? renovacoes(w, c, dia) : [])];
}

// ---------------------------------------------------------------- abordagens de outros clubes

/** Outro clube prepara-se para abordar um jovem nosso: o chefe avisa e o presidente decide. */
export function avisarAbordagem(w: World, j: number, de: number, dia: number, motivo: Abordagem['motivo']): Abordagem | null {
  const ac = w.academia!, st = w.jogadores!, c = st.clube[j], A = C.abordagem;
  if (st.idade(j, dia) < AL.idade[0] || !nosso(w, j, c) || ac.abordagens.some((a) => a.jogador === j)) return null;
  if (ac.abordagens.length >= A.maximo || dia - ac.ultimaAbordagem < A.intervalo_dias) return null;
  const t = termos(w, j, c, dia), comp = ac.compensacao(j, de, dia);
  if (w.economia!.clubes.caixa[de] < comp) return null;
  // Pesa a diferença entre os clubes, a ambição e o trabalho com jovens do nosso chefe.
  const p = clamp(A.base - A.por_reputacao * Math.max(0, w.reputacao[de] - w.reputacao[c]) - A.por_ambicao * (st.oculto(j, 'amb') - 10) + A.por_chefe * eArea(w, c, 'jovens'), A.minimo, A.maximo_p);
  const a: Abordagem = { id: ++ac.seqAbordagem, jogador: j, clube: de, dia, prazo: dia + A.prazo_dias, motivo, ...t, compensacao: comp, p: Math.round(p * 100) / 100, conselho: interessa(w, j, c, dia) ? 'contrato' : 'deixar' };
  ac.abordagens.push(a);
  ac.ultimaAbordagem = dia;
  const nome = st.nomes[j], quem = w.clubes[de].nome;
  w.gabinete?.publicar({ dia, autor: 'juvenil', tipo: 'juvenil', quem: j, abord: a.id, titulo: `${quem} vai abordar ${nome}`, linhas: [
    `O ${quem} prepara-se para abordar ${nome} (${POSICOES[st.posNat[j]]}, ${Math.floor(st.idade(j, dia))} anos), que ${motivo === 'sem_contrato' ? 'ainda não tem contrato profissional' : `acaba contrato a ${dataPt(st.fimContrato[j])}`}.`,
    a.conselho === 'contrato' ? 'Aconselho que lhe ofereçamos contrato: tem futuro aqui.' : 'Aconselho que o deixemos ir: não o vejo na equipa principal.',
    `Sem resposta até ${dataPt(a.prazo)}, trato eu do assunto assim.`] } as Omit<Mensagem, 'id'>);
  return a;
}

/** Cumpre a decisão (do presidente, ou do chefe no fim do prazo). Devolve o que aconteceu. */
export function decidirAbordagem(w: World, c: number, id: number, d: Decisao, dia: number, automatica = false): string {
  const ac = w.academia!, st = w.jogadores!, a = ac.abordagens.find((x) => x.id === id);
  if (!a) throw new Error('Essa abordagem já foi resolvida.');
  ac.abordagens = ac.abordagens.filter((x) => x !== a);
  const nome = st.nomes[a.jogador], quem = w.clubes[a.clube].nome;
  if (!nosso(w, a.jogador, c) || !ac.escalao[a.jogador]) throw new Error(`${nome} já não está nos nossos escalões.`);
  let texto: string;
  if (d === 'contrato' && Rng.de(w.semente, 'abordagem', st.ids[a.jogador], a.dia).chance(a.p)) {
    assinar(w, a.jogador, c, dia, a);
    texto = `${nome} assinou connosco até ${new Date(a.fim * 864e5).getUTCFullYear()}, por ${euros(a.salario)} por ano. O ${quem} desistiu.`;
  } else if (w.economia!.clubes.caixa[a.clube] < a.compensacao) texto = `O ${quem} desistiu de ${nome}: já não tem como pagar a compensação.`;
  else {
    const inicio = d === 'contrato' ? `${nome} recusou o nosso contrato e escolheu o ${quem}` : `${nome} segue para o ${quem}`;
    if (a.motivo === 'sem_contrato') texto = `${inicio}. Recebemos ${euros(ac.transferirJovem(a.jogador, a.clube, dia))} de compensação pela formação.`;
    else {
      // Com contrato até ao fim da época: assina já pelo outro clube, sai quando o contrato acabar e a compensação paga-se na assinatura.
      const k = w.mercado!.contratos, e = w.economia!.clubes;
      k.preContrato[a.jogador] = a.clube;
      k.salarioPreContrato.set(a.jogador, Math.max(st.salario[a.jogador], Math.round(w.mercado!.salarioMercado(a.jogador, a.clube, dia) / 1000) * 1000));
      e.lancar(a.clube, 'aquisicoes', a.compensacao); e.lancar(c, 'transferencias', a.compensacao);
      texto = `${inicio} no fim do contrato, a ${dataPt(st.fimContrato[a.jogador])}. Recebemos já ${euros(a.compensacao)} de compensação pela formação.`;
    }
  }
  ac.resolvidas = [{ id, texto }, ...ac.resolvidas].slice(0, C.abordagem.registo);
  if (automatica || d === 'contrato') w.mercado?.util?.avisar(dia, `${automatica ? 'Sem resposta tua, a formação decidiu. ' : ''}${texto}`);
  return texto;
}

/** Uma vez por mês, um clube que tem lugar para ele pode preparar-se para levar um dos nossos jovens com futuro. */
export function sondagens(w: World, c: number, dia: number): Abordagem | null {
  const ac = w.academia!, st = w.jogadores!, m = w.mercado, e = w.economia, S = C.sondagem;
  if (!m || !e || new Date(dia * 864e5).getUTCDate() !== S.dia) return null;
  const rng = Rng.de(w.semente, 'sondagem', c, dia);
  if (!rng.chance(S.chance)) return null;
  const livre = (j: number) => !(st.salario[j] > 0) || (st.fimContrato[j] > dia && (st.fimContrato[j] - dia) / 30 <= CONTRATO_J.pre_contrato_meses);
  // Conta servirem ao clube que os quer, mesmo que aqui não tenham futuro (aí o chefe aconselha a deixar ir).
  const pais = w.clubes[c].pais, alvo = new Map<number, number>();
  for (let i = 0; i < w.clubes.length; i++) if (i !== c && w.liga[i] >= 0 && w.reputacao[i] >= w.reputacao[c] - S.margem_reputacao && !proibicaoContratar(e, i)) alvo.set(i, ovrAlvoClube(w, i) - AL.margem_potencial);
  // Quase sempre um clube do mesmo país ou do mesmo continente.
  const confL = new Map(w.pacotes.flatMap((p) => p.ligas.map((l) => [l, p.manifest.confederacao] as const))), conf = confL.get(w.liga[c]);
  const longe = rng.chance(S.outro_continente), perto = (i: number) => w.clubes[i].pais === pais || confL.get(w.liga[i]) === conf;
  if (!longe) for (const i of [...alvo.keys()]) if (!perto(i)) alvo.delete(i);
  // Menor de 18 anos: só um clube do mesmo país (regra da FIFA para menores).
  const quer = (i: number, j: number) => st.pot[j] >= alvo.get(i)! && (w.clubes[i].pais === pais || st.idade(j, dia) >= 18);
  const js = ac.jovens(c).filter((j) => nosso(w, j, c) && st.idade(j, dia) >= AL.idade[0] && livre(j) && !m.util?.activa(j) && [...alvo.keys()].some((i) => quer(i, j))).sort((a, b) => a - b);
  const peso = (j: number) => (1 + Math.max(0, st.pot[j] - ac.potencialEsperado(c, dia))) * (ac.destaques.has(j) ? S.peso_destaque : 1);
  let x = rng.next() * js.reduce((t, j) => t + peso(j), 0);
  const j = js.find((k) => (x -= peso(k)) <= 0);
  if (j === undefined) return null;
  let cs = [...alvo.keys()].filter((i) => quer(i, j) && elegivel(w, i, j));
  const daqui = cs.filter((i) => w.clubes[i].pais === pais);
  if (daqui.length && rng.chance(S.mesmo_pais)) cs = daqui;
  return cs.length ? avisarAbordagem(w, j, cs[rng.int(0, cs.length - 1)], dia, st.salario[j] > 0 ? 'fim_contrato' : 'sem_contrato') : null;
}

/** Todos os dias: caem as abordagens que deixaram de fazer sentido e o chefe decide as que passaram do prazo. */
export function diaAbordagens(w: World, c: number, dia: number) {
  const ac = w.academia!, st = w.jogadores!;
  for (const a of [...ac.abordagens]) {
    const j = a.jogador, mudou = st.clube[j] !== c || !ac.escalao[j] || (a.motivo === 'sem_contrato' ? st.salario[j] > 0 : st.fimContrato[j] - dia > C.renovar.dias);
    if (mudou) { ac.abordagens = ac.abordagens.filter((x) => x !== a); ac.resolvidas = [{ id: a.id, texto: 'O assunto ficou resolvido.' }, ...ac.resolvidas].slice(0, C.abordagem.registo); }
    else if (dia >= a.prazo) decidirAbordagem(w, c, a.id, a.conselho, dia, true);
  }
  sondagens(w, c, dia);
}

/** O que a interface mostra de uma abordagem por decidir. */
export interface VistaAbordagem { id: number; jogador: string; nome: string; pos: string; idade: number; ovr: number; clube: string; prazo: string; contrato: string; compensacao: string; /** O que deve responder ao nosso contrato. */ resposta: string; conselho: Decisao; sai: string }
export function vistaAbordagem(w: World, a: Abordagem, dia: number): VistaAbordagem {
  const st = w.jogadores!, j = a.jogador, [alto, baixo] = C.abordagem.nivel;
  return { id: a.id, jogador: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j), clube: w.clubes[a.clube].nome, prazo: dataPt(a.prazo),
    contrato: `até ${new Date(a.fim * 864e5).getUTCFullYear()} · ${euros(a.salario)}/ano`, compensacao: euros(a.compensacao), conselho: a.conselho,
    resposta: a.p >= alto ? 'deve assinar' : a.p >= baixo ? 'está dividido' : 'inclina-se a sair', sai: a.motivo === 'sem_contrato' ? 'sai já' : `sai a ${dataPt(st.fimContrato[j])}` };
}
