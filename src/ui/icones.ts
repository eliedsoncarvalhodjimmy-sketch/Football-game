import { DATA_SOURCE } from '../config/fm27.ts';
import type { Cores } from '../data/types.ts';
import { LOGOS } from '../config/logos.ts';
import { urlLogoClube, urlLogoCompeticao } from './logos.ts';
import { gerarEscudo, escudoNeutro } from '../data/escudos.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// Ícones (os mesmos do protótipo).
export const ICON: Record<string, string> = {
  inicio: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  plantel: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>',
  escritorio: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  jogador: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  tactica: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/><circle cx="12" cy="12" r="3"/>',
  mercado: '<path d="M4 7h16l-1.5 12h-13z"/><path d="M8 7a4 4 0 0 1 8 0"/>',
  financas: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  guardar: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
  selecoes: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  globo: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  sino: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  imprensa: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  classificacao: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  infra: '<path d="M3 21h18M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>',
  staff: '<circle cx="12" cy="6" r="3"/><path d="M6 21v-3a6 6 0 0 1 12 0v3"/><path d="M9 13l3 3 3-3"/>',
  reunioes: '<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-3-3h-4"/>',
  academia: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  env: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  alerta: '<path d="M12 3.5L22 20.5H2z"/><path d="M12 10v4.5M12 17.4v.2"/>',
  seta: '<path d="M9 6l6 6-6 6"/>',
  troca: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  livre: '<circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.3 2.7-6 6-6 1.6 0 3 .6 4.1 1.6M17 14v6M14 17h6"/>',
  liga: '<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/>',
  taca: '<path d="M7 3h10v4a5 5 0 0 1-10 0z"/><path d="M12 12v5M8 21h8M9 17h6"/>',
  cont: '<path d="M12 2l2.9 6.2 6.6.6-5 4.5 1.5 6.6L12 16.6 6 19.9l1.5-6.6-5-4.5 6.6-.6z"/>',
  mais: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  som: '<path d="M4 9v6h4l5 5V4L8 9z"/><path d="M17 8.5a5 5 0 0 1 0 7"/><path d="M19.5 6a8 8 0 0 1 0 12"/>',
  // Curso de Gestor (02/01/2027).
  recibo: '<path d="M5 3h14v18l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6L5 21z"/><path d="M9 8h6M9 12h6"/>',
  bilhete: '<path d="M3 7h18v3.2a2 2 0 0 0 0 3.6V17H3v-3.2a2 2 0 0 0 0-3.6z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
  contrato: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6"/><path d="M9 17c1-1.6 2-1.6 2.6 0s1.8 1 3.4-.4"/>',
  apito: '<circle cx="9" cy="14" r="5.5"/><path d="M9 8.5h12v4h-6.7"/><circle cx="9" cy="14" r="1.6"/><path d="M12 5V3M15.5 5.5L17 4"/>',
  bateria: '<rect x="2" y="7.5" width="17" height="9" rx="2"/><path d="M22 10.5v3M6 10.8v2.4M9.5 10.8v2.4"/>',
  coracao: '<path d="M12 20.5C5.5 16 3 12.6 3 9a4.7 4.7 0 0 1 9-2 4.7 4.7 0 0 1 9 2c0 3.6-2.5 7-9 11.5z"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  camisola: '<path d="M8 3l-6 4 2.5 4L7 9.5V21h10V9.5l2.5 1.5L22 7l-6-4a4 4 0 0 1-8 0z"/>',
  bussola: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  estadio: '<ellipse cx="12" cy="8" rx="9.5" ry="4"/><path d="M2.5 8v7c0 2.2 4.2 4 9.5 4s9.5-1.8 9.5-4V8"/><path d="M8 11.6v6.9M16 11.6v6.9"/>',
  certo: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  somMudo: '<path d="M4 9v6h4l5 5V4L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
};

export const svg = (k: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] ?? ''}</svg>`;

/** Prompt 15: escudo genérico (um dos 6 modelos, com as cores e as iniciais do clube); sem cores, o ícone neutro. */
export function escudoGenerico(cores: [string, string] | undefined, w = 34, extra = ''): string {
  if (!cores || !cores[0]) return escudoNeutro(w, `escudo${extra}`);
  return gerarEscudo(cores, w, `escudo${extra}`, LOGOS.iniciais_min_px);
}

/** Escudo do clube: o logo (modo fm27, quando o mapa o tem; carregamento preguiçoso) ou o genérico. Se a imagem falhar,
 *  troca-se pelo genérico (ligarFalhasLogos). */
export const escudo = (cores: [string, string], w = 34, extra = '') => {
  // Escudo carregado no editor (Prompt 17; só no modo fm27): ganha ao logo e ao genérico.
  const img = (cores as Cores).img;
  if (img && DATA_SOURCE === 'fm27') return `<img class="escudo escudo-img${extra}" src="${img}" width="${w}" height="${w}" alt="">`;
  const url = urlLogoClube((cores as Cores).logo);
  const gen = escudoGenerico(cores, w, extra);
  if (!url) return gen;
  return `<img class="escudo escudo-logo${extra}" src="${url}" width="${w}" height="${w}" loading="lazy" decoding="async" alt="" data-generico="${gen.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`;
};

/** Logo da competição (id_liga) ou, sem logo, o nome em texto. */
export const logoCompeticao = (id: string, nome: string, w = 28) => {
  const url = urlLogoCompeticao(id);
  return url ? `<img class="logo-comp" src="${url}" width="${w}" height="${w}" loading="lazy" decoding="async" alt="${esc(nome)}" title="${esc(nome)}">` : `<span class="logo-comp-txt">${esc(nome)}</span>`;
};
