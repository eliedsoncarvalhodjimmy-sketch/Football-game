// IA dos clubes, Prompt 18 Bloco 1 (DECISIONS 283): o arquétipo com desvios por contexto, estado do momento, tácticas de
// negociação e memória entre clubes.
// - Cada decisão relevante tem a resposta do arquétipo e uma alternativa. O clube só se desvia quando há contexto que o
//   justifique (crise, euforia, pressão, mudança, oportunidade rara, fim de janela, rival, lesão, luta pelo título); a
//   probabilidade sobe com a intensidade desse contexto face à média do arquétipo, e corrige-se pela taxa observada para
//   que o arquétipo fique perto do alvo (10%; magnata 12%, analítico 8%). Sem contexto, nunca há desvio.
// - Determinístico: o sorteio de cada decisão é um hash (semente, clube, decisão, dia, chave), sem consumir os geradores
//   do motor (o resto do mundo não muda de sequência por haver desvios).
// - Barato: tudo por clube (arrays), por mês ou por decisão; nada percorre jogadores.
import { DESVIOS as D, CONTEXTO as K, NOME_CONTEXTO, MOMENTO as M, RELACOES as R, CONTRAPARTE as CP, TACTICAS_ARQUETIPO, TACTICA_ESTADO as TE,
  EFEITO_TACTICA, type Decisao, type Contexto, type Tactica, DECISOES } from '../config/desvios.ts';
import { ARQUETIPOS, NOME_ARQUETIPO, type Arquetipo } from '../config/arquetipos.ts';
import { hash32 } from '../core/rng.ts';
import { saoRivais } from '../match/rapido.ts';
import type { World } from '../engine/world.ts';
import type { Economia } from '../economia/motorEconomico.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export type Contextos = Partial<Record<Contexto, number>>;

export interface RegistoDesvio { dia: number; clube: number; arquetipo: Arquetipo; decisao: Decisao; motivo: Contexto[]; texto: string; p: number }

/** Resultado de uma decisão: segue o arquétipo ou desvia-se (com o motivo). */
export interface Escolha { desvia: boolean; motivo: Contexto[]; p: number }
const SEGUE: Escolha = { desvia: false, motivo: [], p: 0 };

export class MenteClubes {
  // ------------------------------------------------ estado do momento (0–1), por clube; actualizado no mês
  paciencia = new Float32Array(0);
  pressao = new Float32Array(0);
  euforia = new Float32Array(0);
  urgencia = new Float32Array(0);
  /** Dia do último evento eufórico, da última mudança (dono/treinador), da última compra de um rival. */
  euforiaDia = new Int32Array(0);
  mudancaDia = new Int32Array(0);
  rivalDia = new Int32Array(0);
  /** Luta pelo título (0–1) e atraso face ao lugar esperado (fracção da tabela), do último mês. */
  titulo = new Float32Array(0);
  atraso = new Float32Array(0);
  hoje = 0;

  // ------------------------------------------------ desvios
  registos: RegistoDesvio[] = [];
  /** Contagens: [arquétipo][decisão] → decisões e desvios. */
  decisoes = new Map<string, number>();
  desvios = new Map<string, number>();
  private media = new Map<string, number>();
  private ganho = new Map<Arquetipo, number>();
  /** Clubes das ligas por arquétipo (recontados todos os meses). */
  private nClubes = new Map<Arquetipo, number>();
  /** Decisões com algum contexto activo (só estas podem desviar-se), por arquétipo|decisão. */
  comContexto = new Map<string, number>();
  /** Total de desvios registados (os registos guardam só os últimos `registos_max`). */
  registados = 0;
  ganhoDe(a: Arquetipo): number { return this.ganho.get(a) ?? 1; }
  /** Decisões já tomadas que valem por um período (renovar no último ano de contrato, emprestar ou comprar numa janela). */
  private tomadas = new Map<string, { ate: number; e: Escolha }>();

  // ------------------------------------------------ memória entre clubes
  private relacao = new Map<number, number>();
  contraparte = new Float32Array(0);

  constructor(public w: World, public e: Economia) {}

  garantir(n: number) {
    if (n <= this.paciencia.length) return;
    const g = <T extends Float32Array | Int32Array>(a: T, C: new (k: number) => T, v = 0) => { const b = new C(n); b.fill(v as never); b.set(a); return b; };
    this.paciencia = g(this.paciencia, Float32Array, 0.5); this.pressao = g(this.pressao, Float32Array); this.euforia = g(this.euforia, Float32Array);
    this.urgencia = g(this.urgencia, Float32Array); this.titulo = g(this.titulo, Float32Array); this.atraso = g(this.atraso, Float32Array);
    this.euforiaDia = g(this.euforiaDia, Int32Array, -1e6); this.mudancaDia = g(this.mudancaDia, Int32Array, -1e6); this.rivalDia = g(this.rivalDia, Int32Array, -1e6);
    this.contraparte = g(this.contraparte, Float32Array, CP.inicial);
  }

  arquetipo(c: number): Arquetipo { return this.e.ia.arquetipo[c] ?? 'tradicional'; }

  // ================================================================ estado do momento

  /** Mês: posição face à esperada, luta pelo título, crise, euforia que decai, paciência e urgência. */
  mes(dia: number, posicoes: Map<number, [number, number, number]>, esperada: (c: number, n: number) => number, pontosAtras: Map<number, number>) {
    const w = this.w, e = this.e;
    this.garantir(w.clubes.length);
    this.hoje = dia;
    for (const [k, v] of this.tomadas) if (v.ate < dia) this.tomadas.delete(k);
    this.nClubes.clear();
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) { const a = this.arquetipo(c); this.nClubes.set(a, (this.nClubes.get(a) ?? 0) + 1); }
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const a = posicoes.get(c);
      this.atraso[c] = a && a[2] >= 3 ? clamp((a[0] - esperada(c, a[1])) / a[1], -1, 1) : 0;
      const atras = pontosAtras.get(c);
      this.titulo[c] = a && a[2] >= K.titulo_jogos && atras !== undefined && atras <= K.titulo_pontos ? 1 - atras / (K.titulo_pontos + 1) : 0;
      const avanco = clamp((-this.atraso[c] - K.euforia_avanco) * K.euforia_avanco_ganho, 0, K.euforia_avanco_max);
      this.euforia[c] = Math.max(avanco, clamp(1 - (dia - this.euforiaDia[c]) / K.euforia_dias, 0, 1));
      const crise = e.clubes.saude[c] >= K.crise_saude ? 1 : 0;
      this.pressao[c] = clamp(Math.max(0, this.atraso[c] - K.pressao_atraso) * 2.5 + 0.3 * (e.ia.pressao[c] ?? 0) + 0.3 * crise, 0, 1);
      const arqPac = { formador: 0.75, comprador_estrelas: 0.35, analitico: 0.65, magnata_impaciente: 0.2, tradicional: 0.7, vendedor: 0.55 }[this.arquetipo(c)];
      this.paciencia[c] = clamp(arqPac * (1 - 0.6 * this.pressao[c]) + 0.2 * this.euforia[c], 0, 1);
      // Esquecimento: as relações voltam devagar ao neutro (só as guardadas).
    }
    for (const [k, v] of this.relacao) { const nv = v * (1 - R.esquecimento); if (Math.abs(nv) < 0.5) this.relacao.delete(k); else this.relacao.set(k, nv); }
  }

  /** Urgência do comprador agora (necessidade sem titular, fim de janela). */
  definirUrgencia(c: number, u: number) { this.garantir(c + 1); this.urgencia[c] = clamp(u, 0, 1); }
  euforico(c: number, dia: number) { this.garantir(this.w.clubes.length); this.euforiaDia[c] = dia; this.euforia[c] = 1; }
  mudou(c: number, dia: number) { this.garantir(this.w.clubes.length); this.mudancaDia[c] = dia; }
  /** Um clube comprou: os rivais ficam a saber (contexto "rival a mexer-se"). */
  comprou(c: number, dia: number) {
    this.garantir(this.w.clubes.length);
    for (const r of this.w.clubes[c].rivais ?? []) { const k = this.w.idxOu(r); if (k >= 0) this.rivalDia[k] = dia; }
  }

  /** Contextos do clube (os que não dependem da decisão). */
  contextos(c: number, dia: number): Contextos {
    this.garantir(this.w.clubes.length);
    const s = this.e.clubes;
    const x: Contextos = {};
    if (s.saude[c] >= K.crise_saude) x.crise = s.saude[c] >= 3 ? 1 : 0.7;
    else if (this.atraso[c] > K.crise_atraso) x.crise = clamp(this.atraso[c], 0, 1); // crise desportiva
    if (this.euforia[c] > 0) x.euforia = this.euforia[c];
    if (this.pressao[c] > K.pressao_min) x.pressao = this.pressao[c];
    if (dia - this.mudancaDia[c] <= K.mudanca_dias) x.mudanca = 1 - (dia - this.mudancaDia[c]) / (K.mudanca_dias + 1);
    if (dia - this.rivalDia[c] <= K.rival_dias) x.rival = 1 - (dia - this.rivalDia[c]) / (K.rival_dias + 1);
    if (this.titulo[c] > 0) x.titulo = this.titulo[c];
    return x;
  }

  // ================================================================ desvios

  /**
   * Decide se o clube se desvia do arquétipo nesta decisão. `relevantes` = contextos que abrem ESTA alternativa;
   * `ctx` = intensidades. Conta sempre a decisão (seguida ou não); o utilizador nunca passa por aqui.
   */
  decidir(c: number, decisao: Decisao, dia: number, ctx: Contextos, relevantes: readonly Contexto[], chave: number, alternativa: string): Escolha {
    const arq = this.arquetipo(c);
    const kd = `${arq}|${decisao}`;
    this.decisoes.set(kd, (this.decisoes.get(kd) ?? 0) + 1);
    let I = 0;
    const contrib: [Contexto, number][] = [];
    for (const k of relevantes) { const v = (ctx[k] ?? 0) * D.peso[k]; if (v > 0) { I += v; contrib.push([k, v]); } }
    I = Math.min(1, I);
    if (I > 0) this.comContexto.set(kd, (this.comContexto.get(kd) ?? 0) + 1);
    const m0 = this.media.get(kd) ?? D.intensidade_media_inicial;
    this.media.set(kd, m0 + D.media_peso * (I - m0));
    const alvo = D.alvo[arq];
    const g = this.ganho.get(arq) ?? 1;
    const p = I > 0 ? clamp((g * alvo * I) / Math.max(0.02, m0), 0, D.p_max) : 0;
    const desvia = p > 0 && hash32('desvio', this.w.semente, c, DECISOES.indexOf(decisao), dia, chave) / 4294967296 < p;
    const nc = this.nClubes.get(arq);
    const passo = D.ganho_passo * (nc ? Math.max(1, D.ganho_clubes_ref / nc) : 1);
    this.ganho.set(arq, clamp(g * Math.exp(passo * (alvo - (desvia ? 1 : 0))), D.ganho_min, D.ganho_max));
    if (!desvia) return SEGUE;
    this.desvios.set(kd, (this.desvios.get(kd) ?? 0) + 1);
    const motivo = contrib.sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const texto = `${NOME_ARQUETIPO[arq]} desvia-se: ${alternativa} (${motivo.map((k) => NOME_CONTEXTO[k]).join(', ')})`;
    this.registos.push({ dia, clube: c, arquetipo: arq, decisao, motivo, texto, p });
    this.registados++;
    if (this.registos.length > D.registos_max) this.registos.splice(0, this.registos.length - D.registos_max);
    this.e.registar(dia, c, 'desvio', texto);
    return { desvia: true, motivo, p };
  }

  /** Como `decidir`, mas a mesma decisão (memo) só se toma uma vez até `ate`: as revisões semanais ou mensais repetem a escolha. */
  decidirUmaVez(memo: string, ate: number, c: number, decisao: Decisao, dia: number, ctx: Contextos, relevantes: readonly Contexto[], chave: number, alternativa: string): Escolha {
    const t = this.tomadas.get(memo);
    if (t && dia <= t.ate) return t.e;
    const e = this.decidir(c, decisao, dia, ctx, relevantes, chave, alternativa);
    this.tomadas.set(memo, { ate, e });
    return e;
  }

  /** Taxa de desvios observada de um arquétipo (todas as decisões). */
  taxa(arq: Arquetipo): number {
    let n = 0, d = 0;
    for (const dec of DECISOES) { n += this.decisoes.get(`${arq}|${dec}`) ?? 0; d += this.desvios.get(`${arq}|${dec}`) ?? 0; }
    return n ? d / n : 0;
  }

  /** Resumo por arquétipo: decisões, desvios e taxa. */
  resumo(): Record<Arquetipo, { decisoes: number; desvios: number; taxa: number; porDecisao: Record<string, [number, number]> }> {
    const out = {} as ReturnType<MenteClubes['resumo']>;
    for (const a of ARQUETIPOS) {
      const porDecisao: Record<string, [number, number]> = {};
      let n = 0, d = 0;
      for (const dec of DECISOES) { const x = this.decisoes.get(`${a}|${dec}`) ?? 0, y = this.desvios.get(`${a}|${dec}`) ?? 0; n += x; d += y; if (x) porDecisao[dec] = [x, y]; }
      out[a] = { decisoes: n, desvios: d, taxa: n ? d / n : 0, porDecisao };
    }
    return out;
  }

  // ================================================================ tácticas de negociação

  /** Táctica do comprador: urgência → rápidas; paciência → lentas; o resto pela semente. */
  tactica(c: number, dia: number, chave: number): Tactica {
    const ops = TACTICAS_ARQUETIPO[this.arquetipo(c)];
    const u = this.urgencia[c] ?? 0, p = this.paciencia[c] ?? 0.5;
    let melhor = ops[0], mv = -Infinity;
    ops.forEach((t, i) => {
      const rapida = t === 'forte_rapida' || t === 'ultimato', lenta = t === 'baixa_lenta' || t === 'bluff';
      const v = (rapida ? TE.rapida_urgencia * u : 0) + (lenta ? TE.lenta_paciencia * p : 0) + TE.ruido * (hash32('tactica', this.w.semente, c, dia, chave, i) / 4294967296);
      if (v > mv) { mv = v; melhor = t; }
    });
    return melhor;
  }
  efeitoTactica(t: Tactica | undefined) { return t ? EFEITO_TACTICA[t] : { oferta: 1, subida: 1, rondas: 0, lance: 1 }; }

  /** Agressividade do comprador (multiplica oferta e lance) pelo estado do momento. */
  agressividade(c: number): number {
    this.garantir(c + 1);
    return 1 + M.oferta_urgencia * this.urgencia[c] + M.oferta_euforia * this.euforia[c] - M.oferta_paciencia * this.paciencia[c];
  }
  /** Rondas extra (prazo) pelo estado do momento. */
  rondasExtra(c: number): number { return Math.round(M.rondas_paciencia * (this.paciencia[c] ?? 0.5) - M.rondas_urgencia * (this.urgencia[c] ?? 0)); }

  // ================================================================ memória entre clubes

  private chaveRel(a: number, b: number) { return a < b ? a * 65536 + b : b * 65536 + a; }
  /** Relação entre dois clubes (−100 a 100): o historial guardado mais a rivalidade. */
  rel(a: number, b: number): number {
    if (a < 0 || b < 0 || a === b) return 0;
    return clamp((this.relacao.get(this.chaveRel(a, b)) ?? 0) + (saoRivais(this.w, a, b) ? R.rival : 0), -100, 100);
  }
  mexerRelacao(a: number, b: number, d: number) {
    if (a < 0 || b < 0 || a === b) return;
    const k = this.chaveRel(a, b);
    if (!this.relacao.has(k) && this.relacao.size >= R.max_pares) return;
    this.relacao.set(k, clamp((this.relacao.get(k) ?? 0) + d, -100, 100));
  }
  paresComHistorial() { return this.relacao.size; }
  mexerContraparte(c: number, d: number) { if (c < 0) return; this.garantir(c + 1); this.contraparte[c] = clamp(this.contraparte[c] + d, 0, 100); }
  /** Factor do preço pedido pelo vendedor ao comprador: relação, fiabilidade do comprador e estado do vendedor. */
  factorPreco(vendedor: number, comprador: number): number {
    this.garantir(Math.max(vendedor, comprador) + 1);
    const r = this.rel(vendedor, comprador) / 100, fiab = (this.contraparte[comprador] - 50) / 50;
    const crise = this.e.clubes.saude[vendedor] >= K.crise_saude ? 1 : 0;
    return clamp(1 - R.preco * r - CP.preco * fiab - M.preco_crise * crise + M.preco_euforia * this.euforia[vendedor], 0.75, 1.25);
  }
  /** Limiar da contra-proposta (fracção do pedido), pela boa vontade entre os clubes. */
  limiarContra(vendedor: number, comprador: number, base: number): number { return clamp(base - R.boa_vontade * (this.rel(vendedor, comprador) / 100), 0.55, 0.95); }
}
