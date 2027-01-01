// Contratar e despedir staff no clube do utilizador: as contas e a passagem de um clube para o outro (31/12/2026: juntas aqui
// para servirem também a equipa técnica que o treinador pede).
import { semCaixa } from '../economia/calendario37.ts';
import { Rng } from '../core/rng.ts';
import { comTecto } from '../coaches/assedio.ts';
import { STAFF as S } from '../config/staff.ts';
import { CARGOS_DO_GRUPO } from '../config/staffOvr.ts';
import { STAFF_UTILIZADOR as SU } from '../config/negociacaoUtilizador.ts';
import { tectoOlheiro } from '../economia/infra23.ts';
import { nivelDoOvr } from './fichas.ts';
import { grupoDaFuncao } from './quadro.ts';
import type { MembroStaff } from './staff.ts';
import type { World } from '../engine/world.ts';

/** Proposta a staff ou treinador de fora (21/12/2026). `custo`: compensação ao clube/federação (cláusula do treinador). */
export interface PropostaPessoa { tipo: 'staff' | 'treinador'; custo: number; salario: number; aceita: number; impedimento: string | null; substitui?: string }

/** Alguém do quadro alargado, como membro do staff (sem o tirar de lá). */
export function acharQuadro(w: World, id: string): { mb: MembroStaff; o: number; quadro: number } | null {
  const i = w.quadro.indice(id);
  if (i < 0) return null;
  const p = w.quadro.pessoa(i);
  return { o: p.clube, quadro: i, mb: { id: p.id, nome: p.nome, cargo: CARGOS_DO_GRUPO[grupoDaFuncao(p.funcao)]?.[0] ?? 'coach', nivel: 10, atributos: {}, salario: p.salario, contratoFim: p.fim, clube: p.clube, idade: p.idade, pais: p.pais, origem: p.real ? 'real' : 'gerado' } };
}

/** Quem está fora do staff do utilizador: livre, noutro clube ou no quadro alargado (também no dele). */
export function acharStaffFora(w: World, id: string): { mb: MembroStaff; o: number; quadro: number } {
  const sm = w.economia!.staff;
  const l = sm.livres.find((x) => x.id === id);
  if (l) return { mb: l, o: -1, quadro: -1 };
  for (let k = 0; k < sm.porClube.length; k++) { const m = (sm.porClube[k] ?? []).find((x) => x.id === id); if (m) return { mb: m, o: k, quadro: -1 }; }
  const q = acharQuadro(w, id);
  if (!q) throw new Error('Esse membro do staff já não existe.');
  return q;
}

/** Proposta a um membro do staff de outro clube ou livre. `troca`: entra no lugar de quem lá está; `segue`: soma à vontade
 *  de deixar o clube (quem já trabalhou com o treinador). */
export function propostaStaff(w: World, c: number, id: string, troca = false, segue = 0): PropostaPessoa {
  const e = w.economia!, sm = e.staff;
  const { mb, o, quadro } = acharStaffFora(w, id), nivel = nivelDoOvr(w.fichas.ovrDe(mb.id));
  const semLugar = quadro >= 0 && !CARGOS_DO_GRUPO[w.fichas.nomeGrupo(w.fichas.linha(mb.id))];
  const qd = e.nivel(c, 'recrutamento'), max = sm.vagas(c, mb.cargo);
  const tem = (sm.porClube[c] ?? []).filter((x) => x.cargo === mb.cargo).length;
  const salario = Math.round(sm.salarioDe(c, mb) * (o >= 0 ? SU.aliciar_salario : 1));
  const custo = o >= 0 && o !== c ? Math.round(comTecto(S.compensacao * mb.salario)) : 0;
  // Aceita pela reputação do clube face à do clube actual (e pelo aumento de salário).
  const x = o >= 0 ? (w.reputacao[c] - w.reputacao[o] + SU.aliciar_folga) / SU.aliciar_escala + 2 * (salario / Math.max(1, mb.salario) - 1) + segue : 3;
  const aceita = Math.round(100 / (1 + Math.exp(-x)));
  const impedimento = semLugar ? 'O teu staff não tem lugar para essa função.' : mb.cargo === 'olheiro' && nivel > tectoOlheiro(qd, w.reputacao[c]) ? `O Departamento de Scouting (qualidade ${qd}) não atrai olheiros deste nível.`
    : !max ? 'O clube não tem lugar para esse cargo.' : !troca && tem >= max ? `Já tens ${max} no cargo: despede primeiro.`
    : e.clubes.paraPagar(c) < custo ? semCaixa(e, c, 'Não há caixa para a compensação.') : aceita < 50 ? `${mb.nome} não quer deixar o clube actual.` : null;
  return { tipo: 'staff', custo, salario, aceita, impedimento };
}

/** Quem sai para dar o lugar (o pior do cargo, com o cargo cheio), ou null. */
export function quemSai(w: World, c: number, cargo: MembroStaff['cargo']): MembroStaff | null {
  const sm = w.economia!.staff, F = w.fichas, ms = (sm.porClube[c] ?? []).filter((x) => x.cargo === cargo);
  return ms.length >= Math.max(1, sm.vagas(c, cargo)) ? [...ms].sort((a, b) => F.ovrDe(a.id) - F.ovrDe(b.id) || a.id.localeCompare(b.id))[0] : null;
}

export const indemnizacaoStaff = (m: MembroStaff, dia: number) => comTecto(Math.max(0, (m.contratoFim - dia) / 365) * m.salario * SU.indemnizacao);

/** Despede um membro do staff: paga a indemnização e ele fica livre. */
export function despedirMembro(w: World, c: number, id: string, dia: number) {
  const e = w.economia!, sm = e.staff;
  const mb = (sm.porClube[c] ?? []).find((x) => x.id === id);
  if (!mb) throw new Error('Esse membro não é do teu staff.');
  const custo = indemnizacaoStaff(mb, dia);
  if (custo > 0) e.clubes.lancar(c, 'indemnizacoes', custo);
  sm.porClube[c] = sm.porClube[c].filter((x) => x !== mb);
  sm.livres.push({ ...mb, clube: -1, salario: 0 });
  e.registar(dia, c, 'staff', `despede ${mb.nome} (${mb.cargo}): indemnização de ${Math.round(custo)} €`, custo);
}

/** Traz alguém de fora (livre, de outro clube ou do quadro alargado) nos termos da proposta, já sem impedimento. */
export function contratarFora(w: World, c: number, id: string, p: PropostaPessoa, dia: number) {
  const e = w.economia!, sm = e.staff;
  const o = sm.porClube.findIndex((l) => l?.some((x) => x.id === id));
  // Prompt 30: também quem está no quadro alargado de um clube (ou sem clube no jogo): sai de lá para o cargo dele.
  const qi = o < 0 && !sm.livres.some((x) => x.id === id) ? w.quadro.indice(id) : -1, deQ = qi >= 0 ? w.quadro.clube[qi] : -1;
  const mb = qi >= 0 ? w.quadro.tirar(id, undefined, dia)! : o >= 0 ? sm.porClube[o].find((x) => x.id === id)! : sm.livres.find((x) => x.id === id)!;
  if (qi >= 0) { if (deQ >= 0) { e.clubes.lancar(c, 'staff', p.custo); e.clubes.lancar(deQ, 'outras', p.custo); } }
  else if (o >= 0) {
    sm.porClube[o] = sm.porClube[o].filter((x) => x !== mb);
    e.clubes.lancar(c, 'staff', p.custo); e.clubes.lancar(o, 'outras', p.custo);
    // O clube de origem repõe o cargo com alguém gerado ao seu nível (como na IA).
    sm.porClube[o].push(sm.gerarMembro(mb.cargo, w.reputacao[o] - 10, w.clubes[o].pais, Rng.de(w.semente, 'staff-repoe', mb.id, dia), dia, o, e.clubes.receitaPrevista[o] * 0.3));
  } else sm.livres = sm.livres.filter((x) => x !== mb);
  sm.porClube[c].push({ ...mb, clube: c, salario: p.salario, contratoFim: dia + 3 * 365, desde: dia });
  e.registar(dia, c, 'staff', `contrata ${mb.nome} (${mb.cargo}, OVR ${w.fichas.ovrDe(mb.id)})${o >= 0 || deQ >= 0 ? ` ao ${w.clubes[o >= 0 ? o : deQ].nome}` : ''}`, p.salario);
}
