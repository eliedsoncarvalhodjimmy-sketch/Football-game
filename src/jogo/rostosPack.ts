// Caras fotográficas do pack FM27 nas vistas (DECISIONS — rostos FM27): quem recebe uma e qual, sem repetir caras no mesmo
// clube. Jogadores: só os gerados (newgens; os reais do FM27 sem foto ficam com o rosto de sempre). Staff: todos os membros,
// o treinador principal e o director desportivo. Uma foto escolhida pelo utilizador ganha sempre (faceGenerator e as vistas
// mostram `foto` antes de `rosto`).
// Determinístico: dentro de um clube as pessoas são vistas por ordem de id; numa colisão, fica com a cara quem tem o id
// mais baixo e a outra pessoa passa para a seguinte livre.
import type { World } from '../engine/world.ts';
import { gerarTracos } from '../players/faceGenerator.ts';
import { idReal } from '../players/fotosEditadas.ts';
import { escolherRostoFm27, rostosFm27Activos, type ConjuntoRosto } from '../players/rostosFm27.ts';
import { ROSTOS_FM27 } from '../config/rostosFm27.ts';

/** Traços (tom de pele, cor do cabelo) pela nacionalidade, com uma idade fixa (a cara não muda com os anos); países sem
 *  perfil próprio usam o de um vizinho da mesma região. */
function tracos(id: string, pais: string): [number, ReturnType<typeof gerarTracos>['corCabelo']] {
  const p = (pais || '').toUpperCase();
  const t = gerarTracos({ id, nome: '', nacionalidade: ROSTOS_FM27.regiao_por_pais[p] ?? p, idade: 25, posicao: '', clubeId: '' });
  return [t.pele, t.corCabelo];
}

interface Pessoa { id: string; pais: string }
const cache = new WeakMap<World, Map<string, { chave: string; mapa: Map<string, number> }>>();

/** Cara de cada pessoa do grupo (ordem por id; nunca a mesma cara duas vezes). */
function atribuir(conj: ConjuntoRosto, pessoas: Pessoa[]): Map<string, number> {
  const mapa = new Map<string, number>(), usadas = new Set<number>();
  for (const p of [...pessoas].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const i = escolherRostoFm27(`${conj}:${p.id}`, conj, ...tracos(p.id, p.pais), usadas);
    mapa.set(p.id, i);
    usadas.add(i);
  }
  return mapa;
}

function doGrupo(w: World, chaveGrupo: string, conj: ConjuntoRosto, pessoas: Pessoa[]): Map<string, number> {
  let m = cache.get(w);
  if (!m) cache.set(w, (m = new Map()));
  const chave = pessoas.map((p) => `${p.id}/${p.pais}`).sort().join('|');
  const em = m.get(chaveGrupo);
  if (em && em.chave === chave) return em.mapa;
  const mapa = atribuir(conj, pessoas);
  m.set(chaveGrupo, { chave, mapa });
  return mapa;
}

/** Cara do pack para o jogador j (índice) ou undefined (pack desligado, jogador real do FM27). */
export function rostoPackJogador(w: World, j: number): number | undefined {
  const st = w.jogadores;
  if (!st || !rostosFm27Activos() || idReal(st.ids[j])) return undefined;
  const c = st.clube[j];
  const pais = (k: number) => st.paises[st.pais[k]] ?? '';
  if (c < 0) return escolherRostoFm27(`j:${st.ids[j]}`, 'j', ...tracos(st.ids[j], pais(j)));
  const grupo: Pessoa[] = [];
  for (let k = 0; k < st.n; k++) if (st.clube[k] === c && !idReal(st.ids[k])) grupo.push({ id: st.ids[k], pais: pais(k) });
  return doGrupo(w, `j${c}`, 'j', grupo).get(st.ids[j]);
}

/** Cara do pack para um membro do staff, treinador ou director desportivo do clube c (c < 0: livre) ou undefined. */
export function rostoPackPessoa(w: World, id: string, pais: string, c: number): number | undefined {
  if (!rostosFm27Activos()) return undefined;
  if (c < 0 || !w.economia) return escolherRostoFm27(`s:${id}`, 's', ...tracos(id, pais));
  const pc = w.clubes[c].pais;
  const grupo: Pessoa[] = (w.economia.staff.porClube[c] ?? []).map((m) => ({ id: m.id, pais: m.pais || pc }));
  const t = w.motor?.treinadores[c];
  if (t) grupo.push({ id: t.id, pais: t.pais || pc });
  const dd = w.economia.direccao?.dd(c);
  if (dd) grupo.push({ id: `dd:${dd.nome}`, pais: pc });
  if (!grupo.some((p) => p.id === id)) grupo.push({ id, pais: pais || pc });
  return doGrupo(w, `s${c}`, 's', grupo).get(id);
}
