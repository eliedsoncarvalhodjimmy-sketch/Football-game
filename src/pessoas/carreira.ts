// Reforma de treinadores e staff (70–75, casos especiais até 80) e ex-jogadores que passam a treinadores ou staff (DECISIONS 278).
import { Rng } from '../core/rng.ts';
import { REFORMA_PESSOAS as R, EX_JOGADORES as X } from '../config/carreiraPessoas.ts';
import { IDX } from '../config/atributos.ts';
import { CARGO_POR_ID } from '../config/cargos.ts';
import { gerarTreinador } from '../coaches/gerador.ts';
import type { Cargo } from '../config/staff.ts';
import type { World } from '../engine/world.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Treinador } from '../coaches/store.ts';
import type { MembroStaff } from '../staff/staff.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Caso especial (longevo): fixo pela semente e pelo id; treinadores de topo também. */
export function longevo(semente: number, id: string, reputacao = 0): boolean {
  return reputacao >= R.especial_reputacao || Rng.de(semente, 'longevo', id).next() < R.especial_prob;
}

/** Janela de reforma da pessoa: [início, fim]. */
export function janelaReforma(semente: number, id: string, reputacao = 0): [number, number] {
  const a = longevo(semente, id, reputacao) ? R.especial_adiamento : 0;
  return [R.inicio + a, R.fim + a];
}

/** Reforma-se nesta época? (probabilidade a subir dentro da janela; obrigatória no fim.) */
export function reformaSe(semente: number, id: string, idade: number, rng: Rng, reputacao = 0): boolean {
  const [i0, i1] = janelaReforma(semente, id, reputacao);
  if (idade < i0) return false;
  if (idade >= i1) return true;
  return rng.chance((idade - i0 + 1) / (i1 - i0 + 1));
}

/** Idade máxima sem reforma forçada (para quem sai de um clube). */
export const idadeLimite = (semente: number, id: string, reputacao = 0) => janelaReforma(semente, id, reputacao)[1];

const media = (st: PlayerStore, j: number, ks: (keyof typeof IDX)[]) => ks.reduce((s, k) => s + st.a(j, IDX[k]), 0) / ks.length;

/** Atributos de treinador e staff tirados do jogador (escala 1–20). */
function perfilJogador(st: PlayerStore, j: number) {
  const prof = st.oculto(j, 'prof');
  return {
    tactica: media(st, j, ['dec', 'pos', 'ant', 'vis']), motivacao: media(st, j, ['lid', 'det']), disciplina: (prof + st.a(j, IDX.det)) / 2,
    gestao: media(st, j, ['lid', 'teq']), desenvolvimento: media(st, j, ['det', 'teq', 'tec']), jovens: media(st, j, ['teq', 'det']),
    adaptabilidade: st.oculto(j, 'adp'), lid: st.a(j, IDX.lid), det: st.a(j, IDX.det), gr: media(st, j, ['ref', 'jae', 'uco', 'cma']),
    bpa: st.a(j, IDX.bpa), tec: st.a(j, IDX.tec),
  };
}

/**
 * Jogador reformado: com probabilidade (OVR, liderança) entra no mercado como treinador principal ou staff (livre).
 * Determinístico pela semente e pelo id. Fica ligado ao jogador por `exJogador` (a mesma pessoa).
 */
export function exJogador(w: World, st: PlayerStore, j: number, clube: number, dia: number): Treinador | MembroStaff | null {
  const e = w.economia;
  if (!e || !w.motor) return null;
  const id = st.ids[j];
  const rng = Rng.de(w.semente, 'ex-jogador', id);
  const ovr = st.ovrNat(j);
  const p = perfilJogador(st, j);
  const pFica = clamp(X.base + X.por_ovr * Math.max(0, ovr - X.ovr_ref) + X.por_lideranca * (p.lid - 10), 0, X.maximo);
  if (!rng.chance(pFica)) return null;
  const c = clube >= 0 && clube < w.clubes.length ? clube : rng.int(0, w.clubes.length - 1);
  const idade = Math.floor(st.idade(j, dia));
  const mistura = (gerado: number, doJogador: number) => clamp(Math.round((1 - X.peso_jogador) * gerado + X.peso_jogador * doJogador - X.inexperiencia + rng.normal(0, 1)), 1, 20);
  const gr = st.posNat[j] === 0;
  if (!gr && rng.chance(clamp(X.treinador_base + X.treinador_lideranca * (p.lid - 10), 0.05, 0.7))) {
    const t = gerarTreinador(w, c, rng, `tx_${id}`);
    t.nome = st.nomes[j];
    t.pais = st.paises[j] || t.pais;
    for (const a of Object.keys(t.atributos) as (keyof Treinador['atributos'])[]) t.atributos[a] = mistura(t.atributos[a], (p as Record<string, number>)[a] ?? t.atributos[a]);
    t.idade = idade;
    t.reputacao = clamp(Math.round(X.reputacao_base + X.reputacao_por_ovr * (ovr - 50) + rng.normal(0, 4)), 1, 100);
    t.clube = -1; t.estado = 'livre'; t.moral = 70; t.carreira = [];
    t.exJogador = id;
    e.mercadoT.livres.push(t);
    return t;
  }
  let cargo: Cargo;
  if (gr && rng.chance(X.gr_treinador_gr)) cargo = 'treinador_gr';
  else {
    const cs = Object.entries(X.cargos);
    let r = rng.next() * cs.reduce((s, [, v]) => s + v, 0);
    cargo = cs[cs.length - 1][0] as Cargo;
    for (const [k, v] of cs) if ((r -= v) < 0) { cargo = k as Cargo; break; }
  }
  const m = e.staff.gerarMembro(cargo, w.reputacao[c], st.paises[j] || w.clubes[c].pais, rng, dia, -1, 0);
  const doJ: Partial<Record<string, number>> = {
    determinacao: p.det, motivacao: p.motivacao, disciplina: p.disciplina, conhecimento_tactico: p.tactica, gestao_pessoas: p.gestao,
    treino: p.desenvolvimento, trabalho_jovens: p.jovens, flexibilidade: p.adaptabilidade, treino_gr: p.gr, bolas_paradas: p.bpa, treino_area: p.tec,
  };
  for (const a of CARGO_POR_ID[cargo].atributos) if (a !== 'estilo' && m.atributos[a] !== undefined) m.atributos[a] = mistura(m.atributos[a]!, doJ[a] ?? m.atributos[a]!);
  const vals = Object.values(m.atributos) as number[];
  m.nivel = clamp(Math.round(vals.reduce((s, x) => s + x, 0) / vals.length), 1, 20);
  m.id = `sx_${id}`;
  m.nome = st.nomes[j];
  m.pais = st.paises[j] || undefined;
  m.idade = idade;
  m.exJogador = id;
  e.staff.livres.push(m);
  return m;
}
