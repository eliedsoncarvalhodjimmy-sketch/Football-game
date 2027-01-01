// Fichas do staff (Prompt 30): 22 atributos 1–20, personalidade, aptidões, OVR, POT e evolução de cada pessoa, em matrizes
// compactas (uma linha por pessoa). Os objectos dos treinadores, do staff e dos directores guardam só o contrato; os
// atributos e o nível que o motor lê saem daqui (src/staff/ligacao.ts). Puro e determinístico (semente + id).
import { Rng } from '../core/rng.ts';
import {
  ALCANCE_POT, ANCORA, APTIDOES, EVOLUCAO_STAFF as EV, FORMULA, GRUPOS_STAFF, IFM, MUDAR_CARGO as MC, N_APT, N_FM, N_PERS, NIVEL_DO_OVR, NOVOS_STAFF as NV, PERSONALIDADE,
  DESCRICAO_PERS, PERS_NEUTRA, type AtributoFM, type GrupoFicha, type GrupoStaff,
} from '../config/staffOvr.ts';
import { DIST_MARGEM, DIST_PERS, DIST_STAFF } from '../config/staffDistribuicao.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
function interpolar(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
/** CA ou PA do FM → escala 1–100. */
export const ovrDoCa = (ca: number) => interpolar(ANCORA.ca, ANCORA.ovr, ca);
export const alcancePot = (idade: number) => interpolar(ALCANCE_POT.idade, ALCANCE_POT.f, idade);
export const factorAptidao = (a: number) => interpolar(MC.aptidao, MC.factor, a);
/** Potencial = OVR + (PA convertido − OVR) × alcance pela idade; nunca abaixo do OVR. */
export const potDoPa = (ovr: number, pa: number, idade: number) => Math.max(ovr, ovr + (ovrDoCa(pa) - ovr) * alcancePot(idade));
/** Nível 1–20 (com casas decimais) que os sistemas do jogo lêem. */
export const nivelDoOvr = (ovr: number) => clamp(1 + (ovr - NIVEL_DO_OVR.base) / NIVEL_DO_OVR.passo, 1, 20);
export const ovrDoNivel = (nivel: number) => NIVEL_DO_OVR.base + NIVEL_DO_OVR.passo * (nivel - 1);

const NG = GRUPOS_STAFF.length;
const G = Object.fromEntries(GRUPOS_STAFF.map((g, i) => [g, i])) as Record<GrupoFicha, number>;
/** Pesos por função, normalizados (soma 1). */
const PESOS = GRUPOS_STAFF.map((g) => { const p = new Float64Array(N_FM); let s = 0; for (const [a, v] of Object.entries(FORMULA[g].pesos)) { p[IFM[a as AtributoFM]] = v!; s += v!; } return p.map((v) => v / s); });
const APT_DO_GRUPO = GRUPOS_STAFF.map((g) => { const a = FORMULA[g].apt; return a === null ? -1 : APTIDOES.indexOf(a); });
const IP = Object.fromEntries(PERSONALIDADE.map((p, i) => [p, i])) as Record<(typeof PERSONALIDADE)[number], number>;
/** Peso de cada atributo no declínio. */
const CAI = Float64Array.from({ length: N_FM }, (_, k) => (EV.cai_primeiro.some((a) => IFM[a] === k) ? EV.peso_primeiro : EV.cai_ultimo.some((a) => IFM[a] === k) ? EV.peso_ultimo : 1));
const DIST_GESTAO = { ...DIST_STAFF.dd, atr: DIST_STAFF.dd.atr.map((x, k) => (k === IFM.analise_dados ? [13, 0.18, 2] as [number, number, number] : x)) };
const dist = (g: GrupoFicha) => (g === 'gestao' ? DIST_GESTAO : DIST_STAFF[g as GrupoStaff]);

export interface DadosFicha {
  grupo: GrupoFicha; ovr: number; pot: number;
  /** 22 atributos 1–20, 8 traços e 14 aptidões; em falta, saem da distribuição da função (determinístico pelo id). */
  atr?: ArrayLike<number>; pers?: ArrayLike<number>; apt?: ArrayLike<number>;
  uid?: number;
  /** Atributos sem fonte (ex.: seleccionadores sem ficha no save). */
  estimado?: boolean;
}
/** Contexto de uma pessoa numa revisão. */
export interface ContextoRevisao {
  idade: number;
  /** Resultados face ao esperado (−8 a +8). */
  desempenho: number;
  /** Colegas e infraestruturas (0 a EV.ambiente.maximo). */
  ambiente: number;
  /** Treinadores principais: os resultados pesam mais e há má fase. */
  treinador: boolean;
  /** Tem clube (ou selecção). */
  empregado: boolean;
}

const COLUNAS_U8 = ['grupo', 'grupo0', 'ovr', 'pot', 'ritmo', 'desemprego', 'maFase', 'marca'] as const;
const EST = 1, EDITADO = 2;

/** Lista de trabalho de `aplicar` (milhares de vezes por revisão). */
const PARTES = new Float64Array(N_FM);

export class FichasStaff {
  /** Pessoa de cada linha ('' = linha livre). */
  ids: string[] = [];
  private linhas = new Map<string, number>();
  private vagas: number[] = [];
  atr = new Uint8Array(0);
  /** Fracção de cada atributo: valor real = atr + (frac − 128) ÷ 256. */
  frac = new Uint8Array(0);
  pers = new Uint8Array(0);
  apt = new Uint8Array(0);
  grupo = new Uint8Array(0);
  /** Função em que o ajuste pessoal foi medido (noutra, conta metade e entra a aptidão). */
  grupo0 = new Uint8Array(0);
  ovr = new Uint8Array(0);
  pot = new Uint8Array(0);
  /** Ritmo próprio (0,6 a 1,4) em 1 byte. */
  ritmo = new Uint8Array(0);
  /** Meses sem trabalho e má fase (décimas). */
  desemprego = new Uint8Array(0);
  maFase = new Uint8Array(0);
  /** 1 = atributos estimados; 2 = OVR ou POT editados à mão. */
  marca = new Uint8Array(0);
  /** Ajuste pessoal (décimas de OVR). */
  ajuste = new Int16Array(0);
  /** Variação da última revisão e da época em curso (décimas de OVR). */
  delta = new Int8Array(0);
  deltaEpoca = new Int8Array(0);
  /** Número no FM (0 = sem). */
  uid = new Uint32Array(0);
  /** OVR no fim de cada época: 1 byte por pessoa e época (0 = ainda não existia). */
  hist: { ano: number; v: Uint8Array }[] = [];
  /** Sobe sempre que muda alguma ficha (a cache dos efeitos de cada clube, src/staff/efeitos.ts, compara-a). */
  versao = 0;

  /** Sorteio próprio da carreira (01/01/2027): a evolução das pessoas; as fichas de origem saem de `semente`. */
  sorteio?: number;

  constructor(public semente: number) {}

  get n() { return this.ids.length; }
  tem(id: string) { return this.linhas.has(id); }
  linha(id: string): number { return this.linhas.get(id) ?? -1; }
  /** Pessoas com ficha. */
  *todas(): IterableIterator<[string, number]> { yield* this.linhas; }
  get pessoas() { return this.linhas.size; }

  private crescer(n: number) {
    if (this.grupo.length >= n) return;
    const cap = Math.max(256, Math.ceil(n * 1.25));
    const u8 = (v: Uint8Array, k = 1) => { const b = new Uint8Array(cap * k); b.set(v); return b as Uint8Array<ArrayBuffer>; };
    this.atr = u8(this.atr, N_FM); this.frac = u8(this.frac, N_FM); this.pers = u8(this.pers, N_PERS); this.apt = u8(this.apt, N_APT);
    for (const c of COLUNAS_U8) this[c] = u8(this[c]);
    const aj = new Int16Array(cap); aj.set(this.ajuste); this.ajuste = aj;
    const d = new Int8Array(cap); d.set(this.delta); this.delta = d;
    const de = new Int8Array(cap); de.set(this.deltaEpoca); this.deltaEpoca = de;
    const u = new Uint32Array(cap); u.set(this.uid); this.uid = u;
  }

  // ---------------------------------------------------------------- criar

  /** OVR da distribuição: função, reputação do clube, idade e equipa secundária. */
  ovrGerado(id: string, g: GrupoFicha, rep: number, idade: number, secundaria: boolean): number {
    const k = dist(g).ovr;
    const v = k[0] + k[1] * rep + k[2] * (idade - 45) + (secundaria ? k[3] : 0) + Rng.de(this.semente, 'ficha-ovr', id).normal(0, k[4]), T = NV.topo_gerado;
    return clamp(v > T.de ? T.de + (v - T.de) * T.por_ponto : v, 5, 93);
  }

  /** Treinadores com potencial de elite já feitos ou perto disso. */
  eliteActiva(): number {
    const g = G.treinador, S = NV.elite_stock; let k = 0;
    for (let i = 0; i < this.ids.length; i++) if (this.grupo[i] === g && this.pot[i] > NV.pot_normal && this.ovr[i] >= S.ovr && this.ids[i]) k++;
    return k;
  }
  /** Probabilidade de um treinador novo nascer com potencial de elite (depende de quantos há). */
  probElite(): number {
    const S = NV.elite_stock, x = clamp((this.eliteActiva() - S.poucos) / (S.muitos - S.poucos), 0, 1);
    return NV.pot_elite.treinador * (1 - (1 - S.minimo) * x);
  }

  /** POT da distribuição pela idade. `novo`: gente que entra no mundo depois do início — passar dos 90 é raro (`elite`: probabilidade). */
  potGerado(id: string, ovr: number, idade: number, novo: boolean, elite: number = NV.pot_elite.outros): number {
    const rng = Rng.de(this.semente, 'ficha-pot', id);
    let k = 0; while (k + 1 < DIST_MARGEM.length && idade >= DIST_MARGEM[k + 1][0]) k++;
    const m = Math.max(0, rng.normal(DIST_MARGEM[k][1] + DIST_MARGEM[k][2] * (ovr - 60), DIST_MARGEM[k][3])) * alcancePot(idade);
    const raro = rng.next() < elite;
    if (novo && raro) return Math.max(ovr, NV.pot_normal + 1 + rng.next() * (NV.pot_elite_max - NV.pot_normal - 1));
    return clamp(Math.max(ovr, ovr + m), ovr, Math.max(ovr, novo ? NV.pot_normal : 97));
  }

  /** Cria (ou refaz) a ficha: com atributos conhecidos, ou tirados da distribuição da função para aquele OVR. */
  criar(id: string, d: DadosFicha): number {
    this.versao++;
    let i = this.linhas.get(id) ?? -1;
    if (i < 0) {
      i = this.vagas.pop() ?? this.ids.length;
      this.crescer(i + 1);
      this.ids[i] = id;
      this.linhas.set(id, i);
      for (const h of this.hist) if (i < h.v.length) h.v[i] = 0;
    }
    const rng = Rng.de(this.semente, 'ficha', id), g = G[d.grupo], D = dist(d.grupo);
    const ovr = clamp(d.ovr, 1, 100), pot = clamp(Math.max(d.pot, ovr), 1, 100);
    for (let k = 0; k < N_FM; k++) {
      const [m, s, sd] = D.atr[k], z = rng.normal(0, sd);
      this.atr[i * N_FM + k] = clamp(Math.round(d.atr ? d.atr[k] : m + s * (ovr - 60) + z), 1, 20);
    }
    this.frac.fill(128, i * N_FM, (i + 1) * N_FM);
    for (let k = 0; k < N_PERS; k++) { const z = rng.normal(DIST_PERS.media[k], DIST_PERS.desvio[k]); this.pers[i * N_PERS + k] = clamp(Math.round(d.pers ? d.pers[k] : z), 0, 20); }
    for (let k = 0; k < N_APT; k++) { const z = rng.normal(D.apt[k], 2); this.apt[i * N_APT + k] = clamp(Math.round(d.apt ? d.apt[k] : k === APT_DO_GRUPO[g] ? 20 : z), 0, 20); }
    this.ritmo[i] = rng.int(0, 255);
    if (!d.pers && pot > NV.pot_normal) {
      this.ritmo[i] = Math.max(this.ritmo[i], rng.int(NV.elite.ritmo, 255));
      for (const p of ['professionalism', 'ambition'] as const) { const k = i * N_PERS + IP[p]; this.pers[k] = Math.max(this.pers[k], rng.int(NV.elite.traco, 20)); }
    }
    this.grupo[i] = this.grupo0[i] = g;
    this.desemprego[i] = this.maFase[i] = this.delta[i] = this.deltaEpoca[i] = 0;
    this.marca[i] = d.estimado ? EST : 0;
    this.uid[i] = d.uid ?? 0;
    this.ajuste[i] = clamp(Math.round((ovr - this.formula(i, g)) * 10), -1000, 1000);
    this.pot[i] = Math.round(pot);
    this.ovr[i] = this.calcular(i);
    if (this.pot[i] < this.ovr[i]) this.pot[i] = this.ovr[i];
    return i;
  }

  /** A mesma pessoa com outro id (staff que passa a treinador principal). */
  renomear(de: string, para: string) {
    const i = this.linhas.get(de);
    if (i === undefined || de === para) return;
    this.apagar(para);
    this.linhas.delete(de); this.linhas.set(para, i); this.ids[i] = para; this.versao++;
  }

  apagar(id: string) {
    const i = this.linhas.get(id);
    if (i === undefined) return;
    this.linhas.delete(id); this.ids[i] = ''; this.vagas.push(i); this.versao++;
  }

  /** Fica só quem continua no mundo (reformados e quem deixou a profissão libertam a linha). */
  limpar(vivos: Set<string>) { for (const id of [...this.linhas.keys()]) if (!vivos.has(id)) this.apagar(id); }

  // ---------------------------------------------------------------- ler

  /** Valor real do atributo (com a fracção). */
  real(i: number, k: number): number { return this.atr[i * N_FM + k] + (this.frac[i * N_FM + k] - 128) / 256; }
  a(i: number, a: AtributoFM): number { return this.atr[i * N_FM + IFM[a]]; }
  /** Média de atributos (1–20). */
  media(i: number, as: readonly AtributoFM[]): number { let s = 0; for (const a of as) s += this.a(i, a); return s / as.length; }
  nomeGrupo(i: number): GrupoFicha { return GRUPOS_STAFF[this.grupo[i]]; }
  estimado(i: number) { return (this.marca[i] & EST) > 0; }
  traco(i: number, p: (typeof PERSONALIDADE)[number]) { return this.pers[i * N_PERS + IP[p]]; }

  /** a + b × média ponderada, sem ajuste. */
  formula(i: number, g: number): number {
    const p = PESOS[g], F = FORMULA[GRUPOS_STAFF[g]];
    let s = 0;
    for (let k = 0; k < N_FM; k++) if (p[k]) s += p[k] * this.real(i, k);
    return F.a + F.b * s;
  }
  /** OVR com casas decimais numa função (a actual, por omissão). */
  ovrReal(i: number, g = this.grupo[i]): number {
    const f = this.formula(i, g);
    if (g === this.grupo0[i]) return clamp(f + this.ajuste[i] / 10, 1, 100);
    const ap = APT_DO_GRUPO[g];
    return clamp((f + MC.ajuste * (this.ajuste[i] / 10)) * factorAptidao(ap < 0 ? 10 : this.apt[i * N_APT + ap]), 1, 100);
  }
  /** OVR que teria noutra função. */
  ovrNa(i: number, g: GrupoFicha): number { return Math.min(this.pot[i], Math.round(this.ovrReal(i, G[g]))); }
  private calcular(i: number): number { return clamp(Math.min(this.pot[i], Math.round(this.ovrReal(i))), 1, 100); }

  ovrDe(id: string): number { const i = this.linha(id); return i < 0 ? 50 : this.ovr[i]; }
  potDe(id: string): number { const i = this.linha(id); return i < 0 ? 50 : this.pot[i]; }

  personalidade(i: number): string {
    for (const [t, sinal, lim, texto] of DESCRICAO_PERS) { const v = this.traco(i, t); if (sinal > 0 ? v >= lim : v <= lim) return texto; }
    return PERS_NEUTRA;
  }
  /** Atributos que mais contam na função. */
  importantes(i: number): Set<number> {
    const p = PESOS[this.grupo[i]];
    return new Set([...p.keys()].filter((k) => p[k] > 0).sort((x, y) => p[y] - p[x] || x - y).slice(0, 6));
  }
  /** OVR no fim de cada época. */
  historico(i: number): { ano: number; ovr: number }[] { return this.hist.filter((h) => i < h.v.length && h.v[i] > 0).map((h) => ({ ano: h.ano, ovr: h.v[i] })); }

  // ---------------------------------------------------------------- mudar

  /** Muda de função: recalcula o OVR com os pesos novos, a aptidão e metade do ajuste pessoal. */
  mudarGrupo(i: number, g: GrupoFicha) {
    if (i < 0 || this.grupo[i] === G[g]) return;
    this.grupo[i] = G[g]; this.versao++;
    this.ovr[i] = this.calcular(i);
  }

  /** Editor: atributos, OVR e POT. Mexer no OVR muda o ajuste pessoal, não os atributos; o POT nunca fica abaixo do OVR. */
  editar(i: number, e: { atr?: Partial<Record<AtributoFM, number>>; ovr?: number; pot?: number }) {
    for (const [a, v] of Object.entries(e.atr ?? {})) { const k = i * N_FM + IFM[a as AtributoFM]; this.atr[k] = clamp(Math.round(v!), 1, 20); this.frac[k] = 128; }
    if (e.pot !== undefined) this.pot[i] = clamp(Math.round(e.pot), 1, 100);
    if (e.ovr !== undefined) {
      const alvo = clamp(Math.round(e.ovr), 1, 100);
      this.grupo0[i] = this.grupo[i];
      this.ajuste[i] = Math.round((alvo - this.formula(i, this.grupo[i])) * 10);
      if (this.pot[i] < alvo) this.pot[i] = alvo;
    }
    this.marca[i] |= EDITADO; this.versao++;
    this.ovr[i] = this.calcular(i);
  }

  /** Soma `d` pontos de OVR através dos atributos (com a fracção). Devolve o que conseguiu aplicar. */
  aplicar(i: number, d: number, rng: Rng): number {
    if (!d) return 0;
    this.versao++;
    const g = this.grupo[i], p = PESOS[g], b = FORMULA[GRUPOS_STAFF[g]].b;
    const apt = g === this.grupo0[i] ? 1 : factorAptidao(APT_DO_GRUPO[g] < 0 ? 10 : this.apt[i * N_APT + APT_DO_GRUPO[g]]);
    // Parte de cada atributo: os da função primeiro (pelo peso, com alguma variação); no declínio, a ordem de queda.
    const q = PARTES;
    let maior = 0;
    for (let k = 0; k < N_FM; k++) maior = Math.max(maior, p[k]);
    for (let k = 0; k < N_FM; k++) q[k] = p[k] ? (0.35 + 0.65 * (p[k] / maior)) * (0.6 + 0.8 * rng.next()) * (d < 0 ? CAI[k] : 1) : 0;
    let resta = d / (b * apt);
    for (let volta = 0; volta < 4 && Math.abs(resta) > 0.002; volta++) {
      let s = 0;
      for (let k = 0; k < N_FM; k++) if (q[k]) s += p[k] * q[k];
      if (!s) break;
      const f = resta / s;
      for (let k = 0; k < N_FM; k++) {
        if (!q[k]) continue;
        const antes = this.real(i, k), depois = clamp(antes + f * q[k], 1, 20);
        this.por(i, k, depois);
        resta -= p[k] * (depois - antes);
        if (depois === 1 || depois === 20) q[k] = 0;
      }
    }
    if (d < 0) for (const a of EV.cai_primeiro) { const k = IFM[a]; if (!p[k]) this.por(i, k, clamp(this.real(i, k) + d * EV.declinio_geral, 1, 20)); }
    this.ovr[i] = this.calcular(i);
    return d - resta * b * apt;
  }
  private por(i: number, k: number, v: number) {
    const o = i * N_FM + k, x = clamp(Math.round((v - 0.5) * 256), 128, 20 * 256 - 128) ;
    // x = (atr − 1) × 256 + frac, com o inteiro mais próximo do valor.
    let a = Math.floor(x / 256) + 1, f = x - (a - 1) * 256;
    if (a > 20) { a = 20; f = 128; }
    this.atr[o] = a; this.frac[o] = f;
  }

  /** Factor da personalidade: profissionalismo, ambição e determinação (−1 a +1). */
  caracter(i: number): number { return clamp((this.traco(i, 'professionalism') + this.traco(i, 'ambition') + this.a(i, 'determinacao') - 34) / 18, -1, 1); }

  /**
   * Uma revisão (a parte `parte` da época). Devolve a variação do OVR em pontos (com casas decimais).
   * `fecha`: revisão do fim da época (zera a acumulação e actualiza a má fase).
   */
  rever(i: number, x: ContextoRevisao, parte: number, chave: number | string, fecha: boolean): number {
    const rng = Rng.de(this.sorteio ?? this.semente, 'revisao', this.ids[i], chave), E = EV;
    const [, lo, hi] = E.idade.find(([m]) => x.idade <= m)!;
    const ritmo = E.ritmo[0] + ((E.ritmo[1] - E.ritmo[0]) * this.ritmo[i]) / 255, car = this.caracter(i) * E.personalidade;
    const antes = this.ovrReal(i);
    let base = lo + (hi - lo) * rng.next();
    if (base > 0) base *= ritmo * clamp((this.pot[i] - antes) / E.margem.escala, 0, E.margem.maximo) * (1 + car) * (1 + clamp(x.ambiente, 0, E.ambiente.maximo));
    else base *= ritmo * (1 - car);
    const R = E.resultados;
    let d = base + (x.treinador ? R.treinador : R.staff) * clamp(x.desempenho / R.escala, -1, 1);
    // Sem trabalho há muito tempo.
    if (!x.empregado) for (const [meses, perda] of E.desemprego) if (this.desemprego[i] > meses) { d += perda; break; }
    // Má fase do treinador: soma-se nas épocas muito abaixo do esperado; passa com resultados normais (até aos 62 recupera).
    if (x.treinador) {
      const M = E.ma_fase;
      if (fecha) {
        if (x.empregado && x.desempenho <= M.desempenho) this.maFase[i] = Math.min(10 * M.maximo, this.maFase[i] + 10);
        else if (this.maFase[i] > 0) { this.maFase[i] = Math.max(0, this.maFase[i] - 10); if (x.empregado && x.idade <= M.idade_recupera && x.desempenho > 0) d += M.recupera; }
      }
      if (this.maFase[i] > 10) d += (M.por_epoca * (this.maFase[i] - 10)) / 10;
    }
    const excepcional = Rng.de(this.sorteio ?? this.semente, 'excepcional', this.ids[i], typeof chave === 'number' ? Math.floor(chave) : chave).next() < E.excepcional;
    const lim = excepcional ? E.limite_excepcional : E.limite, ja = this.deltaEpoca[i] / 10;
    d = clamp(d * parte * (excepcional ? 1.5 : 1), -lim - ja, lim - ja);
    if (d > 0) d = Math.min(d, Math.max(0, this.pot[i] + 0.4 - antes));
    this.aplicar(i, d, rng);
    // Mais tempo no cargo, mais aptidão.
    if (fecha && x.empregado) { const ap = APT_DO_GRUPO[this.grupo[i]]; if (ap >= 0) { const k = i * N_APT + ap; this.apt[k] = Math.min(20, this.apt[k] + MC.sobe_epoca); this.ovr[i] = this.calcular(i); } }
    const feito = this.ovrReal(i) - antes;
    this.delta[i] = clamp(Math.round(feito * 10), -120, 120);
    this.deltaEpoca[i] = fecha ? 0 : clamp(Math.round((ja + feito) * 10), -120, 120);
    return feito;
  }

  /** Fim da época: o OVR de todos fica no gráfico. */
  registar(ano: number) {
    const v = this.ovr.slice(0, this.ids.length);
    for (let i = 0; i < v.length; i++) if (!this.ids[i]) v[i] = 0;
    const h = this.hist.find((x) => x.ano === ano);
    if (h) h.v = v; else this.hist.push({ ano, v });
  }

  /** Deixa a profissão antes da reforma (quadro alargado e livres)? */
  deixa(i: number, idade: number, rng: Rng): boolean {
    const S = NV.sai;
    return idade >= S.idade && rng.next() < S.prob * Math.exp(S.por_ovr * (S.ovr - this.ovr[i]));
  }

  /** Há muito sem clube: deixa a profissão este ano? */
  desiste(id: string, dia: number): boolean {
    const i = this.linha(id), S = NV.sem_clube;
    return i >= 0 && this.desemprego[i] > S.meses && Rng.de(this.sorteio ?? this.semente, 'sem-clube', id, dia).next() < S.prob;
  }

  bytes(): number { return this.grupo.length * (2 * N_FM + N_PERS + N_APT + COLUNAS_U8.length + 8) + this.hist.reduce((s, h) => s + h.v.length, 0); }
}
export const NUM_GRUPOS = NG;
export { G as INDICE_GRUPO };
