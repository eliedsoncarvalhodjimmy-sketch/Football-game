// Ecrã "Reuniões" (14/12/2026): a reunião de pré-temporada com o treinador (e o chefe de recrutamento) e as mensagens
// do gabinete (antevisões, análises, pedidos, alvos, jovens, alertas).
import type { VistaAbordagemTreinador } from '../coaches/assedio.ts';
import { UI_ESCRITORIO } from './ecrasA4.ts';
import type { ResumoFinanceiro } from '../economia/resumoFinanceiro.ts';
import type { VistaAbordagem } from '../academia/chefeJuvenil.ts';
import { entradaBilhetes, eventoBilhetes, htmlBilhetes, htmlResultado } from './cartaoBilhetes.ts';
import { lerFreqFinais, mostrarFinais } from '../competicoes/finaisUefa/frequencia.ts';
import type { Comando, Vista } from '../jogo/sessao.ts';
import type { VistaReunioes, PessoaVista, MensagemVista, VistaPretemporada, PedidoVista, VistaObjectivos } from '../jogo/vistaGabinete.ts';
import { pareceres, recomendar, type EscolhaObjectivos, type Realismo } from '../gabinete/objectivosCalc.ts';
import { PRETEMPORADA as P } from '../config/pretemporada.ts';
import { ritmoPrevisto } from '../match/carga.ts';
import { esc, fE } from './ecras.ts';
import { botoesDobras, dobra } from './dobra.ts';
import { satisfacaoBonus, BONUS } from '../config/balneario.ts';
import { AREAS, OBJ_AREAS, type Area } from '../config/objectivosAreas.ts';
import type { LinhaAvaliacao } from '../gabinete/objectivos.ts';
import type { LinhaArea } from '../gabinete/objectivosAreas.ts';
import { FOCOS, NOME_FOCO, TEXTO_FOCO, idadeFoco, type FocoMercado } from '../config/focoMercado.ts';
import type { VistaPlaneamento } from '../jogo/vistaGabinete.ts';

type LocalA = 'casa' | 'fora' | 'neutro';
interface LinhaRasc { adversario: string; nome: string; dia: number; local: LocalA; razao: string }
export interface UiReunioes { rasc: LinhaRasc[] | null; chave: string; filtro: 'todas' | 'treinador' | 'recrutamento' | 'balneario' | 'arquivadas'; obj: EscolhaObjectivos | null; objChave: string;
  /** Objectivos: área aberta; os orçamentos já foram mexidos à mão (deixam de seguir a recomendação). */
  objArea?: string; objOrc?: boolean;
  /** Planeamento de Mercado: abordagem escolhida (ainda por aprovar). */
  pmFoco?: FocoMercado | null; pmChave?: string;
  /** Mensagens mostradas (o resto com «Mostrar mais»). */
  nMsg?: number }
export const uiReunioesInicial = (): UiReunioes => ({ rasc: null, chave: '', filtro: 'todas', obj: null, objChave: '', objArea: 'nacional' });

interface Ctx { UI: { vista: Vista | null; reunioes: UiReunioes }; comando: (c: Comando) => Promise<boolean>; carregarVista: () => Promise<void>; desenharVista: (alvo: HTMLElement) => void; irPara: (ecra: string) => void; irTactica: () => void }
let X: Ctx;
export function ligarReunioes(c: Ctx) { X = c; }
export const SELECTOR_REU = ['ver-balanco', 'abordar', 'treinador-sai', 'ped-resp', 'ped-bonus', 'pre-tirar', 'pre-mais', 'pre-repor', 'pre-aprovar', 'reu-filtro', 'reu-mais', 'reu-aceitar', 'reu-alterar', 'reu-arq', 'reu-del', 'reu-arq-todas', 'reu-del-todas', 'obj-repor', 'obj-aprovar', 'obj-area', 'pm-foco', 'pm-aprovar', 'patroc', 'fincand', 'bilp', 'bilok'].map((k) => `[data-${k}]`).join(',');

const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const av = (p: PessoaVista | null, t = 44) => !p ? '' : p.foto ? `<img class="avatar" src="${p.foto}" alt="" style="width:${t}px;height:${t}px;object-fit:cover">`
  : p.rosto ? `<span class="rosto rosto-staff" style="width:${t}px;height:${Math.round(t * 1.2)}px">${p.rosto}</span>` : `<span class="avatar avatar-ini" style="width:${t}px;height:${t}px;font-size:${Math.round(t * 0.4)}px">${iniciais(p.nome)}</span>`;
const pessoa = (p: PessoaVista | null) => p ? `<div class="reu-pessoa">${av(p)}<div><b>${esc(p.nome)}</b><div class="rot">${esc(p.cargo)}</div></div></div>` : '';
const LOCAL: Record<LocalA, string> = { casa: 'Casa', fora: 'Fora', neutro: 'Digressão' };

function rascunho(v: VistaPretemporada): LinhaRasc[] {
  return v.amigaveis.filter((a) => !a.resultado).map((a) => ({ adversario: a.adversario, nome: a.nome, dia: a.dia, local: a.local, razao: a.razao }));
}

function htmlPre(v: VistaPretemporada, ui: UiReunioes): string {
  if (!v.existe) return '';
  // O rascunho recomeça quando a vista muda por fora (outra época, jogos jogados, plano aprovado).
  const chave = `${v.epoca}|${v.estado}|${v.amigaveis.map((a) => `${a.adversario}@${a.dia}${a.local}${a.resultado ?? ''}`).join(',')}`;
  if (ui.chave !== chave || !ui.rasc) { ui.rasc = rascunho(v); ui.chave = chave; }
  const jogados = v.amigaveis.filter((a) => a.resultado);
  const editavel = !v.relatorio && v.datas.length > 0;
  const r = ui.rasc;
  const n = jogados.length + r.length;
  const rit = Math.round(ritmoPrevisto(n, P.minutos));
  const opcoes = (sel: string) => {
    const grupos = v.candidatos.map((g) => `<optgroup label="${esc(g.grupo)}">${g.clubes.map((k) => `<option value="${k.id}" ${k.id === sel ? 'selected' : ''}>${esc(k.nome)} (${k.pais.toUpperCase()}, rep. ${k.reputacao})</option>`).join('')}</optgroup>`).join('');
    const tem = v.candidatos.some((g) => g.clubes.some((k) => k.id === sel));
    const actual = !tem ? `<option value="${sel}" selected>${esc(r.find((x) => x.adversario === sel)?.nome ?? sel)}</option>` : '';
    return actual + grupos;
  };
  const datas = (sel: number, i: number) => v.datas.filter((d) => d.dia === sel || !r.some((x, k) => k !== i && x.dia === d.dia)).map((d) => `<option value="${d.dia}" ${d.dia === sel ? 'selected' : ''}>${d.data}</option>`).join('');
  const linhasJogadas = jogados.map((a) => `<tr><td>${a.data}</td><td><b>${esc(a.nome)}</b><div class="rot">${esc(a.razao)}</div></td><td>${LOCAL[a.local]}</td><td><b class="num">${a.resultado}</b></td></tr>`).join('');
  const linhasRasc = r.map((a, i) => editavel
    ? `<tr><td><select data-pre-dia="${i}" aria-label="Data">${datas(a.dia, i)}</select></td><td><select data-pre-adv="${i}" aria-label="Adversário">${opcoes(a.adversario)}</select>${a.razao ? `<div class="rot">${esc(a.razao)}</div>` : ''}</td>
       <td><select data-pre-local="${i}" aria-label="Local">${(['casa', 'fora', ...(v.digressaoPossivel ? ['neutro'] : [])] as LocalA[]).map((l) => `<option value="${l}" ${l === a.local ? 'selected' : ''}>${LOCAL[l]}</option>`).join('')}</select></td>
       <td><button class="btn" data-pre-tirar="${i}" aria-label="Tirar">✕</button></td></tr>`
    : `<tr><td>${v.datas.find((d) => d.dia === a.dia)?.data ?? ''}</td><td><b>${esc(a.nome)}</b><div class="rot">${esc(a.razao)}</div></td><td>${LOCAL[a.local]}</td><td class="muted">por jogar</td></tr>`).join('');
  const estado = v.estado === 'proposta' ? '<span class="chip aviso"><span class="pt"></span>À espera da tua aprovação</span>' : v.estado === 'aprovado' ? '<span class="chip bom"><span class="pt"></span>Plano aprovado</span>' : '<span class="chip info"><span class="pt"></span>Plano do treinador</span>';
  const rel = v.relatorio ? `<h3 style="margin-top:14px">Avaliação do treinador</h3>
    <table class="reu-tab"><thead><tr><th>Jogador</th><th>Pos</th><th>Idade</th><th>Jogos</th><th>Nota</th><th>Conselho</th></tr></thead><tbody>
    ${v.relatorio.filter((x) => x.tipo !== 'plantel').concat(v.relatorio.filter((x) => x.tipo === 'plantel').slice(0, 5)).map((x) => `<tr class="clic" data-jogador="${x.jogador}"><td><b>${esc(x.nome)}</b> ${x.tipo === 'jovem' ? '<span class="chip info">jovem</span>' : x.tipo === 'reforco' ? '<span class="chip bom">reforço</span>' : ''}</td><td>${x.pos}</td><td>${x.idade}</td><td>${x.jogos}</td><td><b>${x.nota.toFixed(1)}</b></td><td>${x.conselho === 'promover' ? '<span class="chip bom">Promover</span>' : x.conselho === 'emprestar' ? '<span class="chip aviso">Emprestar</span>' : x.conselho === 'manter' ? 'Manter e dar minutos' : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const corpo = `<div class="reu-mesa">
      <div class="reu-fala">${pessoa(v.treinador)}${v.falaTreinador.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      ${v.recrutamento || v.falaRecrutamento.length ? `<div class="reu-fala">${pessoa(v.recrutamento ?? { nome: 'Recrutamento', cargo: 'Sem chefe de recrutamento' })}${v.falaRecrutamento.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
    </div>
    <div class="tab-rolar"><table class="reu-tab"><thead><tr><th>Data</th><th>Adversário</th><th>Local</th><th></th></tr></thead><tbody>${linhasJogadas}${linhasRasc}</tbody></table></div>
    ${editavel ? `<div class="reu-accoes">
      <button class="btn" data-pre-mais="1" ${n >= P.maximo || v.datas.length <= r.length ? 'disabled' : ''}>+ Acrescentar jogo</button>
      <button class="btn" data-pre-repor="1">Repor proposta do treinador</button>
      <button class="btn prim" data-pre-aprovar="1">Aprovar plano</button></div>` : ''}
    <div class="linha-kv"><span class="muted">Amigáveis</span><b>${n}</b></div>
    <div class="linha-kv"><span class="muted">Ritmo de jogo previsto à 1.ª jornada</span><b class="${rit >= 78 ? 'bom-t' : rit < 72 ? 'mau-t' : ''}">${rit}%</b></div>
    <div class="rot">Mais jogos dão ritmo e entrosamento; acima de ${P.conselho.maximo_bom}, ou com uma digressão distante, a equipa começa cansada. Os jovens da academia jogam a 2.ª parte e o treinador avalia-os no fim.</div>
    ${v.receitas ? `<div class="linha-kv"><span class="muted">Receitas dos amigáveis</span><b>${fE(v.receitas)}</b></div>` : ''}
    ${rel}`;
  // Só fica aberta enquanto espera por ti (31/12/2026, pedido do utilizador).
  return dobra(`reu-pre-${v.epoca}`, `Pré-temporada ${v.epoca}`, corpo, { aberta: v.estado === 'proposta' && editavel, resumo: `${n} ${n === 1 ? 'amigável' : 'amigáveis'}${jogados.length ? `, ${jogados.length} ${jogados.length === 1 ? 'jogado' : 'jogados'}` : ''} · ritmo previsto ${rit}%`, chip: estado });
}

// ---------------------------------------------------------------- reunião de objectivos (19/12/2026)

const REAL: Record<Realismo, string> = { conservador: 'conservador', realista: 'realista', ambicioso: 'ambicioso', irrealista: 'irrealista' };
const CHIP_REAL: Record<Realismo, string> = { conservador: 'info', realista: 'bom', ambicioso: 'aviso', irrealista: 'mau' };
const fMi = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;

function realDe(a: NonNullable<VistaObjectivos['aberta']>, e: EscolhaObjectivos) {
  return { liga: a.liga.find((o) => o.id === e.liga)?.realismo ?? 'realista', taca: a.taca?.opcoes.find((o) => o.id === e.taca)?.realismo ?? null, cont: a.cont?.opcoes.find((o) => o.id === e.continental)?.realismo ?? null };
}

const NOME_QUEM = { treinador: 'Treinador', recrutamento: 'Chefe de recrutamento', financeiro: 'Director financeiro', comercial: 'Director comercial' };

/** Só as reservas da equipa (quem aprova não ocupa espaço). */
function htmlReservas(v: VistaObjectivos, e: EscolhaObjectivos): string {
  const a = v.aberta!, ps = pareceres(a.base, e, realDe(a, e)).filter((p) => !p.aprova);
  return ps.length ? ps.map((p) => `<p><b>${esc(v.pessoas[p.quem]?.nome ?? NOME_QUEM[p.quem])}</b> (${NOME_QUEM[p.quem].toLowerCase()}) tem reservas: ${esc(p.texto)}</p>`).join('') : '<p class="ok">A equipa técnica e a direcção aprovam estes objectivos.</p>';
}

const PRIO_COR = ['p1', 'p2', 'p3', 'p4', 'p5'];
const corPct = (x: number) => (x >= OBJ_AREAS.confianca.alta ? 'var(--bom, #2e9d5b)' : x >= OBJ_AREAS.confianca.estavel ? 'var(--aviso, #d99a1e)' : 'var(--mau, #c8453a)');
const estadoCls = (e: string) => (e === 'cumprido' ? 'ok' : e === 'falhado' ? 'mau' : 'curso');
const prioTag = (p: number) => `<span class="obj-pr ${PRIO_COR[p - 1]}">${OBJ_AREAS.prioridade[p - 1]}</span>`;

/** Cartão de uma área: fechado mostra o essencial; aberto, os objectivos dela. */
const cartaoArea = (a: Area, aberta: boolean, resumo: string, direita: string, corpo: string) => `<div class="obj-cartao ${aberta ? 'on' : ''}">
  <button class="obj-cab" data-obj-area="${a}" aria-expanded="${aberta}"><span><b>${OBJ_AREAS.nome[a]}</b><small>${resumo}</small></span>${direita}<i aria-hidden="true"></i></button>
  ${aberta ? `<div class="obj-corpo">${corpo}</div>` : ''}</div>`;

/** Objectivos já fixados: confiança do dono e o andamento de cada área. */
function htmlObjDecididos(v: VistaObjectivos, sel: string): string {
  const d = v.decididos!, va = d.vArea, tot = va?.confianca.total ?? null;
  const cartoes = OBJ_AREAS.ordem.map((a) => {
    const ls = [...d.linhas.filter((l) => l.area === a && !l.sem), ...(va?.linhas ?? []).filter((l) => l.area === a)];
    if (!ls.length) return '';
    const feitos = ls.filter((l) => l.estado === 'cumprido').length, falh = ls.filter((l) => l.estado === 'falhado').length, pct = va?.confianca.porArea[a] ?? null;
    return cartaoArea(a, sel === a, `${feitos} de ${ls.length} cumpridos${falh ? ` · ${falh} ${falh === 1 ? 'falhado' : 'falhados'}` : ''}`,
      pct === null ? '' : `<span class="obj-mini"><i style="width:${pct}%;background:${corPct(pct)}"></i></span><b class="obj-pct">${pct}%</b>`,
      ls.map((l) => `<div class="obj-l"><span class="obj-b ${estadoCls(l.estado)}" title="${l.estado}"></span><span>${esc(l.objectivo)}</span><b>${esc(l.actual)}</b></div>`).join(''));
  }).join('');
  return dobra(`reu-obj-${v.epoca}`, `Objectivos da época ${v.epoca}`, `${tot !== null ? `<div class="obj-medidor"><div class="obj-anel" style="--v:${tot};--cor:${corPct(tot)}"><div>${tot}%</div></div><div><b>Confiança do dono ${tot >= OBJ_AREAS.confianca.alta ? 'alta' : tot >= OBJ_AREAS.confianca.estavel ? 'estável' : 'sob pressão'}</b><div class="rot">${d.modo === 'automatico' ? 'Ficaram os objectivos recomendados' : 'Fixados por ti'} a ${d.data}.</div></div></div>` : ''}
    <div class="obj-lista">${cartoes}</div>`, { classe: 'c s12 obj-area', resumo: tot === null ? 'Fixados' : `Confiança do dono ${tot >= OBJ_AREAS.confianca.alta ? 'alta' : tot >= OBJ_AREAS.confianca.estavel ? 'estável' : 'sob pressão'}`, chip: tot === null ? '' : `<b class="obj-pct" style="color:${corPct(tot)}">${tot}%</b>` });
}

/** Reunião de objectivos (só da época que se planeia, desde 27/12/2026). */
function htmlObjectivos(v: VistaObjectivos | null, ui: UiReunioes): string {
  if (!v) return '';
  const sel = ui.objArea ?? '';
  if (v.decididos) return htmlObjDecididos(v, sel);
  const a = v.aberta!;
  if (ui.objChave !== v.epoca || !ui.obj) { ui.obj = { ...a.proposta, prioridades: [...(a.proposta.prioridades ?? OBJ_AREAS.padrao)], extras: { ...(a.proposta.extras ?? {}) } }; ui.objChave = v.epoca; ui.objOrc = false; }
  const e = ui.obj, va = a.vArea ?? null, real = realDe(a, e), prio = e.prioridades ?? [...OBJ_AREAS.padrao], r = recomendar(a.base, e.liga, e.taca, e.continental);
  const campo = (rot: string, html: string, x: Realismo | null = null) => `<label class="obj-campo"><span>${rot}${x ? ` <em class="r-${x}">${REAL[x]}</em>` : ''}</span>${html}</label>`;
  const lista = (attr: string, ops: { v: string; t: string }[], valor: string, rec: string) => `<select ${attr}>${ops.map((o) => `<option value="${esc(o.v)}" ${o.v === valor ? 'selected' : ''}>${esc(o.t)}${o.v === rec ? ' (recomendado)' : ''}</option>`).join('')}</select>`;
  const extras = (ar: Area) => (va?.lista ?? []).filter((o) => o.area === ar).map((o) => { const k = e.extras?.[o.id] ?? o.escolha; return campo(o.nome, lista(`data-obj-extra="${esc(o.id)}"`, o.opcoes.map((x, j) => ({ v: String(j), t: x.rot })), String(k), String(o.rec)), o.opcoes[k]?.real ?? null); });
  const orc = (k: 'salarios' | 'transferencias', rot: string, max: number) => campo(rot, `<input type="number" inputmode="decimal" min="0" step="0.1" data-obj-num="${k}" value="${(e[k] / 1e6).toFixed(1)}"><small>recomendado ${fMi(r[k])} · máximo ${fMi(max)}</small>`);
  const nLiga = a.liga.find((o) => o.id === e.liga)?.nome ?? '', nInfra = (id: string) => a.infra.find((x) => x.id === id);
  const areas: Record<Area, { resumo: string; corpo: string[] }> = {
    nacional: { resumo: esc(nLiga), corpo: [campo('Liga', lista('data-obj-sel="liga"', a.liga.map((o) => ({ v: o.id, t: o.nome })), e.liga, a.recLiga), real.liga),
      ...(a.taca ? [campo(esc(a.taca.nome), lista('data-obj-sel="taca"', a.taca.opcoes.map((o) => ({ v: o.id, t: o.nome })), e.taca!, a.taca.rec), real.taca)] : [])] },
    continental: { resumo: a.cont ? esc(`${a.cont.nome}: ${(a.cont.opcoes.find((o) => o.id === e.continental)?.nome ?? '').toLowerCase()}`) : '',
      corpo: a.cont ? [campo(`${esc(a.cont.nome)}${a.cont.preEliminatoria ? ' (pré-eliminatória)' : ''}`, lista('data-obj-sel="cont"', a.cont.opcoes.map((o) => ({ v: o.id, t: o.nome })), e.continental!, a.cont.rec), real.cont)] : [] },
    financeiro: { resumo: `Salários ${fMi(e.salarios)} · transferências ${fMi(e.transferencias)}`, corpo: [orc('salarios', 'Orçamento salarial (M€)', r.salariosMax), orc('transferencias', 'Orçamento de transferências (M€)', r.transferenciasMax), ...extras('financeiro'),
      `<div class="rot">Contas para estes objectivos: facturar ${fMi(e.faturacao)}, vender ${Math.round(e.camisolas).toLocaleString('pt-PT')} camisolas e crescer ${String(e.socios).replace('.', ',')}% nos sócios.</div>`] },
    base: { resumo: `${(va?.lista ?? []).filter((o) => o.area === 'base').length} objectivos da formação`, corpo: extras('base') },
    infra: { resumo: esc(nInfra(e.infra)?.nome ?? 'Sem obra este ano'), corpo: [campo('Obra da época', lista('data-obj-sel="infra"', a.infra.map((x) => ({ v: x.id, t: x.id === 'nenhuma' ? x.nome : `${x.nome}: nível ${x.nivel + 1}, ${fMi(x.custo)}` })), e.infra, a.recInfra))] },
  };
  const cartoes = OBJ_AREAS.ordem.filter((ar) => areas[ar].corpo.length).map((ar) => {
    const i = AREAS.indexOf(ar), par = va?.pareceres[ar];
    return cartaoArea(ar, sel === ar, areas[ar].resumo, prioTag(prio[i] ?? 3), `${areas[ar].corpo.join('')}
      ${campo('Prioridade desta área', `<select data-obj-prio="${i}">${OBJ_AREAS.prioridade.map((n, k) => `<option value="${k + 1}" ${k + 1 === (prio[i] ?? 3) ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
      ${par ? `<div class="obj-parecer">${par.quem ? av(par.quem, 34) : ''}<p><b>${esc(par.quem?.nome ?? par.cargo)}</b>: “${esc(par.texto)}”</p></div>` : ''}`);
  }).join('');
  return `<section class="c s12 obj-area obj-reuniao"><h2>Reunião de objectivos ${esc(v.epoca)}</h2>
    <p class="obj-intro">Lugar esperado na liga: <b>${a.esperada}.º de ${a.n}</b>. Já estão marcados os objectivos que a equipa recomenda; muda o que quiseres até ${a.prazo}.</p>
    <div class="obj-lista">${cartoes}</div>
    <div class="obj-reservas" data-obj-pareceres>${htmlReservas(v, e)}</div>
    <div class="reu-accoes"><button class="btn" data-obj-repor="1">Repor recomendados</button><button class="btn prim" data-obj-aprovar="1">Aprovar objectivos</button></div></section>`;
}

/** Planeamento de Mercado (30 de Junho): as posições e perfis que faltam, por prioridade, e a abordagem de mercado. */
function htmlPlaneamento(v: VistaPlaneamento | null | undefined, ui: UiReunioes): string {
  if (!v) return '';
  const chave = `${v.epoca}:${v.data}`;
  if (v.aberto && ui.pmChave !== chave) { ui.pmFoco = v.recomendado; ui.pmChave = chave; }
  const foco = v.aberto ? ui.pmFoco ?? v.recomendado : v.foco;
  const pos = v.posicoes.map((q) => {
    const idade = idadeFoco(foco, q.idade), jovem = foco === 'jovens' || (foco !== 'veteranos' && q.perfil === 'jovem');
    return `<div class="pm-pos"><div><b>${esc(q.nome)}</b><div>${esc(q.porque)}</div><div class="rot">Perfil: ${jovem ? 'jovem com margem de progressão' : 'rendimento imediato'}, ${idade[0]}–${idade[1]} anos</div></div>${prioTag(q.prioridade)}</div>`;
  }).join('');
  const focos = v.aberto ? `<div class="pm-focos" role="radiogroup" aria-label="Abordagem de mercado">${FOCOS.map((f) => `<button class="pm-foco ${f === foco ? 'on' : ''}" role="radio" aria-checked="${f === foco}" data-pm-foco="${f}"><b>${NOME_FOCO[f]}</b><small>${TEXTO_FOCO[f]}</small>${f === v.recomendado ? '<em>Recomendada</em>' : ''}</button>`).join('')}</div>
    <div class="obj-parecer">${v.recrutamento ? av(v.recrutamento, 34) : ''}<p><b>${esc(v.recrutamento?.nome ?? 'Recrutamento')}</b>: “Recomendo ${NOME_FOCO[v.recomendado].toLowerCase()}. ${esc(v.recPorque)}”</p></div>`
    : foco ? `<div class="pm-focos"><div class="pm-foco on"><b>${NOME_FOCO[foco]}</b><small>${TEXTO_FOCO[foco]}</small></div></div>` : '';
  return dobra(`reu-pm-${chave}-${v.aberto ? 1 : 0}`, `Planeamento de mercado ${v.epoca}`, `<p class="obj-intro">${v.aberto ? `Sem decisão até ${v.prazo}, fica a recomendação do chefe de recrutamento.` : `${v.modo === 'automatico' ? 'Ficou a recomendação do chefe' : 'Aprovado por ti'} a ${v.data}.`}</p>
    <h3>O que falta no plantel</h3><div class="pm-lista">${pos || '<div class="rot">Sem posições a precisar de reforço: ficamos atentos a oportunidades.</div>'}</div>
    <h3>Abordagem de mercado</h3>${focos}
    ${v.aberto ? '<div class="reu-accoes"><button class="btn prim" data-pm-aprovar="1">Aprovar o plano</button></div>' : ''}`, { classe: 'c s12 pm obj-area', aberta: v.aberto, resumo: `${v.posicoes.length} ${v.posicoes.length === 1 ? 'posição' : 'posições'} a reforçar${foco ? ` · ${NOME_FOCO[foco].toLowerCase()}` : ''}`, chip: v.aberto ? '<span class="chip aviso">por aprovar</span>' : '' });
}

const RESPOSTA: Record<string, string> = { prometer: 'Prometeste mais minutos', paciencia: 'Pediste paciência', ignorar: 'Ignorado', aceitar: 'Aceite', recusar: 'Recusado', conceder: 'Folga dada', propor: 'Bónus proposto' };

/** Barra de satisfação do capitão (0–100). */
const barra = (s: number) => `<div class="ped-barra" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s}" aria-label="Satisfação do capitão"><i style="width:${s}%;background:${s >= BONUS.aceita ? 'var(--bom, #2e9d5b)' : s >= 40 ? 'var(--aviso, #d99a1e)' : 'var(--mau, #c8453a)'}"></i><span>${s}%</span></div>`;

function htmlPedido(p: PedidoVista): string {
  if (p.estado !== 'aberto') {
    const b = p.bonus && p.resposta === 'propor' ? p.bonus : null;
    return `<div class="reu-accoes"><span class="chip ${p.resposta === 'ignorar' || p.resposta === 'recusar' ? 'mau' : 'bom'}"><span class="pt"></span>${RESPOSTA[p.resposta ?? ''] ?? ''}${p.estado === 'expirado' ? ' (sem resposta a tempo)' : ''}</span>
      ${b ? `<span class="rot">${fE(b.x ?? 0)} por titular · ${fE(b.y ?? 0)} por reserva · ${(b.satisfacao ?? 0) >= BONUS.aceita ? 'o capitão aceitou' : 'o capitão achou pouco'}</span>${barra(b.satisfacao ?? 0)}` : ''}</div>`;
  }
  if (p.bonus) {
    const b = p.bonus, s = satisfacaoBonus(b.ex, b.ey, b.ex, b.ey);
    return `<div class="ped-bonus" data-ped="${p.id}" data-ex="${b.ex}" data-ey="${b.ey}" data-max="${b.maximo}" data-res="${b.reservas}">
      <label>Por titular (€)<input type="number" min="0" step="100" data-ped-x="${p.id}" value="${b.ex}"></label>
      <label>Por reserva (€)<input type="number" min="0" step="100" data-ped-y="${p.id}" value="${b.ey}"></label>
      <div class="rot">Satisfação do capitão</div>${barra(s)}
      <div class="rot" data-ped-total="${p.id}">${totalBonus(b.ex, b.ey, b.reservas, b.maximo)}</div>
      <div class="reu-accoes"><button class="btn prim" data-ped-bonus="${p.id}">Propor bónus</button><button class="btn" data-ped-resp="${p.id}:recusar">Recusar</button><span class="rot">Responde até ${p.prazo}.</span></div></div>`;
  }
  return `<div class="reu-accoes">${p.opcoes.map((o, i) => `<button class="btn ${i === 0 ? 'prim' : ''}" data-ped-resp="${p.id}:${o.id}">${esc(o.rotulo)}</button>`).join('')}<span class="rot">Responde até ${p.prazo}; sem resposta conta como ignorado.</span></div>`;
}

const totalBonus = (x: number, y: number, res: number, max: number) => {
  const t = 11 * x + res * y;
  return `Custo máximo se ganharmos: <b class="${t > max ? 'mau-t' : ''}">${fE(t)}</b> (11 titulares + ${res} reservas) · o clube pode gastar até ${fE(max)}`;
};

/** Barra e custo ao vivo enquanto o presidente escreve os valores do bónus. */
export function entradaReunioes(t: HTMLInputElement): boolean {
  if (entradaBilhetes(t)) return true;
  const dd = t.dataset;
  const k = t.dataset.objNum as keyof EscolhaObjectivos | undefined;
  if (k) {
    const U = X.UI.reunioes, v = reu()?.objectivos;
    if (!U.obj || !v?.aberta) return true;
    const n = Number(t.value) || 0;
    (U.obj as unknown as Record<string, number>)[k] = Math.round(n * 1e6);
    U.objOrc = true;
    const box = t.closest('section')?.querySelector<HTMLElement>('[data-obj-pareceres]');
    if (box) box.innerHTML = htmlReservas(v, U.obj);
    return true;
  }
  if (t.dataset.pedX === undefined && t.dataset.pedY === undefined) return false;
  const box = t.closest<HTMLElement>('.ped-bonus');
  if (!box) return true;
  const x = Number(box.querySelector<HTMLInputElement>('[data-ped-x]')!.value) || 0, y = Number(box.querySelector<HTMLInputElement>('[data-ped-y]')!.value) || 0;
  const d = box.dataset, s = satisfacaoBonus(x, y, Number(d.ex), Number(d.ey));
  const b = box.querySelector<HTMLElement>('.ped-barra');
  if (b) b.outerHTML = barra(s);
  const tot = box.querySelector<HTMLElement>('[data-ped-total]');
  if (tot) tot.innerHTML = totalBonus(x, y, Number(d.res), Number(d.max));
  return true;
}

/** Um jovem nosso prestes a ser abordado por outro clube: as duas saídas, com o que cada uma dá. */
export function htmlAbordagem(a: VistaAbordagem): string {
  const op = (d: 'contrato' | 'deixar', rot: string, l1: string, l2: string) => `<button class="abo-op ${a.conselho === d ? 'on' : ''}" data-abordar="${a.id}:${d}"><b>${rot}</b><span>${l1}</span><small>${l2}</small>${a.conselho === d ? '<i>Aconselhado</i>' : ''}</button>`;
  return `<div class="abo">${op('contrato', 'Oferecer contrato', a.contrato, `${esc(a.nome.split(' ').at(-1) ?? a.nome)} ${a.resposta}`)}${op('deixar', 'Deixar ir', `${a.compensacao} de compensação`, a.sai.charAt(0).toUpperCase() + a.sai.slice(1))}</div>`;
}

/** O nosso treinador cobiçado por outro clube, ou a pedir para sair: o que se pode fazer e o que custa. */
export function htmlTreinador(a: VistaAbordagemTreinador): string {
  const op = (d: 'contrato' | 'deixar' | 'esperar', rot: string, l1: string, l2: string) => `<button class="abo-op" data-treinador-sai="${a.id}:${d}"><b>${rot}</b><span>${esc(l1)}</span><small>${esc(l2)}</small></button>`;
  return `<div class="abo">${op('contrato', a.clube ? 'Melhorar o contrato' : 'Convencê-lo com novo contrato', a.contrato, `${a.nome} ${a.resposta}`)}${a.clube ? op('deixar', 'Deixar sair', `Recebemos ${a.clausula}`, `Vai já para o ${a.clube}`) : op('deixar', 'Libertá-lo', 'Mútuo acordo, sem custos', 'Sai já')}${
    a.clube ? op('esperar', 'Deixar que decida ele', `Cláusula de ${a.clausula}`, a.fica) : op('esperar', 'Exigir a cláusula', `Só sai por ${a.clausula}`, 'Fica contrariado até alguém a pagar')}</div>`;
}

/** Resumo do exercício: o saldo, o que correu bem e mal, o que não se repete e o que foi para impostos; o botão abre o Balanço final. */
export function htmlContas(r: ResumoFinanceiro): string {
  const v = (x: number, sinal = false) => `<b class="num ${x < 0 ? 'mau' : sinal ? 'bom' : ''}">${x < 0 ? '−' : sinal && x > 0 ? '+' : ''}${fMi(Math.abs(x))}</b>`, linha = (n: string, x: string) => `<div class="linha-kv"><span>${n}</span>${x}</div>`;
  const pontos = (t: string, cls: string, xs: string[], vazio: string) => `<section class="${cls}"><h4>${t}</h4>${xs.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="rot">${vazio}</p>`}</section>`;
  return `<div class="cts"><div class="cts-par">${pontos('Pontos fortes', 'bom', r.fortes, 'Nenhum a destacar.')}${pontos('Pontos fracos', 'mau', r.fracos, 'Nada que preocupe.')}</div>
    <section><h4>Receitas extraordinárias</h4>${r.extra.length ? r.extra.map((x) => linha(esc(x.nome), v(x.valor))).join('') + (r.extra.length > 1 ? linha('Total', v(r.extraTotal)) : '') : '<p class="rot">Não houve: tudo o que entrou é receita normal do clube.</p>'}${r.fora > 0 ? linha('Capital dos accionistas <small class="muted">(não conta para o lucro)</small>', v(r.fora)) : ''}</section>
    <section><h4>Saldo final</h4>${linha('Resultado antes de impostos', v(r.antesImpostos))}${linha('Impostos pagos', v(r.impostos))}${linha('Resultado final', v(r.resultado, true))}${r.caixa === null ? '' : linha('Dinheiro em caixa', v(r.caixa))}${r.divida === null ? '' : linha('Dívida total', v(r.divida))}</section>
    <p>${esc(r.conselho)}</p><div class="reu-accoes"><button class="btn prim" data-ver-balanco="${esc(r.epoca)}">Abrir o Balanço final</button></div></div>`;
}

function htmlMensagem(m: MensagemVista, v: VistaReunioes): string {
  const quem = m.autor === 'jogador' ? m.quem : m.autor === 'treinador' ? v.treinador : m.autor === 'recrutamento' ? v.recrutamento : m.autor === 'adjunto' ? v.adjunto : m.autor === 'comercial' ? v.comercial : m.autor === 'juvenil' ? v.juvenil : m.autor === 'director' ? v.director : m.autor === 'financeiro' ? v.financeiro : null;
  const cab = m.autor === 'reuniao' ? `<div class="reu-duo">${av(v.treinador, 34)}${av(v.recrutamento, 34)}</div>` : av(quem, 38);
  const grupos = [...new Set(m.jogadores.map((x) => x.grupo))];
  const jog = grupos.map((g) => `${g ? `<div class="rot" style="margin-top:8px"><b>${esc(g)}</b></div>` : ''}${m.jogadores.filter((x) => x.grupo === g).map((x) => `<div class="linha-kv clic" data-jogador="${x.id}"><span><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade} anos${x.estimado !== null ? ` · ${x.rotulo} ${x.estimado}` : ''}</span><div class="rot">${esc(x.texto)}</div></span></div>`).join('')}`).join('');
  const onze = m.onze ? `<div class="reu-onze"><b>${esc(m.formacao ?? '')}</b> ${m.onze.map((x) => `<span class="clic" data-jogador="${x.id}">${x.pos} ${esc(x.nome)}</span>`).join(' · ')}</div>` : '';
  const prep = m.prep ? `<div class="imp-prep"><b class="rot">Preparação da semana</b>${m.prep.map(([f, x]) => `<div class="imp-f"><span>${esc(f)}</span><span class="imp-p" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x}" aria-label="${esc(f)}"><i style="width:${x}%" class="${x >= 65 ? 'bom' : x <= 35 ? 'mau' : 'neutro'}"></i></span><b>${x}</b></div>`).join('')}</div>` : '';
  const acc = m.tipo === 'antevisao' && m === v.mensagens.find((x) => x.tipo === 'antevisao') ? `<div class="reu-accoes"><button class="btn prim" data-reu-aceitar="1">Aceitar o plano do treinador</button><button class="btn" data-reu-alterar="1">Alterar na Táctica</button>${v.sugestaoPendente ? '<span class="rot">Tens uma sugestão enviada: aceitar retira-a.</span>' : ''}</div>` : '';
  const sel = m.tipo === 'convocatoria' ? `<div class="reu-accoes"><button class="btn prim" data-ir="selecoes">Ver as convocatórias de todas as selecções</button></div>`
    : m.tipo === 'caixa' ? `<div class="reu-accoes"><button class="btn prim" data-ir="financas">Ver os próximos pagamentos</button></div>`
    : m.tipo === 'camisolas' ? `<div class="reu-accoes"><button class="btn prim" data-ir="financas">Ver as vendas em Finanças</button></div>`
    : m.tipo === 'emprestados' ? `<div class="reu-accoes"><button class="btn prim" data-ir="emprestados">Ver os emprestados no Plantel</button></div>`
    : m.tipo === 'contrato' && m.quem ? `<div class="reu-accoes"><button class="btn prim" data-negociar="${m.quem.id}:renovacao">Propor renovação</button><button class="btn" data-jogador="${m.quem.id}">Ver a ficha</button></div>`
    : m.tipo === 'opcao' && m.quem ? `<div class="reu-accoes"><button class="btn prim" data-negociar="${m.quem.id}:opcao">Exercer a opção</button><button class="btn" data-jogador="${m.quem.id}">Ver a ficha</button></div>`
    : m.tipo === 'equipa' ? `<div class="reu-accoes"><button class="btn prim" data-ir="staff">Responder no Staff</button></div>`
    : m.tipo === 'director' && v.director ? `<div class="reu-accoes"><button class="btn prim" data-membro-staff="dd:${esc(v.director.id)}">Abrir o trabalho do director</button></div>`
    : m.contas ? htmlContas(m.contas)
    : m.abord ? htmlAbordagem(m.abord)
    : m.trein ? htmlTreinador(m.trein)
    : m.abordRes ? `<p class="abo-res">${esc(m.abordRes)}</p>`
    : m.cand ? htmlCandidatura(m.cand)
    : m.bil ? htmlBilhetes(m.bil)
    : m.bilRes ? htmlResultado(m.bilRes)
    : m.patroc?.length ? m.patroc.map((p) => `<div class="reu-patroc"><b>${esc(p.nome)}</b>${p.opcoes.map((o, k) => `<div class="reu-accoes"><button class="btn ${k === p.escolha ? 'prim' : ''}" data-patroc="${p.tipo}:${k}" aria-pressed="${k === p.escolha}">${k === p.escolha ? '✓ ' : ''}${esc(o.nome)}${k === p.recomendada ? ' ★' : ''}</button><span class="rot">${(o.valor / 1e6).toFixed(1).replace('.', ',')} M€/ano · ${o.anos} épocas${o.texto ? ` · ${esc(o.texto)}` : ''}</span></div>`).join('')}</div>`).join('') : '';
  const pes = `<footer class="reu-pes">${m.quem ? `<button class="btn mini" data-jogador="${m.quem.id}">Ficha de ${esc(m.quem.nome)}</button>` : ''}<button class="btn mini" data-reu-arq="${m.id}">${m.arquivada ? 'Desarquivar' : 'Arquivar'}</button><button class="btn mini" data-reu-del="${m.id}">Eliminar</button></footer>`;
  const [primeira = '', ...outras] = m.linhas, responder = precisaResposta(m, v);
  const de = m.autor === 'jogador' ? (m.quem ? `${m.quem.nome}${m.quem.capitao ? ' (capitão)' : ''}` : 'Balneário') : AUTOR[m.autor];
  // Fechada: quem escreve, o assunto e o começo do texto. Aberta: a mensagem inteira e o que se pode fazer.
  return dobra(`msg-${m.id}`, m.titulo, `<div class="reu-txt"><div class="rot">${esc(de)} · ${m.data}</div>${primeira ? `<p class="reu-1">${esc(primeira)}</p>` : ''}${outras.map((l) => `<p>${esc(l)}</p>`).join('')}</div>${onze}${prep}${jog}${acc}${sel}${m.pedido ? htmlPedido(m.pedido) : ''}${pes}`, {
    classe: `reu-msg ${m.nova ? 'nova' : ''} ${responder ? 'pendente' : ''}`, antes: `<span class="reu-de">${cab}</span>`, resumo: primeira || `${m.jogadores.length} ${m.jogadores.length === 1 ? 'jogador' : 'jogadores'}`,
    chip: responder ? '<span class="chip aviso">responder</span>' : `<span class="reu-data">${m.nova ? '<i aria-label="Nova"></i>' : ''}${m.data.replace(/^\D+ /, '')}</span>` });
}

const AUTOR: Record<Exclude<MensagemVista['autor'], 'jogador'>, string> = { treinador: 'Treinador', recrutamento: 'Chefe de recrutamento', reuniao: 'Reunião', adjunto: 'Treinador adjunto', comercial: 'Direcção comercial', juvenil: 'Formação', director: 'Director desportivo', financeiro: 'Director financeiro' };

/** Mensagens que esperam por uma decisão do presidente. */
const precisaResposta = (m: MensagemVista, v: VistaReunioes): boolean => m.pedido?.estado === 'aberto' || !!m.abord || !!m.trein || !!m.patroc?.length || !!(m.cand && !m.cand.fechada && !m.cand.escolha) || !!(m.bil && !m.bil.evolucao)
  || (m.tipo === 'opcao' && m.ha <= 1 && !!m.quem && v.mensagens.find((x) => x.tipo === 'opcao' && x.quem?.id === m.quem!.id) === m);

/** Mensagens mostradas de cada vez. */
const PAGINA = 12;

export function htmlReunioes(v: VistaReunioes, ui: UiReunioes): string {
  const ms = visiveis(v, ui), nArq = v.mensagens.filter((m) => m.arquivada).length, novas = v.mensagens.filter((m) => m.nova && !m.arquivada).length;
  const f = (k: UiReunioes['filtro'], t: string) => `<button class="${ui.filtro === k ? 'on' : ''}" data-reu-filtro="${k}" aria-pressed="${ui.filtro === k}">${t}</button>`;
  const arq = ui.filtro === 'arquivadas', decidir = arq ? [] : ms.filter((m) => precisaResposta(m, v)), resto = ms.filter((m) => !decidir.includes(m)), n = ui.nMsg ?? PAGINA, mostra = resto.slice(0, n);
  const grupo = (t: string, xs: MensagemVista[]) => (xs.length ? `<div class="reu-grupo">${t}</div>${xs.map((m) => htmlMensagem(m, v)).join('')}` : '');
  const lista = arq ? grupo('Arquivadas', mostra) : grupo('À espera da tua resposta', decidir) + grupo('Hoje', mostra.filter((m) => m.ha <= 0)) + grupo('Últimos 7 dias', mostra.filter((m) => m.ha > 0 && m.ha <= 7)) + grupo('Mais antigas', mostra.filter((m) => m.ha > 7));
  return `<div class="topo"><h1>Reuniões</h1><span class="sub">${novas ? `${novas} ${novas === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'Treinador e recrutamento'}</span></div>
  <div class="grelha">${htmlObjectivos(v.objectivos, ui)}${htmlPlaneamento(v.planeamento, ui)}${htmlPre(v.pre, ui)}
    <section class="c s12 reu-caixa"><header><h2>Mensagens</h2>${ms.length > 1 ? botoesDobras('msg-') : ''}</header>
    <div class="reu-filtros seg">${f('todas', 'Todas')}${f('treinador', 'Treinador')}${f('recrutamento', 'Recrutamento')}${f('balneario', `Balneário${v.mensagens.some((m) => m.pedido?.estado === 'aberto') ? ' •' : ''}`)}${f('arquivadas', `Arquivadas${nArq ? ` ${nArq}` : ''}`)}</div>
    ${ms.length ? lista : `<p class="reu-vazio">${arq ? 'Sem mensagens arquivadas. São eliminadas 45 dias depois de arquivadas.' : 'Sem mensagens. Chegam com os jogos, no início de cada mês e quando abre a janela.'}</p>`}
    ${resto.length > n ? `<button class="btn reu-mais" data-reu-mais="${n + PAGINA}">Mostrar mais ${Math.min(PAGINA, resto.length - n)}</button>` : ''}
    ${ms.length ? `<footer class="reu-pes">${arq ? '<button class="btn mini" data-reu-del-todas="1">Eliminar todas as arquivadas</button>' : '<button class="btn mini" data-reu-arq-todas="1">Arquivar todas estas</button>'}</footer>` : ''}</section>
  </div>`;
}

/** Prompt 28: botões da candidatura às finais UEFA (esta final / qualquer / não / adiar). */
function htmlCandidatura(c: NonNullable<MensagemVista['cand']>): string {
  const b = (esc_: string, rot: string, on: boolean, dis = false) => `<button class="btn ${on ? 'prim' : ''}" data-fincand="${esc_}" aria-pressed="${on}" ${dis || c.fechada ? 'disabled' : ''}>${on ? '✓ ' : ''}${esc(rot)}</button>`;
  const e = c.escolha;
  return `<div class="reu-patroc">${c.opcoes.map((o) => `<div class="reu-accoes">${b(`${c.concurso}:esta:${o.comp}:${o.ano}`, `Candidatar à ${o.nome}`, false, !o.elegivel)}${o.falta ? `<span class="rot">${esc(o.falta)}</span>` : ''}</div>`).join('')}
    <div class="reu-accoes">${b(`${c.concurso}:qualquer`, 'Qualquer final', e === 'qualquer')}${b(`${c.concurso}:nao`, 'Não candidatar', e === 'nao')}${b(`${c.concurso}:adiar`, 'Adiar a decisão', e === 'adiar')}</div>
    ${e === 'esta' ? '<div class="rot">✓ Candidatura a uma final escolhida.</div>' : ''}${c.fechada ? '<div class="rot">Os dossiers já fecharam.</div>' : ''}</div>`;
}

/** Mensagens do filtro: as arquivadas só no separador próprio (à mão, com mais de 3 semanas ou as da pré-temporada desde 1 de Agosto). */
function visiveis(v: VistaReunioes, ui: UiReunioes): MensagemVista[] {
  if (ui.filtro === 'arquivadas') return v.mensagens.filter((m) => m.arquivada);
  // Pedidos do balneário por responder nunca vão para o arquivo automático.
  if (ui.filtro === 'balneario') return v.mensagens.filter((m) => m.tipo === 'balneario' && (!m.arquivada || m.pedido?.estado === 'aberto'));
  const fq = lerFreqFinais();
  return v.mensagens.filter((m) => mostrarFinais(m.fin, fq) && (!m.arquivada || m.pedido?.estado === 'aberto') && (ui.filtro === 'todas' || (ui.filtro === 'treinador' ? m.autor !== 'recrutamento' && m.autor !== 'financeiro' : m.autor !== 'financeiro' && m.autor !== 'treinador' && m.autor !== 'adjunto' && m.autor !== 'comercial' && m.autor !== 'juvenil')));
}

const reu = () => (X.UI.vista?.ecra === 'reunioes' ? X.UI.vista.dados : null);

export async function eventoReunioes(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI.reunioes, v = reu();
  if (d.fincand) {
    const [concurso, escolha, comp, ano] = d.fincand.split(':');
    if (await X.comando({ tipo: 'candidaturaFinal', concurso: Number(concurso), escolha: escolha as 'esta' | 'qualquer' | 'nao' | 'adiar', ...(comp ? { comp: comp as 'UCL' | 'UEL' | 'UECL' | 'UESC', ano: Number(ano) } : {}) })) void X.carregarVista();
    return true;
  }
  if (d.bilp || d.bilok) return eventoBilhetes(d, X.comando, X.carregarVista);
  if (d.patroc) {
    const [contrato, k] = d.patroc.split(':');
    if (await X.comando({ tipo: 'patrocinio', contrato: contrato as 'principal' | 'secundarios' | 'equipamento', opcao: Number(k) })) void X.carregarVista();
    return true;
  }
  if (d.reuMais) { U.nMsg = Number(d.reuMais); X.desenharVista(alvo); return true; }
  if (d.reuFiltro) { U.filtro = d.reuFiltro as UiReunioes['filtro']; U.nMsg = undefined; X.desenharVista(alvo); return true; }
  if (d.reuAlterar) { X.irTactica(); return true; }
  // 18/12/2026: respostas aos pedidos do balneário.
  if (d.pedResp) {
    const [id, accao] = d.pedResp.split(':');
    if (await X.comando({ tipo: 'responderPedido', pedido: Number(id), accao })) void X.carregarVista();
    return true;
  }
  if (d.verBalanco) { Object.assign(UI_ESCRITORIO, { balanco: d.verBalanco, tab: 'geral', ir: true }); X.irPara('escritorio'); return true; }
  if (d.abordar) {
    const [id, decisao] = d.abordar.split(':');
    if (await X.comando({ tipo: 'jovemAbordagem', id: Number(id), decisao: decisao === 'contrato' ? 'contrato' : 'deixar' })) void X.carregarVista();
    return true;
  }
  if (d.treinadorSai) {
    const [id, decisao] = d.treinadorSai.split(':');
    if (await X.comando({ tipo: 'treinadorAbordagem', id: Number(id), decisao: decisao === 'contrato' || decisao === 'deixar' ? decisao : 'esperar' })) void X.carregarVista();
    return true;
  }
  if (d.pedBonus) {
    const box = el.closest<HTMLElement>('.ped-bonus');
    const x = Number(box?.querySelector<HTMLInputElement>('[data-ped-x]')?.value) || 0, y = Number(box?.querySelector<HTMLInputElement>('[data-ped-y]')?.value) || 0;
    if (await X.comando({ tipo: 'responderPedido', pedido: Number(d.pedBonus), accao: 'propor', x, y })) void X.carregarVista();
    return true;
  }
  if (d.reuArq || d.reuDel || d.reuArqTodas || d.reuDelTodas) {
    if (!v) return true;
    const m = v.mensagens.find((x) => String(x.id) === (d.reuArq ?? d.reuDel));
    const ids = d.reuArqTodas || d.reuDelTodas ? visiveis(v, U).map((x) => x.id) : m ? [m.id] : [];
    const accao = d.reuDel || d.reuDelTodas ? 'eliminar' : m?.arquivada ? 'desarquivar' : 'arquivar';
    if (d.reuDelTodas && !confirm(`Eliminar ${ids.length} mensagens arquivadas?`)) return true;
    if (ids.length && await X.comando({ tipo: 'mensagens', ids, accao })) void X.carregarVista();
    return true;
  }
  if (d.objArea) { U.objArea = U.objArea === d.objArea ? '' : d.objArea; X.desenharVista(alvo); return true; }
  if (d.pmFoco) { U.pmFoco = d.pmFoco as FocoMercado; X.desenharVista(alvo); return true; }
  if (d.pmAprovar) {
    if (await X.comando({ tipo: 'planeamento', escolha: { foco: U.pmFoco ?? v?.planeamento?.recomendado } })) { U.pmChave = ''; void X.carregarVista(); }
    return true;
  }
  if (d.objRepor) { U.obj = null; X.desenharVista(alvo); return true; }
  if (d.objAprovar) {
    if (U.obj && await X.comando({ tipo: 'objectivos', escolha: { ...U.obj } })) { U.obj = null; U.objChave = ''; void X.carregarVista(); }
    return true;
  }
  if (d.reuAceitar) {
    if (v?.sugestaoPendente) { if (await X.comando({ tipo: 'cancelarSugestao' })) void X.carregarVista(); }
    else alert('O treinador segue o plano dele no próximo jogo.');
    return true;
  }
  if (!v || !U.rasc) return d.preTirar !== undefined || !!d.preMais || !!d.preRepor || !!d.preAprovar;
  if (d.preTirar !== undefined) { U.rasc.splice(Number(d.preTirar), 1); X.desenharVista(alvo); return true; }
  if (d.preMais) {
    const rs = U.rasc, livre = v.pre.datas.find((x) => !rs.some((r) => r.dia === x.dia));
    const k = v.pre.candidatos.flatMap((g) => g.clubes).find((c) => !U.rasc!.some((r) => r.adversario === c.id));
    if (livre && k) { U.rasc.push({ adversario: k.id, nome: k.nome, dia: livre.dia, local: 'casa', razao: '' }); U.rasc.sort((a, b) => a.dia - b.dia); }
    X.desenharVista(alvo); return true;
  }
  if (d.preRepor) {
    const nome = (id: string) => v.pre.candidatos.flatMap((g) => g.clubes).find((c) => c.id === id)?.nome ?? v.pre.amigaveis.find((a) => a.adversario === id)?.nome ?? id;
    U.rasc = v.pre.proposta.map((p) => ({ ...p, nome: nome(p.adversario), razao: '' }));
    X.desenharVista(alvo); return true;
  }
  if (d.preAprovar) {
    if (await X.comando({ tipo: 'planoPretemporada', amigaveis: U.rasc.map((r) => ({ adversario: r.adversario, dia: r.dia, local: r.local })) })) { U.rasc = null; U.chave = ''; void X.carregarVista(); }
    return true;
  }
  return false;
}

export function mudancaReunioes(t: HTMLElement, alvo: HTMLElement): boolean {
  if (!(t instanceof HTMLSelectElement)) return false;
  const U = X.UI.reunioes, v = reu();
  const d = t.dataset;
  if (d.objSel) {
    if (!U.obj) return true;
    const campo = d.objSel === 'cont' ? 'continental' : d.objSel;
    (U.obj as unknown as Record<string, string>)[campo] = t.value;
    // As contas acompanham a ambição; os orçamentos também, se ainda não foram mexidos à mão.
    const a = v?.objectivos?.aberta, r = a && recomendar(a.base, U.obj.liga, U.obj.taca, U.obj.continental);
    if (r) Object.assign(U.obj, { faturacao: r.faturacao, camisolas: r.camisolas, socios: r.socios }, U.objOrc ? {} : { salarios: r.salarios, transferencias: r.transferencias });
    X.desenharVista(alvo);
    return true;
  }
  if (d.objPrio !== undefined || d.objExtra !== undefined) {
    if (!U.obj) return true;
    if (d.objPrio !== undefined) (U.obj.prioridades ??= [...OBJ_AREAS.padrao])[Number(d.objPrio)] = Number(t.value);
    else (U.obj.extras ??= {})[d.objExtra!] = Number(t.value);
    X.desenharVista(alvo);
    return true;
  }
  if (!U.rasc || !v || (d.preDia === undefined && d.preAdv === undefined && d.preLocal === undefined)) return false;
  const i = Number(d.preDia ?? d.preAdv ?? d.preLocal), r = U.rasc[i];
  if (!r) return true;
  if (d.preDia !== undefined) { r.dia = Number(t.value); U.rasc.sort((a, b) => a.dia - b.dia); }
  else if (d.preAdv !== undefined) { r.adversario = t.value; r.nome = t.selectedOptions[0]?.textContent?.replace(/ \(.*$/, '') ?? t.value; r.razao = ''; }
  else r.local = t.value as LocalA;
  X.desenharVista(alvo);
  return true;
}
