// Prompt 20, Bloco 7: tabelas económicas no editor (receitas reais, ligas, inscrição, fair play, prémios continentais e de
// taças). Exportar e importar em CSV, validar (colunas, números, moedas) e avisar quando um valor editado é [C] ou quando
// uma âncora sai de ±10% do valor de origem. Puro: o ecrã só desenha. As tabelas são da compilação: a importação produz
// o JSON/CSV a colocar em src/config/ (DECISIONS 289).
import LIGAS from '../config/ligas_economia.json';
import INSCRICAO from '../config/regras_inscricao.json';
import FAIR from '../config/fair_play.json';
import CONT from '../config/premios_continentais.json';
import TACAS from '../config/premios_tacas.json';
import { lerAncoras, ancorasParaCsv, COLUNAS_ANCORAS } from '../economia/receitasReais.ts';
import { validarMoedasTexto, validarMoedasObjecto, CAMBIOS, type ProblemaMoeda } from '../economia/moedas.ts';
import { RECEITAS_REAIS_CSV } from '../config/receitasReaisDados.ts';

export const TABELAS_ECO = {
  receitas_reais: 'Receitas reais (âncoras)',
  ligas_economia: 'Ligas: TV, contratos e pára-quedas',
  regras_inscricao: 'Regras de inscrição',
  fair_play: 'Fair play',
  premios_continentais: 'Prémios continentais',
  premios_tacas: 'Prémios das taças',
} as const;
export type TabelaEco = keyof typeof TABELAS_ECO;

const JSONS: Record<Exclude<TabelaEco, 'receitas_reais'>, unknown> = {
  ligas_economia: LIGAS, regras_inscricao: INSCRICAO, fair_play: FAIR, premios_continentais: CONT, premios_tacas: TACAS,
};
const TOL_ANCORA = 0.1;

export interface ResultadoTabela { erros: string[]; avisos: string[]; moedas: ProblemaMoeda[]; alteradas: number; json: unknown | null; csv: string }

// ---------------------------------------------------------------- CSV (com aspas para vírgulas)

const aspas = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
export function partirLinhaCsv(l: string): string[] {
  const out: string[] = [];
  let cur = '', q = false;
  for (let i = 0; i < l.length; i++) {
    const ch = l[i];
    if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

const ehC = (conf: string) => /\bC\b|\[C/.test(conf);

// ---------------------------------------------------------------- formato longo (tabelas JSON)

interface Linha { chave: string; campo: string; valor: string; confianca: string }

/** Confiança herdada: o campo 'confianca' mais próximo; [C] também se o texto o disser. */
function achatar(obj: unknown): Linha[] {
  const out: Linha[] = [];
  const ehObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  const visitar = (v: unknown, caminho: string[], nChave: number, conf: string) => {
    if (ehObj(v)) {
      const c = typeof v.confianca === 'string' ? v.confianca : conf;
      // Um mapa de objectos no topo (ligas, países, competições) entra na chave: "ligas.ITA2".
      const n = caminho.length === 1 && Object.entries(v).filter(([k]) => !k.startsWith('_')).every(([, x]) => ehObj(x)) ? 2 : nChave;
      for (const [k, x] of Object.entries(v)) if (!k.startsWith('_')) visitar(x, [...caminho, k], n, c);
      return;
    }
    const valor = v === null ? 'null' : typeof v === 'string' ? v : JSON.stringify(v);
    const conf2 = /\[C/.test(valor) && !ehC(conf) ? `${conf} [C]`.trim() : conf;
    out.push({ chave: caminho.slice(0, nChave).join('.'), campo: caminho.slice(nChave).join('.'), valor, confianca: conf2 });
  };
  if (ehObj(obj)) for (const [k, x] of Object.entries(obj)) if (!k.startsWith('_')) visitar(x, [k], 1, '');
  return out;
}

export function tabelaParaCsv(id: TabelaEco): string {
  if (id === 'receitas_reais') return RECEITAS_REAIS_CSV;
  const ls = achatar(JSONS[id]);
  return ['chave,campo,valor,confianca', ...ls.map((l) => [l.chave, l.campo, l.valor, l.confianca].map(aspas).join(','))].join('\n') + '\n';
}


/** Escreve `valor` no caminho chave.campo de uma cópia do objecto. */
function escrever(obj: Record<string, unknown>, chave: string, campo: string, valor: unknown) {
  const partes = [...chave.split('.'), ...(campo ? campo.split('.') : [])];
  let o = obj as Record<string, unknown>;
  for (const p of partes.slice(0, -1)) o = o[p] as Record<string, unknown>;
  o[partes.at(-1)!] = valor;
}

/** Valida e aplica um CSV de uma tabela (sem tocar na configuração em uso). */
export function importarCsvTabela(id: TabelaEco, csv: string): ResultadoTabela {
  const erros: string[] = [], avisos: string[] = [];
  const linhas = csv.replace(/^﻿/, '').trim().split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return { erros: ['Ficheiro vazio.'], avisos, moedas: [], alteradas: 0, json: null, csv };
  const moedas = validarMoedasTexto(TABELAS_ECO[id], csv, true);
  if (id === 'receitas_reais') return importarAncoras(linhas, csv, moedas);

  const cab = partirLinhaCsv(linhas[0]);
  if (['chave', 'campo', 'valor'].some((k) => !cab.includes(k))) return { erros: ['Colunas esperadas: chave, campo, valor, confianca.'], avisos, moedas, alteradas: 0, json: null, csv };
  const orig = new Map(achatar(JSONS[id]).map((l) => [`${l.chave}|${l.campo}`, l]));
  const novo = structuredClone(JSONS[id]) as Record<string, unknown>;
  let alteradas = 0;
  linhas.slice(1).forEach((l, i) => {
    const v = partirLinhaCsv(l), g = (k: string) => v[cab.indexOf(k)] ?? '';
    const k = `${g('chave')}|${g('campo')}`, o = orig.get(k);
    if (!o) { erros.push(`linha ${i + 2}: ${g('chave')}.${g('campo')} não existe nesta tabela.`); return; }
    const val = g('valor');
    if (val === o.valor) return;
    let novoV: unknown = val;
    const numOrig = o.valor !== 'null' && !Number.isNaN(Number(o.valor)) && o.valor.trim() !== '';
    if (val === 'null') novoV = null;
    else if (numOrig || /^[[{]|^(true|false)$/.test(o.valor)) {
      try { novoV = JSON.parse(val); } catch { erros.push(`linha ${i + 2}: "${val}" não é um valor válido para ${g('campo')}.`); return; }
      if (numOrig && (typeof novoV !== 'number' || !Number.isFinite(novoV))) { erros.push(`linha ${i + 2}: ${g('campo')} tem de ser um número.`); return; }
      if (numOrig && (novoV as number) < 0) { erros.push(`linha ${i + 2}: ${g('campo')} não pode ser negativo.`); return; }
    }
    escrever(novo, g('chave'), g('campo'), novoV);
    alteradas++;
    if (ehC(o.confianca)) avisos.push(`${g('chave')}.${g('campo')}: valor [C] editado (${o.valor} → ${val}).`);
  });
  moedas.push(...validarMoedasObjecto(TABELAS_ECO[id], novo));
  return { erros, avisos, moedas, alteradas, json: erros.length ? null : novo, csv };
}

function importarAncoras(linhas: string[], csv: string, moedas: ProblemaMoeda[]): ResultadoTabela {
  const erros: string[] = [], avisos: string[] = [];
  const cab = partirLinhaCsv(linhas[0]);
  const falta = COLUNAS_ANCORAS.filter((c) => !cab.includes(c));
  if (falta.length) return { erros: [`Faltam colunas: ${falta.join(', ')}.`], avisos, moedas, alteradas: 0, json: null, csv };
  const orig = new Map(lerAncoras().map((a) => [a.clube_id, a]));
  const cambio = new Map(CAMBIOS.map((c) => [c.moeda, c.eur_por_unidade]));
  const vistos = new Set<string>();
  let alteradas = 0;
  linhas.slice(1).forEach((l, i) => {
    const v = partirLinhaCsv(l), g = (k: string) => v[cab.indexOf(k)] ?? '';
    const id = g('clube_id'), n = (k: string) => Number(g(k));
    if (!id) { erros.push(`linha ${i + 2}: clube_id vazio.`); return; }
    if (vistos.has(id)) { erros.push(`linha ${i + 2}: ${id} repetido.`); return; }
    vistos.add(id);
    for (const k of ['receita_recorrente_original', 'cambio_medio_do_ano', 'receita_recorrente_eur']) if (!(n(k) > 0)) erros.push(`linha ${i + 2}: ${k} tem de ser um número positivo.`);
    for (const k of ['comercial_eur', 'matchday_eur', 'tv_eur']) if (g(k) !== '' && !(n(k) >= 0)) erros.push(`linha ${i + 2}: ${k} tem de ser um número.`);
    const m = g('moeda_original');
    if (m !== 'EUR' && !cambio.has(m)) erros.push(`linha ${i + 2}: moeda ${m} sem câmbio em cambios.json.`);
    const calc = n('receita_recorrente_original') * n('cambio_medio_do_ano');
    if (calc > 0 && Math.abs(calc - n('receita_recorrente_eur')) / calc > 0.01) avisos.push(`${id}: receita em euros (${(n('receita_recorrente_eur') / 1e6).toFixed(1)} M€) não bate com original × câmbio (${(calc / 1e6).toFixed(1)} M€).`);
    const o = orig.get(id);
    if (!o) { avisos.push(`${id}: âncora nova.`); alteradas++; return; }
    if (n('receita_recorrente_eur') !== o.receita_recorrente_eur || l !== linhaOriginal(id)) alteradas++;
    const d = (n('receita_recorrente_eur') - o.receita_recorrente_eur) / o.receita_recorrente_eur;
    if (Math.abs(d) > TOL_ANCORA) avisos.push(`${id}: receita fora de ±10% da âncora de origem (${d > 0 ? '+' : ''}${Math.round(100 * d)}%).`);
    if (ehC(g('confianca'))) avisos.push(`${id}: âncora com confiança [C].`);
  });
  const json = erros.length ? null : lerAncoras(linhas.join('\n'));
  return { erros, avisos, moedas, alteradas, json, csv: json ? ancorasParaCsv(json as ReturnType<typeof lerAncoras>) : csv };
}

const linhaOriginal = (id: string) => RECEITAS_REAIS_CSV.split(/\r?\n/).find((l) => l.startsWith(`${id},`)) ?? '';

/** Botão "validar moedas": percorre todas as tabelas económicas (e um texto extra, se houver). */
export function validarMoedasTabelas(extra?: { origem: string; texto: string; csv: boolean }): ProblemaMoeda[] {
  const out = validarMoedasTexto('receitas_reais.csv', RECEITAS_REAIS_CSV, true);
  for (const [id, j] of Object.entries(JSONS)) out.push(...validarMoedasObjecto(`${id}.json`, j));
  if (extra) out.push(...validarMoedasTexto(extra.origem, extra.texto, extra.csv));
  return out;
}
