// Ficha de qualquer clube (aberta das Competições), selector de competições com logos e pesquisa de clubes, e o
// calendário do clube do utilizador (modal do protótipo, botão ao lado da gravação). Só HTML e o modal; os cliques
// da ficha e do selector são ligados em app.ts (delegação por data-*).
import { curtoPublico, nAdeptos, textoPublico } from './publico.ts';
import { atrsStaff, htmlQuadro, valStaff } from './ecraStaff.ts';
import { htmlPalmares, htmlResumoPalmares } from './palmares.ts';
import { htmlFilosofia } from './ecrasA4.ts';
import type { VistaClube, VistaCalendario, JogoClube } from '../jogo/vistasClube.ts';
import type { VistaCompeticoes } from '../jogo/vistasA4.ts';
import type { LinhaMercado } from '../jogo/vistasA3.ts';
import { esc, fM } from './ecras.ts';
import { escudo, logoCompeticao, svg, ICON } from './icones.ts';
import { urlLogoCompeticao } from './logos.ts';

const DIA_MS = 864e5;
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dataDe = (dia: number) => new Date(dia * DIA_MS);
const fData = (dia: number) => { const d = dataDe(dia); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3).toLowerCase()} ${d.getUTCFullYear()}`; };
const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const ovrN = (o: [number, number]) => (o[0] === o[1] ? `<span class="ovr ${corOvr(o[0])}">${o[0]}</span>` : `<span class="intervalo">${o[0]}–${o[1]}</span>`);
const potE = (p: number) => Math.max(0.5, Math.min(5, Math.round(((p - 40) / 12) * 2) / 2));
const estrelas = (a: number, b: number) => { const s = (x: number) => '★'.repeat(Math.floor(x)) + (x % 1 ? '½' : ''); return a === b ? s(a) : `${s(a)}–${s(b)}`; };
const conh = (k: number) => `<span class="chip ${k >= 80 ? 'bom' : k >= 50 ? 'aviso' : 'mau'}">${k}%</span>`;
const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Nome de clube clicável (abre a ficha). */
export const nomeClube = (id: string, nome: string, cores: [string, string], t = 16) => `<span class="clube-lig" data-clube="${esc(id)}" role="link" tabindex="0">${escudo(cores, t)}<b>${esc(nome)}</b></span>`;

// ---------------------------------------------------------------- selector das competições

export interface UiSeletor { pesq: string; aberto: boolean }

export function htmlSeletorComp(v: VistaCompeticoes, ui: UiSeletor) {
  const sel = v.comps.find((x) => x.id === v.sel);
  const logo = (id: string, nome: string, t = 22) => (urlLogoCompeticao(id) ? logoCompeticao(id, nome, t) : `<span class="sc-sem-logo" style="width:${t}px;height:${t}px">${esc(nome.slice(0, 1))}</span>`);
  const botao = `<button class="sc-botao" data-comp-abrir="1" aria-expanded="${ui.aberto}">${sel ? logo(sel.id, sel.nome, 26) : ''}<span>${esc(sel?.nome ?? 'Escolhe a competição')}${sel?.minha ? ' ★' : ''}</span><span class="sc-seta">▾</span></button>`;
  if (!ui.aberto) return `<div class="sc">${botao}</div>`;
  const q = sem(ui.pesq.trim());
  const comps = v.comps.filter((x) => !q || sem(x.nome).includes(q) || sem(x.grupo).includes(q));
  const grupos = new Map<string, typeof comps>();
  for (const c of comps) { const g = c.minha ? 'As minhas competições' : c.grupo; if (!grupos.has(g)) grupos.set(g, []); grupos.get(g)!.push(c); }
  const ordemG = [...grupos.keys()].sort((a, b) => (a === 'As minhas competições' ? -1 : b === 'As minhas competições' ? 1 : a === 'Continentais' ? -1 : b === 'Continentais' ? 1 : a.localeCompare(b, 'pt')));
  const clubes = q.length >= 2 ? v.clubes.map((x) => ({ x, n: sem(x.nome) })).filter((o) => o.n.includes(q))
    .sort((a, b) => Number(!a.n.split(/[\s.-]+/).some((p) => p.startsWith(q))) - Number(!b.n.split(/[\s.-]+/).some((p) => p.startsWith(q))) || a.n.localeCompare(b.n)).slice(0, 40).map((o) => o.x) : [];
  return `<div class="sc">${botao}<div class="sc-painel" role="dialog" aria-label="Competições e clubes">
    <input type="search" data-comp-pesq="1" placeholder="Procurar liga, taça, país ou clube…" aria-label="Procurar" value="${esc(ui.pesq)}" autocomplete="off">
    <div class="sc-lista">
      ${ordemG.map((g) => `<div class="sc-grupo">${esc(g)}</div>${grupos.get(g)!.map((c) => `<button class="sc-item ${c.id === v.sel ? 'on' : ''}" data-comp-sel="${esc(c.id)}">${logo(c.id, c.nome)}<span><b>${esc(c.nome)}</b></span></button>`).join('')}`).join('')}
      ${clubes.length ? `<div class="sc-grupo">Clubes</div>${clubes.map((x) => `<button class="sc-item" data-clube="${esc(x.id)}">${escudo(x.cores, 22)}<span><b>${esc(x.nome)}</b><small>${esc(x.liga)} · ${esc(x.pais)}</small></span></button>`).join('')}` : ''}
      ${!clubes.length && !comps.length ? '<div class="rot" style="padding:10px">Nada encontrado.</div>' : ''}
    </div></div></div>`;
}

// ---------------------------------------------------------------- ficha do clube

export interface UiClube { id: string; tab: 'geral' | 'plantel' | 'staff' | 'palmares'; plantel: 'principal' | 'sub21' | 'sub18'; voltar: string }

const ROT_TIPO: Record<string, string> = { liga: 'Liga', taca: 'Taça', ucl: 'UCL', uel: 'UEL', uecl: 'UECL', cont: 'Cont.', amig: 'Amigável' };
const linhaJogo = (j: JogoClube) => `<div class="jogo-l"><span class="muted">${fData(j.dia)}<div class="rot">${esc(j.compNome)}</div></span><span>${j.casa ? 'vs' : '@'} ${nomeClube(j.advId, j.adv, j.advCores)}${j.pub ? `<div>${curtoPublico(j.pub)}</div>` : ''}</span>${j.res ? `<span><b class="num" style="font-size:18px">${j.res}</b> <span class="res ${j.resultado}">${j.resultado}</span></span>` : `<span class="chip info">${ROT_TIPO[j.tipo] ?? ''}</span>`}</div>`;

function tabelaPlantel(l: LinhaMercado[], meu: boolean) {
  if (!l.length) return '<div class="rot">Sem jogadores neste escalão.</div>';
  return `<div class="tab-wrap"><table class="tc"><thead><tr><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Nac.</th>${meu ? '' : '<th class="r">Conhec.</th>'}<th>OVR</th><th>Potencial</th><th class="r" title="Jogos na época">J</th><th class="r" title="Golos na época">G</th><th class="r" title="Assistências na época">A</th><th class="r">Valor</th></tr></thead><tbody>${l.map((x) => `<tr class="clic" data-jogador="${x.id}"><td><b>${esc(x.nome)}</b>${x.listado ? ' <span class="chip info">à venda</span>' : ''}</td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${esc(x.pais)}</td>${meu ? '' : `<td class="r">${conh(x.conh)}</td>`}<td>${ovrN(x.ovr)}</td><td class="estrelas">${estrelas(potE(x.pot[0]), potE(x.pot[1]))}</td><td class="r">${x.jogos ?? 0}</td><td class="r">${x.golos ?? 0}</td><td class="r">${x.assist ?? 0}</td><td class="r">${fM(x.valor)}</td></tr>`).join('')}</tbody></table></div>`;
}

export function htmlClube(v: VistaClube, ui: UiClube) {
  const tabs: [UiClube['tab'], string][] = [['geral', 'Visão geral'], ['plantel', 'Plantéis'], ['staff', 'Staff'], ['palmares', `Palmarés${v.palmares.total ? ` (${v.palmares.total})` : ''}`]];
  const cab = `<div class="topo clube-topo"><button class="btn" data-clube-voltar="1">‹ Voltar</button>${escudo(v.cores, 56, ' escudo-ficha')}<div><h1>${esc(v.nome)}${v.meu ? ' <span class="chip bom">o teu clube</span>' : ''}</h1>
      <span class="sub">${v.liga ? `${urlLogoCompeticao(v.liga.id) ? logoCompeticao(v.liga.id, v.liga.nome, 20) : ''} ${esc(v.liga.nome)}${v.liga.pos ? ` · ${v.liga.pos}.º de ${v.liga.equipas}` : ''} · ` : ''}${esc(v.pais)}${v.cidade ? ` · ${esc(v.cidade)}` : ''}</span></div></div>
    <div class="filtros"><div class="seg" role="group" aria-label="Secções do clube">${tabs.map(([k, t]) => `<button data-tabclube="${k}" class="${k === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    ${v.restricoes.map((t) => `<div class="rot" style="margin-bottom:8px"><span class="chip mau"><span class="pt"></span>Restrição</span> ${esc(t)}</div>`).join('')}`;
  if (ui.tab === 'plantel') {
    const n = { principal: v.plantel.principal.length, sub21: v.plantel.sub21.length, sub18: v.plantel.sub18.length };
    const esc2: [UiClube['plantel'], string][] = [['principal', `Principal (${n.principal})`], ['sub21', `Sub-21 (${n.sub21})`], ['sub18', `Sub-18 (${n.sub18})`]];
    return cab + `<div class="filtros"><div class="seg" role="group" aria-label="Escalão">${esc2.map(([k, t]) => `<button data-plclube="${k}" class="${k === ui.plantel ? 'on' : ''}">${t}</button>`).join('')}</div>${v.meu ? '' : '<span class="muted">OVR e potencial: o que os teus olheiros sabem.</span>'}</div>
      <section class="c">${tabelaPlantel(v.plantel[ui.plantel], v.meu)}</section>`;
  }
  if (ui.tab === 'palmares') return cab + htmlPalmares(v.palmares);
  if (ui.tab === 'staff') {
    const t = v.treinador;
    return cab + `<div class="grelha">${t ? `<section class="c s12"><h2>Treinador principal</h2><div class="linha-kv"><span class="clic" data-membro-staff="tr:${esc(t.id)}" role="link" tabindex="0" title="Ver o perfil"><b style="font-size:17px">${esc(t.nome)}</b> ${valStaff(t.val)}<div class="rot">${t.idade} anos · ${esc(t.estilo)}${t.formacao ? ` · ${esc(t.formacao)}` : ''}</div></span></div></section>` : ''}
      <section class="c s12"><h2>Equipa técnica e departamentos<span class="chip" style="margin-left:8px">${v.staff.length}</span></h2>${v.staff.length ? `<div class="tab-wrap"><table class="tc"><thead><tr><th>Cargo</th><th>Nome</th><th class="r">Idade</th><th class="r">OVR · Pot.</th></tr></thead><tbody>${v.staff.map((m) => `<tr><td class="muted">${esc(m.cargo)}${m.filosofia ? `<div style="margin-top:4px">${htmlFilosofia(m.filosofia)}</div>` : ''}</td><td><b class="clic" data-membro-staff="${esc(m.id)}" role="link" tabindex="0" title="Ver o perfil">${esc(m.nome)}</b></td><td class="r">${m.idade}</td><td class="r">${valStaff(m.val)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="rot">Sem staff registado.</div>'}</section>${htmlQuadro(v.quadro, false)}</div>`;
  }
  const kv = (k: string, val: string) => `<div class="linha-kv"><span class="muted">${k}</span><span>${val}</span></div>`;
  const dr = v.direccao, p = dr.presidente, d = dr.dd;
  const gerado = (o: string) => (o === 'gerado' ? ' <span class="chip">gerado</span>' : '');
  const direccao = `<section class="c s12"><h2>Direcção</h2><div class="grelha">
      <div class="s4"><div class="rot">Presidente</div>${p ? `<b style="font-size:16px">${esc(p.nome)}</b>${gerado(p.origem)}<div class="rot">${p.idade ? `${p.idade} anos · ` : ''}${esc(p.perfil)} · reputação ${p.reputacao} · desde ${new Date(p.desde * 864e5).getUTCFullYear()}</div>` : '<div class="rot">—</div>'}</div>
      <div class="s4"><div class="rot">Director desportivo</div>${d ? `<b class="clic" style="font-size:16px" data-membro-staff="dd:${esc(d.id)}" role="link" tabindex="0">${esc(d.nome)}</b>${gerado(d.origem)} ${valStaff(d.val)}<div class="rot">${d.idade} anos · reputação ${d.reputacao} · desde ${new Date(d.desde * 864e5).getUTCFullYear()}</div>${atrsStaff(d.atributos)}` : '<div class="rot">Sem director desportivo.</div>'}</div>
      <div class="s4"><div class="rot">Histórico</div>${dr.historico.map((h) => `<div class="linha-kv"><span class="muted">${new Date(h.dia * 864e5).getUTCFullYear()}</span><span>${esc(h.texto)}</span></div>`).join('') || '<div class="rot">Sem mudanças.</div>'}</div>
    </div></section>`;
  return cab + `<div class="grelha">
    ${htmlResumoPalmares(v.palmares)}
    <section class="c s4"><h2>Clube</h2>${kv('Estádio', `${esc(v.estadio || '—')}${v.capacidade ? ` · ${v.capacidade.toLocaleString('pt-PT')} lugares` : ''}`)}${v.publico ? `${kv('Público médio', v.publico.media === null ? (v.publico.anterior ? `${nAdeptos(v.publico.anterior)} (época passada)` : '—') : `${nAdeptos(v.publico.media)} · ${v.publico.ocupacao}%`)}${v.publico.media !== null ? kv('Melhor / pior casa', `${nAdeptos(v.publico.melhor!)} / ${nAdeptos(v.publico.pior!)}`) : ''}${kv('Bilhetes de época', nAdeptos(v.publico.titulares))}` : ''}${kv('Reputação', String(v.reputacao))}${kv('Saúde financeira', v.saude)}${kv('Valor do plantel', fM(v.valorPlantel))}${kv('Idade média', v.idadeMedia ? String(v.idadeMedia).replace('.', ',') : '—')}${kv('Jogadores', `${v.plantel.principal.length} · Sub-21 ${v.plantel.sub21.length} · Sub-18 ${v.plantel.sub18.length}`)}</section>
    <section class="c s4"><h2>Treinador</h2>${v.treinador ? `${kv('Nome', `<b class="clic" data-membro-staff="tr:${esc(v.treinador.id)}" role="link" tabindex="0">${esc(v.treinador.nome)}</b> ${valStaff(v.treinador.val)}`)}${kv('Idade', String(v.treinador.idade))}${kv('Estilo', esc(v.treinador.estilo))}${kv('Formação', esc(v.treinador.formacao || '—'))}` : '<div class="rot">Sem treinador.</div>'}${v.filosofia ? kv('Filosofia do clube', v.meu ? `<select data-filosofia="1" aria-label="Filosofia de jogo do clube">${v.filosofia.opcoes.map((o) => `<option value="${o.id}"${o.id === v.filosofia!.id ? ' selected' : ''}>${esc(o.nome)}</option>`).join('')}</select>` : esc(v.filosofia.nome)) : ''}
      <h2 style="margin-top:12px">Forma</h2><div class="forma-cl">${v.forma.length ? v.forma.map((r) => `<span class="res ${r}">${r}</span>`).join('') : '<span class="rot">Ainda sem jogos.</span>'}</div></section>
    <section class="c s4"><h2>Melhores jogadores</h2>${[...v.plantel.principal].sort((a, b) => b.ovr[0] + b.ovr[1] - a.ovr[0] - a.ovr[1]).slice(0, 6).map((x) => `<div class="linha-kv clic" data-jogador="${x.id}"><span><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade}</span></span>${ovrN(x.ovr)}</div>`).join('') || '<div class="rot">—</div>'}</section>
    <section class="c s6"><h2>Últimos jogos</h2>${v.ultimos.map(linhaJogo).join('') || '<div class="rot">Ainda sem jogos nesta época.</div>'}</section>
    <section class="c s6"><h2>Próximos jogos</h2>${v.proximos.map(linhaJogo).join('') || '<div class="rot">Sem jogos marcados.</div>'}</section>
    ${direccao}
  </div>`;
}

// ---------------------------------------------------------------- calendário (modal do protótipo)

const SVG_TROCA = '<svg class="troca" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-label="janela aberta"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>';
const SVG_REC = '<svg class="c2-rec" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="dia de recuperação"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
const ROT_CAL: Record<string, string> = { liga: 'LIGA', taca: 'TAÇA', ucl: 'UCL', uel: 'UEL', uecl: 'UECL', cont: 'CONT.', amig: 'AMIG.' };

/** Calendário aberto: a simulação dia a dia actualiza-o e usa o painel do lado (estado, Parar, Jogar, avisos). */
export interface CalendarioAberto { el: HTMLElement; painel: HTMLElement; actualizar(v: VistaCalendario): void; fechar(): void; aoFechar: (() => void) | null; simulando: boolean }

/** Abre o calendário. `simular(dia)` simula dia a dia até ao dia escolhido, no próprio calendário. */
export function abrirCalendario(v: VistaCalendario, cores: [string, string], simular: (dia: number) => void): CalendarioAberto {
  let jogos = new Map<number, JogoClube>(), janela = new Set<number>(), paragens = new Set<number>(), hoje = dataDe(v.hoje);
  const indexar = () => {
    jogos = new Map(); for (const j of v.jogos) if (!jogos.has(j.dia)) jogos.set(j.dia, j);
    janela = new Set(v.janela); paragens = new Set(v.paragens); hoje = dataDe(v.hoje);
  };
  indexar();
  let mes = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1);
  let sel: number | null = null;
  const el = document.createElement('div');
  el.id = 'modal-cal'; el.className = 'fundo-modal';
  const painel = document.createElement('div');
  painel.className = 'c2-simul';
  const fechar = () => { el.remove(); document.removeEventListener('keydown', tecla); cal.aoFechar?.(); };
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
  const desenhar = () => {
    const base = new Date(mes);
    const diaIni = Math.round(mes / DIA_MS) - ((base.getUTCDay() + 6) % 7);
    let cel = '';
    for (let k = 0; k < 42; k++) {
      const dia = diaIni + k, d = dataDe(dia), j = jogos.get(dia), naSel = paragens.has(dia), pausa = !j && naSel;
      const cls = [j?.porSortear ? 'sortear' : '', 'c2-dia', d.getUTCMonth() !== base.getUTCMonth() ? 'fora' : '', dia === v.hoje ? 'hoje' : '', j ? `jogo t-${j.tipo === 'cont' ? 'ucl' : j.tipo}` : '', pausa ? 'pausa' : '', dia === sel ? 'sel' : ''].join(' ');
      const tit = j ? (j.porSortear ? `${j.compNome}: adversário por sortear (se continuarmos em prova)` : `${j.compNome}: ${j.casa ? 'em casa' : 'fora'} contra ${j.adv}${j.res ? ` (${j.res})` : ''}`) : pausa ? `Selecções: ${v.selecoes[dia] ?? 'paragem'}` : fData(dia);
      cel += `<button class="${cls}" data-dia="${dia}" title="${esc(tit)}"><span class="c2-n">${d.getUTCDate()}</span>${j ? `${j.porSortear ? '<span class="c2-esc c2-q">?</span>' : `<span class="c2-esc">${escudo(j.advCores, 34)}</span>`}<span class="c2-info"><span>${j.res ? `${esc(j.res)} ${j.resultado}` : j.porSortear ? 'Sorteio' : j.casa ? 'Casa' : 'Fora'}</span><b>${ROT_CAL[j.tipo] ?? j.tipo.toUpperCase()}</b></span>` : ''}${naSel ? `<span class="c2-globo" title="${esc(v.selecoes[dia] ?? 'Selecções')}">${svg('globo')}</span>` : ''}${pausa ? '<span class="c2-ev">Selecções</span>' : ''}${!j && jogos.has(dia - 1) && dia > v.hoje ? SVG_REC : ''}${janela.has(dia) ? SVG_TROCA : ''}</button>`;
    }
    const pj = v.jogos.find((x) => !x.resultado && !x.porSortear && x.dia >= v.hoje);
    const pode = sel !== null && sel > v.hoje && sel <= v.fim;
    el.innerHTML = `<div class="modal modal-cal2" role="dialog" aria-label="Calendário">
      <div class="c2-princ"><div class="c2-cab"><h3>Calendário</h3><span class="c2-nav"><button class="c2-b" id="cal-ant" aria-label="Mês anterior">‹</button><button class="c2-b" id="cal-hoje">Hoje</button><button class="c2-b" id="cal-seg" aria-label="Mês seguinte">›</button></span></div>
        <div class="c2-grelha">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((x) => `<div class="c2-sem">${x}</div>`).join('')}${cel}</div>
        <div class="c2-leg"><span><i style="background:var(--c-liga)"></i>Liga</span><span><i style="background:var(--c-taca)"></i>Taça</span><span><i style="background:var(--c-ucl)"></i>Liga dos Campeões</span><span><i style="background:var(--c-uel)"></i>Liga Europa</span><span><i style="background:var(--c-uecl)"></i>Liga Conferência</span><span><i style="background:var(--c-amig)"></i>Amigável</span><span><i style="background:var(--c-pausa)"></i><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f3e6c8" stroke-width="1.8">${ICON.globo}</svg>Selecções</span><span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="var(--aviso)" stroke-width="2.6" stroke-linecap="round"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>Janela aberta</span><span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#c9c3ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>Recuperação</span></div></div>
      <aside class="c2-lado"><div class="c2-ano">${base.getUTCFullYear()}</div><div class="c2-mes">${MESES[base.getUTCMonth()]}</div>
        <div class="c2-bloco">${pj ? `<div class="c2-rot">Próximo jogo · ${esc(pj.compNome)}</div><div class="c2-pj">${escudo(cores, 30)}<span>vs</span>${escudo(pj.advCores, 30)}</div><b>${esc(pj.adv)}</b><div class="c2-rot">${fData(pj.dia)} · ${pj.casa ? 'em casa' : 'fora'}</div>` : '<div class="c2-rot">Sem jogos marcados.</div>'}</div>
        <div class="c2-bloco"><div class="c2-rot">${v.janelaAgora.aberta ? 'Janela de transferências aberta' : 'Janela de transferências fechada'}</div><div class="c2-dias">${v.janelaAgora.dias} <small>${v.janelaAgora.dias === 1 ? 'dia' : 'dias'}</small></div><div class="c2-rot">até a janela ${v.janelaAgora.aberta ? 'fechar' : 'abrir'}</div></div>
        <div class="c2-bloco"><div class="c2-rot">Hoje: ${fData(v.hoje)}</div>${sel !== null ? `<div class="c2-rot">Seleccionado: ${fData(sel)}</div>` : '<div class="c2-rot">Toca num dia para o seleccionar</div>'}</div>${sel !== null && jogos.has(sel) ? cartaoJogo(jogos.get(sel)!) : ''}
        <div class="c2-acoes">${cal.simulando ? '' : `<button class="btn prim" id="cal-sim" ${pode ? '' : 'disabled'}>Simular até ${pode ? fData(sel!) : 'à data'}</button>`}<button class="btn" id="cal-fechar">Fechar</button></div></aside></div>`;
    el.querySelector('.c2-lado')!.insertBefore(painel, el.querySelector('.c2-acoes'));
  };
  // Jogo do dia seleccionado (16/12/2026): resultado ou adversário, ali mesmo no calendário.
  const cartaoJogo = (j: JogoClube) => {
    const res = j.res ? `<div class="c2-res r-${j.resultado}">${esc(j.res)}</div>` : '<span>vs</span>';
    const nos = escudo(cores, 30), eles = j.porSortear ? '<span class="c2-esc c2-q">?</span>' : escudo(j.advCores, 30);
    const txt = j.porSortear ? 'Adversário por sortear' : j.res ? (j.resultado === 'V' ? 'Vitória' : j.resultado === 'D' ? 'Derrota' : 'Empate') : 'Por jogar';
    return `<div class="c2-bloco c2-jogo"><div class="c2-rot">${esc(j.compNome)}</div><div class="c2-pj">${nos}${res}${eles}</div><b>${esc(j.adv)}</b><div class="c2-rot">${j.casa ? 'em casa' : 'fora'} · ${txt}</div>${j.pub ? `<div class="c2-rot">${textoPublico(j.pub)}</div>` : ''}</div>`;
  };
  const mudarMes = (n: number) => { const b = new Date(mes); mes = Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + n, 1); desenhar(); };
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === el) return fechar();
    const b = t.closest<HTMLElement>('button');
    if (!b) return;
    if (b.id === 'cal-fechar') return fechar();
    if (b.id === 'cal-ant') return mudarMes(-1);
    if (b.id === 'cal-seg') return mudarMes(1);
    if (b.id === 'cal-hoje') { mes = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1); return desenhar(); }
    if (b.id === 'cal-sim' && sel !== null) { const alvo = sel; sel = null; return simular(alvo); }
    if (painel.contains(b)) return; // botões da simulação (tratados por quem a conduz)
    if (b.dataset.dia && !cal.simulando) { sel = Number(b.dataset.dia); desenhar(); }
  });
  const cal: CalendarioAberto = {
    el, painel, aoFechar: null, simulando: false, fechar,
    actualizar(nv) { v = nv; indexar(); mes = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1); if (sel !== null && sel <= v.hoje) sel = null; desenhar(); },
  };
  document.addEventListener('keydown', tecla);
  desenhar();
  document.body.appendChild(el);
  return cal;
}
