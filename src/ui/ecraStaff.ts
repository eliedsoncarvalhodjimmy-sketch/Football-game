// Prompt 30: OVR, potencial e ficha do staff (mesmas cores e formato dos jogadores), procura de staff e melhores treinadores.
import { esc, fM } from './ecras.ts';
import { dobra } from './dobra.ts';
import { ATRIBUTOS_FM } from '../config/staffOvr.ts';
import type { MudaArea, VistaImpacto } from '../jogo/vistaImpacto.ts';
import { EXPLICA_ATRIBUTO } from '../config/staffEfeitos.ts';
import type { FichaStaffVista, FiltrosStaff, LinhaProcura, LinhaQuadro, Par, ValoresStaff, VistaProcuraStaff } from '../jogo/vistaFichaStaff.ts';

const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const corAtr = (v: number) => (v >= 16 ? 'v20' : v >= 13 ? 'v15' : v >= 9 ? 'v10' : 'v5');
export const parTxt = (p: Par) => (p[0] === p[1] ? String(p[0]) : `${p[0]}–${p[1]}`);
export const ovrPar = (p: Par, titulo = 'OVR (1–100)') => (p[0] === p[1] ? `<span class="ovr ${corOvr(p[0])}" title="${titulo}">${p[0]}</span>` : `<span class="intervalo" title="${titulo}: o que o teu staff consegue avaliar">${parTxt(p)}</span>`);
/** Seta da última revisão. */
export const setaStaff = (d: number) => (Math.abs(d) < 1 ? '' : `<span class="seta-st ${d > 0 ? 'sobe' : 'desce'}" title="Última revisão: ${d > 0 ? '+' : '−'}${String(Math.abs(d) / 10).replace('.', ',')}" aria-label="${d > 0 ? 'subiu' : 'desceu'} na última revisão">${d > 0 ? '▲' : '▼'}</span>`);
/** OVR, seta e potencial, lado a lado. */
export const valStaff = (v: ValoresStaff) => `<span class="val-st">${ovrPar(v.ovr)}${setaStaff(v.seta)}<span class="pot-st" title="Potencial">${parTxt(v.pot)}</span></span>`;
const ID_ATR = new Map(ATRIBUTOS_FM.map((a) => [a.nome as string, a.id]));
/** Prompt 31: tocar num atributo do staff mostra uma linha a explicar o que ele faz no jogo. */
const explica = (nome: string) => { const id = ID_ATR.get(nome); return id ? ` data-explica="${id}" role="button" tabindex="0" title="${esc(EXPLICA_ATRIBUTO[id])}"` : ''; };
export function mostrarExplicacao(el: HTMLElement): void {
  const id = el.dataset.explica as keyof typeof EXPLICA_ATRIBUTO, caixa = el.closest<HTMLElement>('.st-atrs, .ficha-st');
  if (!caixa) return;
  // Logo por baixo do atributo tocado, a toda a largura.
  const ant = caixa.querySelector<HTMLElement>('.st-explica'), mesmo = ant?.dataset.id === id; ant?.remove();
  if (mesmo) return;
  const nome = ATRIBUTOS_FM.find((a) => a.id === id)?.nome ?? '', p = document.createElement('div');
  p.className = 'rot st-explica'; p.setAttribute('role', 'status'); el.after(p);
  p.dataset.id = id; p.textContent = `${nome}: ${EXPLICA_ATRIBUTO[id]}`;
}
export const atrsStaff = (l: [string, Par][]) => `<div class="st-atrs">${l.map(([a, x]) => `<span class="st-a clic"${explica(a)}><span>${esc(a)}</span><b class="v ${corAtr((x[0] + x[1]) / 2)}">${parTxt(x)}</b></span>`).join('')}</div>`;

/** Evolução do OVR por época, com o potencial a tracejado. */
function graficoOvr(f: FichaStaffVista): string {
  const h = f.historico;
  if (h.length < 2) return '<div class="rot">O gráfico começa a encher-se no fim da primeira época.</div>';
  const W = 360, H = 150, e = 30, d = 14, t = 14, b = 22, pot = f.pot[1];
  const lo = Math.max(0, Math.min(...h.map((x) => x.ovr)) - 4), hi = Math.min(100, Math.max(pot, ...h.map((x) => x.ovr)) + 3);
  const x = (i: number) => e + ((W - e - d) * i) / (h.length - 1), y = (v: number) => t + ((H - t - b) * (hi - v)) / Math.max(1, hi - lo);
  const salto = Math.max(1, Math.ceil(h.length / 7)), rot = (ano: number) => `${String(ano % 100).padStart(2, '0')}/${String((ano + 1) % 100).padStart(2, '0')}`;
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="OVR por época: de ${h[0].ovr} para ${h[h.length - 1].ovr}; potencial ${parTxt(f.pot)}">
    ${[lo, Math.round((lo + hi) / 2), hi].map((v) => `<line x1="${e}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" class="g-base" opacity=".45"/><text x="${e - 5}" y="${y(v) + 3}" text-anchor="end" class="g-eixo">${v}</text>`).join('')}
    <line x1="${e}" x2="${W - d}" y1="${y(pot)}" y2="${y(pot)}" stroke="var(--suave)" stroke-width="1.5" stroke-dasharray="4 4"/><text x="${W - d}" y="${y(pot) - 4}" text-anchor="end" class="g-eixo">potencial ${parTxt(f.pot)}</text>
    <polyline points="${h.map((p, i) => `${x(i)},${y(p.ovr)}`).join(' ')}" fill="none" stroke="#4a86f0" stroke-width="2" stroke-linejoin="round"/>
    ${h.map((p, i) => `<g><circle cx="${x(i)}" cy="${y(p.ovr)}" r="4" fill="#4a86f0" stroke="var(--cartao)" stroke-width="2"/><rect x="${x(i) - 14}" y="${t}" width="28" height="${H - t - b}" fill="transparent"><title>${i === h.length - 1 ? 'Agora' : `Fim de ${rot(p.ano)}`}: ${p.ovr}</title></rect></g>`).join('')}
    <text x="${x(h.length - 1)}" y="${y(h[h.length - 1].ovr) + 16}" text-anchor="end" class="g-eixo g-val">${h[h.length - 1].ovr}</text>
    ${h.map((p, i) => (i % salto === 0 && x(h.length - 1) - x(i) > 50 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="g-eixo">${rot(p.ano)}</text>` : i === h.length - 1 ? `<text x="${W - d}" y="${H - 6}" text-anchor="end" class="g-eixo">agora</text>` : '')).join('')}</svg>`;
}

/** Secções da ficha: atributos por grupo, outras funções e evolução. */
export function htmlFichaStaff(f: FichaStaffVista): string {
  return `<section class="c s12"><h2>Atributos (1–20)</h2>${f.exacto ? '' : `<div class="rot" style="margin-bottom:8px">Não trabalha para ti: os valores são o que o teu staff consegue avaliar («Avaliar staff»).</div>`}${f.estimado ? '<div class="rot" style="margin-bottom:8px">Atributos estimados: os dados reais desta pessoa não existem no ficheiro.</div>' : ''}
      <div class="ficha-st">${f.grupos.map((g) => `<div><h3>${esc(g.nome)}</h3>${g.atributos.map((a) => `<div class="atr-linha clic${a.chave ? ' dest-chave' : ''}"${explica(a.nome)}><span>${esc(a.nome)}</span><span class="v ${corAtr((a.v[0] + a.v[1]) / 2)}">${parTxt(a.v)}</span></div>`).join('')}</div>`).join('')}</div>
      <div class="rot" style="margin-top:8px"><span class="leg-dest"><i class="dest-chave"></i></span> Os que mais contam na função. Toca num atributo para saberes o que faz no jogo.</div></section>
    <section class="c s6"><h2>Evolução do OVR</h2>${f.historico.length ? graficoOvr(f) : '<div class="rot">Só conheces a evolução de quem trabalha para ti e dos treinadores de reputação mundial.</div>'}</section>
    <section class="c s6"><h2>Aptidão para outras funções</h2>${f.outras.length ? f.outras.map((x) => `<div class="linha-kv"><span>${esc(x.cargo)}</span><span><span class="muted">aptidão ${x.aptidao}/20 · </span>${ovrPar(x.ovr, 'OVR nessa função')}</span></div>`).join('') : '<div class="rot">Só está à vontade na função dele.</div>'}</section>`;
}

/** Quadro alargado do clube: gente que lá trabalha sem ser titular. */
export function htmlQuadro(l: LinhaQuadro[], meu: boolean): string {
  if (!l.length) return '';
  return dobra('staff-quadro', 'Quadro alargado', `<div class="rot" style="margin:0 0 6px">Trabalham no clube sem serem titulares do cargo; o salário deles está em «Outros salários».</div>
    <div class="tab-wrap"><table class="tab-staff tc"><thead><tr><th>Nome</th><th class="r">OVR · Pot.</th><th class="r">Idade</th><th class="r">Salário</th>${meu ? '<th></th>' : ''}</tr></thead><tbody>${l.map((m) => `<tr><td class="q"><b class="clic" data-membro-staff="${esc(m.id)}" role="link" tabindex="0">${esc(m.nome)}</b><div class="rot">${esc(m.funcao)}</div></td><td class="r">${valStaff(m)}</td><td class="r">${m.idade}</td><td class="r">${fM(m.salario)}/ano</td>${meu ? `<td class="r">${m.titular ? `<button class="btn" data-titular-staff="${esc(m.id)}" data-nome="${esc(m.nome)}">Tornar titular</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`, { resumo: `${l.length} ${l.length === 1 ? 'pessoa' : 'pessoas'} sem lugar de titular` });
}

// ---------------------------------------------------------------- procura e melhores do mundo

export interface UiProcura { tab: 'procura' | 'melhores'; f: FiltrosStaff }

export function htmlProcuraStaff(v: VistaProcuraStaff, ui: UiProcura): string {
  const cab = `<div class="topo"><h1>Staff do mundo</h1><div class="direita"><button class="btn" data-ir-staff="1">‹ Voltar</button></div></div>
    <div class="filtros"><div class="seg" role="group" aria-label="Lista"><button data-tab-procura="procura" class="${ui.tab === 'procura' ? 'on' : ''}">Procurar staff</button><button data-tab-procura="melhores" class="${ui.tab === 'melhores' ? 'on' : ''}">Melhores treinadores do mundo</button></div></div>`;
  const nome = (l: LinhaProcura) => `<b class="clic" data-membro-staff="${esc(l.id)}" role="link" tabindex="0">${esc(l.nome)}</b><div class="rot">${esc(l.cargo)} · ${l.clubeId ? `<span class="clic" data-clube="${esc(l.clubeId)}" role="link" tabindex="0">${esc(l.clube)}</span>` : esc(l.clube)}</div>`;
  if (ui.tab === 'melhores') {
    return cab + `<section class="c"><h2>Os ${v.melhores.length} melhores</h2><div class="tab-wrap"><table class="tab-staff tc"><thead><tr><th class="r">#</th><th>Treinador</th><th class="r">OVR · Pot.</th><th class="r" title="Mudança desde a época anterior">Mudou</th><th class="r">Idade</th><th class="r">Reputação</th></tr></thead><tbody>${v.melhores.map((l) => `<tr><td class="r muted">${l.pos}</td><td class="q">${nome(l)}</td><td class="r">${valStaff({ ...l, seta: 0 })}</td><td class="r">${l.mudou === null ? '<span class="muted">novo</span>' : l.mudou === 0 ? '<span class="muted">=</span>' : `<span class="seta-st ${l.mudou > 0 ? 'sobe' : 'desce'}">${l.mudou > 0 ? '▲ +' : '▼ −'}${Math.abs(l.mudou)}</span>`}</td><td class="r">${l.idade}</td><td class="r">${l.reputacao}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  const f = ui.f, op = (l: [string, string][], x: string | undefined) => l.map(([k, n]) => `<option value="${esc(k)}"${k === (x ?? '') ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const num = (k: keyof FiltrosStaff, rot: string, x: number | undefined, extra = '') => `<label>${rot} <input type="number" inputmode="numeric" data-fproc="${k}" value="${x ?? ''}" ${extra}></label>`;
  const atr = ATRIBUTOS_FM.find((a) => a.id === f.ordem);
  return cab + `<section class="c"><div class="filtros filtros-st">
      <label>Nome <input type="search" data-fproc="q" value="${esc(f.q ?? '')}" placeholder="Nome"></label>
      <label>Função <select data-fproc="grupo">${op([['', 'Todas'], ...v.grupos], f.grupo)}</select></label>
      <label>Situação <select data-fproc="estado">${op([['', 'Todos'], ['livre', 'Livres'], ['contratado', 'Com contrato']], f.estado)}</select></label>
      ${num('ovr', 'OVR mínimo', f.ovr, 'min="1" max="100"')}${num('pot', 'Potencial mínimo', f.pot, 'min="1" max="100"')}${num('idade', 'Idade máxima', f.idade, 'min="18" max="90"')}${num('salario', 'Salário máximo (€/ano)', f.salario, 'min="0" step="10000"')}
      <label>Nacionalidade <select data-fproc="pais">${op([['', 'Todas'], ...v.paises.map((p) => [p, p] as [string, string])], f.pais)}</select></label>
      <label>Ordenar por <select data-fproc="ordem">${op(v.ordens, f.ordem ?? 'ovr')}</select></label>
      <button class="btn" data-fproc-limpar="1">Limpar</button></div>
    <div class="rot">${v.total.toLocaleString('pt-PT')} pessoas${v.total > v.linhas.length ? `; mostram-se as primeiras ${v.linhas.length}` : ''}. Fora do teu clube, os valores são intervalos.</div>
    <div class="tab-wrap"><table class="tab-staff tc"><thead><tr><th>Nome</th><th class="r">OVR · Pot.</th>${atr ? `<th class="r">${esc(atr.nome)}</th>` : ''}<th class="r">Idade</th><th>País</th><th class="r">Salário</th><th class="r">Contrato</th></tr></thead><tbody>${v.linhas.map((l) => `<tr><td class="q">${nome(l)}</td><td class="r">${valStaff(l)}</td>${atr ? `<td class="r"><b>${l.destaque ?? ''}</b></td>` : ''}<td class="r">${l.idade}</td><td>${esc(l.pais || '—')}</td><td class="r">${l.salario ? `${fM(l.salario)}/ano` : '—'}</td><td class="r">${l.fim || '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Ninguém com estes filtros.</td></tr>'}</tbody></table></div></section>`;
}

// ---------------------------------------------------------------- Impacto do staff (Prompt 31)

const pcE = (e: number) => Math.round(((Math.max(-1, Math.min(1, e)) + 1) / 2) * 100);
const DEC: Record<string, string> = { aceita: 'o treinador aceitou', parcial: 'o treinador aceitou em parte', ignora: 'o treinador não aceitou' };
export function htmlImpacto(v: VistaImpacto): string {
  const s = v.semana, fm = Math.max(...s.fases.map((f) => Math.abs(f.horas)), 0.01);
  return `<div class="topo"><h1>Impacto do staff</h1><span class="sub">o que a tua equipa técnica dá ao clube, comparada com a média da liga</span><div class="direita"><button class="btn" data-ir-staff="1">‹ Voltar</button></div></div>
  <div class="grelha">
    <section class="c s12"><h2>Plano da semana</h2><div class="rot">O treinador reparte o treino pelas fases do jogo (estilo dele, pontos fracos da equipa e próximo adversário). Mais horas: <b>${esc(s.foco)}</b>.</div>
      <div class="imp-sem">${s.fases.map((f) => `<div class="imp-f"><span>${esc(f.nome)}</span><span class="imp-h" aria-label="${f.horas >= 0 ? 'mais' : 'menos'} horas do que o normal"><i class="${f.horas >= 0 ? 'mais' : 'menos'}" style="width:${Math.round((50 * Math.abs(f.horas)) / fm)}%"></i></span></div>`).join('')}</div>
      <div class="filtros"><label>Sugerir um foco <select id="foco-treino">${s.fases.map((f) => `<option value="${f.id}"${s.sugestao?.fase === f.id ? ' selected' : ''}>${esc(f.nome)}</option>`).join('')}</select></label><button class="btn" data-foco-treino="1">Sugerir</button>${s.sugestao ? `<button class="btn" data-foco-treino="0">Retirar</button><span class="rot">Sugestão actual: ${esc(s.fases.find((f) => f.id === s.sugestao!.fase)?.nome ?? '')}; ${DEC[s.sugestao.decisao]}.</span>` : '<span class="rot">Gasta capital junto do treinador; ele decide.</span>'}</div></section>
    ${v.falta > 0.02 ? `<section class="c s12"><div class="chip aviso"><span class="pt"></span>Faltam treinadores para ${v.plantel} jogadores: o treino rende menos.</div></section>` : ''}
    ${v.grupos.map((g) => `<section class="c s6"><h2>${esc(g.nome)}</h2>${g.areas.map((a) => `<div class="imp-a"><div class="imp-cab"><b>${esc(a.nome)}</b><span class="chip ${a.cor}">${a.nivel}</span></div>
      <div class="imp-b" role="meter" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="${Math.round(a.e * 100)}" aria-label="${esc(a.nome)}: ${a.nivel}; média da liga ${Math.round(a.liga * 100)}"><i class="${a.cor || 'neutro'}" style="width:${Math.max(2, pcE(a.e))}%"></i><u style="left:${pcE(a.liga)}%" title="Média da liga"></u></div>
      <div class="imp-t">${esc(a.texto.charAt(0).toUpperCase() + a.texto.slice(1))}</div>
      ${a.cor === 'mau' ? `<div class="imp-r">${a.responsavel ? `<span class="rot">Responsável: <span class="clic" data-membro-staff="${esc(a.responsavel.id)}" role="link" tabindex="0">${esc(a.responsavel.nome)}</span></span>` : '<span class="rot">Lugar vago</span>'}<button class="btn mini" data-procurar-area="${esc(a.procurar.grupo)}:${esc(a.procurar.ordem)}">Procurar melhor</button></div>` : ''}</div>`).join('')}</section>`).join('')}
    <section class="c s12"><div class="rot">Barra: de fraco (esquerda) a forte (direita), pelos valores do mundo. O traço é a média da tua liga. O bom staff nota-se ao longo dos meses: num só jogo o efeito é pequeno.</div></section>
  </div>`;
}
/** «O que muda se o contratares», área a área. */
export const htmlMuda = (m?: { sai: string | null; areas: MudaArea[] }) => (!m ? '' : `<section class="c s12"><h2>O que muda se o contratares</h2>${m.sai ? `<div class="rot">No lugar de ${esc(m.sai)}.</div>` : ''}${m.areas.length
  ? m.areas.map((a) => `<div class="imp-m"><span class="imp-s ${a.melhor ? 'sobe' : 'desce'}" aria-label="${a.melhor ? 'melhora' : 'piora'}">${a.melhor ? '▲' : '▼'}</span><span><b>${esc(a.nome)}</b> <span class="rot">${a.de === a.para ? a.para : `${a.de} → ${a.para}`}</span><br>${esc(a.texto.charAt(0).toUpperCase() + a.texto.slice(1))}</span></div>`).join('')
  : '<div class="rot">Quase nada muda nas áreas do clube.</div>'}<div class="rot" style="margin-top:6px">Estimativa do teu director desportivo: quanto melhor ele avalia o staff, mais certa é.</div></section>`);
