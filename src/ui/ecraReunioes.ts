// Ecrã "Reuniões" (14/12/2026): a reunião de pré-temporada com o treinador (e o chefe de recrutamento) e as mensagens
// do gabinete (antevisões, análises, pedidos, alvos, jovens, alertas).
import { lerFreqFinais, mostrarFinais } from '../competicoes/finaisUefa/frequencia.ts';
import type { Comando, Vista } from '../jogo/sessao.ts';
import type { VistaReunioes, PessoaVista, MensagemVista, VistaPretemporada, PedidoVista, VistaObjectivos } from '../jogo/vistaGabinete.ts';
import { pareceres, recomendar, type EscolhaObjectivos, type Realismo } from '../gabinete/objectivosCalc.ts';
import { PRETEMPORADA as P } from '../config/pretemporada.ts';
import { esc, fE } from './ecras.ts';
import { satisfacaoBonus, BONUS } from '../config/balneario.ts';
import { AREAS, OBJ_AREAS, type Area, type HorizonteObj } from '../config/objectivosAreas.ts';
import type { LinhaAvaliacao } from '../gabinete/objectivos.ts';
import type { LinhaArea } from '../gabinete/objectivosAreas.ts';
import type { EscolhaPlaneamento } from '../gabinete/planeamento.ts';
import { POSICOES, NOME_POSICAO } from '../config/papeis.ts';
import type { VistaPlaneamento } from '../jogo/vistaGabinete.ts';

type LocalA = 'casa' | 'fora' | 'neutro';
interface LinhaRasc { adversario: string; nome: string; dia: number; local: LocalA; razao: string }
export interface UiReunioes { rasc: LinhaRasc[] | null; chave: string; filtro: 'todas' | 'treinador' | 'recrutamento' | 'balneario' | 'arquivadas'; obj: EscolhaObjectivos | null; objChave: string;
  /** Objectivos por áreas (24/12/2026): área e horizonte abertos; época cuja cena de abertura já passou. */
  objArea?: string; objAba?: HorizonteObj; objCena?: string;
  /** Planeamento de Mercado: a escolha em curso (posições e vendas aprovadas). */
  pm?: EscolhaPlaneamento | null; pmChave?: string; pmNova?: string }
export const uiReunioesInicial = (): UiReunioes => ({ rasc: null, chave: '', filtro: 'todas', obj: null, objChave: '', objArea: 'resumo', objAba: 'curto', objCena: '' });

interface Ctx { UI: { vista: Vista | null; reunioes: UiReunioes }; comando: (c: Comando) => Promise<boolean>; carregarVista: () => Promise<void>; desenharVista: (alvo: HTMLElement) => void; irTactica: () => void }
let X: Ctx;
export function ligarReunioes(c: Ctx) { X = c; }
export const SELECTOR_REU = ['ped-resp', 'ped-bonus', 'pre-tirar', 'pre-mais', 'pre-repor', 'pre-aprovar', 'reu-filtro', 'reu-aceitar', 'reu-alterar', 'reu-arq', 'reu-del', 'reu-arq-todas', 'reu-del-todas', 'obj-repor', 'obj-aprovar', 'obj-entrar', 'obj-area', 'obj-aba', 'obj-prio', 'obj-extra', 'pm-pos', 'pm-venda', 'pm-add', 'pm-aprovar', 'patroc', 'fincand'].map((k) => `[data-${k}]`).join(',');

const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const av = (p: PessoaVista | null, t = 44) => !p ? '' : p.foto ? `<img class="avatar" src="${p.foto}" alt="" style="width:${t}px;height:${t}px;object-fit:cover">`
  : p.rosto ? `<span class="rosto rosto-staff" style="width:${t}px;height:${Math.round(t * 1.2)}px">${p.rosto}</span>` : `<span class="avatar avatar-ini" style="width:${t}px;height:${t}px;font-size:${Math.round(t * 0.4)}px">${iniciais(p.nome)}</span>`;
const pessoa = (p: PessoaVista | null) => p ? `<div class="reu-pessoa">${av(p)}<div><b>${esc(p.nome)}</b><div class="rot">${esc(p.cargo)}</div></div></div>` : '';
const LOCAL: Record<LocalA, string> = { casa: 'Casa', fora: 'Fora', neutro: 'Digressão' };

function rascunho(v: VistaPretemporada): LinhaRasc[] {
  return v.amigaveis.filter((a) => !a.resultado).map((a) => ({ adversario: a.adversario, nome: a.nome, dia: a.dia, local: a.local, razao: a.razao }));
}

/** Efeito previsto na força no arranque da época (mesma fórmula do motor). */
function efeito(n: number, tour: boolean): number {
  const E = P.efeito;
  return Math.max(-E.limite, Math.min(E.limite, (n - E.referencia) * E.por_jogo - Math.max(0, n - E.sem_fadiga) * E.fadiga_por_jogo - (tour ? E.fadiga_digressao : 0)));
}

function htmlPre(v: VistaPretemporada, ui: UiReunioes): string {
  if (!v.existe) return '';
  // O rascunho recomeça quando a vista muda por fora (outra época, jogos jogados, plano aprovado).
  const chave = `${v.epoca}|${v.estado}|${v.amigaveis.map((a) => `${a.adversario}@${a.dia}${a.local}${a.resultado ?? ''}`).join(',')}`;
  if (ui.chave !== chave || !ui.rasc) { ui.rasc = rascunho(v); ui.chave = chave; }
  const jogados = v.amigaveis.filter((a) => a.resultado);
  const editavel = !v.relatorio && v.datas.length > 0;
  const r = ui.rasc;
  const n = jogados.length + r.length, tour = [...jogados, ...r].some((a) => a.local === 'neutro');
  const ef = efeito(n, tour);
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
  return `<section class="c s12"><h2>Reunião de pré-temporada ${esc(v.epoca)} ${estado}</h2>
    <div class="reu-mesa">
      <div class="reu-fala">${pessoa(v.treinador)}${v.falaTreinador.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
      ${v.recrutamento || v.falaRecrutamento.length ? `<div class="reu-fala">${pessoa(v.recrutamento ?? { nome: 'Recrutamento', cargo: 'Sem chefe de recrutamento' })}${v.falaRecrutamento.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
    </div>
    <div class="tab-rolar"><table class="reu-tab"><thead><tr><th>Data</th><th>Adversário</th><th>Local</th><th></th></tr></thead><tbody>${linhasJogadas}${linhasRasc}</tbody></table></div>
    ${editavel ? `<div class="reu-accoes">
      <button class="btn" data-pre-mais="1" ${n >= P.maximo || v.datas.length <= r.length ? 'disabled' : ''}>+ Acrescentar jogo</button>
      <button class="btn" data-pre-repor="1">Repor proposta do treinador</button>
      <button class="btn prim" data-pre-aprovar="1">Aprovar plano</button></div>` : ''}
    <div class="linha-kv"><span class="muted">Amigáveis</span><b>${n}</b></div>
    <div class="linha-kv"><span class="muted">Efeito previsto no arranque da época</span><b class="${ef > 0 ? 'bom-t' : ef < 0 ? 'mau-t' : ''}">${ef > 0 ? '+' : ''}${(ef * 100).toFixed(1)}% de força</b></div>
    <div class="rot">Mais jogos dão ritmo e entrosamento; acima de ${P.efeito.sem_fadiga} (ou com digressão) a equipa começa cansada. Os jovens da academia jogam a 2.ª parte e o treinador avalia-os no fim.</div>
    ${v.receitas ? `<div class="linha-kv"><span class="muted">Receitas dos amigáveis</span><b>${fE(v.receitas)}</b></div>` : ''}
    ${rel}</section>`;
}

// ---------------------------------------------------------------- reunião de objectivos (19/12/2026)

const REAL: Record<Realismo, string> = { conservador: 'conservador', realista: 'realista', ambicioso: 'ambicioso', irrealista: 'irrealista' };
const CHIP_REAL: Record<Realismo, string> = { conservador: 'info', realista: 'bom', ambicioso: 'aviso', irrealista: 'mau' };
const NUMS: { k: 'faturacao' | 'salarios' | 'transferencias' | 'camisolas' | 'socios'; rot: string; un: 'M' | 'u' | '%' }[] = [
  { k: 'faturacao', rot: 'Facturação da época', un: 'M' }, { k: 'salarios', rot: 'Orçamento salarial', un: 'M' }, { k: 'transferencias', rot: 'Orçamento de transferências', un: 'M' },
  { k: 'camisolas', rot: 'Camisolas vendidas', un: 'u' }, { k: 'socios', rot: 'Crescimento de sócios', un: '%' }];
const fMi = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;

function realDe(a: NonNullable<VistaObjectivos['aberta']>, e: EscolhaObjectivos) {
  return { liga: a.liga.find((o) => o.id === e.liga)?.realismo ?? 'realista', taca: a.taca?.opcoes.find((o) => o.id === e.taca)?.realismo ?? null, cont: a.cont?.opcoes.find((o) => o.id === e.continental)?.realismo ?? null };
}

function htmlPareceres(v: VistaObjectivos, e: EscolhaObjectivos): string {
  const a = v.aberta!, ps = pareceres(a.base, e, realDe(a, e));
  const quem = { treinador: v.pessoas.treinador, recrutamento: v.pessoas.recrutamento, financeiro: v.pessoas.financeiro, comercial: v.pessoas.comercial };
  const rot = { treinador: 'Treinador', recrutamento: 'Chefe de recrutamento', financeiro: 'Director financeiro', comercial: 'Director comercial' };
  return ps.map((p) => `<div class="reu-fala">${pessoa(quem[p.quem] ?? { nome: rot[p.quem], cargo: rot[p.quem] })}<p><span class="chip ${p.aprova ? 'bom' : 'aviso'}"><span class="pt"></span>${p.aprova ? 'Aprova' : 'Com reservas'}</span> ${esc(p.texto)}</p></div>`).join('');
}

function htmlRecs(v: VistaObjectivos, e: EscolhaObjectivos): string {
  const a = v.aberta!, r = recomendar(a.base, e.liga, e.taca, e.continental);
  const t: Record<string, string> = { faturacao: `recomendado ${fMi(r.faturacao)}`, salarios: `recomendado ${fMi(r.salarios)} · máximo ${fMi(r.salariosMax)} (fair play)`,
    transferencias: `o chefe pede ${fMi(r.transferenciasChefe)} · máximo ${fMi(r.transferenciasMax)} (caixa)`, camisolas: `recomendado ${r.camisolas.toLocaleString('pt-PT')}`, socios: `recomendado +${String(r.socios).replace('.', ',')}%` };
  return NUMS.map((n) => `<div class="rot" data-obj-rec="${n.k}">${t[n.k]}</div>`).join('');
}

const HOR_NOME: Record<HorizonteObj, string> = { curto: 'Curto prazo · 1 ano', medio: 'Médio prazo · 2–3 anos', longo: 'Longo prazo · 4–5 anos' };
const PRIO_COR = ['p1', 'p2', 'p3', 'p4', 'p5'];
const corPct = (x: number) => (x >= OBJ_AREAS.confianca.alta ? 'var(--bom, #2e9d5b)' : x >= OBJ_AREAS.confianca.estavel ? 'var(--aviso, #d99a1e)' : 'var(--mau, #c8453a)');
const estadoCls = (e: string) => (e === 'cumprido' ? 'ok' : e === 'falhado' ? 'mau' : 'curso');

/** Cena de abertura da reunião (28 de Junho): quem está à mesa e o calendário até ao mercado. */
function htmlCenaObjectivos(v: VistaObjectivos): string {
  const p = v.pessoas, mesa = [p.treinador, p.recrutamento, p.juvenil ?? null, p.financeiro, p.comercial].filter(Boolean) as PessoaVista[];
  const cal = [['23 Jun', `Começa a época ${v.epoca}`], ['28 Jun', 'Reunião de objectivos'], ['30 Jun', 'Planeamento de Mercado'], ['1 Jul', 'Abre o mercado de Verão']];
  return `<section class="c s12 obj-cena"><div class="obj-cena-fundo"></div><div class="obj-cena-txt"><div class="rot">Gabinete · sala de reuniões</div>
    <h1>Reunião de objectivos da época ${esc(v.epoca)}</h1>
    <div class="obj-cal">${cal.map((x, i) => `<div class="${i === 1 ? 'on' : ''}"><b>${x[0]}</b>${x[1]}</div>`).join('')}</div>
    <div class="obj-mesa">${mesa.map((x) => pessoa(x)).join('')}</div>
    <p>Presidente, defina os objectivos de cada área e a prioridade de cada uma (1 Crítica a 5 Muito baixa). As prioridades orientam o staff e o Planeamento de Mercado de 30 de Junho.</p>
    <button class="btn prim" data-obj-entrar="${esc(v.epoca)}">Entrar na reunião</button></div></section>`;
}

/** Os seis quadrados (Resumo e as cinco áreas). */
function htmlTiles(prio: number[], sel: string, reuniao: boolean, pct: Record<Area, number | null> | null): string {
  const t = (id: string, i: number) => {
    const nome = id === 'infra' ? 'Infraestru\u00ADturais' : OBJ_AREAS.nome[id as Area | 'resumo'], p = i >= 0 ? prio[i] ?? 3 : 0;
    const sele = i < 0 ? '' : reuniao ? `<div class="obj-psel">${[1, 2, 3, 4, 5].map((n) => `<button class="${PRIO_COR[n - 1]} ${n === p ? 'on' : ''}" data-obj-prio="${i}:${n}" title="${OBJ_AREAS.prioridade[n - 1]}" aria-pressed="${n === p}">${n}</button>`).join('')}</div>` : '';
    const rot = i < 0 ? '' : `<div class="obj-pr ${PRIO_COR[p - 1]}">${reuniao ? '' : `<i>${p}</i>`}${OBJ_AREAS.prioridade[p - 1]}${!reuniao && pct?.[id as Area] != null ? ` · ${pct[id as Area]}%` : ''}</div>`;
    return `<div class="obj-t ${id === sel ? 'sel' : ''}" data-obj-area="${id}" role="button" tabindex="0"><h3>${nome}</h3><p>${OBJ_AREAS.desc[id as Area | 'resumo']}</p>${sele}${rot}</div>`;
  };
  return `<div class="obj-tiles">${t('resumo', -1)}${AREAS.map((a, i) => t(a, i)).join('')}</div>`;
}

const abas = (aba: HorizonteObj) => `<div class="obj-abas">${(['curto', 'medio', 'longo'] as const).map((h) => `<button class="${h === aba ? 'on' : ''}" data-obj-aba="${h}">${h === 'curto' ? 'Curto' : h === 'medio' ? 'Médio' : 'Longo'}</button>`).join('')}</div><div class="obj-hor">${HOR_NOME[aba]}</div>`;

function htmlObjectivos(v: VistaObjectivos | null, ui: UiReunioes): string {
  if (!v) return '';
  const sel = ui.objArea ?? 'resumo', aba = ui.objAba ?? 'curto';
  if (v.decididos) {
    const d = v.decididos, va = d.vArea;
    const linha = (texto: string, actual: string, estado: string, pct: number | null) => `<div class="obj-l"><span class="obj-b ${estadoCls(estado)}"></span><div>${esc(texto)}</div>${pct !== null && estado === 'em curso' ? `<div class="obj-prog"><i style="width:${pct}%;background:${corPct(pct)}"></i><span>${esc(actual)}</span></div>` : `<span class="obj-v">${esc(actual)} · ${estado}</span>`}</div>`;
    const linhasDe = (a: Area, h: HorizonteObj) => [
      ...(h === 'curto' ? d.linhas.filter((l: LinhaAvaliacao) => l.area === a).map((l) => linha(l.objectivo, l.actual, l.estado, null)) : []),
      ...(va?.linhas ?? []).filter((l: LinhaArea) => l.area === a && l.horizonte === h).map((l) => linha(l.objectivo, l.actual, l.estado, l.pct)),
    ];
    let painel: string;
    if (sel === 'resumo' || !va) {
      const tot = va?.confianca.total ?? null;
      painel = `<header><h2>Resumo</h2>${tot !== null ? `<span class="chip" style="color:${corPct(tot)}">${tot >= OBJ_AREAS.confianca.alta ? 'Confiança alta' : tot >= OBJ_AREAS.confianca.estavel ? 'Confiança estável' : 'Sob pressão'}</span>` : ''}</header>
        ${tot !== null ? `<div class="obj-medidor"><div class="obj-anel" style="--v:${tot}"><div>${tot}%</div></div><div><b>Confiança do dono</b><br><span class="rot">Média do cumprimento, pesada pelas prioridades que definiste. Conta sobretudo o curto prazo; o médio e o longo pesam menos.</span></div></div>
        ${AREAS.map((a, i) => { const x = va!.confianca.porArea[a]; return x === null ? '' : `<div class="obj-lc"><span>${OBJ_AREAS.nome[a]} <span class="obj-pr ${PRIO_COR[(va!.prioridades[i] ?? 3) - 1]}" style="display:inline">· ${OBJ_AREAS.prioridade[(va!.prioridades[i] ?? 3) - 1]}</span></span><div class="obj-mini"><i style="width:${x}%;background:${corPct(x)}"></i></div><b>${x}%</b></div>`; }).join('')}` : ''}
        <div class="rot" style="margin-top:8px">${d.modo === 'automatico' ? 'Ficaram as recomendações da equipa' : 'Fixados pelo presidente'} a ${d.data}.</div>
        ${!va ? d.linhas.map((l) => linha(l.objectivo, l.actual, l.estado, null)).join('') : ''}`;
    } else {
      const a = sel as Area, ls = linhasDe(a, aba);
      painel = `<header><h2>${OBJ_AREAS.nome[a]}</h2><span class="obj-pr ${PRIO_COR[(va.prioridades[AREAS.indexOf(a)] ?? 3) - 1]}">Prioridade ${OBJ_AREAS.prioridade[(va.prioridades[AREAS.indexOf(a)] ?? 3) - 1].toLowerCase()}</span></header>${abas(aba)}
        ${ls.length ? ls.join('') : '<div class="rot">Sem objectivos neste prazo.</div>'}`;
    }
    return `<section class="c s12 obj-area"><h2>Objectivos da época ${esc(v.epoca)}</h2><div class="obj-grid">${htmlTiles(va?.prioridades ?? [...OBJ_AREAS.padrao], sel, false, va?.confianca.porArea ?? null)}<div class="obj-painel">${painel}</div></div></section>`;
  }
  const a = v.aberta!;
  if (ui.objChave !== v.epoca || !ui.obj) { ui.obj = { ...a.proposta, prioridades: [...(a.proposta.prioridades ?? OBJ_AREAS.padrao)], extras: { ...(a.proposta.extras ?? {}) } }; ui.objChave = v.epoca; }
  if (ui.objCena !== v.epoca) return htmlCenaObjectivos(v);
  const e = ui.obj, va = a.vArea ?? null;
  const selH = (k: string, ops: { id: string; nome: string; realismo?: Realismo }[], valor: string | null, rec: string | null) => `<select data-obj-sel="${k}" aria-label="${k}">${ops.map((o) => `<option value="${o.id}" ${o.id === valor ? 'selected' : ''}>${esc(o.nome)}${o.realismo ? ` — ${REAL[o.realismo]}` : ''}${o.id === rec ? ' (recomendado)' : ''}</option>`).join('')}</select>`;
  const real = realDe(a, e);
  const linhaSel = (rot: string, html: string, r: Realismo | null) => `<div class="linha-kv"><span class="muted">${rot}</span><span>${html} ${r ? `<span class="chip ${CHIP_REAL[r]}"><span class="pt"></span>${REAL[r]}</span>` : ''}</span></div>`;
  const val = (n: (typeof NUMS)[number]) => n.un === 'M' ? (e[n.k] / 1e6).toFixed(1) : String(e[n.k]);
  const curtoReuniao: Record<Area, string> = {
    base: '',
    nacional: `${linhaSel('Liga', selH('liga', a.liga, e.liga, a.recLiga), real.liga)}${a.taca ? linhaSel(esc(a.taca.nome), selH('taca', a.taca.opcoes, e.taca, a.taca.rec), real.taca) : ''}`,
    continental: a.cont ? linhaSel(`${esc(a.cont.nome)}${a.cont.preEliminatoria ? ' (pré-eliminatória)' : ''}`, selH('cont', a.cont.opcoes, e.continental, a.cont.rec), real.cont) : '<div class="rot">Esta época o clube não joga as provas continentais.</div>',
    financeiro: `<div class="obj-nums">${NUMS.map((n) => `<label>${n.rot} (${n.un === 'M' ? 'M€' : n.un === 'u' ? 'unidades' : '%'})<input type="number" min="0" ${n.un === 'M' ? 'step="0.1"' : n.un === '%' ? `step="0.5" max="${a.socioMax}"` : 'step="1000"'} data-obj-num="${n.k}" value="${val(n)}"></label>`).join('')}</div><div data-obj-recs>${htmlRecs(v, e)}</div>`,
    infra: linhaSel('Obra da época', selH('infra', a.infra.map((x) => ({ id: x.id, nome: x.id === 'nenhuma' ? x.nome : `${x.nome} (nível ${x.nivel} → ${x.nivel + 1}, ${fMi(x.custo)})` })), e.infra, a.recInfra), null),
  };
  const prio = e.prioridades ?? [...OBJ_AREAS.padrao];
  let painel: string;
  if (sel === 'resumo') {
    painel = `<header><h2>Resumo</h2><span class="rot">Lugar esperado na liga: ${a.esperada}.º de ${a.n}</span></header>
      <div class="rot">A confiança do dono vai depender de quanto cumpres de cada objectivo, pesado pelas prioridades: ${AREAS.map((x, i) => `${OBJ_AREAS.nome[x]} <b>${OBJ_AREAS.prioridade[(prio[i] ?? 3) - 1].toLowerCase()}</b>`).join(' · ')}.</div>
      <h3 style="margin-top:10px">Pareceres</h3><div class="reu-mesa" data-obj-pareceres>${htmlPareceres(v, e)}</div>`;
  } else {
    const ar = sel as Area;
    const extras = (va?.lista ?? []).filter((o) => o.area === ar && o.horizonte === aba).map((o) => {
      const k = e.extras?.[o.id] ?? o.escolha;
      return `<div class="obj-l"><span class="obj-b"></span><div>${esc(o.opcoes[k]?.texto ?? '')}${o.vemDe ? ` <span class="rot">(fixado em ${esc(o.vemDe)})</span>` : ''}<div class="obj-esc">${o.opcoes.map((op, j) => `<button class="${j === k ? 'on' : ''}" data-obj-extra="${esc(o.id)}:${j}">${esc(op.rot)}${j === o.rec && o.opcoes.length > 1 ? ' · recomendado' : ''}<em class="r-${op.real}">${REAL[op.real]}</em></button>`).join('')}</div></div><span></span></div>`;
    }).join('');
    const par = va?.pareceres[ar];
    painel = `<header><h2>${OBJ_AREAS.nome[ar]}</h2><span class="obj-pr ${PRIO_COR[(prio[AREAS.indexOf(ar)] ?? 3) - 1]}">Prioridade ${OBJ_AREAS.prioridade[(prio[AREAS.indexOf(ar)] ?? 3) - 1].toLowerCase()}</span></header>${abas(aba)}
      ${aba === 'curto' ? curtoReuniao[ar] : ''}${extras}${!extras && !(aba === 'curto' && curtoReuniao[ar]) ? '<div class="rot">Sem objectivos neste prazo.</div>' : ''}
      ${par ? `<div class="obj-parecer">${par.quem ? av(par.quem, 34) : ''}<p><b>${esc(par.quem?.nome ?? par.cargo)}</b> (${esc(par.cargo)}): “${esc(par.texto)}”</p></div>` : ''}
      ${aba !== 'curto' ? '<div class="rot obj-rolar">Na próxima época, os objectivos de médio prazo que acabam nesse ano passam a curto, e os de longo a médio. Em cada reunião podes alterá-los para a época que se planeia.</div>' : ''}`;
  }
  return `<section class="c s12 obj-reuniao obj-area"><h2>Reunião de objectivos ${esc(v.epoca)} <span class="chip aviso"><span class="pt"></span>À espera da tua decisão</span></h2>
    <div class="rot">Sem decisão até ${a.prazo}, ficam as recomendações da equipa. Os orçamentos e o Planeamento de Mercado (30 de Junho) saem daqui.</div>
    <div class="obj-grid">${htmlTiles(prio, sel, true, null)}<div class="obj-painel">${painel}</div></div>
    <div class="reu-accoes"><button class="btn" data-obj-repor="1">Valores recomendados para estes objectivos</button><button class="btn prim" data-obj-aprovar="1">Aprovar objectivos</button></div></section>`;
}

/** Planeamento de Mercado (30 de Junho): orçamento, vendas propostas e posições a contratar. */
function htmlPlaneamento(v: VistaPlaneamento | null | undefined, ui: UiReunioes): string {
  if (!v) return '';
  const chave = `${v.epoca}:${v.data}`;
  if (v.aberto && (ui.pmChave !== chave || !ui.pm)) { ui.pm = { posicoes: v.posicoes.map((q) => ({ pos: q.pos, n: q.n, idadeMax: q.idadeMax, valorMax: q.valorMax, retirada: q.retirada })), vendas: v.vendas.map((x, i) => (x.aprovada ? i : -1)).filter((i) => i >= 0) }; ui.pmChave = chave; }
  const e = v.aberto ? ui.pm! : { posicoes: v.posicoes.map((q) => ({ ...q })), vendas: v.vendas.map((x, i) => (x.aprovada ? i : -1)).filter((i) => i >= 0) };
  const orc = `<div class="obj-lc"><span>Transferências (Financeiro e Comercial)</span><span></span><b>${fMi(v.orcamento.transferencias)}</b></div>
    <div class="obj-lc"><span>Folha salarial disponível</span><span></span><b>${fMi(v.orcamento.folhaLivre)}/ano</b></div>
    ${v.orcamento.metaFormados ? `<div class="obj-lc"><span>Meta de vendas de formados (Categorias de base)</span><span></span><b>${fMi(v.orcamento.metaFormados)}</b></div>` : ''}`;
  const vendas = v.vendas.length ? `<div class="tab-rolar"><table class="reu-tab"><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th class="r">Valor</th><th>Motivo</th></tr></thead><tbody>${v.vendas.map((x, i) => `<tr><td>${v.aberto ? `<input type="checkbox" data-pm-venda="${i}" ${e.vendas.includes(i) ? 'checked' : ''} aria-label="Aprovar a venda">` : e.vendas.includes(i) ? '✔' : '—'}</td><td class="clic" data-jogador="${x.id}"><b>${esc(x.nome)}</b>${x.formado ? ' <span class="chip info">Formado</span>' : ''}</td><td>${x.pos}</td><td class="r">${x.idade}</td><td class="r">${fMi(x.valor)}</td><td>${esc(x.motivo)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="rot">Sem vendas propostas.</div>';
  const pos = e.posicoes.map((q, i) => {
    const o = v.posicoes.find((y) => y.pos === q.pos);
    const ed = v.aberto && !q.retirada ? `<div class="pm-ed"><label>Jogadores<input type="number" min="1" max="4" step="1" data-pm-n="${i}" value="${q.n}"></label><label>Idade até<input type="number" min="16" max="40" step="1" data-pm-idade="${i}" value="${q.idadeMax}"></label><label>Valor até (M€)<input type="number" min="0" step="0.1" data-pm-valor="${i}" value="${(q.valorMax / 1e6).toFixed(1)}"></label></div>` : '';
    return `<div class="pm-pos ${q.retirada ? 'retirada' : ''}"><h4>${esc(NOME_POSICAO[q.pos as keyof typeof NOME_POSICAO] ?? q.pos)}</h4><div class="rot">${esc(o?.fonte ?? 'Pedida pelo presidente')}</div>
      <div><b>${q.n} ${q.n === 1 ? 'jogador' : 'jogadores'}</b> · até ${q.idadeMax} anos · até ${fMi(q.valorMax)}</div>${o?.perfil ? `<div class="rot">${esc(o.perfil)}</div>` : ''}${ed}
      ${v.aberto ? `<div class="obj-esc"><button class="${q.retirada ? '' : 'on'}" data-pm-pos="${i}:aprovar">Aprovar</button><button class="${q.retirada ? 'on' : ''}" data-pm-pos="${i}:retirar">Retirar</button></div>` : `<span class="chip ${q.retirada ? '' : 'bom'}">${q.retirada ? 'retirada' : 'aprovada'}</span>`}</div>`;
  }).join('');
  const livres = POSICOES.filter((p) => !e.posicoes.some((q) => q.pos === p));
  return `<section class="c s12 pm"><h2>Planeamento de Mercado ${esc(v.epoca)} ${v.aberto ? '<span class="chip aviso"><span class="pt"></span>À espera da tua decisão</span>' : `<span class="chip bom"><span class="pt"></span>${v.modo === 'automatico' ? 'Ficou o plano do chefe' : 'Aprovado'} a ${v.data}</span>`}</h2>
    ${v.aberto ? `<div class="rot">Sai dos objectivos e das prioridades da reunião. Sem decisão até ${v.prazo}, fica o plano do chefe de recrutamento.</div>` : ''}
    <div class="pm-g2"><div><h3>Orçamento</h3>${orc}${v.recrutamento ? `<div class="obj-parecer">${av(v.recrutamento, 34)}<p><b>${esc(v.recrutamento.nome)}</b> (chefe de recrutamento): “O dinheiro vai primeiro para as posições de prioridade mais alta.${v.orcamento.metaFormados ? ' Vender um formado no Verão ajuda a pagar os reforços.' : ''}”</p></div>` : ''}</div>
    <div><h3>Vendas propostas</h3>${vendas}</div></div>
    <h3 style="margin-top:12px">Posições a contratar</h3><div class="pm-lista">${pos || '<div class="rot">Sem posições prioritárias.</div>'}</div>
    ${v.aberto ? `<div class="reu-accoes"><select data-pm-nova aria-label="Posição a acrescentar">${livres.map((p) => `<option value="${p}" ${p === ui.pmNova ? 'selected' : ''}>${esc(NOME_POSICAO[p])}</option>`).join('')}</select><button class="btn" data-pm-add="1">Adicionar posição</button><button class="btn prim" data-pm-aprovar="1">Aprovar o plano de mercado</button></div>` : ''}</section>`;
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
  const dd = t.dataset;
  if (dd.pmN !== undefined || dd.pmIdade !== undefined || dd.pmValor !== undefined) {
    const q = X.UI.reunioes.pm?.posicoes[Number(dd.pmN ?? dd.pmIdade ?? dd.pmValor)];
    const n = Number(t.value) || 0;
    if (q) { if (dd.pmN !== undefined) q.n = Math.max(1, Math.min(4, Math.round(n))); else if (dd.pmIdade !== undefined) q.idadeMax = Math.max(16, Math.min(40, Math.round(n))); else q.valorMax = Math.max(0, Math.round(n * 1e6)); }
    return true;
  }
  const k = t.dataset.objNum as keyof EscolhaObjectivos | undefined;
  if (k) {
    const U = X.UI.reunioes, v = reu()?.objectivos;
    if (!U.obj || !v?.aberta) return true;
    const n = Number(t.value) || 0;
    (U.obj as unknown as Record<string, number>)[k] = k === 'faturacao' || k === 'salarios' || k === 'transferencias' ? Math.round(n * 1e6) : n;
    const box = t.closest('section')?.querySelector<HTMLElement>('[data-obj-pareceres]');
    if (box) box.innerHTML = htmlPareceres(v, U.obj);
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

function htmlMensagem(m: MensagemVista, v: VistaReunioes): string {
  const quem = m.autor === 'jogador' ? m.quem : m.autor === 'treinador' ? v.treinador : m.autor === 'recrutamento' ? v.recrutamento : m.autor === 'adjunto' ? v.adjunto : m.autor === 'comercial' ? v.comercial : m.autor === 'juvenil' ? v.juvenil : null;
  const cab = m.autor === 'reuniao' ? `<div class="reu-duo">${av(v.treinador, 34)}${av(v.recrutamento, 34)}</div>` : av(quem, 38);
  const grupos = [...new Set(m.jogadores.map((x) => x.grupo))];
  const jog = grupos.map((g) => `${g ? `<div class="rot" style="margin-top:8px"><b>${esc(g)}</b></div>` : ''}${m.jogadores.filter((x) => x.grupo === g).map((x) => `<div class="linha-kv clic" data-jogador="${x.id}"><span><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade} anos${x.estimado !== null ? ` · ${x.rotulo} ${x.estimado}` : ''}</span><div class="rot">${esc(x.texto)}</div></span></div>`).join('')}`).join('');
  const onze = m.onze ? `<div class="reu-onze"><b>${esc(m.formacao ?? '')}</b> ${m.onze.map((x) => `<span class="clic" data-jogador="${x.id}">${x.pos} ${esc(x.nome)}</span>`).join(' · ')}</div>` : '';
  const prep = m.prep ? `<div class="imp-prep"><b class="rot">Preparação da semana</b>${m.prep.map(([f, x]) => `<div class="imp-f"><span>${esc(f)}</span><span class="imp-p" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x}" aria-label="${esc(f)}"><i style="width:${x}%" class="${x >= 65 ? 'bom' : x <= 35 ? 'mau' : 'neutro'}"></i></span><b>${x}</b></div>`).join('')}</div>` : '';
  const acc = m.tipo === 'antevisao' && m === v.mensagens.find((x) => x.tipo === 'antevisao') ? `<div class="reu-accoes"><button class="btn prim" data-reu-aceitar="1">Aceitar o plano do treinador</button><button class="btn" data-reu-alterar="1">Alterar na Táctica</button>${v.sugestaoPendente ? '<span class="rot">Tens uma sugestão enviada: aceitar retira-a.</span>' : ''}</div>` : '';
  const sel = m.tipo === 'convocatoria' ? `<div class="reu-accoes"><button class="btn prim" data-ir="selecoes">Ver as convocatórias de todas as selecções</button></div>`
    : m.tipo === 'camisolas' ? `<div class="reu-accoes"><button class="btn prim" data-ir="financas">Ver as vendas em Finanças</button></div>`
    : m.tipo === 'emprestados' ? `<div class="reu-accoes"><button class="btn prim" data-ir="emprestados">Ver os emprestados no Plantel</button></div>`
    : m.tipo === 'contrato' && m.quem ? `<div class="reu-accoes"><button class="btn prim" data-negociar="${m.quem.id}:renovacao">Propor renovação</button><button class="btn" data-jogador="${m.quem.id}">Ver a ficha</button></div>`
    : m.cand ? htmlCandidatura(m.cand)
    : m.patroc?.length ? m.patroc.map((p) => `<div class="reu-patroc"><b>${esc(p.nome)}</b>${p.opcoes.map((o, k) => `<div class="reu-accoes"><button class="btn ${k === p.escolha ? 'prim' : ''}" data-patroc="${p.tipo}:${k}" aria-pressed="${k === p.escolha}">${k === p.escolha ? '✓ ' : ''}${esc(o.nome)}${k === p.recomendada ? ' ★' : ''}</button><span class="rot">${(o.valor / 1e6).toFixed(1).replace('.', ',')} M€/ano · ${o.anos} épocas${o.texto ? ` · ${esc(o.texto)}` : ''}</span></div>`).join('')}</div>`).join('') : '';
  const arr = `<span class="reu-arr"><button class="btn mini" data-reu-arq="${m.id}" title="${m.arquivada ? 'Desarquivar' : 'Arquivar'}">${m.arquivada ? 'Desarquivar' : 'Arquivar'}</button><button class="btn mini" data-reu-del="${m.id}" title="Eliminar" aria-label="Eliminar">✕</button></span>`;
  const nomeQuem = m.quem ? `<div class="rot clic" data-jogador="${m.quem.id}">${esc(m.quem.nome)}${m.quem.capitao ? ' <span class="cap-c" title="Capitão">C</span>' : ''}</div>` : '';
  return `<article class="reu-msg ${m.nova ? 'nova' : ''} ${m.pedido?.estado === 'aberto' ? 'pendente' : ''}"><div class="reu-msg-cab">${cab}<div><b>${esc(m.titulo)}</b>${nomeQuem}<div class="rot">${m.data}${m.nova ? ' · <span class="chip info">nova</span>' : ''}</div></div>${arr}</div>
    ${m.linhas.map((l) => `<p>${esc(l)}</p>`).join('')}${onze}${prep}${jog}${acc}${sel}${m.pedido ? htmlPedido(m.pedido) : ''}</article>`;
}

export function htmlReunioes(v: VistaReunioes, ui: UiReunioes): string {
  const ms = visiveis(v, ui);
  const nArq = v.mensagens.filter((m) => m.arquivada).length;
  const f = (k: UiReunioes['filtro'], t: string) => `<button class="btn ${ui.filtro === k ? 'prim' : ''}" data-reu-filtro="${k}">${t}</button>`;
  return `<div class="topo"><h1>Reuniões</h1><span class="sub">Treinador e recrutamento</span></div>
  <div class="grelha">${htmlObjectivos(v.objectivos, ui)}${htmlPlaneamento(v.planeamento, ui)}${htmlPre(v.pre, ui)}
    <section class="c s12"><h2>Gabinete</h2><div class="reu-accoes">${f('todas', 'Todas')}${f('treinador', 'Treinador')}${f('recrutamento', 'Recrutamento')}${f('balneario', `Balneário${v.mensagens.some((m) => m.pedido?.estado === 'aberto') ? ' •' : ''}`)}${f('arquivadas', `Arquivadas${nArq ? ` (${nArq})` : ''}`)}
      ${ms.length ? (ui.filtro === 'arquivadas' ? '<button class="btn" data-reu-del-todas="1">Eliminar todas as arquivadas</button>' : '<button class="btn" data-reu-arq-todas="1">Arquivar estas</button>') : ''}</div>
    ${ms.length ? ms.map((m) => htmlMensagem(m, v)).join('') : `<div class="rot">${ui.filtro === 'arquivadas' ? 'Sem mensagens arquivadas. São eliminadas sozinhas 45 dias depois do arquivamento.' : 'Sem mensagens por ler: chegam com os jogos, no início de cada mês e quando abre a janela. As antigas (mais de 3 semanas) passam para Arquivadas, as da pré-temporada a 1 de Agosto; as arquivadas são eliminadas 45 dias depois.'}</div>`}</section>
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
  return v.mensagens.filter((m) => mostrarFinais(m.fin, fq) && (!m.arquivada || m.pedido?.estado === 'aberto') && (ui.filtro === 'todas' || (ui.filtro === 'treinador' ? m.autor !== 'recrutamento' : m.autor !== 'treinador' && m.autor !== 'adjunto' && m.autor !== 'comercial' && m.autor !== 'juvenil')));
}

const reu = () => (X.UI.vista?.ecra === 'reunioes' ? X.UI.vista.dados : null);

export async function eventoReunioes(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI.reunioes, v = reu();
  if (d.fincand) {
    const [concurso, escolha, comp, ano] = d.fincand.split(':');
    if (await X.comando({ tipo: 'candidaturaFinal', concurso: Number(concurso), escolha: escolha as 'esta' | 'qualquer' | 'nao' | 'adiar', ...(comp ? { comp: comp as 'UCL' | 'UEL' | 'UECL' | 'UESC', ano: Number(ano) } : {}) })) void X.carregarVista();
    return true;
  }
  if (d.patroc) {
    const [contrato, k] = d.patroc.split(':');
    if (await X.comando({ tipo: 'patrocinio', contrato: contrato as 'principal' | 'secundarios' | 'equipamento', opcao: Number(k) })) void X.carregarVista();
    return true;
  }
  if (d.reuFiltro) { U.filtro = d.reuFiltro as UiReunioes['filtro']; X.desenharVista(alvo); return true; }
  if (d.reuAlterar) { X.irTactica(); return true; }
  // 18/12/2026: respostas aos pedidos do balneário.
  if (d.pedResp) {
    const [id, accao] = d.pedResp.split(':');
    if (await X.comando({ tipo: 'responderPedido', pedido: Number(id), accao })) void X.carregarVista();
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
  if (d.objEntrar) { U.objCena = d.objEntrar; U.objArea = 'resumo'; U.objAba = 'curto'; X.desenharVista(alvo); return true; }
  if (d.objArea) { U.objArea = d.objArea; X.desenharVista(alvo); return true; }
  if (d.objAba) { U.objAba = d.objAba as HorizonteObj; X.desenharVista(alvo); return true; }
  if (d.objPrio || d.objExtra) {
    if (!U.obj) return true;
    if (d.objPrio) { const [i, n] = d.objPrio.split(':').map(Number); (U.obj.prioridades ??= [...OBJ_AREAS.padrao])[i] = n; }
    else { const k = d.objExtra!.lastIndexOf(':'); (U.obj.extras ??= {})[d.objExtra!.slice(0, k)] = Number(d.objExtra!.slice(k + 1)); }
    X.desenharVista(alvo); return true;
  }
  if (d.pmPos || d.pmVenda !== undefined || d.pmAdd || d.pmAprovar) {
    const pm = U.pm;
    if (!pm) return true;
    if (d.pmPos) { const [i, a] = d.pmPos.split(':'); const q = pm.posicoes[Number(i)]; if (q) q.retirada = a === 'retirar'; X.desenharVista(alvo); return true; }
    if (d.pmVenda !== undefined) { const i = Number(d.pmVenda); pm.vendas = pm.vendas.includes(i) ? pm.vendas.filter((x) => x !== i) : [...pm.vendas, i].sort((a, b) => a - b); return true; }
    if (d.pmAdd) {
      const p = U.pmNova && !pm.posicoes.some((q) => q.pos === U.pmNova) ? U.pmNova : POSICOES.find((x) => !pm.posicoes.some((q) => q.pos === x));
      if (p) pm.posicoes.push({ pos: p, n: 1, idadeMax: 29, valorMax: 0, retirada: false });
      U.pmNova = undefined; X.desenharVista(alvo); return true;
    }
    if (await X.comando({ tipo: 'planeamento', escolha: { posicoes: pm.posicoes.map((q) => ({ ...q })), vendas: [...pm.vendas] } })) { U.pm = null; U.pmChave = ''; void X.carregarVista(); }
    return true;
  }
  if (d.objRepor || d.objAprovar) {
    const a = v?.objectivos?.aberta;
    if (!a || !U.obj) return true;
    if (d.objRepor) {
      const r = recomendar(a.base, U.obj.liga, U.obj.taca, U.obj.continental);
      Object.assign(U.obj, { faturacao: r.faturacao, salarios: r.salarios, transferencias: r.transferencias, camisolas: r.camisolas, socios: r.socios });
      X.desenharVista(alvo); return true;
    }
    if (await X.comando({ tipo: 'objectivos', escolha: { ...U.obj } })) { U.obj = null; U.objChave = ''; void X.carregarVista(); }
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
  if (d.pmNova !== undefined) { U.pmNova = t.value; return true; }
  if (d.objSel) {
    if (!U.obj) return true;
    const campo = d.objSel === 'cont' ? 'continental' : d.objSel;
    (U.obj as unknown as Record<string, string>)[campo] = t.value;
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
