// Academia e juniores (Prompt 4, Bloco C).
// Cadeia juvenil (plano juvenil): Intake (Junho, 6–12 por clube) → Sub-18 (15–18, máx. 30) → Sub-21 (19–21 e até 3 mais velhos) → equipa principal.
// Todos os juniores são jogadores individuais (PlayerStore, com o clube preenchido mas FORA de w.plantel, que é a equipa
// principal). Já não há prospectos nem agregado. Os limites de cada escalão (31/12/2026) vêem-se todos os dias (acertarEscaloes).
import { diaTreinadores } from '../coaches/assedio.ts';
import { avisarParteDeOutros, avisarVendaFutura } from '../gabinete/financeiro.ts';
import { juizoCasa } from '../staff/efeitos.ts';
import { encargo } from '../economia/encargos.ts';
import { P as P37 } from '../economia/p37.ts';
import { SCOUTING_STAFF } from '../config/staffEfeitos.ts';
import { entradaJunior } from '../equipa/entrosamento.ts';
import { nivelBloco23, fraccaoVizinhos } from '../economia/infra23Motor.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import { elegivel, marcarJovem, temPolitica } from '../mercado/politicaClube.ts';
import { fisicoEditado } from '../editor/runtime.ts';
import { escalaoEditado, fisicoEdicoes } from '../players/fotosEditadas.ts';
import { PLANO_PLANTEL } from '../config/negociacao.ts';
import { Rng } from '../core/rng.ts';
import { POSICOES, PAPEIS_DA_POSICAO, type Posicao } from '../config/papeis.ts';
import { ATRIBUTOS, N_ATR, N_ATR_BASE, IDX } from '../config/atributos.ts';
import { OVR_FM, ACADEMIA_FM } from '../config/fm27.ts';
import { MARCA_FM } from '../players/store.ts';
import { marcarNossaAcademia } from './nossaAcademia.ts';
const IDX_IMP = IDX.imp;
const ATR_BASE = Array.from({ length: N_ATR_BASE }, (_, k) => k);
import { GERACAO_JOGADORES as G } from '../config/geracaoJogadores.ts';
import { PESOS_PAPEL, PESOS_OVR_POS } from '../players/store.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import { ATRACTIVIDADE as ATR } from '../config/atractividade.ts';
import {
  ESCALOES, LIMITES_JUVENIS as LJ, TRIAGEM_INTAKE as TI, CORTE_RELATIVO, RELATORIO_INTAKE as RI, PERSONALIDADE, PERSONALIDADE_NEUTRA, INTAKE as I, MINUTOS_JUVENIS as MJ, DESENVOLVIMENTO_JUVENIL as DJ, PROMOCAO as PR,
  ALICIAMENTO as AL, COMPENSACAO as CO, DESPROMOCAO, FORCA_JUVENIL as FJ, TABELA_JOVENS as TJ, daTabela, ESCALA_TABELA_FM,
  INCLINACAO_TABELA, DESLOCAMENTO_FRACOS, TETO_JUNIOR, CRESCIMENTO_ATE_18, POTENCIAL_DINAMICO as PD, CONTRATO_JUNIOR as CJ,
  JUNIORES as JN,
} from '../config/academia.ts';
import { EVOLUCAO } from '../config/evolucao.ts';
import { valorBruto } from '../mercado/valor.ts';
import { PARAMETROS } from '../config/arquetipos.ts';
import { LigasJuvenis } from './ligasJuvenis.ts';
import { MissoesJovens } from '../scouting/missoesJovens.ts';
import { Juventude } from './juventude.ts';
import { avisarAbordagem, diaAbordagens, type Abordagem } from './chefeJuvenil.ts';
import { paParaPotencial, CFG as CFG24 } from './classeNacional.ts';

const GRUPO: Record<string, string> = { GR: 'GR', DC: 'DEF', DD: 'DEF', DE: 'DEF', ALD: 'DEF', ALE: 'DEF', MDC: 'MED', MC: 'MED', MO: 'MED', ED: 'AVA', EE: 'AVA', PL: 'AVA' };
import { gerarJogador, ovrAlvoClube } from '../players/gerador.ts';
import { diaInicioMundo, type World } from '../engine/world.ts';
import { fimDeEpoca as fimDeEpocaContrato, indiceRiqueza } from '../economia/contratos.ts';
import { CONTRATO as CONTRATO_J } from '../config/contratosJogador.ts';

/** 0 = não é júnior (equipa principal ou sem clube); 1 = sub-21; 2 = sub-18. */
/** 3 = reserva compacta (modo fm27, Prompt 13): secundários reais que não cabem nos escalões; não jogam nas ligas juvenis. */
export const ESC = { nenhum: 0, sub21: 1, sub18: 2, reserva: 3 } as const;
export const NOME_ESCALAO = ['equipa principal', 'sub-21', 'sub-18', 'reserva'];
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export type Conselho = 'promover_sub21' | 'promover_principal' | 'manter' | 'emprestar' | 'vender' | 'libertar';

export interface LinhaProspecto {
  jogador: number;
  nome: string;
  idade: number;
  posicao: string;
  escalao: string;
  atributos: { id: string; nome: string; valor: number | [number, number] }[];
  ovr: number | [number, number];
  estrelas: [number, number];
  evolucao: number | null;
  estado: 'a treinar' | 'pronto para promoção';
  conselho: Conselho;
  conhecimento: number;
}

/** Uma linha do relatório do intake (simples, sem atributos). */
export interface LinhaIntake {
  jogador: number;
  nome: string;
  pais: string;
  posicao: string;
  idade: number;
  altura: number;
  peso: number;
  ovr: [number, number];
  pt: [number, number];
  personalidade: string;
  tom: string;
}

/** Altura (cm) e peso (kg) derivados da posição, da impulsão, da idade e da semente do jogador (o PlayerStore não os
 * guarda; o FM27 também não a traz). A altura é sempre "gerada" (Prompt 13): +0,9 cm por ponto de impulsão acima de 10. */
const ALTURA_POS: Record<string, number> = { GR: 190, DC: 187, DD: 178, DE: 178, ALD: 177, ALE: 177, MDC: 182, MC: 179, MO: 176, ED: 175, EE: 175, PL: 183 };
export function corpoJogador(id: string, pos: string, idade: number, impulsao = 10): { altura: number; peso: number } {
  const r = Rng.de(0, 'corpo', id);
  const cresc = Math.max(0, 18 - idade);
  const gerada = Math.round((ALTURA_POS[pos] ?? 180) + (r.next() - 0.5) * 12 + 0.9 * (impulsao - 10) - 2 * cresc);
  // Editor (Prompt 17): altura e peso editados vencem os gerados; os do edicoes.json (jogadores novos, Wikidata) também,
  // abaixo do editor. Sem peso conhecido, o peso gerado parte da altura final (a real, se a houver).
  const fe = fisicoEdicoes(id), ed = fisicoEditado.get(id);
  const altura = ed?.altura ?? fe?.altura ?? gerada;
  const pesoGerado = Math.round(altura - 106 + (r.next() - 0.4) * 9 - 2.5 * cresc);
  return { altura, peso: ed?.peso ?? fe?.peso ?? pesoGerado };
}

const estrelas = (pot: number) => clamp(Math.round(((pot - 40) / 12) * 2) / 2, 0.5, 5);

/** Soma da evolução dos jovens do mundo (fora da gravação), refeita quando algum clube fecha a época. */
const SOMA_EVOLUCAO = new WeakMap<Map<number, number>, number>();

export class Academia {
  escalao = new Uint8Array(0);
  /** OVR no fim da última época (para a "evolução recente"). */
  ovrInicio = new Uint8Array(0);
  /** Evolução média dos jovens de cada clube na última época (26/12/2026). */
  evolucaoEpoca = new Map<number, number>();
  /** Dia em que entrou na academia do clube actual (anos de formação para a compensação). */
  entrada = new Int32Array(0);
  sub18: number[][] = [];
  sub21: number[][] = [];
  /** Reserva compacta (modo fm27): disponível para empréstimo, venda ou promoção; os de 15–17 saem na passagem de época. */
  reserva: number[][] = [];
  /** Último intake de cada clube (dia e jogadores), para o relatório. */
  ultimoIntake: { dia: number; jogadores: number[] }[] = [];
  /** Proposta de saídas dos escalões jovens acima dos limites (clube do utilizador; a IA decide logo). */
  excedente = new Map<number, { dia: number; jogadores: number[]; /** Dia em que a proposta se aplica sem decisão (31/12/2026). */ prazo?: number }>();
  /** Ligas Sub-18 e Sub-21 (todos os países): jogos, estatísticas e minutos para a evolução. */
  ligas: LigasJuvenis;
  /** Missões do olheiro de jovens. */
  missoes: MissoesJovens;
  /** Prompt 24: classes nacionais, captação, diáspora e elegibilidade. */
  juventude: Juventude;
  /** Registo: promoções à equipa principal (para a comparação formador × comprador) e aliciamentos. */
  promovidos: { dia: number; clube: number; jogador: number; idade: number; ovr: number; foraDaCurva: boolean; motivo: string }[] = [];
  /** Chefe de desenvolvimento juvenil do utilizador (01/01/2027): o que faz sozinho, abordagens à espera de decisão, as já resolvidas
   *  (para as mensagens) e quem o presidente desceu ao Sub-18. */
  chefe = { promover: true, renovar: true };
  abordagens: Abordagem[] = [];
  resolvidas: { id: number; texto: string }[] = [];
  desceu: { jogador: number; dia: number }[] = [];
  seqAbordagem = 0;
  ultimaAbordagem = -1000;
  aliciados: { dia: number; de: number; para: number; jogador: number; compensacao: number }[] = [];
  /** Ritmo (18/12/2026): jogadores da equipa principal que também jogam pelo Sub-21 neste mês (clubes da IA). */
  ritmo = new Map<number, number[]>();
  /** Destaques das competições juvenis (todas as ligas) e quantos clubes passaram a segui-los. */
  destaques = new Set<number>();
  interesse = new Map<number, number>();
  foraDaCurva: { dia: number; clube: number; jogador: number; idade: number; ovr: number; pot: number; para: string }[] = [];
  private seq = 0;
  /** Âncora por liga: OVR médio da equipa principal no início e o actual (recalculado uma vez por dia de passagem). */
  private refLiga = new Map<number, number>();
  private actLiga = new Map<number, number>();
  private diaLiga = -1;
  /** Força juvenil e dimensão por país (derivadas das ligas do mundo). */
  private forcaPais = new Map<string, number>();
  /** Calibração dos escalões da tabela (para a distribuição do mundo bater com ela) e a qualidade média/desvio dos clubes. */
  private calTabela: number[] = TJ.map(() => 1);
  private qMedia = 0;
  private qDesvio = 1;
  /** Tecto de OVR dos juniores (15–18), na escala do mundo. */
  readonly teto: number;

  constructor(public w: World) {
    this.teto = Math.round(this.escala(TETO_JUNIOR.ovr_tabela));
    const dia = diaInicioMundo();
    this.ligas = new LigasJuvenis(w, this);
    this.missoes = new MissoesJovens(w, this);
    this.juventude = new Juventude(w, this);
    this.garantir();
    for (let l = 0; l < w.ligas.length; l++) { const v = this.ovrLiga(l); if (v > 0) this.refLiga.set(l, v); }
    this.paises();
    this.calibrarTabela();
    for (let c = 0; c < w.clubes.length; c++) this.iniciarClube(c, dia);
    this.aplicarTeto(dia);
  }

  garantir() {
    const cap = this.w.jogadores!.cap;
    if (this.escalao.length < cap) {
      const e = new Uint8Array(cap); e.set(this.escalao); this.escalao = e;
      const o = new Uint8Array(cap); o.set(this.ovrInicio); this.ovrInicio = o;
      const n = new Int32Array(cap); n.set(this.entrada); this.entrada = n;
    }
    this.w.mercado?.contratos.garantir(cap);
    this.ligas?.garantir();
    this.juventude?.garantir();
    const n = this.w.clubes.length;
    while (this.sub18.length < n) { this.sub18.push([]); this.sub21.push([]); this.reserva.push([]); this.ultimoIntake.push({ dia: -1, jogadores: [] }); }
  }

  // ---------------------------------------------------------------- leitura

  nivelAcademia(c: number): number { return this.w.economia?.nivel(c, 'academia') ?? 5; }
  /** Prompt 23: nível efectivo dos campos juvenis (Qualidade × Condição) — evolução dos jovens. */
  nivelCamposJuvenis(c: number): number { return this.w.economia && c >= 0 && c < this.w.economia.clubes.n ? nivelBloco23(this.w.economia, c, 4) : 5; }
  coordenador(c: number): number { return this.w.economia?.staff.coordenacaoAcademia(c) ?? 10; }
  usoAcademia(c: number): number { const a = this.w.economia?.ia?.arquetipo[c]; return a ? PARAMETROS[a].academia : 0.5; }

  /** Todos os juniores individuais do clube. */
  jovens(c: number): number[] { return [...(this.sub21[c] ?? []), ...(this.sub18[c] ?? [])]; }

  /** Um júnior individual ao acaso (para os scouts), sem criar listas. */
  jovemAleatorio(c: number, rng: Rng): number {
    const a = this.sub21[c]?.length ?? 0, b = this.sub18[c]?.length ?? 0;
    if (!a && !b) return -1;
    const k = rng.int(0, a + b - 1);
    return k < a ? this.sub21[c][k] : this.sub18[c][k - a];
  }

  /** Minutos (0–1) que entram na evolução de um júnior: minutos reais nas ligas juvenis, nível da academia e campeonato do país. */
  minutos(j: number): number {
    const c = this.w.jogadores!.clube[j];
    const base = this.ligas.parteMinutos(j);
    const l = c >= 0 ? this.w.liga[c] : -1;
    const fd = l >= 0 ? this.w.ligas[l].regras.forca_desportiva : 30;
    return clamp(base + MJ.por_nivel_academia * (this.nivelCamposJuvenis(c) - 5) + (MJ.por_campeonato * fd) / 100, 0, 1);
  }

  /** Crescimento dos juniores por escalão (18/12/2026): os mais novos no Sub-21 crescem mais do que no Sub-18. */
  multEscalao(j: number, dia: number): number {
    return this.escalao[j] === ESC.sub21 && this.w.jogadores!.idade(j, dia) < JN.idade_sub21_novos + 1 ? 1 + JN.bonus_sub21_novos : 1;
  }

  /** Parte dos minutos (0–1) que os jogos pelo Sub-21 dão a um jogador da equipa principal (ritmo), com peso menor. */
  parteRitmo(j: number): number { return JN.ritmo.peso * Math.min(1, (this.ligas.minRitmo[j] ?? 0) / EVOLUCAO.minutos_mes_referencia); }

  /** "Desenvolvimento" (1–20) dos juniores: coordenador da academia e nível da academia. */
  desenvolvimento(c: number): number { return clamp(this.coordenador(c) + DJ.por_nivel_academia * (this.nivelCamposJuvenis(c) - 5), 1, 20); }

  private ovrLiga(l: number): number {
    const w = this.w, st = w.jogadores!;
    let s = 0, n = 0;
    for (const c of w.ligas[l].clubes) for (const j of w.plantel[c] ?? []) if (st.clube[j] === c) { s += st.ovrNat(j); n++; }
    return n ? s / n : 0;
  }

  /** Deriva da liga do clube face ao início (pontos de OVR), limitada. */
  derivaLiga(c: number, dia: number): number {
    const l = this.w.liga[c];
    if (l < 0 || !this.refLiga.has(l)) return 0;
    if (this.diaLiga !== dia) { this.actLiga.clear(); this.diaLiga = dia; }
    if (!this.actLiga.has(l)) this.actLiga.set(l, this.ovrLiga(l));
    return clamp(this.actLiga.get(l)! - this.refLiga.get(l)!, -I.ancora.maximo, I.ancora.maximo);
  }

  // ---------------------------------------------------------------- geração

  /** País de um jovem da zona do clube (massa do intake; Prompt 23: a residência define o raio). */
  paisZona(c: number, rng: Rng): string { return this.paisIntake(c, rng); }

  private paisIntake(c: number, rng: Rng): string {
    const pais = this.w.clubes[c].pais;
    if (temPolitica(this.w, c)) return pais;
    // Prompt 23: a residência define o raio de recrutamento (0–20% de vizinhos; 10% num clube típico).
    const e = this.w.economia;
    if (!rng.chance(e && c < e.clubes.n ? fraccaoVizinhos(e, c) : I.vizinhos)) return pais;
    const conf = CONFEDERACAO_PAIS[pais];
    const viz = Object.keys(G.paises_estrangeiros).filter((p) => p !== pais && CONFEDERACAO_PAIS[p] === conf);
    return viz.length ? viz[rng.int(0, viz.length - 1)] : pais;
  }

  /** Força juvenil (força desportiva da 1.ª liga + bónus dos exportadores) e dimensão (clubes do país) — simplificado. */
  private paises() {
    const w = this.w;
    const n = new Map<string, number>();
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) n.set(w.clubes[c].pais, (n.get(w.clubes[c].pais) ?? 0) + 1);
    const max = Math.max(1, ...n.values());
    for (const L of w.ligas) {
      if (L.regras.nivel !== 1 || !L.clubes.length) continue;
      const p = w.clubes[L.clubes[0]].pais;
      this.forcaPais.set(p, clamp(FJ.base + (FJ.por_forca_desportiva * L.regras.forca_desportiva) / 100 + (FJ.exportadores.includes(p) ? FJ.bonus_exportador : 0), 0, 1));
    }
  }
  forcaJuvenil(p: string): number { return this.forcaPais.get(p) ?? (FJ.exportadores.includes(p) ? FJ.sem_liga + FJ.bonus_exportador : FJ.sem_liga); }

  /** Qualidade do clube para o intake (z): o potencial médio (nível + factores + âncora), normalizado no mundo. */
  private qualidade(c: number, pais?: string, dia?: number): number {
    const mu = this.potencialMedio(c, pais) - (dia === undefined ? 0 : I.ancora.ganho * this.derivaLiga(c, dia));
    return (mu - this.qMedia) / this.qDesvio;
  }

  /** Probabilidades dos escalões da tabela para uma qualidade q. */
  private probTabela(q: number): number[] {
    const n = TJ.length;
    const p = TJ.map((t, k) => t.p * this.calTabela[k] * Math.exp(INCLINACAO_TABELA * q * (n > 1 ? (2 * k) / (n - 1) - 1 : 0)));
    const s = p.reduce((a, b) => a + b, 0);
    return p.map((x) => x / s);
  }

  /** Calibra os escalões para que a distribuição do mundo (pesada pelo volume do intake) bata com a tabela. */
  private calibrarTabela() {
    const w = this.w;
    const cl: { mu: number; vol: number }[] = [];
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) cl.push({ mu: this.potencialMedio(c), vol: this.volumeIntake(c) });
    if (!cl.length) return;
    const V = cl.reduce((a, x) => a + x.vol, 0);
    this.qMedia = cl.reduce((a, x) => a + x.mu * x.vol, 0) / V;
    this.qDesvio = Math.max(1, Math.sqrt(cl.reduce((a, x) => a + x.vol * (x.mu - this.qMedia) ** 2, 0) / V));
    const alvo = TJ.map((t) => t.p / TJ.reduce((a, x) => a + x.p, 0));
    for (let it = 0; it < 6; it++) {
      const m = TJ.map(() => 0);
      for (const x of cl) this.probTabela((x.mu - this.qMedia) / this.qDesvio).forEach((v, k) => (m[k] += (v * x.vol) / V));
      this.calTabela = this.calTabela.map((f, k) => f * (alvo[k] / Math.max(1e-6, m[k])));
    }
  }

  /** Sorteia um jovem do intake do clube: potencial e OVR aos 18 (escala do mundo), pela tabela. */
  sortearJovem(c: number, rng: Rng, pais?: string, dia?: number, desloc = 0): { pot: number; ovr18: number } {
    const mu = this.potencialMedio(c, pais);
    const pr = this.probTabela((mu - this.qMedia) / this.qDesvio + desloc);
    let r = rng.next(), k = 0;
    for (; k < pr.length - 1; k++) { r -= pr[k]; if (r < 0) break; }
    const t = TJ[k];
    // Clubes abaixo da qualidade média do mundo formam abaixo da tabela; a âncora da liga desloca o potencial.
    const sh = DESLOCAMENTO_FRACOS * Math.min(0, mu - this.qMedia) - (dia === undefined ? 0 : I.ancora.ganho * this.derivaLiga(c, dia));
    const pot = Math.round(this.escala(t.pot[0] + rng.next() * (t.pot[1] - t.pot[0])) + sh);
    const ovr18 = Math.min(pot - 1, Math.round(this.escala(t.ovr[0] + rng.next() * (t.ovr[1] - t.ovr[0])) + sh));
    return { pot: clamp(pot, 1, 99), ovr18: clamp(ovr18, 1, this.teto) };
  }

  /** Potencial médio esperado do intake do clube pela tabela (para os cortes de qualidade). */
  potencialEsperado(c: number, dia?: number): number {
    const mu = this.potencialMedio(c);
    const sh = DESLOCAMENTO_FRACOS * Math.min(0, mu - this.qMedia) - (dia === undefined ? 0 : I.ancora.ganho * this.derivaLiga(c, dia));
    return sh + this.probTabela((mu - this.qMedia) / this.qDesvio).reduce((a, p, k) => a + p * this.escala((TJ[k].pot[0] + TJ[k].pot[1]) / 2), 0);
  }

  /** Escala da tabela → escala do mundo; com a importação do FM27, a dos juniores reais (ESCALA_TABELA_FM). */
  private escala(u: number): number {
    const v = daTabela(u);
    return this.w.fm27 ? ESCALA_TABELA_FM.a + ESCALA_TABELA_FM.b * v : v;
  }

  /** Prompt 24: PA do modelo (já com a realização) → potencial e OVR aos 18 na escala do mundo (nós da escala; âncora da
   *  liga; no fm27, a escala dos juniores reais). c < 0: jovem fora do mundo (sem âncora). */
  jovemDoModelo(c: number, pa: number, rng: Rng, dia?: number): { pot: number; ovr18: number } {
    const fm = !!this.w.fm27, [d0, d1] = CFG24.ovr18.distancia_tabela as [number, number], X = I.ancora, base = paParaPotencial(pa, fm);
    const sh = c >= 0 && dia !== undefined ? X.ganho * this.derivaLiga(c, dia) * clamp((X.elite - pa) / (X.elite - X.massa), 0, 1) : 0;
    const p0 = sh < 0 ? Math.min(base - sh, Math.max(base, paParaPotencial(X.tecto_subida, fm))) : base - sh;
    const pot = Math.round(p0), ovr18 = Math.min(pot - 1, Math.round(p0 - 2 * (fm ? ESCALA_TABELA_FM.b : 1) * (d0 + rng.next() * (d1 - d0))));
    return { pot: clamp(pot, 1, 99), ovr18: clamp(ovr18, 1, this.teto) };
  }

  /** Potencial médio do intake do clube (nível do clube + factores). */
  potencialMedio(c: number, pais = this.w.clubes[c].pais): number {
    const w = this.w;
    const f = {
      reputacao: (w.reputacao[c] - 50) / 50,
      academia: (this.nivelAcademia(c) - 5) / 5,
      coordenador: (this.coordenador(c) - 10) / 10,
      recrutamento: ((w.economia?.nivel(c, 'recrutamento') ?? 5) - 5) / 5,
      pais: (this.forcaJuvenil(pais) - 0.5) * 2,
      uso: (this.usoAcademia(c) - 0.5) * 2,
    };
    const L = ovrAlvoClube(w, c);
    // Compressão: o talento a mais desce na pirâmide; o intake compensa com um termo pelo nível do clube.
    let s = L + I.potencial_base + I.potencial_por_nivel * (L - I.nivel_referencia);
    for (const [k, v] of Object.entries(I.pesos)) s += v * f[k as keyof typeof f];
    return s;
  }

  private posicaoAleatoria(rng: Rng): Posicao {
    const slot = G.composicao[rng.int(0, G.composicao.length - 1)];
    return slot === 'ED|EE' ? (rng.chance(0.5) ? 'ED' : 'EE') : slot;
  }

  /** Cria um júnior individual: OVR pela idade a partir do OVR aos 18 (a distância ao potencial encolhe ~e^−k por ano). */
  criarJovem(c: number, idade: number, jv: { pot: number; ovr18: number }, dia: number, rng: Rng, esc: number, pais: string, paisNome?: string): number {
    return this.gerarJovem(c, idade, jv, dia, rng, esc, pais, paisNome);
  }
  private gerarJovem(c: number, idade: number, jv: { pot: number; ovr18: number }, dia: number, rng: Rng, esc: number, pais = this.paisIntake(c, rng), paisNome?: string): number {
    const st = this.w.jogadores!;
    const pot = jv.pot;
    let ovr = pot - (pot - jv.ovr18) * Math.exp(CRESCIMENTO_ATE_18.k * (18 - idade));
    if (idade < TETO_JUNIOR.idade) ovr = Math.min(ovr, this.teto);
    ovr = clamp(ovr, 8, 95);
    const j = gerarJogador(st, rng, { id: `${this.w.clubes[c].id}_a${++this.seq}`, pais, pos: this.posicaoAleatoria(rng), idade, dia, ovr, potencial: clamp(pot, ovr, 99), clube: c, perfilPais: true, paisNome });
    this.garantir();
    this.escalao[j] = esc;
    this.ovrInicio[j] = st.ovrNat(j);
    this.entrada[j] = Math.max(dia - Math.round((idade - CO.idade_inicio) * 365), st.nasc[j] + CO.idade_inicio * 365);
    if (this.w.mercado) this.w.mercado.contratos.formadoClube[j] = c;
    marcarNossaAcademia(this.w, j, c);
    marcarJovem(this.w, j, c, pais, !!paisNome);
    return j;
  }

  private iniciarClube(c: number, dia: number) {
    const w = this.w;
    if (w.liga[c] < 0) return;
    if (w.fm27?.comDados[c]) return this.iniciarClubeFm(c, dia);
    const rng = Rng.de(w.semente, 'academia-inicial', w.clubes[c].id);
    // Os escalões já existentes: os que sobreviveram às selecções anteriores (o melhor de dois sorteios).
    const melhor = () => { const a = this.sortearJovem(c, rng), b = this.sortearJovem(c, rng); return a.pot >= b.pot ? a : b; };
    // Sub-18: quatro idades de intakes, já depois das saídas (até 2 abaixo do máximo); Sub-21: 2 abaixo do máximo.
    const n18 = Math.min(ESCALOES.sub18.maximo - 2, Math.round(3.3 * this.volumeIntake(c))), n21 = ESCALOES.sub21.gerados_inicio;
    for (let k = 0; k < n21; k++) this.sub21[c].push(this.gerarJovem(c, 19 + rng.next() * 3, melhor(), dia, rng, ESC.sub21));
    for (let k = 0; k < n18; k++) this.sub18[c].push(this.gerarJovem(c, 15 + rng.next() * 3.9, melhor(), dia, rng, ESC.sub18));
  }

  /** Modo fm27 (2.3): os secundários reais do clube enchem o Sub-18 (15–18) e o Sub-21 (19–21), primeiro as quotas por
   *  posição e depois pela pontuação; o resto vai para a reserva. Abaixo do mínimo geram-se juniores, nunca melhores do que a
   *  mediana dos reais do escalão. */
  private iniciarClubeFm(c: number, dia: number) {
    const w = this.w, st = w.jogadores!, fm = w.fm27!;
    const A = ACADEMIA_FM;
    const todos = fm.secundarios.get(c) ?? [];
    const idade = (j: number) => st.idade(j, dia);
    let c21 = todos.filter((j) => fm.descemSub21.has(j) || (idade(j) >= ESCALOES.sub21.idade[0] && idade(j) < ESCALOES.sub21.idade[1] + 1));
    let c18 = todos.filter((j) => !c21.includes(j) && idade(j) < ESCALOES.sub18.idade[1] + 1);
    const velhos = todos.filter((j) => !c21.includes(j) && !c18.includes(j));
    // Fora da curva: OVR acima do sub-21 do clube e potencial no topo do sub-18 → sobe ao sub-21.
    const q = (v: number[], p: number, d: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * p)] : d; };
    const med21 = q(c21.map((j) => st.ovrNat(j)), PR.fora_da_curva_sub21, 99), p75 = q(c18.map((j) => st.pot[j]), PR.fora_da_curva_percentil, 99);
    for (const j of c18) if (idade(j) < 18 && st.ovrNat(j) >= med21 && st.pot[j] >= p75) { c21.push(j); this.foraDaCurva.push({ dia, clube: c, jogador: j, idade: Math.floor(idade(j)), ovr: st.ovrNat(j), pot: st.pot[j], para: 'sub-21' }); }
    // Jogadores novos do editor com escalão fixo (DECISIONS 274).
    for (const j of todos) { const e = escalaoEditado(st.ids[j]); if (e === 'sub18' && !c18.includes(j)) { c18.push(j); c21 = c21.filter((x) => x !== j); } else if (e === 'sub21' && !c21.includes(j)) c21.push(j); }
    c18 = c18.filter((j) => !c21.includes(j) || escalaoEditado(st.ids[j]) === 'sub18');
    c21 = c21.filter((j) => escalaoEditado(st.ids[j]) !== 'sub18');
    const escolher = (cand: number[], p: { ovr: number; pot: number }) => {
      const pont = (j: number) => p.ovr * st.ovrNat(j) + p.pot * st.pot[j];
      const ord = [...cand].sort((a, b) => pont(b) - pont(a));
      const sel: number[] = ord.filter((j) => escalaoEditado(st.ids[j]));
      for (const [g, n] of Object.entries(A.quotas)) sel.push(...ord.filter((j) => GRUPO[POSICOES[st.posNat[j]]] === g && !sel.includes(j)).slice(0, n));
      for (const j of ord) { if (sel.length >= ESCALOES.sub18.maximo) break; if (!sel.includes(j)) sel.push(j); }
      return { sel: sel.slice(0, ESCALOES.sub18.maximo), resto: ord.filter((j) => !sel.includes(j)) };
    };
    const s21 = escolher(c21, A.pontuacao.sub21), s18 = escolher(c18, A.pontuacao.sub18);
    // Anos de formação (compensação): formado no país do clube → como os gerados, desde os 12 (ou o contrato, se for antes);
    // estrangeiro → desde o início do contrato conhecido.
    const inicio = new Map<number, number>();
    for (const k of fm.contratos) inicio.set(k.j, k.inicio);
    const paisClube = w.clubes[c].pais;
    const entrada = (j: number) => {
      const ini = Math.min(dia, inicio.get(j) ?? dia);
      if (st.paises[st.pais[j]] !== paisClube) return ini;
      return Math.min(ini, Math.max(dia - Math.round((st.idade(j, dia) - CO.idade_inicio) * 365), st.nasc[j] + CO.idade_inicio * 365));
    };
    const por = (L: number[][], esc: number, js: number[]) => { for (const j of js) { L[c].push(j); this.escalao[j] = esc; this.ovrInicio[j] = st.ovrNat(j); this.entrada[j] = entrada(j); if (w.mercado && st.paises[st.pais[j]] === paisClube) w.mercado.contratos.formadoClube[j] = c; } };
    por(this.sub21, ESC.sub21, s21.sel);
    por(this.sub18, ESC.sub18, s18.sel);
    por(this.reserva, ESC.reserva, [...s21.resto, ...s18.resto, ...velhos]);
    for (const j of this.reserva[c]) st.marcaFm[j] |= MARCA_FM.reserva;
    // Mínimo por escalão: juniores gerados, nunca acima da mediana (OVR e potencial) dos reais do escalão.
    const rng = Rng.de(w.semente, 'academia-fm27', w.clubes[c].id);
    const completar = (L: number[][], esc: number, idade0: number, anos: number) => {
      const reais = [...L[c]];
      const med = (f: (j: number) => number) => (reais.length ? q(reais.map(f), 0.5, 99) : 99);
      const mOvr = med((j) => st.ovrNat(j)), mPot = med((j) => st.pot[j]);
      while (L[c].length < A.minimo) {
        const jv = this.sortearJovem(c, rng);
        const j = this.gerarJovem(c, idade0 + rng.next() * anos, { pot: Math.min(jv.pot, mPot), ovr18: Math.min(jv.ovr18, mPot - 1) }, dia, rng, esc);
        this.baixarOvr(j, Math.min(mOvr, st.pot[j]));
        st.marcaFm[j] |= MARCA_FM.gerado;
        L[c].push(j);
      }
    };
    completar(this.sub21, ESC.sub21, 19, 3);
    completar(this.sub18, ESC.sub18, 15, 3.9);
  }

  /** Tira pontos aos atributos que pesam no OVR até ao alvo (juniores gerados no modo fm27). */
  private baixarOvr(j: number, alvo: number) {
    const st = this.w.jogadores!;
    let guarda = 0;
    while (st.ovrNat(j) > alvo && guarda++ < 2000) {
      const cand = OVR_FM ? PESOS_OVR_POS[st.posNat[j]].idx : ATR_BASE;
      let k = 0, mx = 0;
      for (const a of cand) if (st.atr[j * N_ATR + a] > mx) { mx = st.atr[j * N_ATR + a]; k = a; }
      if (mx <= 1) break;
      st.atr[j * N_ATR + k]--;
      st.recalcular(j);
    }
    st.pot[j] = Math.max(st.pot[j], st.ovrNat(j));
  }

  /** Vagas do intake (Prompt 24 §1.2; com o dia, a variação do ano). */
  volumeIntake(c: number, dia?: number): number { return this.juventude.vagas(c, dia); }

  // ---------------------------------------------------------------- saídas e movimentos

  private tirar(j: number) {
    const st = this.w.jogadores!;
    const c = st.clube[j];
    if (c < 0) return;
    for (const L of [this.sub18, this.sub21, this.reserva]) { const a = L[c]; const k = a?.indexOf(j) ?? -1; if (k >= 0) a.splice(k, 1); }
    this.escalao[j] = ESC.nenhum;
  }

  /** Sai dos escalões e da reserva (transferência, empréstimo): o mercado chama antes de mudar o clube. */
  sair(j: number) {
    if (this.escalao[j] || this.w.jogadores!.marcaFm[j] & MARCA_FM.reserva) this.tirar(j);
    this.w.jogadores!.marcaFm[j] &= ~MARCA_FM.reserva;
  }

  /** Reserva com 18 anos ou mais (para os índices do mercado: listados para empréstimo ou venda). */
  reservaDisponivel(c: number, dia: number): number[] {
    const st = this.w.jogadores!;
    return (this.reserva[c] ?? []).filter((j) => st.clube[j] === c && st.idade(j, dia) >= 18);
  }

  /** Liberta um júnior: livre se tiver nível para isso, senão deixa o futebol. */
  libertar(j: number, dia: number) {
    const st = this.w.jogadores!;
    this.tirar(j);
    // A maior parte dos libertados segue para divisões abaixo das simuladas (deixa o mundo do jogo); alguns ficam livres.
    const fica = Rng.de(this.w.semente, 'libertado', st.chaveSorte(j)).chance(PR.prob_livre);
    if (this.w.mercado && fica && st.ovrNat(j) >= PR.livre_minimo && st.idade(j, dia) >= 17) this.w.mercado.tornarLivre(j, dia);
    else st.clube[j] = -2;
  }

  /** Promove à equipa principal. Quem ainda não tem contrato recebe já o primeiro contrato profissional (16/12/2026: antes
   *  só o recebia na abertura da época seguinte e ficava semanas no plantel sem salário nem contrato). */
  promover(j: number, dia: number, foraDaCurva = false, motivo = 'nivel') {
    const st = this.w.jogadores!;
    const c = st.clube[j], doSub21 = this.escalao[j] === ESC.sub21;
    this.tirar(j);
    this.w.plantel[c].push(j);
    entradaJunior(this.w, j, c, doSub21);
    // Contrato do FM27 a acabar (os juniores trazem o seu): sobe com o primeiro contrato profissional, como os outros.
    if (!st.salario[j] || st.fimContrato[j] <= dia + 45) {
      const m = this.w.mercado;
      m?.contratos.garantir(st.cap);
      this.contratoJunior(j, c, dia);
      if (m) { if (m.contratos.formadoClube[j] < 0) m.contratos.formadoClube[j] = c; m.definirEstatuto(j, 30, dia); }
    }
    this.promovidos.push({ dia, clube: c, jogador: j, idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j), foraDaCurva, motivo });
  }

  /** Pode descer de escalão (equipa principal → Sub-21, Sub-21 → Sub-18)? Destino ou o motivo por que não pode. */
  despromocao(j: number, dia: number): { para: number } | { motivo: string } {
    const w = this.w, st = w.jogadores!, c = st.clube[j];
    if (c < 0) return { motivo: 'O jogador não tem clube.' };
    const idade = st.idade(j, dia), esc = this.escalao[j];
    if (esc === ESC.sub18) return { motivo: 'Já está no Sub-18.' };
    if (esc === ESC.sub21) {
      if (idade >= ESCALOES.sub18.idade[1] + 1) return { motivo: `Só desce ao Sub-18 com ${ESCALOES.sub18.idade[1]} anos ou menos.` };
      const m = this.minimoEscalao(c, ESC.sub21);
      if (m) return { motivo: m };
      return this.vagaEscalao(c, ESC.sub18) ? { motivo: this.vagaEscalao(c, ESC.sub18)! } : { para: ESC.sub18 };
    }
    if (esc === ESC.reserva || !w.plantel[c].includes(j)) return { motivo: 'Só se despromovem jogadores da equipa principal ou do Sub-21.' };
    const em = w.mercado?.contratos.emprestimo.get(j);
    if (em && em.dono !== c) return { motivo: 'Está emprestado ao clube: não se despromove.' };
    if (idade >= LJ.velhos_idade && this.velhosSub21(c, dia) >= LJ.velhos_maximo) return { motivo: `O Sub-21 já tem ${LJ.velhos_maximo} jogadores com mais de ${LJ.velhos_idade - 1} anos.` };
    if (w.plantel[c].filter((x) => st.clube[x] === c).length <= DESPROMOCAO.plantel_minimo) return { motivo: `A equipa principal não pode ficar com menos de ${DESPROMOCAO.plantel_minimo} jogadores.` };
    return this.vagaEscalao(c, ESC.sub21) ? { motivo: this.vagaEscalao(c, ESC.sub21)! } : { para: ESC.sub21 };
  }

  /** Desce um jogador de escalão (decisão do utilizador; 18/12/2026). A moral cai; o contrato mantém-se. */
  despromover(j: number, dia: number) {
    const w = this.w, st = w.jogadores!, c = st.clube[j];
    const d = this.despromocao(j, dia);
    if ('motivo' in d) throw new Error(d.motivo);
    this.garantir();
    let queda = DESPROMOCAO.moral_sub21;
    if (d.para === ESC.sub21) {
      const top = [...w.plantel[c]].filter((x) => st.clube[x] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11);
      queda = DESPROMOCAO.moral_principal + (top.includes(j) ? DESPROMOCAO.moral_titular : 0);
      w.plantel[c] = w.plantel[c].filter((x) => x !== j);
      if (w.mercado?.util) w.mercado.util.paraEmprestar = w.mercado.util.paraEmprestar.filter((x) => x !== j);
      if (w.balneario?.capitao === j) w.balneario.capitao = -1;
      w.mercado?.recalcularFolha(c);
    }
    this.moverPara(j, d.para, c);
    if (d.para === ESC.sub18) this.desceu.push({ jogador: j, dia });
    st.moral[j] = Math.max(1, st.moral[j] - queda);
  }

  /** Sobe um jogador do Sub-18 ao Sub-21 (decisão do utilizador). */
  subirAoSub21(j: number) {
    if (this.escalao[j] !== ESC.sub18) throw new Error('Não está no Sub-18.');
    const cheio = this.vagaEscalao(this.w.jogadores!.clube[j], ESC.sub21);
    if (cheio) throw new Error(`${cheio}.`);
    this.moverPara(j, ESC.sub21, this.w.jogadores!.clube[j]);
  }

  /** Mínimo de jogadores no Sub-21/Sub-18 (19/12/2026: 18 em cada plantel) para o utilizador despromover um de lá (as promoções não são travadas). */
  minimoEscalao(c: number, esc: number): string | null {
    const n = (esc === ESC.sub21 ? this.sub21 : this.sub18)[c]?.length ?? 0;
    return n <= DESPROMOCAO.plantel_minimo ? `O ${esc === ESC.sub21 ? 'Sub-21' : 'Sub-18'} não pode ficar com menos de ${DESPROMOCAO.plantel_minimo} jogadores.` : null;
  }

  /** Vaga no escalão (Sub-21/Sub-18) do clube para uma contratação; null se houver, senão o motivo. */
  vagaEscalao(c: number, esc: number): string | null {
    const sub21 = esc === ESC.sub21, n = (sub21 ? this.sub21 : this.sub18)[c]?.length ?? 0, max = sub21 ? ESCALOES.sub21.maximo : ESCALOES.sub18.maximo;
    return n >= max ? `${sub21 ? 'Sub-21' : 'Sub-18'} cheio (${max}): liberta uma vaga` : null;
  }

  /** Entra no escalão de um clube vindo de outro (compra a um Sub-21/Sub-18: 18/12/2026). Já saiu do plantel principal. */
  entrarEscalao(j: number, c: number, esc: number, dia: number) {
    this.garantir();
    this.moverPara(j, esc, c);
    this.entrada[j] = dia;
    this.respeitarMaximo(c, esc, dia, j);
  }

  /** Escalão acima do máximo: saem os de menor potencial (nunca quem acabou de entrar). No clube do utilizador fica o aviso. */
  private respeitarMaximo(c: number, esc: number, dia: number, novo: number) {
    const st = this.w.jogadores!, sub21 = esc === ESC.sub21, L = sub21 ? this.sub21 : this.sub18, max = sub21 ? ESCALOES.sub21.maximo : ESCALOES.sub18.maximo;
    while (L[c].length > max) {
      const pior = L[c].filter((x) => x !== novo).sort((a, b) => st.pot[a] - st.pot[b])[0];
      if (pior === undefined) return;
      this.libertarExcedente(pior, c, dia, sub21);
    }
  }

  private libertarExcedente(j: number, c: number, dia: number, sub21: boolean) {
    this.libertar(j, dia);
    const u = this.w.mercado?.util;
    if (u && u.clube === c) u.avisar(dia, `${this.w.jogadores!.nomes[j]} deixa o clube: o ${sub21 ? 'Sub-21' : 'Sub-18'} passou o máximo de ${sub21 ? ESCALOES.sub21.maximo : ESCALOES.sub18.maximo} jogadores.`);
  }

  private moverPara(j: number, esc: number, c: number) {
    this.tirar(j);
    this.w.jogadores!.clube[j] = c;
    this.escalao[j] = esc;
    (esc === ESC.sub21 ? this.sub21 : this.sub18)[c].push(j);
  }

  // ---------------------------------------------------------------- limites dos escalões (31/12/2026)

  /** Jogadores do Sub-21 com mais de 21 anos. */
  velhosSub21(c: number, dia: number): number {
    const st = this.w.jogadores!;
    let n = 0;
    for (const j of this.sub21[c] ?? []) if (st.clube[j] === c && st.idade(j, dia) >= LJ.velhos_idade) n++;
    return n;
  }

  /** Valor de um júnior para o clube (quem fica e quem sai): nível e potencial; aos mais velhos desconta-se a idade. */
  private valorJunior(j: number, dia: number, idadeBase: number): number {
    const st = this.w.jogadores!;
    return st.ovrNat(j) + LJ.peso_potencial * st.pot[j] - LJ.peso_idade * Math.max(0, st.idade(j, dia) - idadeBase);
  }

  /** Os `n` de menor valor de uma lista, sem deixar um grupo de posições abaixo do mínimo. Quem está emprestado por outro
   *  clube ou tem pré-contrato assinado não conta para sair. */
  private piores(lista: number[], n: number, dia: number, idadeBase: number): number[] {
    if (n <= 0) return [];
    const st = this.w.jogadores!, m = this.w.mercado, min = JN.pedidos.minimos, g = (j: number) => GRUPO[POSICOES[st.posNat[j]]];
    const tem: Record<string, number> = {};
    for (const j of lista) tem[g(j)] = (tem[g(j)] ?? 0) + 1;
    const val = new Map(lista.map((j) => [j, this.valorJunior(j, dia, idadeBase)]));
    const ord = lista.filter((j) => { const em = m?.contratos.emprestimo.get(j); return !(em && em.dono !== st.clube[j]) && !m?.comprometido(j); }).sort((a, b) => val.get(a)! - val.get(b)! || a - b);
    const fora: number[] = [];
    for (const j of ord) { if (fora.length >= n) break; if (tem[g(j)] <= (min[g(j)] ?? 0)) continue; tem[g(j)]--; fora.push(j); }
    for (const j of ord) { if (fora.length >= n) break; if (!fora.includes(j)) fora.push(j); }
    return fora;
  }

  /** Quem está a mais nos escalões do clube: mais velhos do que o permitido no Sub-21 e os piores acima do máximo. */
  foraDosLimites(c: number, dia: number): number[] {
    const st = this.w.jogadores!, meus = (L: number[]) => L.filter((j) => st.clube[j] === c);
    const s21 = meus(this.sub21[c]), s18 = meus(this.sub18[c]), velhos = s21.filter((j) => st.idade(j, dia) >= LJ.velhos_idade);
    const fora = velhos.length > LJ.velhos_maximo ? this.piores(velhos, velhos.length - LJ.velhos_maximo, dia, ESCALOES.sub21.idade[0]) : [];
    const resto = fora.length ? s21.filter((j) => !fora.includes(j)) : s21;
    if (resto.length > ESCALOES.sub21.maximo) fora.push(...this.piores(resto, resto.length - ESCALOES.sub21.maximo, dia, ESCALOES.sub21.idade[0]));
    if (s18.length > ESCALOES.sub18.maximo) fora.push(...this.piores(s18, s18.length - ESCALOES.sub18.maximo, dia, 16));
    return fora;
  }

  /** Saída de um júnior sem lugar no escalão: com nível, sobe; com contrato e mercado, sobe já à venda; senão é libertado. */
  private sairDoEscalao(j: number, c: number, dia: number) {
    const w = this.w, st = w.jogadores!, plantel = w.plantel[c].filter((x) => st.clube[x] === c).length;
    if (this.escalao[j] === ESC.sub21) {
      if (st.ovrNat(j) >= this.limiarPromocao(c) && plantel < PR.plantel_alvo + PR.vender_lugares) { this.promover(j, dia, false, 'nivel'); return; }
      if (st.salario[j] > 0 && st.ovrNat(j) >= ovrAlvoClube(w, c) - 8 - PR.vender_margem && plantel < PR.plantel_minimo + PR.vender_lugares + 3) { this.promover(j, dia, false, 'vender'); if (w.mercado) w.mercado.contratos.listado[j] = 2; return; }
    }
    this.libertar(j, dia);
  }

  /** Jovens que faltam no Sub-18 para o mínimo do escalão, sem contar quem sobe no Verão. */
  faltaSub18(c: number, dia: number): number {
    const st = this.w.jogadores!;
    return Math.max(0, TI.plantel_minimo - (this.sub18[c] ?? []).filter((j) => st.clube[j] === c && st.idade(j, dia + TI.antecipa_dias) < ESCALOES.sub21.idade[0]).length);
  }

  /** Todos os dias: quem fez 19 anos deixa o Sub-18 e os escalões voltam aos limites. */
  acertarEscaloes(dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia;
    this.garantir();
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const sobem = this.sub18[c].filter((j) => st.clube[j] === c && st.idade(j, dia) >= ESCALOES.sub21.idade[0]);
      for (const j of sobem) this.moverPara(j, ESC.sub21, c);
      if (e?.controlador(c).tipo === 'utilizador') {
        if (sobem.length) w.mercado?.util?.avisar(dia, `${sobem.map((j) => st.nomes[j]).join(', ')}: ${sobem.length === 1 ? 'fez' : 'fizeram'} ${ESCALOES.sub21.idade[0]} anos e ${sobem.length === 1 ? 'passa' : 'passam'} ao Sub-21.`);
        this.proporSaidas(c, dia);
        diaAbordagens(w, c, dia);
        diaTreinadores(w, dia);
      } else {
        for (const j of this.foraDosLimites(c, dia)) this.sairDoEscalao(j, c, dia);
        // Sub-18 curto a meio da época: a academia vai buscar jovens da zona (uma vez por semana).
        if (dia % 7 === c % 7 && this.sub18[c].length < LJ.minimo_sub18) {
          const rng = Rng.de(w.semente, 'zona-sub18', w.clubes[c].id, dia);
          while (this.sub18[c].length < LJ.minimo_sub18) this.sub18[c].push(this.juventude.jovemDaZona(c, dia, rng));
        }
      }
    }
  }

  /** Clube do utilizador: propõe as saídas e dá-lhe um prazo; passado o prazo, aplica a proposta. */
  proporSaidas(c: number, dia: number, extra: number[] = []) {
    const st = this.w.jogadores!, p = this.excedente.get(c);
    const reservas = (p?.jogadores ?? []).filter((j) => st.clube[j] === c && this.escalao[j] === ESC.reserva);
    const fora = [...new Set([...this.foraDosLimites(c, dia), ...reservas, ...extra])];
    if (!fora.length) { this.excedente.delete(c); return; }
    const prazo = p?.prazo ?? dia + LJ.prazo_dias;
    if (dia < prazo) { this.excedente.set(c, { dia: p?.dia ?? dia, jogadores: fora, prazo }); return; }
    this.excedente.delete(c);
    for (const j of fora) this.sairDoEscalao(j, c, dia);
    this.w.mercado?.util?.avisar(dia, `Acabou o prazo da academia: ${fora.map((j) => st.nomes[j]).join(', ')} ${fora.length === 1 ? 'deixou o escalão' : 'deixaram o escalão'} para respeitar os limites.`);
  }

  // ---------------------------------------------------------------- fim de época

  /** OVR do n-ésimo melhor do plantel principal (n a contar de 1). */
  private ovrOrdem(c: number, n: number): number {
    const st = this.w.jogadores!;
    const v = this.w.plantel[c].filter((j) => st.clube[j] === c).map((j) => st.ovrNat(j)).sort((a, b) => b - a);
    return v[Math.min(n, v.length) - 1] ?? ovrAlvoClube(this.w, c) - 10;
  }

  /** Limiar de promoção à equipa principal (o formador cede mais lugar aos da casa). */
  limiarPromocao(c: number): number { return this.ovrOrdem(c, PR.ordem_referencia) - PR.margem_promocao - PR.margem_por_academia * (this.usoAcademia(c) - 0.5)
    // Um treinador que avalia mal o potencial demora a ver que o jovem está pronto (Prompt 31).
    + SCOUTING_STAFF.jovem_pronto * Math.max(0, -juizoCasa(this.w, c, 'avaliar_potencial')); }

  /** Passagem de época de um clube (fim de Julho): contratos aos 18, promoções, transições de escalão e excedente do Sub-18. */
  fimDeEpoca(c: number, dia: number) {
    const w = this.w, st = w.jogadores!;
    if (w.liga[c] < 0) return;
    this.garantir();
    const rng = Rng.de(w.semente, 'academia', w.clubes[c].id, dia);
    for (const L of [this.sub18, this.sub21]) L[c] = L[c].filter((j) => st.clube[j] === c && this.escalao[j]);
    this.reserva[c] = this.reserva[c].filter((j) => st.clube[j] === c && this.escalao[j] === ESC.reserva);
    // Juniores emprestados (FM27) cujo empréstimo acaba: voltam ao clube dono (à academia, se o dono estiver no mundo).
    const mk = w.mercado;
    if (mk) for (const j of [...this.sub18[c], ...this.sub21[c], ...this.reserva[c]]) {
      const em = mk.contratos.emprestimo.get(j);
      if (!em || em.ate > dia + 45) continue;
      mk.contratos.emprestimo.delete(j);
      this.tirar(j);
      st.clube[j] = em.dono;
      if (w.liga[em.dono] >= 0) {
        const esc = st.idade(j, dia) >= 19 ? ESC.sub21 : ESC.sub18;
        this.moverPara(j, esc, em.dono);
        this.respeitarMaximo(em.dono, esc, dia, j);
      }
    }
    // Pré-contrato com outro clube (31/12/2026): cumpre-se quando o contrato acaba, também nos escalões jovens.
    if (mk) for (const j of [...this.sub18[c], ...this.sub21[c], ...this.reserva[c]]) if (mk.comprometido(j) && st.fimContrato[j] <= dia + 45) mk.expirar(j, c, dia);
    // Reserva (modo fm27): contrato a acabar → sai; os de 18+ ficam listados (empréstimo ou venda).
    for (const j of [...this.reserva[c]]) {
      if (st.fimContrato[j] > 0 && st.fimContrato[j] <= dia + 45) { this.libertar(j, dia); continue; }
      if (w.mercado && st.idade(j, dia) >= 18 && !w.mercado.contratos.listado[j]) w.mercado.contratos.listado[j] = 1;
    }
    // Clube que entrou do exterior (ou voltou): cria a academia como a dos clubes iniciais.
    if (!this.sub18[c].length && !this.sub21[c].length) this.iniciarClube(c, dia);
    const idade = (j: number) => st.idade(j, dia + 60); // idade na época que começa
    const L = ovrAlvoClube(w, c);
    // Corte de qualidade (contrato aos 18, sub-21): relativo à média do intake do clube, já com a âncora da liga.
    const corte = this.potencialEsperado(c, dia) + CORTE_RELATIVO;
    const plantel = () => w.plantel[c].filter((j) => st.clube[j] === c).length;
    const ord = (a: number[]) => a.sort((x, y) => st.ovrNat(y) + 0.3 * st.pot[y] - st.ovrNat(x) - 0.3 * st.pot[x]);

    // Sub-21 curto (31/12/2026): não perde ninguém por falta de qualidade.
    const curto21 = () => this.sub21[c].length + this.sub18[c].reduce((n, j) => n + (idade(j) >= 19 ? 1 : 0), 0) <= LJ.minimo_sub21;
    // 0. Contrato profissional obrigatório aos 18: o coordenador propõe, o dono aprova (IA: os que passam o corte); senão sai.
    for (const j of [...this.sub21[c], ...this.sub18[c]]) {
      if (idade(j) < CJ.idade) continue;
      const temContrato = st.salario[j] > 0 && st.fimContrato[j] > dia + 30;
      if (temContrato) continue;
      if (st.pot[j] >= corte || curto21()) this.contratoJunior(j, c, dia);
      else this.libertar(j, dia);
    }

    // 1. Sub-21: promoções (os que têm nível) e saídas aos 22. Os juniores enchem a equipa principal até um alvo que depende
    // do uso da academia do arquétipo (o formador até 25; o comprador de estrelas deixa as vagas para o mercado).
    const limiar = this.limiarPromocao(c);
    const alvo = PR.plantel_minimo + Math.round((PR.plantel_alvo - PR.plantel_minimo) * clamp(this.usoAcademia(c) * PR.alvo_por_academia, 0, 1));
    // Promover não é obrigatório: depende do lugar no plano de plantel e do arquétipo.
    const uso = this.usoAcademia(c), planos = w.mercado?.planos;
    const poucaAcademia = uso < PR.so_titular_uso;
    const formador = w.economia?.ia?.arquetipo[c] === 'formador';
    const temLugar = (j: number) => !planos || formador || planos.lugarParaJovem(c, j, dia, poucaAcademia ? 'titular' : 'profundidade');
    // Até 3 com mais de 21 anos continuam no Sub-21 (31/12/2026): na IA, os de maior valor com potencial para a equipa principal;
    // no clube do utilizador decide ele (a academia propõe as saídas a mais: proporSaidas).
    const doUtil = w.economia?.controlador(c).tipo === 'utilizador';
    const ficam = new Set(doUtil ? [] : this.sub21[c].filter((j) => idade(j) >= LJ.velhos_idade && idade(j) < LJ.velhos_idade_ia && st.salario[j] > 0 && st.pot[j] >= limiar)
      .sort((x, y) => this.valorJunior(y, dia, 19) - this.valorJunior(x, dia, 19) || x - y).slice(0, LJ.velhos_maximo));
    for (const j of ord([...this.sub21[c]])) {
      const vaga = plantel() < alvo;
      if (st.ovrNat(j) >= limiar && vaga && temLugar(j)) { this.promover(j, dia, false, 'nivel'); continue; }
      // Comprador de estrelas / magnata: o júnior sem lugar no onze sai cedo, emprestado ou vendido a um clube menor.
      if (poucaAcademia && w.mercado && idade(j) >= PR.sair_cedo_idade && idade(j) < 22 && st.salario[j] > 0 && plantel() < PR.plantel_alvo + 3) {
        // Mesmo critério do plano de plantel (jovem_emprestar): acima dessa idade vai à venda.
        const emprestar = st.pot[j] >= st.ovrNat(j) + 5 && idade(j) <= PLANO_PLANTEL.jovem_emprestar;
        this.promover(j, dia, false, emprestar ? 'emprestar' : 'vender');
        if (!emprestar) w.mercado.contratos.listado[j] = 1;
        continue;
      }
      if (idade(j) >= LJ.velhos_idade && !doUtil && !ficam.has(j)) {
        const nivelLiga = L - 8;
        // Vender: sobe ao plantel já listado para venda (se houver lugar); senão é libertado.
        // Com contrato: sobe ao plantel a pedir para sair (2) — será vendido ou emprestado; sem lugar nem nível, rescinde.
        if (st.salario[j] > 0 && st.ovrNat(j) >= nivelLiga - PR.vender_margem && plantel() < alvo + PR.vender_lugares + 3) { this.promover(j, dia, false, 'vender'); if (w.mercado) w.mercado.contratos.listado[j] = 2; }
        else this.libertar(j, dia);
      }
    }
    // Arquétipo acima do tamanho: quem usa pouco a academia vende os formados da casa que não são titulares.
    if (w.mercado && this.usoAcademia(c) < PR.vender_formados_uso) {
      const pl = w.plantel[c].filter((j) => st.clube[j] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      for (const [i, j] of pl.entries()) if (i >= PR.vender_formados_ordem && w.mercado.contratos.formadoClube[j] === c && idade(j) <= PR.vender_formados_idade && !w.mercado.contratos.listado[j]) w.mercado.contratos.listado[j] = 1;
    }
    // Grupos de posições abaixo do mínimo: sobe o melhor júnior (17+) desse grupo.
    const grupo = (j: number) => GRUPO[POSICOES[st.posNat[j]]];
    const porG: Record<string, number> = { GR: 0, DEF: 0, MED: 0, AVA: 0 };
    for (const j of w.plantel[c]) if (st.clube[j] === c) porG[grupo(j)]++;
    const cand = ord([...this.sub21[c], ...this.sub18[c].filter((x) => idade(x) >= 16)]);
    // Prompt 18 (Bloco 5): também quem usa pouco a academia — o mercado não repunha o 2.º guarda-redes nem os médios,
    // e esses clubes passavam épocas abaixo do mínimo. Só sobe quem falta para o mínimo do grupo; nesses clubes, só
    // juniores a partir de `emergencia_idade` (os mais novos ganhavam minutos num grande e enviesavam a NXGN).
    const candEmerg = poucaAcademia ? cand.filter((j) => idade(j) >= PR.emergencia_idade) : cand;
    for (const g of Object.keys(porG)) {
      for (const j of candEmerg) {
        if (porG[g] >= PR.minimos_posicao[g]) break;
        if (grupo(j) !== g || !this.escalao[j]) continue;
        this.promover(j, dia, false, 'posicao'); porG[g]++;
      }
    }
    // Plantel abaixo do mínimo: sobem os melhores juniores, tenham ou não o nível.
    const minimo = poucaAcademia ? PR.minimo_pouca_academia : PR.plantel_minimo;
    for (const j of candEmerg) { if (plantel() >= minimo) break; if (this.escalao[j]) this.promover(j, dia, false, 'minimo'); }

    planos?.invalidar(c); // o plantel mudou: o plano (empréstimos, excedentes) recalcula-se
    // Quem subiu ao Sub-21 durante a época por fazer 19 anos passa agora pelo mesmo corte de qualidade.
    for (const j of [...this.sub21[c]]) if (idade(j) < 20 && st.pot[j] < corte && !curto21() && !mk?.comprometido(j)) this.libertar(j, dia);
    // 2. Sub-18: aos 19 passam ao sub-21 (ou saem); fora da curva sobem antes.
    const med21 = (() => { const v = this.sub21[c].map((j) => st.ovrNat(j)).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length * PR.fora_da_curva_sub21)] : L - 15; })();
    const p75 = (() => { const v = this.sub18[c].map((j) => st.pot[j]).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length * PR.fora_da_curva_percentil)] : 99; })();
    for (const j of ord([...this.sub18[c]])) {
      const a = idade(j);
      if (a >= 19) {
        if (this.sub21[c].length < ESCALOES.sub21.maximo && (st.pot[j] >= corte || curto21())) this.moverPara(j, ESC.sub21, c);
        else this.libertar(j, dia);
      } else if (a < 18 && st.ovrNat(j) >= med21 && st.pot[j] >= p75) {
        // Fora da curva: directo à equipa principal se já tiver o nível; senão ao sub-21.
        const principal = st.ovrNat(j) >= limiar && plantel() < PR.plantel_alvo && temLugar(j);
        this.foraDaCurva.push({ dia, clube: c, jogador: j, idade: Math.floor(a), ovr: st.ovrNat(j), pot: st.pot[j], para: principal ? 'equipa principal' : 'sub-21' });
        if (principal) this.promover(j, dia, true, 'fora_da_curva');
        else if (this.sub21[c].length < ESCALOES.sub21.maximo) this.moverPara(j, ESC.sub21, c);
      }
    }
    // Sub-21 ainda curto: sobem os melhores do Sub-18 com idade para isso.
    for (const j of ord(this.sub18[c].filter((x) => idade(x) >= LJ.sobe_idade))) { if (this.sub21[c].length >= LJ.minimo_sub21 || this.sub18[c].length <= LJ.minimo_sub18) break; this.moverPara(j, ESC.sub21, c); }
    // 3. Limites dos escalões (e, no modo fm27, os 15–17 da reserva): a IA decide logo; ao utilizador propõem-se as saídas.
    const jovensReserva = this.reserva[c].filter((j) => st.idade(j, dia) < 18);
    if (doUtil) this.proporSaidas(c, dia, jovensReserva);
    else { for (const j of jovensReserva) this.libertar(j, dia); for (const j of this.foraDosLimites(c, dia)) this.sairDoEscalao(j, c, dia); }
    SOMA_EVOLUCAO.delete(this.evolucaoEpoca);
    const js = this.jovens(c);
    if (js.length) this.evolucaoEpoca.set(c, js.reduce((s, j) => s + st.ovrNat(j) - this.ovrInicio[j], 0) / js.length); else this.evolucaoEpoca.delete(c);
    for (const j of js) this.ovrInicio[j] = st.ovrNat(j);
  }

  /** Evolução média (OVR) dos jovens do clube na última época, face à média do mundo (para a evolução do staff da formação). */
  evolucaoJovens(c: number): number {
    const v = this.evolucaoEpoca.get(c);
    if (v === undefined) return 0;
    let s = SOMA_EVOLUCAO.get(this.evolucaoEpoca);
    if (s === undefined) { s = 0; for (const x of this.evolucaoEpoca.values()) s += x; SOMA_EVOLUCAO.set(this.evolucaoEpoca, s); }
    return v - s / this.evolucaoEpoca.size;
  }

  /** Decisão do utilizador sobre o excedente: liberta os indicados (por omissão, a proposta do gestor). */
  decidirExcedente(c: number, dia: number, libertar?: number[]) {
    const p = this.excedente.get(c);
    for (const j of libertar ?? p?.jogadores ?? []) if (this.w.jogadores!.clube[j] === c && this.escalao[j]) this.libertar(j, dia);
    this.proporSaidas(c, dia); // o que ainda estiver a mais continua por decidir, no mesmo prazo
  }

  /** Intake de um clube isolado (Prompt 24: candidatos do país pelas regras da captação e a massa). No jogo, o intake de
   *  Junho é mundial (Juventude.anual). */
  intake(c: number, dia: number) {
    if (this.w.liga[c] < 0) return;
    this.registarIntake(c, dia, this.juventude.intakeClube(c, dia));
  }

  /** Regista os jovens de um intake no Sub-18 do clube (e no relatório). */
  registarIntake(c: number, dia: number, js: number[]) {
    this.garantir();
    const st = this.w.jogadores!, util = this.w.economia?.controlador(c).tipo === 'utilizador';
    // Quem faz 19 anos no Verão sobe já, para dar lugar aos novos.
    for (const j of [...this.sub18[c]]) if (st.clube[j] === c && st.idade(j, dia + TI.antecipa_dias) >= ESCALOES.sub21.idade[0] && !this.vagaEscalao(c, ESC.sub21)) this.moverPara(j, ESC.sub21, c);
    // Triagem (31/12/2026): os melhores primeiro; com o Sub-18 composto só entra quem tem potencial para o clube ou falta na posição.
    const corte = this.potencialEsperado(c, dia) + CORTE_RELATIVO, g = (j: number) => GRUPO[POSICOES[st.posNat[j]]];
    const actuais = this.sub18[c].filter((j) => st.clube[j] === c), tem: Record<string, number> = {};
    for (const j of actuais) tem[g(j)] = (tem[g(j)] ?? 0) + 1;
    const admitidos = new Set<number>();
    for (const j of [...js].sort((a, b) => st.pot[b] - st.pot[a] || a - b)) {
      if (st.pot[j] < corte && actuais.length + admitidos.size >= TI.plantel_suficiente && (tem[g(j)] ?? 0) >= JN.pedidos.minimos[g(j)]) continue;
      admitidos.add(j); tem[g(j)] = (tem[g(j)] ?? 0) + 1;
    }
    const todos = [...actuais, ...admitidos];
    for (const j of this.piores(todos, todos.length - ESCALOES.sub18.maximo, dia, 16)) {
      if (admitidos.has(j)) admitidos.delete(j);
      else if (!util) this.libertar(j, dia);
    }
    // No clube do utilizador ninguém da casa sai sem ele decidir: entram só os que cabem.
    if (util) for (const j of [...admitidos].sort((a, b) => st.pot[a] - st.pot[b] || a - b)) { if (this.sub18[c].length + admitidos.size <= ESCALOES.sub18.maximo) break; admitidos.delete(j); }
    const ficam = js.filter((j) => admitidos.has(j));
    for (const j of js) if (!admitidos.has(j)) st.clube[j] = -2;
    for (const j of ficam) this.sub18[c].push(j);
    this.ultimoIntake[c] = { dia, jogadores: ficam };
  }

  /** Relatório do intake (posição, idade, altura, peso, OVR e PT em intervalo, personalidade numa palavra). */
  relatorioIntake(c: number, dia: number): LinhaIntake[] {
    const w = this.w, st = w.jogadores!;
    const aval = (w.economia?.staff.atr(c, 'chefe_juvenil', 'avaliacao_potencial', 10) ?? 10) + (w.economia?.staff.atr(c, 'chefe_juvenil', 'avaliacao_habilidade', 10) ?? 10);
    const base = Math.max(RI.minimo, RI.meia_largura_base - RI.por_ponto * (aval / 2 - 10));
    const out: LinhaIntake[] = [];
    for (const j of this.ultimoIntake[c]?.jogadores ?? []) {
      if (st.clube[j] !== c) continue;
      const jogos = this.ligas.jogos[j] ?? 0;
      const m = Math.max(RI.minimo, Math.round(base * Math.max(0.3, 1 - RI.por_jogo * jogos)));
      // Intervalo deslocado ao acaso (estável por jogador), para não centrar sempre no valor real.
      const r = Rng.de(w.semente, 'intake-rel', j);
      const ovr = st.ovrNat(j), pot = st.pot[j], dO = r.int(1 - m, m - 1), dP = r.int(1 - m, m - 1);
      const pers = PERSONALIDADE.find((x) => { const v = st.oculto(j, x.oculto); return (x.min === undefined || v >= x.min) && (x.max === undefined || v <= x.max); }) ?? PERSONALIDADE_NEUTRA;
      const pos = POSICOES[st.posNat[j]], idade = st.idade(j, dia), corpo = corpoJogador(st.ids[j], pos, idade, st.atr[j * N_ATR + IDX_IMP]);
      out.push({ jogador: j, nome: st.nomes[j], pais: st.paises[st.pais[j]] ?? '', posicao: pos, idade: Math.floor(idade), altura: corpo.altura, peso: corpo.peso,
        ovr: [clamp(ovr + dO - m, 1, 99), clamp(ovr + dO + m, 1, 99)], pt: [clamp(pot + dP - m, 1, 99), clamp(pot + dP + m, 1, 99)], personalidade: pers.nome, tom: pers.tom });
    }
    return out.sort((a, b) => b.pt[1] - a.pt[1]);
  }

  /** Salário mínimo de um contrato profissional de jovem na liga e divisão do clube. */
  salarioMinimoJunior(c: number): number {
    const w = this.w, l = w.liga[c], div = l >= 0 && w.ligas[l].regras.nivel > 1 ? CJ.divisao : 1;
    return Math.round((CJ.base * (1 + (CJ.por_riqueza * indiceRiqueza(w, c)) / 100) * div) / 1000) * 1000;
  }

  /** Primeiro contrato profissional (aos 18): salário mínimo da liga/divisão, até aos 22; cláusula de aumento após N jogos. */
  contratoJunior(j: number, c: number, dia: number) {
    const w = this.w, st = w.jogadores!, m = w.mercado;
    // Pré-contrato assinado com outro clube (31/12/2026): sai no fim do contrato, não recebe outro.
    if (m?.comprometido(j)) return;
    st.salario[j] = this.salarioMinimoJunior(c);
    const anos = Math.max(1, Math.round(CJ.ate_idade - st.idade(j, dia + 60)));
    st.fimContrato[j] = fimDeEpocaContrato(w, c, dia + 60, anos);
    if (m) { m.contratos.aumentoJogos[j] = CONTRATO_J.jovem_aumento_jogos; m.contratos.chegada[j] ||= dia; }
    // Onde quase todos os contratos têm cláusula (Espanha), o primeiro contrato profissional também a leva (25/12/2026; só a IA).
    if (m && m.clausulaUniversal(c) && w.economia?.controlador(c).tipo !== 'utilizador') { const cl = m.decidirClausula(j, c, dia); m.contratos.clausula[j] = cl; m.contratos.clausulaDesde[j] = cl > 0 ? dia : 0; }
  }

  /** Massa salarial dos juniores com contrato (paga todos os meses pela economia do clube). */
  folhaJuniores(c: number): number {
    const st = this.w.jogadores!;
    let s = 0;
    for (const j of this.jovens(c)) s += st.salario[j];
    return s;
  }

  /** Encargos sociais por ano dos contratos dos juniores (Prompt 37). */
  encargosJuniores(c: number): number {
    const st = this.w.jogadores!, pais = this.w.clubes[c].pais;
    let s = 0;
    for (const j of this.jovens(c)) s += encargo(pais, st.salario[j]);
    return s;
  }

  /** Tecto de OVR dos 15 aos 18 (todos os jogadores, também os já promovidos): tira pontos aos atributos relevantes. */
  aplicarTeto(dia: number) {
    const st = this.w.jogadores!;
    const lim = dia - TETO_JUNIOR.idade * 365.25;
    for (let j = 0; j < st.n; j++) {
      // Os jogadores reais (FM27, players.csv) não levam o tecto: é uma calibração do gerador.
      if (st.clube[j] < 0 || st.nasc[j] <= lim || st.ovrNat(j) <= this.teto || st.origem[j] === 1) continue;
      let guarda = 0;
      while (st.ovrNat(j) > this.teto && guarda++ < 60) {
        // O atributo mais alto entre os que pesam no OVR da posição (modo fm27) ou entre os 39 de sempre (modo gerado).
        const cand = OVR_FM ? PESOS_OVR_POS[st.posNat[j]].idx : ATR_BASE;
        let k = 0, mx = 0;
        for (const a of cand) if (st.atr[j * N_ATR + a] > mx) { mx = st.atr[j * N_ATR + a]; k = a; }
        st.atr[j * N_ATR + k]--;
        st.recalcular(j);
      }
    }
  }

  /** Potencial dinâmico (fim de época, até aos 24): minutos, força da liga, centro de treino; um jogador muito acima do clube perde. */
  ajustarPotenciais(clubes: number[], dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia;
    const rng = Rng.de(w.semente, 'potencial', dia);
    for (const c of clubes) {
      const l = w.liga[c];
      if (l < 0) continue;
      const R = w.ligas[l].regras;
      const fd = R.forca_desportiva;
      const jornadas = Math.max(10, 2 * (R.formato.equipas - 1));
      const L = ovrAlvoClube(w, c);
      const treino = e ? e.nivel(c, 'treino') : 5;
      for (const j of [...w.plantel[c], ...this.jovens(c)]) {
        if (st.clube[j] !== c || st.idade(j, dia) > PD.idade_maxima) continue;
        const parte = this.escalao[j] ? this.minutos(j) : clamp(st.eMinutos[j] / (90 * jornadas), 0, 1);
        const mu = PD.minutos * (parte - PD.minutos_centro) + (PD.liga * (fd - PD.liga_centro)) / 50 + (PD.treino * (treino - 5)) / 5 - (PD.acima_do_clube * Math.max(0, st.ovrNat(j) - L - PD.margem_clube)) / 10;
        let d = clamp(mu + rng.normal(0, PD.desvio), -PD.maximo, PD.maximo);
        // Perto do topo sobe-se cada vez menos: o 99 é raríssimo.
        if (d > 0) d *= clamp((99 - st.pot[j]) / PD.topo_suave, 0, 1);
        d = Math.round(d);
        if (d) st.pot[j] = clamp(st.pot[j] + d, st.ovrNat(j), 99);
      }
    }
  }

  /** Clubes que saíram para o exterior: a academia fecha (os juniores ficam livres ou deixam o futebol). */
  limparExterior(dia: number) {
    const w = this.w;
    for (let c = 0; c < this.sub18.length; c++) {
      if (w.liga[c] >= 0) continue;
      for (const j of this.jovens(c)) this.libertar(j, dia);
    }
  }

  // ---------------------------------------------------------------- mercado de jovens

  /** Compensação de formação (€): anos de formação dos 12 aos 21 no clube actual × valor da categoria do comprador. */
  compensacao(j: number, comprador: number, dia: number): number {
    const st = this.w.jogadores!;
    const ini = Math.max(CO.idade_inicio, (this.entrada[j] - st.nasc[j]) / 365.25);
    const fim = Math.min(CO.idade_fim, st.idade(j, dia));
    const anos = Math.max(1, Math.round(fim - ini));
    const cat = CO.categorias.find((k) => this.w.reputacao[comprador] >= k.reputacao) ?? CO.categorias[CO.categorias.length - 1];
    return anos * cat.por_ano;
  }

  /** Arranque da semana: destaques e missões do olheiro de jovens. As ligas juvenis jogam-se ao sábado, no seu dia (Prompt 32: a carga
   *  física precisa dos jogos por ordem), depois dos jogos dos clubes: quem jogou pela equipa principal não repete. */
  semana(segunda: number) {
    if (Math.floor(segunda / 7) % 2 === 0) this.actualizarDestaques(segunda);
    this.missoes.semana(segunda);
  }

  /** Recebe na academia um jovem de fora do mundo (missão do olheiro): Sub-18 ou Sub-21 pela idade; contrato aos 18. */
  receberExterno(j: number, c: number, dia: number) {
    const st = this.w.jogadores!;
    this.garantir();
    const esc = st.idade(j, dia) >= 19 ? ESC.sub21 : ESC.sub18;
    this.moverPara(j, esc, c);
    this.entrada[j] = dia;
    this.ovrInicio[j] = st.ovrNat(j);
    if (this.w.mercado) { this.w.mercado.contratos.chegada[j] = dia; this.w.mercado.contratos.formadoClube[j] = c; }
    marcarNossaAcademia(this.w, j, c);
    if (st.idade(j, dia) >= CJ.idade) this.contratoJunior(j, c, dia);
    this.respeitarMaximo(c, esc, dia, j);
  }

  /** Paga a compensação de um jovem. É uma saída com preço: as % de venda futura liquidam-se aqui também (Prompt 6), com a
   *  mesma rubrica e os mesmos avisos de uma venda (01/01/2027). */
  pagarCompensacao(j: number, de: number, para: number, valor: number, dia: number) {
    const w = this.w, e = w.economia, m = w.mercado;
    if (!e) return;
    const partes = m ? m.direitos.liquidar(j, de, para, valor, dia) : [], eu = m?.util?.clube;
    e.clubes.lancar(para, 'aquisicoes', valor);
    e.clubes.lancar(de, 'transferencias', valor * (1 - partes.reduce((a, p) => a + p.fraccao, 0)));
    for (const p of partes) {
      e.clubes.lancar(p.clube, 'venda_futura', valor * p.fraccao, w.jogadores!.nomes[j]);
      if (p.clube === eu) avisarVendaFutura(w, dia, { j, de, para, preco: valor, pct: p.fraccao, vista: valor * p.fraccao, parcelas: 0, dias: 0 });
    }
    if (partes.length && de === eu) avisarParteDeOutros(w, dia, { j, para, preco: valor, partes, vista: valor, parcelas: 0, dias: 0 });
  }

  /** Transfere um júnior para a academia de outro clube, pagando a compensação de formação. */
  transferirJovem(j: number, para: number, dia: number): number {
    const w = this.w, st = w.jogadores!, e = w.economia;
    const de = st.clube[j];
    const valor = this.compensacao(j, para, dia);
    this.pagarCompensacao(j, de, para, valor, dia);
    const esc = st.idade(j, dia) >= 19 ? ESC.sub21 : ESC.sub18;
    this.moverPara(j, esc, para);
    // Sem vaga: sai o pior do escalão de destino.
    this.respeitarMaximo(para, esc, dia, j);
    this.entrada[j] = dia;
    if (w.mercado) {
      w.mercado.contratos.chegada[j] = dia;
      w.mercado.registo.push({ dia, tipo: 'formacao', jogador: j, de, para, fee: valor, valor, idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j) });
    }
    this.aliciados.push({ dia, de, para, jogador: j, compensacao: valor });
    return valor;
  }

  /** Aliciamento anual (Julho): clubes maiores levam os melhores jovens do Sub-18 (16–18) de clubes menores que conhecem. */
  /** IA (mensal, 18/12/2026): não deixar juniores perder valor parados nos escalões, e dar ritmo no Sub-21 a quem não
   *  joga na equipa principal. O clube do utilizador decide sozinho. */
  private decisoesIA(dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia;
    if (!e) return;
    this.ritmo.clear();
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || e.controlador(c).tipo === 'utilizador') continue;
      const plantel = () => w.plantel[c].filter((j) => st.clube[j] === c).length;
      const teto = PR.plantel_alvo + JN.ia.plantel_folga;
      const vs = new Map<number, number>();
      for (const j of [...this.sub21[c], ...this.sub18[c]]) { const v = valorBruto(w, j, dia); if (v >= JN.ia.subir_sub21_valor) vs.set(j, v); }
      for (const j of [...vs.keys()].sort((a, b) => vs.get(b)! - vs.get(a)! || a - b)) {
        const em = w.mercado?.contratos.emprestimo.get(j);
        if (st.clube[j] !== c || (em && em.dono !== c)) continue;
        const v = vs.get(j)!, idade = st.idade(j, dia);
        if (idade >= JN.ia.promover_idade && v >= JN.ia.promover_valor && plantel() < teto) { this.promover(j, dia, false, 'valor'); continue; }
        if (this.escalao[j] === ESC.sub18 && idade >= JN.ia.subir_sub21_idade && v >= JN.ia.subir_sub21_valor && !this.vagaEscalao(c, ESC.sub21)) this.moverPara(j, ESC.sub21, c);
      }
      // Ritmo: os mais novos da equipa principal fora dos melhores jogam também pelo Sub-21 (os de maior potencial primeiro).
      const pl = w.plantel[c].filter((j) => st.clube[j] === c);
      const melhores = new Set([...pl].sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, JN.ritmo.fora_dos));
      const r = pl.filter((j) => !melhores.has(j) && st.idade(j, dia) < JN.ritmo.idade_maxima + 1 && !w.mercado?.contratos.emprestimo.has(j))
        .sort((a, b) => st.pot[b] - st.pot[a] || a - b).slice(0, JN.ritmo.maximo);
      if (r.length) this.ritmo.set(c, r);
    }
  }

  /** Destaques das competições juvenis de todas as ligas (de 2 em 2 semanas): os clubes da IA do país passam a segui-los. */
  actualizarDestaques(dia: number) {
    const w = this.w, st = w.jogadores!, L = this.ligas, D = JN.destaques, m = w.mercado, e = w.economia;
    this.destaques.clear();
    for (const lg of L.ligas) {
      const js: number[] = [];
      for (const c of lg.clubes) for (const j of lg.esc === 'sub18' ? this.sub18[c] : this.sub21[c]) if (st.clube[j] === c && L.jogos[j] >= D.jogos_minimos) js.push(j);
      const nota = (j: number) => L.notas[j] / L.jogos[j];
      for (const j of [...js].sort((a, b) => nota(b) - nota(a) || a - b).slice(0, D.por_liga)) this.destaques.add(j);
      const marcador = [...js].sort((a, b) => L.golos[b] - L.golos[a] || a - b)[0];
      if (marcador !== undefined && L.golos[marcador] > 0) this.destaques.add(marcador);
    }
    if (!m || !e) return;
    const rng = Rng.de(w.semente, 'destaques-juvenis', dia);
    const porPais = new Map<string, number[]>();
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && e.controlador(c).tipo !== 'utilizador') { const p = w.clubes[c].pais; (porPais.get(p) ?? porPais.set(p, []).get(p)!).push(c); }
    for (const j of [...this.destaques].sort((a, b) => a - b)) {
      const d = st.clube[j];
      const cand = (porPais.get(w.clubes[d].pais) ?? []).filter((c) => c !== d && w.reputacao[c] >= w.reputacao[d] - D.margem_reputacao);
      let n = 0;
      for (let k = 0; k < D.clubes && cand.length; k++) { const c = cand.splice(rng.int(0, cand.length - 1), 1)[0]; m.scouting.conhecer(c, j, D.conhecimento, dia); n++; }
      this.interesse.set(j, (this.interesse.get(j) ?? 0) + n);
    }
  }

  aliciar(dia: number, soDestaques = false) {
    const w = this.w, st = w.jogadores!, m = w.mercado, e = w.economia;
    if (!m || !e) return;
    const sc = m.scouting;
    const rng = Rng.de(w.semente, 'aliciamento', dia);
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || e.controlador(c).tipo === 'utilizador' || proibicaoContratar(e, c) || !rng.chance(AL.prob_clube * (0.5 + this.usoAcademia(c)))) continue;
      const L = ovrAlvoClube(w, c);
      let melhor = -1, mv = -Infinity;
      for (const j of sc.conhecidos(c)) {
        const d = st.clube[j];
        if (d < 0 || d === c || this.escalao[j] !== ESC.sub18 || (soDestaques && !this.destaques.has(j)) || !elegivel(w, c, j)) continue;
        if (w.reputacao[c] < w.reputacao[d] + AL.diferenca_reputacao) continue;
        const a = st.idade(j, dia);
        if (a < AL.idade[0] || a >= AL.idade[1] + 1) continue;
        if (sc.nivel(c, j, dia) < 35) continue;
        const pot = sc.estimarPotencial(c, j, dia).estimado + (this.destaques.has(j) ? JN.destaques.aliciar : 0);
        if (pot < L - AL.margem_potencial || pot <= mv) continue;
        mv = pot; melhor = j;
      }
      if (melhor < 0) continue;
      const d = st.clube[melhor];
      // O jovem (e a família) aceita se o clube grande o atrai mais do que ficar (reputação, ambição).
      // Prompt 18, Bloco 3: a família também pesa a região (ir para a Europa, ficar do mesmo lado, montra).
      m.atractividade.actualizar(dia);
      const reg = ATR.aliciamento_regiao * m.atractividade.regiaoParcela(melhor, d, c, st.idade(melhor, dia), st.ovrNat(melhor));
      const atraccao = w.reputacao[c] - w.reputacao[d] - AL.diferenca_reputacao + (st.oculto(melhor, 'amb') - 10) + reg + rng.normal(0, AL.ruido);
      if (atraccao <= 0) continue;
      // No clube do utilizador o chefe juvenil avisa e ele decide (01/01/2027); com contrato, só por uma proposta normal.
      if (e.controlador(d).tipo === 'utilizador') { if (!st.salario[melhor]) avisarAbordagem(w, melhor, c, dia, 'sem_contrato'); continue; }
      if (e.clubes.caixa[c] < this.compensacao(melhor, c, dia)) continue;
      this.transferirJovem(melhor, c, dia);
    }
  }

  // ---------------------------------------------------------------- mensal

  mes(dia: number) {
    const w = this.w, e = w.economia;
    const mes = new Date(dia * 864e5).getUTCMonth();
    if (mes === I.mes) this.juventude.anual(dia);
    // Prompt 36: os olheiros da IA procuram, todos os meses, os jovens que ficaram por descobrir.
    this.juventude.mesOlheiros(dia);
    if (mes === 6) this.aliciar(dia);
    else if (mes === JN.destaques.mes_aliciar_inverno) this.aliciar(dia, true);
    this.decisoesIA(dia);
    if (!e) return;
    // Salários dos juniores com contrato profissional.
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) { const f = this.folhaJuniores(c); if (f) { e.clubes.lancarAdiado(c, 'salarios', f / 12, P37.AP_JOG); e.clubes.lancarAdiado(c, 'encargos', (e.fase37 * this.encargosJuniores(c)) / 12, P37.AP_ENC); } }
  }

  // ---------------------------------------------------------------- dados para a interface (Prompt 5)

  conselho(j: number, dia: number): Conselho {
    const st = this.w.jogadores!;
    const c = st.clube[j];
    const L = ovrAlvoClube(this.w, c);
    const e = this.escalao[j], a = st.idade(j, dia), ovr = st.ovrNat(j), pot = st.pot[j];
    const limiar = this.limiarPromocao(c);
    if (pot < this.potencialEsperado(c, this.diaLiga) + CORTE_RELATIVO) return 'libertar';
    if (ovr >= limiar) return 'promover_principal';
    if (e === ESC.sub18) {
      const med21 = this.sub21[c].length ? this.sub21[c].map((x) => st.ovrNat(x)).sort((x, y) => x - y)[this.sub21[c].length >> 1] : L - 15;
      return (ovr >= limiar - 8 && a >= 17) || ovr >= med21 ? 'promover_sub21' : 'manter';
    }
    if (a >= 20 && ovr >= limiar - 8) return 'emprestar';
    if (a >= 21) return ovr >= L - 20 ? 'vender' : 'libertar';
    return 'manter';
  }

  /** Ecrã de resumo dos jovens do Sub-18 (15–17) de um clube visto por `observador` (o próprio: conhecimento total; outros: nevoeiro). */
  resumoSub18(c: number, dia: number, observador = c): LinhaProspecto[] {
    const w = this.w, st = w.jogadores!, sc = w.mercado?.scouting;
    const proprio = observador === c;
    const out: LinhaProspecto[] = [];
    for (const j of this.sub18[c].filter((x) => st.idade(x, dia) < 18)) {
      const n = proprio ? 100 : sc?.nivel(observador, j, dia) ?? 0;
      if (!proprio && n < 1) continue;
      const pos = POSICOES[st.posNat[j]];
      // Atributos principais: os de maior peso nos papéis da posição.
      const peso = new Float32Array(N_ATR);
      for (const r of PAPEIS_DA_POSICAO[pos]) for (let k = 0; k < N_ATR; k++) peso[k] += PESOS_PAPEL[r][k];
      const top = [...peso.keys()].sort((a, b) => peso[b] - peso[a]).slice(0, 5);
      const rel = proprio ? null : sc!.relatorio(observador, j, dia);
      const atributos = top.map((k) => {
        const a = ATRIBUTOS[k];
        const v = st.atr[j * N_ATR + k];
        const iv = rel?.atributos[a.id];
        return { id: a.id, nome: a.nome, valor: proprio || !iv ? v : iv };
      });
      const pot = proprio ? { min: st.pot[j] - 1, max: st.pot[j] + 1 } : sc!.estimarPotencial(observador, j, dia);
      const ovr = proprio ? st.ovrNat(j) : (() => { const o = sc!.estimarOVR(observador, j, dia); return [o.min, o.max] as [number, number]; })();
      const cons = this.conselho(j, dia);
      out.push({
        jogador: j, nome: st.nomes[j], idade: Math.floor(st.idade(j, dia)), posicao: pos, escalao: NOME_ESCALAO[this.escalao[j]], atributos, ovr,
        estrelas: [estrelas(pot.min), estrelas(pot.max)], evolucao: proprio ? st.ovrNat(j) - this.ovrInicio[j] : null,
        estado: cons.startsWith('promover') ? 'pronto para promoção' : 'a treinar', conselho: cons, conhecimento: Math.round(n),
      });
    }
    return out.sort((a, b) => b.estrelas[1] + b.estrelas[0] - a.estrelas[1] - a.estrelas[0]);
  }

  /** Contagens (para os relatórios). */
  contagens(): { individuais: number; sub18: number; sub21: number; reserva: number } {
    const s = (L: number[][]) => L.reduce((a, b) => a + b.length, 0);
    return { individuais: s(this.sub18) + s(this.sub21), sub18: s(this.sub18), sub21: s(this.sub21), reserva: s(this.reserva) };
  }

  bytes(): number {
    const c = this.contagens();
    return this.escalao.byteLength + this.ovrInicio.byteLength + this.entrada.byteLength + (c.individuais + c.reserva) * 8 + this.ultimoIntake.reduce((a, x) => a + x.jogadores.length * 4, 0) + this.ligas.bytes();
  }
}
