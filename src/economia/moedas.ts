// Prompt 20, Bloco 7: o jogo só usa euros. "Validar moedas" procura símbolos de outras moedas em valores de configuração,
// ecrãs ou folhas importadas (excepto na coluna valor_original / moeda_original do rastreio). Puro.
import CAMBIOS_JSON from '../config/cambios.json';

export const CAMBIOS = (CAMBIOS_JSON as { cambios: { ano: number; moeda: string; eur_por_unidade: number; fonte: string; confianca: string }[] }).cambios;

/** Converte um valor numa moeda para euros (câmbio médio fixo de 2025). Só ao importar dados. */
export function paraEuros(valor: number, moeda: string): number {
  if (moeda === 'EUR') return valor;
  const c = CAMBIOS.find((x) => x.moeda === moeda);
  if (!c) throw new Error(`moeda sem câmbio: ${moeda}`);
  return valor * c.eur_por_unidade;
}

/** Símbolos e códigos de moedas que não são o euro (valores monetários). */
const PADRAO = /(£|R\$|US\$|\$|¥|₺|₩|zł|\b\d[\d.,]*\s?(kr|Ft|CHF|USD|GBP|BRL|JPY|TRY|SEK|NOK|DKK|PLN|HUF|CZK|KRW|MXN|SAR|AED)\b|\b(CHF|USD|GBP|BRL|JPY|TRY|SEK|NOK|DKK|PLN|HUF|CZK|KRW|MXN|SAR|AED)\s?\d)/;

/** Campos de rastreio onde a moeda original pode aparecer. */
const RASTREIO = new Set(['valor_original', 'moeda_original', 'receita_recorrente_original', 'cambio_medio_do_ano', 'moeda']);

export interface ProblemaMoeda { origem: string; caminho: string; valor: string }

/** Procura moedas não-euro em qualquer objecto JSON (percorre tudo; ignora os campos de rastreio). */
export function validarMoedasObjecto(origem: string, obj: unknown, caminho = ''): ProblemaMoeda[] {
  const out: ProblemaMoeda[] = [];
  const visitar = (v: unknown, p: string, chave: string) => {
    if (RASTREIO.has(chave)) return;
    if (typeof v === 'string') { if (PADRAO.test(v)) out.push({ origem, caminho: p, valor: v.slice(0, 120) }); }
    else if (Array.isArray(v)) v.forEach((x, i) => visitar(x, `${p}[${i}]`, chave));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) visitar(x, p ? `${p}.${k}` : k, k);
  };
  visitar(obj, caminho, '');
  return out;
}

/** Procura moedas não-euro num texto (ecrã, CSV). Nos CSV ignora as colunas de rastreio. */
export function validarMoedasTexto(origem: string, texto: string, csv = false): ProblemaMoeda[] {
  if (!csv) return PADRAO.test(texto) ? [{ origem, caminho: '', valor: texto.match(PADRAO)![0] }] : [];
  const linhas = texto.split(/\r?\n/), cab = linhas[0].split(',');
  const out: ProblemaMoeda[] = [];
  linhas.slice(1).forEach((l, i) => l.split(',').forEach((v, k) => { if (!RASTREIO.has(cab[k]) && PADRAO.test(v)) out.push({ origem, caminho: `linha ${i + 2}, ${cab[k]}`, valor: v }); }));
  return out;
}
