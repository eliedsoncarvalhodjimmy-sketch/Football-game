// Entrada em campo (28/12/2026): ecrã de 6 a 10 segundos entre «Jogar» e o centro de jogo. Nunca bloqueia o jogo: fecha sozinho ao
// fim do tempo máximo e uma fotografia que falhe deixa o fundo desenhado em código. Dados em config/entrada.ts.
import { ENTRADA } from '../config/entrada.ts';
import { temaMarcador } from '../config/marcadores.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { escudo } from './icones.ts';
import { imagemEmpacotada } from './pacoteImagens.ts';
import { urlLogoCompeticao } from './logos.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface DadosEntrada { comp: string; competicao: string; fase: string; local: string; casa: string; fora: string; coresCasa: [string, string]; coresFora: [string, string] }

/** Fotografia deste jogo: ao acaso entre as que servem (a europeia só nas noites europeias), sem repetir a última. */
export function escolherFoto(comp: string, ultima: string | null, sorte: number) {
  const europeia = ENTRADA.europeias.includes(comp.split('_')[0]);
  const servem = ENTRADA.fotos.filter((x) => europeia || !x.europeia), l = servem.filter((x) => x.f !== ultima);
  return l[Math.min(l.length - 1, Math.floor(sorte * l.length))];
}

/** Pode fechar? Só depois do mínimo, e com o jogo já adiantado ou o tempo máximo esgotado. */
export const podeFechar = (s: number, pronto: boolean) => s >= ENTRADA.max_s || (s >= ENTRADA.min_s && pronto);

const lerUltima = () => { try { return localStorage.getItem(ENTRADA.chave_ultima); } catch { return null; } };

export interface Entrada { fim: Promise<void>; /** O motor já tem os primeiros minutos. */ pronto(): void; fechar(): void }

export function htmlEntrada(d: DadosEntrada, foto: { url: string; foco: string } | null): string {
  const t = temaMarcador(d.comp), url = urlLogoCompeticao(t.logo ?? d.comp.split('_')[0]);
  return `<div class="ent-fundo"></div>${foto ? `<img class="ent-foto" src="${esc(foto.url)}" style="object-position:${foto.foco}" alt="">` : ''}<div class="ent-veu"></div>
    <div class="ent-topo">${url ? `<span class="ent-logo${t.branco ? ' branco' : ''}"><img src="${esc(url)}" alt=""></span>` : ''}<b>${esc(d.competicao)}</b>${d.fase ? `<span>${esc(d.fase)}</span>` : ''}</div>
    <div class="ent-duelo"><div class="ent-eq">${escudo(d.coresCasa, 112)}<b>${esc(d.casa)}</b></div><i>VS</i><div class="ent-eq">${escudo(d.coresFora, 112)}<b>${esc(d.fora)}</b></div></div>
    <div class="ent-base">${d.local ? `<span>${esc(d.local)}</span>` : ''}<div class="ent-barra"><i style="animation-duration:${ENTRADA.max_s}s"></i></div></div><button class="btn ent-saltar">Saltar</button>`;
}

export function abrirEntrada(d: DadosEntrada, base: string): Entrada {
  const x = DATA_SOURCE === 'fm27' ? escolherFoto(d.comp, lerUltima(), Math.random()) : null;
  const el = document.createElement('div');
  el.className = 'cutscene entrada'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${d.casa} contra ${d.fora}: as equipas entram em campo`);
  el.innerHTML = htmlEntrada(d, x ? { url: imagemEmpacotada(`entrada/${x.f}`) ?? `${base}entrada/${x.f}`, foco: x.foco } : null);
  el.querySelector('.ent-foto')?.addEventListener('error', (ev) => (ev.target as HTMLElement).remove());
  if (x) try { localStorage.setItem(ENTRADA.chave_ultima, x.f); } catch { /* sem armazenamento: pode repetir a fotografia */ }
  document.body.appendChild(el);
  let pronto = false, aberto = true, resolver = () => {};
  const t0 = Date.now(), fim = new Promise<void>((ok) => { resolver = ok; });
  const relogio = setInterval(() => { if (podeFechar((Date.now() - t0) / 1000, pronto)) fechar(); }, 200);
  function fechar() {
    if (!aberto) return;
    aberto = false; clearInterval(relogio);
    // O centro de jogo abre por baixo e a entrada desvanece por cima dele.
    resolver(); el.classList.add('sai');
    setTimeout(() => el.remove(), 450);
  }
  el.querySelector('.ent-saltar')!.addEventListener('click', fechar);
  return { fim, pronto: () => { pronto = true; }, fechar };
}
