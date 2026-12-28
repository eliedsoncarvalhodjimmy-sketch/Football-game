// Prompt 29: palmarés do clube (ficha do clube e ecrã de escolha): por competição, com o total e os anos. Os títulos ganhos
// na carreira ficam destacados.
import type { VistaPalmares } from '../historico/palmares.ts';
import { logoCompeticao, svg } from './icones.ts';
import { urlLogoCompeticao } from './logos.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Contador do palmarés; sem dados é "—", nunca 0. */
export const contador = (n: number | null) => (n === null ? '—' : String(n));

export const CONTADORES: { k: keyof VistaPalmares['contadores']; nome: string; icone: string }[] = [
  { k: 'ligas', nome: 'Ligas nacionais', icone: 'classificacao' }, { k: 'tacas', nome: 'Taças nacionais', icone: 'taca' }, { k: 'campeoes', nome: 'Liga dos Campeões', icone: 'cont' },
];

export function htmlGruposPalmares(p: VistaPalmares): string {
  if (!p.grupos.length) return `<div class="rot">${p.dados ? 'Sem títulos conquistados.' : 'Sem dados do palmarés: os títulos aparecem aqui quando o clube os ganhar no jogo.'}</div>`;
  let sec = '';
  return p.grupos.map((g) => {
    const cab = g.seccao !== sec ? `<div class="pal-sec">${esc(sec = g.seccao)}</div>` : '';
    return `${cab}<div class="pal-linha"><div class="pal-comp"><b>${esc(g.comp)}</b><span class="num">${g.total}</span></div><div class="pal-anos">${g.anos.map((a) => `<span class="${a.jogo ? 'jogo' : ''}" title="Época ${esc(a.epoca)}${a.jogo ? ' · ganho na tua carreira' : ''}">${a.ano}${a.grupo ? ` <small>(${esc(a.grupo)})</small>` : ''}</span>`).join('')}</div></div>`;
  }).join('');
}

export function htmlPalmares(p: VistaPalmares): string {
  return `<div class="grelha"><section class="c s12"><h2>Palmarés<span class="acao" style="color:var(--suave)">${p.total ? `${p.total} ${p.total === 1 ? 'título' : 'títulos'}${p.noJogo ? ` · ${p.noJogo} nesta carreira` : ''}` : ''}</span></h2>
    <div class="pal-cont">${CONTADORES.map((c) => `<div>${svg(c.icone)}<b class="num">${contador(p.contadores[c.k])}</b><span>${c.nome}</span></div>`).join('')}</div>${htmlGruposPalmares(p)}
    ${p.noJogo ? '<div class="rot" style="margin-top:10px">Os anos com fundo de cor foram ganhos na tua carreira.</div>' : ''}</section></div>`;
}

// ---------------------------------------------------------------- Escritório → Palmarés (28/12/2026)

/** Símbolo da competição: o logo, se houver; senão a taça (ou a tabela, nas ligas). */
const simbolo = (id: string, comp: string, seccao: string, w: number) => (urlLogoCompeticao(id) ? `<span class="pe-logo">${logoCompeticao(id, comp, w)}</span>` : svg(seccao === 'Liga principal' || seccao === 'Divisões inferiores' ? 'classificacao' : 'taca'));
/** "Taça de Inglaterra (FA Cup)" → nome e, mais pequeno, o que está entre parênteses. */
const nomeComp = (n: string) => { const m = /^(.*?)\s*\((.*)\)$/.exec(n); return m ? `<b>${esc(m[1])}</b><small>${esc(m[2])}</small>` : `<b>${esc(n)}</b>`; };
const titulosTxt = (n: number) => `${n} ${n === 1 ? 'título' : 'títulos'}`;

/** Palmarés do nosso clube: quanto já havia, os títulos ganhos por nós (dourados) e tudo por competição. */
export function htmlPalmaresEscritorio(p: VistaPalmares, clube: string): string {
  const antes = p.total - p.noJogo, semDados = !p.coberto && !antes;
  const nossos = p.grupos.flatMap((g) => g.anos.filter((a) => a.jogo).map((a) => ({ g, a }))).sort((x, y) => y.a.epoca.localeCompare(x.a.epoca) || y.a.ano - x.a.ano);
  let sec = '';
  const comps = p.grupos.map((g) => {
    const cab = g.seccao !== sec ? `<div class="pal-sec">${esc(sec = g.seccao)}</div>` : '';
    return `${cab}<div class="pe-comp${g.noJogo ? ' nosso' : ''}"><span class="pe-sim">${simbolo(g.id, g.comp, g.seccao, 34)}</span><div class="pe-nome">${nomeComp(g.comp)}</div>
      <div class="pe-tot"><b class="num">${g.total}</b>${g.noJogo ? `<span class="pe-mais">+${g.noJogo} ${g.noJogo === 1 ? 'nosso' : 'nossos'}</span>` : ''}</div>
      <div class="pe-anos">${[...g.anos].reverse().map((a) => `<span class="${a.jogo ? 'nosso' : ''}" title="Época ${esc(a.epoca)}${a.jogo ? ' · ganho por nós' : ''}">${a.ano}${a.grupo ? ` <small>${esc(a.grupo)}</small>` : ''}</span>`).join('')}</div></div>`;
  }).join('');
  // O que o registo dos títulos anteriores não cobre: diz-se, para o total não enganar.
  const falta = p.coberto ? 'As supertaças nacionais ganhas antes de nós não estão no registo.' : antes ? 'Deste clube só há registo dos títulos internacionais anteriores.' : '';
  const notas = [p.noJogo ? 'A dourado, os anos ganhos por nós.' : '', falta].filter(Boolean).join(' ');
  return `<div class="grelha">
    <section class="c s12 pe-topo"><div><span>Antes de nós</span><b class="num">${semDados ? '—' : antes}</b><small>${semDados ? 'sem registo' : antes === 1 ? 'título' : 'títulos'}</small></div>
      <div class="nosso">${svg('taca')}<span>Connosco</span><b class="num">${p.noJogo}</b><small>${p.noJogo === 1 ? 'título' : 'títulos'}</small></div>
      <div><span>Total</span><b class="num">${semDados && !p.noJogo ? '—' : p.total}</b><small>no palmarés</small></div></section>
    <section class="c s12"><h2>Ganhos por nós</h2>${nossos.length ? `<div class="pe-nossos">${nossos.map(({ g, a }) => `<div class="pe-trofeu"><span class="pe-sim">${simbolo(g.id, g.comp, g.seccao, 40)}</span><div>${nomeComp(g.comp)}<span>Época ${esc(a.epoca)}</span></div></div>`).join('')}</div>`
      : '<div class="rot">Ainda não ganhámos nenhum título nesta carreira. O primeiro fica aqui em destaque.</div>'}</section>
    <section class="c s12"><h2>Todos os títulos<span class="acao" style="color:var(--suave)">${p.total ? `${titulosTxt(p.total)} em ${p.grupos.length} ${p.grupos.length === 1 ? 'competição' : 'competições'}` : ''}</span></h2>
      ${comps || `<div class="rot">${p.coberto ? `O ${esc(clube)} ainda não tem títulos.` : 'Não há registo dos títulos anteriores deste clube. Os que ganharmos aparecem aqui.'}</div>`}
      ${notas ? `<div class="rot" style="margin-top:12px">${notas}</div>` : ''}</section></div>`;
}
