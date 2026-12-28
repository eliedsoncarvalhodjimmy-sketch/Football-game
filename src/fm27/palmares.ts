// Prompt 33: palmarés dos clubes na época 2026/27 (data/fm27/palmares_2026_27.md, privado) → data/fm27/palmares_2026_27.json
// (um registo por título, com o fm_uid do clube) → junta-se aos títulos do Prompt 29 sem repetir. Funções puras: Node e
// importação no aparelho. Nada disto entra no motor, na reputação nem nas finanças, e no modo gerado não existe.
import { parseCsv } from '../data/csv.ts';
import { COMPETICOES_TITULOS, PAISES_PALMARES, PROVAS_PALMARES, type TipoTitulo } from '../config/titulos.ts';
import type { IndiceTitulos } from './titulos.ts';

export interface TituloLido { competicao: string; ano: number; zona: '' | 'N' | 'S'; partilhado: boolean; antecessor: boolean }
export interface ClubeLido { pais: string; divisao: number; clube: string; equipaB: boolean; titulos: TituloLido[] }

/** Registo do ficheiro de dados: um por título. */
export interface TituloPalmares { pais: string; competicao: string; tipo: TipoTitulo; nivel: number; ano: number; zona: string; partilhado: boolean; antecessor: boolean; clube: string; fm_uid: string }
export type Ligacao = 'titulos' | 'nome' | 'por_confirmar';
export interface ClubePalmares { pais: string; divisao: number; clube: string; equipa_b: boolean; fm_uid: string; nome_no_fm27: string; ligacao: Ligacao }
export interface FicheiroPalmares { versao: 1; clubes: ClubePalmares[]; titulos: TituloPalmares[] }

/** Lê as listas do documento. Um total diferente do número de anos, ou uma linha que não se percebe, é erro: não se adivinha. */
export function lerPalmares(txt: string): ClubeLido[] {
  const out: ClubeLido[] = [], ini = txt.search(/^# 6\. Dados/m);
  let pais = '', divisao = 0;
  for (const l of txt.slice(Math.max(0, ini)).split(/\r?\n/)) {
    let m: RegExpExecArray | null;
    if ((m = /^## (.+?)\s*$/.exec(l))) { pais = m[1]; divisao = 0; continue; }
    if ((m = /^### (\d)\.ª divisão/.exec(l))) { divisao = Number(m[1]); continue; }
    if (!l.startsWith('- ')) continue;
    if (!pais || !divisao) throw new Error(`palmarés: linha fora de uma divisão: ${l.slice(0, 80)}`);
    if ((m = /^- (Sem títulos nas provas cobertas|Equipas B sem títulos)[^:]*: (.+?)\.?\s*$/.exec(l))) {
      for (const clube of m[2].split(', ')) out.push({ pais, divisao, clube, equipaB: m[1].startsWith('Equipas B'), titulos: [] });
      continue;
    }
    if (!(m = /^- \*\*(.+?)\*\* — (.+?)\.?\s*$/.exec(l))) throw new Error(`palmarés: linha por perceber: ${l.slice(0, 80)}`);
    const c: ClubeLido = { pais, divisao, clube: m[1], equipaB: /(^Jong | B$| II$)/.test(m[1]), titulos: [] };
    for (const parte of m[2].split('; ')) {
      const x = /^(\[antecessor, )?(.+) \((\d+)\): ([^\]]+)\]?$/.exec(parte);
      if (!x) throw new Error(`palmarés: ${c.clube}: por perceber: ${parte.slice(0, 80)}`);
      const anos = x[4].split(', ');
      if (anos.length !== Number(x[3])) throw new Error(`palmarés: ${c.clube}, ${x[2]}: total ${x[3]}, mas ${anos.length} anos`);
      for (const a of anos) {
        const y = /^(\d{4})([NS]?)(\*?)$/.exec(a);
        if (!y) throw new Error(`palmarés: ${c.clube}, ${x[2]}: ano por perceber: ${a}`);
        c.titulos.push({ competicao: x[2], ano: Number(y[1]), zona: y[2] as TituloLido['zona'], partilhado: !!y[3], antecessor: !!x[1] });
      }
    }
    out.push(c);
  }
  return out;
}

/** Competição (nome comum às duas fontes), tipo e nível de uma prova do documento. */
export function provaDoPalmares(pais: string, prova: string): { comp: string; tipo: TipoTitulo; nivel: number } {
  const l = /^(\d)\.ª divisão/.exec(prova);
  if (l) { const comp = PROVAS_PALMARES.ligas[pais]?.[Number(l[1]) - 1]; if (comp) return { comp, tipo: 'liga', nivel: Number(l[1]) }; }
  const x = PROVAS_PALMARES.internacionais[prova] ?? PROVAS_PALMARES.nacionais[pais]?.[prova];
  if (!x) throw new Error(`palmarés: prova desconhecida: ${prova} (${pais})`);
  return { comp: x[0], tipo: x[1], nivel: 0 };
}
const idComp = (nome: string) => COMPETICOES_TITULOS[nome]?.id ?? `HIST-${nome}`;

const normal = (s: string) => s.replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Siglas e números que não distinguem um clube. */
const VAZIAS = new Set('fc sc cf ac as ss us rc sv vfl vfb tsv sd ud cd rcd afc club clube de do da of the 1 01 04 05 07 96 98 1899 calcio kv ks ksk krc'.split(' '));
const palavras = (s: string) => { const t = normal(s).split(' '), u = t.filter((x) => !VAZIAS.has(x)); return new Set(u.length ? u : t); };
const comum = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;
const semelhanca = (a: string, b: string) => { const x = new Set(normal(a).split(' ')), y = new Set(normal(b).split(' ')), c = comum(x, y); return c / (x.size + y.size - c); };

interface ClubeFm { nome: string; curto: string; pais: string; liga: string; uid: string }

/**
 * Liga cada clube ao fm_uid. 1.º: a correspondência do Prompt 29 (o fm_uid que em titulos_clubes.csv tem a maioria dos
 * mesmos títulos). 2.º: nome dentro do país e da divisão. 3.º: o único que sobra dos dois lados na mesma divisão. Em caso de
 * dúvida fica "por confirmar", sem fm_uid. Um fm_uid nunca serve a dois clubes.
 */
export function ligarPalmares(lidos: ClubeLido[], txtTitulos: string | null, txtClubes: string): FicheiroPalmares {
  const fm: ClubeFm[] = parseCsv(txtClubes).filter((r) => r.fm_uid).map((r) => ({ nome: r.nome, curto: r.nome_curto ?? '', pais: r.pais ?? '', liga: r.liga_futceo ?? '', uid: r.fm_uid }));
  const porUid = new Map(fm.map((r) => [r.uid, r])), usados = new Set<string>(), lig = new Map<ClubeLido, { uid: string; como: Ligacao }>();
  const liga = (c: ClubeLido, uid: string, como: Ligacao) => { lig.set(c, { uid, como }); usados.add(uid); };
  // 1.º: títulos em comum com o ficheiro do Prompt 29.
  const nomesCsv = new Map<string, Set<string>>(), porProva = new Map<string, { uid: string; zona: string }[]>();
  if (txtTitulos) for (const r of parseCsv(txtTitulos)) if (r.fm_uid) {
    const k = `${idComp(r.competicao)}|${r.ano}`, l = porProva.get(k), x = { uid: r.fm_uid, zona: normal(r.grupo ?? '').slice(0, 1) };
    if (l) l.push(x); else porProva.set(k, [x]);
    const n = nomesCsv.get(r.fm_uid) ?? new Set<string>(); n.add(r.clube); if (r.nome_no_fm27) n.add(r.nome_no_fm27); nomesCsv.set(r.fm_uid, n);
  }
  const cand: { c: ClubeLido; uid: string; n: number }[] = [];
  for (const c of lidos) {
    const v = new Map<string, number>(); let tot = 0;
    for (const t of c.titulos) if (!t.antecessor) {
      const l = porProva.get(`${idComp(provaDoPalmares(c.pais, t.competicao).comp)}|${t.ano}`);
      if (!l) continue;
      tot++;
      for (const x of l) if (!t.zona || !x.zona || x.zona === t.zona.toLowerCase()) v.set(x.uid, (v.get(x.uid) ?? 0) + 1);
    }
    const o = [...v].sort((a, b) => b[1] - a[1]);
    if (!o.length || o[0][1] * 2 <= tot || (o[1] && o[1][1] === o[0][1])) continue;
    const [uid, n] = o[0], f = porUid.get(uid), nomes = [...(nomesCsv.get(uid) ?? []), f?.nome ?? '', f?.curto ?? ''];
    // Com poucos títulos, uma série ganha no mesmo ano por outro clube podia enganar: o nome tem de ter algo em comum.
    if (f && (n >= 3 || nomes.some((x) => comum(palavras(c.clube), palavras(x)) > 0))) cand.push({ c, uid, n });
  }
  for (const { c, uid } of cand.sort((a, b) => b.n - a.n)) if (!usados.has(uid)) liga(c, uid, 'titulos');
  // 2.º: nome, país e divisão.
  const livres = (c: ClubeLido) => fm.filter((r) => !usados.has(r.uid) && r.liga === `${PAISES_PALMARES[c.pais].liga}${c.divisao}`);
  const resto = () => lidos.filter((c) => !lig.has(c));
  const unico = (l: ClubeFm[]) => (l.length === 1 ? l[0] : null);
  for (const c of resto()) { const r = unico(livres(c).filter((x) => [x.nome, x.curto].some((n) => normal(n) === normal(c.clube)))); if (r) liga(c, r.uid, 'nome'); }
  // Equipa B: o nome do FM27 é o da principal com "B" ou "II".
  for (const c of resto()) { const m = /^(.+) (B|II)$/.exec(c.clube), p = m && lidos.find((x) => x.pais === c.pais && x.clube === m[1]), f = p && porUid.get(lig.get(p)?.uid ?? ''); if (!m || !f) continue; const r = unico(livres(c).filter((x) => normal(x.nome) === normal(`${f.nome} ${m[2]}`))); if (r) liga(c, r.uid, 'nome'); }
  for (const c of resto()) {
    const l = livres(c).map((r) => ({ r, c: Math.max(comum(palavras(c.clube), palavras(r.nome)), comum(palavras(c.clube), palavras(r.curto))) / palavras(c.clube).size, s: Math.max(semelhanca(c.clube, r.nome), semelhanca(c.clube, r.curto)) })).filter((x) => x.c > 0.5 || x.s >= 0.5).sort((a, b) => b.c - a.c || b.s - a.s);
    if (l.length && (l.length === 1 || l[0].c > l[1].c || l[0].s > l[1].s)) liga(c, l[0].r.uid, 'nome');
  }
  // Noutra divisão do mesmo país só com o nome igual: a diferença fica no relatório.
  for (const c of resto()) { const r = unico(fm.filter((x) => !usados.has(x.uid) && PAISES_PALMARES[c.pais].fm.includes(x.pais) && [x.nome, x.curto].some((n) => normal(n) === normal(c.clube)))); if (r) liga(c, r.uid, 'nome'); }
  // 3.º: um só por ligar de cada lado, na mesma divisão.
  for (const c of resto()) { const l = livres(c); if (l.length === 1 && resto().filter((x) => x.pais === c.pais && x.divisao === c.divisao).length === 1) liga(c, l[0].uid, 'nome'); }
  const f: FicheiroPalmares = { versao: 1, clubes: [], titulos: [] };
  for (const c of lidos) {
    const x = lig.get(c), uid = x?.uid ?? '';
    f.clubes.push({ pais: c.pais, divisao: c.divisao, clube: c.clube, equipa_b: c.equipaB, fm_uid: uid, nome_no_fm27: porUid.get(uid)?.nome ?? '', ligacao: x?.como ?? 'por_confirmar' });
    for (const t of c.titulos) { const p = provaDoPalmares(c.pais, t.competicao); f.titulos.push({ pais: c.pais, competicao: p.comp, tipo: p.tipo, nivel: p.nivel, ano: t.ano, zona: t.zona === 'N' ? 'Norte' : t.zona === 'S' ? 'Sul' : '', partilhado: t.partilhado, antecessor: t.antecessor, clube: c.clube, fm_uid: uid }); }
  }
  return f;
}

export interface Conflito { competicao: string; ano: number; clube: string; mantido: string; antecessor: boolean }
export interface RelatorioPalmares { titulos: number; antecessores: number; repetidos: number; novos: number; conflitos: Conflito[]; foraDoJogo: number; clubes: number; ligados: number; porConfirmar: string[] }

/** "1999-00" nas provas de época; o ano da edição nas supertaças e nos mundiais. */
const epocaDe = (t: TituloPalmares) => (t.tipo === 'supertaca' || t.tipo === 'supertaca_europeia' || t.tipo === 'mundial' ? String(t.ano) : `${t.ano - 1}-${String(t.ano % 100).padStart(2, '0')}`);

/**
 * Junta o palmarés de 2026/27 aos títulos já importados (altera `ind`). Chave: competição (pelo id) + ano + clube; a zona só
 * desempata. Existe nas duas fontes → fica um. Só existe aqui → entra. O mesmo título está noutro clube → fica o que estava
 * e regista-se o conflito, a não ser que seja partilhado, de outra zona, ou que o próprio documento dê o ano aos dois
 * (épocas com duas séries). Repetir a junção dá o mesmo índice.
 */
export function juntarPalmares(ind: IndiceTitulos, f: FicheiroPalmares): RelatorioPalmares {
  const rel: RelatorioPalmares = { titulos: 0, antecessores: 0, repetidos: 0, novos: 0, conflitos: [], foraDoJogo: 0, clubes: f.clubes.length, ligados: f.clubes.filter((c) => c.fm_uid).length, porConfirmar: f.clubes.filter((c) => !c.fm_uid).map((c) => `${c.clube} (${c.pais})`) };
  const L = ind.linhas, N = 6;
  const pos = <T>(arr: T[]) => { const m = new Map(arr.map((x, i) => [x, i])); return (v: T) => { let i = m.get(v); if (i === undefined) { i = arr.length; arr.push(v); m.set(v, i); } return i; }; };
  const pE = pos(ind.epocas), pG = pos(ind.grupos), pN = pos(ind.nomes), pK = pos(ind.clubes);
  const comps = new Map(ind.comps.map((c, i) => [c[0], i]));
  const pC = (t: TituloPalmares) => { let i = comps.get(t.competicao); if (i === undefined) { i = ind.comps.length; ind.comps.push([t.competicao, t.pais, t.tipo, t.nivel]); comps.set(t.competicao, i); } return i; };
  // Clube → chave: o do jogo, se estiver ligado; senão o nome (equipas B e clubes fora do jogo).
  const chaveNome = (n: string) => `~${normal(n)}`;
  const chave = (uid: string, nome: string) => { const id = uid ? ind.uids[uid] : undefined; return id ? `#${id}` : chaveNome(nome); };
  const chaveLinha = (i: number) => (L[i + 5] >= 0 ? `#${ind.clubes[L[i + 5]]}` : chaveNome(ind.nomes[L[i + 3]]));
  const linhas = new Map<string, number[]>();
  const kProva = (comp: string, ano: number) => `${idComp(comp)}|${ano}`;
  const indexa = (i: number) => { const k = kProva(ind.comps[L[i]][0], L[i + 2]), l = linhas.get(k); if (l) l.push(i); else linhas.set(k, [i]); };
  for (let i = 0; i < L.length; i += N) indexa(i);
  // Clubes a quem o documento dá cada prova e ano (com o nome do FM27, para os que não estão no jogo).
  const nomeFm = new Map(f.clubes.map((c) => [c.fm_uid, c.nome_no_fm27]));
  const chaves = (t: TituloPalmares) => { const k = chave(t.fm_uid, t.clube); return k.startsWith('#') ? [k] : [k, chaveNome(nomeFm.get(t.fm_uid) || t.clube)]; };
  const doDoc = new Map<string, Set<string>>();
  for (const t of f.titulos) { const k = kProva(t.competicao, t.ano), s = doDoc.get(k) ?? new Set<string>(); for (const x of chaves(t)) s.add(x); doDoc.set(k, s); }
  const partilhados = new Set<number>(), antecessores: number[] = [];
  for (const t of f.titulos) {
    const k = kProva(t.competicao, t.ano), ks = chaves(t), ex = linhas.get(k) ?? [], id = t.fm_uid ? ind.uids[t.fm_uid] : undefined;
    const meu = ex.find((i) => ks.includes(chaveLinha(i)));
    const conflito = (i: number) => rel.conflitos.push({ competicao: t.competicao, ano: t.ano, clube: t.clube, mantido: ind.nomes[L[i + 3]], antecessor: t.antecessor });
    if (t.antecessor) {
      rel.antecessores++;
      // O ficheiro do Prompt 29 já o dá ao próprio clube: manda ele, e não aparece duas vezes.
      if (meu !== undefined) conflito(meu);
      else if (id) antecessores.push(pC(t), pE(epocaDe(t)), t.ano, t.zona ? pG(t.zona) : -1, pK(id), t.partilhado ? 1 : 0);
      continue;
    }
    rel.titulos++;
    if (!id) rel.foraDoJogo++;
    if (meu !== undefined) { rel.repetidos++; if (t.partilhado) partilhados.add(meu / N); continue; }
    const outros = ex.filter((i) => !(t.zona && L[i + 4] >= 0 && normal(ind.grupos[L[i + 4]])[0] !== t.zona[0].toLowerCase()));
    if (outros.length && !t.partilhado && !outros.every((i) => doDoc.get(k)!.has(chaveLinha(i)))) { conflito(outros[0]); continue; }
    rel.novos++;
    const i = L.length;
    L.push(pC(t), pE(epocaDe(t)), t.ano, pN(t.clube), t.zona ? pG(t.zona) : -1, id ? pK(id) : -1);
    indexa(i);
    if (t.partilhado) partilhados.add(i / N);
  }
  ind.partilhados = [...partilhados].sort((a, b) => a - b);
  ind.antecessores = antecessores;
  ind.cobertos = f.clubes.map((c) => ind.uids[c.fm_uid]).filter((x): x is string => !!x);
  return rel;
}
