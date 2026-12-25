// Promoções na equipa técnica do utilizador (15/12/2026): o adjunto, o treinador do Sub-21 ou do Sub-18 passa a treinador
// principal (o actual sai por mútuo acordo ou por resultados); o do Sub-21 ou Sub-18 passa a adjunto (troca de cargo com o
// adjunto actual, se houver).
import { Rng } from '../core/rng.ts';
import { PERFIS } from '../config/treinadores.ts';
import { MERCADO_TREINADORES as MT } from '../config/mercadoTreinadores.ts';
import type { AtributoStaff } from '../config/cargos.ts';
import type { AtributoTreinador } from '../config/treinadores.ts';
import type { Treinador } from '../coaches/store.ts';
import type { MembroStaff } from './staff.ts';
import type { World } from '../engine/world.ts';

export type DestinoPromocao = 'principal' | 'assistente';
const PODE: Record<DestinoPromocao, string[]> = { principal: ['treinador_assistente', 'treinador_sub21', 'treinador_sub18'], assistente: ['treinador_sub21', 'treinador_sub18'] };
/** Atributo do treinador principal ← atributo do staff (o inverso do que o adjunto cobre). */
const DO_STAFF: Record<AtributoTreinador, AtributoStaff> = { tactica: 'conhecimento_tactico', motivacao: 'motivacao', desenvolvimento: 'treino', disciplina: 'disciplina', adaptabilidade: 'flexibilidade', gestao: 'gestao_pessoas', jovens: 'trabalho_jovens' };

export const destinosPromocao = (m: MembroStaff): DestinoPromocao[] => (['principal', 'assistente'] as const).filter((d) => PODE[d].includes(m.cargo));

/** O membro do staff como treinador principal: atributos equivalentes, estilo e esquema dele (ou o perfil mais próximo). */
export function treinadorDoStaff(w: World, c: number, m: MembroStaff): Treinador {
  const perfil = PERFIS.find((p) => p.id === m.estilo?.estilo) ?? PERFIS[0];
  const atributos = Object.fromEntries((Object.keys(DO_STAFF) as AtributoTreinador[]).map((a) => [a, m.atributos[DO_STAFF[a]] ?? 10])) as Treinador['atributos'];
  const med = (atributos.tactica + atributos.motivacao + atributos.desenvolvimento + atributos.gestao + atributos.disciplina) / 5;
  const formacoes = m.estilo ? [m.estilo.esquema, ...perfil.formacoes.filter((f) => f !== m.estilo!.esquema)] : [...perfil.formacoes];
  return {
    id: m.id, nome: m.nome, pais: m.pais ?? w.clubes[c].pais, clube: -1, perfil: perfil.id, atributos, formacoes, instrucoes: { ...perfil.instrucoes }, papeis: { ...perfil.papeis },
    origem: m.origem, idade: m.idade, reputacao: Math.max(1, Math.min(100, Math.round(MT.reputacao_clube * w.reputacao[c] * 0.8 + MT.reputacao_atributos * (med - 10)))),
    carreira: [], daCasa: c, ...(m.exJogador ? { exJogador: m.exJogador } : {}),
  } as Treinador;
}

/** Aplica a promoção (lança erro se não puder). */
export function promover(w: World, c: number, membro: string, para: DestinoPromocao, motivo: 'mutuo_acordo' | 'resultados', dia: number) {
  const e = w.economia!, sm = e.staff;
  const m = (sm.porClube[c] ?? []).find((x) => x.id === membro);
  if (!m) throw new Error('Esse membro não é do teu staff.');
  if (!PODE[para].includes(m.cargo)) throw new Error(para === 'principal' ? 'Só o adjunto e os treinadores do Sub-21 e do Sub-18 podem ser promovidos a treinador principal.' : 'Só os treinadores do Sub-21 e do Sub-18 podem ser promovidos a adjunto.');
  sm.renovacoes.delete(m.id);
  if (para === 'principal') {
    const t = treinadorDoStaff(w, c, m);
    sm.porClube[c] = sm.porClube[c].filter((x) => x !== m);
    e.mercadoT.despedir(c, dia, motivo, Rng.de(w.semente, 'promover-treinador', dia, m.id), `promoção de ${m.nome}`, t);
    return;
  }
  const actual = sm.porClube[c].find((x) => x.cargo === 'treinador_assistente');
  const antigo = m.cargo;
  m.cargo = 'treinador_assistente';
  m.salario = Math.max(m.salario, sm.salario(c, 'treinador_assistente', m.nivel, e.clubes.receitaPrevista[c]));
  if (actual) actual.cargo = antigo;
  e.registar(dia, c, 'staff', `promove ${m.nome} a treinador adjunto${actual ? ` (${actual.nome} passa para o lugar dele)` : ''}`, m.salario);
}
