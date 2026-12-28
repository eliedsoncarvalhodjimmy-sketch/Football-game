// Prompt 14: o que o escudo de um clube precisa, preso às cores (ver `Cores` em types.ts): iniciais para o genérico,
// o modelo do genérico (Prompt 15) e, no modo fm27, o id do logo. Puro: corre no worker, ao montar o mundo, e na UI.
import type { Clube, Cores } from './types.ts';
import { INICIAIS, ESCUDOS, CORES_TEXTO } from '../config/logos.ts';
import { md5Mod } from '../core/md5.ts';
import { MODELOS_ESCUDO, FUNDO_TEXTO } from './escudosModelos.ts';

/** Iniciais do nome (até 3): primeira letra das palavras com significado; um nome de uma palavra dá as 3 primeiras letras. */
export function iniciaisClube(nome: string): string {
  const ign = new Set(INICIAIS.ignorar);
  const palavras = nome.replace(/[^\p{L}\p{N}\s.-]/gu, ' ').split(/[\s-]+/).filter((p) => p && !ign.has(p.toLowerCase()) && !/^\d/.test(p));
  const ps = palavras.length ? palavras : nome.split(/\s+/).filter(Boolean);
  if (ps.length === 1) return ps[0].slice(0, INICIAIS.maximo).toUpperCase();
  return ps.slice(0, INICIAIS.maximo).map((p) => p[0]).join('').toUpperCase();
}

/** Modelo do escudo genérico (0–5): md5 do id das folhas (ou do id do clube) mod 6, como no mapa de referência. */
export function modeloEscudo(chave: string): number {
  return md5Mod(chave, ESCUDOS.modelos);
}

/**
 * Cores em texto ("Azul-marinho e vermelho", "Grená e âmbar"…) → [principal, secundária] em hex, e se faltou alguma.
 * Sem informação ("(confirmar)", vazio, nenhuma cor conhecida): azul-escuro e branco.
 */
export function coresDeTexto(txt: string): [string, string, boolean] {
  const limpo = (txt ?? '').replace(/\(confirmar\)/gi, '');
  const partes = limpo.split(/,| e |\//).map((x) => x.trim().toLowerCase()).filter(Boolean);
  const hex = partes.map((p) => CORES_TEXTO[p]).filter(Boolean);
  const confirmar = /\(confirmar\)/i.test(txt ?? '');
  if (!hex.length) return [ESCUDOS.padrao[0], ESCUDOS.padrao[1], true];
  const c1 = hex[0];
  // Só uma cor: a segunda é azul-escuro se a primeira for clara, senão branco (como no mapa de referência).
  const c2 = hex[1] ?? (luminancia(c1) > ESCUDOS.clara_acima ? ESCUDOS.segunda_sobre_clara : ESCUDOS.padrao[1]);
  return [c1, c2, confirmar || hex.length < partes.length];
}

/** Cores novas (não partilhadas) com as iniciais, o modelo do genérico e, havendo, o id do logo. */
export function coresComEscudo(c: Clube, comLogo: boolean): Cores {
  const k = [c.cores[0], c.cores[1]] as Cores;
  k.iniciais = iniciaisClube(c.nome);
  k.modelo = modeloEscudo(c.folhas_id || c.id);
  if (comLogo && c.folhas_id) k.logo = c.folhas_id;
  return k;
}

const HEX = /^#?([0-9a-f]{6})$/i;
/** Luminância relativa (0–1) de uma cor hex; cores inválidas contam como meio-tom. */
function luminancia(h: string): number {
  const m = HEX.exec((h ?? '').trim());
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const lin = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
/** Texto a branco ou preto, o que tiver mais contraste com o fundo. */
export function corTextoSobre(fundo: string): string {
  const L = luminancia(fundo);
  return (1.05) / (L + 0.05) >= (L + 0.05) / 0.05 ? ESCUDOS.texto_claro : ESCUDOS.texto_escuro;
}
const corValida = (c: string | undefined, def: string) => (c && HEX.test(c.trim()) ? (c.trim().startsWith('#') ? c.trim() : `#${c.trim()}`) : def);

// Em cache fica o texto com a marca {ID}; cada desenho recebe um id de recorte único (vários escudos na mesma página).
const cache = new Map<string, string>();
let contador = 0;
/**
 * Escudo genérico (SVG, viewBox 100 × 120) de um clube: modelo, cores e iniciais. Em cache (a mesma combinação dá
 * sempre o mesmo texto). `largura` em px (a altura segue a proporção); sem iniciais abaixo de `semTextoAbaixo` px.
 */
export function gerarEscudo(cores: Cores | [string, string] | undefined, largura = 34, classe = 'escudo', semTextoAbaixo = 16): string {
  const k = cores as Cores | undefined;
  const p = corValida(k?.[0], ESCUDOS.padrao[0]), s = corValida(k?.[1], ESCUDOS.padrao[1]);
  const m = Number.isInteger(k?.modelo) ? (k!.modelo! % ESCUDOS.modelos + ESCUDOS.modelos) % ESCUDOS.modelos : 0;
  const ini = largura >= semTextoAbaixo ? (k?.iniciais ?? '') : '';
  const chave = `${m}|${p}|${s}|${ini}|${largura}|${classe}`;
  const feito = cache.get(chave);
  if (feito) return feito.replaceAll('{ID}', `escudo-r${++contador}`);
  const tx = corTextoSobre(FUNDO_TEXTO[m] === 'P' ? p : s);
  const corpo = MODELOS_ESCUDO[m]
    .replaceAll('{P}', p).replaceAll('{S}', s).replaceAll('{TX}', tx)
    .replaceAll('{T}', escaparXml(ini));
  const corpoFinal = ini ? corpo : corpo.replace(/<text[^>]*>[^<]*<\/text>/, '');
  const svg = `<svg class="${classe}" viewBox="0 0 100 120" width="${largura}" height="${Math.round(largura * ESCUDOS.altura_por_largura)}" aria-hidden="true">${corpoFinal}</svg>`;
  cache.set(chave, svg);
  return svg.replaceAll('{ID}', `escudo-r${++contador}`);
}

/** Ícone neutro (sem cores nem clube): um escudo cinzento. */
export function escudoNeutro(largura = 34, classe = 'escudo'): string {
  return `<svg class="${classe}" viewBox="0 0 100 120" width="${largura}" height="${Math.round(largura * ESCUDOS.altura_por_largura)}" aria-hidden="true"><path d="M50 4 L92 14 L92 62 Q92 96 50 116 Q8 96 8 62 L8 14 Z" fill="#9AA0A6" stroke="#0b0b0b" stroke-width="3"/></svg>`;
}

function escaparXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Texto sobre a cor principal do clube: a segunda cor quando se lê bem (contraste ≥ `contraste_min`), senão branco ou preto. */
export function textoSobre(fundo: string, preferida: string): string {
  const l = luminancia(fundo), k = (h: string) => { const x = luminancia(h); return (Math.max(l, x) + 0.05) / (Math.min(l, x) + 0.05); };
  return k(preferida) >= ESCUDOS.contraste_min ? preferida : corTextoSobre(fundo);
}
