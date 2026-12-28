// Planeamento de Mercado (24/12/2026; simplificado a 27/12/2026; regras em config/objectivosAreas.ts e
// config/focoMercado.ts): a 30 de Junho, depois da reunião de objectivos, o chefe de recrutamento explica as posições e
// os perfis que faltam, com a prioridade de cada um, e recomenda uma abordagem de mercado; o presidente escolhe-a.
// Sem decisão em `prazo_dias`, fica a recomendada. Os clubes da IA já planeiam o mercado pelo arquétipo (planos de
// recrutamento). Determinístico.
import { OBJ_AREAS as K, AREAS } from '../config/objectivosAreas.ts';
import { FOCOS, type FocoMercado } from '../config/focoMercado.ts';
import { NOME_POSICAO, POSICOES, type Posicao } from '../config/papeis.ts';
import { Rng } from '../core/rng.ts';
import { prioridadesComFoco, recomendarFoco } from '../scouting/focoMercado.ts';
import type { MotivoNecessidade } from '../mercado/planoPlantel.ts';
import type { PerfilRecrutamento } from '../scouting/planoRecrutamento.ts';
import type { ObjectivosEpoca } from './objectivos.ts';
import type { World } from '../engine/world.ts';

/** Uma posição a reforçar: prioridade (1 Crítica … 5 Muito baixa), porquê e o perfil que falta. */
export interface PosicaoPlano { pos: Posicao; prioridade: number; motivo: MotivoNecessidade; porque: string; perfil: PerfilRecrutamento; idade: [number, number] }
export interface PlanoMercado {
  ano: number; dia: number; decidido: number; modo: 'presidente' | 'automatico' | null;
  posicoes: PosicaoPlano[];
  /** Abordagem de mercado: a recomendada pelo chefe (e porquê) e a escolhida. */
  recomendado: FocoMercado; recPorque: string; foco: FocoMercado | null;
}
/** A decisão do presidente. `posicoes` e `vendas` só vêm em comandos anteriores a 27/12/2026 (as posições retiradas ou
 *  acrescentadas continuam a valer; as vendas propostas deixaram de existir). */
export interface EscolhaPlaneamento { foco?: FocoMercado; posicoes?: { pos: string; retirada: boolean; idadeMax: number }[]; vendas?: number[] }

const P = K.planeamento;
const PORQUE: Record<MotivoNecessidade, string> = { profundidade: 'Falta gente na posição', qualidade: 'Subir o nível do titular', sucessao: 'Preparar o sucessor', alternativa: 'Falta uma alternativa pronta para rodar' };

/** Dia do Planeamento de Mercado da época `ano`. */
export const diaPlaneamento = (ano: number) => Math.round(Date.UTC(ano, P.mes, P.dia) / 864e5);

/** O plano que o chefe de recrutamento leva à reunião (a partir dos objectivos fixados). */
export function proporPlaneamento(w: World, c: number, dia: number, o: ObjectivosEpoca): PlanoMercado {
  const m = w.mercado!, areas = o.prioridades ?? [...K.padrao], nec = m.planos.obter(c, dia).necessidades;
  const posicoes = (m.recrutamento.porClube.get(c)?.prioridades ?? []).slice(0, P.max_posicoes).map((x, i): PosicaoPlano & { i: number } => {
    const area = areas[AREAS.indexOf(x.motivo === 'sucessao' ? 'base' : 'nacional')] ?? 3;
    const prioridade = Math.max(1, Math.min(5, (P.prioridade_motivo[x.motivo] ?? 3) + (area === 1 ? -1 : area >= 4 ? 1 : 0)));
    const texto = nec.find((n) => n.pos === x.pos)?.texto.replace(/^[A-Z]+: /, '');
    return { i, pos: x.pos, prioridade, motivo: x.motivo, porque: texto ? (x.motivo === 'sucessao' ? `Preparar a sucessão: ${texto}` : texto[0].toUpperCase() + texto.slice(1)) : PORQUE[x.motivo], perfil: x.perfil, idade: [...x.idade] };
  }).sort((a, b) => a.prioridade - b.prioridade || a.i - b.i).map(({ i: _i, ...q }) => q);
  const rec = recomendarFoco(w, c, dia);
  return { ano: o.ano, dia, decidido: 0, modo: null, posicoes, recomendado: rec.foco, recPorque: rec.porque, foco: null };
}

/** Aplica a decisão: a abordagem passa ao plano de recrutamento (idades-alvo, nomes, conselhos e ligas dos olheiros). */
export function aplicarPlaneamento(w: World, c: number, p: PlanoMercado, x: EscolhaPlaneamento, dia: number, modo: 'presidente' | 'automatico') {
  if (x.foco !== undefined && !FOCOS.includes(x.foco)) throw new Error('Abordagem de mercado inválida.');
  const m = w.mercado, plano = m?.recrutamento.porClube.get(c);
  if (x.posicoes) {
    if (x.posicoes.some((q) => !(POSICOES as readonly string[]).includes(q.pos))) throw new Error('Posição inválida.');
    p.posicoes = x.posicoes.filter((q) => !q.retirada).map((q) => p.posicoes.find((y) => y.pos === q.pos)
      ?? { pos: q.pos as Posicao, prioridade: 3, motivo: 'qualidade', porque: 'Pedida pelo presidente', perfil: plano?.perfil ?? 'rendimento', idade: [18, q.idadeMax] });
  }
  p.foco = x.foco ?? p.recomendado;
  p.decidido = dia; p.modo = modo;
  if (!m || !plano) return;
  plano.foco = p.foco;
  plano.prioridades = prioridadesComFoco(p.posicoes.map((q) => plano.prioridades.find((y) => y.pos === q.pos)
    ?? { pos: q.pos, motivo: q.motivo, perfil: q.perfil, horizonte: plano.horizonte, idade: q.idade, texto: `${(NOME_POSICAO[q.pos] ?? q.pos).toLowerCase()}: pedida pelo presidente` }), p.foco);
  if (!m.scouting.fixas.has(c)) {
    m.scouting.atribuir(c, Rng.de(w.semente, 'scouts-foco', w.clubes[c].id, p.ano), plano.perfil);
    plano.ligas = [...new Set(m.scouting.atribuicao[c] ?? [])];
  }
}

/** Gravações anteriores a 27/12/2026: o planeamento em curso passa ao formato novo (as posições mantêm-se). */
export function migrarPlaneamento(w: World, c: number, p: PlanoMercado, o: ObjectivosEpoca | undefined, dia: number): PlanoMercado {
  if (p.recomendado) return p;
  const n = proporPlaneamento(w, c, dia, o ?? ({ ano: p.ano } as ObjectivosEpoca));
  return { ...n, ano: p.ano, dia: p.dia, decidido: p.decidido, modo: p.modo };
}
