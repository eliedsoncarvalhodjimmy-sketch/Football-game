// Ecrã das selecções nacionais (DECISIONS 282; mundo das selecções a 15/12/2026): convocatórias de todas as selecções,
// seleccionadores, jogos, competições internacionais (tabelas, eliminatórias, marcadores) e notícias.
import type { VistaSelecoes, JogoSelVista, CompVista } from '../jogo/vistasSelecoes.ts';
import { esc } from './ecras.ts';
import { svg } from './icones.ts';

export interface UiSelecoes { sel: string; livres: boolean; aba?: 'selecoes' | 'competicoes' | 'classes'; comp?: string }

const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const n = (x: number | null) => (x === null ? '<span class="muted">a confirmar</span>' : String(x));

const jogo = (j: JogoSelVista, comp = true) => `<div class="linha-kv"><span><span class="muted">${esc(j.data)}${comp ? ` · ${esc(j.comp)}` : ''}${j.fase && j.fase !== 'amigável' ? ` · ${esc(j.fase)}` : ''}</span><div><span data-selecao="${j.casa}" class="clic">${esc(j.casaNome)}</span> <b>${j.res ?? 'vs'}</b> <span data-selecao="${j.fora}" class="clic">${esc(j.foraNome)}</span>${j.pen ? ` <span class="muted">(${esc(j.pen)} nos penáltis)</span>` : ''}</div></span></div>`;

function htmlComp(v: VistaSelecoes, c: CompVista | null): string {
  const lista = `<div class="sel-lista">${v.comps.map((x) => `<button class="btn mini ${x.id === c?.id ? 'on' : ''}" data-selecoes-comp="${x.id}">${esc(x.nome)} <span class="muted">${x.estado}</span></button>`).join('') || '<span class="rot">Ainda não há competições: a primeira janela FIFA é em Setembro.</span>'}</div>`;
  if (!c) return `<section class="c">${lista}</section>`;
  const tab = (g: CompVista['grupos'][number]) => `<div class="sel-grupo"><h3>${esc(g.nome)}</h3><div class="tab-wrap"><table><thead><tr><th>Selecção</th><th class="r">J</th><th class="r">V</th><th class="r">E</th><th class="r">D</th><th class="r">GM</th><th class="r">GS</th><th class="r">Pts</th></tr></thead><tbody>${g.linhas.map((l) => `<tr class="clic ${l.apurado ? 'sel-ap' : ''}" data-selecao="${l.eq}"><td><b>${esc(l.nome)}</b>${l.apurado ? ' <span class="chip bom">apurada</span>' : ''}</td><td class="r">${l.j}</td><td class="r">${l.v}</td><td class="r">${l.e}</td><td class="r">${l.d}</td><td class="r">${l.gm}</td><td class="r">${l.gs}</td><td class="r"><b>${l.pts}</b></td></tr>`).join('')}</tbody></table></div></div>`;
  return `<section class="c">${lista}</section>
  <section class="c"><h2>${esc(c.nome)} <span class="muted">${c.estado}${c.vencedor ? ` · vencedor: ${esc(c.vencedor)}` : ''}</span></h2>
    ${c.ko.length ? `<h3>Eliminatórias</h3>${c.ko.map((r) => `<div class="rot" style="margin-top:6px"><b>${esc(r.ronda)}</b></div>${r.jogos.map((j) => jogo(j, false)).join('')}`).join('')}` : ''}
    ${c.proximos.length ? `<h3>Próximos jogos</h3>${c.proximos.map((j) => jogo(j, false)).join('')}` : ''}
    ${c.marcadores.length ? `<h3>Marcadores</h3>${c.marcadores.map((m) => `<div class="linha-kv clic" data-jogador="${m.id}"><span><b>${esc(m.nome)}</b> <span class="muted">${esc(m.eq)}</span></span><b>${m.golos}</b></div>`).join('')}` : ''}
  </section>
  ${c.grupos.length ? `<section class="c"><h2>Grupos</h2><div class="sel-grupos">${c.grupos.map(tab).join('')}</div></section>` : ''}
  ${c.ultimos.length ? `<section class="c"><h2>Últimos resultados</h2>${c.ultimos.map((j) => jogo(j, false)).join('')}</section>` : ''}`;
}

const ROTULO: Record<string, string> = { ouro: '<span class="chip bom">geração de ouro</span>', boa: '<span class="chip info">boa geração</span>', fraca: '<span class="chip aviso">geração fraca</span>', normal: '' };

/** Mundo > Classes juvenis (Prompt 24 §5). */
function htmlClasses(v: VistaSelecoes): string {
  const perd = v.perdidos?.lista.length
    ? `<section class="c"><h2>Jovens que não conseguimos captar <span class="muted">(intake de ${v.perdidos.ano})</span></h2><div class="rot">Abordámo-los, mas escolheram outro clube.</div>
      <div class="tab-wrap"><table><thead><tr><th>Jogador</th><th>País</th><th class="r">PA visto</th><th>Escolheu</th></tr></thead><tbody>${v.perdidos.lista.map((x) => `<tr class="clic" data-jogador="${x.id}"><td><b>${esc(x.nome)}</b></td><td>${esc(x.pais)}</td><td class="r">${x.percebido}</td><td>${esc(x.clube)}</td></tr>`).join('')}</tbody></table></div></section>`
    : '';
  if (!v.classes.length) return `${perd}<section class="c"><div class="rot">Ainda não há classes: o primeiro intake mundial é em Junho.</div></section>`;
  const linhas = v.classes.map((c) => `<tr><td><b>${esc(c.nome)}</b> <span class="muted">${esc(c.conf)}</span></td><td class="r">${c.ano}</td><td class="r">${c.n}</td><td class="r">${c.media}</td><td>${ROTULO[c.rotulo] ?? ''}</td><td>${c.semInfo ? '<span class="muted">sem informação</span>' : c.top.map((t) => `<span class="clic" data-jogador="${t.id}">${esc(t.nome)}</span> <span class="muted">${t.pa[0]}–${t.pa[1]} · ${esc(t.clube)}</span>`).join('<br>') || '<span class="muted">—</span>'}</td></tr>`).join('');
  return `${perd}<section class="c"><h2>Mundo · Classes juvenis</h2><div class="rot">Classe anual de 15–16 anos de cada país: tamanho, PA médio do modelo e geração. O top 5 é o que os nossos olheiros vêem (intervalo de PA); fora da cobertura, sem informação.</div>
    <div class="tab-wrap"><table><thead><tr><th>País</th><th class="r">Ano</th><th class="r">Tamanho</th><th class="r">PA médio</th><th>Geração</th><th>Top 5 (scouting)</th></tr></thead><tbody>${linhas}</tbody></table></div></section>`;
}

export function htmlSelecoes(v: VistaSelecoes, ui: UiSelecoes): string {
  const aba = ui.aba ?? 'selecoes';
  const abas = `<div class="reu-accoes"><button class="btn ${aba === 'selecoes' ? 'prim' : ''}" data-selecoes-aba="selecoes">Selecções e convocatórias</button><button class="btn ${aba === 'competicoes' ? 'prim' : ''}" data-selecoes-aba="competicoes">Competições internacionais</button><button class="btn ${aba === 'classes' ? 'prim' : ''}" data-selecoes-aba="classes">Classes juvenis</button></div>`;
  const topo = `<div class="topo"><h1>${svg('globo')} Selecções</h1><span class="sub">${esc(v.convocatoria)}</span></div>${abas}`;
  if (aba === 'competicoes') return topo + htmlComp(v, v.comp);
  if (aba === 'classes') return topo + htmlClasses(v);
  const s = v.selecoes.find((x) => x.codigo === ui.sel) ?? v.selecoes.find((x) => x.convocados.some((c) => c.meu)) ?? v.selecoes[0];
  const meus = (x: VistaSelecoes['selecoes'][number]) => x.convocados.filter((c) => c.meu).length;
  const botao = (x: VistaSelecoes['selecoes'][number]) => `<button class="btn mini ${x.codigo === s.codigo ? 'on' : ''}" data-selecao="${x.codigo}" title="${esc(x.nome)}">${esc(x.nome)}${meus(x) ? ` <span class="chip info" title="Jogadores do teu clube">${meus(x)}</span>` : ''}${x.seleccionador || x.treinador ? '' : ' <span class="chip aviso">vaga</span>'}</button>`;
  const grupo = (g: 'mundial2026' | 'principal', t: string) => `<h3>${t}</h3><div class="sel-lista">${v.selecoes.filter((x) => x.grupo === g).map(botao).join('')}</div>`;
  const sc = s.seleccionador, tv = s.treinador;
  const treinador = tv
    ? `<div class="linha-kv"><span>Seleccionador</span><b class="clic" data-membro-staff="tr:${esc(tv.id)}" role="link" tabindex="0" title="Ver o perfil">${esc(tv.nome)}</b></div>
       <div class="linha-kv"><span>Idade · reputação · contrato</span><span>${tv.idade} · ${tv.reputacao} · até ${tv.fim}</span></div>
       <div class="linha-kv"><span>Resultados face ao esperado</span><span class="${tv.indice >= 0 ? 'bom-t' : 'mau-t'}">${tv.indice >= 0 ? '+' : ''}${tv.indice.toFixed(2)} pontos por jogo</span></div>
       ${sc ? `<div class="linha-kv"><span>Idade · CA · PA (save)</span><span>${n(sc.idade)} · ${n(sc.CA)} · ${n(sc.PA)}</span></div>` : ''}`
    : sc
      ? `<div class="linha-kv"><span>Seleccionador</span><b>${esc(sc.nome)}</b></div>
       <div class="linha-kv"><span>Idade · CA · PA</span><span>${n(sc.idade)} · ${n(sc.CA)} · ${n(sc.PA)}</span></div>
       <div class="linha-kv"><span>No save</span><span class="muted">${esc(sc.origem)}</span></div>`
      : '<div class="linha-kv"><span>Seleccionador</span><span class="chip aviso">Vaga — a confirmar</span></div>';
  const conv = s.convocados.length
    ? `<div class="tab-wrap"><table class="tc"><thead><tr><th>Jogador</th><th>Pos</th><th class="r">Idade</th><th class="r">OVR</th><th class="r">Int.</th><th class="r">Golos</th><th>Clube</th></tr></thead><tbody>${s.convocados.map((c) => `<tr class="clic ${c.meu ? 'meu' : ''}" data-jogador="${c.id}"><td><b>${esc(c.nome)}</b></td><td>${c.pos}</td><td class="r">${c.idade}</td><td class="r"><span class="ovr ${corOvr(c.ovr)}">${c.ovr}</span></td><td class="r">${c.internacionalizacoes}${c.estimado ? '<span class="muted" title="Inclui um número inicial estimado"> est.</span>' : ''}</td><td class="r">${c.golos}</td><td>${esc(c.clube)}</td></tr>`).join('')}</tbody></table></div>`
    : '<div class="rot">Sem jogadores deste país com clube no mundo.</div>';
  const livres = v.fonte === 'fm27'
    ? `<section class="c"><h2>Treinadores disponíveis <span class="muted">(${v.treinadoresLivres.length} livres)</span></h2>
       <button class="btn mini" data-selecoes-livres="${ui.livres ? '0' : '1'}">${ui.livres ? 'Esconder' : 'Mostrar a lista'}</button>
       ${ui.livres ? `<div class="tab-wrap"><table data-lista="treinadores-livres"><thead><tr><th>Treinador</th><th class="r">Idade</th><th>Nacionalidade</th><th class="r">CA</th><th class="r">PA</th></tr></thead><tbody>${v.treinadoresLivres.map((t) => `<tr data-livre="${t.fm_uid}"><td>${esc(t.nome)}</td><td class="r">${n(t.idade)}</td><td>${esc(t.nacionalidade ?? 'a confirmar')}</td><td class="r">${n(t.CA)}</td><td class="r">${n(t.PA)}</td></tr>`).join('')}</tbody></table></div>` : ''}</section>`
    : '';
  return `${topo}
  <section class="c">${grupo('mundial2026', 'Mundial 2026 (48)')}${grupo('principal', 'Outras selecções principais')}</section>
  <section class="c"><h2>${esc(s.nome)} <span class="muted">${s.codigo}${s.confederacao ? ` · ${s.confederacao}` : ''} · OVR médio do onze ${s.ovrMedio || '—'}</span></h2>
    ${treinador}
    <div class="linha-kv"><span>Adjuntos</span><span class="muted">${esc(s.adjuntos)}</span></div>
    <div class="linha-kv"><span>Staff</span><span class="muted">${esc(s.staff)}</span></div>
    ${s.jogos.length ? `<h3>Jogos</h3>${s.jogos.map((j) => jogo(j)).join('')}` : ''}
  </section>
  <section class="c"><h2>Convocatória <span class="muted">${s.convocados.length}/${v.tamanho}${s.incompleta ? ' · incompleta' : ''}</span></h2>
    <div class="rot">${esc(s.fonteConvocatoria)}</div>${conv}</section>
  ${v.noticias.length ? `<section class="c"><h2>Mercado de seleccionadores e notícias</h2>${v.noticias.map((x) => `<div class="linha-kv"><span>${esc(x.texto)}</span><span class="muted">${esc(x.data)}</span></div>`).join('')}</section>` : ''}
  ${livres}`;
}
