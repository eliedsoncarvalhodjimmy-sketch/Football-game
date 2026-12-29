// Caras fotográficas do pack FM27 nas vistas (DECISIONS — rostos FM27): quem recebe uma e qual, sem repetir caras no mesmo
// clube. Jogadores: só os gerados (newgens; os reais do FM27 sem foto ficam com o rosto de sempre). Staff: todos os membros,
// o treinador principal e o director desportivo. Uma foto escolhida pelo utilizador ganha sempre (faceGenerator e as vistas
// mostram `foto` antes de `rosto`).
// Determinístico: dentro de um clube as pessoas são vistas por ordem de id; numa colisão, fica com a cara quem tem o id
// mais baixo e a outra pessoa passa para a seguinte livre.
import type { World } from '../engine/world.ts';
import { gerarTracos } from '../players/faceGenerator.ts';
import { idReal } from '../players/fotosEditadas.ts';
import { escolherRostoFm27, nCandidatasFm27, rostosFm27Activos, type ConjuntoRosto } from '../players/rostosFm27.ts';
import { avatarFixo, avataresDefinidos, donosReservados, escolherNovo, familiaRosto, rostoDoCaminho, ROSTOS_ANTIGOS } from '../players/rostosPacote2.ts';
import { escolherRosto, nCandidatos } from '../players/rostosIlustrados.ts';
import { fotosGaleria } from '../editor/runtime.ts';
import { ROSTOS_PACOTE2 } from '../config/rostosPacote2.ts';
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

// ---------------------------------------------------------------- pacote 2 (Prompt 34)

/** Marca da gravação (uma vez por gravação): quem já existia fica com a cara que tem; só quem entra depois pode receber um
 *  rosto novo. `todos`: jogo novo do modo gerado (o mundo inteiro usa a reserva alargada, sem repetir caras num plantel). */
export interface MarcaRostos2 { versao: number; todos: boolean; dia: number; academia: number; staff: number; quadro: number }
const anoDe = (dia: number) => new Date(dia * 864e5).getUTCFullYear();
const seqDe = (o: unknown) => Number((o as { seq?: number } | null | undefined)?.seq ?? 0);
export const marcarRostos2 = (w: World, dia: number, todos: boolean): MarcaRostos2 =>
  ({ versao: ROSTOS_PACOTE2.versao, todos, dia, academia: seqDe(w.academia), staff: seqDe(w.economia?.staff), quadro: seqDe(w.quadro) });

/** A pessoa entrou no jogo depois da marca? (Os ids das pessoas criadas pelo motor levam um contador, o ano ou o dia.) */
export function entrouDepois(m: MarcaRostos2 | null | undefined, id: string): boolean {
  if (!m) return false;
  let x: RegExpExecArray | null;
  if ((x = /_a(\d+)$/.exec(id))) return +x[1] > m.academia;
  if ((x = /^st(\d+)$/.exec(id))) return +x[1] > m.staff;
  if ((x = /^qs(\d+)$/.exec(id))) return +x[1] > m.quadro;
  if ((x = /^t[ln](\d+)_\d+$/.exec(id))) return +x[1] > m.dia;
  if ((x = /^x24_(\d{4})_/.exec(id) ?? /_r(\d{4})_\d+$/.exec(id))) return +x[1] > anoDe(m.dia);
  return false;
}
const elegivel = (w: World, id: string) => !!w.rostos2 && !idReal(id) && ((w.rostos2.todos && !rostosFm27Activos()) || entrouDepois(w.rostos2, id));

const IDX_FAMILIA = new Map<string, number[]>();
ROSTOS_ANTIGOS.forEach((r, i) => { const f = familiaRosto(r.id); const l = IDX_FAMILIA.get(f); if (l) l.push(i); else IDX_FAMILIA.set(f, [i]); });

/** Famílias de rostos já ocupadas no clube por escolha: avatares próprios e rostos escolhidos no editor. */
function ocupadasNoClube(w: World, c: number, menos: string): Set<string> {
  const st = w.jogadores!, out = new Set<string>();
  if (c < 0) return out;
  const ver = (id: string, ref: string | null) => { const j = id === menos ? undefined : st.idx(id); if (ref && j !== undefined && st.clube[j] === c) out.add(familiaRosto(ref)); };
  for (const id of avataresDefinidos().keys()) if (!fotosGaleria.has(id)) ver(id, avatarFixo(id));
  for (const [id, f] of fotosGaleria) ver(id, rostoDoCaminho(f));
  return out;
}

interface PessoaRosto extends Pessoa { /** Idade no dia da marca (não muda com os anos: a cara também não). */ idade: number; cargo?: string }
const cache2 = new WeakMap<World, Map<string, { chave: string; mapa: Map<string, string | null> }>>();
function grupo2(w: World, chaveGrupo: string, conj: ConjuntoRosto, pessoas: PessoaRosto[], ocupadas: Set<string>): Map<string, string | null> {
  let m = cache2.get(w);
  if (!m) cache2.set(w, (m = new Map()));
  const chave = `${pessoas.map((p) => `${p.id}/${p.pais}/${p.cargo ?? ''}`).sort().join('|')}#${[...ocupadas].sort().join()}`;
  const em = m.get(chaveGrupo);
  if (em && em.chave === chave) return em.mapa;
  const mapa = new Map<string, string | null>(), usadas = new Set(ocupadas), fotos = rostosFm27Activos();
  for (const p of [...pessoas].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const [pele, cabelo] = tracos(p.id, p.pais);
    let ref = escolherNovo({ semente: p.id, conj, pele, cabelo, pais: p.pais, idade: p.idade, cargo: p.cargo }, fotos ? nCandidatasFm27(conj, pele, cabelo) : nCandidatos(pele, cabelo), usadas);
    // Jogo novo do modo gerado: também os rostos antigos sem repetir no plantel.
    if (!ref && w.rostos2!.todos && !fotos) {
      const evitar = new Set<number>([...usadas].flatMap((f) => IDX_FAMILIA.get(f) ?? []));
      ref = ROSTOS_ANTIGOS[escolherRosto(p.id, pele, cabelo, p.idade >= 33, evitar)].id;
    }
    mapa.set(p.id, ref);
    if (ref) usadas.add(familiaRosto(ref));
  }
  m.set(chaveGrupo, { chave, mapa });
  return mapa;
}

/** O que a vista passa ao gerador de rostos para o jogador j: rosto novo da reserva, cara do pack FM27 ou, num jogador real com
 *  rosto automático, os rostos que os colegas com avatar próprio já usam. Fotos do utilizador e avatares próprios ganham sempre. */
export function rostoDeJogador(w: World, j: number): { rosto?: string; rostoFm27?: number; evitar?: ReadonlySet<number> } {
  const st = w.jogadores;
  if (!st) return {};
  const id = st.ids[j], c = st.clube[j];
  if (elegivel(w, id)) {
    const pais = (k: number) => w.academia?.juventude?.paisRosto(k) ?? st.paises[st.pais[k]] ?? '';
    const pessoa = (k: number): PessoaRosto => ({ id: st.ids[k], pais: pais(k), idade: Math.floor((w.rostos2!.dia - st.nasc[k]) / 365.25) });
    const grupo: PessoaRosto[] = [];
    if (c < 0) grupo.push(pessoa(j)); else for (let k = 0; k < st.n; k++) if (st.clube[k] === c && elegivel(w, st.ids[k])) grupo.push(pessoa(k));
    const ref = grupo2(w, c < 0 ? 'livre' : `j${c}`, 'j', grupo, ocupadasNoClube(w, c, '')).get(id);
    if (ref) return { rosto: ref };
  }
  const p = rostoPackJogador(w, j);
  if (p !== undefined) return { rostoFm27: p };
  const oc = idReal(id) || !rostosFm27Activos() ? ocupadasNoClube(w, c, id) : null;
  return oc?.size ? { evitar: new Set([...oc].flatMap((f) => IDX_FAMILIA.get(f) ?? [])) } : {};
}

/** O mesmo para um membro do staff, treinador ou director desportivo. Um ex-jogador com avatar próprio leva-o com ele. */
export function rostoDePessoa(w: World, id: string, pais: string, c: number, exJogador?: string): { rosto?: string; rostoFm27?: number } {
  const ex = exJogador ?? /^tx_(.+)$/.exec(id)?.[1], fixo = ex ? avatarFixo(ex) : null;
  if (fixo) return { rosto: fixo };
  if (elegivel(w, id)) {
    const e = w.economia, pc = c >= 0 ? w.clubes[c].pais : '';
    const grupo: PessoaRosto[] = [];
    if (c >= 0 && e) {
      for (const m of e.staff.porClube[c] ?? []) if (elegivel(w, m.id)) grupo.push({ id: m.id, pais: m.pais || pc, idade: 0, cargo: m.cargo });
      const t = w.motor?.treinadores[c];
      if (t && elegivel(w, t.id)) grupo.push({ id: t.id, pais: t.pais || pc, idade: 0 });
      const dd = e.direccao?.dd(c);
      if (dd && elegivel(w, `dd:${dd.nome}`)) grupo.push({ id: `dd:${dd.nome}`, pais: pc, idade: 0, cargo: 'dd' });
    }
    if (!grupo.some((p) => p.id === id)) grupo.push({ id, pais: pais || pc, idade: 0, ...(id.startsWith('dd:') ? { cargo: 'dd' } : {}) });
    const ref = grupo2(w, c < 0 ? 'slivre' : `s${c}`, 's', grupo, new Set()).get(id);
    if (ref) return { rosto: ref };
  }
  const p = rostoPackPessoa(w, id, pais, c);
  return p !== undefined ? { rostoFm27: p } : {};
}

/** Nome do dono de cada rosto reservado que ainda é dele (galeria do editor). Vazio no modo gerado. */
export function nomesDosDonos(w: World): Record<string, string> {
  const st = w.jogadores, out: Record<string, string> = {};
  for (const [r, id] of donosReservados()) { const j = st?.idx(id); if (j !== undefined) out[r] = st!.nomes[j]; }
  return out;
}
