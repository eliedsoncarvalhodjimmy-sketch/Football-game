// Jogadores em arrays tipados (estrutura de arrays): ~23 000 seniores ocupam poucos MB.
// Índice do jogador = posição nos arrays. Os textos (id, nome) vivem em arrays à parte.
import { N_ATR, N_OCU, ATRIBUTOS, IDX_OCU, type IdOculto } from '../config/atributos.ts';
import { N_POS, N_PAPEIS, PAPEIS, POSICOES, PAPEIS_DA_POSICAO, IDX_POS, type Posicao } from '../config/papeis.ts';
import { ESTADO, CRESCIMENTO } from '../config/estado.ts';
import { PESOS_OVR, GRUPO_OVR, ESCALA_OVR } from '../config/ovr.ts';
import { OVR_FM } from '../config/fm27.ts';

export const ORIGEM_JOGADOR = ['gerado', 'real', 'manual'] as const;
export type OrigemJogador = (typeof ORIGEM_JOGADOR)[number];
/** Bits de PlayerStore.marcaFm (Prompt 13). */
export const MARCA_FM = { salario_estimado: 1, valor_estimado: 2, contrato_estimado: 4, nacionalidade_por_confirmar: 8, gerado: 16, excedente: 32, reserva: 64, /** Basco ou formado no País Basco (config/politicaClube.ts). */ basco: 128 } as const;

/** Pesos de cada papel como vector denso normalizado (soma 1). */
export const PESOS_PAPEL: Float32Array[] = PAPEIS.map((p) => {
  const v = new Float32Array(N_ATR);
  let s = 0;
  ATRIBUTOS.forEach((a, i) => { v[i] = p.pesos[a.id] ?? 0; s += v[i]; });
  for (let i = 0; i < N_ATR; i++) v[i] /= s;
  return v;
});

/** Índices (não nulos) e pesos de cada papel, para o cálculo rápido da adequação. */
const PESOS_ESPARSOS = PESOS_PAPEL.map((v) => {
  const idx: number[] = [];
  const w: number[] = [];
  v.forEach((x, i) => { if (x > 0) { idx.push(i); w.push(x); } });
  return { idx: Int32Array.from(idx), w: Float32Array.from(w) };
});

/** Pesos do OVR (Prompt 13) de cada posição, esparsos: índices dos atributos, pesos, peso do pé fraco e constante. */
const PAPEIS_POS = POSICOES.map((p) => Int32Array.from(PAPEIS_DA_POSICAO[p]));
export const PESOS_OVR_POS = POSICOES.map((p) => {
  const g = PESOS_OVR[GRUPO_OVR[p]];
  const idx: number[] = [];
  const w: number[] = [];
  ATRIBUTOS.forEach((a, i) => { const x = (g.w as Record<string, number | undefined>)[a.id]; if (x) { idx.push(i); w.push(x); } });
  return { idx: Int32Array.from(idx), w: Float64Array.from(w), pfr: g.w.pfr ?? 0, b0: g.b0 };
});

/** OVR contínuo (sem arredondar nem limitar) de uns atributos numa posição: alfa + beta × CA previsto. */
export function ovrContinuo(atr: ArrayLike<number>, off: number, peFraco: number, pos: number): number {
  const q = PESOS_OVR_POS[pos];
  let ca = q.b0 + q.pfr * peFraco;
  for (let k = 0; k < q.idx.length; k++) ca += q.w[k] * atr[off + q.idx[k]];
  return ESCALA_OVR.alfa + ESCALA_OVR.beta * ca;
}

/** Categorias de competição na janela dos prémios: liga, taça, supertaça, continental 1, 2 e 3 (e outras). */
export const N_CAT = 7;
/** Tipos de competição das estatísticas por competição (24/12/2026). */
export const CAT_COMP = ['liga', 'taca', 'supertaca', 'continental'] as const;
export const N_CAT_COMP = CAT_COMP.length;

export class PlayerStore {
  n = 0;
  cap: number;
  /** Atributos visíveis (n × N_ATR = 50), 1–20. */
  atr!: Uint8Array;
  /** Ocultos (n × 6), 1–20. */
  ocu!: Uint8Array;
  /** Familiaridade por posição (n × 12), 1–20. */
  fam!: Uint8Array;
  /** Data de nascimento (dia absoluto desde 1970-01-01). */
  nasc!: Int32Array;
  /** Potencial: OVR máximo na posição natural (1–100). */
  pot!: Uint8Array;
  /** Contrato mínimo (Prompt 3): salário anual (€) e fim (dia absoluto). 0 = sem contrato. */
  salario!: Int32Array;
  fimContrato!: Int32Array;
  /** Clube (índice no mundo); −1 sem clube; −2 aposentado. */
  clube!: Int32Array;
  posNat!: Uint8Array;
  papelPref!: Uint8Array;
  /** 0 direito, 1 esquerdo, 2 ambos. */
  pe!: Uint8Array;
  /** Pé esquerdo e pé direito (1–20, Prompt 13). O menor é o pé fraco, que entra no OVR. */
  peEsq!: Uint8Array;
  peDir!: Uint8Array;
  /** País de formação (índice em `paises`). */
  pais!: Uint16Array;
  /** Outra nacionalidade (índice em `paises` + 1; 0 = nenhuma), para a inscrição (18/12/2026). */
  pais2!: Uint16Array;
  origem!: Uint8Array;
  /** Marcas do FM27 (Prompt 13, bits em MARCA_FM): estimado, por confirmar, gerado na academia, excedente. */
  marcaFm!: Uint8Array;
  /** Valor de transferência do FM27 (€; 0 = sem ou estimado pela fórmula do jogo). Referência, não entra no motor. */
  valorRef!: Int32Array;
  // ---- Estado dinâmico ----
  moral!: Uint8Array; // 1–20
  /** Carga física (Prompt 32; src/match/carga.ts): condição, ritmo e fadiga acumulada (0–100) no dia `diaCarga`; o valor de outro dia calcula-se. */
  condicao!: Float32Array;
  ritmo!: Float32Array;
  fadiga!: Float32Array;
  /** Data do estado acima (0 = parado) e do último jogo de qualquer espécie (clube, selecção, formação, amigável). */
  diaCarga!: Int32Array;
  esforco!: Int32Array;
  /** Viagem distante marcada (a volta): dia, recuperação nesse dia (×) e fadiga (+); dia em que acaba a adaptação aos fusos. */
  vDia!: Int32Array; vRec!: Float32Array; vFad!: Float32Array; jetAte!: Int32Array;
  /** Quilómetros em viagens distantes nesta época. */
  eKm!: Int32Array;
  /** Selecção: fora do clube até este dia (inclusive), dia da chegada de uma viagem distante, férias depois de um torneio até este dia (exclusive). */
  selecaoAte!: Int32Array; chegada!: Int32Array; feriasAte!: Int32Array;
  /** Última lesão muscular: zona (1–4) e dia do regresso; jogos que faltam com minutos limitados. */
  zonaLesao!: Uint8Array; zonaDesde!: Int32Array; regresso!: Uint8Array;
  entrosamento!: Uint8Array; // 0–100
  /** Número da camisola (17/12/2026; 0 = sem) e o clube a que pertence (+1; 0 = nenhum): ao mudar de clube, o número
   *  antigo fica como o preferido. */
  numero!: Uint8Array;
  numeroClube!: Int32Array;
  /** Últimas 5 notas × 10 (0 = sem nota). */
  forma!: Uint8Array;
  lesaoDias!: Uint16Array;
  lesaoTipo!: Uint8Array;
  suspensao!: Uint8Array;
  amarelos!: Uint8Array;
  /** Indisponível (lesão) até este dia absoluto, exclusive. */
  indisponivelAte!: Int32Array;
  /** Dia do último jogo (para a recuperação física). */
  ultimoJogo!: Int32Array;
  /** Recuperação da condição por clube: staff × ginásio (±15%; índice do clube; 0 = sem valor, conta 1). Escreve-o a economia todas as semanas. */
  recupClube = new Float32Array(0);
  /** Intensidade do treino de cada clube nesta semana (índice em ESCOLHAS_TREINO; 0 = normal), escrita com a de cima. */
  treinoClube = new Uint8Array(0);
  /** Clube que joga os amigáveis da pré-época um a um (o do utilizador); −1 = nenhum. */
  clubeAmigaveis = -1;
  // ---- Estatísticas da época (todas as competições) ----
  eJogos!: Uint16Array;
  eTitular!: Uint16Array;
  eMinutos!: Uint16Array;
  eGolos!: Uint16Array;
  eAssist!: Uint16Array;
  eAmarelos!: Uint16Array;
  eVermelhos!: Uint16Array;
  eLesoes!: Uint16Array;
  eRemates!: Uint16Array;
  eSofridos!: Uint16Array;
  /** Soma das notas × 10. */
  eNotas!: Int32Array;
  /** Minutos jogados no mês corrente (para a evolução). */
  minMes!: Uint16Array;
  /** Estatísticas da época por tipo de competição (24/12/2026; `CAT_COMP`, 4 por jogador): jogos, minutos, golos,
   *  assistências e soma das notas × 10. */
  kJogos!: Uint16Array; kMinutos!: Uint16Array; kGolos!: Uint16Array; kAssist!: Uint16Array; kNotas!: Int32Array;
  // ---- Selecção (Prompt 6B) ----
  /** Jogos pela selecção (carreira). */
  internacionalizacoes!: Uint16Array;
  /** 1 = o número inicial foi estimado (os ficheiros não o traziam). */
  intEstimada!: Uint8Array;
  // ---- Carreira (18/12/2026; src/players/carreira.ts): totais pelo clube (jogos oficiais, golos, assistências) e golos
  // pela selecção A (desde o início do jogo); a época corrente pela selecção. ----
  cJogos!: Uint16Array; cGolos!: Uint16Array; cAssist!: Uint16Array; selGolos!: Uint16Array;
  eSelJogos!: Uint8Array; eSelGolos!: Uint8Array;
  // ---- Janela dos prémios (Prompt 8): 1 de Agosto a 28 de Julho, somada entre clubes; nada a zera antes do cálculo ----
  wJogos!: Uint16Array; wTitular!: Uint16Array; wMinutos!: Uint16Array; wGolos!: Uint16Array; wAssist!: Uint16Array;
  wAmarelos!: Uint16Array; wVermelhos!: Uint16Array;
  /** Soma das notas × 10. */
  wNotas!: Int32Array;
  /** Até duas passagens por clubes na janela: o clube (−1 = nenhuma) e os minutos por categoria de competição (× N_CAT). */
  wClube!: Int32Array;
  wMinCat!: Uint16Array;
  /** Guarda-redes: remates à baliza sofridos, defesas, penáltis defendidos, jogos sem sofrer; xG sofrido × 10. */
  wRematesSofridos!: Uint16Array; wDefesas!: Uint16Array; wPenaltisDefendidos!: Uint16Array; wSemSofrer!: Uint16Array; wXgSofrido!: Uint16Array;
  /** Erros que levam a golo (qualquer posição). */
  wErros!: Uint16Array;
  /** Jogos grandes (finais, eliminatórias, jogos entre os 5 primeiros) e a soma das notas × 10 neles. */
  wGrandes!: Uint16Array; wNotasGrandes!: Int32Array;
  /** Soma da reputação dos adversários (um por jogo), para o ajuste pela força do adversário (Bloco B). */
  wRepAdv!: Int32Array;
  // ---- Histórico das últimas 3 épocas (Prompt 8; não entra nos prémios). Índice k = 0 a mais recente (× 3) ----
  hEpoca!: Uint16Array; hClube!: Int32Array; hJogos!: Uint16Array; hMinutos!: Uint16Array; hGolos!: Uint16Array; hAssist!: Uint16Array;
  /** Nota média × 10. */
  hNota!: Uint16Array;
  // ---- Caches ----
  /** Adequação a cada papel × 10 (10–200). */
  adeq!: Uint8Array;
  /** OVR por posição (1–100), sem familiaridade. */
  ovr!: Uint8Array;
  /** Melhor adequação (× 10) entre os papéis de cada posição (n × 12). */
  adeqMaxPos!: Uint8Array;
  // ---- Textos ----
  ids: string[] = [];
  nomes: string[] = [];
  paises: string[] = [];
  private idxPais = new Map<string, number>();
  private porId = new Map<string, number>();
  /** Lugares livres para jogadores novos, os marcados este ano e quantas vezes cada lugar já serviu (`vagas.ts`). */
  vagas: number[] = [];
  porVagar: number[] = [];
  usos = new Map<number, number>();

  constructor(cap = 1024) {
    this.cap = 0;
    this.crescer(cap);
  }

  private crescer(novo: number) {
    const g = <T extends Uint8Array | Uint16Array | Int32Array | Float32Array>(a: T | undefined, C: new (n: number) => T, k = 1): T => {
      const b = new C(novo * k);
      if (a) b.set(a);
      return b;
    };
    this.atr = g(this.atr, Uint8Array, N_ATR);
    this.ocu = g(this.ocu, Uint8Array, N_OCU);
    this.fam = g(this.fam, Uint8Array, N_POS);
    this.nasc = g(this.nasc, Int32Array);
    this.pot = g(this.pot, Uint8Array);
    this.clube = g(this.clube, Int32Array);
    this.posNat = g(this.posNat, Uint8Array);
    this.papelPref = g(this.papelPref, Uint8Array);
    this.pe = g(this.pe, Uint8Array);
    this.peEsq = g(this.peEsq, Uint8Array);
    this.peDir = g(this.peDir, Uint8Array);
    this.pais = g(this.pais, Uint16Array);
    this.pais2 = g(this.pais2, Uint16Array);
    this.origem = g(this.origem, Uint8Array);
    this.marcaFm = g(this.marcaFm, Uint8Array);
    this.valorRef = g(this.valorRef, Int32Array);
    this.moral = g(this.moral, Uint8Array);
    for (const k of ['condicao', 'ritmo', 'fadiga', 'vRec', 'vFad'] as const) this[k] = g(this[k], Float32Array);
    for (const k of ['diaCarga', 'esforco', 'vDia', 'jetAte', 'eKm', 'selecaoAte', 'chegada', 'feriasAte', 'zonaDesde'] as const) this[k] = g(this[k], Int32Array);
    this.zonaLesao = g(this.zonaLesao, Uint8Array); this.regresso = g(this.regresso, Uint8Array);
    this.entrosamento = g(this.entrosamento, Uint8Array);
    this.numero = g(this.numero, Uint8Array);
    this.numeroClube = g(this.numeroClube, Int32Array);
    this.forma = g(this.forma, Uint8Array, 5);
    this.lesaoDias = g(this.lesaoDias, Uint16Array);
    this.lesaoTipo = g(this.lesaoTipo, Uint8Array);
    this.suspensao = g(this.suspensao, Uint8Array);
    this.amarelos = g(this.amarelos, Uint8Array);
    this.indisponivelAte = g(this.indisponivelAte, Int32Array);
    this.ultimoJogo = g(this.ultimoJogo, Int32Array);
    this.salario = g(this.salario, Int32Array);
    this.fimContrato = g(this.fimContrato, Int32Array);
    for (const k of ['eJogos', 'eTitular', 'eMinutos', 'eGolos', 'eAssist', 'eAmarelos', 'eVermelhos', 'eLesoes', 'eRemates', 'eSofridos'] as const) this[k] = g(this[k], Uint16Array);
    this.eNotas = g(this.eNotas, Int32Array);
    this.minMes = g(this.minMes, Uint16Array);
    for (const k of ['kJogos', 'kMinutos', 'kGolos', 'kAssist'] as const) this[k] = g(this[k], Uint16Array, N_CAT_COMP);
    this.kNotas = g(this.kNotas, Int32Array, N_CAT_COMP);
    this.internacionalizacoes = g(this.internacionalizacoes, Uint16Array);
    this.intEstimada = g(this.intEstimada, Uint8Array);
    for (const k of ['cJogos', 'cGolos', 'cAssist', 'selGolos'] as const) this[k] = g(this[k], Uint16Array);
    for (const k of ['eSelJogos', 'eSelGolos'] as const) this[k] = g(this[k], Uint8Array);
    for (const k of ['wJogos', 'wTitular', 'wMinutos', 'wGolos', 'wAssist', 'wAmarelos', 'wVermelhos', 'wRematesSofridos', 'wDefesas', 'wPenaltisDefendidos', 'wSemSofrer', 'wXgSofrido', 'wErros', 'wGrandes'] as const) this[k] = g(this[k], Uint16Array);
    this.wNotas = g(this.wNotas, Int32Array);
    this.wNotasGrandes = g(this.wNotasGrandes, Int32Array);
    this.wRepAdv = g(this.wRepAdv, Int32Array);
    { const velho = this.wClube?.length ?? 0; this.wClube = g(this.wClube, Int32Array, 2); this.wClube.fill(-1, velho); }
    this.wMinCat = g(this.wMinCat, Uint16Array, 2 * N_CAT);
    for (const k of ['hEpoca', 'hJogos', 'hMinutos', 'hGolos', 'hAssist', 'hNota'] as const) this[k] = g(this[k], Uint16Array, 3);
    { const velho = this.hClube?.length ?? 0; this.hClube = g(this.hClube, Int32Array, 3); this.hClube.fill(-1, velho); }
    this.adeq = g(this.adeq, Uint8Array, N_PAPEIS);
    this.ovr = g(this.ovr, Uint8Array, N_POS);
    this.adeqMaxPos = g(this.adeqMaxPos, Uint8Array, N_POS);
    this.cap = novo;
  }

  codigoPais(p: string): number {
    let i = this.idxPais.get(p);
    if (i === undefined) { i = this.paises.length; this.paises.push(p); this.idxPais.set(p, i); }
    return i;
  }

  idx(id: string): number | undefined {
    return this.porId.get(id);
  }

  /** Acrescenta um jogador (atributos já preenchidos depois com `atr`). Devolve o índice. */
  novo(id: string, nome: string, pais: string): number {
    const vago = this.vagas.pop();
    if (vago !== undefined) this.reaproveitar(vago);
    // Cresce aos poucos (25/12/2026): duplicar deixava até metade da capacidade vazia, e a gravação leva-a toda.
    if (vago === undefined && this.n === this.cap) this.crescer(this.cap + Math.max(CRESCIMENTO.minimo, Math.ceil(this.cap * CRESCIMENTO.fraccao)));
    const i = vago ?? this.n++;
    this.ids[i] = id;
    this.nomes[i] = nome;
    this.porId.set(id, i);
    this.pais[i] = this.codigoPais(pais);
    this.clube[i] = -1;
    this.peEsq[i] = 8; // por omissão: destro com o pé fraco mediano do FM27
    this.peDir[i] = 20;
    this.moral[i] = ESTADO.moral_inicial;
    this.condicao[i] = ESTADO.condicao_inicial;
    this.ritmo[i] = ESTADO.ritmo_inicial;
    this.entrosamento[i] = 50;
    return i;
  }

  /** Gravações de antes de 02/01/2027: o mesmo jovem podia existir duas vezes com o mesmo identificador, e uma ordem dada sobre um ia parar
   *  ao outro. Um deles ganha um identificador novo; nenhum jogador se perde. Devolve quantos mudaram. */
  separarRepetidos(): number {
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      const id = this.ids[i], dono = this.porId.get(id);
      if (dono === i) continue;
      if (dono === undefined || this.ids[dono] !== id) { this.porId.set(id, i); continue; }
      let k = 2; while (this.porId.has(`${id}_${k}x`)) k++;
      this.ids[i] = `${id}_${k}x`; this.porId.set(this.ids[i], i); n++;
    }
    return n;
  }

  /** Limpa a linha de um lugar vago (tudo a zero, como num lugar novo). */
  private reaproveitar(i: number) {
    for (const v of Object.values(this)) {
      // Só as tabelas por jogador (as por clube são mais curtas do que a capacidade).
      if (!ArrayBuffer.isView(v) || (v as Uint8Array).length < this.cap) continue;
      const a = v as Uint8Array, k = a.length / this.cap;
      a.fill(0, i * k, (i + 1) * k);
    }
    this.wClube.fill(-1, i * 2, i * 2 + 2);
    this.hClube.fill(-1, i * 3, i * 3 + 3);
    if (this.porId.get(this.ids[i]) === i) this.porId.delete(this.ids[i]);
    this.usos.set(i, (this.usos.get(i) ?? 0) + 1);
  }

  /** Chave do jogador para sorteios que não podem repetir o resultado de quem ocupou antes o mesmo lugar. */
  chaveSorte(i: number): number | string {
    const u = this.usos.get(i);
    return u ? `${i}#${u}` : i;
  }

  a(i: number, k: number): number {
    return this.atr[i * N_ATR + k];
  }

  peFraco(i: number): number {
    return Math.min(this.peEsq[i], this.peDir[i]);
  }

  oculto(i: number, id: IdOculto): number {
    return this.ocu[i * N_OCU + IDX_OCU[id]];
  }

  /** Recalcula a adequação aos papéis e o OVR por posição de um jogador. */
  recalcular(i: number) {
    const base = i * N_ATR, atr = this.atr, adeq = this.adeq, ba = i * N_PAPEIS;
    for (let r = 0; r < N_PAPEIS; r++) {
      const { idx, w } = PESOS_ESPARSOS[r];
      let s = 0;
      for (let k = 0; k < idx.length; k++) s += w[k] * atr[base + idx[k]];
      adeq[ba + r] = Math.round(s * 10);
    }
    for (let p = 0; p < N_POS; p++) {
      const papeis = PAPEIS_POS[p];
      let s = 0, mx = 0;
      for (let k = 0; k < papeis.length; k++) { const v = adeq[ba + papeis[k]]; s += v; if (v > mx) mx = v; }
      this.adeqMaxPos[i * N_POS + p] = mx;
      // Modo fm27 (Prompt 13): pesos por posição calibrados contra o CA do FM27 (config/ovr.ts).
      // Modo gerado: OVR = 1 + 99 × (adequação média aos papéis da posição − 1) / 19, como antes.
      const o = OVR_FM ? ovrContinuo(this.atr, base, this.peFraco(i), p) : 1 + (99 * (s / papeis.length / 10 - 1)) / 19;
      this.ovr[i * N_POS + p] = Math.max(1, Math.min(100, Math.round(o)));
    }
  }

  /** Adequação ao papel (1–20, com uma casa decimal). */
  adequacao(i: number, papel: number): number {
    return this.adeq[i * N_PAPEIS + papel] / 10;
  }

  ovrPos(i: number, pos: Posicao | number): number {
    return this.ovr[i * N_POS + (typeof pos === 'number' ? pos : IDX_POS[pos])];
  }

  /** OVR na posição natural. */
  ovrNat(i: number): number {
    return this.ovr[i * N_POS + this.posNat[i]];
  }

  idade(i: number, dia: number): number {
    return (dia - this.nasc[i]) / 365.25;
  }

  /** Repõe a janela dos prémios (1 de Agosto) de todos os jogadores. */
  zerarJanela() {
    for (const k of ['wJogos', 'wTitular', 'wMinutos', 'wGolos', 'wAssist', 'wAmarelos', 'wVermelhos', 'wRematesSofridos', 'wDefesas', 'wPenaltisDefendidos', 'wSemSofrer', 'wXgSofrido', 'wErros', 'wGrandes', 'wNotas', 'wNotasGrandes', 'wMinCat', 'wRepAdv'] as const) this[k].fill(0);
    this.wClube.fill(-1);
  }

  /** Repõe as estatísticas da época de um conjunto de jogadores; antes, a época entra no histórico (últimas 3). */
  zerarEstatisticas(js: Iterable<number>, epoca?: number) {
    for (const i of js) {
      if (epoca !== undefined && this.eJogos[i] > 0) {
        for (const k of ['hEpoca', 'hClube', 'hJogos', 'hMinutos', 'hGolos', 'hAssist', 'hNota'] as const) { const a = this[k]; a[i * 3 + 2] = a[i * 3 + 1]; a[i * 3 + 1] = a[i * 3]; }
        this.hEpoca[i * 3] = epoca; this.hClube[i * 3] = this.clube[i]; this.hJogos[i * 3] = this.eJogos[i]; this.hMinutos[i * 3] = this.eMinutos[i];
        this.hGolos[i * 3] = this.eGolos[i]; this.hAssist[i * 3] = this.eAssist[i]; this.hNota[i * 3] = Math.round(this.eNotas[i] / this.eJogos[i]);
      }
      this.eJogos[i] = this.eTitular[i] = this.eMinutos[i] = this.eGolos[i] = this.eAssist[i] = 0;
      this.eAmarelos[i] = this.eVermelhos[i] = this.eLesoes[i] = this.eRemates[i] = this.eSofridos[i] = 0;
      this.eNotas[i] = 0; this.eKm[i] = 0;
      this.amarelos[i] = 0;
      for (const k of ['kJogos', 'kMinutos', 'kGolos', 'kAssist', 'kNotas'] as const) this[k].fill(0, i * N_CAT_COMP, (i + 1) * N_CAT_COMP);
    }
  }

  /** Bytes ocupados pelos arrays tipados (capacidade alocada). */
  /** Campos gravados (os derivados — adequação, OVR, adeqMaxPos — recalculam-se ao carregar). */
  private static readonly DERIVADOS = new Set(['adeq', 'ovr', 'adeqMaxPos']);

  /** Gravação binária: cabeçalho JSON (textos e campos) + blocos dos arrays, cortados a n jogadores. */
  exportar(): Uint8Array {
    const campos: { nome: string; k: number; bytes: number }[] = [];
    const blocos: Uint8Array[] = [];
    for (const [nome, v] of Object.entries(this)) {
      if (!ArrayBuffer.isView(v) || PlayerStore.DERIVADOS.has(nome)) continue;
      const a = v as Uint8Array;
      const k = a.length / this.cap;
      const fatia = new Uint8Array(a.buffer, a.byteOffset, this.n * k * a.BYTES_PER_ELEMENT);
      campos.push({ nome, k, bytes: fatia.byteLength });
      blocos.push(fatia);
    }
    const cab = new TextEncoder().encode(JSON.stringify({ n: this.n, ids: this.ids.slice(0, this.n), nomes: this.nomes.slice(0, this.n), paises: this.paises, campos }));
    let total = 4 + cab.length;
    total += (8 - (total % 8)) % 8;
    const inicio = total;
    for (const b of blocos) total += b.byteLength + ((8 - (b.byteLength % 8)) % 8);
    const out = new Uint8Array(total);
    new DataView(out.buffer).setUint32(0, cab.length, true);
    out.set(cab, 4);
    let pos = inicio;
    for (const b of blocos) { out.set(b, pos); pos += b.byteLength + ((8 - (b.byteLength % 8)) % 8); }
    return out;
  }

  static importar(buf: Uint8Array): PlayerStore {
    const nc = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true);
    const cab = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + nc))) as { n: number; ids: string[]; nomes: string[]; paises: string[]; campos: { nome: string; k: number; bytes: number }[] };
    const st = new PlayerStore(Math.max(16, cab.n));
    let pos = 4 + nc;
    pos += (8 - (pos % 8)) % 8;
    for (const c of cab.campos) {
      const dest = (st as unknown as Record<string, Uint8Array>)[c.nome];
      new Uint8Array(dest.buffer, dest.byteOffset, c.bytes).set(buf.subarray(pos, pos + c.bytes));
      pos += c.bytes + ((8 - (c.bytes % 8)) % 8);
    }
    st.n = cab.n;
    st.ids = cab.ids;
    st.nomes = cab.nomes;
    cab.paises.forEach((p) => st.codigoPais(p));
    cab.ids.forEach((id, i) => st.porId.set(id, i));
    for (let i = 0; i < st.n; i++) st.recalcular(i);
    return st;
  }

  bytes(): number {
    let s = 0;
    for (const v of Object.values(this)) if (ArrayBuffer.isView(v)) s += (v as Uint8Array).byteLength;
    return s;
  }
}
