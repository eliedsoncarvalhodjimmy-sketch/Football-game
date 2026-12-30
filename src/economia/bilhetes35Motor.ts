// Prompt 35: bilhetes de época e quotas no mundo — preço de referência, decisão do utilizador (15 de Junho a 10 de Julho),
// venda em lote de todos os clubes a 15 de Julho e a receita dos jogos sem contar o titular duas vezes. As contas puras estão
// em bilhetes35.ts; o público de cada jogo em publicoJogo.ts.
import { BILHETEIRA as B } from '../config/economia.ts';
import { BILHETES as K } from '../config/bilhetesEpoca.ts';
import { E22 } from '../config/economia22.ts';
import { Rng } from '../core/rng.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { World } from '../engine/world.ts';
import { F, N_F, inflacao22, ipcMercado, macroDe } from './adeptos22.ts';
import { calibrarDiaDeJogo, fecharVenda, preverVenda, procuraMedia, type EntradaVenda, type Venda } from './bilhetes35.ts';
import { factorCapacidade, factorHospitalidade, N23 } from './infra23.ts';
import { epocaDoClube, type Economia } from './motorEconomico.ts';
import type { TipoPublico } from './publicoJogo.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const abs = (a: number, [m, d]: readonly [number, number]) => Date.UTC(a, m - 1, d) / 864e5;

/** Decisão de preços do utilizador para a época `ano` (absolutos, €/ano). */
export interface DecisaoBilhetes {
  ano: number; dia: number;
  /** Preços de referência (= recomendados), média da liga do bilhete de época e jogos em casa, na divisão da próxima época. */
  refLugar: number; refQuota: number; mediaLiga: number; mediaQuota: number; jogos: number; liga: number;
  /** Escolha (null = ainda por decidir) e quem a fez. */
  lugar: number | null; quota: number | null; auto: boolean;
  /** Dia em que ficou fechada e intervalo de vendas previsto nesse dia. */
  decidido?: number; previsto?: [number, number];
}
/** Resultado da venda do clube do utilizador, para a mensagem de Julho e o ecrã comercial. */
export interface ResultadoBilhetes extends Omit<Venda, 'termos'> {
  ano: number; dia: number; preco: number; quota: number; refLugar: number; cap: number; vendasAnt: number; sociosAnt: number; precoAnt: number; quotaAnt: number;
  previsto: [number, number]; posicao: number; nLiga: number; causa: string; auto: boolean;
}

// ---------------------------------------------------------------- referência

/** Fracção do público médio com bilhete de época no clube `c` (ordem de reputação `k` na liga). */
export function fraccaoLugares(ligaId: string, k: number): number {
  const g = K.grandes[ligaId];
  if (g && k < g.n) return g.fraccao;
  return K.fraccao[ligaId] ?? K.fraccao[ligaId.slice(0, 3)] ?? K.fraccao_padrao;
}

/** Jogos em casa na liga `li`. */
export const jogosCasaLiga = (w: World, li: number) => { const L = w.ligas[li]; return L ? ((L.clubes.length - 1) * L.regras.formato.voltas) / 2 : 0; };

/** Preço de referência do bilhete de época (€): jogos × bilhete avulso do clube × 0,65. */
export function refLugar(e: Economia, c: number, li = e.w.liga[c]): number {
  return li < 0 ? 0 : jogosCasaLiga(e.w, li) * e.precoBase(c) * e.clubes.p22[c * N_F + F.KA] * K.desconto;
}

/** Quota de referência inicial: por país [A/C] ou a fórmula do Prompt 22. */
export function quotaInicial(e: Economia, c: number): number {
  const Sc = E22.socios, m = macroDe(e.paisMacro(c));
  return K.quota_pais[e.paisMacro(c)] ?? Math.max(Sc.quota_min, (Sc.quota_ref * ipcMercado(m)) / ipcMercado(macroDe(Sc.pais_ref)));
}

/** Divisão em que o clube joga a próxima época, pela classificação já fechada (antes da passagem de época); senão, a actual. */
export function ligaSeguinte(w: World, t: Temporada | undefined, c: number): number {
  const li = w.liga[c];
  if (!t || li < 0) return li;
  const p = t.pacotes.find((x) => x.ligas.includes(li));
  if (!p) return li;
  const i = p.ligas.indexOf(li), id = w.ligas[li].regras.id, L = t.ligas.get(id);
  if (!L || !L.terminada()) return li;
  const ordem = L.classificacao().map((l) => l.clube), k = ordem.indexOf(c), n = ordem.length, r = L.regras;
  const baixo = p.ligas[i + 1], cima = p.ligas[i - 1];
  if (k >= n - r.descidas.directas) return baixo ?? li;
  const bar = t.barragens.get(id);
  if (bar?.terminada() && bar.vencedorFinal !== c && bar.participantes![0] === c) return baixo ?? li;
  if (cima !== undefined) {
    if (k < r.subidas.directas) return cima;
    const po = t.playoffsSubida.get(id);
    if (po?.terminada() && r.subidas.playoff?.destino === 'subida' && po.vencedorFinal === c) return cima;
    const b2 = t.barragens.get(w.ligas[cima].regras.id);
    if (b2?.terminada() && b2.vencedorFinal === c && b2.participantes![1] === c) return cima;
  }
  return li;
}

// ---------------------------------------------------------------- calibração e migração

/** Calibra o dia de jogo dos clubes [n0, n): ao preço de referência a receita anual fica a de antes. `quotas0` = quota de antes. */
export function calibrar35(e: Economia, n0: number, n: number, linhas?: Map<string, Record<string, string | undefined>>) {
  const w = e.w, s = e.clubes, x = s.p22;
  const num = (c: number, k: string) => { const v = linhas?.get(w.clubes[c].id)?.[k]; return v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined; };
  for (let c = n0; c < n; c++) {
    const o = c * N_F, li = w.liga[c], cap = Math.max(1, s.capacidade[c]);
    x[o + F.DEM0] = x[o + F.DEMB] = Math.max(1, x[o + F.LA] + x[o + F.AVULSA0]);
    const tm = num(c, 'tecto_lugares_anuais'); if (tm) x[o + F.TECTO] = tm;
    if (!(x[o + F.LAFRAC] > 0)) x[o + F.LAFRAC] = li < 0 ? K.fraccao_padrao : x[o + F.LA] / Math.max(1, Math.min(cap, procuraMedia(x, o)));
    // Tecto escolhido pelo clube e cheio: há mais procura do que lugares anuais.
    if (tm && x[o + F.LA] >= 0.95 * tm) x[o + F.LAFRAC] = Math.max(x[o + F.LAFRAC], (K.fila_no_tecto * x[o + F.LA]) / Math.max(1, Math.min(cap, procuraMedia(x, o))));
    x[o + F.SOC_EPOCA] = x[o + F.SOC];
    if (li < 0) { x[o + F.KA] = 1; x[o + F.KH] = x[o + F.HOSP]; x[o + F.QREF] = x[o + F.QUOTA]; continue; }
    const J = jogosCasaLiga(w, li), p = e.precoBase(c), oc = e.ocupacaoJogo(c, -1, 'liga'), m = oc * cap;
    if (!x[o + F.OCUP0]) x[o + F.OCUP0] = oc;
    if (!x[o + F.OCUP_ANT]) x[o + F.OCUP_ANT] = oc;
    // Quotas: o valor do país; num clube sem dados conhecidos nunca passam de uma fracção do dia de jogo de antes.
    const q0 = x[o + F.QUOTA], antes = J * m * p * (1 + x[o + F.HOSP]) + x[o + F.SOC] * q0, soc = Math.max(1, x[o + F.SOC]);
    let q = num(c, 'quota_socio') ?? quotaInicial(e, c);
    if (q !== q0 && !e.ancoras22.has(c)) q = Math.max(Math.min(q, q0), Math.min(q, (K.quota_max_matchday * antes) / soc));
    x[o + F.QUOTA] = x[o + F.QREF] = q;
    calibrarDiaDeJogo(x, o, { p, m, J, dq: soc * (q - q0), refReal: num(c, 'preco_lugar_anual') });
  }
  // Ligas com a média do bilhete de época conhecida: todos os clubes sem valor próprio na mesma proporção.
  for (const [id, alvo] of Object.entries(K.preco_liga)) {
    const L = w.ligas.find((l) => l.regras.id === id);
    if (!L) continue;
    const cs = L.clubes.filter((c) => c >= n0 && c < n && num(c, 'preco_lugar_anual') === undefined);
    if (!cs.length || n0) continue;
    const fixos = L.clubes.filter((c) => !cs.includes(c)).reduce((a, c) => a + refLugar(e, c), 0), soma = cs.reduce((a, c) => a + refLugar(e, c), 0);
    const f = Math.max(0.2, (alvo * L.clubes.length - fixos) / Math.max(1, soma));
    for (const c of cs) {
      const o = c * N_F, J = jogosCasaLiga(w, w.liga[c]), p = e.precoBase(c), m = e.ocupacaoJogo(c, -1, 'liga') * Math.max(1, s.capacidade[c]);
      const la = Math.min(x[o + F.LA], m), liq = m - (1 - K.desconto) * la, tot = x[o + F.KA] * liq + x[o + F.KH] * m, ka = x[o + F.KA] * f;
      x[o + F.KA] = ka; x[o + F.KH] = Math.max(K.hosp_min * ka, (tot - ka * liq) / Math.max(1, m));
    }
  }
  for (let c = n0; c < n; c++) {
    const o = c * N_F;
    if (w.liga[c] < 0) continue;
    const infl = 1 + inflacao22(macroDe(e.paisMacro(c)), w.epoca);
    x[o + F.REF_LA] = refLugar(e, c);
    x[o + F.P_LA] = x[o + F.P_LA_ANT] = x[o + F.REF_LA] / infl; x[o + F.QUOTA_ANT] = x[o + F.QUOTA] / infl; x[o + F.QUOTA] = x[o + F.QUOTA_ANT];
    x[o + F.LA_ANT] = x[o + F.LA]; x[o + F.SOC_ANT] = x[o + F.SOC];
  }
}

/** Gravações de antes: os titulares vêm dos lugares anuais que o clube já tinha; a época em curso continua a receber mês a mês
 *  e jogo a jogo (`MENSAL`), para nada entrar duas vezes. */
export function migrar35(e: Economia, dia: number) {
  e.portaFechada ??= new Map(); e.decisaoBilhetes ??= null; e.resultadoBilhetes ??= null;
  const s = e.clubes, por = s.n ? s.p22.length / s.n : N_F;
  if (por === N_F || !Number.isInteger(por) || por > N_F) return;
  const b = new Float64Array(s.n * N_F);
  for (let c = 0; c < s.n; c++) b.set(s.p22.subarray(c * por, (c + 1) * por), c * N_F);
  s.p22 = b;
  calibrar35(e, 0, s.n);
  const d = new Date(dia * 864e5), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), [m, x] = K.datas.resultado;
  // Entre 1 e 15 de Julho a venda da época ainda está por fazer; depois, só no Verão seguinte.
  const porVender = md >= 701 && md < m * 100 + x;
  for (let c = 0; c < s.n; c++) { const o = c * N_F; s.p22[o + F.P_LA] = s.p22[o + F.REF_LA]; s.p22[o + F.QUOTA] = s.p22[o + F.QREF]; s.p22[o + F.MENSAL] = porVender ? 0 : 1; }
}

// ---------------------------------------------------------------- receita de um jogo

export interface PartesJogo { avulsos: number; hospitalidade: number; lugares: number }
/** Receita de um jogo em casa com `total` bilhetes, dos quais `titulares` de bilhete de época (na liga não pagam no dia). */
export function partesJogo(e: Economia, c: number, tipo: TipoPublico, total: number, titulares: number): PartesJogo {
  const s = e.clubes, x = s.p22, o = c * N_F, liga = tipo === 'liga';
  let p = e.precoBase(c);
  if (tipo === 'continental') p *= B.preco_continental; else if (tipo === 'taca') p *= B.preco_taca; else if (tipo === 'playoff') p *= B.preco_playoff;
  const fh = factorHospitalidade(s.p23, c * N23), ka = x[o + F.KA], kh = x[o + F.KH];
  // Fora da liga não há bilhete de época: o preço médio por adepto é o de antes.
  const k = liga ? 1 : (1 + x[o + F.HOSP]) / Math.max(1e-6, ka + kh), u = e.precoBilhete.get(c) ?? 1;
  const la = liga ? Math.min(titulares, total) : 0;
  return { avulsos: (total - la) * p * ka * k * u, hospitalidade: total * p * kh * k * fh, lugares: la * (x[o + F.P_LA] / Math.max(1, jogosCasaLiga(e.w, e.w.liga[c]))) };
}

// ---------------------------------------------------------------- datas e decisão

/** Ano da época que começa no Verão do dia `d` (ligas de Agosto a Maio). */
export const anoVenda = (d: number) => new Date(d * 864e5).getUTCFullYear();

/** Datas da decisão e do resultado para a liga `li` no ano `a`; ano civil: contadas para trás da 1.ª jornada (`inicio`). */
export function datasVenda(calendario: string, a: number, inicio?: number): { pedido: number; prazo: number; resultado: number } {
  if (calendario !== 'ago_mai' && inicio !== undefined) { const C = K.ano_civil; return { pedido: inicio - C.pedido, prazo: inicio - C.prazo, resultado: inicio - C.resultado }; }
  return { pedido: abs(a, K.datas.pedido), prazo: abs(a, K.datas.prazo), resultado: abs(a, K.datas.resultado) };
}

/** Entrada das contas da venda de um clube a dado preço. */
export function entradaVenda(e: Economia, c: number, preco: number, quota: number, ref: number, refQuota: number): EntradaVenda {
  const s = e.clubes, x = s.p22, o = c * N_F, w = e.w;
  return { cap: s.capacidade[c] * factorCapacidade(s.p23, c * N23), preco, ref, quota, refQuota, elasticidade: e.cfg22(c)?.elasticidade_preco ?? E22.ocupacao.generica.elasticidade,
    estrela: e.estrelaAlvo(c), crise: s.saude[c] >= 2, inflacao: inflacao22(macroDe(e.paisMacro(c)), w.epoca), boa: x[o + F.CLASS] };
}

/** Preço de um clube da IA: o recomendado com o desvio do dono e do arquétipo. */
export function precoIA(e: Economia, c: number, ref: number, ano: number): number {
  const I = K.ia, d = I.dono[e.donos[c]?.tipo ?? ''] ?? 0, a = I.arquetipo[e.ia?.arquetipo[c] ?? ''] ?? 0;
  return Math.round(ref * (1 + d + a + I.ruido * (2 * Rng.de(e.w.semente, 'preco35', c, ano).next() - 1)));
}

/** Prepara a decisão do utilizador (15 de Junho, ou o 1.º dia do jogo). */
export function prepararDecisao(e: Economia, c: number, dia: number, t?: Temporada): DecisaoBilhetes {
  const w = e.w, s = e.clubes, x = s.p22, o = c * N_F, ano = anoVenda(dia), li = ligaSeguinte(w, t, c);
  // Antes da passagem de época os preços ainda não têm a inflação do ano novo.
  const antes = !!t && t.ano < ano, infl = (k: number) => (antes ? 1 + inflacao22(macroDe(e.paisMacro(k)), ano) : 1);
  const refL = refLugar(e, c, li) * infl(c), refQ = x[o + F.QREF] * infl(c);
  const cs = (w.ligas[li]?.clubes ?? []).filter((k) => k !== c && k < s.n);
  const med = (f: (k: number) => number, meu: number) => (cs.reduce((a, k) => a + f(k), 0) + meu) / (cs.length + 1);
  return { ano, dia, refLugar: Math.round(refL), refQuota: Math.round(refQ), jogos: jogosCasaLiga(w, li), liga: li,
    mediaLiga: Math.round(med((k) => refLugar(e, k, li) * infl(k), refL)), mediaQuota: Math.round(med((k) => x[k * N_F + F.QREF] * infl(k), refQ)), lugar: null, quota: null, auto: false };
}

/** Meia largura do intervalo da previsão pelo OVR (1–20) do director comercial (null = sem director: o pior). */
export function larguraPrevisao(ovr: number | null): number {
  const P = K.previsao;
  return ovr === null ? P.pior : P.pior + (P.melhor - P.pior) * clamp((ovr - 6) / 12, 0, 1);
}

export function decidir(e: Economia, lugar: number, quota: number, auto = false) {
  const d = e.decisaoBilhetes;
  if (!d) throw new Error('Não há preços para decidir agora.');
  if (d.lugar !== null) throw new Error('Os preços desta época já estão fechados.');
  const L = K.limites, ok = (v: number, r: number) => Number.isFinite(v) && v >= Math.floor(L.min * r) && v <= Math.ceil(L.max * r);
  if (!ok(lugar, d.refLugar) || !ok(quota, d.refQuota)) throw new Error(`Preço fora dos limites (${Math.round(L.min * 100)}% a ${L.max * 100}% do recomendado).`);
  d.lugar = Math.round(lugar); d.quota = Math.round(quota); d.auto = auto;
}

const CAUSAS: Record<string, [string, string]> = {
  ocupacao: ['O estádio esteve mais cheio do que é habitual e isso puxou pelas vendas.', 'O estádio esteve mais vazio na época passada e isso travou as vendas.'],
  satisfacao: ['Os adeptos estão satisfeitos com o clube e renovaram.', 'O descontentamento dos adeptos travou as renovações.'],
  classificacao: ['A classificação acima do esperado entusiasmou os adeptos.', 'A classificação abaixo do esperado arrefeceu os adeptos.'],
  divisao: ['A subida de divisão encheu as bilheteiras.', 'A descida de divisão afastou muitos titulares.'],
  europa: ['Os jogos europeus tornaram o lugar anual mais apetecível.', 'A falta das provas europeias tirou interesse ao lugar anual.'],
  contratacoes: ['As contratações deste Verão fizeram subir a procura.', ''],
  fila: ['Havia lista de espera e todos os lugares que vagaram foram ocupados.', ''],
};
/** A causa principal do resultado: o maior efeito que entrou mesmo na conta. */
export function causaPrincipal(v: Venda): string {
  const ef = v.vendas >= v.tecto - 1 && v.procura > v.tecto ? { t: 'Vendemos tudo o que pusemos à venda: há mais procura do que lugares anuais.', m: v.procura / v.tecto - 1 } : { t: '', m: 0 };
  const pr = Math.abs(v.efeito - 1), t = [...v.termos].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  const tv = Math.abs(t.v);
  if (v.efeito < 1 && pr >= tv && pr > 0.02) return v.perdidos > 0 || v.procura <= v.tecto ? `O preço acima do recomendado afastou cerca de ${Math.max(1, Math.round(v.perdidos)).toLocaleString('pt-PT')} adeptos.` : 'O preço subiu, mas a lista de espera ainda preencheu todos os lugares.';
  if (ef.t && ef.m >= tv) return ef.t;
  if (v.efeito > 1 && pr >= tv && pr > 0.02) return 'O preço abaixo do recomendado trouxe mais adeptos.';
  if (tv > 0.01) { const f = CAUSAS[t.id][t.v > 0 ? 0 : 1]; if (f) return f; }
  return 'Ano normal: vendemos o que a procura habitual pedia.';
}

/** 15 de Julho: a venda de todos os clubes com liga (uma vez por ano, em lote). Devolve o resultado do utilizador. */
export function venderTodos(e: Economia, dia: number, util: number, pode: (c: number) => boolean = () => true): ResultadoBilhetes | null {
  const w = e.w, s = e.clubes, x = s.p22;
  let out: ResultadoBilhetes | null = null;
  s.diaLivro = dia;
  for (let c = 0; c < s.n; c++) {
    const o = c * N_F;
    if (w.liga[c] < 0 || !x[o + F.INICIADO] || !pode(c)) continue;
    const ano = epocaDoClube(w, c);
    if (x[o + F.VENDA_ANO] === ano) continue;
    let ref = refLugar(e, c), refQ = x[o + F.QREF], preco: number, quota: number;
    const d = c === util && e.decisaoBilhetes?.ano === ano ? e.decisaoBilhetes : null;
    // Divisão diferente da prevista: o preço que ficou fechado mantém-se, a referência é a da liga onde vai jogar.
    if (d) { ref = d.liga === w.liga[c] ? d.refLugar : ref; refQ = d.refQuota; preco = d.lugar ?? d.refLugar; quota = d.quota ?? d.refQuota; }
    else if (c === util) { preco = Math.round(ref); quota = Math.round(refQ); }
    else { const k = precoIA(e, c, 1000, ano) / 1000; preco = Math.round(ref * k); quota = Math.max(1, Math.round(refQ * (1 + (k - 1) / 2))); }
    const en = entradaVenda(e, c, preco, quota, ref, refQ);
    const antes = c === util ? { la: x[o + F.LA], soc: x[o + F.SOC], p: x[o + F.P_LA], q: x[o + F.QUOTA] } : null;
    const v = fecharVenda(x, o, en, ano);
    if (v.receita > 0) e.receber(c, 'bilhetes_epoca', v.receita, 'Bilhetes de época');
    if (v.receitaQuotas > 0) e.receber(c, 'quotas', v.receitaQuotas, 'Quotas de sócios');
    if (v.eventos) e.eventosAdeptos(dia, c, v.eventos);
    if (antes) {
      const ord = [...(w.ligas[w.liga[c]]?.clubes ?? [])], l = larguraPrevisao(e.ovrComercial(c)), { termos: _t, ...resto } = v;
      out = { ...resto, ano, dia, preco, quota, refLugar: ref, cap: Math.round(en.cap), vendasAnt: Math.round(antes.la), sociosAnt: Math.round(antes.soc), precoAnt: Math.round(antes.p), quotaAnt: Math.round(antes.q),
        previsto: d?.previsto ?? [Math.round(v.vendas * (1 - l)), Math.round(v.vendas * (1 + l))], posicao: 0, nLiga: ord.length, causa: causaPrincipal(v), auto: d?.auto ?? true };
    }
  }
  if (out) { const la = x[util * N_F + F.LA]; out.posicao = 1 + w.ligas[w.liga[util]].clubes.filter((k) => k !== util && x[k * N_F + F.LA] > la).length; }
  return out;
}

/** Um mês da época: os sócios entram e saem devagar; a linha das quotas acerta os meses que faltam até Junho. */
export function acertoMensal(e: Economia, c: number, mes: number): number {
  const x = e.clubes.p22, o = c * N_F, S = K.socios_mes;
  if (x[o + F.MENSAL] || !x[o + F.VENDA_ANO] || mes === 5 || mes === 6) return 0;
  const d = Math.round(x[o + F.SOC] * clamp((x[o + F.SAT] - E22.satisfacao.inicial) * S.por_ponto, -S.max, S.max));
  if (!d) return 0;
  x[o + F.SOC] += d;
  return (d * x[o + F.QUOTA] * (mes >= 7 ? 18 - mes : 6 - mes)) / 12;
}

// ---------------------------------------------------------------- calendário

/** Estado do clube como vai estar na venda: antes da passagem de época junta-lhe o que a época que acaba já decidiu. */
export function estadoParaVenda(e: Economia, c: number, d: DecisaoBilhetes, t?: Temporada): number[] {
  const w = e.w, y = Array.from(e.clubes.p22.subarray(c * N_F, (c + 1) * N_F));
  if (!t || t.ano >= d.ano) return y;
  if (y[F.SAT_N]) y[F.SAT_ANT] = y[F.SAT_SOMA] / y[F.SAT_N];
  if (y[F.JOGOS]) y[F.OCUP_ANT] = y[F.OCUP_SOMA] / y[F.JOGOS];
  const li = w.liga[c], id = li >= 0 ? w.ligas[li].regras.id : '', L = t.ligas.get(id);
  if (L?.terminada()) {
    const ord = L.classificacao().map((l) => l.clube), n = ord.length, i = ord.indexOf(c);
    y[F.CLASS] = (n > 1 ? 1 - i / (n - 1) : 0.5) * Math.pow(0.5, Math.max(0, e.nivelLiga(id) - 1)) - y[F.POS_MED];
  }
  const nv = d.liga >= 0 ? e.nivelLiga(w.ligas[d.liga].regras.id) : 1, nv0 = li >= 0 ? e.nivelLiga(id) : 1;
  y[F.MUDOU] = nv < nv0 ? 1 : nv > nv0 ? -1 : 0;
  let eu = 0;
  for (const j of t.jogos) if (j.casa === c || j.fora === c) eu = Math.max(eu, E22.europa[j.comp.replace(/_[A-Za-z]+$/, '')] ?? 0);
  y[F.EUROPA] = eu;
  return y;
}

/** Erro de quem faz a previsão (fracção; sempre dentro do intervalo que mostra). */
export const desvioPrevisao = (e: Economia, c: number, ano: number, largura: number) => 0.6 * largura * (2 * Rng.de(e.w.semente, 'prev35', c, ano).next() - 1);

export interface Previsao35 { lugares: [number, number]; receita: [number, number]; socios: [number, number]; receitaQuotas: [number, number]; risco: 0 | 1 | 2 }
/** Previsão em intervalo a dois preços, com o estado `y` do clube (pura: o ecrã usa-a ao mexer nos preços). */
export function previsao35(y: ArrayLike<number>, en: EntradaVenda, largura: number, desvio: number): Previsao35 {
  const v = preverVenda(y as Float64Array, 0, en), f = (x: number): [number, number] => [Math.round(x * (1 + desvio - largura)), Math.round(x * (1 + desvio + largura))];
  const tecto = Math.round(v.tecto), l = f(v.vendas).map((q) => Math.min(tecto, q)) as [number, number];
  return { lugares: l, receita: [l[0] * en.preco, l[1] * en.preco], socios: f(v.socios), receitaQuotas: f(v.receitaQuotas), risco: v.risco };
}

/** Fecha a escolha do presidente (ou do director) com a previsão que foi mostrada. */
export function fecharDecisao(e: Economia, c: number, lugar: number, quota: number, dia: number, t?: Temporada, auto = false) {
  decidir(e, lugar, quota, auto);
  const d = e.decisaoBilhetes!, l = larguraPrevisao(e.ovrComercial(c));
  d.decidido = dia;
  d.previsto = previsao35(estadoParaVenda(e, c, d, t), entradaVenda(e, c, d.lugar!, d.quota!, d.refLugar, d.refQuota), l, desvioPrevisao(e, c, d.ano, l)).lugares;
}

/** O dia dos bilhetes de época (`hoje` = o dia que começa): pedido, prazo e venda. Devolve o que há para dizer ao presidente. */
export function diaBilhetes(w: World, hoje: number, temporadas: ReadonlyMap<string, Temporada>): ('pedido' | 'prazo' | 'resultado')[] {
  const e = w.economia, out: ('pedido' | 'prazo' | 'resultado')[] = [];
  if (!e) return out;
  const util = w.motor?.clubeUtilizador ?? -1, x = e.clubes.p22, a = anoVenda(hoje);
  for (const [cal, t] of temporadas) {
    // Ano civil: conta-se para trás do arranque da época seguinte (ou da que vai começar).
    const civil = cal !== 'ago_mai', ini = civil ? (hoje <= t.base ? t.base : t.base + 364) : undefined, D = datasVenda(cal, a, ini);
    const meu = util >= 0 && w.liga[util] >= 0 && w.ligas[w.liga[util]].regras.epoca.calendario === cal && x[util * N_F + F.INICIADO] > 0;
    if (meu && hoje <= D.resultado) {
      const o = util * N_F, primeira = !civil && !x[o + F.VENDA_ANO] && !x[o + F.MENSAL];
      const pedido = primeira ? Math.max(D.pedido, abs(a, K.datas.inicio_jogo)) : D.pedido, ano = civil ? anoVenda(ini!) : a;
      if (hoje >= pedido && hoje < D.resultado && e.decisaoBilhetes?.ano !== ano && x[o + F.VENDA_ANO] !== ano) { e.decisaoBilhetes = { ...prepararDecisao(e, util, hoje, t), ano }; out.push('pedido'); }
      const d = e.decisaoBilhetes;
      if (d && d.ano === ano && d.lugar === null && hoje >= D.prazo) { fecharDecisao(e, util, d.refLugar, d.refQuota, hoje, t, true); if (!out.includes('pedido')) out.push('prazo'); }
    }
    if (hoje === D.resultado) {
      const r = venderTodos(e, hoje, util, (c) => w.ligas[w.liga[c]].regras.epoca.calendario === cal);
      if (r) { e.resultadoBilhetes = r; out.push('resultado'); }
    }
  }
  return out;
}

/** Quanto já se vendeu entre o dia da decisão e o do resultado (0–1): arranque forte das renovações e corrida final. */
export function ritmoVendas(d: DecisaoBilhetes, hoje: number, resultado: number): number {
  const ini = d.decidido ?? d.dia, f = clamp((hoje - ini) / Math.max(1, resultado - ini), 0, 1);
  return clamp(0.75 * Math.pow(f, 0.7) + 0.25 * Math.pow(f, 6), 0, 1);
}
