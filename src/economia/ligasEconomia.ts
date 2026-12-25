// Prompt 20, Bloco 2: economia das ligas (TV, contratos por ciclos, pára-quedas, ajuste salarial). Funções puras e
// determinísticas; os números estão em src/config/ligas_economia.json e ajuste_salarial.json (só euros).
import LIGAS_JSON from '../config/ligas_economia.json';
import AJUSTE_JSON from '../config/ajuste_salarial.json';

export type TipoComponente = 'igual' | 'posicao' | 'facility' | 'historico' | 'audiencia' | 'social' | 'vitorias' | 'top_n' | 'jovens' | 'interesse';
export interface Componente {
  tipo: TipoComponente; peso: number; razao?: number; n?: number;
  /** Inclinação (25/12/2026): os pesos elevados a isto (audiência e social: 2 por defeito; posição e histórico: 1). Quem tem
   *  muito mais audiência recebe muito mais, como na realidade; as chaves (percentagens) ficam iguais. */
  expoente?: number;
}
export interface Contrato { duracao_anos: 3 | 5 | number; proxima_renegociacao: number; variacao_min: number; variacao_max: number; forcar_variacao: number | null; pote_seguinte_eur?: number }
export interface Paraquedas {
  tipo: 'pct_base' | 'valor' | 'pool' | 'italia' | 'pct_quota_max' | 'pct_pote' | 'nenhum' | 'generico';
  base_eur?: number; pct?: number | number[]; anos_se_uma_epoca?: number; valor_eur?: number[]; pote_eur?: number; min_eur?: number; max_eur?: number;
  max_eur_quota?: number; anos?: number; segundo?: number; lega_b_pct?: number; pago_em?: string; nota?: string;
}
export interface Bloco { nome: string; clubes: number; pote_eur: number; componentes: Componente[] }
export interface LigaEconomia {
  pote_tv_eur: number; receita_media_eur: number; contrato?: Contrato; contrato_de?: string; componentes: Componente[]; blocos?: Bloco[];
  paraquedas?: Paraquedas; bonus_subida_eur?: { campeao: number; outros: number }; tecto_razao?: number; apoio_por_clube_eur?: number;
  centralizacao?: { ano_centralizacao: number; modo: string }; confianca: string; fonte: string; ano: number;
  /** Prompt 22: adeptos, ocupação, sócios e camisolas da liga. */
  economia_v22?: Economia22Liga;
}

/** Prompt 22, Blocos 5, 6 e 9: parâmetros da liga (o país macro dá o PIB, o crescimento e a inflação). */
export interface Economia22Liga {
  pais_macro: string; ocupacao_media_alvo: number; publico_medio_alvo: number; elasticidade_preco: number; frac_socios: number;
  preco_camisola_lista_eur: number; unidades_topo: number; unidades_meio: number; unidades_cauda: number; royalty_pct: number;
  peso_sector: Record<string, number>; confianca: string;
}
/** Prompt 22, Bloco 2: economia de cada país (FMI). Percentagens. */
export interface Macro22 { pib_pc_eur: number; cresc_real_2026: number; cresc_real_27_30: number; infl_local: number[]; infl_efetiva: number[]; confianca: string }

export const LIGAS_ECONOMIA = (LIGAS_JSON as unknown as { ligas: Record<string, LigaEconomia> }).ligas;
export const MACRO_22 = Object.fromEntries(Object.entries((LIGAS_JSON as unknown as { macro_v22: Record<string, Macro22 | string> }).macro_v22).filter(([k]) => !k.startsWith('_'))) as Record<string, Macro22>;
export const AJUSTE_SALARIAL = AJUSTE_JSON as { factores: Record<string, { desce: number; sobe: number }>; arredondar_eur: number; moral: { descida_colectiva: number; descida_vontade_sair_top: number; top_n: number; subida_colectiva: number } };

/** Componentes pagos ao longo da época (não dependem da classificação da época); os restantes pagam-se no fim. */
export const COMPONENTES_FIXOS = new Set<TipoComponente>(['igual', 'facility', 'historico', 'audiencia', 'social', 'jovens', 'interesse']);

/** Um clube na distribuição. audiencia: reputação/fama (0–100); historico: pontuação histórica (maior = melhor). */
export interface EntradaDistribuicao { clube: number; posicao: number; audiencia: number; historico: number; pontos: number; vitorias: number; empates: number; jovens: number }

const linear = (rank: number, n: number, razao: number) => 1 + ((razao - 1) * (n - rank)) / Math.max(1, n - 1);

function rankPor(es: EntradaDistribuicao[], k: (e: EntradaDistribuicao) => number): Map<number, number> {
  const o = [...es].sort((a, b) => k(b) - k(a) || a.clube - b.clube);
  return new Map(o.map((e, i) => [e.clube, i + 1]));
}

function pesosComponente(c: Componente, es: EntradaDistribuicao[]): number[] {
  const n = es.length;
  switch (c.tipo) {
    case 'igual': return es.map(() => 1);
    case 'posicao': { const pos = rankPor(es, (e) => -e.posicao); return es.map((e) => linear(pos.get(e.clube)!, n, c.razao ?? 4) ** (c.expoente ?? 1)); }
    case 'historico': { const r = rankPor(es, (e) => e.historico); return es.map((e) => linear(r.get(e.clube)!, n, c.razao ?? 3) ** (c.expoente ?? 1)); }
    case 'facility': { const r = rankPor(es, (e) => e.audiencia); return es.map((e) => linear(r.get(e.clube)!, n, c.razao ?? 2.8)); }
    case 'audiencia': case 'social': case 'interesse': return es.map((e) => Math.max(1, e.audiencia) ** (c.expoente ?? 2));
    case 'vitorias': { const w = es.map((e) => 3 * e.vitorias + e.empates); return w.some((x) => x > 0) ? w : es.map(() => 1); }
    case 'top_n': { const pos = rankPor(es, (e) => -e.posicao); return es.map((e) => (pos.get(e.clube)! <= (c.n ?? 6) ? 1 : 0)); }
    case 'jovens': { const w = es.map((e) => Math.max(0, e.jovens)); return w.some((x) => x > 0) ? w : es.map(() => 1); }
  }
}

/** Repartição de um pote por componentes; devolve o valor por clube (pela ordem das entradas) e o detalhe por tipo. */
function repartir(pote: number, comps: Componente[], es: EntradaDistribuicao[], filtro?: Set<TipoComponente>): { total: number[]; porTipo: Record<string, number[]> } {
  const total = es.map(() => 0), porTipo: Record<string, number[]> = {};
  const somaPesos = comps.reduce((a, c) => a + c.peso, 0) || 1;
  for (const c of comps) {
    if (filtro && !filtro.has(c.tipo)) continue;
    const w = pesosComponente(c, es);
    const sw = w.reduce((a, b) => a + b, 0) || 1;
    const parte = (pote * c.peso) / somaPesos;
    const v = w.map((x) => (parte * x) / sw);
    porTipo[c.tipo] = (porTipo[c.tipo] ?? es.map(() => 0)).map((y, i) => y + v[i]);
    v.forEach((x, i) => (total[i] += x));
  }
  return { total, porTipo };
}

/** Comprime à volta da média (soma constante) para que máx/mín ≤ tecto (LaLiga 3,5). */
export function aplicarTecto(v: number[], tecto: number): number[] {
  if (v.length < 2) return v;
  const max = Math.max(...v), min = Math.min(...v);
  if (min > 0 && max / min <= tecto) return v;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const k = (m * (tecto - 1)) / (max - m - tecto * (min - m));
  return v.map((x) => m + k * (x - m));
}

/**
 * Distribuição da TV de uma liga (Bloco 2.13): pura e determinística. A soma é sempre o pote.
 * `filtro` limita aos componentes dados (ex.: só os fixos, pagos durante a época); o tecto só se aplica sem filtro.
 */
export function calcularDistribuicao(liga: LigaEconomia, es: EntradaDistribuicao[], pote = liga.pote_tv_eur, filtro?: Set<TipoComponente>): { total: number[]; porTipo: Record<string, number[]> } {
  if (!es.length || pote <= 0) return { total: es.map(() => 0), porTipo: {} };
  let r: { total: number[]; porTipo: Record<string, number[]> };
  if (liga.blocos?.length) {
    // Blocos (Brasil: Libra e LFU): os maiores por audiência no 1.º bloco; o último fica com o resto dos clubes.
    const somaBlocos = liga.blocos.reduce((a, b) => a + b.pote_eur, 0);
    const ordem = [...es].sort((a, b) => b.audiencia - a.audiencia || a.clube - b.clube);
    const idx = new Map(es.map((e, i) => [e.clube, i]));
    r = { total: es.map(() => 0), porTipo: {} };
    let k = 0;
    liga.blocos.forEach((b, bi) => {
      const membros = bi === liga.blocos!.length - 1 ? ordem.slice(k) : ordem.slice(k, k + b.clubes);
      k += membros.length;
      const sub = repartir((pote * b.pote_eur) / somaBlocos, b.componentes, membros, filtro);
      membros.forEach((m, i) => {
        const g = idx.get(m.clube)!;
        r.total[g] += sub.total[i];
        for (const [t, v] of Object.entries(sub.porTipo)) { r.porTipo[t] ??= es.map(() => 0); r.porTipo[t][g] += v[i]; }
      });
    });
  } else r = repartir(pote, liga.componentes, es, filtro);
  if (!filtro && liga.tecto_razao) r.total = aplicarTecto(r.total, liga.tecto_razao);
  return r;
}

/** Fracção do pote que é paga durante a época (componentes fixos). */
export function fraccaoFixa(liga: LigaEconomia): number {
  const comps = liga.blocos?.length ? liga.blocos.flatMap((b) => b.componentes.map((c) => ({ ...c, peso: (c.peso * b.pote_eur) / liga.blocos!.reduce((a, x) => a + x.pote_eur, 0) }))) : liga.componentes;
  const s = comps.reduce((a, c) => a + c.peso, 0) || 1;
  return comps.filter((c) => COMPONENTES_FIXOS.has(c.tipo)).reduce((a, c) => a + c.peso, 0) / s;
}

// ---------------------------------------------------------------- contratos por ciclos (Bloco 2.16)

export interface Renegociacao { novoPote: number; variacao: number; proxima: number; forcado: boolean }

/** p_subida = clamp(0,5 + 0,25 × força, 0,25, 0,75); força ∈ [−1, 1]. */
export function probSubida(forca: number): number {
  return Math.min(0.75, Math.max(0.25, 0.5 + 0.25 * Math.max(-1, Math.min(1, forca))));
}

/** Renegociação de um contrato no fim do ciclo: variação ±[10%, 20%] sorteada (ou forçada / valor já conhecido). */
export function renegociarContrato(c: Contrato, pote: number, ano: number, sorteio: () => number, forca: number, primeira: boolean): Renegociacao {
  const proxima = ano + c.duracao_anos;
  if (c.forcar_variacao !== null && c.forcar_variacao !== undefined) return { novoPote: pote * (1 + c.forcar_variacao), variacao: c.forcar_variacao, proxima, forcado: true };
  if (primeira && c.pote_seguinte_eur) { const v = c.pote_seguinte_eur / pote - 1; return { novoPote: c.pote_seguinte_eur, variacao: v, proxima, forcado: true }; }
  const v = c.variacao_min + sorteio() * (c.variacao_max - c.variacao_min);
  const sinal = sorteio() < probSubida(forca) ? 1 : -1;
  return { novoPote: pote * (1 + sinal * v), variacao: sinal * v, proxima, forcado: false };
}

// ---------------------------------------------------------------- pára-quedas (Bloco 2.14)

export interface ContextoDescida {
  /** Quota de TV do clube na época anterior (na divisão de onde desce). */
  quotaAnterior: number;
  /** Pote actual da liga de onde desce e multiplicador do contrato (para escalar valores fixos). */
  poteLiga: number;
  multContrato: number;
  /** Quotas médias por clube da divisão de cima e da de baixo (defeito genérico). */
  mediaQuotaCima: number;
  mediaQuotaBaixo: number;
  /** Épocas na divisão de cima nas últimas 4 (incluindo a que acabou), e se só esteve uma época antes de descer. */
  epocasUltimas3: number;
  epocasUltimas4: number;
  umaEpoca: boolean;
}

/** Valores anuais do pára-quedas de um clube descido (o 1.º elemento paga-se na época seguinte). */
export function paraquedasDescida(p: Paraquedas | undefined, ctx: ContextoDescida): number[] {
  const t = p?.tipo ?? 'generico';
  switch (t) {
    case 'nenhum': return [];
    case 'pct_base': {
      const pct = (p!.pct as number[]) ?? [];
      const base = (p!.base_eur ?? 0) * ctx.multContrato;
      const v = pct.map((x) => x * base);
      return ctx.umaEpoca && p!.anos_se_uma_epoca ? v.slice(0, p!.anos_se_uma_epoca) : v;
    }
    case 'valor': return (p!.valor_eur ?? []).map((x) => x * ctx.multContrato);
    case 'italia': {
      const [a, b, c] = (p!.valor_eur ?? [10e6, 15e6, 25e6]).map((x) => x * ctx.multContrato);
      return [ctx.epocasUltimas4 >= 3 ? c : ctx.epocasUltimas3 >= 2 ? b : a];
    }
    case 'pct_quota_max': {
      const v1 = Math.min((p!.pct as number) * ctx.quotaAnterior, (p!.max_eur ?? Infinity) * ctx.multContrato);
      return (p!.anos ?? 2) >= 2 ? [v1, v1 * (p!.segundo ?? 0.5)] : [v1];
    }
    case 'pct_pote': return [(p!.pct as number) * ctx.poteLiga];
    case 'pool': return []; // repartido entre os descidos por poolParaquedas
    default: { const v1 = Math.max(0, 0.25 * (ctx.mediaQuotaCima - ctx.mediaQuotaBaixo)); return v1 > 0 ? [v1, 0.5 * v1] : []; }
  }
}

/** Fundo de descida (Espanha): pote repartido em proporção da quota anterior, com mínimo e máximo; soma = pote. */
export function poolParaquedas(pote: number, min: number, max: number, quotas: number[]): number[] {
  const n = quotas.length;
  if (!n) return [];
  if (n * min >= pote) return quotas.map(() => pote / n);
  if (n * max <= pote) return quotas.map(() => max);
  const v = quotas.map(() => 0), fixo = quotas.map(() => false);
  for (let it = 0; it < n + 1; it++) {
    const livre = pote - v.reduce((a, x, i) => a + (fixo[i] ? x : 0), 0);
    const sq = quotas.reduce((a, q, i) => a + (fixo[i] ? 0 : Math.max(1, q)), 0);
    let mudou = false;
    quotas.forEach((q, i) => { if (!fixo[i]) v[i] = (livre * Math.max(1, q)) / sq; });
    quotas.forEach((_, i) => {
      if (fixo[i]) return;
      if (v[i] > max) { v[i] = max; fixo[i] = true; mudou = true; } else if (v[i] < min) { v[i] = min; fixo[i] = true; mudou = true; }
    });
    if (!mudou) break;
  }
  return v;
}

// ---------------------------------------------------------------- ajuste salarial ao mudar de divisão (Bloco 2.15)

/** Factor dos salários de quem passa do nível `de` para o nível `para` (1 = 1.ª divisão). Igual em todos os países. */
export function factorAjusteSalarial(de: number, para: number): number {
  if (de === para || de < 1 || para < 1) return 1;
  let f = 1;
  const desce = para > de;
  for (let n = Math.min(de, para); n < Math.max(de, para); n++) {
    const k = AJUSTE_SALARIAL.factores[`${n}-${n + 1}`];
    if (k) f *= desce ? k.desce : k.sobe;
  }
  return f;
}

export function arredondarSalario(v: number): number {
  const a = AJUSTE_SALARIAL.arredondar_eur;
  return Math.max(a, Math.round(v / a) * a);
}
