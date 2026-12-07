// Ecrã da Imprensa (Prompt 16, Bloco C): botão ao lado do Calendário, com contador de itens novos. Separadores:
// Notícias, Rumores, Relatório semanal, Resultados da jornada e Destaques. Cada item liga ao ecrã respectivo.
import type { VistaImprensa, LinhaImprensa } from '../jogo/vistaImprensa.ts';
import type { Ligacao } from '../imprensa/imprensa.ts';
import { esc } from './ecras.ts';
import { nomeClube } from './ecraClube.ts';

export const TABS_IMPRENSA = ['Notícias', 'Rumores', 'Relatório semanal', 'Resultados da jornada', 'Destaques'] as const;
export type TabImprensa = (typeof TABS_IMPRENSA)[number];
export interface UiImprensa { tab: TabImprensa; comp: string; ronda: number | null }
export const SELECTOR_IMP = ['imp-tab', 'imp-comp-ver', 'imp-res'].map((k) => `[data-${k}]`).join(',');

const NOME_TOM: Record<string, string> = { elogio: 'Elogio', neutro: 'Neutro', critica: 'Crítica', pressao: 'Pressão' };

/** Atributos da ligação (reutilizam os eventos que já existem: jogador, clube, ir). */
function liga(l: Ligacao | null): string {
  if (!l) return '';
  if (l.ecra === 'jogador') return ` data-jogador="${esc(l.id)}" role="link" tabindex="0"`;
  if (l.ecra === 'clube') return ` data-clube="${esc(l.id)}" role="link" tabindex="0"`;
  if (l.ecra === 'classificacao') return ` data-imp-comp-ver="${esc(l.comp)}" role="link" tabindex="0"`;
  if (l.ecra === 'mercado') return ` data-ir="mercado" role="link" tabindex="0"`;
  return ` data-imp-res="${esc(l.comp)}:${l.ronda}" role="link" tabindex="0"`;
}

const item = (x: { titulo: string; texto: string; ligacao: Ligacao | null; cat: string }, extra = '', novo = false) =>
  `<article class="imp-item imp-${esc(x.cat)}${x.ligacao ? ' clic' : ''}"${liga(x.ligacao)}><div class="imp-topo"><b>${esc(x.titulo)}</b>${novo ? '<span class="chip info">novo</span>' : ''}${extra}</div><div>${esc(x.texto)}</div></article>`;
const lista = (xs: LinhaImprensa[], vazio: string) => xs.length ? xs.map((x) => item(x, `<span class="muted">${esc(x.data)}</span>`, x.novo)).join('') : `<div class="rot">${vazio}</div>`;

export function htmlImprensa(v: VistaImprensa, ui: UiImprensa): string {
  const conta = (t: TabImprensa) => {
    const n = t === 'Notícias' ? v.noticias.filter((x) => x.novo).length : t === 'Rumores' ? v.rumores.filter((x) => x.novo).length : t === 'Destaques' ? v.destaques.filter((x) => x.novo).length : 0;
    return n ? ` <span class="badge-n">${n}</span>` : '';
  };
  const cab = `<div class="topo"><h1>Imprensa</h1><span class="sub">${v.novos ? `${v.novos} novos` : 'Sem novidades'}</span></div>
    <div class="filtros"><div class="seg" role="group">${TABS_IMPRENSA.map((t) => `<button data-imp-tab="${t}" class="${t === ui.tab ? 'on' : ''}">${t}${conta(t)}</button>`).join('')}</div></div>`;
  let corpo = '';
  if (ui.tab === 'Notícias') corpo = `<section class="c">${lista(v.noticias, 'Ainda sem notícias: avança uma semana.')}</section>`;
  else if (ui.tab === 'Rumores') corpo = `<section class="c"><div class="rot">Rumores são rumores: negócios em conversa, nada confirmado.</div>${lista(v.rumores, 'Sem rumores por agora.')}</section>`;
  else if (ui.tab === 'Destaques') corpo = `<section class="c">${lista(v.destaques, 'Sem destaques ainda.')}</section>`;
  else if (ui.tab === 'Relatório semanal') corpo = v.relatorios.length ? v.relatorios.slice(0, 12).map((r) => `<section class="c"><h2>Semana de ${esc(r.data)}${r.foraEpoca ? ' · fora de época' : r.pausa ? ' · sem jornada' : ''} <span class="chip tom-${r.tom}">${NOME_TOM[r.tom]}</span></h2>${r.itens.map((x) => item(x)).join('')}</section>`).join('')
    : '<section class="c"><div class="rot">O primeiro relatório sai no fim desta semana.</div></section>';
  else {
    const R = v.resultados;
    const grupos = [...new Set(R.comps.map((x) => x.grupo))];
    const sel = `<select data-imp-comp aria-label="Competição">${grupos.map((g) => `<optgroup label="${esc(g)}">${R.comps.filter((x) => x.grupo === g).map((x) => `<option value="${esc(x.id)}" ${x.id === R.comp ? 'selected' : ''}>${esc(x.nome)}${x.minha ? ' ★' : ''}</option>`).join('')}</optgroup>`).join('')}</select>`;
    const ronda = `<select data-imp-ronda aria-label="Jornada">${R.rondas.slice().reverse().map((n) => `<option value="${n}" ${n === R.ronda ? 'selected' : ''}>Jornada ${n}</option>`).join('')}</select>`;
    corpo = R.comps.length ? `<section class="c"><div class="filtros">${sel} ${ronda} <button class="btn" data-imp-comp-ver="${esc(R.comp)}">Classificação</button></div>
      <h2>${esc(R.compNome)}: jornada ${R.ronda}</h2>
      ${R.jogos.map((j) => `<div class="jogo-l${j.meu ? ' meu' : ''}"><span class="muted">${esc(j.data)}</span><span>${nomeClube(j.idCasa, j.casa, j.coresCasa)} – ${nomeClube(j.idFora, j.fora, j.coresFora)}</span><b class="num">${esc(j.res)}</b></div>`).join('')}</section>
      <section class="c"><h2>Destaques da jornada</h2>${R.destaques.length ? R.destaques.map((x) => item(x)).join('') : '<div class="rot">Jornada sem destaques.</div>'}</section>`
      : '<section class="c"><div class="rot">Ainda não houve jogos.</div></section>';
  }
  const conf = `<section class="c imp-conf"><h2>Conferências de imprensa</h2><div class="rot">${esc(v.conferencias.texto)}</div></section>`;
  return cab + corpo + conf;
}
