// Ecrãs da Parte A2 (desenho do protótipo, dados reais do motor): Início, Plantel, Ficha do jogador e Táctica.
// Só HTML; os eventos são ligados em app.ts (delegação por atributos data-*).
import { dobra } from './dobra.ts';
import { textoPrevisao, textoPublico, textoReceita } from './publico.ts';
import { ORIENTACOES } from '../config/balneario.ts';
import { htmlEntrosamento } from './ecrasA4.ts';
import type { Resumo, Zona } from '../jogo/sessao.ts';
import type { VistaPlantel, VistaJogador, VistaTactica, LinhaJogador } from '../jogo/vistas.ts';
import type { Instrucoes } from '../config/tacticas.ts';
import { svg, escudo, logoCompeticao } from './icones.ts';
import { urlLogoCompeticao } from './logos.ts';
import { condCel, htmlFichaCarga, resumoCondicao } from './ecraCarga.ts';
import { acoesJogador } from './ecrasA3.ts';
import { SELO_ACADEMIA, SELO_BASCO } from './ecrasA4.ts';
import { destaqueDoPapel } from '../config/destaquePapel.ts';
import type { IdAtributo } from '../config/atributos.ts';

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const fE = (v: number) => `€${Math.round(v).toLocaleString('pt-PT')}`;
export const fM = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} M€` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1000)} mil €` : `${Math.round(v)} €`);
const salTxt = (anual: number) => `${fE(Math.round(anual / 52 / 10) * 10)}/semana <span class="sal-ano">(${fE(anual)}/ano)</span>`;
const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const nomeCurto = (n: string) => { const p = n.split(' '); return p.length > 1 ? `${p[0][0]}. ${p[p.length - 1]}` : n; };
const estrelas = (a: number, b: number) => { const s = (x: number) => '★'.repeat(Math.floor(x)) + (x % 1 ? '½' : ''); return a === b ? s(a) : `${s(a)}–${s(b)}`; };
const potE = (p: number) => Math.max(0.5, Math.min(5, Math.round(((p - 40) / 12) * 2) / 2));
const v1 = (x: number) => x.toFixed(1).replace('.', ',');
const rosto = (svgTxt: string, t: number) => `<span class="rosto" style="width:${t}px;height:${Math.round(t * 1.2)}px">${svgTxt}</span>`;

// ---------------------------------------------------------------- Início

const NOME_ZONA: Record<string, string> = { ucl: 'Liga dos Campeões', uel: 'Liga Europa', uecl: 'Liga Conferência', cont: 'Competição continental', sobe: 'Subida', po_sobe: 'Play-off de subida', po_desce: 'Play-off de descida', desce: 'Descida' };
function zonaIcone(z: Zona) {
  if (!z) return '';
  if (z === 'ucl' || z === 'uel' || z === 'uecl' || z === 'cont') return `<i class="ci" style="background:var(--c-${z === 'cont' ? 'ucl' : z})" title="${NOME_ZONA[z]}">${svg('cont')}</i>`;
  if (z === 'sobe' || z === 'po_sobe') return `<svg viewBox="0 0 24 24" width="17" height="17" role="img" aria-label="${NOME_ZONA[z]}"><path d="M12 3l9 12h-6v6H9v-6H3z" fill="${z === 'sobe' ? 'var(--bom)' : '#9fd36a'}"/></svg>`;
  const cor = z === 'desce' ? 'var(--mau)' : '#f08a3c';
  return `<svg viewBox="0 0 24 24" width="17" height="17" role="img" aria-label="${NOME_ZONA[z]}"><path d="M12 2.5L22.5 21h-21z" fill="${cor}"/><path d="M12 9v5.5" stroke="#0b0d10" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.4" fill="#0b0d10"/></svg>`;
}

export function tabelaLiga(r: Resumo, completa: boolean) {
  const t = r.tabela, meu = t.findIndex((x) => x.meu);
  const idx = completa ? t.map((_, i) => i) : [...new Set([0, 1, 2, 3, 4, ...(meu > 4 ? [meu - 1, meu, meu + 1] : [5])])].filter((i) => i >= 0 && i < t.length).sort((a, b) => a - b);
  let html = '', ant = -1;
  for (const i of idx) {
    const x = t[i];
    if (i - ant > 1) html += '<tr><td colspan="8" class="muted" style="text-align:center;padding:2px">⋯</td></tr>';
    html += `<tr class="${x.meu ? 'meu' : ''}"><td class="r">${x.pos}</td><td class="zi">${zonaIcone(x.zona)}</td><td class="nome-tab"><span style="display:inline-flex;align-items:center;gap:8px;min-width:0">${escudo(x.cores, 18)}<b>${esc(x.clube)}</b></span></td><td class="r">${x.j}</td>${completa ? `<td class="r so-l">${x.v}</td><td class="r so-l">${x.e}</td><td class="r so-l">${x.d}</td>` : ''}<td class="r">${x.dg > 0 ? '+' : ''}${x.dg}</td><td class="r"><b class="num" style="font-size:17px">${x.pts}</b></td></tr>`;
    ant = i;
  }
  const zonas = [...new Set(t.map((x) => x.zona).filter(Boolean))];
  return `<div class="tab-wrap"><table class="tab-liga"><thead><tr><th class="r">#</th><th class="zi"></th><th>Clube</th><th class="r">J</th>${completa ? '<th class="r so-l">V</th><th class="r so-l">E</th><th class="r so-l">D</th>' : ''}<th class="r">DG</th><th class="r">Pts</th></tr></thead><tbody>${html}</tbody></table></div>
    ${zonas.length ? `<div class="legenda">${zonas.map((z) => `<span>${zonaIcone(z)} ${NOME_ZONA[z]}</span>`).join('')}</div>` : ''}`;
}

const forma = (f: string[]) => `<span class="forma">${f.length ? f.map((x) => `<i class="${x}">${x}</i>`).join('') : '<span class="muted" style="font-size:12px">sem jogos</span>'}</span>`;
const OBJECTIVO: Record<string, string> = { título: 'Ser campeão', 'competições europeias': 'Apurar para as competições europeias', 'metade de cima': 'Acabar na metade de cima da tabela', manutenção: 'Garantir a manutenção', subida: 'Subir de divisão' };
/** «top N» (reunião de objectivos, 19/12/2026). */
const textoObjectivo = (o: string | undefined) => (o?.startsWith('top ') ? `Acabar nos ${o.slice(4)} primeiros` : (o && OBJECTIVO[o]) ?? o);

export function htmlInicio(r: Resumo) {
  const p = r.proximo, f = r.financas;
  const fp = f?.fairPlay ?? null;
  const massaPct = f && f.orcSalarios > 0 ? Math.round((f.massa / f.orcSalarios) * 100) : null;
  const corEstado = f?.estado === 'Crise' ? 'var(--mau)' : f?.estado === 'Apertada' ? 'var(--aviso)' : 'var(--bom)';
  const destaque = (t: string, k: keyof Resumo['destaques'], u: string) => `<section class="c s4"><h2>${t}</h2>${r.destaques[k].map((x, i) => `<div class="linha-kv clic" data-jogador="${x.jogador}"><span><span class="muted" style="display:inline-block;width:18px">${i + 1}</span><b>${esc(x.nome)}</b> <span class="muted">${x.pos}</span></span><span class="num" style="font-size:18px">${x.v} <span class="muted" style="font-size:12px;font-family:var(--f-texto)">${u}</span></span></div>`).join('')}</section>`;
  const chip = { contrato: 'aviso', lesao: 'mau', treinador: 'info', sugestao: 'info', pretemporada: 'bom', gabinete: 'info' } as const;
  const rotTarefa = { contrato: 'Contrato', lesao: 'Lesão', treinador: 'Treinador', sugestao: 'Táctica', pretemporada: 'Pré-época', gabinete: 'Reuniões' } as const;
  return `<div class="topo"><h1>Início</h1><span class="sub">${esc(r.clube.nome)} · ${esc(r.clube.ligaNome)}</span></div>
  <div class="grelha">
    <section class="c s8"><h2>Próximo jogo</h2>${p ? `<div class="proximo">
        <div class="equipa">${escudo(r.clube.cores, 52)}<b>${esc(r.clube.nome)}</b>${forma(p.formaMeu)}</div>
        <div class="vs"><div class="rot">${esc(p.comp)}</div><div class="num grande">${p.emCasa ? 'Casa' : 'Fora'}</div><div class="rot">${p.data}</div><div class="chip aviso" style="margin-top:8px">${p.dias <= 0 ? 'esta semana' : `${p.dias} dia${p.dias === 1 ? '' : 's'}`}</div></div>
        <div class="equipa">${escudo(p.coresAdv, 52)}<b>${esc(p.adversario)}</b>${forma(p.formaAdv)}</div></div>${p.publico ? `<div class="rot pub-prev">${textoPrevisao(p.publico)}</div>` : ''}` : '<div class="rot">Sem jogos marcados nas próximas semanas (pré-época).</div>'}</section>
    <section class="c s4"><h2>Objectivo da época</h2><div class="num" style="font-size:26px;line-height:1.1">${esc(textoObjectivo(r.objectivo) ?? '—')}</div><div class="rot" style="margin-top:6px">Fixado na reunião de objectivos (1 de Julho); sem ela, pelo dono do clube.</div>
      <div class="linha-kv" style="margin-top:10px"><span class="muted">Posição actual</span><b>${r.posicao ?? '–'}.º</b></div><div class="linha-kv"><span class="muted">Reputação</span><b>${r.clube.reputacao}</b></div></section>
    <section class="c s7"><h2>${urlLogoCompeticao(r.clube.liga) ? `${logoCompeticao(r.clube.liga, r.clube.ligaNome)} ` : ''}${esc(r.clube.ligaNome)}<span class="acao" data-ir="classificacao">Ver tabela completa</span></h2>${tabelaLiga(r, false)}</section>
    <section class="c s5"><h2>Estado financeiro</h2>${f ? `
      <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num grande" style="color:${corEstado}">${f.estado}</span>${fp !== null ? `<span class="chip ${fp >= 100 ? 'mau' : fp >= 85 ? 'aviso' : ''}"><span class="pt"></span>Fair play: ${fp}% do limite</span>` : ''}</div>
      <div class="linha-kv" style="margin-top:10px"><span class="muted">Caixa</span><b>${fM(f.caixa)}</b></div>
      <div class="linha-kv"><span class="muted">Orçamento de transferências</span><b>${fM(f.transferencias)}</b></div>
      <div class="linha-kv" style="display:block"><div style="display:flex;justify-content:space-between"><span class="muted">Massa salarial</span><span><b>${fM(f.massa)}</b> <span class="muted">de ${fM(f.orcSalarios)}</span></span></div>${massaPct !== null ? `<div class="barra" style="margin-top:6px"><i style="width:${Math.min(100, massaPct)}%;background:${massaPct > 100 ? 'var(--mau)' : massaPct > 90 ? 'var(--aviso)' : 'var(--bom)'}"></i></div>` : ''}</div>
      <div class="linha-kv"><span class="muted">Dívida</span><span>${fM(f.divida)} ${f.receita > 0 ? `<span class="muted">(${v1(f.divida / f.receita)}× a receita)</span>` : ''}</span></div>` : '<div class="rot">Sem dados.</div>'}</section>
    ${destaque('Mais jogos', 'jogos', 'jogos')}${destaque('Melhores marcadores', 'golos', 'golos')}${destaque('Mais assistências', 'assist', 'assist.')}
    <section class="c s6"><h2>Tarefas pendentes</h2>${r.tarefas.length ? r.tarefas.slice(0, 7).map((t) => `<div class="linha-kv ${t.jogador ? 'clic' : ''}" ${t.jogador ? `data-jogador="${t.jogador}"` : t.tipo === 'treinador' || t.tipo === 'sugestao' ? 'data-ir="tactica"' : t.tipo === 'pretemporada' || t.tipo === 'gabinete' ? 'data-ir="reunioes"' : ''}><span><span class="chip ${chip[t.tipo]}"><span class="pt"></span>${rotTarefa[t.tipo]}</span> ${esc(t.texto)}</span><span class="muted">${esc(t.detalhe)}</span></div>`).join('') : '<div class="rot">Nada pendente.</div>'}</section>
    <section class="c s6"><h2>Últimos resultados</h2>${r.ultimos.length ? r.ultimos.map((x) => `<div class="jogo-l"><span class="muted">${x.data}</span><span><b>${esc(x.casa)}</b> – <b>${esc(x.fora)}</b><div class="rot">${esc(x.comp)}</div>${x.publico?.pub ? `<div class="rot">${textoPublico(x.publico.pub)}</div>` : ''}${x.publico?.receita ? `<div class="rot">${textoReceita(x.publico.receita)}</div>` : ''}</span><span><b class="num" style="font-size:18px">${x.emCasa ? `${x.gc}-${x.gf}` : `${x.gf}-${x.gc}`}</b> <span class="res ${x.resultado}">${x.resultado}</span></span></div>`).join('') : '<div class="rot">A época ainda não começou para o clube.</div>'}
      <div class="rot" style="margin-top:8px">As notícias chegam com o motor de imprensa (Bloco C).</div></section>
  </div>`;
}

// ---------------------------------------------------------------- Plantel

export interface UiPlantel { tab: 'principal' | 'tactica' | 'sub21' | 'sub18' | 'emprestados' | 'entrosamento' | 'carga'; filtro: string; pesquisa: string }
const GRUPOS: Record<string, (p: LinhaJogador) => boolean> = {
  Todos: () => true, GR: (p) => p.pos === 'GR', Defesas: (p) => ['DC', 'DD', 'DE', 'ALD', 'ALE'].includes(p.pos), Médios: (p) => ['MDC', 'MC', 'MO'].includes(p.pos), Avançados: (p) => ['ED', 'EE', 'PL'].includes(p.pos),
};

export function cabecalhoPlantel(n: { principal: number; sub21: number; sub18: number; emprestados?: number }, ui: UiPlantel) {
  const tabs: [UiPlantel['tab'], string][] = [['principal', 'Equipa principal'], ['tactica', 'Táctica'], ['carga', 'Calendário e carga'], ['entrosamento', 'Entrosamento'], ['sub21', `Sub-21 (${n.sub21})`], ['sub18', `Sub-18 (${n.sub18})`], ['emprestados', `Emprestados${n.emprestados !== undefined ? ` (${n.emprestados})` : ''}`]];
  return `<section class="banner-mercado banner-plantel"><img src="./img/plantel.jpg" alt=""><div class="bm-topo"><h1>Plantel</h1><span>${n.principal} na equipa principal · ${n.sub21} no Sub-21 · ${n.sub18} no Sub-18</span></div></section>
    <div class="filtros"><div class="seg" role="group" aria-label="Secções do plantel">${tabs.map(([k, t]) => `<button data-tabp="${k}" class="${k === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
}

const estadoChip = (p: LinhaJogador) => (p.estado === 'lesionado' ? `<span class="chip mau">${esc(p.estadoTexto)}</span>` : p.estado === 'suspenso' ? `<span class="chip aviso">${esc(p.estadoTexto)}</span>` : '<span class="chip bom">Apto</span>');

/** Cláusulas de rescisão do plantel (31/12/2026): quem tem, quanto é, e se está barata face ao valor de mercado. */
export function htmlClausulas(v: VistaPlantel): string {
  const com = [...v.principal, ...v.sub21, ...v.sub18].filter((p) => p.clausula).sort((a, b) => a.clausula! / Math.max(1, a.valor ?? 1) - b.clausula! / Math.max(1, b.valor ?? 1));
  const n = com.length, risco = com.filter((p) => p.clausula! < (p.valor ?? 0) * 1.25).length;
  const linhas = com.map((p) => {
    const r = p.clausula! / Math.max(1, p.valor ?? 1);
    return `<button class="claus" data-jogador="${p.id}">${rosto(p.rosto, 32)}<span class="claus-n"><b>${esc(p.nome)}</b><small>${p.pos} · ${p.idade} anos${p.escalao === 'principal' ? '' : ` · ${p.escalao === 'sub21' ? 'Sub-21' : 'Sub-18'}`} · contrato até ${p.fimContrato ?? '—'}</small></span><span class="claus-v"><b>${fM(p.clausula!)}</b><small class="${r < 1.25 ? 'mau' : ''}">vale ${fM(p.valor ?? 0)}</small></span></button>`;
  }).join('');
  return dobra('plantel:clausulas', 'Cláusulas de rescisão', n ? `${linhas}<div class="rot">Quem pagar o valor leva o jogador, se ele quiser ir. Primeiro as mais baixas para o que o jogador vale. Mudam-se na renovação.</div>` : '<div class="rot">Nenhum jogador teu tem cláusula: só sai se aceitares a proposta.</div>',
    { resumo: n ? `${n} ${n === 1 ? 'jogador tem' : 'jogadores têm'} cláusula${risco ? ` · ${risco} perto do valor de mercado` : ''}` : 'Nenhum jogador tem cláusula', classe: 'c' });
}

export function htmlPlantel(v: VistaPlantel, ui: UiPlantel) {
  const n = { principal: v.principal.length, sub21: v.sub21.length, sub18: v.sub18.length, emprestados: v.emprestados.length };
  const cab = cabecalhoPlantel(n, ui);
  // Emprestados (17/12/2026): como estão a jogar nos outros clubes (o adjunto manda o relatório todos os meses).
  if (ui.tab === 'emprestados') {
    return `${cab}<section class="c"><h2>Emprestados a outros clubes</h2><div class="tab-wrap"><table class="tc"><thead><tr><th>Nome</th><th>Nac.</th><th>Pos.</th><th class="r">Idade</th><th>Clube</th><th class="r">Até</th><th class="r">J</th><th class="r">Min.</th><th class="r">G</th><th class="r">A</th><th>Lesões</th><th class="r">OVR</th><th class="r">Evolução</th><th class="r">Salário pago</th><th>Cláusula</th></tr></thead><tbody>
      ${v.emprestados.map((p) => { const d = p.ovr - p.ovr0; return `<tr class="clic" data-jogador="${p.id}"><td><span class="nome-av">${rosto(p.rosto, 28)}<b>${esc(p.nome)}</b></span></td><td class="muted">${esc(p.pais)}</td><td>${p.pos}</td><td class="r">${p.idade}</td><td>${escudo(p.cores, 16)} ${esc(p.clube)}</td><td class="r">${p.ate}</td><td class="r">${p.jogos}</td><td class="r">${p.minutos}</td><td class="r">${p.golos}</td><td class="r">${p.assist}</td><td>${p.lesaoDias > 0 ? `<span class="chip mau">Lesionado · ${p.lesaoDias} dias</span>` : p.lesoes ? `<span class="chip aviso">${p.lesoes} (recuperado)</span>` : '<span class="chip bom">Sem lesões</span>'}</td><td class="r"><span class="ovr ${corOvr(p.ovr)}">${p.ovr}</span></td><td class="r" style="color:${d > 0 ? 'var(--bom)' : d < 0 ? 'var(--mau)' : 'var(--suave)'}">${d > 0 ? '+' : ''}${d}</td><td class="r">${p.salarioPago}%</td><td class="muted">${esc(p.clausula)}</td></tr>`; }).join('') || '<tr><td colspan="15" class="muted">Nenhum jogador emprestado.</td></tr>'}</tbody></table></div>
      <div class="rot" style="margin-top:8px">Números desde o início do empréstimo (na época actual). O treinador adjunto manda o relatório no início de cada mês.</div></section>`;
  }
  // Entrosamento (25/12/2026): a equipa (quatro componentes) e o que cada jogador já domina das ideias do treinador.
  if (ui.tab === 'entrosamento') {
    const e = v.entrosamento;
    if (!e) return `${cab}<section class="c"><div class="rot">O entrosamento aparece quando a equipa tiver treinador.</div></section>`;
    return `${cab}<div class="grelha"><section class="c s12"><h2>Entrosamento da equipa <span class="rot">(onze habitual)</span></h2>${htmlEntrosamento(e.equipa)}</section>
      <section class="c s12"><h2>O que cada componente mede</h2>${e.equipa.partes.map((p) => `<div style="margin:6px 0"><b>${esc(p.nome)}</b> <span class="rot">${p.peso}%</span><div class="rot">${esc(p.ajuda)}</div></div>`).join('')}</section>
      <section class="c s12"><h2>Jogador a jogador</h2><div class="tab-wrap"><table class="tc"><thead><tr><th>Nome</th><th>Domina as tácticas</th><th>Pos.</th><th class="r" title="Até onde pode chegar com este treinador e a moral actual">Tecto</th><th class="r">Anos no clube</th><th class="r">Moral</th></tr></thead><tbody>
      ${[true, false].map((tit) => `<tr><td colspan="6" class="rot">${tit ? 'Titulares habituais' : 'Restantes'}</td></tr>${e.jogadores.filter((p) => p.titular === tit).map((p) => `<tr class="clic" data-jogador="${p.id}"><td><span class="nome-av">${rosto(p.rosto, 28)}<b>${esc(p.nome)}</b></span></td><td><div class="entro-j"><div class="ped-barra"><i style="width:${p.tactica}%;background:var(${p.tactica >= 70 ? '--bom' : p.tactica >= 50 ? '--aviso' : '--mau'})"></i></div><b class="num">${p.tactica}</b></div></td><td>${p.pos}</td><td class="r">${p.tecto}</td><td class="r">${String(p.anos).replace('.', ',')}</td><td class="r">${p.moral}</td></tr>`).join('')}`).join('')}</tbody></table></div></section></div>`;
  }
  if (ui.tab === 'sub21' || ui.tab === 'sub18') {
    const lista = ui.tab === 'sub21' ? v.sub21 : v.sub18;
    return `${cab}<section class="c"><h2>${ui.tab === 'sub21' ? 'Sub-21 · 19 a 21 anos (até 3 mais velhos)' : 'Sub-18 · 15 a 18 anos'} · máximo ${v.maxSub}</h2><div class="tab-wrap"><table class="tc"><thead><tr><th>Nome</th><th>Pos.</th><th class="r">Idade</th><th class="r">OVR</th><th>Potencial</th><th class="r">Evolução</th><th class="r">J</th><th class="r">G</th><th>Conselho do gestor</th><th class="r">Gerir</th></tr></thead><tbody>
      ${lista.map((p) => { const pt = p.potencial ?? [p.ovr, p.ovr]; const c = p.conselho ?? ''; return `<tr class="clic" data-jogador="${p.id}"><td><span class="nome-av">${rosto(p.rosto, 28)}<b>${esc(p.nome)}</b>${p.academia ? ` ${SELO_ACADEMIA}` : ''}</span></td><td>${p.pos}</td><td class="r">${p.idade}</td><td class="r"><span class="ovr ${corOvr(p.ovr)}">${p.ovr}</span></td><td class="estrelas" style="font-size:13px" title="Potencial estimado ${pt[0]}–${pt[1]}">${estrelas(potE(pt[0]), potE(pt[1]))}</td><td class="r" style="color:${(p.evolucao ?? 0) > 0 ? 'var(--bom)' : 'var(--suave)'}">${(p.evolucao ?? 0) > 0 ? '+' : ''}${p.evolucao ?? 0}</td><td class="r">${p.jogos}</td><td class="r">${p.golos}</td><td>${c ? `<span class="chip ${c.startsWith('Promover') ? 'bom' : c === 'Libertar' ? 'mau' : ''}">${c}</span>` : ''}</td><td class="r"><button class="btn" data-promover="${p.id}" data-nome="${esc(p.nome)}" data-para="${ui.tab === 'sub21' ? 'a equipa principal' : 'o Sub-21'}">↑ ${ui.tab === 'sub21' ? 'Principal' : 'Sub-21'}</button>${ui.tab === 'sub21' && p.idade <= 18 ? ` <button class="btn" data-despromover="${p.id}" data-nome="${esc(p.nome)}" data-para="o Sub-18" title="Desce ao Sub-18: a moral cai">↓ Sub-18</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="10" class="muted">Sem jogadores.</td></tr>'}</tbody></table></div>
      <div class="rot" style="margin-top:8px">Libertar, emprestar e o relatório de intake chegam com a Academia (A3).</div></section>`;
  }
  const lista = v.principal.filter(GRUPOS[ui.filtro] ?? (() => true)).filter((p) => p.nome.toLowerCase().includes(ui.pesquisa.toLowerCase()));
  // 18/12/2026: capitão (escolhe o presidente ou o treinador) e a satisfação dele; pedidos do balneário por responder.
  const k = v.capitao, capId = k?.id;
  const capBox = k ? `<section class="c cap-box"><div class="cap-linha"><span class="cap-c">C</span><b class="clic" data-jogador="${k.id}">${esc(k.nome)}</b><span class="muted">${k.escolhido ? 'escolhido por ti' : 'escolhido pelo treinador'}</span>
      <label class="cap-sel">Capitão <select data-capitao="1" aria-label="Escolher capitão"><option value="">Treinador escolhe</option>${v.principal.map((p) => `<option value="${p.id}" ${k.escolhido && p.id === k.id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label></div>
      <div class="cap-linha"><span class="muted">Satisfação do capitão com o presidente</span><div class="ped-barra"><i style="width:${k.satisfacao}%;background:${k.satisfacao >= 60 ? 'var(--bom)' : k.satisfacao >= 35 ? 'var(--aviso)' : 'var(--mau)'}"></i><span>${k.satisfacao}%</span></div>
      ${k.pendentes ? `<button class="btn prim" data-ir="reunioes">${k.pendentes} pedido${k.pendentes > 1 ? 's' : ''} do balneário por responder</button>` : ''}</div></section>` : '';
  return `${cab}${capBox}${htmlClausulas(v)}${resumoCondicao(v.principal)}<div class="filtros"><input id="f-pesq" type="search" placeholder="Pesquisar no plantel…" value="${esc(ui.pesquisa)}" aria-label="Pesquisar no plantel"><div class="seg" role="group" aria-label="Posição">${Object.keys(GRUPOS).map((g) => `<button data-filtro="${g}" class="${g === ui.filtro ? 'on' : ''}">${g}</button>`).join('')}</div></div>
  <section class="c"><div class="tab-wrap"><table class="fx2">
    <thead><tr><th class="r">#</th><th>Nome</th><th>Condição</th><th>Nac.</th><th>Pos.</th><th class="r">Idade</th><th class="r">OVR</th><th class="r">Valor</th><th class="r">J</th><th class="r">G</th><th class="r">A</th><th class="r">Cartões</th><th class="r">Moral</th><th>Forma</th><th class="r">Contrato</th><th class="r">Salário</th><th class="r">Cláusula</th><th>Estado</th></tr></thead>
    <tbody>${lista.map((p) => `<tr class="clic" data-jogador="${p.id}"><td class="r muted">${p.numero ?? ''}</td><td><span class="nome-av">${rosto(p.rosto, 28)}<b>${esc(p.nome)}</b>${p.id === capId ? ' <span class="cap-c" title="Capitão">C</span>' : ''}${p.academia ? ` ${SELO_ACADEMIA}` : ''}</span></td><td>${condCel(p)}</td><td class="muted">${esc(p.pais)}</td><td>${p.pos}</td><td class="r">${p.idade}</td><td class="r"><span class="ovr ${corOvr(p.ovr)}">${p.ovr}</span></td><td class="r">${fM(p.valor ?? 0)}</td><td class="r">${p.jogos}</td><td class="r">${p.golos}</td><td class="r">${p.assist}</td><td class="r">${p.amarelos ? `<span style="color:var(--c-uel)">▮</span>${p.amarelos}` : '0'}${p.vermelhos ? ` <span style="color:var(--mau)">▮</span>${p.vermelhos}` : ''}</td><td class="r">${p.moral}</td><td>${p.forma.length ? p.forma.slice(-3).map(v1).join(' · ') : '<span class="muted">—</span>'}</td><td class="r">${p.fimContrato ?? '—'}</td><td class="r sal">${salTxt(p.salario)}</td><td class="r">${p.clausula ? fM(p.clausula) : '<span class="muted">—</span>'}</td><td>${estadoChip(p)}</td></tr>`).join('') || '<tr><td colspan="18" class="muted">Nenhum jogador.</td></tr>'}</tbody>
  </table></div></section>`;
}

// ---------------------------------------------------------------- Jogador

const POS_CAMPO: Record<string, [number, number]> = { GR: [6, 50], DC: [24, 50], DD: [28, 84], DE: [28, 16], ALD: [44, 88], ALE: [44, 12], MDC: [42, 50], MC: [54, 50], MO: [66, 50], ED: [74, 84], EE: [74, 16], PL: [86, 50] };

/** Papel escolhido na ficha: undefined = o da vista (papel preferido); '' = sem papel. */
export function papelDaFicha(v: VistaJogador, escolhido?: string | null): string | null {
  return escolhido === undefined ? (v.papel ?? null) : escolhido || null;
}

export function htmlJogador(v: VistaJogador, papelEscolhido?: string | null) {
  const papelSel = papelDaFicha(v, papelEscolhido);
  const dest = destaqueDoPapel(papelSel);
  const p = v.linha;
  const partes = p.nome.split(' ');
  const ovrCor = p.ovr >= 75 ? '#57c26a' : p.ovr >= 68 ? '#d7e04a' : p.ovr >= 60 ? '#f2c230' : '#f08a3c';
  const moral = p.moral >= 15 ? 'Muito boa' : p.moral >= 11 ? 'Boa' : p.moral >= 7 ? 'Normal' : 'Má';
  const campo = `<svg viewBox="0 0 100 64" width="160" role="img" aria-label="Posições"><rect width="100" height="64" rx="3" fill="#2f8a4a"/><g stroke="rgba(255,255,255,.7)" fill="none" stroke-width=".8"><rect x="2" y="2" width="96" height="60"/><path d="M50 2V62"/><circle cx="50" cy="32" r="8"/><rect x="2" y="18" width="12" height="28"/><rect x="86" y="18" width="12" height="28"/></g>${[...v.posicoes].reverse().map((x) => { const [cx, cy] = POS_CAMPO[x.pos] ?? [50, 50]; return `<circle cx="${cx}" cy="${cy * 0.64}" r="${x.nivel === 'natural' ? 4 : 3.4}" fill="${x.nivel === 'natural' ? '#57c26a' : x.nivel === 'competente' ? '#f2c230' : '#f08a3c'}" stroke="#fff"><title>${x.nome}</title></circle>`; }).join('')}</svg>`;
  const est = (rot: string, val: string | number) => `<div class="hj-est"><span>${rot}</span><b>${val}</b></div>`;
  // Atributos do papel (18/12/2026, como no FM): a linha inteira fica com uma faixa (chave: verde-água; importantes: azul).
  const cel = (a: { id?: IdAtributo; nome: string; v: number; int?: [number, number] }) => `<div class="atr-linha${a.id && dest[a.id] ? ` dest-${dest[a.id] === 'chave' ? 'chave' : 'imp'}" title="Atributo ${dest[a.id] === 'chave' ? 'chave' : 'importante'} do papel` : ''}"><span>${a.nome}</span><span class="v ${a.int ? '' : a.v >= 16 ? 'v20' : a.v >= 13 ? 'v15' : a.v >= 9 ? 'v10' : 'v5'}">${a.int ? (a.int[0] === a.int[1] ? a.int[0] : `<span class="intervalo">${a.int[0]}–${a.int[1]}</span>`) : a.v}</span></div>`;
  const sc = v.scouting;
  const ovrTxt = sc && sc.ovr[0] !== sc.ovr[1] ? `${sc.ovr[0]}–${sc.ovr[1]}` : `${p.ovr}`;
  return `<div class="topo"><h1>Ficha do jogador</h1>${sc ? `<span class="sub">Conhecimento do scouting: <span class="chip ${sc.conhecimento >= 80 ? 'bom' : sc.conhecimento >= 50 ? 'aviso' : 'mau'}">${sc.conhecimento}%</span>${sc.vies ? ` · o olheiro ${esc(sc.vies)}` : ''}</span>` : ''}<div class="direita" style="display:flex;gap:8px;flex-wrap:wrap">${acoesJogador(v.mercado, p.id, v.meu, true, v.numeros ? { ...v.numeros, actual: v.numero } : undefined)}${v.despromover ? (v.despromoverMotivo ? `<span class="chip aviso" title="Não se pode despromover agora">↓ ${v.despromover}: ${esc(v.despromoverMotivo)}</span>` : `<button class="btn" data-despromover="${p.id}" data-nome="${esc(p.nome)}" data-para="o ${v.despromover}" title="Desce de escalão: a moral cai">↓ ${v.despromover}</button>`) : ''}<button class="btn" data-voltar="1">‹ Voltar</button></div></div>
  <div class="grelha">
    <section class="c s12 hero-jog">
      <div class="hj-cab"><div class="hj-nome"><b>${esc(partes.length > 1 ? `${partes[0][0]}. ${partes[partes.length - 1].toUpperCase()}` : p.nome.toUpperCase())}</b><span>${esc(p.nome)} · ${esc(v.pais)} · ${v.peso} kg · ${v.alturaGerada ? `<span title="Altura gerada (a partir da impulsão e da posição)">${v.altura} cm*</span>` : `${v.altura} cm`} · ${p.idade} anos</span>${p.academia ? SELO_ACADEMIA : ''}${p.basco ? SELO_BASCO : ''}</div>${v.numero ? `<span class="hj-num" title="Número da camisola">${v.numero}</span>` : ''}<span class="hj-pos">${p.pos}</span>
        <span class="hj-pe" title="Pé preferido: ${v.pe} · esquerdo ${v.peEsq}/20 · direito ${v.peDir}/20">${v.pe[0]}</span><span class="hj-moral" title="Moral ${p.moral}/20">${p.moral}</span><span class="hj-ovr" style="background:${ovrCor}${sc ? ';font-size:22px' : ''}">${ovrTxt}</span></div>
      <div class="hj-corpo">
        <div class="hj-avatar">${rosto(p.rosto, 220)}</div>
        <div class="hj-lado">
          <div class="hj-cartao">${escudo(v.cores, 34)}<b>${esc(v.clube)}</b>
            ${v.emprestimo ? `<div class="hj-emprestado">${escudo(v.emprestimo.coresDono, 18)} Emprestado pelo <b>${esc(v.emprestimo.dono)}</b> até ${v.emprestimo.ate}${v.emprestimo.clausula ? ` · ${esc(v.emprestimo.clausula)}` : ''}</div>` : ''}
            ${v.mercado?.comprometido ? `<div class="hj-emprestado">Pré-contrato assinado com o <b>${esc(v.mercado.comprometido)}</b></div>` : ''}
            ${v.mercado?.insatisfeito ? `<div class="hj-emprestado">${esc(v.mercado.insatisfeito[0].toUpperCase() + v.mercado.insatisfeito.slice(1))}</div>` : ''}
            <div class="hj-l"><span>Salário</span><b>${salTxt(p.salario)}</b></div><div class="hj-l"><span>Valor de mercado</span><b>${v.valor !== null ? fE(v.valor) : '—'}</b></div>
            <div class="hj-contrato">${p.fimContrato ? `Com contrato · até 30/06/${p.fimContrato}` : p.escalao !== 'principal' ? 'Jogador da formação' : 'Sem contrato'}</div></div>
          ${v.formacao24 ? `<div class="hj-cartao"><div class="hj-l"><span>Formação</span><b>${esc(v.formacao24.formacao)}</b></div>${v.formacao24.passaportes.length > 1 ? `<div class="hj-l"><span>Passaportes</span><b>${esc(v.formacao24.passaportes.join(', '))}</b></div>` : ''}${v.formacao24.elegibilidade ? `<div class="rot">Elegibilidade: ${esc(v.formacao24.elegibilidade)}</div>` : ''}${v.formacao24.captadoPor ? `<div class="hj-l"><span>Captado por</span><b>${esc(v.formacao24.captadoPor)}</b></div>` : ''}${v.formacao24.alternativas.length ? `<div class="rot">Também o quiseram: ${esc(v.formacao24.alternativas.join(', '))}</div>` : ''}</div>` : ''}
          <div class="hj-cartao hj-cam">${campo}<div class="legenda" style="justify-content:center"><span><i class="pt-cor" style="background:#57c26a"></i>Natural</span><span><i class="pt-cor" style="background:#f2c230"></i>Competente</span><span><i class="pt-cor" style="background:#f08a3c"></i>A aprender</span></div></div>
        </div>
      </div>
      <div class="hj-epoca"><div class="hj-tit">Época</div>
        <div class="hj-grelha">${est('Jogos', p.jogos)}${est('Titular', p.titular)}${est('Minutos', v.minutos)}${est('Golos', p.golos)}${est('Assist.', p.assist)}${est('Amarelos', p.amarelos)}${est('Vermelhos', p.vermelhos)}${est('Nota média', v.notaMedia !== null ? v1(v.notaMedia) : '—')}</div>
        ${v.porComp.length ? `<div class="tab-wrap hj-comp"><table><thead><tr><th>Competição</th><th class="r">J</th><th class="r">Min</th><th class="r">G</th><th class="r">A</th><th class="r">Nota</th></tr></thead><tbody>${v.porComp.map((x, i) => `${x.clube && new Set(v.porComp.map((y) => y.clube).filter(Boolean)).size > 1 && x.clube !== v.porComp[i - 1]?.clube ? `<tr class="grp"><td colspan="6"><b>${esc(x.clube)}</b></td></tr>` : ''}<tr><td>${esc(x.comp)}</td><td class="r">${x.jogos}</td><td class="r">${x.minutos || '—'}</td><td class="r">${x.golos}</td><td class="r">${x.assist ?? '—'}</td><td class="r">${x.nota !== null ? v1(x.nota) : '—'}</td></tr>`).join('')}${(() => { const sj = v.porComp.reduce((a, x) => a + x.jogos, 0), sg = v.porComp.reduce((a, x) => a + x.golos, 0), sa = v.porComp.reduce((a, x) => a + (x.assist ?? 0), 0), sm = v.porComp.reduce((a, x) => a + x.minutos, 0), cn = v.porComp.filter((x) => x.nota !== null), nj = cn.reduce((a, x) => a + x.jogos, 0), nt = nj ? cn.reduce((a, x) => a + x.nota! * x.jogos, 0) / nj : null;
          return `<tr class="tot"><td><b>Total</b></td><td class="r"><b>${sj}</b></td><td class="r"><b>${sm}</b></td><td class="r"><b>${sg}</b></td><td class="r"><b>${sa}</b></td><td class="r"><b>${nt !== null ? v1(nt) : '—'}</b></td></tr>`; })()}</tbody></table></div>` : ''}
        <div class="hj-pot"><span>Potencial estimado</span><b class="hj-p1">${v.potencial[0]}</b><span class="hj-sep">◆</span><b class="hj-p2">${v.potencial[1]}</b></div>
      </div>
    </section>
    ${v.grupos.map((g) => `<section class="c s${v.grupos.length === 4 ? 3 : 4}"><h2>${g.nome}</h2><div class="atrib linhas">${g.atributos.map(cel).join('')}</div></section>`).join('')}
    ${v.accoes ? `<section class="c s6"><h2>Acções em jogo (1–20)</h2><div class="atrib">${v.accoes.map((a) => `<span>${esc(a.nome)}</span><span class="v ${a.v >= 16 ? 'v20' : a.v >= 13 ? 'v15' : a.v >= 9 ? 'v10' : 'v5'}">${a.v.toFixed(1)}</span>`).join('')}</div>
      ${v.marcador.length ? `<div class="rot" style="margin-top:8px">Marcador escolhido por ti: ${esc(v.marcador.join(', '))}</div>` : ''}</section>` : ''}
    <section class="c s${v.accoes ? 6 : 4}"><h2>Personalidade</h2>${v.ocultos ? `<div class="atrib linhas">${v.ocultos.map(cel).join('')}</div>` : '<div class="rot">Por descobrir: o scouting precisa de conhecer melhor o jogador.</div>'}</section>
    ${sc ? '' : `<section class="c s6"><h2>Adequação aos papéis (1–20)</h2><div class="rot" style="margin-bottom:6px">Escolhe um papel para destacar os atributos: <span class="leg-dest"><i class="dest-chave"></i>Chave</span> <span class="leg-dest"><i class="dest-imp"></i>Importantes</span> · <button class="btn mini${papelSel ? '' : ' on'}" data-papel-ficha="">Sem papel</button></div><div class="papeis">${v.papeis.map((r) => `<div class="papel clic${r.id === papelSel ? ' on' : ''}" data-papel-ficha="${esc(r.id ?? '')}" role="button" aria-pressed="${r.id === papelSel}"><span>${esc(r.nome)}</span><div class="barra"><i style="width:${r.v * 5}%"></i></div><b class="num" style="font-size:17px;text-align:right">${r.v}</b></div>`).join('')}</div>
      <div class="rot" style="margin-top:10px">Posições: ${v.posicoes.map((x) => `${x.nome} (${x.nivel === 'natural' ? 'natural' : x.nivel === 'competente' ? 'competente' : 'a aprender'})`).join(', ')}</div></section>`}
    ${v.treinoPos ? `<section class="c s12"><h2>Treino de posição</h2>${v.treinoPos.emCurso ? (() => { const t = v.treinoPos!.emCurso!; return `<div class="linha-kv"><span>A treinar para <b>${esc(t.nome)}</b> (${t.semanas} semanas) · faltam ${t.faltam} ${t.faltam === 1 ? 'semana' : 'semanas'}</span><button class="btn" data-treino-pos="${esc(p.id)}:">Cancelar treino</button></div>
      <div class="renov-tensao"><span>${t.progresso}%</span><div class="barra" style="max-width:none"><i style="width:${t.progresso}%;background:var(--bom)"></i></div></div><div class="rot">A familiaridade sobe todos os dias; no fim, a posição natural muda e os atributos ajustam-se à posição nova.</div>`; })()
      : `<details><summary>Treinar outra posição (8 a 24 semanas; o OVR e os atributos podem subir ou descer)</summary><div class="tab-wrap"><table class="tc"><thead><tr><th>Posição</th><th class="r">Semanas</th><th class="r" title="OVR na posição nova: agora → no fim do treino">OVR nela</th><th>Sobem</th><th>Descem</th><th class="r"></th></tr></thead><tbody>${v.treinoPos.opcoes.map((o) => `<tr><td><b>${esc(o.nome)}</b></td><td class="r">${o.semanas}</td><td class="r">${o.ovrAgora} → <b class="${o.ovrDepois > o.ovrAntes ? 'bom-t' : o.ovrDepois < o.ovrAntes ? 'mau-t' : ''}">${o.ovrDepois}</b></td><td class="rot">${esc(o.sobem.join(', ') || '—')}</td><td class="rot">${esc(o.descem.join(', ') || '—')}</td><td class="r"><button class="btn" data-treino-pos="${esc(p.id)}:${o.pos}" data-nome="${esc(o.nome)}" data-semanas="${o.semanas}">Treinar</button></td></tr>`).join('')}</tbody></table></div><div class="rot">OVR na posição nova, agora e no fim do treino; verde se ficar acima do OVR actual (${v.treinoPos.opcoes[0]?.ovrAntes ?? ''}, na posição natural), vermelho se abaixo (a variação exacta tem um pouco de acaso; a versatilidade ajuda e depois dos 30 anos ganha-se menos).</div></details>`}</section>` : ''}
    <section class="c s3"><h2>Estado</h2>
      <div class="linha-kv"><span class="muted">Moral</span><span>${moral} (${p.moral}/20)</span></div>
      <div class="linha-kv"><span class="muted">Condição física</span><span>${condCel(p)}</span></div>
      <div class="linha-kv"><span class="muted">Fadiga acumulada</span><span>${p.fadiga} <span class="muted">(0 é bom)</span></span></div>
      <div class="linha-kv"><span class="muted">Ritmo de jogo</span><span>${p.ritmo}%</span></div>
      <div class="linha-kv"><span class="muted">Forma (últimos jogos)</span><span>${p.forma.length ? p.forma.map(v1).join(' ') : '—'}</span></div>
      <div class="linha-kv"><span class="muted">Disponibilidade</span><span>${estadoChip(p)}</span></div>
      <div class="linha-kv"><span class="muted">Lesões na época</span><span>${v.lesoesEpoca}</span></div></section>
    <section class="c s3"><h2>Contrato</h2>
      <div class="linha-kv"><span class="muted">Salário</span><span>${fM(p.salario)}/ano</span></div>
      <div class="linha-kv"><span class="muted">Fim</span><span>${p.fimContrato ? `30 Jun ${p.fimContrato}` : '—'}</span></div>
      <div class="linha-kv"><span class="muted">Escalão</span><span>${{ principal: 'Equipa principal', sub21: 'Sub-21', sub18: 'Sub-18' }[p.escalao]}</span></div>
      <div class="linha-kv"><span class="muted">Melhor papel</span><span>${esc(p.papel)}</span></div>
      <div class="rot" style="margin-top:8px">${v.meu ? 'Para renovar: «Propor renovação», no topo da ficha.' : sc ? `Informação do scouting${sc.scout ? ` (${esc(sc.scout)})` : ''}: os intervalos estreitam com as observações.` : ''}</div></section>
    ${v.carga ? htmlFichaCarga(v.carga, p) : ''}
    ${htmlCarreira(v.carreira)}
    ${htmlNomeacoes(v.nomeacoes ?? [])}
  </div>`;
}

/** Carreira na ficha (18/12/2026): épocas, totais pelo clube e a linha da selecção. */
/** Prompt 27: nomeações aos prémios do jogo (posição final e ano). Escondido até carregar em Acções → Prémios. */
function htmlNomeacoes(n: VistaJogador['nomeacoes']): string {
  const por = new Map<string, typeof n>();
  for (const x of n) por.set(x.nome, [...(por.get(x.nome) ?? []), x]);
  const lugar = (l: number) => (l === 1 ? '🥇 Vencedor' : l === 2 ? '🥈 2.º' : l === 3 ? '🥉 3.º' : `${l}.º`);
  return `<section class="c s12" id="nomeacoes-jog" hidden><h2>Prémios · nomeações<span class="acao" style="color:var(--suave)">${n.length} no total</span></h2>${n.length ? [...por].map(([nome, xs]) => `<div style="margin-bottom:10px"><b>${esc(nome)}</b> <span class="muted">· nomeado ${xs.length} ${xs.length === 1 ? 'vez' : 'vezes'}${xs.some((x) => x.lugar === 1) ? ` · ${xs.filter((x) => x.lugar === 1).length} ${xs.filter((x) => x.lugar === 1).length === 1 ? 'vitória' : 'vitórias'}` : ''}</span><div class="tab-wrap"><table><thead><tr><th>Ano</th><th>Posição final</th></tr></thead><tbody>${xs.map((x) => `<tr class="${x.lugar === 1 ? 'meu' : ''}"><td>${x.ano}</td><td>${lugar(x.lugar)} <span class="muted">de ${x.de}</span></td></tr>`).join('')}</tbody></table></div></div>`).join('') : '<div class="rot">Ainda sem nomeações para a Bola de Ouro, o Golden Boy ou o Lev Yashin.</div>'}</section>`;
}

function htmlCarreira(c: VistaJogador['carreira']): string {
  const est = (x: boolean) => (x ? ' <span class="muted" title="Internacionalizações anteriores estimadas pela idade e pelo nível: os dados não as trazem">(estimado)</span>' : '');
  const linhas = c.epocas.map((e) => `<tr${e.actual ? ' class="meu"' : ''}><td>${e.epoca}${e.actual ? ' <span class="muted">em curso</span>' : ''}</td><td>${esc(e.clube)}</td><td class="r">${e.jogos}</td><td class="r">${e.golos}</td><td class="r">${e.assist}</td><td class="r">${e.selJogos || '—'}</td><td class="r">${e.selJogos ? e.selGolos : '—'}</td></tr>`).join('');
  return `<section class="c s6"><h2>Carreira</h2>
    <div class="linha-kv"><span class="muted">Clubes (desde o início do jogo)</span><span><b>${c.total.jogos}</b> jogos, <b>${c.total.golos}</b> golos, ${c.total.assist} assistências${est(c.total.estimado)}</span></div>
    <div class="linha-kv"><span class="muted">Selecção${c.selecao.pais ? ` (${esc(c.selecao.pais)})` : ''}</span><span><b>${c.selecao.jogos}</b> jogos, <b>${c.selecao.golos}</b> golos${est(c.selecao.estimado)}</span></div>
    ${linhas ? `<div class="tab-wrap" style="margin-top:8px"><table><thead><tr><th>Época</th><th>Clube</th><th class="r">J</th><th class="r">G</th><th class="r">A</th><th class="r" title="Jogos pela selecção A">Sel. J</th><th class="r" title="Golos pela selecção A">Sel. G</th></tr></thead><tbody>${linhas}</tbody></table></div>` : '<div class="rot" style="margin-top:8px">Ainda sem jogos oficiais desde o início do jogo.</div>'}
    <div class="rot" style="margin-top:6px">Jogos oficiais: liga, taças, supertaças e provas europeias; selecção A: qualificações, fases finais, Liga das Nações e amigáveis (só quem entra em campo). Sem autogolos nem penáltis de desempate.</div></section>`;
}

// ---------------------------------------------------------------- Táctica

export interface Rascunho { estilo: string | null; formacao: string; instrucoes: Instrucoes; onze: (string | null)[] | null; trocas: Record<number, string> }
const ESCALA: Record<keyof Instrucoes, [number, string][]> = {
  mentalidade: [[-2, 'Muito def.'], [-1, 'Defensiva'], [0, 'Equilibrada'], [1, 'Ofensiva'], [2, 'Muito ofen.']],
  pressao: [[-1, 'Baixa'], [0, 'Média'], [1, 'Alta']], linha: [[-1, 'Recuada'], [0, 'Normal'], [1, 'Subida']],
  largura: [[-1, 'Estreita'], [0, 'Normal'], [1, 'Larga']], ritmo: [[-1, 'Lento'], [0, 'Normal'], [1, 'Rápido']], passe: [[-1, 'Curto'], [0, 'Misto'], [1, 'Directo']],
};
const NOME_INSTR: Record<keyof Instrucoes, string> = { mentalidade: 'Mentalidade', pressao: 'Pressão', linha: 'Linha defensiva', largura: 'Largura', ritmo: 'Ritmo', passe: 'Passe' };
const LINHA_POS: Record<string, string> = { GR: 'gr', DC: 'def', DD: 'def', DE: 'def', ALD: 'med', ALE: 'med', MDC: 'med', MC: 'med', MO: 'med', ED: 'ata', EE: 'ata', PL: 'ata' };
const DECISAO: Record<string, string> = { aceita: 'aceitou', parcial: 'aceitou em parte', ignora: 'ignorou' };

type JogCaixa = VistaTactica['caixas'][number]['jogadores'][number];
/** Onze do rascunho (19/12/2026): as trocas do utilizador (tocar num suplente ou arrastar um jogador para outra posição) e,
 *  nas outras caixas, o primeiro jogador que não esteja já noutra. Quem foi para outra caixa sai da sua. */
export function caixasRascunho(caixas: VistaTactica['caixas'], trocas: Record<number, string>): { titular: JogCaixa | undefined; resto: JogCaixa[]; trocado: boolean }[] {
  const porId = new Map(caixas.flatMap((cx) => cx.jogadores.map((p) => [p.id, p] as [string, JogCaixa])));
  const usados = new Set(Object.values(trocas));
  const tit: (string | null)[] = caixas.map((_, k) => (trocas[k] && porId.has(trocas[k]) ? trocas[k] : null));
  caixas.forEach((cx, k) => { if (tit[k]) return; const p = cx.jogadores.find((x) => !usados.has(x.id)); if (p) { tit[k] = p.id; usados.add(p.id); } });
  const titulares = new Set(tit.filter((x): x is string => !!x));
  return caixas.map((cx, k) => {
    const t = tit[k] ? porId.get(tit[k]!) : undefined;
    return { titular: t, resto: cx.jogadores.filter((p) => !titulares.has(p.id) && !usados.has(p.id)), trocado: !!t && t.id !== cx.jogadores[0]?.id };
  });
}

/** Até quando vale a próxima ordem sobre o onze (só no ecrã). */
export const UI_ORDENS: { umJogo: boolean } = { umJogo: true };

/** Ordens que o treinador cumpre sempre (01/01/2027): tocar numa dá-a, tocar outra vez retira-a. */
function htmlOrdens(v: VistaTactica): string {
  const A = ORIENTACOES.ordem.rodar.alteracoes, dada = (t: string) => v.orientacoes.find((o) => o.ordem && o.tipo === t);
  const op = (t: 'mais_forte' | 'rodar' | 'academia', rot: string, txt: string) => {
    const o = dada(t), sub = o ? [o.promessa, o.conta].filter(Boolean).join(' ') : txt;
    return `<button class="abo-op ${o ? 'on' : ''}" ${o ? `data-ori-tirar="${t}"` : `data-ori-add="${t}" data-ordem="1"`} aria-pressed="${!!o}"><b>${rot}</b><small>${esc(sub)}</small>${o ? '<i>Em vigor · tocar para retirar</i>' : ''}</button>`;
  };
  return `<section class="c s12"><h2>Ordens ao treinador</h2>
      <div class="rot">O treinador cumpre sempre uma ordem, mas fica desautorizado: custa capital e autoridade e aumenta o conflito entre vocês.</div>
      <div class="abo ordens">${op('mais_forte', 'Equipa mais forte', 'Jogam os de melhor OVR que estejam disponíveis, mesmo cansados.')}${op('rodar', 'Fazer rotação', `${A.grande} a ${A.normal} alterações ao onze habitual: descansam os principais titulares.`)}${op('academia', 'Apostar nos jovens da academia', 'Minutos em todos os jogos para os principais jovens da academia, até retirares a ordem.')}</div>
      <div class="ori-linha"><span class="rot">Equipa mais forte e rotação valem</span><div class="seg seg-peq" role="group" aria-label="Duração da ordem">${([[true, 'no próximo jogo'], [false, 'até eu retirar']] as const).map(([k, t]) => `<button data-ordem-um="${k ? 1 : 0}" class="${UI_ORDENS.umJogo === k ? 'on' : ''}" aria-pressed="${UI_ORDENS.umJogo === k}">${t}</button>`).join('')}</div></div>
    </section>`;
}

export function htmlTactica(v: VistaTactica, r: Rascunho, n: { principal: number; sub21: number; sub18: number }) {
  const t = v.treinador;
  const est = v.estilos.find((e) => e.id === r.estilo) ?? v.estilos.find((e) => e.id === t.estilo) ?? null;
  const formacoes = est ? [...new Set([...est.esquemas, ...t.formacoes])] : t.formacoes;
  const ad = est?.adequacao ?? 0;
  const pendente = v.sugestaoPendente;
  return `${cabecalhoPlantel(n, { tab: 'tactica', filtro: '', pesquisa: '' })}
  <div class="est-esc">${v.estilos.map((e) => `<button class="est-b ${e.id === est?.id ? 'on' : ''}" data-estilo="${e.id}" title="${esc(e.ideia)}">${esc(e.nome)}${e.id === t.estilo ? ' ★' : ''}</button>`).join('')}</div>
  ${est ? `<div class="est-info"><div><span class="rot">Ideia</span><b>${esc(est.ideia)}</b></div><div><span class="rot">Valoriza</span><b>${esc(est.valoriza)}</b></div><div><span class="rot">Risco</span><b>${esc(est.risco)}</b></div><div><span class="rot">Adequação do plantel</span><b class="${ad < 0 ? 'mau-t' : 'bom-t'}">${ad > 0 ? '+' : ''}${v1(ad)}%</b></div></div>` : ''}
  <div class="filtros"><div class="seg" role="group" aria-label="Esquema">${formacoes.map((f) => `<button data-form="${f}" class="${f === r.formacao ? 'on' : ''}">${f}</button>`).join('')}</div>
    <span class="muted">Treinador: ${esc(t.nome)}${t.idade ? ` (${t.idade})` : ''} · estilo preferido: ${esc(t.estiloNome)} (${t.formacoes[0]}) ★</span></div>
  <div class="grelha">
    <section class="c s8">
      <div class="notas-eq">${([['Plantel', v.notas.plantel], ['Onze', v.notas.onze], ['Profundidade', v.notas.profundidade]] as [string, number][]).map(([x, val]) => `<div class="nota-eq ${corOvr(val)}"><b class="num">${val}</b><span>${x}</span></div>`).join('')}<div class="dinamica"><span class="rot">Dinâmica do grupo</span><b class="${v.dinamica === 'Positiva' ? 'pos' : v.dinamica === 'Negativa' ? 'neg' : ''}">${v.dinamica}</b></div></div>
      <div class="dep">${caixasRascunho(v.caixas, r.trocas).map((x, k) => {
        const cx = v.caixas[k];
        const js = x.titular ? [x.titular, ...x.resto] : x.resto;
        return `<div class="dcx ${LINHA_POS[cx.pos]} ${cx.x < 12 || cx.x > 88 ? 'lado' : ''}" data-caixa="${k}" style="left:${cx.x}%;top:${cx.y}%"><div class="dcx-cab">${cx.pos}</div>${js.map((p, i) => { const tit = i === 0 && !!x.titular, ovr = p.ovrs?.[cx.pos] ?? p.ovr; return `<div class="dl ${tit ? 'tit' : ''} ${p.lesionado ? 'les' : ''} ${tit && x.trocado ? 'sug' : ''}" data-arrastar="${p.id}" ${tit ? `data-jogador="${p.id}"` : `data-titular="${k}:${p.id}" title="Sugerir ${esc(p.nome)} como titular"`}><span class="dn">${esc(nomeCurto(p.nome))} <span class="di">(${p.idade})</span>${p.jovem ? `<span class="dp">${p.jovem}</span>` : ''}${p.pos !== cx.pos ? `<span class="dp">${p.pos}</span>` : ''}</span><span class="dv ${corOvr(ovr)}">${ovr}</span></div>`; }).join('') || '<div class="dl"><span class="dn muted">— vazio —</span></div>'}</div>`;
      }).join('')}<span class="dep-form">${v.formacao}</span></div>
      <div class="rot" style="margin-top:10px">Toca num suplente para o sugerires como titular, ou arrasta um jogador para outra posição. ${v.fora.length ? `Fora das escolhas: ${esc(v.fora.join(', '))}` : ''}</div>${v.chamados.length ? `<div class="rot" style="margin-top:6px">Juniores chamados para o próximo jogo (por faltarem jogadores ou a teu pedido): <b>${esc(v.chamados.join(', '))}</b></div>` : ''}</section>
    <section class="c s4"><h2>Instruções de equipa</h2>
      <div class="instr">${(Object.keys(ESCALA) as (keyof Instrucoes)[]).map((k) => `<label>${NOME_INSTR[k]}<div class="seg seg-peq" role="group" aria-label="${NOME_INSTR[k]}">${ESCALA[k].map(([val, txt]) => `<button data-instr="${k}:${val}" class="${(r.instrucoes[k] ?? 0) === val ? 'on' : ''}">${txt}</button>`).join('')}</div></label>`).join('')}</div>
      <div class="rot" style="margin:16px 0 10px">Como Presidente não escolhes o onze: o treinador decide. Podes sugerir; ele aceita, aceita em parte ou ignora, conforme a autoridade dele e a vossa relação. Cada sugestão gasta capital junto dele.</div>
      ${v.relacao ? `<div class="linha-kv"><span class="muted">Relação com o treinador</span><b>${v.relacao.nivel}</b></div><div class="linha-kv"><span class="muted">Capital junto do treinador</span><span>${v.relacao.capital}/100</span></div><div class="linha-kv"><span class="muted">Autoridade no balneário</span><span>${v.relacao.autoridade}/100</span></div><div class="linha-kv"><span class="muted">Conflito</span><span>${v.relacao.conflito}/100</span></div>` : ''}
      ${v.ultimaDecisao ? `<div class="rot" style="margin-top:8px">Última sugestão: o treinador ${DECISAO[v.ultimaDecisao.decisao]} (${v.ultimaDecisao.aplicadas} de ${v.ultimaDecisao.pedidas} alterações).</div>` : ''}
      ${pendente ? '<div class="chip info" style="margin-top:10px"><span class="pt"></span>Sugestão enviada: o treinador decide no próximo jogo</div>' : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-repor="1">Repor o plano do treinador</button>${pendente ? '<button class="btn" data-cancelar="1">Retirar sugestão</button>' : ''}<button class="btn prim" data-enviar="1">Enviar sugestão</button></div>
    </section>
    ${htmlOrdens(v)}
    <section class="c s12"><h2>Pedidos ao treinador</h2>
      <div class="rot">Pedidos para todos os jogos, até as retirares. O treinador aceita, aceita em parte ou recusa, conforme a vossa relação e a autoridade dele; cada pedido gasta capital e pode criar conflito.</div>
      <div class="ori-linha"><select id="ori-jog" aria-label="Jogador"><optgroup label="Plantel principal">${v.plantel.map((p) => `<option value="${p.id}">${p.pos} ${esc(p.nome)} (${p.ovr})</option>`).join('')}</optgroup>${(['Sub-21', 'Sub-18'] as const).map((e) => { const js = v.juniores.filter((p) => p.escalao === e); return js.length ? `<optgroup label="${e}">${js.map((p) => `<option value="${p.id}">${p.pos} ${esc(p.nome)} (${p.ovr})</option>`).join('')}</optgroup>` : ''; }).join('')}</select><button class="btn" data-ori-add="jogador">Utilizar mais</button></div>
      <div class="ori-linha"><select id="ori-form" aria-label="Esquema">${v.formacoes.map((f) => `<option value="${f}">${f}</option>`).join('')}</select><button class="btn" data-ori-add="formacao">Apostar neste esquema</button></div>
      ${v.orientacoes.some((o) => o.tipo === 'jovens') ? '' : '<div class="ori-linha"><button class="btn" data-ori-add="jovens">Apostar mais nos jovens</button></div>'}
      ${v.pedidosAntigos ? '<div class="rot" style="margin-top:8px">O treinador mudou: o que pediste ao anterior deixou de valer. Volta a pedir ao novo.</div>' : ''}
      ${v.orientacoes.some((o) => !o.ordem) ? v.orientacoes.filter((o) => !o.ordem).map((o) => `<div class="linha-kv"><span>${esc(o.texto)} <span class="muted">· ${o.data}</span>${[o.motivo ? `«${esc(o.motivo)}»` : '', o.promessa ? esc(o.promessa) : '', o.conta ? esc(o.conta) : ''].filter(Boolean).map((x) => `<br><small class="muted">${x}</small>`).join('')}${o.aviso ? `<br><small class="ori-aviso">${esc(o.aviso)}</small>` : ''}</span><span class="ori-acc"><span class="chip ${o.decisao === 'aceita' ? 'bom' : o.decisao === 'parcial' ? 'aviso' : 'mau'}"><span class="pt"></span>${o.decisao === 'aceita' ? 'Aceite' : o.decisao === 'parcial' ? 'Em parte' : 'Recusada'}</span> <button class="btn mini" data-ori-tirar="${o.tipo}" data-ori-j="${o.jogador ?? ''}">Retirar</button></span></div>`).join('') : '<div class="rot" style="margin-top:8px">Sem pedidos: o treinador escolhe só pelo seu critério.</div>'}
    </section>
    <section class="c s12"><h2>Treino e condição física</h2>
      <div class="seg seg-peq" role="group" aria-label="Intensidade do treino">${v.treino.opcoes.map((o) => `<button data-treino="${o.id}" class="${v.treino.escolha === o.id ? 'on' : ''}" title="${esc(o.texto)}">${esc(o.nome)}</button>`).join('')}</div>
      <div class="rot" style="margin-top:8px">${esc(v.treino.opcoes.find((o) => o.id === v.treino.escolha)?.texto ?? '')}. Esta semana: <b>${esc(v.treino.efectiva)}</b>.</div>
      <div class="linha-kv"><span class="muted">Condição média do plantel</span><b>${v.treino.condicaoMedia}%</b></div>
      <div class="linha-kv"><span class="muted">Cansados (o treinador tende a poupá-los)</span><span>${v.treino.cansados}</span></div>
      <div class="linha-kv"><span class="muted">Recuperação entre jogos</span><span>${pctTreino(v.treino.recuperacao)}</span></div>
      <div class="linha-kv"><span class="muted">Taxa de lesões</span><span>${pctTreino(v.treino.lesoes)}</span></div>
      <div class="linha-kv"><span class="muted">Evolução dos jogadores</span><span>${v.treino.desenvolvimento > 0 ? '+' : ''}${v.treino.desenvolvimento} pts de desenvolvimento</span></div>
      <div class="linha-kv"><span class="muted">Fisioterapeuta (fisioterapia)</span><span>${v.treino.fisioterapeuta ? `${esc(v.treino.fisioterapeuta.nome)} · ${v.treino.fisioterapeuta.fisioterapia}` : 'nenhum'}</span></div>
      <div class="linha-kv"><span class="muted">Preparador físico (condição física)</span><span>${v.treino.preparador ? `${esc(v.treino.preparador.nome)} · ${v.treino.preparador.condicao}` : 'nenhum'}</span></div>
      <div class="rot" style="margin-top:8px">Jogar cansado tira rendimento à equipa e aumenta o risco de lesão. Poupanças, limites de minutos e rotação pedem-se em Plantel → Calendário e carga. A recuperação diária depende do preparador físico, do ginásio e da intensidade do treino; o tempo de paragem de uma lesão, da fisioterapia. O foco do treino sugere-se em Staff → Impacto do staff.</div></section>
    <section class="c s12"><h2>Bolas paradas</h2>
      <div class="bp-grelha">${v.bolasParadas.map((b) => `<label class="bp-l">${b.nome}<select data-marcador="${b.tipo}" aria-label="Marcador: ${b.nome}">
        <option value="">Treinador escolhe (${esc(b.treinador)})</option>${b.opcoes.map((o) => `<option value="${o.id}" ${o.id === b.fixo ? 'selected' : ''}>${esc(o.nome)} · ${o.v.toFixed(1)}</option>`).join('')}</select></label>`).join('')}</div>
      <div class="rot" style="margin-top:8px">Os marcadores são do teu clube: o escolhido marca sempre que está em campo; senão, o treinador escolhe o melhor pela acção (o valor da acção, 1–20, aparece ao lado do nome).</div></section>
  </div>`;
}

/** Factor em percentagem relativa (1,12 → "+12%"). */
function pctTreino(f: number): string {
  const p = Math.round((f - 1) * 100);
  return p === 0 ? 'normal' : `${p > 0 ? '+' : ''}${p}%`;
}
