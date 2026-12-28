// Marcador do centro de jogo no desenho da transmissão de cada competição (28/12/2026; temas em config/marcadores.ts).
// Só HTML e CSS nossos; o logo da prova, quando existe, vem da pasta privada logos/.
import { temaMarcador, type DesenhoTv, type TemaTv } from '../config/marcadores.ts';
import { urlLogoCompeticao } from './logos.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Luminosidade de uma cor (0 a 1). */
export function luz(cor: string): number {
  const h = cor.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** Cor do clube legível num painel claro: a primeira escura o bastante; se nenhuma servir, a letra do tema. */
export const corLegivel = (cores: readonly string[], letra: string) => cores.find((c) => /^#[0-9a-f]{3,6}$/i.test(c) && luz(c) < 0.55) ?? letra;

export interface DadosMarcador { comp: string; competicao: string; nomes: [string, string]; siglas: [string, string]; cores: [string[], string[]]; faixas: [string, string]; primeiraMao?: [number, number] }
/** O que muda durante o jogo. */
export interface EstadoMarcador { golos: [number, number]; tempo: string; extra: string }

const iniciais = (nome: string) => nome.replace(/\(.*\)/, '').split(/[\s-]+/).filter((p) => /^[A-ZÀ-Ý0-9]/.test(p)).map((p) => p[0]).join('').slice(0, 3) || nome.slice(0, 2).toUpperCase();

function logo(t: TemaTv, comp: string, nome: string): string {
  const url = urlLogoCompeticao(t.logo ?? comp.split('_')[0]);
  if (!url) return `<span class="tv-logo"><b>${esc(iniciais(nome))}</b></span>`;
  return `<span class="tv-logo${t.branco ? ' branco' : ''}"><i${t.simbolo ? ` style="--s:${t.simbolo}" class="corte"` : ''}><img class="logo-comp" src="${esc(url)}" alt="${esc(iniciais(nome))}" decoding="async"></i></span>`;
}

const TACA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0zM7 5H4c0 3 1 4.500 3.500 5M17 5h3c0 3-1 4.500-3.500 5M12 13v4M8.500 21h7M9.500 17h5"/></svg>';

/** Ordem das peças em cada desenho (o CSS arruma-as). */
const PECAS: Record<DesenhoTv, string[]> = {
  laliga: ['logo', 'tempo', 's0', 's1', 'f0', 'f1', 'g0', 'g1'],
  ligue1: ['logo', 'tempo', 's0', 'g0', 'f0', 's1', 'g1', 'f1'],
  bundesliga: ['tempo', 'logo', 's0', 'g0', 'f0', 's1', 'g1', 'f1'],
  seriea: ['logo', 'tempo', 's0', 'gg', 's1'],
  premier: ['logo', 's0', 'gg', 's1', 'tempo'],
  copa: ['f0', 's0', 'g0', 'taca', 'g1', 's1', 'f1', 'tempo'],
  uefa: ['logo', 'tempo', 'f0', 's0', 'g0', 'g1', 's1', 'f1', 'agr'],
  padrao: ['logo', 's0', 'gg', 's1', 'tempo', 'f0', 'f1'],
};

export function htmlMarcador(d: DadosMarcador): string {
  const t = temaMarcador(d.comp), claro = luz(t.painel[0]) > 0.6;
  const sig = (e: 0 | 1) => `<span class="tv-s tv-s${e}"${claro ? ` style="color:${corLegivel(d.cores[e], t.painel[1])}"` : ''}><b>${esc(d.siglas[e])}</b></span>`;
  const g = (e: 0 | 1) => `<span class="tv-g tv-g${e}"><b data-tv="g${e}">0</b></span>`;
  const p: Record<string, string> = {
    logo: logo(t, d.comp, d.competicao), tempo: '<span class="tv-t"><b data-tv="tempo">00:00</b></span>',
    s0: sig(0), s1: sig(1), g0: g(0), g1: g(1), f0: '<i class="tv-f tv-f0"></i>', f1: '<i class="tv-f tv-f1"></i>',
    gg: '<span class="tv-gg"><b data-tv="g0">0</b><i>–</i><b data-tv="g1">0</b></span>', taca: `<span class="tv-taca">${TACA}</span>`,
    agr: d.primeiraMao ? '<span class="tv-agr" title="Agregado das duas mãos">(<b data-tv="a0"></b><i></i><b data-tv="a1"></b>)</span>' : '',
  };
  const cor = (k: string, [a, b]: [string, string]) => `--${k}:${a};--${k}t:${b}`;
  return `<div class="tv tv-${t.desenho}" role="img" style="${cor('m', t.marca)};${cor('p', t.painel)};${cor('g', t.golos)};${cor('r', t.relogio)};${cor('x', t.extra)};--f0:${d.faixas[0]};--f1:${d.faixas[1]}">${PECAS[t.desenho].map((k) => p[k]).join('')}</div>
    <div class="tv-baixo" style="${cor('x', t.extra)}"><span class="tv-x" data-tv="extra" hidden></span>${d.primeiraMao && t.desenho !== 'uefa' ? '<span class="tv-x tv-agr2">Agregado <b data-tv="a0"></b>–<b data-tv="a1"></b></span>' : ''}</div>`;
}

/** Actualiza o marcador (só mexe no que mudou). O agregado soma a 1.ª mão, já vista do lado de quem recebe hoje. */
export function actualizarMarcador(raiz: ParentNode, d: DadosMarcador, x: EstadoMarcador) {
  const pm = d.primeiraMao, v: Record<string, string> = { g0: String(x.golos[0]), g1: String(x.golos[1]), tempo: x.tempo, extra: x.extra, a0: String(x.golos[0] + (pm?.[0] ?? 0)), a1: String(x.golos[1] + (pm?.[1] ?? 0)) };
  let mudou = false;
  raiz.querySelectorAll<HTMLElement>('[data-tv]').forEach((el) => {
    const k = el.dataset.tv!, txt = v[k] ?? '';
    if (el.textContent === txt) return;
    if (k[0] === 'g' && x.golos[k === 'g0' ? 0 : 1] > 0) { el.classList.remove('golo'); void el.offsetWidth; el.classList.add('golo'); }
    el.textContent = txt; mudou = true;
    if (k === 'extra') el.hidden = !txt;
  });
  if (mudou) (raiz.querySelector('.tv') as HTMLElement | null)?.setAttribute('aria-label', `${d.nomes[0]} ${x.golos[0]}, ${d.nomes[1]} ${x.golos[1]}, ${x.tempo}${x.extra ? `, ${x.extra}` : ''}`);
}

/** Relógio de televisão: 04:49. */
export const relogioTv = (tick: number) => `${String(Math.floor(tick / 600)).padStart(2, '0')}:${String(Math.floor((tick / 10) % 60)).padStart(2, '0')}`;
