// Renegociação de dívidas (Prompt 12, Bloco 2). Princípio: prestação menor = juro maior e total a pagar maior.
// Funções puras: termos de uma proposta, formas de chegar a uma redução, aceitação (0–100) e resposta do credor.
// A fila das propostas pendentes (resposta em 3–21 dias) vive em Renegociacoes. Determinístico pela semente.
import { Rng } from '../core/rng.ts';
import { DEF_CREDOR, RENEGOCIACAO as R, PROGRAMA_FISCO as PF, EFEITO_DIRECTOR, CONTACTOS_DIRECTOR, type Credor } from '../config/dividas.ts';
import { prestacao, finalPara, totalAPagar, type ContratoDivida, type Garantia } from './dividas.ts';

export interface Proposta {
  /** Redução pretendida da prestação face à actual (0,05–0,40). No modo "final" é ignorada. */
  reducao: number;
  /** Novo prazo (meses que faltam depois do acordo). */
  meses: number;
  entrada: number;
  garantias: Garantia[];
  /** Meses só com juros, no início. */
  carencia: number;
  /** "final": renegociar o pagamento final (últimos 12 meses), espalhando-o por um novo prazo. */
  modo?: 'normal' | 'final';
  /** Ajuste de juro exigido numa contraproposta (relativo; 0 se não houver). */
  juroExtra?: number;
}

/** Contexto do clube no momento da proposta. */
export interface ContextoReneg {
  /** Saúde financeira: 0 saudável, 1 apertado, 2 crise. */
  saude: number;
  /** Avisos de caixa/atrasos recentes (histórico de pagamento do clube). */
  avisos: number;
  /** Reputação do gestor (0–100; 50 neutra). */
  reputacaoGestor: number;
  /** Director Financeiro: nível (1–20) e contactos no tipo deste credor (1–20); null = sem director. */
  director: { nivel: number; contactos: number; negociacao?: number; contactosTipo?: TipoContacto } | null;
  /** Programa de regularização do fisco aberto no país. */
  programaFisco: boolean;
}

/** Tipos de contactos do Director Financeiro e o tipo de cada credor (o dono não conta). */
export type TipoContacto = 'banca' | 'estado' | 'laboral' | 'futebol';
export const TIPO_CREDOR: Record<Credor, TipoContacto | null> = { dono: null, banco: 'banca', fisco: 'estado', camara: 'estado', laboral: 'laboral', clubes: 'futebol' };

export interface Termos {
  prestacao: number;
  juro: number;
  meses: number;
  entrada: number;
  final: number;
  carencia: number;
  total: number;
  /** A nova prestação não cobre os juros do primeiro mês: a diferença acumula e entra no pagamento final. */
  naoCobreJuros: boolean;
  /** Redução efectiva face à prestação actual. */
  reducao: number;
  /** Motivo pelo qual a proposta é impossível ("" se possível). */
  impossivel: string;
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export function efeitoDirector(nivel: number | null) {
  if (nivel === null || nivel <= 0) return EFEITO_DIRECTOR[0];
  return EFEITO_DIRECTOR.find((e) => nivel <= e.ate) ?? EFEITO_DIRECTOR[EFEITO_DIRECTOR.length - 1];
}

export const prazoMaximo = (cr: Credor, ctx: Pick<ContextoReneg, 'programaFisco'>) => (cr === 'fisco' && ctx.programaFisco ? PF.prazo_max : DEF_CREDOR[cr].prazo_max);

/** Juro mensal do novo acordo: agrava-se com a redução, os meses acrescentados, o risco e as renegociações anteriores. */
export function juroNovo(k: ContratoDivida, reducao: number, meses: number, ctx: ContextoReneg, juroExtra = 0): number {
  const anos = Math.max(0, meses - k.meses) / 12;
  const agrav = R.agrav_reducao * reducao + R.agrav_ano * anos + R.agrav_saude[clamp(Math.round(ctx.saude), 0, 2)] + R.agrav_reneg * k.renegociacoes;
  // O director só mexe no acréscimo da renegociação (não no juro base).
  const fd = 1 + efeitoDirector(ctx.director?.nivel ?? null).agrav;
  return k.juro * (1 + agrav * fd + juroExtra);
}

/** Prestação mínima permitida: nunca abaixo de 60 % da original. */
export const pisoPrestacao = (k: ContratoDivida) => R.piso_original * k.prestOriginal;

/** Termos de uma proposta (a prestação alvo, o juro novo e como fecha: prazo, entrada e pagamento final). */
export function termos(k: ContratoDivida, p: Proposta, ctx: ContextoReneg): Termos {
  const nMax = prazoMaximo(k.credor, ctx);
  const carencia = clamp(Math.round(p.carencia), 0, R.carencia_max);
  let n = clamp(Math.round(p.meses), carencia + 1, nMax);
  const entrada = clamp(p.entrada, 0, k.capital);
  const C = k.capital - entrada;
  const fora = (msg: string): Termos => ({ prestacao: k.prestacao, juro: k.juro, meses: k.meses, entrada: 0, final: k.final, carencia: 0, total: totalAPagar(k), naoCobreJuros: false, reducao: 0, impossivel: msg });
  if (p.modo === 'final') {
    // O pagamento final espalhado por um novo prazo: prestações constantes sem final.
    if (!(k.final > 0) || k.meses > R.final_meses) return fora(`o pagamento final só se renegocia nos últimos ${R.final_meses} meses`);
    const i = juroNovo(k, 0, n, ctx, p.juroExtra);
    const P = prestacao(C, i, n - carencia);
    return { prestacao: P, juro: i, meses: n, entrada, final: 0, carencia, total: entrada + carencia * C * i + P * (n - carencia), naoCobreJuros: false, reducao: 1 - P / Math.max(1e-9, k.prestacao), impossivel: '' };
  }
  const red = clamp(p.reducao, 0, R.reducao_max);
  const alvo = k.prestacao * (1 - red);
  if (alvo < pisoPrestacao(k) - 1e-6) return fora(`a prestação não pode descer abaixo de ${Math.round(100 * R.piso_original)}% da original`);
  let i = juroNovo(k, red, n, ctx, p.juroExtra);
  let P = alvo, B = finalPara(C, i, n - carencia, P);
  if (B <= 1) {
    // Paga-se sem pagamento final: o prazo mais curto em que a prestação fica abaixo do alvo.
    let m = 1;
    while (m < n - carencia && prestacao(C, i, m) > alvo) m++;
    n = m + carencia;
    i = juroNovo(k, red, n, ctx, p.juroExtra);
    P = prestacao(C, i, m); B = 0;
  }
  const total = entrada + carencia * C * i + P * (n - carencia) + B;
  return { prestacao: P, juro: i, meses: n, entrada, final: B, carencia, total, naoCobreJuros: P < C * i, reducao: 1 - P / Math.max(1e-9, k.prestacao), impossivel: '' };
}

/** Formas de chegar a uma redução: só prazo, prazo máximo + entrada, prazo máximo + pagamento final, e entrada parcial + final. */
export function formasDeReduzir(k: ContratoDivida, reducao: number, ctx: ContextoReneg, caixa: number): { nome: string; proposta: Proposta; termos: Termos; viavel: boolean; nota: string }[] {
  const nMax = prazoMaximo(k.credor, ctx);
  const base: Proposta = { reducao, meses: nMax, entrada: 0, garantias: [], carencia: 0 };
  const out: ReturnType<typeof formasDeReduzir> = [];
  // 1. Só prazo: o prazo mais curto que chega lá sem entrada nem pagamento final.
  let soPrazo: Termos | null = null;
  for (let n = Math.max(k.meses, 2); n <= nMax; n++) {
    const t = termos(k, { ...base, meses: n }, ctx);
    if (t.impossivel) break;
    if (t.final <= 1) { soPrazo = t; out.push({ nome: 'Mais prazo', proposta: { ...base, meses: t.meses }, termos: t, viavel: true, nota: '' }); break; }
  }
  if (!soPrazo) {
    const t0 = termos(k, base, ctx);
    if (t0.impossivel) return [{ nome: 'Impossível', proposta: base, termos: t0, viavel: false, nota: t0.impossivel }];
    // 2. Prazo máximo + entrada: a entrada que fecha a conta sem pagamento final.
    const i = t0.juro, alvo = k.prestacao * (1 - reducao);
    const E = Math.max(0, k.capital - (alvo * (1 - Math.pow(1 + i, -nMax))) / Math.max(1e-12, i));
    const tE = termos(k, { ...base, entrada: E }, ctx);
    out.push({ nome: 'Com entrada', proposta: { ...base, entrada: E }, termos: tE, viavel: E <= caixa, nota: E > caixa ? `faltam ${Math.round(E - caixa)} € de caixa` : '' });
    // 3. Prazo máximo + pagamento final, sem entrada.
    out.push({ nome: 'Com pagamento final', proposta: base, termos: t0, viavel: true, nota: t0.naoCobreJuros ? 'a prestação não cobre os juros: a diferença acumula e entra no pagamento final' : '' });
    // 4. Metade da entrada (se houver caixa) + pagamento final menor.
    const meia = Math.min(E / 2, Math.max(0, caixa));
    if (meia > 0.01 * k.capital) {
      const tM = termos(k, { ...base, entrada: meia }, ctx);
      out.push({ nome: 'Entrada parcial + pagamento final', proposta: { ...base, entrada: meia }, termos: tM, viavel: true, nota: tM.naoCobreJuros ? 'a prestação não cobre os juros: a diferença acumula e entra no pagamento final' : '' });
    }
  }
  return out;
}

/** Penalização pela redução pedida: cresce mais depressa acima de 20 %. */
export function penalizacaoReducao(r: number): number {
  const x = 100 * Math.max(0, r), j = 100 * R.reducao_joelho;
  return x <= j ? R.pen_reducao * x : R.pen_reducao * j + R.pen_reducao_acima * (x - j);
}

/** Aceitação (0–100) e a contribuição de cada parcela (para o conselho e para o motivo de uma recusa). */
export function aceitacao(k: ContratoDivida, p: Proposta, t: Termos, ctx: ContextoReneg): { valor: number; parcelas: Record<string, number> } {
  const d = DEF_CREDOR[k.credor];
  const ef = efeitoDirector(ctx.director?.nivel ?? null);
  const base = k.credor === 'fisco' && ctx.programaFisco ? PF.base : d.base;
  // Contactos fortes no tipo deste credor (até +5); Negociação acima/abaixo do nível do director mexe um pouco.
  const dir = ctx.director, tipo = TIPO_CREDOR[k.credor];
  const contactos = dir && tipo && (!dir.contactosTipo || dir.contactosTipo === tipo) ? clamp(CONTACTOS_DIRECTOR.por_ponto * (dir.contactos - 10), 0, CONTACTOS_DIRECTOR.max) : 0;
  const negociacao = dir?.negociacao !== undefined ? CONTACTOS_DIRECTOR.negociacao * (dir.negociacao - dir.nivel) : 0;
  const parcelas: Record<string, number> = {
    base,
    saude: d.saude[clamp(Math.round(ctx.saude), 0, 2)],
    historico: -R.historico_aviso * ctx.avisos,
    entrada: Math.min(R.entrada_max, (R.entrada_por_10 * t.entrada) / Math.max(1, 0.1 * k.capital)),
    garantias: p.garantias.reduce((s, g) => s + (R.garantias[g] ?? 0), 0),
    relacao: R.relacao * (k.relacao - 10),
    reputacao: R.reputacao_gestor * (ctx.reputacaoGestor - 50),
    director: ef.aceitacao + contactos + negociacao,
    reducao: p.modo === 'final' ? 0 : -d.dificuldade * penalizacaoReducao(p.reducao),
    prazo: -R.pen_mes * Math.max(0, t.meses - k.meses),
    renegociacoes: -R.pen_reneg * k.renegociacoes,
    atrasos: -R.pen_atraso * Math.min(6, k.atrasos),
  };
  const v = Object.values(parcelas).reduce((s, x) => s + x, 0);
  const max = k.credor === 'fisco' && !ctx.programaFisco ? PF.max_fora : R.aceitacao_max;
  return { valor: clamp(v, 0, max), parcelas };
}

const MOTIVOS: Record<string, string> = {
  saude: 'a saúde financeira do clube', historico: 'o histórico de atrasos do clube', reducao: 'a redução pedida é grande demais',
  prazo: 'o prazo pedido é longo demais', renegociacoes: 'já houve renegociações a mais', atrasos: 'há prestações em atraso neste contrato',
  base: 'este credor quase não renegoceia', relacao: 'a relação com o credor', reputacao: 'a reputação do gestor',
};

export type Resposta =
  | { tipo: 'aceita'; termos: Termos }
  | { tipo: 'recusa'; motivo: string }
  | { tipo: 'contraproposta'; proposta: Proposta; termos: Termos; motivo: string };

/**
 * Resposta do credor: aceita com probabilidade = aceitação (com uma pequena variação pela semente). Uma recusa com
 * aceitação acima do limiar do credor (e rondas por gastar) vem com contraproposta: redução menor, juro maior e
 * entrada ou garantia exigida.
 */
export function responder(k: ContratoDivida, p: Proposta, ctx: ContextoReneg, rng: Rng, ronda = 1): Resposta {
  const t = termos(k, p, ctx);
  if (t.impossivel) return { tipo: 'recusa', motivo: t.impossivel };
  const a = aceitacao(k, p, t, ctx);
  const v = clamp(a.valor + (2 * rng.next() - 1) * R.ruido, 0, R.aceitacao_max);
  if (rng.next() * 100 < v) return { tipo: 'aceita', termos: t };
  const pior = Object.entries(a.parcelas).filter(([n]) => n !== 'base' || k.credor === 'fisco').sort((x, y) => x[1] - y[1])[0];
  const motivo = pior && pior[1] < 0 ? MOTIVOS[pior[0]] ?? 'condições insuficientes' : MOTIVOS.base;
  if (ronda < R.rondas && a.valor >= DEF_CREDOR[k.credor].limiar_contra && p.modo !== 'final') {
    const reducao = Math.max(R.reducao_min, Math.round(100 * p.reducao * R.contra_reducao) / 100);
    const garantias = p.garantias.length ? p.garantias : k.credor === 'banco' ? (['tv'] as Garantia[]) : [];
    const entrada = garantias.length ? p.entrada : Math.max(p.entrada, R.contra_entrada * k.capital);
    const cp: Proposta = { ...p, reducao, entrada, garantias, juroExtra: (p.juroExtra ?? 0) + R.contra_juro };
    const tc = termos(k, cp, ctx);
    if (!tc.impossivel && reducao < p.reducao) return { tipo: 'contraproposta', proposta: cp, termos: tc, motivo };
  }
  return { tipo: 'recusa', motivo };
}

/** Dias até à resposta (mais rápida com um bom director). */
export function diasResposta(cr: Credor, nivelDirector: number | null, rng: Rng): number {
  const [a, b] = DEF_CREDOR[cr].resposta;
  return Math.max(1, Math.round(rng.int(a, b) * efeitoDirector(nivelDirector).rapidez));
}

/** Aplica um acordo ao contrato (a entrada sai da caixa e abate ao capital). */
export function aplicarAcordo(k: ContratoDivida, t: Termos, p: Proposta, dia: number) {
  k.capital = Math.max(0, k.capital - t.entrada);
  k.juro = t.juro; k.meses = t.meses; k.prestacao = t.prestacao; k.final = t.final; k.carencia = t.carencia;
  for (const g of p.garantias) if (!k.garantias.includes(g)) k.garantias.push(g);
  k.renegociacoes++; k.ultimaReneg = dia; k.esperaAte = dia + R.espera_acordo; k.atrasos = 0;
}

/** Pode pedir-se uma renegociação deste contrato neste dia? ("" = sim; senão o motivo). */
export function podeRenegociar(k: ContratoDivida, dia: number): string {
  if (k.meses <= 1) return 'contrato no fim';
  if (dia < k.esperaAte) return k.caducou ? 'acordo falhado: sem renegociações durante 2 épocas' : k.ultimaReneg && dia - k.ultimaReneg < R.espera_acordo ? 'acordo recente: espera de 12 meses' : 'recusa recente: espera de 90 dias';
  return '';
}

/** Comparação antes/depois para o ecrã: prestação, juro, total, meses, pagamento final e diferença no total. */
export function comparar(k: ContratoDivida, t: Termos) {
  const antes = { prestacao: k.prestacao, juro: k.juro, total: totalAPagar(k), meses: k.meses, final: k.final };
  const depois = { prestacao: t.prestacao, juro: t.juro, total: t.total, meses: t.meses, final: t.final };
  return { antes, depois, diferenca: depois.total - antes.total };
}
