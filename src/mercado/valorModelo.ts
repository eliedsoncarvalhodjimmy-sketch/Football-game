// Prompt 25: modelo do valor de mercado (o "valor-alvo" de cada actualização trimestral).
//
//   ln Valor = V_base(Q) + F_idade(idade, elite) + F_potencial(idade) × folga + F_contrato + F_posição + F_liga
//              + F_clube(escalão, jovem) + F_visibilidade  (+ ln F_forma + ln F_lesão + ln F_inflação, na actualização)
//
// É a estrutura do Prompt 6B (produto de factores) em escala logarítmica. A qualidade Q é o lugar do jogador no ranking
// mundial de OVR (ln da posição entre os jogadores com contrato), o que torna o modelo independente da escala de OVR
// (dados reais ou mundo gerado). A folga do potencial é a distância, no mesmo ranking, entre o OVR e o potencial.
// Os coeficientes vêm da calibração (scripts/valor25.ts → config/valorModelo.json) contra o dataset público do
// Transfermarkt; os números fixos (tecto, mínimo, livres, ligas sem dados) estão em config/valorMercado.ts.
// Os mesmos termos servem a calibração (linha da regressão) e o jogo (soma dos coeficientes): nunca divergem.
import { POSICOES } from '../config/papeis.ts';
import { VALOR_MERCADO as VM, MODELO_VALOR as MV } from '../config/valorMercado.ts';
import type { World } from '../engine/world.ts';

export const GRUPO_POS: Record<string, string> = { GR: 'GR', DC: 'DC', DD: 'LAT', DE: 'LAT', ALD: 'LAT', ALE: 'LAT', MDC: 'MDC', MC: 'MC', MO: 'MO', ED: 'EXT', EE: 'EXT', PL: 'PL' };

/** ln da posição no ranking mundial de cada OVR (0–120), entre os jogadores com contrato; empates pela posição média. */
export function tabelaRanking(w: World): Float32Array {
  const st = w.jogadores!, cnt = new Int32Array(121);
  for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0) cnt[Math.max(0, Math.min(120, st.ovrNat(j)))]++;
  const out = new Float32Array(121);
  let acima = 0;
  for (let x = 120; x >= 0; x--) {
    out[x] = Math.log(Math.max(VM.ranking_minimo, acima + (cnt[x] + 1) / 2));
    acima += cnt[x];
  }
  return out;
}

/** Grupo de idade (para F_idade e o efeito do potencial). */
export function grupoIdade(idade: number): string {
  const i = Math.floor(idade);
  for (const [ate, nome] of MV.idades) if (i <= ate) return nome;
  return MV.idades[MV.idades.length - 1][1];
}

// Grupos interpolados: cada grupo vale no seu centro e, entre dois centros, o coeficiente varia em linha recta (sem
// degraus no dia de anos nem a 1 de Julho, quando os contratos passam de escalão). Nome '' = referência (0).
interface Grelha { centros: Float64Array; nomes: string[] }
/** Grupos de idades inteiras [até, nome] (o primeiro com 2 anos, o último aberto com 2). `depois`: grupo nulo a seguir. */
function grelhaIdades(g: [number, string][], depois = false): Grelha {
  const centros: number[] = [], nomes: string[] = [];
  g.forEach(([ate, nome], i) => {
    const lo = i === 0 ? ate - 1 : g[i - 1][0] + 1, hi = ate >= 99 ? lo + 1 : ate;
    centros.push((lo + hi + 1) / 2); nomes.push(nome);
  });
  if (depois) { const lo = g[g.length - 1][0] + 1; centros.push(lo + 0.5); nomes.push(''); }
  return { centros: Float64Array.from(centros), nomes };
}
/** Escalões contínuos [até (exclusivo), nome] a partir de 0, com o grupo nulo depois do último. */
function grelhaContinua(g: [number, string][]): Grelha {
  const centros: number[] = [], nomes: string[] = [];
  g.forEach(([ate, nome], i) => { const lo = i === 0 ? 0 : g[i - 1][0]; centros.push((lo + ate) / 2); nomes.push(nome); });
  const lo = g[g.length - 1][0]; centros.push(lo + 0.5); nomes.push('');
  return { centros: Float64Array.from(centros), nomes };
}
const G_IDADE = grelhaIdades(MV.idades.map(([a, n]) => [a, n === MV.idade_ref ? '' : n]));
const G_ELITE = grelhaIdades(MV.idades_elite);
const G_POT = grelhaIdades(MV.idades_potencial, true);
const G_CONTRATO = grelhaContinua(MV.contratos);
/** Pesos da interpolação: chama `f(i, peso)` para os (até 2) grupos vizinhos de x. */
function interp(x: number, c: Float64Array, f: (i: number, peso: number) => void) {
  const n = c.length;
  if (x <= c[0]) { f(0, 1); return; }
  if (x >= c[n - 1]) { f(n - 1, 1); return; }
  let i = 0;
  while (x >= c[i + 1]) i++;
  const t = (x - c[i]) / (c[i + 1] - c[i]);
  f(i, 1 - t); f(i + 1, t);
}
/** Soma interpolada de coeficientes por grupo. */
function interpCoef(x: number, c: Float64Array, coef: Float64Array): number {
  let s = 0;
  interp(x, c, (i, p) => { s += coef[i] * p; });
  return s;
}
export function escalaoClube(rep: number): 'gigante' | 'grande' | 'medio' | 'pequeno' {
  const E = VM.escaloes_clube;
  return rep >= E.gigante ? 'gigante' : rep >= E.grande ? 'grande' : rep >= E.medio ? 'medio' : 'pequeno';
}

/** Guarda de coerência (ln): o contexto fora da liga dentro de [mínimo, máximo]. */
function guarda(x: number): number {
  const G = VM.guarda_contexto;
  return Math.max(Math.log(G[0]), Math.min(Math.log(G[1]), x));
}
/** Mapa da distribuição (calibração): ln do modelo → ln do valor, linear por troços entre os nós (fora deles, declive 1).
 *  Corrige a compressão da regressão (os valores do modelo ficavam mais juntos do que os reais: P10 alto, P90 baixo,
 *  topo das ligas fortes abaixo) sem mudar a ordem dos jogadores. */
export function mapear(x: number): number {
  const m = MV.mapa, n = m.length;
  if (!n) return x;
  if (x <= m[0][0]) return m[0][1] + (x - m[0][0]);
  if (x >= m[n - 1][0]) return m[n - 1][1] + (x - m[n - 1][0]);
  let a = 0, b = n - 1;
  while (b - a > 1) { const k = (a + b) >> 1; if (m[k][0] <= x) a = k; else b = k; }
  return m[a][1] + (m[b][1] - m[a][1]) * (x - m[a][0]) / (m[b][0] - m[a][0]);
}

/** Peso da liga forte (0–1) do clube c, pela força desportiva da liga. */
function forteLiga(w: World, c: number): number {
  const l = c >= 0 ? w.liga[c] : -1;
  return l < 0 ? 0 : pesoForca(w.ligas[l].regras.forca_desportiva);
}
function pesoForca(f: number): number {
  const [a, b] = MV.liga_forte;
  return Math.max(0, Math.min(1, (f - a) / (b - a)));
}

/** Termos do modelo para o jogador j (nome do termo, valor). `emit` recebe cada um. Jogadores sem clube não entram. */
export function termos(w: World, j: number, dia: number, lr: Float32Array, emit: (nome: string, x: number) => void) {
  const st = w.jogadores!, c = st.clube[j];
  const idade = st.idade(j, dia);
  const ovr = Math.max(0, Math.min(120, st.ovrNat(j))), pot = Math.max(ovr, Math.min(120, st.pot[j]));
  const q = lr[ovr], qPot = lr[pot];
  // V_base: linear por troços no ln do ranking (um declive por troço, para a calibração o poder manter monótono).
  const nos = MV.nos_qualidade;
  for (let k = 0; k <= nos.length; k++) {
    const a = k === 0 ? 0 : nos[k - 1], b = k < nos.length ? nos[k] : Infinity;
    if (q > a) emit(`q${k}`, Math.min(q, b) - a);
  }
  // F_idade: grupo de idade, ajustado para a elite (E = elite_ate / (elite_ate + lugar): ~1 no topo, 0,5 no lugar
  // elite_ate, quase 0 abaixo de 10× isso). Não é linear no ln do lugar, para não se confundir com V_base.
  const E = MV.elite_ate / (MV.elite_ate + Math.exp(q));
  interp(idade, G_IDADE.centros, (i, p) => { if (G_IDADE.nomes[i]) emit(`idade:${G_IDADE.nomes[i]}`, p); });
  emit('elite', E);
  interp(idade, G_ELITE.centros, (i, p) => { if (G_ELITE.nomes[i]) emit(`idadeE:${G_ELITE.nomes[i]}`, p * E); });
  const fl = forteLiga(w, c);
  if (fl > 0) interp(idade, G_ELITE.centros, (i, p) => { if (G_ELITE.nomes[i]) emit(`idadeL:${G_ELITE.nomes[i]}`, p * fl); });
  // F_potencial: folga entre o OVR e o potencial no ranking, por grupo de idade (desaparece aos 26–27).
  if (q > qPot) interp(idade, G_POT.centros, (i, p) => { if (G_POT.nomes[i]) emit(`pot:${G_POT.nomes[i]}`, p * (q - qPot)); });
  // F_contrato (anos que faltam).
  const anos = Math.max(0, (st.fimContrato[j] - dia) / 365);
  interp(anos, G_CONTRATO.centros, (i, p) => { if (G_CONTRATO.nomes[i]) emit(`contrato:${G_CONTRATO.nomes[i]}`, p); });
  // F_posição (grupo; referência MC).
  const gpos = GRUPO_POS[POSICOES[st.posNat[j]]];
  if (gpos !== 'MC') { emit(`pos:${gpos}`, 1); emit(`posE:${gpos}`, E); }
  // F_liga (sem constante: cada liga tem a sua).
  const l = c >= 0 ? w.liga[c] : -1;
  emit(`liga:${l >= 0 ? w.ligas[l].regras.id : '—'}`, 1);
  // F_clube: escalão de reputação dentro da liga (referência: médio), mais forte nos jovens.
  if (c >= 0) {
    const e = escalaoClube(w.reputacao[c]);
    emit(`clube:${e}`, 1);
    if (e !== 'medio' && idade < MV.clube_jovem_ate + 1) emit(`clubeJovem:${e}`, 1);
  }
  // F_visibilidade: internacionalizações (até `caps_ref`).
  emit('caps', Math.min(1, st.internacionalizacoes[j] / MV.caps_ref));
}

/** Coeficiente de um escalão de contrato; sem dados na calibração (os últimos 6 meses: no dia da calibração esses
 *  contratos já tinham acabado), o do escalão seguinte × VM.contrato_final. Nunca acima do escalão seguinte (monótono). */
export function coefContrato(nome: string): number {
  const i = MV.contratos.findIndex(([, n]) => n === nome);
  const seguinte = i + 1 < MV.contratos.length ? coefContrato(MV.contratos[i + 1][1]) : 0;
  const c = MV.coef[`contrato:${nome}`];
  return c === undefined ? seguinte + Math.log(VM.contrato_final) : Math.min(c, seguinte);
}

/** Coeficiente de uma liga: o calibrado ou, sem dados, pela força desportiva e riqueza da liga (ou o manual). */
export function coefLiga(w: World, id: string): number {
  const k = `liga:${id}`;
  if (k in VM.liga_manual) return VM.liga_manual[k];
  const c = MV.coef[k];
  if (c !== undefined) return c;
  const L = w.ligas.find((x) => x.regras.id === id);
  const F = MV.liga_sem_dados;
  return F.a + F.b_forca * (L?.regras.forca_desportiva ?? 30) + F.b_riqueza * (L?.regras.indice_riqueza ?? 20);
}

/** Valor-alvo (€) sem os factores dinâmicos (forma, lesão) nem a inflação, nem tecto. Partes pedidas em `f`. */
export function valorModelo(w: World, j: number, dia: number, lr: Float32Array, f?: Record<string, number>, extraContexto = 0): number {
  const st = w.jogadores!;
  if (st.clube[j] < 0) return valorModeloComClube(w, j, dia, lr, f, extraContexto) * VM.livre;
  return valorModeloComClube(w, j, dia, lr, f, extraContexto);
}

const LIGA_CACHE = new WeakMap<World, Map<string, number>>();
/** Esquece os coeficientes guardados (depois de uma nova calibração no mesmo processo). */
export function esquecerLigas(w: World) { LIGA_CACHE.delete(w); COMPILADO.delete(w); }

// ---------------------------------------------------------------- Avaliação rápida (actualização trimestral)
// Os mesmos termos de `termos`, com os coeficientes em tabelas numéricas (sem nomes): ~60 mil jogadores por actualização.
// O teste do modelo verifica que dá o mesmo que a soma pelos nomes.
interface Compilado {
  qSeg: Float64Array; qA: Float64Array; qB: Float64Array;
  idade: Float64Array; idadeE: Float64Array; idadeL: Float64Array; forte: Float64Array; pot: Float64Array; elite: number; contrato: Float64Array;
  pos: Float64Array; posE: Float64Array; liga: Float64Array; semLiga: number;
  clube: Float64Array; clubeJovem: Float64Array; caps: number;
}
const COMPILADO = new WeakMap<World, Compilado>();
const ESC = ['gigante', 'grande', 'medio', 'pequeno'] as const;
function compilar(w: World): Compilado {
  let k = COMPILADO.get(w);
  if (k) return k;
  const C = MV.coef, b = (n: string) => C[n] ?? 0, nos = MV.nos_qualidade;
  const qSeg = new Float64Array(nos.length + 1), qA = new Float64Array(nos.length + 1), qB = new Float64Array(nos.length + 1);
  for (let i = 0; i <= nos.length; i++) { qSeg[i] = b(`q${i}`); qA[i] = i === 0 ? 0 : nos[i - 1]; qB[i] = i < nos.length ? nos[i] : Infinity; }
  const grupo = (g: Grelha, pref: string) => Float64Array.from(g.nomes.map((n) => (n ? b(`${pref}:${n}`) : 0)));
  const idade = grupo(G_IDADE, 'idade'), idadeE = grupo(G_ELITE, 'idadeE'), idadeL = grupo(G_ELITE, 'idadeL'), pot = grupo(G_POT, 'pot');
  const forte = Float64Array.from(w.ligas.map((L) => pesoForca(L.regras.forca_desportiva)));
  const contrato = Float64Array.from(G_CONTRATO.nomes.map((n) => (n ? coefContrato(n) : 0)));
  const pos = new Float64Array(POSICOES.length), posE = new Float64Array(POSICOES.length);
  POSICOES.forEach((p, i) => { const g = GRUPO_POS[p]; if (g !== 'MC') { pos[i] = b(`pos:${g}`); posE[i] = b(`posE:${g}`); } });
  const liga = Float64Array.from(w.ligas.map((L) => coefLiga(w, L.regras.id)));
  k = {
    qSeg, qA, qB, idade, idadeE, idadeL, forte, pot, elite: b('elite'), contrato, pos, posE, liga, semLiga: coefLiga(w, '—'),
    clube: Float64Array.from(ESC.map((e) => b(`clube:${e}`))), clubeJovem: Float64Array.from(ESC.map((e) => (e === 'medio' ? 0 : b(`clubeJovem:${e}`)))), caps: b('caps'),
  };
  COMPILADO.set(w, k);
  return k;
}

/** Por tabela de ranking: V_base e E de cada OVR (0–120). */
const POR_OVR = new WeakMap<Float32Array, { base: Float64Array; E: Float64Array }>();
function porOvr(K: Compilado, lr: Float32Array) {
  let t = POR_OVR.get(lr);
  if (t && (t as { k?: Compilado }).k === K) return t;
  const base = new Float64Array(121), E = new Float64Array(121);
  for (let o = 0; o <= 120; o++) {
    const q = lr[o];
    for (let i = 0; i < K.qSeg.length; i++) if (q > K.qA[i]) base[o] += K.qSeg[i] * (Math.min(q, K.qB[i]) - K.qA[i]);
    E[o] = MV.elite_ate / (MV.elite_ate + Math.exp(q));
  }
  t = Object.assign({ base, E }, { k: K });
  POR_OVR.set(lr, t);
  return t;
}

/** O mesmo que `valorModelo` sem a decomposição, pelas tabelas compiladas. */
export function valorModeloRapido(w: World, j: number, dia: number, lr: Float32Array, extra = 0): number {
  const K = compilar(w), T = porOvr(K, lr), st = w.jogadores!, c = st.clube[j];
  const idade = st.idade(j, dia);
  const ovr = Math.max(0, Math.min(120, st.ovrNat(j))), pot = Math.max(ovr, Math.min(120, st.pot[j]));
  const q = lr[ovr], qPot = lr[pot];
  let s = T.base[ovr];
  const E = T.E[ovr];
  s += interpCoef(idade, G_IDADE.centros, K.idade) + E * (K.elite + interpCoef(idade, G_ELITE.centros, K.idadeE));
  const lf = c >= 0 && w.liga[c] >= 0 ? K.forte[w.liga[c]] : 0;
  if (lf > 0) s += lf * interpCoef(idade, G_ELITE.centros, K.idadeL);
  if (q > qPot) s += interpCoef(idade, G_POT.centros, K.pot) * (q - qPot);
  s += interpCoef(Math.max(0, (st.fimContrato[j] - dia) / 365), G_CONTRATO.centros, K.contrato);
  const p = st.posNat[j];
  s += K.pos[p] + E * K.posE[p];
  const l = c >= 0 ? w.liga[c] : -1;
  s += l >= 0 ? K.liga[l] : K.semLiga;
  let contexto = 0;
  if (c >= 0) {
    const r = w.reputacao[c], E2 = VM.escaloes_clube;
    const e = r >= E2.gigante ? 0 : r >= E2.grande ? 1 : r >= E2.medio ? 2 : 3;
    contexto += K.clube[e] + (idade < MV.clube_jovem_ate + 1 ? K.clubeJovem[e] : 0);
  }
  contexto += K.caps * Math.min(1, st.internacionalizacoes[j] / MV.caps_ref);
  const c0 = guarda(contexto), c1 = guarda(contexto + extra);
  const v = Math.exp(mapear(s + c0) + c1 - c0);
  return c < 0 ? v * VM.livre : v;
}
function valorModeloComClube(w: World, j: number, dia: number, lr: Float32Array, f: Record<string, number> | undefined, extra: number): number {
  let cache = LIGA_CACHE.get(w);
  if (!cache) { cache = new Map(); LIGA_CACHE.set(w, cache); }
  // `extra` (ln F_forma, na actualização trimestral) entra na guarda de coerência com F_clube e F_visibilidade.
  let s = 0, contexto = 0;
  termos(w, j, dia, lr, (nome, x) => {
    let b: number;
    if (nome.startsWith('liga:')) {
      const id = nome.slice(5);
      b = cache!.get(id) ?? (() => { const v = coefLiga(w, id); cache!.set(id, v); return v; })();
    } else b = nome.startsWith('contrato:') ? coefContrato(nome.slice(9)) : MV.coef[nome] ?? 0;
    s += b * x;
    if (nome.startsWith('clube') || nome === 'caps') contexto += b * x;
    if (f) { const g = nome.split(/[:>]/)[0]; f[g] = (f[g] ?? 0) + b * x; }
  });
  // Guarda de coerência: F_clube × F_visibilidade × F_forma (o contexto fora da liga) limitado. A distribuição (mapa)
  // aplica-se à parte estática; a forma entra depois, com a sua guarda.
  const c0 = guarda(contexto), c1 = guarda(contexto + extra);
  const s0 = s - contexto + c0, sm = mapear(s0);
  if (f) {
    for (const k of Object.keys(f)) f[k] = Math.exp(f[k]);
    f.guarda = Math.exp(c1 - contexto - extra);
    if (extra) f.forma = Math.exp(extra);
    if (sm !== s0) f.mapa = Math.exp(sm - s0);
  }
  return Math.exp(sm + c1 - c0);
}
