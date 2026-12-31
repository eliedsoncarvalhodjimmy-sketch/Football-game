// Prompts 29 e 33: palmarés dos clubes — a fonte única dos títulos: os reais importados (só de leitura, numa estrutura partilhada
// por todas as carreiras, fora das gravações) e os ganhos no jogo, lidos do registo das épocas que a gravação já guarda
// (campeões, taças, supertaças e continentais) e das provas da época a decorrer que já acabaram. Cada título do jogo tem a
// chave competição + época + clube, por isso recarregar não duplica e as gravações antigas mostram logo o que já ganharam.
// Nada daqui entra no motor, na reputação ou nas finanças.
import type { World } from '../engine/world.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { FaseLigaUEFA } from '../engine/competitions/leaguePhase.ts';
import type { IndiceTitulos } from '../fm27/titulos.ts';
import { COMPETICOES_TITULOS, DECIDE, MARCOS_PALMARES as MP, PALMARES as K, SUPERTACAS_ANO_JOGADO, TACAS_DA_LIGA, type TipoTitulo } from '../config/titulos.ts';
import { cfgSupertaca } from '../config/supertacas.ts';
import { INICIO_HISTORICO } from '../config/historico.ts';
import { MUNDO } from '../config/mundo.ts';
import { nomeCanonico, rotuloEpoca, type LinhaHistorico } from './historico.ts';

let indice: IndiceTitulos | null = null;
/** Títulos reais (só no fm27); null no modo gerado: nenhum clube tem palmarés até ganhar no jogo. */
export function definirTitulos(i: IndiceTitulos | null | undefined) { indice = i?.versao === 1 ? i : null; }
export const haTitulosReais = () => indice !== null;

export interface Titulo {
  /** Competição do jogo (ENG1, UCL, …) ou, se não existe no jogo, o id de config/titulos.ts. */
  id: string;
  /** Nome do grupo no palmarés. */
  comp: string;
  tipo: TipoTitulo; nivel: number; ordem: number;
  epoca: string;
  /** Ano em que foi ganho. */
  ano: number;
  /** Série, quando houve vários vencedores na época. */
  grupo: string;
  clube: number;
  nome: string;
  jogo: boolean;
  /** Dividido com outro clube: conta, e diz-se. */
  partilhado: boolean;
}

interface Base { ind: IndiceTitulos | null; porClube: Map<number, Titulo[]>; porComp: Map<string, Titulo[]>; nomePrincipal: Map<string, { nome: string; ordem: number }>; semLigacao: Set<number>;
  /** Títulos de clubes antecessores (fora dos totais) e clubes com o palmarés conhecido (Prompt 33). */
  antecessores: Map<number, Titulo[]>; cobertos: Set<number> }
const bases = new WeakMap<World, Base>();

const anoInicio = () => Number(MUNDO.inicio_carreira.slice(0, 4));

/** Os títulos importados deste mundo, por clube e por competição (feito uma vez). */
function base(w: World): Base {
  const f = bases.get(w);
  if (f && f.ind === indice) return f;
  const b: Base = { ind: indice, porClube: new Map(), porComp: new Map(), nomePrincipal: new Map(), semLigacao: new Set(), antecessores: new Map(), cobertos: new Set() };
  if (indice) {
    const x = indice, idx = new Map(w.clubes.map((c, i) => [c.id, i])), Y = anoInicio();
    const clubes = x.clubes.map((id) => idx.get(id) ?? -1);
    const cfg = x.comps.map(([nome, , tipo, nivel]) => ({ nome, tipo: tipo as TipoTitulo, nivel, ...(COMPETICOES_TITULOS[nome] ?? { id: `HIST-${nome}` }) }));
    for (const c of cfg) if (c.principal) b.nomePrincipal.set(c.id, { nome: c.nome, ordem: c.ordem ?? 0 });
    const partilhados = new Set(x.partilhados ?? []);
    for (let i = 0; i < x.linhas.length; i += 6) {
      const c = cfg[x.linhas[i]], ano = x.linhas[i + 2], k = x.linhas[i + 5];
      // Ganhos depois do início da carreira: não entram (é o jogo que os decide).
      if (ano > Y || (ano === Y && K.tipos_depois_do_inicio.includes(c.tipo))) continue;
      const t: Titulo = { id: c.id, comp: c.nome, tipo: c.tipo, nivel: c.nivel, ordem: c.ordem ?? 0, epoca: x.epocas[x.linhas[i + 1]], ano, grupo: x.linhas[i + 4] >= 0 ? x.grupos[x.linhas[i + 4]] : '', clube: k >= 0 ? clubes[k] : -1, nome: x.nomes[x.linhas[i + 3]], jogo: false, partilhado: partilhados.has(i / 6) };
      if (t.clube >= 0) { const l = b.porClube.get(t.clube); if (l) l.push(t); else b.porClube.set(t.clube, [t]); }
      const l = b.porComp.get(t.id); if (l) l.push(t); else b.porComp.set(t.id, [t]);
    }
    const A = x.antecessores ?? [];
    for (let i = 0; i < A.length; i += 6) {
      const c = cfg[A[i]], clube = clubes[A[i + 4]] ?? -1;
      if (clube < 0) continue;
      const t: Titulo = { id: c.id, comp: c.nome, tipo: c.tipo, nivel: c.nivel, ordem: c.ordem ?? 0, epoca: x.epocas[A[i + 1]], ano: A[i + 2], grupo: A[i + 3] >= 0 ? x.grupos[A[i + 3]] : '', clube, nome: '', jogo: false, partilhado: A[i + 5] === 1 };
      const l = b.antecessores.get(clube); if (l) l.push(t); else b.antecessores.set(clube, [t]);
    }
    for (const id of x.cobertos ?? []) { const i = idx.get(id); if (i !== undefined) b.cobertos.add(i); }
    for (const id of x.semLigacao) { const i = idx.get(id); if (i !== undefined) b.semLigacao.add(i); }
  }
  bases.set(w, b);
  return b;
}

/** Tipo, nível e nome de uma competição do jogo. */
function compJogo(w: World, id: string): { comp: string; tipo: TipoTitulo; nivel: number; ordem: number } {
  const p = base(w).nomePrincipal.get(id);
  const l = w.ligas.find((x) => x.regras.id === id);
  if (l) return { comp: p?.nome ?? l.regras.nome, tipo: 'liga', nivel: l.regras.nivel, ordem: 0 };
  const s = cfgSupertaca(id);
  if (s) return { comp: p?.nome ?? s.nome, tipo: s.liga ? 'supertaca' : 'supertaca_europeia', nivel: 0, ordem: p?.ordem ?? 0 };
  const cont = w.continental?.competicoes.find((x) => x.id === id);
  if (cont) return { comp: p?.nome ?? cont.nome, tipo: 'europeia', nivel: 0, ordem: p?.ordem ?? 0 };
  const t = w.pacotes.flatMap((x) => x.tacas).find((x) => x.id === id);
  return { comp: p?.nome ?? t?.nome ?? id, tipo: TACAS_DA_LIGA.includes(id) ? 'taca_liga' : 'taca', nivel: 0, ordem: 0 };
}

/** Ano do título: o do fim da época ago–mai; nas supertaças o da edição (o do início da época), menos onde conta o ano em
 *  que se jogou. É a mesma regra dos títulos reais (Prompt 33), por isso os anos continuam a sequência. */
function anoDoTitulo(id: string, epoca: number, grupo: string): number {
  if (grupo === 'ano_civil') return epoca;
  return cfgSupertaca(id) && !SUPERTACAS_ANO_JOGADO.includes(id) ? epoca : epoca + 1;
}

interface Ganho { id: string; ano: number; grupo: string; clube: number; vice: number; final: string }

/** Vencedores das provas da época a decorrer que já acabaram (com o dia do último jogo). */
export function ganhosDaTemporada(t: Temporada | null | undefined): (Ganho & { dia: number })[] {
  const out: (Ganho & { dia: number })[] = [];
  if (!t) return out;
  const junta = (id: string, clube: number | null | undefined, vice: number | null | undefined, dia: number) => { if (clube != null && clube >= 0) out.push({ id, ano: t.ano, grupo: t.grupo, clube, vice: vice ?? -1, final: '', dia }); };
  for (const [id, c] of t.ligas) {
    if (!c.terminada()) continue;
    const pc = t.playoffsCampeao.get(id);
    if (pc) { if (pc.terminada()) junta(id, pc.vencedorFinal, pc.finalista, pc.jogoFinal?.diaAbs ?? 0); }
    else junta(id, c.posicao(1), c.posicao(2), c.jogos.reduce((m, j) => Math.max(m, j.diaAbs ?? 0), 0));
  }
  for (const [id, x] of t.tacas) if (x.terminada()) junta(id, x.vencedorFinal, x.finalista, x.jogoFinal?.diaAbs ?? 0);
  for (const [id, x] of t.supertacas) if (x.vencedorFinal !== null) junta(id, x.vencedorFinal, x.finalista, x.jogoFinal?.diaAbs ?? 0);
  for (const [id, x] of t.continentais) { if (!x.terminada()) continue; const ko = x instanceof FaseLigaUEFA ? x.final : x.ko; junta(id, ko.vencedorFinal, ko.finalista, ko.jogoFinal?.diaAbs ?? 0); }
  return out;
}

/** Todos os títulos ganhos no jogo (épocas fechadas e a que decorre), sem repetidos. */
function ganhosDoJogo(registos: RegistoEpoca[], t: Temporada | null | undefined): Ganho[] {
  const m = new Map<string, Ganho>();
  const junta = (g: Ganho) => { if (g.clube >= 0) m.set(`${g.id}|${g.grupo}|${g.ano}`, g); };
  for (const r of registos) {
    for (const [id, c] of Object.entries(r.campeoes)) junta({ id, ano: r.epoca, grupo: r.grupo, clube: c, vice: -1, final: '' });
    for (const fonte of [r.tacas, r.supertacas ?? {}, r.continentais]) for (const [id, x] of Object.entries(fonte)) junta({ id, ano: r.epoca, grupo: r.grupo, clube: x.vencedor, vice: x.finalista, final: x.final });
  }
  for (const g of ganhosDaTemporada(t)) if (!m.has(`${g.id}|${g.grupo}|${g.ano}`)) junta(g);
  return [...m.values()];
}

function tituloDoJogo(w: World, g: Ganho): Titulo {
  return { id: g.id, ...compJogo(w, g.id), epoca: rotuloEpoca({ grupo: g.grupo, epoca: g.ano } as RegistoEpoca), ano: anoDoTitulo(g.id, g.ano, g.grupo), grupo: '', clube: g.clube, nome: w.clubes[g.clube]?.nome ?? '', jogo: true, partilhado: false };
}

export function titulosDoClube(w: World, c: number, registos: RegistoEpoca[] = [], t?: Temporada | null): Titulo[] {
  return [...(base(w).porClube.get(c) ?? []), ...ganhosDoJogo(registos, t).filter((g) => g.clube === c).map((g) => tituloDoJogo(w, g))];
}

/** Nome de uma prova ganha no jogo e o ano do título (pela regra do palmarés). */
export const nomeDoTitulo = (w: World, id: string, epoca: number, grupo: string) => ({ comp: nomeNoJogo(w, id) ?? id, ano: anoDoTitulo(id, epoca, grupo) });
/** O nome que a prova tem no jogo ("Premier League"), sem as designações antigas do palmarés; null se não existe no jogo. */
export const nomeNoJogo = (w: World, id: string): string | null => w.ligas.find((x) => x.regras.id === id)?.regras.nome ?? cfgSupertaca(id)?.nome
  ?? w.continental?.competicoes.find((x) => x.id === id)?.nome ?? w.pacotes.flatMap((x) => x.tacas).find((x) => x.id === id)?.nome ?? null;

/** Títulos reais de um clube a partir do dia em que o treinador chegou (31/12/2026). As folhas só dão o ano, por isso no ano da
 *  chegada vale a altura em que cada prova se costuma decidir (`DECIDE`, config/titulos.ts). */
export function titulosReaisDesde(w: World, c: number, desde: number): Titulo[] {
  return (base(w).porClube.get(c) ?? []).filter((t) => {
    const k = SUPERTACAS_ANO_JOGADO.includes(t.id) ? DECIDE.inicio_do_ano : t.tipo === 'mundial' || !/[–/-]/.test(t.epoca) ? DECIDE.fim_do_ano : t.tipo === 'supertaca' || t.tipo === 'supertaca_europeia' ? DECIDE.verao : t.tipo === 'taca_liga' ? DECIDE.taca_liga : DECIDE.primavera;
    return Date.UTC(t.ano, k[0] - 1, k[1]) / 864e5 >= desde;
  });
}

const pacoteDe = (w: World, c: number) => (w.liga[c] >= 0 ? w.pacotes.find((p) => p.manifest.id === w.ligas[w.liga[c]].pacote) : w.pacotes.find((p) => p.manifest.pais === w.clubes[c].pais)) ?? null;
/** Conhecem-se os títulos nacionais deste clube? (Países cobertos por inteiro ou clube do palmarés de 2026/27, e ligado pelo
 *  fm_uid; senão não se sabe: "—".) */
export const coberto = (w: World, c: number) => indice !== null && !base(w).semLigacao.has(c) && (base(w).cobertos.has(c) || K.paises.includes(pacoteDe(w, c)?.manifest.id ?? ''));
const cobertoEuropa = (w: World, c: number) => indice !== null && !base(w).semLigacao.has(c) && pacoteDe(w, c)?.manifest.confederacao === 'UEFA';

/** null = não há dados ("—"). */
export interface Contadores { ligas: number | null; tacas: number | null; campeoes: number | null }

export function contar(w: World, c: number, L: Titulo[]): Contadores {
  const n = (f: (t: Titulo) => boolean, cob: boolean) => L.filter(f).length || (cob ? 0 : null);
  return { ligas: n((t) => t.tipo === 'liga' && t.nivel === 1, coberto(w, c)), tacas: n((t) => t.tipo === 'taca', coberto(w, c)), campeoes: n((t) => t.id === K.liga_dos_campeoes, coberto(w, c)) };
}

export interface GrupoPalmares { comp: string; id: string; seccao: string; total: number; noJogo: number; anos: { ano: number; epoca: string; grupo: string; jogo: boolean; partilhado: boolean }[] }
export interface VistaPalmares { contadores: Contadores; grupos: GrupoPalmares[]; total: number; noJogo: number; dados: boolean; /** Há dados reais dos títulos nacionais deste clube (28/12/2026): sem eles não se diz que nunca ganhou. */ coberto: boolean;
  /** Títulos de clubes anteriores, extintos ou fundidos: à parte, fora de `grupos` e dos totais. */ antecessores: GrupoPalmares[] }

const seccao = (t: Titulo) => (t.tipo === 'liga' && t.nivel !== 1 ? 'inferior' : t.tipo) as keyof typeof K.ordem;

/** Títulos agrupados por competição, pela ordem de config/titulos.ts. */
function agrupar(L: Titulo[]): GrupoPalmares[] {
  const m = new Map<string, Titulo[]>();
  for (const x of L) { const l = m.get(x.comp); if (l) l.push(x); else m.set(x.comp, [x]); }
  return [...m.values()].sort(([a], [b]) => K.ordem[seccao(a)] - K.ordem[seccao(b)] || a.nivel - b.nivel || a.ordem - b.ordem || a.comp.localeCompare(b.comp, 'pt'))
    .map((l) => ({ comp: l[0].comp, id: l[0].id, seccao: K.nomes[seccao(l[0])], total: l.length, noJogo: l.filter((x) => x.jogo).length,
      anos: l.sort((a, b) => a.ano - b.ano).map((x) => ({ ano: x.ano, epoca: x.epoca, grupo: x.grupo, jogo: x.jogo, partilhado: x.partilhado })) }));
}

/** Palmarés de um clube: mundiais, europeias, liga principal, taças, taça da liga, supertaças, divisões inferiores e, à parte, antecessores. */
export function vistaPalmares(w: World, c: number, registos: RegistoEpoca[] = [], t?: Temporada | null): VistaPalmares {
  const L = titulosDoClube(w, c, registos, t);
  return { contadores: contar(w, c, L), grupos: agrupar(L), antecessores: agrupar(base(w).antecessores.get(c) ?? []), total: L.length, noJogo: L.filter((x) => x.jogo).length, dados: coberto(w, c) || L.length > 0, coberto: coberto(w, c) };
}

/** Ano de fundação real, das folhas; null = sem dados. */
export const fundacaoReal = (w: World, c: number): number | null => indice?.fundacao[w.clubes[c].id] ?? null;

// ---------------------------------------------------------------- histórico das competições

export interface LinhaCampeao extends LinhaHistorico { grupo: string; anoTitulo: number }

/** Ano do título de uma linha do histórico ("2025–26" → 2026; ano civil → o próprio; supertaças → a edição). */
const anoFinal = (id: string, l: LinhaHistorico) => (!/[–-]/.test(l.epoca) ? l.ano : anoDoTitulo(id, l.ano, ''));

/**
 * Campeões por época: o ficheiro dos títulos manda no campeão (o mesmo do palmarés) e o histórico que já existia completa
 * com o vice, a final, o marcador e o treinador. Sem ficheiro para a competição, fica o histórico como estava.
 */
export function historicoDaCompeticao(w: World, id: string, registos: RegistoEpoca[], t?: Temporada | null): LinhaCampeao[] {
  const h = w.historico, imp = base(w).porComp.get(id) ?? [];
  const existentes = (h?.todas(id, registos) ?? []) as LinhaHistorico[];
  const jogo = existentes.filter((l) => l.fonte === 'jogo'), epJogo = new Set(jogo.map((l) => l.epoca));
  for (const g of ganhosDaTemporada(t)) if (g.id === id) {
    const epoca = rotuloEpoca({ grupo: g.grupo, epoca: g.ano } as RegistoEpoca);
    if (!epJogo.has(epoca)) jogo.push({ epoca, ano: g.ano, campeao: w.clubes[g.clube].nome, vice: w.clubes[g.vice]?.nome ?? '', terceiro: '', quarto: '', melhorMarcador: '', clubeMarcador: '', golos: null, treinador: '', final: '', nota: '', fonte: 'jogo', clube: g.clube });
  }
  const porAno = new Map<number, LinhaHistorico>();
  const reais = existentes.filter((l) => l.fonte === 'real');
  for (const l of reais) porAno.set(anoFinal(id, l), l);
  const out: LinhaCampeao[] = [], usados = new Set<LinhaHistorico>();
  for (const x of imp) {
    const l = x.grupo ? undefined : porAno.get(x.ano), nome = x.clube >= 0 ? w.clubes[x.clube].nome : x.nome;
    if (l) {
      usados.add(l);
      const mesmo = l.clube === x.clube || nomeCanonico(l.campeao) === nomeCanonico(nome) || nomeCanonico(l.campeao) === nomeCanonico(x.nome);
      out.push({ ...l, campeao: nome, treinador: mesmo ? l.treinador : '', vice: mesmo || nomeCanonico(l.vice) !== nomeCanonico(nome) ? l.vice : '', clube: x.clube >= 0 ? x.clube : null, grupo: '', anoTitulo: x.ano });
    } else out.push({ epoca: x.epoca.replace('-', '–'), ano: /[–-]/.test(x.epoca) ? parseInt(x.epoca, 10) : x.ano, campeao: nome, vice: '', terceiro: '', quarto: '', melhorMarcador: '', clubeMarcador: '', golos: null, treinador: '', final: '', nota: '', fonte: 'real', clube: x.clube >= 0 ? x.clube : null, grupo: x.grupo, anoTitulo: x.ano });
  }
  // Uma linha antiga com outro campeão num ano que o ficheiro cobre (final repetida, campeonatos paralelos) sai: conta a do ficheiro.
  const cobertos = new Set(imp.map((x) => x.ano));
  for (const l of reais) if (!usados.has(l) && !(l.campeao && cobertos.has(anoFinal(id, l)))) out.push({ ...l, clube: imp.length ? null : l.clube, grupo: '', anoTitulo: anoFinal(id, l) });
  for (const l of jogo) out.push({ ...l, grupo: '', anoTitulo: anoFinal(id, l) });
  return out.sort((a, b) => a.anoTitulo - b.anoTitulo || a.grupo.localeCompare(b.grupo, 'pt'));
}

const semAcentos = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Clube de um nome solto (vices, linhas sem fm_uid) nesta competição: primeiro os nomes do ficheiro do mesmo país; depois um
 *  clube do jogo com esse nome, mas só do país da prova (ou da mesma confederação): "Barcelona" em Espanha não é o do Equador. */
function clubePorNome(w: World, id: string): (nome: string) => number | null {
  const L = base(w).porComp.get(id) ?? [], m = new Map<string, number>();
  for (const x of L) if (x.clube >= 0) m.set(nomeCanonico(x.nome), x.clube);
  const pac = w.pacotes.find((p) => p.tacas.some((t) => t.id === id) || p.ligas.some((l) => w.ligas[l].regras.id === id || w.ligas[l].regras.id === cfgSupertaca(id)?.liga));
  const conf = w.pacotes.find((p) => (w.qualificados.get(id) ?? []).some((q) => pacoteDe(w, q.clube) === p))?.manifest.confederacao;
  return (nome) => {
    const n = nomeCanonico(nome), a = m.get(n);
    if (a !== undefined) return a;
    // Nome curto ("Sporting" → "Sporting CP"): só se couber num único campeão desta prova.
    const partes = new Set([...m].filter(([k]) => ` ${semAcentos(k)} `.includes(` ${semAcentos(n)} `)).map(([, k]) => k));
    if (partes.size === 1) return [...partes][0];
    const c = w.historico?.clubeDoNome(nome) ?? null;
    if (c === null) return null;
    const p = pacoteDe(w, c);
    return pac ? (p === pac ? c : null) : conf ? (p?.manifest.confederacao === conf ? c : null) : c;
  };
}

/** Só se conhecem os vencedores que estão nas divisões do palmarés de 2026/27: a lista de campeões tem falhas. */
export const historicoParcial = (w: World, id: string) => (base(w).porComp.get(id) ?? []).some((x) => COMPETICOES_TITULOS[x.comp]?.parcial);

/** Clubes com mais títulos de uma competição. */
export function rankingTitulos(w: World, id: string, L: LinhaCampeao[]): { clube: string; idx: number | null; titulos: number; anteriores: number; vices: number; epocas: string[]; noJogo: number }[] {
  const ini = INICIO_HISTORICO[id] ?? 0, porNome = clubePorNome(w, id);
  const m = new Map<string, { clube: string; idx: number | null; titulos: number; anteriores: number; vices: number; epocas: string[]; noJogo: number }>();
  const get = (nome: string, c: number | null) => { const k = c ?? porNome(nome), ch = k !== null ? `#${k}` : nomeCanonico(nome); let x = m.get(ch); if (!x) m.set(ch, x = { clube: k !== null ? w.clubes[k].nome : nomeCanonico(nome), idx: k, titulos: 0, anteriores: 0, vices: 0, epocas: [], noJogo: 0 }); return x; };
  const ligados = base(w).porComp.has(id), solto = (n: string) => `~${semAcentos(nomeCanonico(n))}`;
  for (const l of L) {
    // Com o ficheiro dos títulos o campeão está ligado pelo fm_uid: sem ligação fica pelo nome do ficheiro, sem o confundir com um clube parecido do jogo.
    if (!l.campeao) continue;
    let x: ReturnType<typeof get> | undefined;
    if (ligados && l.clube === null) { x = m.get(solto(l.campeao)); if (!x) m.set(solto(l.campeao), x = { clube: l.campeao, idx: null, titulos: 0, anteriores: 0, vices: 0, epocas: [], noJogo: 0 }); }
    else x = get(l.campeao, l.clube);
    x.titulos++; if (l.ano < ini) x.anteriores++; if (l.fonte === 'jogo') x.noJogo++; x.epocas.push(l.epoca);
  }
  // Os vices só têm nome: juntam-se ao campeão com o mesmo nome, mesmo que esse não esteja ligado a um clube do jogo.
  for (const l of L) if (l.vice) (m.get(solto(l.vice)) ?? get(l.vice, null)).vices++;
  return [...m.values()].sort((a, b) => b.titulos - a.titulos || b.vices - a.vices || a.clube.localeCompare(b.clube, 'pt'));
}

/** Competições que só existem no ficheiro dos títulos (ids de config/titulos.ts) e o nome de cada uma. */
export function competicoesDosTitulos(w: World): { id: string; nome: string }[] {
  const out: { id: string; nome: string }[] = [];
  for (const [id, L] of base(w).porComp) out.push({ id, nome: (L.find((x) => x.ordem === 0) ?? L[0]).comp });
  return out;
}

// ---------------------------------------------------------------- marcos para a imprensa

export interface MarcoTitulo { clube: number; id: string; dia: number; titulo: string; texto: string; peso: number }

/** Marcos dos títulos decididos entre dois dias: 1.º título da história, fim de jejum e recorde da competição. Só quando
 *  os dados o permitem afirmar (clube coberto pelo ficheiro); no modo gerado não há marcos. */
export function marcosPalmares(w: World, de: number, ate: number, registos: RegistoEpoca[], t: Temporada): MarcoTitulo[] {
  if (!indice) return [];
  const out: MarcoTitulo[] = [];
  for (const g of ganhosDaTemporada(t)) {
    if (g.dia < de || g.dia > ate) continue;
    const novo = tituloDoJogo(w, g), nome = w.clubes[g.clube].nome;
    const cob = novo.tipo === 'europeia' || novo.tipo === 'supertaca_europeia' ? cobertoEuropa(w, g.clube) : coberto(w, g.clube);
    // Supertaças nacionais: sem títulos reais importados, não se sabe se é o primeiro ou o regresso.
    if (!cob || (novo.tipo === 'supertaca' && !base(w).porComp.has(g.id))) continue;
    const antes = titulosDoClube(w, g.clube, registos, t).filter((x) => !(x.jogo && x.id === g.id && x.epoca === novo.epoca));
    const daProva = antes.filter((x) => x.id === g.id), n = daProva.length + 1;
    const nacional = coberto(w, g.clube);
    if (!antes.length && nacional) { out.push({ clube: g.clube, id: g.id, dia: g.dia, titulo: 'Primeiro título da história', texto: `${nome} conquista o primeiro título da sua história: ${novo.comp}.`, peso: 3 }); continue; }
    const cont = new Map<string, number>();
    for (const l of historicoDaCompeticao(w, g.id, registos, t)) if (l.campeao && !(l.fonte === 'jogo' && l.epoca === novo.epoca)) { const k = l.clube !== null ? `#${l.clube}` : l.campeao; cont.set(k, (cont.get(k) ?? 0) + 1); }
    const outros = Math.max(0, ...[...cont].filter(([k]) => k !== `#${g.clube}`).map(([, v]) => v));
    if (n >= MP.recorde_minimo && n === outros + 1) { out.push({ clube: g.clube, id: g.id, dia: g.dia, titulo: 'Recorde de títulos', texto: `${nome} vence a prova (${novo.comp}) pela ${n}.ª vez e passa a ser o clube com mais títulos.`, peso: 2.5 }); continue; }
    if (n >= MP.recorde_minimo && n === outros) { out.push({ clube: g.clube, id: g.id, dia: g.dia, titulo: 'Recorde de títulos igualado', texto: `${nome} chega aos ${n} títulos (${novo.comp}) e iguala o recorde da prova.`, peso: 2 }); continue; }
    if (!daProva.length) { out.push({ clube: g.clube, id: g.id, dia: g.dia, titulo: 'Título inédito', texto: `${nome} vence pela primeira vez: ${novo.comp}.`, peso: 1.5 }); continue; }
    const anos = novo.ano - Math.max(...daProva.map((x) => x.ano));
    if (anos >= MP.jejum_minimo) out.push({ clube: g.clube, id: g.id, dia: g.dia, titulo: `Fim de um jejum de ${anos} anos`, texto: `${nome} volta a ganhar ${anos} anos depois: ${novo.comp} (último título em ${novo.ano - anos}).`, peso: 1 + Math.min(1, anos / 100) });
  }
  return out;
}
