// Prompt 14: logos dos clubes e das competições. Opcionais e só no modo fm27: no modo publicável (gerado), ou sem a pasta
// logos/ (ou sem o mapa), nada é pedido à rede e fica sempre o escudo genérico. Lê sempre logos_mapa.csv.
import { imagemEmpacotada } from './pacoteImagens.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { LOGOS } from '../config/logos.ts';

export interface MapaLogos { clubes: Map<string, string>; competicoes: Map<string, string> }

let mapa: MapaLogos = { clubes: new Map(), competicoes: new Map() };
let base = '';

/** Lê o CSV do mapa (tipo, id, nome, ficheiro, estado). Linhas sem id ou sem ficheiro ficam de fora. */
export function lerMapaLogos(texto: string): MapaLogos {
  const m: MapaLogos = { clubes: new Map(), competicoes: new Map() };
  const linhas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return m;
  const cab = linhas[0].split(',').map((x) => x.trim().toLowerCase());
  const [iT, iI, iF] = ['tipo', 'id', 'ficheiro'].map((k) => cab.indexOf(k));
  if (iT < 0 || iI < 0 || iF < 0) return m;
  for (const l of linhas.slice(1)) {
    const c = l.split(',');
    const tipo = c[iT]?.trim(), id = c[iI]?.trim(), f = c[iF]?.trim();
    if (!id || !f) continue;
    if (tipo === 'clube') m.clubes.set(id, f);
    else if (tipo === 'competicao' || tipo === 'liga') m.competicoes.set(id, f);
  }
  return m;
}

/** Carrega o mapa uma vez (no arranque). No modo gerado não pede nada; qualquer falha deixa o mapa vazio, sem erro. */
export async function iniciarLogos(baseUrl: string, ler: (url: string) => Promise<string | null> = lerUrl): Promise<MapaLogos> {
  base = baseUrl;
  if (DATA_SOURCE !== 'fm27') return mapa;
  // O mapa importado neste aparelho (DECISIONS 290) ganha ao da construção local.
  const rel = `${LOGOS.pasta}/${LOGOS.mapa}`;
  const t = await ler(imagemEmpacotada(rel) ?? `${baseUrl}${rel}`).catch(() => null);
  if (t) mapa = lerMapaLogos(t);
  return mapa;
}

async function lerUrl(url: string): Promise<string | null> {
  const r = await fetch(url);
  // O servidor de desenvolvimento devolve o index.html para caminhos que não existem: só conta um CSV.
  if (!r.ok || (r.headers.get('content-type') ?? '').includes('html')) return null;
  return r.text();
}

/** Endereço do logo do clube (id das folhas), ou null. */
export function urlLogoClube(id: string | undefined): string | null {
  if (!id || DATA_SOURCE !== 'fm27') return null;
  const f = mapa.clubes.get(id);
  return f ? imagemEmpacotada(`${LOGOS.pasta}/${f}`) ?? `${base}${LOGOS.pasta}/${f}` : null;
}

/** Endereço do logo da competição (id_liga), ou null. */
export function urlLogoCompeticao(id: string | undefined): string | null {
  if (!id || DATA_SOURCE !== 'fm27') return null;
  const f = mapa.competicoes.get(id) ?? (LOGOS.por_convencao.includes(id) ? `competicoes/${id}.webp` : null);
  return f ? imagemEmpacotada(`${LOGOS.pasta}/${f}`) ?? `${base}${LOGOS.pasta}/${f}` : null;
}

/** Uma imagem de logo que falhe (ficheiro em falta, pasta trocada) passa ao escudo genérico guardado em data-generico. */
export function ligarFalhasLogos(doc: Document = document) {
  doc.addEventListener('error', (ev) => {
    const t = ev.target as HTMLElement | null;
    if (t && t.tagName === 'IMG' && t.classList.contains('escudo-logo') && t.dataset.generico) t.outerHTML = t.dataset.generico;
    else if (t && t.tagName === 'IMG' && t.classList.contains('logo-comp')) {
      const span = doc.createElement('span');
      span.className = 'logo-comp-txt';
      span.textContent = (t as HTMLImageElement).alt;
      t.replaceWith(span);
    }
  }, true);
}

/** Só para testes: repõe o estado. */
export function definirMapaLogos(m: MapaLogos, baseUrl = '') { mapa = m; base = baseUrl; }
