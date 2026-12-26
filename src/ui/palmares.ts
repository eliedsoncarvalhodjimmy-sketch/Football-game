// Prompt 29: palmarés do clube (ficha do clube e ecrã de escolha): por competição, com o total e os anos. Os títulos ganhos
// na carreira ficam destacados.
import type { VistaPalmares } from '../historico/palmares.ts';
import { svg } from './icones.ts';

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
