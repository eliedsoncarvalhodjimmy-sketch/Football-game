// Prompt 25: auditoria e validação do valor de mercado com os dados reais (modo fm27).
// Compara o valor do jogo com:
//   (a) os casos de validação de data/validacao/ (lista do Transfermarkt de 20/12/2026 e outros casos);
//   (b) o dataset público do Transfermarkt em data/referencia/ (CC0, até 6/7/2026), ligado por nome + data de nascimento.
// Os dados de referência só servem para medir. O relatório público (docs/relatorios/) só leva agregados; a tabela por
// jogador vai para docs/relatorios/privado/ (fora do repositório).
// Uso: FUTCEO_FONTE=fm27 npx tsx scripts/valor25.ts [auditoria|calibracao] [--dias N]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { valorMercado } from '../src/mercado/valor.ts';
import { valorAlvo } from '../src/mercado/valores.ts';
import { tabelaRanking, termos, esquecerLigas, mapear } from '../src/mercado/valorModelo.ts';
import { MODELO_VALOR, VALOR_MERCADO as VM } from '../src/config/valorMercado.ts';
import { POSICOES } from '../src/config/papeis.ts';
import type { World } from '../src/engine/world.ts';

const MODO = process.argv[2] ?? 'auditoria';
const RAIZ = new URL('../', import.meta.url).pathname;

// ---------------------------------------------------------------- CSV
export function lerCsvTexto(txt: string): Record<string, string>[] {
  const linhas: string[][] = [];
  let campo = '', linha: string[] = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; }
    else if (ch === '"') aspas = true;
    else if (ch === ',') { linha.push(campo); campo = ''; }
    else if (ch === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const cab = linhas[0].map((x) => x.replace(/^\uFEFF/, ''));
  return linhas.slice(1).filter((l) => l.length === cab.length).map((l) => Object.fromEntries(cab.map((k, i) => [k, l[i]])));
}
const lerGz = (f: string) => lerCsvTexto(gunzipSync(readFileSync(f)).toString('utf8'));
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/ł/g, 'l').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

const GRUPO_REF: Record<string, string> = {
  Goalkeeper: 'GR', 'Centre-Back': 'DC', 'Left-Back': 'LAT', 'Right-Back': 'LAT', 'Defensive Midfield': 'MDC', 'Central Midfield': 'MC',
  'Left Midfield': 'MC', 'Right Midfield': 'MC', 'Attacking Midfield': 'MO', 'Left Winger': 'EXT', 'Right Winger': 'EXT', 'Centre-Forward': 'PL', 'Second Striker': 'PL',
};
export const GRUPO_JOGO: Record<string, string> = { GR: 'GR', DC: 'DC', DD: 'LAT', DE: 'LAT', ALD: 'LAT', ALE: 'LAT', MDC: 'MDC', MC: 'MC', MO: 'MO', ED: 'EXT', EE: 'EXT', PL: 'PL' };
/** Liga do jogo → competição da referência. */
const LIGA_REF: Record<string, string> = {
  ENG1: 'GB1', ESP1: 'ES1', ITA1: 'IT1', GER1: 'L1', FRA1: 'FR1', POR1: 'PO1', NED1: 'NL1', BEL1: 'BE1', TUR1: 'TR1', SCO1: 'SC1',
  AUT1: 'A1', DEN1: 'DK1', GRE1: 'GR1', UKR1: 'UKR1', RUS1: 'RU1', ENG2: 'GB2', ESP2: 'ES2', ITA2: 'IT2', GER2: 'L2', FRA2: 'FR2',
};
const escalaoLiga = (id: string) => (['ENG1', 'ESP1', 'ITA1', 'GER1', 'FRA1'].includes(id) ? 'top5' : ['POR1', 'NED1', 'BEL1', 'TUR1', 'BRA1', 'ARG1', 'ENG2'].includes(id) ? 'secundaria' : 'resto');
const grupoIdade = (i: number) => (i <= 21 ? '≤21' : i <= 24 ? '22–24' : i <= 27 ? '25–27' : i <= 30 ? '28–30' : '31+');
const med = (a: number[]) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const quant = (a: number[], q: number) => { const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.floor(q * (b.length - 1))))]; };
function spearman(x: number[], y: number[]) {
  const rk = (a: number[]) => { const o = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = new Array(a.length); for (let i = 0; i < o.length;) { let k = i; while (k + 1 < o.length && o[k + 1][0] === o[i][0]) k++; for (let t = i; t <= k; t++) r[o[t][1]] = (i + k) / 2; i = k + 1; } return r; };
  const a = rk(x), b = rk(y), n = x.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
  return c / Math.sqrt(va * vb);
}
const M = (v: number) => (v / 1e6).toFixed(v >= 1e7 ? 0 : 1);
const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;

export interface Ligacao { j: number; ref: number; nome: string; idade: number; grupo: string; liga: string; escalaoClube: string }

/** Liga os jogadores do jogo ao dataset de referência (nome + data de nascimento; nome + ano como recurso). */
export function ligarReferencia(w: World, dia: number): Ligacao[] {
  const st = w.jogadores!;
  const ref = lerGz(`${RAIZ}data/referencia/players.csv.gz`).filter((r) => r.last_season >= '2025' && Number(r.market_value_in_eur) > 0);
  const porChave = new Map<string, Record<string, string>>();
  for (const r of ref) porChave.set(`${norm(r.name)}|${r.date_of_birth.slice(0, 10)}`, r);
  const out: Ligacao[] = [];
  for (let j = 0; j < st.n; j++) {
    if (st.clube[j] < 0 || w.liga[st.clube[j]] < 0) continue;
    const d = new Date(st.nasc[j] * 864e5).toISOString().slice(0, 10);
    const r = porChave.get(`${norm(st.nomes[j])}|${d}`);
    if (!r) continue;
    const lid = w.ligas[w.liga[st.clube[j]]].regras.id;
    out.push({ j, ref: Number(r.market_value_in_eur), nome: st.nomes[j], idade: st.idade(j, dia), grupo: GRUPO_JOGO[POSICOES[st.posNat[j]]], liga: lid, escalaoClube: escalaoClube(w, st.clube[j]) });
  }
  return out;
}

export function escalaoClube(w: World, c: number): string {
  const r = w.reputacao[c];
  return r >= 88 ? 'gigante' : r >= 78 ? 'grande' : r >= 65 ? 'médio' : 'pequeno';
}

/** Casos de validação: anexo do Transfermarkt (20/12/2026) e data/validacao/casos.csv (editável). */
export interface Caso { nome: string; clube: string; valor: number; tol: number; max: number; origem: string }
export function lerCasos(): Caso[] {
  const out: Caso[] = [];
  const f1 = `${RAIZ}data/validacao/tm_20dez2026_validacao.csv`;
  if (existsSync(f1)) for (const r of lerCsvTexto(readFileSync(f1, 'utf8'))) out.push({ nome: r.jogador, clube: r.clube, valor: Number(r.valor_tm_eur_milhoes) * 1e6, tol: 0.1, max: 0.2, origem: 'anexo' });
  const f2 = `${RAIZ}data/validacao/casos.csv`;
  if (existsSync(f2)) for (const r of lerCsvTexto(readFileSync(f2, 'utf8'))) if (!out.some((c) => norm(c.nome) === norm(r.jogador))) out.push({ nome: r.jogador, clube: r.clube, valor: Number(r.valor_eur_milhoes) * 1e6, tol: 0.15, max: 0.15, origem: r.tipo || 'caso' });
  return out;
}

/** Jogador do jogo para um caso (nome normalizado; com vários, o do clube indicado, senão o de maior OVR). */
export function acharJogador(w: World, nome: string, clube: string): number {
  const st = w.jogadores!, n = norm(nome), cands: number[] = [];
  for (let j = 0; j < st.n; j++) if (norm(st.nomes[j]) === n) cands.push(j);
  if (!cands.length) {
    // Alcunha/nome curto (Gabriel, Rayan, Pedri, Estêvão…): o apelido do jogo contém o nome, no clube indicado.
    for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0 && (` ${norm(st.nomes[j])} `).includes(` ${n} `) && norm(w.clubes[st.clube[j]].nome).includes(norm(clube).split(' ')[0])) cands.push(j);
  }
  if (!cands.length) return -1;
  const noClube = cands.filter((j) => st.clube[j] >= 0 && norm(w.clubes[st.clube[j]].nome).includes(norm(clube).split(' ').slice(-1)[0]));
  const lista = noClube.length ? noClube : cands;
  return lista.sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
}

// ---------------------------------------------------------------- Calibração (mínimos quadrados ponderados em ln)
/** Resolve (A + λD) x = b por eliminação de Gauss com pivô parcial. */
function resolver(A: Float64Array[], b: Float64Array): Float64Array {
  const n = b.length, M2 = A.map((r, i) => { const x = new Float64Array(n + 1); x.set(r); x[n] = b[i]; return x; });
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M2[r][c]) > Math.abs(M2[p][c])) p = r;
    [M2[c], M2[p]] = [M2[p], M2[c]];
    const d = M2[c][c] || 1e-12;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M2[r][c] / d; if (f) for (let k = c; k <= n; k++) M2[r][k] -= f * M2[c][k]; }
  }
  return Float64Array.from(M2.map((r, i) => r[n] / (r[i] || 1e-12)));
}

/** Ajusta os coeficientes do modelo (ln valor) aos valores reais: dataset ligado, com o anexo por cima (é mais recente).
 *  Peso 1 + (valor/1 M€)^0,35 / 2 (o topo pesa mais; o anexo 3×); ridge pequeno fora das ligas. Escreve config/valorModelo.json. */
function calibrar(w: World, dia: number, lig: Ligacao[], anexo: Map<number, number>) {
  const lr = tabelaRanking(w);
  const alvo = new Map<number, number>(lig.map((l) => [l.j, l.ref]));
  for (const [j, v] of anexo) alvo.set(j, v);
  const idx = new Map<string, number>(), linhas: { t: [number, number][]; y: number; p: number }[] = [];
  const N = new Map<string, number>(), emAnexo: boolean[] = [];
  for (const [j, v] of alvo) {
    if (w.jogadores!.clube[j] < 0) continue;
    const t: [number, number][] = [];
    termos(w, j, dia, lr, (nome, x) => { if (!idx.has(nome)) idx.set(nome, idx.size); t.push([idx.get(nome)!, x]); if (nome.startsWith('liga:')) N.set(nome, (N.get(nome) ?? 0) + 1); });
    emAnexo.push(anexo.has(j));
    linhas.push({ t, y: Math.log(v), p: (1 + (v / 1e6) ** 0.35 / 2) * (anexo.has(j) ? 3 : 1) });
  }
  const n = idx.size, nomes = [...idx.keys()];
  const pw = linhas.map((l) => l.p);
  // Limites (guarda de coerência e regras do prompt): F_clube dentro da guarda; o efeito extra nos jovens com o sinal
  // do escalão (mais forte nos jovens, nunca ao contrário). Conjunto activo: fixa no limite e volta a ajustar.
  const G = VM.guarda_contexto, folgaCaps = 0.06, AMPLITUDE = Math.log(G[1] / G[0]) - folgaCaps;
  const lim: Record<string, [number, number]> = {
    'clube:medio': [0, 0], 'clube:gigante': [0, AMPLITUDE - 0.15], 'clube:grande': [0, AMPLITUDE - 0.15], 'clube:pequeno': [-0.15, 0],
    'clubeJovem:gigante': [0, 0.1], 'clubeJovem:grande': [0, 0.1], 'clubeJovem:pequeno': [-0.1, 0], caps: [0, folgaCaps], 'contrato:2–3': [-0.3, 0], 'contrato:1–2': [-0.5, 0], 'contrato:0,5–1': [-0.8, 0], 'contrato:<0,5': [-1.2, 0], 'posE:GR': [-3, VM.gr_elite_max], ...Object.fromEntries(Array.from({ length: 8 }, (_, k) => [`q${k}`, [-6, 0] as [number, number]])),
  };
  let x = new Float64Array(n);
  {
  const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
  linhas.forEach(({ t, y }, r) => { const p = pw[r]; for (const [i, xi] of t) { b[i] += p * xi * y; for (const [k, xk] of t) A[i][k] += p * xi * xk; } });
  const sp = pw.reduce((a, v) => a + v, 0) / pw.length;
  nomes.forEach((nm, i) => { A[i][i] += (nm.startsWith('liga:') ? 0.5 : nm.startsWith('clubeJovem') ? 20 : 2) * sp; });
  // Curvas de idade suaves: penalização das segundas diferenças entre grupos vizinhos (a referência vale 0). Sem isto, as
  // idades soltas saem aos saltos (+0,47 aos 28, +0,02 aos 29) e, interpoladas, fazem o valor cair 40% num ano.
  const SUAVE = Number(process.env.SUAVE ?? 0.05) * pw.reduce((a, v) => a + v, 0);
  const curvas: string[][] = [
    MODELO_VALOR.idades.map(([, g]) => (g === MODELO_VALOR.idade_ref ? '' : `idade:${g}`)),
    MODELO_VALOR.idades_elite.map(([, g]) => (g ? `idadeE:${g}` : '')),
    MODELO_VALOR.idades_elite.map(([, g]) => (g ? `idadeL:${g}` : '')),
    [...MODELO_VALOR.idades_potencial.map(([, g]) => `pot:${g}`), ''],
  ];
  for (const cv of curvas) for (let k = 1; k + 1 < cv.length; k++) {
    const d: [number, number][] = [];
    [[cv[k - 1], 1], [cv[k], -2], [cv[k + 1], 1]].forEach(([nm, c]) => { if (nm && idx.has(nm as string)) d.push([idx.get(nm as string)!, c as number]); });
    for (const [i, ci2] of d) for (const [k2, ck] of d) A[i][k2] += SUAVE * ci2 * ck;
  }
  const fixo = new Map<number, number>();
  for (let it = 0; it < 40; it++) {
    const A2 = A.map((r) => Float64Array.from(r)), b2 = Float64Array.from(b);
    for (const [i, val] of fixo) for (let k = 0; k < n; k++) { b2[k] -= A[k][i] * val; A2[k][i] = 0; }
    for (const [i, val] of fixo) { A2[i].fill(0); A2[i][i] = 1; b2[i] = val; }
    x = resolver(A2, b2) as Float64Array<ArrayBuffer>;
    let mudou = false;
    // Liberta os fixos cujo gradiente aponta para dentro (condições KKT); fixa os livres que saem dos limites.
    for (const [i, val] of [...fixo]) {
      let g = -b[i]; for (let k = 0; k < n; k++) g += A[i][k] * x[k];
      const L = lim[nomes[i]];
      if ((val === L[0] && g < -1e-9 && L[0] !== L[1]) || (val === L[1] && g > 1e-9 && L[0] !== L[1])) { fixo.delete(i); mudou = true; }
    }
    if (mudou) continue;
    nomes.forEach((nm, i) => { const L = lim[nm]; if (!L || fixo.has(i)) return; if (x[i] < L[0] - 1e-9) { fixo.set(i, L[0]); mudou = true; } else if (x[i] > L[1] + 1e-9) { fixo.set(i, L[1]); mudou = true; } });
    if (!mudou) break;
  }
  }
  // Afinação pelas medianas (os critérios são medianas): por família (posição, idade, escalão do clube, liga), soma ao
  // coeficiente de cada categoria a mediana do resíduo (ln) dos seus jogadores; a categoria de referência passa às ligas.
  // Os limites (guarda) mantêm-se. Cinco voltas.
  const predL = (t: [number, number][]) => { let s2 = 0; for (const [i, xi] of t) s2 += x[i] * xi; return s2; };
  // Previsão do jogo: a linear passada pelo mapa da distribuição (refeito em cada ciclo).
  MODELO_VALOR.mapa = [];
  const pred = (t: [number, number][]) => mapear(predL(t));
  // (A idade fica de fora: a curva suave da regressão não se mexe grupo a grupo.)
  const familias: [string, string][] = [['pos:', 'pos:MC'], ['clube:', ''], ['liga:', '']];
  const medianaR = (rs: number[]) => med(rs);
  // Medianas por família e nível do topo (anexo) alternados até se acertarem um ao outro: o ajuste da elite, feito só no
  // fim, desfazia as medianas das ligas e clubes grandes (ENG1 −26%, gigantes −22%).
  for (let ciclo = 0; ciclo < Number(process.env.CICLOS ?? 6); ciclo++) {
  MODELO_VALOR.mapa = construirMapa(linhas.map(({ t }) => predL(t)), linhas.map(({ y }) => y));
  for (let volta = 0; volta < 5; volta++) for (const [fam, ref] of familias) {
    const res = new Map<string, number[]>();
    for (const { t, y } of linhas) {
      const s2 = pred(t); let cat = ref; for (const [i] of t) if (nomes[i].startsWith(fam)) cat = nomes[i];
      if (!cat) continue;
      if (!res.has(cat)) res.set(cat, []); res.get(cat)!.push(y - s2);
    }
    for (const [cat, rs] of res) {
      if (rs.length < 25) continue;
      const m = medianaR(rs) * 0.8;
      if (cat === ref) { nomes.forEach((nm, i) => { if (nm.startsWith('liga:')) x[i] += m; else if (nm.startsWith(fam)) x[i] -= m; }); continue; }
      const i = idx.get(cat)!; const L = lim[cat];
      x[i] = L ? Math.max(L[0], Math.min(L[1], x[i] + m)) : x[i] + m;
    }
  }
  // O anexo (20/12/2026, o mais recente) fixa o nível do topo: o termo de elite leva a mediana do seu resíduo.
  {
    const rs: number[] = [], es: number[] = [], ie = idx.get('elite')!;
    linhas.forEach(({ t, y }, r) => { if (!emAnexo[r]) return; const s2 = pred(t); let e = 0; for (const [i, xi] of t) if (i === ie) e = xi; rs.push(y - s2); es.push(e); });
    if (rs.length) x[ie] += med(rs) / Math.max(0.3, med(es));
  }
  }
  // F_clube relativo ao meio da guarda (dentro da liga): desloca os escalões e compensa nas ligas (mesmo ajuste).
  const ci = (k: string) => (idx.has(k) ? x[idx.get(k)!] : 0);
  const desvio = (ci('clube:gigante') + ci('clube:pequeno')) / 2 - (Math.log(G[0]) + Math.log(G[1])) / 2;
  nomes.forEach((nm, i) => { if (nm.startsWith('clube:')) x[i] -= desvio; else if (nm.startsWith('liga:')) x[i] += desvio; });
  const coef: Record<string, number> = {};
  nomes.forEach((nm, i) => { coef[nm] = Math.round(x[i] * 1e4) / 1e4; });
  // Ligas com poucos jogadores ligados: o coeficiente vem da regressão (força, riqueza); com ≥ 25, o calibrado.
  const ligasFit: { c: number; f: number; r: number; n: number }[] = [];
  for (const nm of nomes) if (nm.startsWith('liga:')) {
    const L = w.ligas.find((l) => l.regras.id === nm.slice(5));
    if (L && (N.get(nm) ?? 0) >= 25) ligasFit.push({ c: coef[nm], f: L.regras.forca_desportiva, r: L.regras.indice_riqueza, n: Math.min(400, N.get(nm)!) });
  }
  const A3 = Array.from({ length: 3 }, () => new Float64Array(3)), b3 = new Float64Array(3);
  for (const l of ligasFit) { const v = [1, l.f, l.r]; for (let i = 0; i < 3; i++) { b3[i] += l.n * v[i] * l.c; for (let k = 0; k < 3; k++) A3[i][k] += l.n * v[i] * v[k]; } }
  const r3 = resolver(A3, b3);
  for (const nm of nomes) if (nm.startsWith('liga:') && (N.get(nm) ?? 0) < 25) delete coef[nm];
  // Resíduo ponderado (diagnóstico).
  let sse = 0, sw = 0;
  for (const { t, y, p } of linhas) { sse += p * (y - pred(t)) ** 2; sw += p; }
  const json = { coef, mapa: MODELO_VALOR.mapa, liga_sem_dados: { a: +r3[0].toFixed(4), b_forca: +r3[1].toFixed(5), b_riqueza: +r3[2].toFixed(5) }, meta: { calibrado_em: new Date(dia * 864e5).toISOString().slice(0, 10), n: linhas.length, rmse_ln: +Math.sqrt(sse / sw).toFixed(3), fonte: 'Transfermarkt (dataset público CC0 até 6/2026) + anexo de 20/12/2026' } };
  writeFileSync(`${RAIZ}src/config/valorModelo.json`, JSON.stringify(json, null, 1) + '\n');
  Object.assign(MODELO_VALOR, json);
  console.log(`calibração: ${linhas.length} jogadores, ${n} termos, rmse(ln) ${json.meta.rmse_ln}; ligas sem dados: ${JSON.stringify(json.liga_sem_dados)}`);
}

/** Mapa da distribuição: quantis das previsões (ln) → quantis do real (ln), com nós mais finos no topo (pelo lugar:
 *  o 1.º previsto ↔ o 1.º real, …). Cada nó é a média de uma janela à volta; o real fica monótono. */
function construirMapa(ps: number[], ys: number[]): [number, number][] {
  const P = [...ps].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), n = P.length;
  const janela = (i: number, r: number): [number, number] => {
    const a = Math.max(0, i - r), b = Math.min(n - 1, i + r);
    let sp = 0, sy = 0; for (let k = a; k <= b; k++) { sp += P[k]; sy += Y[k]; }
    return [sp / (b - a + 1), sy / (b - a + 1)];
  };
  const nos: [number, number][] = [];
  for (const q of [0.002, 0.01, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.94, 0.97, 0.985]) nos.push(janela(Math.round(q * (n - 1)), Math.max(2, Math.round(0.004 * n))));
  for (const k of [100, 50, 25, 12, 6, 3, 1]) nos.push(janela(n - k, Math.max(0, Math.floor(k / 3))));
  nos.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [p, y] of nos) {
    if (out.length && p <= out[out.length - 1][0] + 1e-6) continue;
    out.push([+p.toFixed(4), +Math.max(y, out.length ? out[out.length - 1][1] : -Infinity).toFixed(4)]);
  }
  return out;
}

/** data/validacao/casos.csv: 30 casos fora do anexo (guarda-redes, ligas fora das 5 grandes, clubes pequenos,
 *  veteranos), com o valor do dataset de referência. Escolha determinística: os mais valiosos de cada tipo. */
function escreverCasos(w: World, dia: number) {
  const st = w.jogadores!, anexo = new Set(lerCasos().filter((c) => c.origem === 'anexo').map((c) => norm(c.nome)));
  const lig = ligarReferencia(w, dia).filter((l) => !anexo.has(norm(l.nome))).sort((a, b) => b.ref - a.ref);
  const usados = new Set<number>(), out: string[] = ['jogador,clube,valor_eur_milhoes,tipo'];
  const tipo = (nome: string, n: number, f: (l: Ligacao) => boolean) => {
    for (const l of lig) { if (n <= 0) break; if (usados.has(l.j) || !f(l)) continue; usados.add(l.j); n--; out.push(`"${l.nome}","${w.clubes[st.clube[l.j]].nome}",${+(l.ref / 1e6).toFixed(2)},${nome}`); }
  };
  tipo('guarda-redes', 8, (l) => l.grupo === 'GR');
  tipo('liga fora das 5 grandes', 8, (l) => escalaoLiga(l.liga) !== 'top5');
  tipo('clube pequeno', 7, (l) => l.escalaoClube === 'pequeno' && escalaoLiga(l.liga) === 'top5');
  tipo('veterano', 7, (l) => l.idade >= 32);
  mkdirSync(`${RAIZ}data/validacao`, { recursive: true });
  writeFileSync(`${RAIZ}data/validacao/casos.csv`, out.join('\n') + '\n');
  console.log(`casos.csv: ${out.length - 1} casos`);
}

async function main() {
  const s = new Sessao(fontePacotes());
  const paises = await s.novoMundo(2026);
  s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[5].id, { nome: 'Auditoria', perfilDono: 'dono-banca' });
  const dias = Number(process.argv[process.argv.indexOf('--dias') + 1] || 0);
  for (let d = 0; d < dias; d++) s.avancarDia();
  const w = s.w!, st = w.jogadores!, dia = s.hoje, infl = w.economia!.inflacao;
  if (MODO === 'calibracao') {
    const anexo = new Map<number, number>();
    for (const c of lerCasos()) if (c.origem === 'anexo') { const j = acharJogador(w, c.nome, c.clube); if (j >= 0) anexo.set(j, c.valor); }
    calibrar(w, dia, ligarReferencia(w, dia), anexo);
    // Os valores guardados no início do mundo vêm da calibração antiga: recalculam-se com a nova.
    esquecerLigas(w);
    w.mercado!.valores.iniciar(w, dia);
  }
  const v = (j: number) => valorMercado(w, j, dia, infl);
  if (MODO === 'casos') { escreverCasos(w, dia); return; }
  const fac = (j: number): Record<string, number> => { const f: Record<string, number> = {}; valorAlvo(w, j, dia, infl, 0, 1, f); return f; };
  const linhas: string[] = [], priv: string[] = [];

  // ---- casos
  const casos = lerCasos();
  const resC: { c: Caso; j: number; jogo: number; d: number }[] = [];
  for (const c of casos) { const j = acharJogador(w, c.nome, c.clube); resC.push({ c, j, jogo: j >= 0 ? v(j) : NaN, d: j >= 0 ? v(j) / c.valor - 1 : NaN }); }
  const achados = resC.filter((r) => r.j >= 0), anexo = achados.filter((r) => r.c.origem === 'anexo');
  const dentro = (r: typeof resC[number]) => Math.abs(r.d) <= r.c.tol, dentroMax = (r: typeof resC[number]) => Math.abs(r.d) <= r.c.max;
  linhas.push(`## Casos de validação (${MODO}, dia ${new Date(dia * 864e5).toISOString().slice(0, 10)})`, '');
  linhas.push(`- Casos: ${casos.length}; encontrados no jogo: ${achados.length} (anexo: ${anexo.length} de ${casos.filter((c) => c.origem === 'anexo').length}).`);
  linhas.push(`- Anexo: mediana do desvio ${pct(med(anexo.map((r) => r.d)))}, mediana do |desvio| ${pct(med(anexo.map((r) => Math.abs(r.d))))}; dentro de ±10%: ${anexo.filter(dentro).length}; dentro de ±20%: ${anexo.filter(dentroMax).length}; acima de +20%: ${anexo.filter((r) => r.d > 0.2).length}; abaixo de −20%: ${anexo.filter((r) => r.d < -0.2).length}.`);
  const outros = achados.filter((r) => r.c.origem !== 'anexo');
  if (outros.length) linhas.push(`- Outros casos: dentro de ±15%: ${outros.filter(dentro).length} de ${outros.length}; mediana do |desvio| ${pct(med(outros.map((r) => Math.abs(r.d))))}.`);
  linhas.push('');
  priv.push(`## Casos de validação (${MODO})`, '', '| Jogador | Clube (jogo) | Idade | Pos. | OVR | POT | Real (M€) | Jogo (M€) | Desvio | Factores |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const r of resC) {
    if (r.j < 0) { priv.push(`| ${r.c.nome} | — não encontrado | | | | | ${M(r.c.valor)} | | | |`); continue; }
    const f = fac(r.j);
    priv.push(`| ${r.c.nome} | ${st.clube[r.j] >= 0 ? w.clubes[st.clube[r.j]].nome : 'livre'} | ${Math.floor(st.idade(r.j, dia))} | ${POSICOES[st.posNat[r.j]]} | ${st.ovrNat(r.j)} | ${st.pot[r.j]} | ${M(r.c.valor)} | ${M(r.jogo)} | ${pct(r.d)} | ${Object.entries(f).map(([k, x]) => `${k} ${typeof x === 'number' ? (Math.abs(x) >= 1000 ? M(x) : x.toFixed(2)) : x}`).join(', ')} |`);
  }
  priv.push('');

  // ---- referência
  if (existsSync(`${RAIZ}data/referencia/players.csv.gz`)) {
    const lig = ligarReferencia(w, dia);
    // O anexo (20/12/2026) prevalece sobre o dataset (até 6/2026) nos jogadores que tem.
    const anexoJ = new Map(resC.filter((r) => r.j >= 0 && r.c.origem === 'anexo').map((r) => [r.j, r.c.valor]));
    for (const l of lig) if (anexoJ.has(l.j)) l.ref = anexoJ.get(l.j)!;
    const refFm = lig.filter((l) => st.valorRef[l.j] > 0);
    const xs = lig.map((l) => v(l.j)), ys = lig.map((l) => l.ref);
    linhas.push('## Dataset de referência (Transfermarkt, CC0, até 6/7/2026)', '');
    linhas.push(`- Jogadores ligados (nome + nascimento): ${lig.length}. Spearman ${spearman(xs, ys).toFixed(3)}. Razão jogo/real: mediana ${med(lig.map((l, i) => xs[i] / l.ref)).toFixed(2)}, P10 ${quant(lig.map((l, i) => xs[i] / l.ref), 0.1).toFixed(2)}, P90 ${quant(lig.map((l, i) => xs[i] / l.ref), 0.9).toFixed(2)}.`);
    linhas.push(`- Referência de tecto: o valor do próprio FM27 (não entra no jogo) contra o mesmo real tem Spearman ${spearman(refFm.map((l) => st.valorRef[l.j]), refFm.map((l) => l.ref)).toFixed(3)} (${refFm.length} jogadores).`);
    linhas.push(`- Percentis do valor (ligados): real P10 ${M(quant(ys, 0.1))} / P50 ${M(med(ys))} / P90 ${M(quant(ys, 0.9))} M€; jogo P10 ${M(quant(xs, 0.1))} / P50 ${M(med(xs))} / P90 ${M(quant(xs, 0.9))} M€.`);
    // Top 100 real (entre os ligados)
    const top = lig.map((l, i) => ({ l, x: xs[i] })).sort((a, b) => b.l.ref - a.l.ref).slice(0, 100);
    const dt = top.map((t) => t.x / t.l.ref - 1);
    linhas.push(`- Top 100 real (ligados): mediana do desvio ${pct(med(dt))}, |desvio| mediano ${pct(med(dt.map(Math.abs)))}; dentro de ±20%: ${dt.filter((d) => Math.abs(d) <= 0.2).length}; acima do tecto de 300 M€: ${top.filter((t) => t.x > 300e6).length}.`, '');
    const tabela = (titulo: string, chave: (l: Ligacao) => string) => {
      const g = new Map<string, number[][]>();
      lig.forEach((l, i) => { const k = chave(l); if (!g.has(k)) g.set(k, [[], []]); g.get(k)![0].push(xs[i]); g.get(k)![1].push(l.ref); });
      linhas.push(`### Por ${titulo}`, '', '| Grupo | N | Mediana real (M€) | Mediana jogo (M€) | Desvio |', '|---|---|---|---|---|');
      for (const [k, [a, b]] of [...g].sort()) if (a.length >= 15) linhas.push(`| ${k} | ${a.length} | ${M(med(b))} | ${M(med(a))} | ${pct(med(a) / med(b) - 1)} |`);
      linhas.push('');
    };
    tabela('idade', (l) => grupoIdade(l.idade));
    tabela('posição', (l) => l.grupo);
    tabela('escalão de liga', (l) => escalaoLiga(l.liga));
    tabela('escalão do clube', (l) => l.escalaoClube);
    tabela('liga', (l) => l.liga);
    tabela('posição × idade × escalão de liga', (l) => `${l.grupo} · ${grupoIdade(l.idade)} · ${escalaoLiga(l.liga)}`);
    // Amostra de 30: 10 jovens (≤ 21) de potencial alto, 10 do topo, 10 veteranos (≥ 31), pelos valores reais.
    const ordem = lig.map((l, i) => ({ l, x: xs[i] })).sort((a, b) => b.l.ref - a.l.ref);
    const grupos: [string, typeof ordem][] = [
      ['jovens ≤ 21 (potencial alto)', ordem.filter((t) => t.l.idade < 22 && st.pot[t.l.j] - st.ovrNat(t.l.j) >= 8).slice(0, 10)],
      ['topo', ordem.slice(0, 10)],
      ['veteranos ≥ 31', ordem.filter((t) => t.l.idade >= 31).slice(0, 10)],
    ];
    const chaves = ['idade', 'pot', 'liga', 'clube'];
    linhas.push('### Amostra de 30 (agregados por grupo)', '', `| Grupo | Mediana real (M€) | Mediana jogo (M€) | Desvio mediano | ${chaves.map((k) => `${k} médio`).join(' | ')} |`, `|---|---|---|---|${chaves.map(() => '---|').join('')}`);
    priv.push('## Amostra de 30', '', '| Grupo | Jogador | Idade | Pos. | Liga | OVR | POT | Real | Jogo | Desvio | Factores |', '|---|---|---|---|---|---|---|---|---|---|---|');
    for (const [g, ts] of grupos) {
      const fs = ts.map((t) => fac(t.l.j));
      const avg = (k: string) => (fs.reduce((a, f) => a + (f[k] ?? 1), 0) / fs.length).toFixed(2);
      linhas.push(`| ${g} | ${M(med(ts.map((t) => t.l.ref)))} | ${M(med(ts.map((t) => t.x)))} | ${pct(med(ts.map((t) => t.x / t.l.ref - 1)))} | ${chaves.map(avg).join(' | ')} |`);
      ts.forEach((t, i) => { const f = fs[i]; priv.push(`| ${g} | ${t.l.nome} | ${Math.floor(t.l.idade)} | ${POSICOES[st.posNat[t.l.j]]} | ${t.l.liga} | ${st.ovrNat(t.l.j)} | ${st.pot[t.l.j]} | ${M(t.l.ref)} | ${M(t.x)} | ${pct(t.x / t.l.ref - 1)} | ${Object.entries(f).map(([k, x]) => `${k} ${Math.abs(x) >= 1000 ? M(x) : x.toFixed(2)}`).join(', ')} |`); });
    }
    linhas.push(''); priv.push('');
    const cont = (l: Ligacao) => { const a = (st.fimContrato[l.j] - dia) / 365; return a < 1 ? '<1' : a < 2 ? '1–2' : a < 3 ? '2–3' : '3+'; };
    tabela('anos de contrato', (l) => cont(l));
  }
  const pasta = `${RAIZ}docs/relatorios/`;
  mkdirSync(`${pasta}privado`, { recursive: true });
  writeFileSync(`${pasta}privado/prompt25-${MODO}-medidas.md`, [...linhas, ...priv].join('\n'));
  console.log(linhas.join('\n'));
}
if (process.argv[1]?.endsWith('valor25.ts')) void main();
