// Ecrã das selecções nacionais (DECISIONS 282).
import type { VistaSelecoes } from '../jogo/vistasSelecoes.ts';
import { esc } from './ecras.ts';

export interface UiSelecoes { sel: string; livres: boolean }

const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const n = (x: number | null) => (x === null ? '<span class="muted">a confirmar</span>' : String(x));

export function htmlSelecoes(v: VistaSelecoes, ui: UiSelecoes): string {
  const s = v.selecoes.find((x) => x.codigo === ui.sel) ?? v.selecoes[0];
  const botao = (x: VistaSelecoes['selecoes'][number]) => `<button class="btn mini ${x.codigo === s.codigo ? 'on' : ''}" data-selecao="${x.codigo}" title="${esc(x.nome)}">${esc(x.nome)}${x.seleccionador ? '' : ' <span class="chip aviso">vaga</span>'}</button>`;
  const grupo = (g: 'mundial2026' | 'principal', t: string) => `<h3>${t}</h3><div class="sel-lista">${v.selecoes.filter((x) => x.grupo === g).map(botao).join('')}</div>`;
  const sc = s.seleccionador;
  const treinador = sc
    ? `<div class="linha-kv"><span>Seleccionador</span><b>${esc(sc.nome)}</b></div>
       <div class="linha-kv"><span>Idade · CA · PA</span><span>${n(sc.idade)} · ${n(sc.CA)} · ${n(sc.PA)}</span></div>
       <div class="linha-kv"><span>No save</span><span class="muted">${esc(sc.origem)}</span></div>`
    : '<div class="linha-kv"><span>Seleccionador</span><span class="chip aviso">Vaga — a confirmar</span></div>';
  const conv = s.convocados.length
    ? `<div class="tab-wrap"><table><thead><tr><th>Jogador</th><th>Pos</th><th class="r">Idade</th><th class="r">OVR</th><th>Clube</th></tr></thead><tbody>${s.convocados.map((c) => `<tr class="clic" data-jogador="${c.id}"><td><b>${esc(c.nome)}</b></td><td>${c.pos}</td><td class="r">${c.idade}</td><td class="r"><span class="ovr ${corOvr(c.ovr)}">${c.ovr}</span></td><td>${esc(c.clube)}</td></tr>`).join('')}</tbody></table></div>`
    : '<div class="rot">Sem jogadores deste país com clube no mundo.</div>';
  const livres = v.fonte === 'fm27'
    ? `<section class="c"><h2>Treinadores disponíveis <span class="muted">(${v.treinadoresLivres.length} livres)</span></h2>
       <button class="btn mini" data-selecoes-livres="${ui.livres ? '0' : '1'}">${ui.livres ? 'Esconder' : 'Mostrar a lista'}</button>
       ${ui.livres ? `<div class="tab-wrap"><table data-lista="treinadores-livres"><thead><tr><th>Treinador</th><th class="r">Idade</th><th>Nacionalidade</th><th class="r">CA</th><th class="r">PA</th></tr></thead><tbody>${v.treinadoresLivres.map((t) => `<tr data-livre="${t.fm_uid}"><td>${esc(t.nome)}</td><td class="r">${n(t.idade)}</td><td>${esc(t.nacionalidade ?? 'a confirmar')}</td><td class="r">${n(t.CA)}</td><td class="r">${n(t.PA)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>`
    : '';
  return `<div class="topo"><h1>Selecções</h1></div>
  <section class="c">${grupo('mundial2026', 'Mundial 2026 (48)')}${grupo('principal', 'Outras selecções principais')}</section>
  <section class="c"><h2>${esc(s.nome)} <span class="muted">${s.codigo} · OVR médio do onze ${s.ovrMedio || '—'}</span></h2>
    ${treinador}
    <div class="linha-kv"><span>Adjuntos</span><span class="muted">${esc(s.adjuntos)}</span></div>
    <div class="linha-kv"><span>Staff</span><span class="muted">${esc(s.staff)}</span></div>
  </section>
  <section class="c"><h2>Convocatória <span class="muted">${s.convocados.length}/${v.tamanho}${s.incompleta ? ' · incompleta' : ''}</span></h2>
    <div class="rot">${esc(s.fonteConvocatoria)}</div>${conv}</section>
  ${livres}`;
}
