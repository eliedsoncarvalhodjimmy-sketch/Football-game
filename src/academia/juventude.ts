// Prompt 24: newgens e intakes realistas. Passo A (classe nacional anual por país) + Passo B (captação: draft mundial por
// PA decrescente) + realização, diáspora, elegibilidade e pool exterior. Substitui o intake por clube do Prompt 4 §3.3
// (6–12 por clube pela tabela) e a atribuição de potencial por clube do Prompt 7, Bloco C.
// Determinístico: cada país tem o seu fluxo (semente, país, ano); o draft tem o do ano.
import { POLITICA_BASCA } from '../config/politicaClube.ts';
import { temPolitica } from '../mercado/politicaClube.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Academia } from './academia.ts';
import { ESC } from './academia.ts';
import { INTAKE as I } from '../config/academia.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import { CONFEDERACAO_FM } from '../config/paisesFm.ts';
import { COMPETICOES_SELECOES } from '../config/competicoesSelecoes.ts';
import { nivelBloco23, coberturaScouting } from '../economia/infra23Motor.ts';
import { precisaoScout } from '../economia/infra23.ts';
import { indiceRiqueza } from '../economia/contratos.ts';
import { gerarJogador } from '../players/gerador.ts';
import { POSICOES, type Posicao } from '../config/papeis.ts';
import { GERACAO_JOGADORES as GJ } from '../config/geracaoJogadores.ts';
import { localClube } from '../scouting/missoesJovens.ts';
import ELEG from '../config/juventude/elegibilidade.json';
import {
  CFG as J, HERANCA as H, tabelaPaises, tabelaDiaspora, universo, proximoZ, factorGeracao, rotuloGeracao, sortearPa, sortearPaAbaixo,
  caixaPa, ruidoPercebido, factorRealizacao, vagasIntake, quotaHeranca, sortearPeso, mediaPa, potencialParaPa, type PaisJuv, type EdicaoPais,
} from './classeNacional.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const anoDe = (dia: number) => new Date(dia * 864e5).getUTCFullYear();
const diaDe = (ano: number, mes: number, d: number) => Math.floor(Date.UTC(ano, mes, d) / 864e5);

/** Poisson para médias grandes (aproximação normal acima de 30). */
export function poisson(rng: Rng, l: number): number {
  return l > 30 ? Math.max(0, Math.round(rng.normal(l, Math.sqrt(l)))) : rng.poisson(l);
}

// ---------------------------------------------------------------- draft (puro)

export interface Candidato { pais: string; pa: number }
export interface ClubeDraft {
  c: number; pais: string; conf: string; rep: number; repLiga: number; qCampos: number; qRes: number;
  /** Cobertura do departamento de scouting (0–1) e nível de quem avalia os jovens (1–20). */
  cob: number; scout: number; dinheiro: number; vagas: number; utilizador: boolean;
  /** Só capta jovens deste país (política de origem do clube). */
  soPais?: string;
}
export interface ResultadoDraft {
  /** Clube que captou cada candidato (−1: ninguém). */
  clube: Int32Array;
  /** Filho da terra (joia local). */
  local: Uint8Array;
  /** PA percebido pelo clube que captou (ou pelo mundo, se ninguém captou). */
  percebido: Float32Array;
  /** Clubes que abordaram cada candidato (só quando um clube do utilizador esteve na corrida). */
  corrida: Map<number, { clube: number; percebido: number }[]>;
  /** Vagas que sobram por clube (para a massa) e candidatos captados por clube. */
  sobra: Int32Array;
  captados: Int32Array;
}

/** Tipo de proximidade entre dois países: 0 mesmo, 1 vizinho (sub-região ou língua), 2 confederação, 3 resto. */
export function tipoProximidade(a: PaisJuv | undefined, b: PaisJuv | undefined): number {
  if (!a || !b) return 3;
  if (a.codigo === b.codigo) return 0;
  const lingua = a.idiomas.some((l) => b.idiomas.includes(l) && (a.conf === b.conf || J.captacao.linguas_transcontinentais.includes(l)));
  if (a.sub === b.sub || lingua) return 1;
  return a.conf === b.conf ? 2 : 3;
}

/** Cobertura do clube num país (0–1): o próprio país 1; vizinhos e confederação, a do departamento; fora, menos. */
export function coberturaPais(cl: ClubeDraft, tipo: number): number {
  return tipo === 0 ? 1 : tipo <= 2 ? cl.cob : cl.cob * J.captacao.cobertura_fora_confederacao;
}

/**
 * Passo B: os candidatos escolhem por PA decrescente (o melhor escolhe primeiro). Joia local (3–6%): fica no clube da
 * terra. Senão, cada clube com vagas repara nele (proximidade × cobertura), percebe o PA com ruído (precisão do scouting
 * de jovens) e aborda-o se o percebido passa a fasquia da sua reputação; o jovem escolhe por softmax da utilidade
 * (reputação, liga, campos juvenis, oportunidade, dinheiro, proximidade). Os clubes do utilizador seguem as mesmas regras.
 */
export function draftar(cands: Candidato[], clubes: ClubeDraft[], tab: Map<string, PaisJuv>, rng: Rng): ResultadoDraft {
  const C = J.captacao, A = C.abordagem, W = C.pesos, X = C.proximidade, n = cands.length;
  const res: ResultadoDraft = {
    clube: new Int32Array(n).fill(-1), local: new Uint8Array(n), percebido: new Float32Array(n), corrida: new Map(),
    sobra: new Int32Array(clubes.length), captados: new Int32Array(clubes.length),
  };
  clubes.forEach((cl, k) => (res.sobra[k] = cl.vagas));
  const proxTipo = [X.pais, X.vizinho, X.confederacao, X.resto];
  // Tipos de proximidade por (país do clube, país do jovem), em cache.
  const tipos = new Map<string, Uint8Array>();
  const tiposDe = (p: string) => {
    let t = tipos.get(p);
    if (!t) { const pj = tab.get(p); t = Uint8Array.from(clubes, (cl) => tipoProximidade(tab.get(cl.pais), pj)); tipos.set(p, t); }
    return t;
  };
  const porPais = new Map<string, number[]>();
  clubes.forEach((cl, k) => (porPais.get(cl.pais) ?? porPais.set(cl.pais, []).get(cl.pais)!).push(k));
  const ordem = cands.map((_, i) => i).sort((a, b) => cands[b].pa - cands[a].pa || a - b);
  const [j0, j1] = C.joia_local as [number, number];
  const ab: number[] = [], pe: number[] = [], ut: number[] = [];
  for (const i of ordem) {
    const y = cands[i], t = tiposDe(y.pais);
    // Filho da terra: um clube do país com vagas, ao acaso (mais vezes um clube pequeno: peso (100 − reputação)²).
    const locais = (porPais.get(y.pais) ?? []).filter((k) => res.sobra[k] > 0);
    if (locais.length && rng.chance(j0 + (j1 - j0) * rng.next())) {
      const pj = (x: number) => (100 - Math.min(99, clubes[x].rep)) ** 2;
      let s = 0; for (const x of locais) s += pj(x);
      let r = rng.next() * s, k = locais[locais.length - 1];
      for (const x of locais) { r -= pj(x); if (r <= 0) { k = x; break; } }
      res.clube[i] = clubes[k].c; res.local[i] = 1; res.percebido[i] = y.pa; res.sobra[k]--; res.captados[k]++;
      continue;
    }
    ab.length = 0; pe.length = 0; ut.length = 0;
    let utilizador = false;
    // Menores estrangeiros (FIFA art. 19): sair do país aos 15–16 é a excepção (a família muda-se; dentro da UEFA, mais fácil).
    const ME = C.menores_estrangeiro, uefa = tab.get(y.pais)?.conf === 'UEFA', base = uefa ? ME.uefa : ME.outros, fechado = ME.fechados.includes(y.pais);
    const el = clamp((y.pa - ME.elite_pa[0]) / (ME.elite_pa[1] - ME.elite_pa[0]), 0, 1);
    const exportavel = rng.chance(base + (Math.max(base, uefa ? ME.elite_max : ME.elite_max_outros) - base) * el);
    for (let k = 0; k < clubes.length; k++) {
      if (res.sobra[k] <= 0) continue;
      const cl = clubes[k], tp = t[k];
      if (cl.soPais && cl.soPais !== y.pais) continue;
      if (tp >= 2 && cl.rep < C.estrangeiro_taxa_min_reputacao) continue;
      const cob = coberturaPais(cl, tp), [m0, m1] = C.cobertura_mult as [number, number];
      const prox = tp === 0 ? 1 : Math.min(1, proxTipo[tp] + C.residencia_por_nivel * clamp(cl.qRes, 0, 10));
      if (tp > 0 && (!exportavel || ME.fechados.includes(cl.pais) !== fechado)) continue;
      if (!rng.chance(Math.min(1, A.prob_reparar * prox * (m0 + (m1 - m0) * cob)))) continue;
      const vista = y.pa + rng.normal(0, ruidoPercebido(precisaoScout(cl.scout, cob, 1, true)));
      if (vista < A.base + A.por_reputacao * cl.rep) continue;
      const oport = 1 - Math.min(1, res.captados[k] / Math.max(1, cl.vagas));
      ab.push(k); pe.push(vista);
      ut.push(W.reputacao * cl.rep / 100 + W.liga * cl.repLiga / 100 + W.campos * cl.qCampos / 10 + W.oportunidade * oport + W.dinheiro * cl.dinheiro + W.proximidade * prox);
      if (cl.utilizador) utilizador = true;
    }
    if (!ab.length) { res.percebido[i] = y.pa + rng.normal(0, ruidoPercebido(J.exterior.precisao_mundo)); continue; }
    const mx = Math.max(...ut);
    let s = 0; const ps = ut.map((u) => { const e = Math.exp((u - mx) / C.temperatura); s += e; return e; });
    let r = rng.next() * s, q = ab.length - 1;
    for (let z = 0; z < ab.length; z++) { r -= ps[z]; if (r <= 0) { q = z; break; } }
    const k = ab[q];
    res.clube[i] = clubes[k].c; res.percebido[i] = pe[q]; res.sobra[k]--; res.captados[k]++;
    if (utilizador) res.corrida.set(i, ab.map((x, z) => ({ clube: clubes[x].c, percebido: pe[z] })));
  }
  return res;
}

// ---------------------------------------------------------------- estado no mundo

export interface ClasseAno {
  ano: number; n: number; z: number; rotulo: 'ouro' | 'boa' | 'normal' | 'fraca'; media: number; hist: number[];
  candidatos: number; materializados: number; captados: number; noJogo: number;
  /** Melhores (jogadores materializados, por PA), até 5. */
  top: number[];
}
export interface LinhaPerdido { jogador: number; pais: string; percebido: number; escolheu: number }
export interface Elegibilidade { selecao: string; via: 'nascimento' | 'pai' | 'avo' | 'residencia5'; forca: number }

const VIAS = ['', 'pai', 'avo', 'residencia5'] as const;
const PROFUNDO = new WeakMap<Juventude, { tab: Map<string, PaisJuv>; dia: Map<string, Map<string, number>>; gen: Map<string, Map<string, number>> }>();

export class Juventude {
  /** Factor de geração (z do AR(1)) por país e histórico das classes (últimos N anos). */
  z = new Map<string, number>();
  historico = new Map<string, ClasseAno[]>();
  ultimoAno = -1;
  /** Por jogador (índice da PlayerStore; 0 = sem dados — jogadores anteriores ao Prompt 24, migrados pelos defaults). */
  pa = new Uint8Array(0);
  /** Factor de realização × 100. */
  realiz = new Uint8Array(0);
  /** País de formação e heranças (índice do país na PlayerStore + 1). */
  formacao = new Uint16Array(0);
  her1 = new Uint16Array(0);
  her2 = new Uint16Array(0);
  /** Vias das heranças (bits 0–1: herança 1; 2–3: herança 2; 1 pai, 2 avô) e rosto/nome da origem (bit 4). */
  via = new Uint8Array(0);
  /** Selecção escolhida (índice + 1; 0 = pendente → a do país de formação). */
  escolha = new Uint16Array(0);
  /** Preso por jogo oficial A; jogos oficiais A; jogou fase final; último jogo oficial (dia); já trocou. */
  preso = new Uint8Array(0);
  jogosA = new Uint8Array(0);
  faseFinal = new Uint8Array(0);
  ultimoA = new Int32Array(0);
  trocou = new Uint8Array(0);
  /** Residência (país do clube, índice + 1) e desde quando (dia). */
  resPais = new Uint16Array(0);
  resDesde = new Int32Array(0);
  /** Clubes do utilizador: jovens que abordámos e escolheram outro clube (último intake). */
  perdidos = new Map<number, { ano: number; lista: LinhaPerdido[] }>();
  /** Jovens em cuja corrida esteve um clube do utilizador: clubes que os abordaram (para a ficha). */
  alternativas = new Map<number, number[]>();
  /** Edições do utilizador (editor "Juventude por país"): país → valores; "destino|origem" → peso da diáspora. */
  edicoesPais = new Map<string, EdicaoPais>();
  edicoesDiaspora = new Map<string, number>();
  private noticiasSel = 0;

  constructor(public w: World, public ac: Academia) {}

  garantir() {
    const cap = this.w.jogadores!.cap;
    if (this.pa.length >= cap) return;
    const g = <T extends Uint8Array | Uint16Array | Int32Array>(a: T, C: new (n: number) => T): T => { const b = new C(cap); b.set(a); return b; };
    this.pa = g(this.pa, Uint8Array); this.realiz = g(this.realiz, Uint8Array); this.formacao = g(this.formacao, Uint16Array);
    this.her1 = g(this.her1, Uint16Array); this.her2 = g(this.her2, Uint16Array); this.via = g(this.via, Uint8Array);
    this.escolha = g(this.escolha, Uint16Array); this.preso = g(this.preso, Uint8Array); this.jogosA = g(this.jogosA, Uint8Array);
    this.faseFinal = g(this.faseFinal, Uint8Array); this.ultimoA = g(this.ultimoA, Int32Array); this.trocou = g(this.trocou, Uint8Array);
    this.resPais = g(this.resPais, Uint16Array); this.resDesde = g(this.resDesde, Int32Array);
  }

  // ---------------------------------------------------------------- tabelas

  /** Países do jogo (com confederação): os das ligas e os do mapa de selecções. */
  private doJogo(): [string, string][] {
    const m = new Map<string, string>();
    for (const [p, c] of Object.entries(CONFEDERACAO_FM)) m.set(p, c);
    for (const [p, c] of Object.entries(CONFEDERACAO_PAIS)) m.set(p, c);
    for (const c of this.w.clubes) if (c.pais && !m.has(c.pais)) m.set(c.pais, 'outros');
    return [...m];
  }
  private cache() {
    let x = PROFUNDO.get(this);
    if (!x) { x = { tab: tabelaPaises(this.doJogo(), this.edicoesPais), dia: tabelaDiaspora(this.edicoesDiaspora), gen: new Map() }; PROFUNDO.set(this, x); }
    return x;
  }
  /** Valores do ficheiro (sem as edições do utilizador): para o editor mostrar e repor. */
  tabelaBase(): Map<string, PaisJuv> { return tabelaPaises(this.doJogo()); }
  diasporaBase(): Map<string, Map<string, number>> { return tabelaDiaspora(); }
  /** Tabela dos países (índice + gerados + edições). */
  tabela(): Map<string, PaisJuv> { return this.cache().tab; }
  diaspora(): Map<string, Map<string, number>> { return this.cache().dia; }
  /** Edição do utilizador (editor): null repõe o valor do ficheiro. */
  editarPais(pais: string, e: EdicaoPais | null) { if (e) this.edicoesPais.set(pais, { ...this.edicoesPais.get(pais), ...e }); else this.edicoesPais.delete(pais); PROFUNDO.delete(this); }
  editarDiaspora(destino: string, origem: string, peso: number | null) { const k = `${destino}|${origem}`; if (peso === null) this.edicoesDiaspora.delete(k); else this.edicoesDiaspora.set(k, peso); PROFUNDO.delete(this); }

  /** Países com liga no mundo. */
  private comLiga(): Set<string> { const s = new Set<string>(); this.w.clubes.forEach((c, k) => { if (this.w.liga[k] >= 0 && c.pais) s.add(c.pais); }); return s; }

  // ---------------------------------------------------------------- leitura por jogador

  private cod(i: number): string { return i ? this.w.jogadores!.paises[i - 1] ?? '' : ''; }
  /** País de formação (por omissão, a nacionalidade). */
  paisFormacao(j: number): string { return this.cod(this.formacao[j] ?? 0) || this.w.jogadores!.paises[this.w.jogadores!.pais[j]] || ''; }
  /** PA do modelo (base) — para os jogadores anteriores ao Prompt 24, o equivalente ao potencial. */
  paBase(j: number): number {
    if (this.pa[j]) return this.pa[j];
    return clamp(Math.round(potencialParaPa(this.w.jogadores!.pot[j], !!this.w.fm27) / factorRealizacao(0.5)), J.classe.pa.min, J.classe.pa.max);
  }
  /** Selecção que representa (ou representará, se a decisão estiver pendente). */
  selecaoDe(j: number): string { return this.cod(this.escolha[j] ?? 0) || this.w.jogadores!.paises[this.w.jogadores!.pais[j]] || ''; }
  heranca(j: number): { pais: string; via: 'pai' | 'avo' }[] {
    const out: { pais: string; via: 'pai' | 'avo' }[] = [], v = this.via[j] ?? 0;
    if (this.her1[j]) out.push({ pais: this.cod(this.her1[j]), via: (v & 3) === 2 ? 'avo' : 'pai' });
    if (this.her2[j]) out.push({ pais: this.cod(this.her2[j]), via: ((v >> 2) & 3) === 2 ? 'avo' : 'pai' });
    return out;
  }
  /** País do rosto (a origem, quando o nome também veio de lá). */
  paisRosto(j: number): string | null { return (this.via[j] ?? 0) & 16 && this.her1[j] ? this.cod(this.her1[j]) : null; }
  /** Passaportes: nacionalidade + segunda nacionalidade (herança por via do pai). */
  passaportes(j: number): string[] {
    const st = this.w.jogadores!, out = [st.paises[st.pais[j]]];
    if (st.pais2[j]) out.push(st.paises[st.pais2[j] - 1]);
    return [...new Set(out.filter(Boolean))];
  }
  elegibilidades(j: number, dia: number): Elegibilidade[] {
    const F = H.forca as Record<string, number>, out: Elegibilidade[] = [];
    const f = this.paisFormacao(j);
    if (f) out.push({ selecao: f, via: 'nascimento', forca: F.nascimento });
    for (const h of this.heranca(j)) if (!out.some((e) => e.selecao === h.pais)) out.push({ selecao: h.pais, via: h.via, forca: F[h.via] });
    const r = this.cod(this.resPais[j] ?? 0);
    if (r && !out.some((e) => e.selecao === r) && dia - this.resDesde[j] >= ELEG.residencia_anos * 365) out.push({ selecao: r, via: 'residencia5', forca: F.residencia5 });
    return out;
  }
  /** Texto "Elegibilidade: …" para a ficha. */
  textoElegibilidade(j: number, dia: number): string | null {
    const el = this.elegibilidades(j, dia);
    if (el.length < 2) return null;
    const lista = el.map((e) => `${e.selecao} (${e.via === 'nascimento' ? 'formação' : e.via === 'pai' ? 'pai' : e.via === 'avo' ? 'avô' : '5 anos de residência'})`).join(', ');
    if (this.preso[j]) return `${lista} — representa ${this.selecaoDe(j)}${this.trocou[j] ? ' (já trocou uma vez)' : ''}`;
    return `${lista} (decisão pendente)`;
  }

  // ---------------------------------------------------------------- vagas e clubes

  /** Vagas do intake (Prompt 24 §1.2): 3 + 0,8 Q campos + 0,5 Q residência + 0,15 × escalão + variação do ano, em [3, 16]. */
  vagas(c: number, dia?: number): number {
    const e = this.w.economia, ok = e && c < e.clubes.n;
    const qc = ok ? nivelBloco23(e, c, 4) : 5, qr = ok ? nivelBloco23(e, c, 5) : 5;
    const v = dia === undefined ? 0 : Rng.de(this.w.semente, 'vagas24', this.w.clubes[c].id, anoDe(dia)).normal(0, J.vagas.desvio);
    return vagasIntake(qc, qr, this.w.reputacao[c], v);
  }

  /** Qualidade da formação (0–1): campos juvenis, treinadores dos juniores, tempo de jogo. */
  qualidadeFormacao(c: number): number {
    if (c < 0) return J.exterior.realizacao_sem_academia;
    const P = J.realizacao.pesos, ac = this.ac;
    const tempo = clamp(1 - (ac.sub18[c]?.length ?? 0) / 40, 0, 1);
    return P.campos_juvenis * (ac.nivelCamposJuvenis(c) - 1) / 9 + P.treinadores * (ac.coordenador(c) - 1) / 19 + P.tempo_de_jogo * tempo;
  }

  /** Factor de realização (0,82–1) do clube. */
  qualidadeFormacaoFactor(c: number): number { return factorRealizacao(this.qualidadeFormacao(c)); }

  private clubeDraft(c: number, dia: number): ClubeDraft {
    const w = this.w, e = w.economia, ok = !!e && c < e.clubes.n, l = w.liga[c];
    return {
      c, pais: w.clubes[c].pais, conf: CONFEDERACAO_PAIS[w.clubes[c].pais] ?? '', rep: w.reputacao[c], repLiga: l >= 0 ? w.ligas[l].regras.forca_desportiva : 30,
      qCampos: ok ? nivelBloco23(e!, c, 4) : 5, qRes: ok ? nivelBloco23(e!, c, 5) : 5, cob: ok ? coberturaScouting(e!, c) : 0.65,
      scout: e?.staff.atr(c, 'chefe_juvenil', 'avaliacao_potencial', 10) ?? 10, dinheiro: clamp(indiceRiqueza(w, c) / 100, 0, 1),
      vagas: this.vagas(c, dia), utilizador: e?.controlador(c).tipo === 'utilizador', soPais: temPolitica(w, c) ? POLITICA_BASCA.pais : undefined,
    };
  }

  // ---------------------------------------------------------------- Passo A

  /** Classe de um país num ano (fluxo próprio: não depende dos outros países). Devolve os candidatos (PA ≥ limiar). */
  private classe(p: PaisJuv, ano: number): { cl: ClasseAno; cands: number[] } {
    const rng = Rng.de(this.w.semente, 'classe24', p.codigo, ano);
    const z = proximoZ(this.z.get(p.codigo) ?? 0, rng);
    this.z.set(p.codigo, z);
    const n = poisson(rng, universo(p, factorGeracao(z)));
    const hist = new Array(J.classe.histograma.caixas).fill(0), cands: number[] = [];
    let s = 0;
    for (let k = 0; k < n; k++) { const v = sortearPa(p, rng); s += v; hist[caixaPa(v)]++; if (v >= J.captacao.limiar_candidato) cands.push(v); }
    return { cl: { ano, n, z, rotulo: rotuloGeracao(z), media: n ? s / n : mediaPa(p.qualidade), hist, candidatos: cands.length, materializados: 0, captados: 0, noJogo: 0, top: [] }, cands };
  }

  /** Classe do ano para um país sem liga que ainda não a tem (preguiçosa: missões, ecrã). */
  classeDe(pais: string, ano: number): ClasseAno | null {
    const h = this.historico.get(pais);
    return h?.find((x) => x.ano === ano) ?? null;
  }

  // ---------------------------------------------------------------- anual (Junho)

  /** Intake mundial do ano: classes de todos os países, draft, massa, realização, materialização, pool exterior. */
  anual(dia: number) {
    const w = this.w, ano = anoDe(dia);
    if (this.ultimoAno === ano) return;
    this.ultimoAno = ano;
    this.ac.garantir(); this.garantir();
    const tab = this.tabela();
    const { cands, classes, clubes, r, rng } = this.draftAno(dia);
    const novos = new Map<number, number[]>();
    const idxClube = new Map(clubes.map((cl, k) => [cl.c, k]));
    for (const cl of clubes) this.perdidos.delete(cl.c);
    const topo: { j: number; pa: number; pais: string; c: number }[] = [];
    // Candidatos captados → jogadores na academia do clube.
    for (let i = 0; i < cands.length; i++) {
      const c = r.clube[i];
      if (c < 0) continue;
      const y = cands[i], j = this.materializar(c, y.pais, y.pa, dia, rng);
      (novos.get(c) ?? novos.set(c, []).get(c)!).push(j);
      const cl = classes.get(y.pais)!; cl.materializados++; cl.captados++; cl.noJogo++;
      topo.push({ j, pa: y.pa, pais: y.pais, c });
      const corr = r.corrida.get(i);
      if (corr) {
        this.alternativas.set(j, corr.filter((x) => x.clube !== c).slice(0, J.captacao.alternativas_max).map((x) => x.clube));
        for (const x of corr) if (x.clube !== c && clubes[idxClube.get(x.clube)!].utilizador) {
          const p = this.perdidos.get(x.clube) ?? { ano, lista: [] };
          p.lista.push({ jogador: j, pais: y.pais, percebido: Math.round(x.percebido), escolheu: c });
          this.perdidos.set(x.clube, p);
        }
      }
    }
    // Massa: as vagas que sobram, com jovens de PA baixo da zona do clube (o melhor de alguns sorteios: os maiores ficam com o melhor do resto).
    for (let k = 0; k < clubes.length; k++) {
      const cl = clubes[k], rm = Rng.de(w.semente, 'massa24', w.clubes[cl.c].id, ano);
      for (let s = 0; s < r.sobra[k]; s++) {
        const pais = this.ac.paisZona(cl.c, rm), p = tab.get(pais) ?? tab.get(cl.pais);
        let pa = J.massa.limiar - 1;
        if (p) { pa = 0; for (let t = 0, m = 1 + Math.floor(cl.rep / J.massa.melhor_de_por_reputacao); t < m; t++) pa = Math.max(pa, sortearPaAbaixo(p, J.massa.limiar, rm)); }
        const j = this.materializar(cl.c, pais, pa, dia, rm);
        (novos.get(cl.c) ?? novos.set(cl.c, []).get(cl.c)!).push(j);
        const cx = classes.get(pais); if (cx) cx.noJogo++;
      }
    }
    for (const [c, js] of novos) this.ac.registarIntake(c, dia, js);
    // Não captados: os de PA percebido ≥ limiar entram no pool exterior (materializados, fora do mundo), até ao máximo do ano.
    const ext: number[] = [];
    for (let i = 0; i < cands.length; i++) if (r.clube[i] < 0 && r.percebido[i] >= J.exterior.limiar_pa) ext.push(i);
    ext.sort((a, b) => r.percebido[b] - r.percebido[a] || a - b);
    for (const i of ext.slice(0, J.exterior.maximo_ano)) {
      const y = cands[i], j = this.materializarExterno(y.pais, y.pa, dia, rng);
      const cl = classes.get(y.pais)!; cl.materializados++;
      topo.push({ j, pa: y.pa, pais: y.pais, c: -1 });
    }
    // Descoberta tardia (rara) de quem ficou fora: PA ≥ 70, 18–19 anos.
    this.descobertaTardia(dia, clubes, tab, rng);
    // Histórico (top 5 por PA de cada classe) e notícias.
    topo.sort((a, b) => b.pa - a.pa || a.j - b.j);
    for (const t of topo) { const cl = classes.get(t.pais)!; if (cl.top.length < 5) cl.top.push(t.j); }
    for (const [p, cl] of classes) {
      const h = this.historico.get(p) ?? this.historico.set(p, []).get(p)!;
      h.push(cl);
      while (h.length > J.classe.historico_anos) h.shift();
    }
    this.noticiasAno(dia, classes, topo);
    this.decisoesSelecao(dia);
  }

  /** Passo A + Passo B de um ano, sem criar jogadores (o intake materializa; os testes de 50 épocas usam só isto). */
  draftAno(dia: number, marcarUtilizador?: Set<number>): { cands: Candidato[]; classes: Map<string, ClasseAno>; clubes: ClubeDraft[]; r: ResultadoDraft; rng: Rng } {
    const w = this.w, ano = anoDe(dia), tab = this.tabela();
    const cands: Candidato[] = [], classes = new Map<string, ClasseAno>();
    for (const p of [...tab.values()].sort((a, b) => (a.codigo < b.codigo ? -1 : 1))) {
      const { cl, cands: cs } = this.classe(p, ano);
      classes.set(p.codigo, cl);
      for (const v of cs) cands.push({ pais: p.codigo, pa: v });
    }
    const clubes: ClubeDraft[] = [];
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) { const d = this.clubeDraft(c, dia); if (marcarUtilizador?.has(c)) d.utilizador = true; clubes.push(d); }
    const rng = Rng.de(w.semente, 'draft24', ano);
    return { cands, classes, clubes, r: draftar(cands, clubes, tab, rng), rng };
  }

  /** Intake isolado de um clube (sem o resto do mundo): candidatos do seu país e massa. Para testes e ferramentas. */
  intakeClube(c: number, dia: number): number[] {
    const w = this.w, tab = this.tabela(), ano = anoDe(dia), cl = this.clubeDraft(c, dia), p = tab.get(cl.pais);
    this.ac.garantir(); this.garantir();
    const rng = Rng.de(w.semente, 'intake24', w.clubes[c].id, dia);
    const cands: Candidato[] = [];
    if (p) {
      const n = poisson(rng, universo(p, 1) / Math.max(1, w.clubes.filter((x, k) => x.pais === cl.pais && w.liga[k] >= 0).length));
      for (let k = 0; k < n; k++) { const v = sortearPa(p, rng); if (v >= J.captacao.limiar_candidato) cands.push({ pais: p.codigo, pa: v }); }
    }
    const r = draftar(cands, [cl], tab, rng);
    const js: number[] = [];
    for (let i = 0; i < cands.length; i++) if (r.clube[i] === c) js.push(this.materializar(c, cands[i].pais, cands[i].pa, dia, rng));
    for (let s = 0; s < r.sobra[0]; s++) {
      const pais = this.ac.paisZona(c, rng), q = tab.get(pais) ?? p;
      js.push(this.materializar(c, pais, q ? sortearPaAbaixo(q, J.massa.limiar, rng) : J.massa.limiar - 1, dia, rng));
    }
    void ano;
    return js;
  }

  // ---------------------------------------------------------------- materialização

  /** Herança (Prompt 24 §4): quota do país de formação; origem pelos pesos da diáspora; 0/1/2 heranças; nome/rosto da origem. */
  private heranca24(formacao: string, rng: Rng): { o1: string | null; o2: string | null; v1: number; v2: number; nomeOrigem: boolean } {
    const tab = this.tabela(), dia = this.diaspora(), p = tab.get(formacao);
    const sem = { o1: null, o2: null, v1: 0, v2: 0, nomeOrigem: false };
    if (!rng.chance(quotaHeranca(p, p?.conf === 'UEFA' && this.comLiga().has(formacao)))) return sem;
    const o1 = sortearPeso(dia.get(formacao) ?? this.diasporaGenerica(formacao), rng, formacao);
    if (!o1) return sem;
    const v1 = rng.chance(H.via.pai) ? 1 : 2;
    // Dupla herança (~12%): a segunda vem dos pesos do país de origem (cadeia) ou, sem eles, dos do país de formação.
    let o2: string | null = null, v2 = 0;
    if (rng.chance(H.dupla_heranca)) { o2 = sortearPeso(dia.get(o1), rng, formacao) ?? sortearPeso(dia.get(formacao), rng, o1); if (o2 === o1) o2 = null; if (o2) v2 = rng.chance(H.via.pai) ? 1 : 2; }
    return { o1, o2, v1, v2, nomeOrigem: rng.chance(H.nome_origem) };
  }

  private registarJovem(j: number, pais: string, pa: number, realiz: number, h: ReturnType<Juventude['heranca24']>) {
    const st = this.w.jogadores!;
    this.garantir();
    this.pa[j] = clamp(Math.round(pa), 1, 99);
    this.realiz[j] = Math.round(realiz * 100);
    this.formacao[j] = st.codigoPais(pais) + 1;
    if (h.o1) {
      this.her1[j] = st.codigoPais(h.o1) + 1;
      // Passaporte: herança pelo pai (a do avô dá elegibilidade, não passaporte).
      if (h.v1 === 1) st.pais2[j] = st.codigoPais(h.o1) + 1;
    }
    if (h.o2) this.her2[j] = st.codigoPais(h.o2) + 1;
    this.via[j] = (h.v1 & 3) | ((h.v2 & 3) << 2) | (h.nomeOrigem ? 16 : 0);
  }

  /** Diáspora de um país sem pesos no ficheiro (só 14 destinos os têm): vizinhos (sub-região/língua) × 3 e a
   *  confederação × 1, pela raiz da coorte. Lacuna registada em docs/relatorios/prompt24-lacunas.md. */
  private diasporaGenerica(pais: string): Map<string, number> {
    const ja = this.cache().gen;
    let m = ja.get(pais);
    if (!m) {
      m = new Map();
      const tab = this.tabela(), a = tab.get(pais);
      for (const b of tab.values()) {
        if (b.codigo === pais) continue;
        const t = tipoProximidade(a, b);
        if (t <= 2) m.set(b.codigo, (t === 1 ? 3 : 1) * Math.sqrt(b.coorte / 1e5));
      }
      ja.set(pais, m);
    }
    return m;
  }

  /** Cria o jovem captado (ou da massa) na academia do clube: PA × realização → potencial do jogo (âncora da liga). */
  private materializar(c: number, pais: string, pa: number, dia: number, rng: Rng): number {
    const f = factorRealizacao(this.qualidadeFormacao(c));
    const jv = this.ac.jovemDoModelo(c, pa * f, rng, dia);
    const h = this.heranca24(pais, rng);
    const idade = I.idade[0] + rng.next() * (I.idade[1] - I.idade[0] + 0.9);
    const j = this.ac.criarJovem(c, idade, jv, dia, rng, ESC.sub18, pais, h.nomeOrigem && h.o1 ? h.o1 : undefined);
    this.registarJovem(j, pais, pa, f, h);
    return j;
  }

  /** Jovem não captado (pool exterior): fora do mundo (clube −2), disponível para as missões até aos 20 anos. */
  private materializarExterno(pais: string, pa: number, dia: number, rng: Rng, idade?: number): number {
    const st = this.w.jogadores!, f = factorRealizacao(J.exterior.realizacao_sem_academia);
    const jv = this.ac.jovemDoModelo(-1, pa * f, rng, dia);
    const h = this.heranca24(pais, rng);
    const a = idade ?? I.idade[0] + rng.next() * (I.idade[1] - I.idade[0] + 0.9);
    const ovr = clamp(jv.pot - (jv.pot - jv.ovr18) * Math.exp(0.2 * (18 - a)), 8, Math.min(jv.pot, this.ac.teto));
    const slot = GJ.composicao[rng.int(0, GJ.composicao.length - 1)];
    const pos = (slot === 'ED|EE' ? (rng.chance(0.5) ? 'ED' : 'EE') : slot) as Posicao;
    const j = gerarJogador(st, rng, { id: `x24_${anoDe(dia)}_${pais}_${st.n}`, pais, paisNome: h.nomeOrigem && h.o1 ? h.o1 : undefined, pos, idade: a, dia, ovr, potencial: clamp(jv.pot, ovr, 99), clube: -2, perfilPais: true });
    this.ac.garantir();
    this.registarJovem(j, pais, pa, f, h);
    const nasc = st.nasc[j];
    this.ac.missoes.externos.set(j, { clubeLocal: localClube(pais, j), ate: nasc + Math.round(J.exterior.idade_saida * 365.25) });
    return j;
  }

  /** Para as missões: jovem gerado de um país (classe do país, preguiçosa), fora do mundo. */
  jovemDoPais(pais: string, dia: number, rng: Rng, idade: number, pos: Posicao, id: string): number {
    const st = this.w.jogadores!, p = this.tabela().get(pais);
    const pa = p ? Math.max(sortearPa(p, rng), sortearPa(p, rng)) : 50;
    const jv = this.ac.jovemDoModelo(-1, pa * factorRealizacao(J.exterior.realizacao_sem_academia), rng, dia);
    const h = this.heranca24(pais, rng);
    const ovr = clamp(jv.pot - (jv.pot - jv.ovr18) * Math.exp(0.2 * (18 - idade)), 8, Math.min(jv.pot, this.ac.teto));
    const j = gerarJogador(st, rng, { id, pais, paisNome: h.nomeOrigem && h.o1 ? h.o1 : undefined, pos, idade, dia, ovr, potencial: clamp(jv.pot, ovr, 99), clube: -2, perfilPais: true });
    this.ac.garantir();
    this.registarJovem(j, pais, pa, factorRealizacao(J.exterior.realizacao_sem_academia), h);
    return j;
  }

  /** Jovens do pool exterior de um país (para as missões), dos 15 aos 19. */
  exteriorDe(pais: string, dia: number): number[] {
    const st = this.w.jogadores!, out: number[] = [];
    for (const [j, x] of this.ac.missoes.externos) if (x.ate >= dia && st.clube[j] === -2 && this.paisFormacao(j) === pais && this.pa[j]) out.push(j);
    return out;
  }

  private descobertaTardia(dia: number, clubes: ClubeDraft[], tab: Map<string, PaisJuv>, rng: Rng) {
    const st = this.w.jogadores!, T = J.exterior.tardia;
    const pool = [...this.ac.missoes.externos.keys()].filter((j) => st.clube[j] === -2 && this.pa[j] >= T.pa_min && st.idade(j, dia) >= 17).sort((a, b) => a - b);
    for (const j of pool) {
      if (!rng.chance(T.prob)) continue;
      const vivos = clubes.filter((c) => !c.utilizador).map((c) => ({ ...c, vagas: 1 }));
      const r = draftar([{ pais: this.paisFormacao(j), pa: this.pa[j] }], vivos, tab, rng);
      const c = r.clube[0];
      if (c < 0) continue;
      this.ac.missoes.externos.delete(j);
      this.ac.receberExterno(j, c, dia);
    }
  }

  // ---------------------------------------------------------------- selecções (Prompt 24 §4)

  /** Jogo de selecção A: um jogo oficial prende o jogador à selecção (amigáveis e jovens não). */
  jogoSelecao(selecao: string, jogaram: number[], comp: string, tipo: string, dia: number) {
    if (tipo === 'AMIG' || !ELEG.prende.oficial_a) return;
    const st = this.w.jogadores!, fase = ['mundial', 'continental'].includes(COMPETICOES_SELECOES[tipo]?.peso ?? '');
    void comp;
    this.garantir();
    for (const j of jogaram) {
      if (!this.preso[j]) { this.preso[j] = 1; this.escolha[j] = st.codigoPais(selecao) + 1; }
      if (this.selecaoDe(j) !== selecao) continue;
      this.jogosA[j] = Math.min(255, this.jogosA[j] + 1);
      if (fase) this.faseFinal[j] = 1;
      this.ultimoA[j] = dia;
    }
  }

  /** Força de uma selecção (ranking do próprio jogo; sem ela, o ranking FIFA do ficheiro). */
  private forcaSelecao(p: string): number {
    const f = this.w.selecoes?.forca.get(p);
    if (f !== undefined) return f;
    const r = this.tabela().get(p)?.ranking;
    return r ? clamp(80 - r * 0.2, 40, 80) : 45;
  }

  /** Decisões anuais (Junho): escolha entre selecções elegíveis (17–23 anos) e troca única. Residência actualizada. */
  decisoesSelecao(dia: number) {
    const w = this.w, st = w.jogadores!, D = ELEG.decisao, T = ELEG.troca_unica, rng = Rng.de(w.semente, 'eleg24', anoDe(dia));
    this.garantir();
    for (let j = 0; j < st.n; j++) {
      const c = st.clube[j];
      if (c < 0) continue;
      // Residência: país do clube desde os 18 (conta para a via dos 5 anos).
      const pc = w.clubes[c]?.pais;
      if (pc) { const k = st.codigoPais(pc) + 1; if (this.resPais[j] !== k) { this.resPais[j] = k; this.resDesde[j] = Math.max(dia, st.nasc[j] + ELEG.residencia_desde_idade * 365); } }
      if (!this.her1[j] && !this.resPais[j]) continue;
      const el = this.elegibilidades(j, dia);
      if (el.length < 2) continue;
      const idade = st.idade(j, dia);
      if (!this.preso[j] && !this.escolha[j]) {
        if (idade < D.idade[0] || idade >= D.idade[1] + 1) continue;
        const pr = D.prob_por_ano[0] + (D.prob_por_ano[1] - D.prob_por_ano[0]) * clamp((idade - D.idade[0]) / (D.idade[1] - D.idade[0]), 0, 1);
        if (!rng.chance(pr)) continue;
        const e = this.escolher(j, el, rng);
        this.escolha[j] = st.codigoPais(e) + 1;
        this.noticiaSelecao(j, e, dia);
      } else if (this.preso[j] && !this.trocou[j] && this.jogosA[j] <= T.max_jogos_oficiais && !(T.sem_fase_final && this.faseFinal[j]) && dia - this.ultimoA[j] >= T.anos_desde_ultimo * 365) {
        const actual = this.selecaoDe(j), outras = el.filter((x) => x.selecao !== actual && this.forcaSelecao(x.selecao) > this.forcaSelecao(actual));
        if (!outras.length || !rng.chance(T.prob_ano)) continue;
        const e = this.escolher(j, outras, rng);
        this.escolha[j] = st.codigoPais(e) + 1; this.trocou[j] = 1; this.jogosA[j] = 0; this.faseFinal[j] = 0;
        this.noticiaSelecao(j, e, dia, true);
      }
    }
    this.noticiasSel = 0;
  }

  /** Escolha ∝ família × (1 + bónus × nível da selecção) × hipótese de minutos. */
  private escolher(j: number, el: Elegibilidade[], rng: Rng): string {
    const st = this.w.jogadores!, D = ELEG.decisao, pot = st.pot[j];
    const pesos = el.map((e) => {
      const f = this.forcaSelecao(e.selecao), nivel = clamp((f - 50) / 30, 0, 1);
      const minutos = clamp(0.15 + (pot - f + 8) / 16, 0.05, 1);
      return e.forca * (1 + D.bonus_nivel * nivel) * minutos;
    });
    let s = pesos.reduce((a, b) => a + b, 0), r = rng.next() * s;
    for (let k = 0; k < el.length; k++) { r -= pesos[k]; if (r <= 0) return el[k].selecao; }
    return el[0].selecao;
  }

  private noticiaSelecao(j: number, sel: string, dia: number, troca = false) {
    const st = this.w.jogadores!, N = J.noticias;
    if (this.pa[j] < N.selecao_pa_min || this.noticiasSel >= N.selecao_max_ano || sel === this.paisFormacao(j) && !troca) return;
    this.noticiasSel++;
    const nome = this.tabela().get(sel)?.nome ?? sel;
    this.w.imprensa?.noticiaExterna(dia, 'jogador', troca ? `${st.nomes[j]} muda de selecção` : `${st.nomes[j]} escolhe ${nome}`,
      troca ? `Sem jogos em fases finais, ${st.nomes[j]} usa a troca única e passa a representar ${nome}.` : `Formado em ${this.tabela().get(this.paisFormacao(j))?.nome ?? this.paisFormacao(j)}, ${st.nomes[j]} decide representar ${nome}.`,
      { ecra: 'jogador', id: st.ids[j] });
  }

  private noticiasAno(dia: number, classes: Map<string, ClasseAno>, topo: { j: number; pa: number; pais: string; c: number }[]) {
    const w = this.w, st = w.jogadores!, N = J.noticias, tab = this.tabela(), liga = this.comLiga();
    if (!w.imprensa) return;
    let n = 0;
    for (const [p, cl] of [...classes].sort((a, b) => b[1].z - a[1].z)) {
      if (cl.rotulo !== 'ouro' || (tab.get(p)?.qualidade ?? 0) < N.ouro_qualidade_min || n >= 2) continue;
      n++;
      w.imprensa.noticiaExterna(dia, 'jogador', `Geração de ouro em ${tab.get(p)?.nome ?? p}`, `A classe de ${anoDe(dia)} de ${tab.get(p)?.nome ?? p} é a melhor em anos: os clubes ${liga.has(p) ? 'do país e ' : ''}de fora já a seguem.`, null);
    }
    for (const t of topo.filter((x) => x.c >= 0 && x.pa >= N.pa_minimo).slice(0, N.max_ano)) {
      w.imprensa.noticiaExterna(dia, 'jogador', `${st.nomes[t.j]} escolhe ${w.clubes[t.c].nome}`, `Um dos maiores talentos de 15–16 anos de ${tab.get(t.pais)?.nome ?? t.pais} entra na formação do ${w.clubes[t.c].nome}.`, { ecra: 'jogador', id: st.ids[t.j] });
    }
  }

  // ---------------------------------------------------------------- interface

  /** Mundo > Classes juvenis: por país, ano, tamanho, qualidade média, indicador de geração e top 5 pelo nosso scouting. */
  painel(observador: number, dia: number): { pais: string; nome: string; conf: string; ano: number; n: number; media: number; rotulo: string; semInfo: boolean; top: { jogador: number; nome: string; pa: [number, number]; clube: string }[] }[] {
    const w = this.w, st = w.jogadores!, tab = this.tabela(), e = w.economia;
    const cob = e && observador >= 0 && observador < e.clubes.n ? coberturaScouting(e, observador) : 0.65;
    const scout = e?.staff.atr(observador, 'chefe_juvenil', 'avaliacao_potencial', 10) ?? 10;
    const meu = observador >= 0 ? tab.get(w.clubes[observador].pais) : undefined;
    const out: ReturnType<Juventude['painel']> = [];
    for (const [p, h] of this.historico) {
      const cl = h.at(-1)!, pj = tab.get(p);
      if (!pj) continue;
      const tp = tipoProximidade(meu, pj), cp = tp === 0 ? 1 : tp <= 2 ? cob : cob * J.captacao.cobertura_fora_confederacao;
      const semInfo = cp < J.captacao.cobertura_minima_info;
      const ruido = ruidoPercebido(precisaoScout(scout, cp, 1, true));
      const top = semInfo ? [] : cl.top.filter((j) => j < st.n).map((j) => {
        const d = Rng.de(w.semente, 'painel24', j, observador).normal(0, ruido / 2), m = Math.round(ruido);
        const c = st.clube[j];
        return { jogador: j, nome: st.nomes[j], pa: [clamp(Math.round(this.pa[j] + d - m), 1, 99), clamp(Math.round(this.pa[j] + d + m), 1, 99)] as [number, number], clube: c >= 0 ? w.clubes[c].nome : this.ac.missoes.externos.get(j)?.clubeLocal ?? 'fora do radar' };
      });
      out.push({ pais: p, nome: pj.nome, conf: pj.conf, ano: cl.ano, n: cl.n, media: Math.round(cl.media), rotulo: cl.rotulo, semInfo, top });
    }
    void dia; void POSICOES;
    return out.sort((a, b) => b.n - a.n);
  }

  /** Ficha do jovem: formação, elegibilidades, passaportes, captado por, alternativas (se o utilizador esteve na corrida). */
  ficha(j: number, dia: number): { formacao: string; elegibilidade: string | null; passaportes: string[]; captadoPor: string | null; alternativas: string[] } | null {
    if (!this.pa[j] && !this.her1[j]) return null;
    const w = this.w, f = w.mercado?.contratos.formadoClube[j] ?? -1;
    return {
      formacao: this.tabela().get(this.paisFormacao(j))?.nome ?? this.paisFormacao(j),
      elegibilidade: this.textoElegibilidade(j, dia), passaportes: this.passaportes(j),
      captadoPor: f >= 0 && this.pa[j] ? w.clubes[f]?.nome ?? null : null,
      alternativas: (this.alternativas.get(j) ?? []).map((c) => w.clubes[c]?.nome ?? '?'),
    };
  }

  bytes(): number { return this.pa.length * 26 + [...this.historico.values()].reduce((a, h) => a + h.length * 120, 0); }
}

export { diaDe, anoDe, VIAS };
