// Orientações do presidente ao treinador (18/12/2026): utilizar mais um jogador, apostar nos jovens, nos jovens da
// academia ou num esquema táctico. Ficam no motor (`MotorMundo.orientacoes`) com a decisão do treinador.
import { ORIENTACOES as O } from '../config/balneario.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { Rng } from '../core/rng.ts';
import { cumprirOrdem, decidirOrientacao } from '../coaches/interferencia.ts';
import { PREPARACAO } from '../config/staffEfeitos.ts';
import { FASES_CT } from '../config/match2d/ct.ts';
import { TENDENCIA } from '../config/rotacao.ts';
import { LEITURA } from '../config/cargaFisica.ts';
import { PROFUNDIDADE } from '../config/profundidade.ts';
import { cargaEm } from '../match/carga.ts';
import { tendenciaRodar, type OrientacaoOnze } from '../match/onze.ts';
import type { OrientacaoDada } from '../match/motorMundo.ts';
import type { World } from '../engine/world.ts';
import { apostasDoJogo } from './apostas.ts';
import { rotacaoOrdenada } from './ordens.ts';

export type TipoOrientacao = OrientacaoDada['tipo'];

/** Orientações válidas (dadas ao treinador actual, aceites ou em parte) do clube do utilizador. */
export function orientacoesActivas(w: World, c: number): OrientacaoDada[] {
  const m = w.motor;
  if (!m || c !== m.clubeUtilizador) return [];
  const t = m.treinadores[c];
  return m.orientacoes.filter((o) => o.treinador === t.id && o.decisao !== 'ignora');
}

/** Pesos e esquema para a escolha do onze do clube (undefined: nenhuma orientação activa). `jogo`: as ordens sobre o onze só valem em jogos
 *  oficiais, e as «só para o próximo jogo» não contam nos seguintes (previsões). */
export function orientacaoOnze(w: World, c: number, dia: number, jogo: 'proximo' | 'seguinte' | 'amigavel' = 'proximo'): OrientacaoOnze | undefined {
  const os = orientacoesActivas(w, c);
  if (!os.length) return undefined;
  const st = w.jogadores!, fc = w.mercado?.contratos.formadoClube;
  const f = (o: OrientacaoDada, k: { aceita: number; parcial: number }) => (o.decisao === 'aceita' ? k.aceita : k.parcial);
  const jog = new Map<number, number>();
  for (const o of os) if (o.tipo === 'jogador' && o.j !== undefined) jog.set(o.j, f(o, O.jogador));
  const jov = os.find((o) => o.tipo === 'jovens'), aca = os.find((o) => o.tipo === 'academia'), form = os.find((o) => o.tipo === 'formacao');
  const out: OrientacaoOnze = {};
  // Prompt 32: jogadores a poupar e com minutos limitados.
  for (const o of os) if (o.tipo === 'poupar' && o.j !== undefined) jog.set(o.j, f(o, O.poupar));
  const lim = new Map(os.filter((o) => o.tipo === 'limitar' && o.j !== undefined).map((o) => [o.j!, (o.minutos ?? 60) + (o.decisao === 'parcial' ? O.limitar.limite_parcial : 0)]));
  if (lim.size) out.limite = (j) => lim.get(j) ?? 90;
  if (jog.size || jov || aca) out.peso = (j) => {
    let p = jog.get(j) ?? 1;
    const idade = st.idade(j, dia);
    if (jov && idade <= O.jovens.idade + 1) p *= f(jov, O.jovens);
    if (aca && fc && fc[j] === c && idade <= O.academia.idade + 1) p *= f(aca, O.academia);
    return p;
  };
  if (jov || aca || os.some((o) => o.tipo === 'jogador')) out.apostar = (cand, imp) => apostasDoJogo(w, c, dia, cand, imp, form?.decisao === 'aceita' ? form.formacao : undefined);
  const ord = jogo === 'amigavel' ? undefined : os.find((o) => (o.tipo === 'mais_forte' || o.tipo === 'rodar') && !(o.umJogo && jogo === 'seguinte'));
  if (ord?.tipo === 'mais_forte') { out.maisForte = true; out.pesoOrdem = out.peso ? (j) => Math.min(1, jog.get(j) ?? 1) : undefined; }
  if (ord?.tipo === 'rodar') out.rodar = (cand, imp, certos) => rotacaoOrdenada(w, c, dia, cand, imp, certos, (ord.jogos ?? 0) > 0 || jogo === 'seguinte');
  if (form?.formacao) { out.formacao = form.formacao; if (form.decisao === 'parcial') out.bonusFormacao = O.formacao.parcial_bonus; }
  return out;
}

/** Prioridade entre competições que o treinador aceitou (peso 1, ou metade se aceitou em parte). */
export function prioridadeActiva(w: World): { alvo: string; peso: number } | null {
  const m = w.motor;
  if (!m || m.clubeUtilizador < 0) return null;
  const o = orientacoesActivas(w, m.clubeUtilizador).find((x) => x.tipo === 'prioridade');
  return o?.alvo ? { alvo: o.alvo, peso: o.decisao === 'aceita' ? 1 : 0.5 } : null;
}
/** Pontos que a política de rotação pedida soma à tendência do treinador. */
export function politicaRotacao(w: World, c: number): number {
  const o = orientacoesActivas(w, c).find((x) => x.tipo === 'rotacao');
  return o?.alvo ? (TENDENCIA.politica[o.alvo] ?? 0) * (o.decisao === 'aceita' ? 1 : 0.5) : 0;
}

const POR_JOGADOR: TipoOrientacao[] = ['jogador', 'poupar', 'limitar'];
/** Razão do treinador quando não faz (tudo) o que lhe pediram sobre a carga da equipa. */
function razaoTreinador(w: World, c: number, dia: number, tipo: TipoOrientacao, j: number | undefined, alvo: string | undefined, tendencia: number, recusa: boolean): string | undefined {
  const st = w.jogadores!;
  if (j !== undefined && (tipo === 'poupar' || tipo === 'limitar')) {
    const x = cargaEm(st, j, dia), nome = st.nomes[j];
    if (x.c >= LEITURA.verde && x.f < LEITURA.fadiga_alta) return `${nome} está fresco (condição ${Math.round(x.c)}, fadiga ${Math.round(x.f)}): não vejo razão para o poupar.`;
    const pos = st.posNat[j], alt = (w.plantel[c] ?? []).some((k) => k !== j && st.clube[k] === c && st.posNat[k] === pos && st.ovrNat(k) >= st.ovrNat(j) - PROFUNDIDADE.margem);
    return alt ? `Prefiro gerir ${nome} à minha maneira, jogo a jogo.` : `Não tenho outra solução pronta para o lugar de ${nome}.`;
  }
  if (j !== undefined && tipo === 'jogador') {
    const o = (w.plantel[c] ?? []).filter((k) => st.clube[k] === c).map((k) => st.ovrNat(k)).sort((a, b) => b - a)[10] ?? 0, dif = o - st.ovrNat(j), nome = st.nomes[j];
    return recusa ? (dif > 10 ? `${nome} ainda não está ao nível da equipa.` : 'Quem joga decido eu: há outros mais prontos para esse lugar.') : `Vou dar-lhe minutos, mas não prometo a titularidade${dif > 10 ? ': ainda lhe falta nível' : ''}.`;
  }
  if (tipo === 'jovens' || tipo === 'academia') return recusa ? 'Preciso de resultados já: os jovens jogam quando o merecerem.' : 'Vou abrir-lhes espaço aos poucos, sem mudar meia equipa.';
  if (tipo === 'rotacao') return alvo === 'muita' ? (tendencia < 45 ? 'Acredito em rotinas: a equipa rende mais quando joga junta.' : 'O plantel não dá para rodar tanto.') : 'Se não rodarmos, pagamos em lesões na Primavera.';
  if (tipo === 'prioridade') return 'Entramos em todas as provas para ganhar; não vou largar nenhuma.';
  return undefined;
}

/** Dá (ou retira, `activa` false) uma orientação; o treinador decide na hora. Devolve a decisão (null ao retirar). */
export function orientar(w: World, c: number, dia: number, tipo: TipoOrientacao, activa: boolean, j?: number, formacao?: string, extra: { alvo?: string; minutos?: number; ordem?: boolean; umJogo?: boolean } = {}): OrientacaoDada | null {
  const m = w.motor!, t = m.treinadores[c];
  const doOnze = (x: TipoOrientacao) => x === 'mais_forte' || x === 'rodar', ordem = doOnze(tipo) || (tipo === 'academia' && !!extra.ordem);
  // A equipa mais forte e a rotação excluem-se: a última ordem substitui a outra.
  const igual = (o: OrientacaoDada) => (activa && doOnze(tipo) ? doOnze(o.tipo) : o.tipo === tipo) && (!POR_JOGADOR.includes(tipo) || o.j === j);
  // Uma orientação do mesmo tipo (o mesmo jogador) substitui a anterior.
  m.orientacoes = m.orientacoes.filter((o) => !igual(o) && o.treinador === t.id);
  if (!activa) return null;
  if (POR_JOGADOR.includes(tipo)) {
    if (j === undefined || w.jogadores!.clube[j] !== c) throw new Error('O jogador não é do teu clube.');
    const max = O[tipo as 'jogador' | 'poupar' | 'limitar'].max_jogadores;
    if (m.orientacoes.filter((o) => o.tipo === tipo).length >= max) throw new Error(`No máximo ${max} jogadores de cada vez.`);
  }
  if (tipo === 'limitar' && !O.limitar.minutos.includes(extra.minutos ?? 0)) throw new Error('Limite de minutos desconhecido.');
  if ((tipo === 'prioridade' && !O.prioridades[extra.alvo ?? '']) || (tipo === 'rotacao' && !O.politicas[extra.alvo ?? ''])) throw new Error('Opção desconhecida.');
  if (tipo === 'formacao' && (!formacao || !FORMACAO_POR_ID[formacao])) throw new Error('Esquema desconhecido.');
  if (!m.relacao) throw new Error('Sem relação com o treinador.');
  if (ordem) {
    cumprirOrdem(t, m.relacao, O.ordem.peso, O.ordem.conflito);
    const o: OrientacaoDada = { tipo, ordem: true, ...(extra.umJogo && doOnze(tipo) ? { umJogo: true } : {}), decisao: 'aceita', dia, treinador: t.id };
    m.orientacoes.push(o);
    return o;
  }
  const rng = Rng.de(w.semente, 'orientacao', dia, tipo, j ?? formacao ?? extra.alvo ?? '', m.orientacoes.length);
  const decisao = decidirOrientacao(t, m.relacao, O.peso[tipo], rng);
  const motivo = decisao === 'aceita' ? undefined : razaoTreinador(w, c, dia, tipo, j, extra.alvo, tendenciaRodar(t), decisao === 'ignora');
  const o: OrientacaoDada = { tipo, ...(j !== undefined ? { j } : {}), ...(formacao ? { formacao } : {}), ...(extra.alvo ? { alvo: extra.alvo } : {}), ...(extra.minutos ? { minutos: extra.minutos } : {}), ...(motivo ? { motivo } : {}), decisao, dia, treinador: t.id };
  m.orientacoes.push(o);
  return o;
}

/** Sugere (ou retira, null) o foco do treino das próximas semanas (Prompt 31): gasta capital junto do treinador, que decide. */
export function sugerirFoco(w: World, c: number, dia: number, fase: string | null): void {
  const m = w.motor!, S = PREPARACAO.sugestao;
  if (fase === null) { m.focoTreino = null; return; }
  if (!(FASES_CT as string[]).includes(fase)) throw new Error('Fase de treino desconhecida.');
  if (!m.relacao) throw new Error('Sem relação com o treinador.');
  m.focoTreino = { fase, ate: dia + S.dias, decisao: decidirOrientacao(m.treinadores[c], m.relacao, S.peso, Rng.de(w.semente, 'foco-treino', dia, fase)) };
}
