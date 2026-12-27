// Orientações do presidente ao treinador (18/12/2026): utilizar mais um jogador, apostar nos jovens, nos jovens da
// academia ou num esquema táctico. Ficam no motor (`MotorMundo.orientacoes`) com a decisão do treinador.
import { ORIENTACOES as O } from '../config/balneario.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { Rng } from '../core/rng.ts';
import { decidirOrientacao } from '../coaches/interferencia.ts';
import { PREPARACAO } from '../config/staffEfeitos.ts';
import { FASES_CT } from '../config/match2d/ct.ts';
import type { OrientacaoOnze } from '../match/onze.ts';
import type { OrientacaoDada } from '../match/motorMundo.ts';
import type { World } from '../engine/world.ts';

export type TipoOrientacao = OrientacaoDada['tipo'];

/** Orientações válidas (dadas ao treinador actual, aceites ou em parte) do clube do utilizador. */
export function orientacoesActivas(w: World, c: number): OrientacaoDada[] {
  const m = w.motor;
  if (!m || c !== m.clubeUtilizador) return [];
  const t = m.treinadores[c];
  return m.orientacoes.filter((o) => o.treinador === t.id && o.decisao !== 'ignora');
}

/** Pesos e esquema para a escolha do onze do clube (undefined: nenhuma orientação activa). */
export function orientacaoOnze(w: World, c: number, dia: number): OrientacaoOnze | undefined {
  const os = orientacoesActivas(w, c);
  if (!os.length) return undefined;
  const st = w.jogadores!, fc = w.mercado?.contratos.formadoClube;
  const f = (o: OrientacaoDada, k: { aceita: number; parcial: number }) => (o.decisao === 'aceita' ? k.aceita : k.parcial);
  const jog = new Map<number, number>();
  for (const o of os) if (o.tipo === 'jogador' && o.j !== undefined) jog.set(o.j, f(o, O.jogador));
  const jov = os.find((o) => o.tipo === 'jovens'), aca = os.find((o) => o.tipo === 'academia'), form = os.find((o) => o.tipo === 'formacao');
  const out: OrientacaoOnze = {};
  if (jog.size || jov || aca) out.peso = (j) => {
    let p = jog.get(j) ?? 1;
    const idade = st.idade(j, dia);
    if (jov && idade <= O.jovens.idade + 1) p *= f(jov, O.jovens);
    if (aca && fc && fc[j] === c && idade <= O.academia.idade + 1) p *= f(aca, O.academia);
    return p;
  };
  if (form?.formacao) { out.formacao = form.formacao; if (form.decisao === 'parcial') out.bonusFormacao = O.formacao.parcial_bonus; }
  return out;
}

/** Dá (ou retira, `activa` false) uma orientação; o treinador decide na hora. Devolve a decisão (null ao retirar). */
export function orientar(w: World, c: number, dia: number, tipo: TipoOrientacao, activa: boolean, j?: number, formacao?: string): OrientacaoDada | null {
  const m = w.motor!, t = m.treinadores[c];
  const igual = (o: OrientacaoDada) => o.tipo === tipo && (tipo !== 'jogador' || o.j === j);
  // Uma orientação do mesmo tipo (o mesmo jogador) substitui a anterior.
  m.orientacoes = m.orientacoes.filter((o) => !igual(o) && o.treinador === t.id);
  if (!activa) return null;
  if (tipo === 'jogador') {
    if (j === undefined || w.jogadores!.clube[j] !== c) throw new Error('O jogador não é do teu clube.');
    if (m.orientacoes.filter((o) => o.tipo === 'jogador').length >= O.jogador.max_jogadores) throw new Error(`No máximo ${O.jogador.max_jogadores} jogadores de cada vez.`);
  }
  if (tipo === 'formacao' && (!formacao || !FORMACAO_POR_ID[formacao])) throw new Error('Esquema desconhecido.');
  if (!m.relacao) throw new Error('Sem relação com o treinador.');
  const rng = Rng.de(w.semente, 'orientacao', dia, tipo, j ?? formacao ?? '', m.orientacoes.length);
  const decisao = decidirOrientacao(t, m.relacao, O.peso[tipo], rng);
  const o: OrientacaoDada = { tipo, ...(j !== undefined ? { j } : {}), ...(formacao ? { formacao } : {}), decisao, dia, treinador: t.id };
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
