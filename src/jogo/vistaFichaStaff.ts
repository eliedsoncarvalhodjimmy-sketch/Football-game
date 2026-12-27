// Prompt 30: OVR, potencial e atributos do staff como o utilizador os vê — exactos no clube dele; fora, um intervalo que
// depende do «Avaliar staff» de quem trabalha para ele. Procura de staff e lista dos melhores treinadores do mundo.
import { APTIDOES, ATRIBUTOS_FM, CARGOS_DO_GRUPO, FORMULA, GRUPOS_ATR, GRUPOS_STAFF, IFM, LISTAS_STAFF, MUDAR_CARGO, NEVOEIRO_STAFF as NV, NOME_APTIDAO, NOME_GRUPO, N_APT, N_FM, type AtributoFM } from '../config/staffOvr.ts';
import { NOME_CARGO } from '../config/staff.ts';
import { nomeFuncao, grupoDaFuncao } from '../staff/quadro.ts';
import { hash32 } from '../core/rng.ts';
import type { MembroStaff } from '../staff/staff.ts';
import type { World } from '../engine/world.ts';

export type Par = [number, number];
/** O que as listas mostram: OVR, POT e a seta da última revisão (décimas de OVR; 0 = igual ou desconhecido). */
export interface ValoresStaff { ovr: Par; pot: Par; seta: number }
export interface FichaStaffVista extends ValoresStaff {
  personalidade: string; exacto: boolean; estimado: boolean;
  grupos: { nome: string; atributos: { nome: string; v: Par; chave: boolean }[] }[];
  outras: { cargo: string; aptidao: number; ovr: Par }[];
  historico: { ano: number; ovr: number }[];
}

/** O melhor «Avaliar staff» do clube (treinador, director desportivo, staff). */
export function avaliadorStaff(w: World, c: number): number {
  const e = w.economia, F = w.fichas, ids = [w.motor?.treinadores[c]?.id, e?.direccao.dds[c]?.id, ...(e?.staff.porClube[c] ?? []).map((m) => m.id)];
  let v = 1;
  for (const id of ids) { const i = id ? F.linha(id) : -1; if (i >= 0) v = Math.max(v, F.a(i, 'avaliar_staff')); }
  return v;
}
const largura = (N: { base: number; por_ponto: number; minimo: number }, aval: number) => Math.max(N.minimo, Math.round(N.base - N.por_ponto * aval));
/** Intervalo que contém o valor, sem o pôr sempre no meio (estável por pessoa e valor). */
function nevoa(v: number, meia: number, chave: string, max: number): Par {
  if (!meia) return [v, v];
  const d = (hash32(chave) % (2 * meia + 1)) - meia, lo = Math.max(1, v - meia + d);
  return [Math.min(lo, v), Math.min(max, Math.max(v, v + meia + d))];
}
export interface OlharStaff { aval: number; clube: number }
export const olharDe = (w: World, c: number): OlharStaff => ({ aval: avaliadorStaff(w, c), clube: c });

/** `dono`: clube da pessoa (−1 sem clube); `rep`: reputação do treinador (os de reputação mundial têm OVR exacto). */
export function valoresStaff(w: World, o: OlharStaff, id: string, dono: number, rep = 0): ValoresStaff {
  const F = w.fichas, i = F.linha(id);
  if (i < 0) return { ovr: [50, 50], pot: [50, 50], seta: 0 };
  if (dono === o.clube && dono >= 0) return { ovr: [F.ovr[i], F.ovr[i]], pot: [F.pot[i], F.pot[i]], seta: F.delta[i] };
  const mundial = rep >= NV.reputacao_mundial, ovr: Par = mundial ? [F.ovr[i], F.ovr[i]] : nevoa(F.ovr[i], largura(NV.ovr, o.aval), `o${id}`, 100);
  const pot = nevoa(F.pot[i], largura(NV.pot, o.aval), `p${id}`, 100);
  return { ovr, pot: [Math.max(pot[0], ovr[0]), Math.max(pot[1], ovr[1])], seta: mundial ? F.delta[i] : 0 };
}
/** Atributos da ficha (com nevoeiro fora do clube); `so`: só os que mais contam na função. */
export function atributosStaff(w: World, o: OlharStaff, id: string, dono: number): { id: AtributoFM; nome: string; grupo: string; v: Par; chave: boolean }[] {
  const F = w.fichas, i = F.linha(id);
  if (i < 0) return [];
  const chave = F.importantes(i), meia = dono === o.clube && dono >= 0 ? 0 : largura(NV.atributo, o.aval);
  return ATRIBUTOS_FM.map((a, k) => ({ id: a.id, nome: a.nome, grupo: a.grupo, v: nevoa(F.atr[i * N_FM + k], meia, `a${k}${id}`, 20), chave: chave.has(k) }));
}
export const principaisStaff = (w: World, o: OlharStaff, id: string, dono: number): [string, Par][] => atributosStaff(w, o, id, dono).filter((a) => a.chave).map((a) => [a.nome, a.v]);

export function fichaStaffVista(w: World, c: number, id: string, dono: number, rep = 0): FichaStaffVista | undefined {
  const F = w.fichas, i = F.linha(id);
  if (i < 0) return undefined;
  const o = olharDe(w, c), v = valoresStaff(w, o, id, dono, rep), at = atributosStaff(w, o, id, dono), exacto = dono === c && dono >= 0, desvio: Par = [v.ovr[0] - F.ovr[i], v.ovr[1] - F.ovr[i]];
  const outras = GRUPOS_STAFF.filter((g) => g !== F.nomeGrupo(i) && FORMULA[g].apt).map((g) => {
    const ap = F.apt[i * N_APT + APTIDOES.indexOf(FORMULA[g].apt!)], x = F.ovrNa(i, g);
    return { cargo: NOME_GRUPO[g], aptidao: ap, ovr: [Math.max(1, x + desvio[0]), Math.min(100, x + desvio[1])] as Par };
  }).filter((x) => x.aptidao >= MUDAR_CARGO.aptidao[2]).sort((a, b) => b.ovr[0] - a.ovr[0]).slice(0, 5);
  return {
    ...v, exacto, estimado: F.estimado(i), personalidade: F.personalidade(i),
    grupos: GRUPOS_ATR.map(([g, nome]) => ({ nome, atributos: at.filter((a) => a.grupo === g).map((a) => ({ nome: a.nome, v: a.v, chave: a.chave })) })),
    outras, historico: exacto || rep >= NV.reputacao_mundial ? [...F.historico(i), { ano: F.hist.length ? F.hist[F.hist.length - 1].ano + 1 : w.epoca, ovr: F.ovr[i] }] : [],
  };
}

// ---------------------------------------------------------------- procura e melhores do mundo

export interface FiltrosStaff { q?: string; grupo?: string; ovr?: number; pot?: number; idade?: number; salario?: number; pais?: string; estado?: '' | 'livre' | 'contratado'; ordem?: string }
export interface LinhaProcura extends ValoresStaff { id: string; nome: string; cargo: string; clube: string; clubeId?: string; idade: number; pais: string; salario: number; fim: number; destaque?: string }
export interface VistaProcuraStaff {
  filtros: FiltrosStaff; total: number; linhas: LinhaProcura[]; paises: string[]; grupos: [string, string][]; ordens: [string, string][];
  melhores: (LinhaProcura & { pos: number; mudou: number | null; reputacao: number })[];
}
interface Pessoa { id: string; vista: string; nome: string; cargo: string; clube: number; onde?: string; idade: number; pais: string; salario: number; fim: number; rep: number }

const semAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Toda a gente do staff do mundo, com o cargo e o clube. */
function* pessoas(w: World): Generator<Pessoa> {
  const e = w.economia!, ano = (d: number | undefined) => (d ? new Date(d * 864e5).getUTCFullYear() : 0);
  for (let c = 0; c < w.motor!.treinadores.length; c++) { const t = w.motor!.treinadores[c]; if (t && t.clube === c) yield { id: t.id, vista: `tr:${t.id}`, nome: t.nome, cargo: 'Treinador principal', clube: c, idade: t.idade ?? 50, pais: t.pais, salario: t.salario ?? 0, fim: ano(t.contratoFim), rep: t.reputacao ?? 50 }; }
  for (const t of e.mercadoT.livres) yield { id: t.id, vista: `tr:${t.id}`, nome: t.nome, cargo: 'Treinador principal', clube: -1, idade: t.idade ?? 50, pais: t.pais, salario: 0, fim: 0, rep: t.reputacao ?? 50 };
  for (const [s, t] of w.selecoes?.treinadores ?? []) yield { id: t.id, vista: `tr:${t.id}`, nome: t.nome, cargo: 'Seleccionador', clube: -1, onde: w.selecoes!.nomes.get(s) ?? s, idade: t.idade ?? 50, pais: t.pais, salario: t.salario ?? 0, fim: ano(t.contratoFim), rep: t.reputacao ?? 50 };
  for (let c = 0; c < e.staff.porClube.length; c++) for (const m of e.staff.porClube[c] ?? []) yield { id: m.id, vista: m.id, nome: m.nome, cargo: NOME_CARGO[m.cargo], clube: c, idade: m.idade, pais: m.pais ?? w.clubes[c].pais, salario: m.salario, fim: ano(m.contratoFim), rep: 0 };
  for (const m of e.staff.livres) yield { id: m.id, vista: m.id, nome: m.nome, cargo: NOME_CARGO[m.cargo], clube: -1, idade: m.idade, pais: m.pais ?? '', salario: 0, fim: 0, rep: 0 };
  for (let c = 0; c < e.direccao.dds.length; c++) { const d = e.direccao.dds[c]; if (d) yield { id: d.id, vista: `dd:${d.id}`, nome: d.nome, cargo: 'Director desportivo', clube: c, idade: d.idade, pais: d.pais, salario: 0, fim: 0, rep: 0 }; }
  for (const d of e.direccao.livres) yield { id: d.id, vista: `dd:${d.id}`, nome: d.nome, cargo: 'Director desportivo', clube: -1, idade: d.idade, pais: d.pais, salario: 0, fim: 0, rep: 0 };
  const q = w.quadro;
  for (let i = 0; i < q.n; i++) yield { id: q.ids[i], vista: q.ids[i], nome: q.nomes[i], cargo: nomeFuncao(q.funcao[i]), clube: q.clube[i], idade: q.idade[i], pais: q.paises[i], salario: q.salario[i], fim: ano(q.fim[i]), rep: 0 };
}

const ORDENS: [string, string][] = [['ovr', 'OVR'], ['pot', 'Potencial'], ['idade', 'Idade (mais novos)'], ['salario', 'Salário (mais baixo)'], ...ATRIBUTOS_FM.map((a) => [a.id, a.nome] as [string, string])];
const meio = (p: Par) => (p[0] + p[1]) / 2;

export function vistaProcuraStaff(w: World, c: number, dia: number, f: FiltrosStaff = {}): VistaProcuraStaff {
  const F = w.fichas, o = olharDe(w, c), q = semAcentos(f.q ?? '').trim(), paises = new Set<string>(), ordem = f.ordem && ORDENS.some(([k]) => k === f.ordem) ? f.ordem : 'ovr';
  const ka = ordem in IFM ? IFM[ordem as AtributoFM] : -1, meiaA = largura(NV.atributo, o.aval);
  const linha = (p: Pessoa, v: ValoresStaff): LinhaProcura => ({ ...v, id: p.vista, nome: p.nome, cargo: p.cargo, clube: p.clube >= 0 ? w.clubes[p.clube].nome : p.onde ?? 'Livre', ...(p.clube >= 0 ? { clubeId: w.clubes[p.clube].id } : {}), idade: p.idade, pais: p.pais, salario: Math.round(p.salario), fim: p.fim });
  const achados: { p: Pessoa; v: ValoresStaff; k: number; a?: Par }[] = [], tops: { p: Pessoa; ovr: number }[] = [];
  let total = 0;
  for (const p of pessoas(w)) {
    const i = F.linha(p.id);
    if (i < 0) continue;
    if (p.pais) paises.add(p.pais);
    if (p.vista.startsWith('tr:')) tops.push({ p, ovr: F.ovr[i] });
    const livre = p.clube < 0 && !p.onde;
    if ((f.estado === 'livre' && !livre) || (f.estado === 'contratado' && livre) || (f.grupo && F.nomeGrupo(i) !== f.grupo) || (f.pais && p.pais !== f.pais) || (f.idade && p.idade > f.idade) || (f.salario && p.salario > f.salario)) continue;
    if (q && !semAcentos(p.nome).includes(q)) continue;
    const v = valoresStaff(w, o, p.id, p.clube, p.rep);
    if ((f.ovr && v.ovr[1] < f.ovr) || (f.pot && v.pot[1] < f.pot)) continue;
    total++;
    const a = ka >= 0 ? nevoa(F.atr[i * N_FM + ka], p.clube === c ? 0 : meiaA, `a${ka}${p.id}`, 20) : undefined;
    achados.push({ p, v, a, k: a ? meio(a) * 100 + meio(v.ovr) / 10 : ordem === 'pot' ? meio(v.pot) : ordem === 'idade' ? -p.idade * 1000 + meio(v.ovr) : ordem === 'salario' ? -p.salario : meio(v.ovr) });
  }
  achados.sort((x, y) => y.k - x.k || x.p.nome.localeCompare(y.p.nome) || (x.p.id < y.p.id ? -1 : 1));
  // Mudança desde a época anterior: na primeira metade do ano compara com o último fecho; depois do fecho, com o anterior.
  const mes = new Date(dia * 864e5).getUTCMonth(), H = F.hist, h = (H[mes < 5 ? H.length - 1 : H.length - 2] ?? H[0]);
  tops.sort((x, y) => y.ovr - x.ovr || y.p.rep - x.p.rep || (x.p.id < y.p.id ? -1 : 1));
  return {
    filtros: f, total, paises: [...paises].sort(), grupos: GRUPOS_STAFF.map((g) => [g, NOME_GRUPO[g]] as [string, string]), ordens: ORDENS,
    linhas: achados.slice(0, LISTAS_STAFF.procura).map(({ p, v, a }) => ({ ...linha(p, v), ...(a ? { destaque: a[0] === a[1] ? `${a[0]}` : `${a[0]}–${a[1]}` } : {}) })),
    melhores: tops.slice(0, LISTAS_STAFF.melhores).map(({ p, ovr }, k) => {
      const i = F.linha(p.id), antes = h && i < h.v.length ? h.v[i] : 0;
      return { ...linha(p, { ...valoresStaff(w, o, p.id, p.clube, 100) }), pos: k + 1, mudou: antes ? ovr - antes : null, reputacao: Math.round(p.rep) };
    }),
  };
}

/** Quadro alargado de um clube: quem lá trabalha sem ser titular. */
export interface LinhaQuadro extends ValoresStaff { id: string; nome: string; funcao: string; idade: number; salario: number; fim: number; titular: boolean }
export function vistaQuadro(w: World, c: number, meu: number): LinhaQuadro[] {
  const o = olharDe(w, meu), q = w.quadro;
  return q.doClube(c).map((i) => ({ ...valoresStaff(w, o, q.ids[i], c), id: q.ids[i], nome: q.nomes[i], funcao: `${nomeFuncao(q.funcao[i])}${q.sec[i] ? ' (formação)' : ''}`, idade: q.idade[i], salario: Math.round(q.salario[i]), fim: new Date(q.fim[i] * 864e5).getUTCFullYear(),
    titular: c === meu && !!CARGOS_DO_GRUPO[grupoDaFuncao(q.funcao[i])] })).sort((a, b) => meio(b.ovr) - meio(a.ovr) || a.nome.localeCompare(b.nome));
}

/** Pessoa do quadro alargado com a forma de um membro do staff (cópia, só para mostrar e propor). */
export function acharQuadro(w: World, id: string): { mb: MembroStaff; o: number; quadro: number } | null {
  const i = w.quadro.indice(id);
  if (i < 0) return null;
  const p = w.quadro.pessoa(i);
  return { o: p.clube, quadro: i, mb: { id: p.id, nome: p.nome, cargo: CARGOS_DO_GRUPO[grupoDaFuncao(p.funcao)]?.[0] ?? 'coach', nivel: 10, atributos: {}, salario: p.salario, contratoFim: p.fim, clube: p.clube, idade: p.idade, pais: p.pais, origem: p.real ? 'real' : 'gerado' } };
}
