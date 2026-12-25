// Prompt 24, Passo A (puro): classe nacional anual de 15–16 anos por país — universo (Poisson sobre a bolsa de
// futebolistas), factor de geração (AR(1) por país), potencial (PA, 30–99) de cauda pesada ancorado na qualidade juvenil
// do país; proximidade entre países (captação) e a conversão do PA do modelo para a escala de potencial do jogo.
import type { Rng } from '../core/rng.ts';
import J from '../config/juventude/juventude.json';
import H from '../config/juventude/heranca.json';
import DADOS from '../config/juventude/dados.json';

export const CFG = J;
export const HERANCA = H;
const C = J.classe, P = J.classe.pa;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

export interface PaisJuv {
  codigo: string; nome: string; nomeCsv: string; conf: string; sub: string; idiomas: string[];
  coorte: number; cultura: number; qualidade: number; bolsa: number; ranking: number | null; confianca: string; gerado: boolean;
}
export interface EdicaoPais { cultura?: number; qualidade?: number; coorte?: number }

/** Bolsa de futebolistas de 16 anos pela coorte e pela cultura (a relação do ficheiro: 0,08% × cultura² da coorte). */
export const bolsaDe = (coorte: number, cultura: number) => Math.round(coorte * 0.0008 * cultura * cultura);

const CONF_CSV: Record<string, string> = { CONMEBOL: 'CONMEBOL', UEFA: 'UEFA', CAF: 'CAF', AFC: 'AFC', CONCACAF: 'CONCACAF', OFC: 'OFC' };

/** Tabela dos países: os 216 do índice, mais os países do jogo que lá não estão (linha "gerada" pelos defaults da
 *  confederação), com as edições do utilizador por cima. */
export function tabelaPaises(doJogo: Iterable<[string, string]>, edicoes?: Map<string, EdicaoPais>): Map<string, PaisJuv> {
  const meta = new Map(DADOS.paises.map((p) => [p.pais, p]));
  const t = new Map<string, PaisJuv>();
  for (const r of DADOS.indice) {
    const m = meta.get(r.pais)!;
    t.set(m.codigo, {
      codigo: m.codigo, nome: m.nome_pt, nomeCsv: r.pais, conf: CONF_CSV[r.confederacao] ?? r.confederacao, sub: m.subregiao, idiomas: m.idiomas.split('|'),
      coorte: Number(r.coorte_anual_rapazes_16), cultura: Number(r.cultura_futebol_1a10), qualidade: Number(r.qualidade_juvenil_0a100),
      bolsa: Number(r.bolsa_futebolistas_16), ranking: r.ranking_fifa_dez2026 ? Number(r.ranking_fifa_dez2026) : null, confianca: r.confianca_indices, gerado: false,
    });
  }
  for (const [codigo, conf] of doJogo) {
    if (t.has(codigo)) continue;
    const d = (C.defaults_gerado as Record<string, number[]>)[conf] ?? C.defaults_gerado.outros;
    const coorte = 6000;
    t.set(codigo, { codigo, nome: codigo, nomeCsv: '', conf, sub: `gerado_${conf}`, idiomas: [], coorte, cultura: d[0], qualidade: d[1], bolsa: bolsaDe(coorte, d[0]), ranking: null, confianca: 'gerado', gerado: true });
  }
  if (edicoes) for (const [codigo, e] of edicoes) {
    const p = t.get(codigo);
    if (!p) continue;
    if (e.cultura !== undefined) p.cultura = clamp(e.cultura, 1, 10);
    if (e.qualidade !== undefined) p.qualidade = clamp(e.qualidade, 0, 100);
    if (e.coorte !== undefined) p.coorte = Math.max(0, Math.round(e.coorte));
    if (e.cultura !== undefined || e.coorte !== undefined) p.bolsa = bolsaDe(p.coorte, p.cultura);
  }
  return t;
}

/** Pesos de diáspora (destino → origem → peso 0–100), com as edições do utilizador por cima. */
export function tabelaDiaspora(edicoes?: Map<string, number>): Map<string, Map<string, number>> {
  const cod = new Map(DADOS.paises.map((p) => [p.pais, p.codigo]));
  const alias: Record<string, string> = { Turkiye: 'Türkiye' };
  const t = new Map<string, Map<string, number>>();
  const por = (d: string) => t.get(d) ?? t.set(d, new Map()).get(d)!;
  for (const r of DADOS.diaspora) {
    const d = cod.get(alias[r.destino] ?? r.destino), o = cod.get(alias[r.origem] ?? r.origem);
    if (d && o && d !== o) por(d).set(o, Number(r.peso_relativo_0a100));
  }
  // Territórios com o pool formado noutro país (Curaçau, Suriname, Guadalupe…): peso alto na diáspora desse país.
  for (const [ter, x] of Object.entries(H.especiais)) {
    if (ter.startsWith('_')) continue;
    const e = x as { formados_em: string; fraccao: number };
    const m = por(e.formados_em);
    m.set(ter, Math.max(m.get(ter) ?? 0, Math.round(100 * e.fraccao)));
  }
  // Lusofonia: os países de língua portuguesa entram nos pesos uns dos outros (se ainda não estiverem).
  for (const a of H.lusofonia.paises) for (const b of H.lusofonia.paises) if (a !== b && t.has(a)) { const m = por(a); if (!m.has(b)) m.set(b, H.lusofonia.peso); }
  if (edicoes) for (const [k, v] of edicoes) { const [d, o] = k.split('|'); por(d).set(o, clamp(v, 0, 100)); }
  return t;
}

/** Universo esperado da classe (média do Poisson). */
export function universo(p: PaisJuv, fGeracao: number): number {
  const U = C.universo;
  return Math.max(C.media_minima, U.k * Math.pow(p.bolsa / U.bolsa_referencia, U.elasticidade) * ((U.confederacao as Record<string, number>)[p.conf] ?? 0.3) * fGeracao);
}

/** Factor de geração: z(t) = φ·z(t−1) + √(1−φ²)·N(0,1); factor = exp(σ·z). */
export function proximoZ(z: number, rng: Rng): number {
  const f = C.geracao.persistencia;
  return f * z + Math.sqrt(1 - f * f) * rng.normal();
}
export const factorGeracao = (z: number) => Math.exp(C.geracao.sigma * z);
export function rotuloGeracao(z: number): 'ouro' | 'boa' | 'normal' | 'fraca' {
  const g = C.geracao;
  return z >= g.ouro_z ? 'ouro' : z >= g.boa_z ? 'boa' : z <= g.fraca_z ? 'fraca' : 'normal';
}

/** t de Student (gl) truncada: rejeição dentro de [a, b]. */
export function tTruncada(rng: Rng, gl = P.graus_liberdade, [a, b] = P.truncar as [number, number]): number {
  for (let k = 0; k < 50; k++) {
    let s = 0;
    for (let i = 0; i < gl; i++) { const n = rng.normal(); s += n * n; }
    const t = rng.normal() / Math.sqrt(s / gl);
    if (t >= a && t <= b) return t;
  }
  return 0;
}

export const mediaPa = (q: number) => P.media_base + P.media_por_qualidade * q;
export const desvioPa = (q: number) => P.sd_base + P.sd_por_qualidade * q;
/** PA (30–99) de um jovem do país. */
export function sortearPa(p: PaisJuv, rng: Rng): number {
  return Math.round(clamp(mediaPa(p.qualidade) + desvioPa(p.qualidade) * tTruncada(rng), P.min, P.max));
}
/** PA abaixo de um limiar (a "massa": jovens de PA baixo da zona). */
export function sortearPaAbaixo(p: PaisJuv, limiar: number, rng: Rng): number {
  for (let k = 0; k < J.massa.tentativas; k++) { const v = sortearPa(p, rng); if (v < limiar) return v; }
  return Math.max(P.min, limiar - 1 - rng.int(0, 6));
}

/** Caixa do histograma de PA. */
export function caixaPa(pa: number): number {
  const h = C.histograma;
  return clamp(Math.floor((pa - h.inicio) / h.largura), 0, h.caixas - 1);
}

/** Proximidade entre o país do clube e o do jovem (mesmo país, vizinho, confederação, resto), alargada pela residência. */
export function proximidade(a: PaisJuv | undefined, b: PaisJuv | undefined, residenciaQ: number): number {
  const X = J.captacao.proximidade, r = J.captacao.residencia_por_nivel * clamp(residenciaQ, 0, 10);
  if (!a || !b) return X.resto + r;
  if (a.codigo === b.codigo) return X.pais;
  const lingua = a.idiomas.some((l) => b.idiomas.includes(l) && (a.conf === b.conf || J.captacao.linguas_transcontinentais.includes(l)));
  if (a.sub === b.sub || lingua) return Math.min(1, X.vizinho + r);
  if (a.conf === b.conf) return Math.min(1, X.confederacao + r);
  return Math.min(1, X.resto + r);
}

/** Ruído (desvio) do PA percebido pela precisão do scouting de jovens (0–1). */
export function ruidoPercebido(precisao: number): number {
  const R = J.captacao.ruido_pa;
  return R.precisao_baixa + (R.precisao_alta - R.precisao_baixa) * clamp(precisao, 0, 1);
}

/** Factor de realização do potencial: 0,82 + 0,18 × qualidade da formação (0–1). */
export function factorRealizacao(qualidadeFormacao: number): number {
  return J.realizacao.base + J.realizacao.por_formacao * clamp(qualidadeFormacao, 0, 1);
}

/** Vagas do intake do clube: 3 + 0,8 Q campos + 0,5 Q residência + 0,15 × escalão (reputação/10) + variação, em [3, 16]. */
export function vagasIntake(qCampos: number, qResidencia: number, reputacao: number, variacao: number): number {
  const V = J.vagas;
  return clamp(Math.round(V.base + V.campos * qCampos + V.residencia * qResidencia + (V.escalao * reputacao) / 10 + variacao), V.min, V.max);
}

/** PA do modelo (já com a realização) → potencial na escala do jogo (interpolação pelos nós da configuração). */
export function paParaPotencial(pa: number, fm = false): number {
  const n = (fm ? J.escala.nos_fm : J.escala.nos) as [number, number][];
  if (pa <= n[0][0]) return n[0][1];
  for (let i = 1; i < n.length; i++) if (pa <= n[i][0]) { const [a, x] = n[i - 1], [b, y] = n[i]; return x + ((y - x) * (pa - a)) / (b - a); }
  return n[n.length - 1][1];
}
/** Inversa (migração: jogadores que já existem recebem o PA do modelo equivalente ao seu potencial). */
export function potencialParaPa(pot: number, fm = false): number {
  const n = (fm ? J.escala.nos_fm : J.escala.nos) as [number, number][];
  if (pot <= n[0][1]) return n[0][0];
  for (let i = 1; i < n.length; i++) if (pot <= n[i][1]) { const [a, x] = n[i - 1], [b, y] = n[i]; return a + ((b - a) * (pot - x)) / Math.max(1e-9, y - x); }
  return n[n.length - 1][0];
}

/** Quota de herança estrangeira do país de formação. */
export function quotaHeranca(p: PaisJuv | undefined, europeiaComLiga: boolean): number {
  if (!p) return H.resto_mundo;
  const q = (H.quotas as Record<string, number>)[p.codigo];
  if (q !== undefined) return q;
  return p.conf === 'UEFA' && europeiaComLiga ? H.ligas_europeias : H.resto_mundo;
}

/** Sorteio ponderado de uma chave num mapa de pesos. */
export function sortearPeso(m: Map<string, number> | undefined, rng: Rng, excluir?: string): string | null {
  if (!m) return null;
  let s = 0;
  for (const [k, v] of m) if (k !== excluir) s += v;
  if (s <= 0) return null;
  let r = rng.next() * s;
  for (const [k, v] of m) { if (k === excluir) continue; r -= v; if (r <= 0) return k; }
  return null;
}
