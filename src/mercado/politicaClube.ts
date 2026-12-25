// Política de contratações por origem (config/politicaClube.ts): quem segue, quem é elegível e a marca nos jogadores.
import { POLITICA_BASCA as P, NOMES_BASCOS } from '../config/politicaClube.ts';
import { MARCA_FM } from '../players/store.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const cache = new WeakMap<World, { clubes: Set<number>; formadores: Set<number> }>();
function regiao(w: World) {
  let r = cache.get(w);
  if (!r) {
    r = { clubes: new Set(), formadores: new Set() };
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.clubes[c].pais !== P.pais) continue;
      const n = norm(w.clubes[c].nome);
      if ((P.clubes as readonly string[]).includes(n)) r.clubes.add(c); else if ((P.formadores as readonly string[]).includes(n)) r.formadores.add(c);
    }
    cache.set(w, r);
  }
  return r;
}

/** Se os nomes dos clubes mudarem depois de criado o mundo. */
export const recalcularPolitica = (w: World) => { cache.delete(w); };

/** Ids dos jogadores bascos dos dados reais (para marcar as gravações feitas antes da política). */
let idsReais = new Set<string>();
export function definirBascosReais(ids: Iterable<string>) { idsReais = new Set(ids); }

/** Clubes com a política (nenhum no mundo gerado). */
export const clubesComPolitica = (w: World): ReadonlySet<number> => regiao(w).clubes;
export const temPolitica = (w: World, c: number) => c >= 0 && regiao(w).clubes.has(c);
export const basco = (w: World, j: number) => !!(w.jogadores!.marcaFm[j] & MARCA_FM.basco);
export const elegivel = (w: World, c: number, j: number) => !temPolitica(w, c) || basco(w, j);
/** Motivo por que o clube não pode contratar o jogador, ou null. Quem já é do clube (renovação) passa sempre. */
export const recusaPolitica = (w: World, c: number, j: number): string | null => (w.jogadores!.clube[j] === c || elegivel(w, c, j) ? null : P.recusa);

/** O clube não negoceia o jogador: só sai pela cláusula (política do clube; os que estão à venda ou a mais negoceiam-se). */
export function soPelaClausula(w: World, m: Mercado, j: number, dia: number): boolean {
  const st = w.jogadores!, c = st.clube[j];
  return temPolitica(w, c) && c !== w.motor?.clubeUtilizador && !m.contratos.listado[j] && !m.planos.excedente(c, j) && st.idade(j, dia) <= P.so_clausula_idade;
}

/** Jovem criado pelo jogo: fica marcado se se forma numa academia basca (e, às vezes, com nome basco). */
export function marcarJovem(w: World, j: number, c: number, pais: string, nomeHeranca = false) {
  const r = regiao(w), st = w.jogadores!;
  if (!r.clubes.size) return;
  const casa = r.clubes.has(c) || (r.formadores.has(c) && pais === P.pais);
  const rng = Rng.de(w.semente, 'origem-basca', st.ids[j]);
  if (!casa && !(pais === P.pais && rng.chance(P.prob_outros))) return;
  st.marcaFm[j] |= MARCA_FM.basco;
  if (!nomeHeranca && pais === P.pais && rng.chance(P.prob_nome)) st.nomes[j] = `${rng.pick(NOMES_BASCOS.proprios)} ${rng.pick(NOMES_BASCOS.apelidos)}`;
}

/** Gravações anteriores: marca os bascos dos dados reais, os do clube e os das academias bascas (uma vez). */
export function garantirMarcas(w: World) {
  const r = regiao(w), st = w.jogadores;
  if (!st || !r.clubes.size) return;
  for (let j = 0; j < st.n; j++) if (st.marcaFm[j] & MARCA_FM.basco) return;
  for (let j = 0; j < st.n; j++) {
    const c = st.clube[j];
    if (idsReais.has(st.ids[j]) || (c >= 0 && w.academia?.escalao[j] && (r.clubes.has(c) || (r.formadores.has(c) && st.paises[st.pais[j]] === P.pais)))) st.marcaFm[j] |= MARCA_FM.basco;
  }
}

/** Todas as semanas: o clube conhece todos os elegíveis que não são dele. */
export function conhecerElegiveis(w: World, dia: number) {
  const st = w.jogadores!, sc = w.mercado?.scouting;
  garantirMarcas(w);
  if (sc) for (const c of regiao(w).clubes) for (let j = 0; j < st.n; j++) {
    if (!(st.marcaFm[j] & MARCA_FM.basco) || st.clube[j] === c || (st.clube[j] < 0 && st.clube[j] !== -3)) continue;
    const n = sc.nivel(c, j, dia);
    if (n < P.conhecimento) sc.conhecer(c, j, P.conhecimento - n, dia, true);
  }
}
