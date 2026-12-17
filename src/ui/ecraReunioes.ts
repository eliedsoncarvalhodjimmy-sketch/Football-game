// Ecrã "Reuniões" (14/12/2026): a reunião de pré-temporada com o treinador (e o chefe de recrutamento) e as mensagens
// do gabinete (antevisões, análises, pedidos, alvos, jovens, alertas).
import type { Comando, Vista } from '../jogo/sessao.ts';
import type { VistaReunioes, PessoaVista, MensagemVista, VistaPretemporada } from '../jogo/vistaGabinete.ts';
import { PRETEMPORADA as P } from '../config/pretemporada.ts';
import { esc, fE } from './ecras.ts';

type LocalA = 'casa' | 'fora' | 'neutro';
interface LinhaRasc { adversario: string; nome: string; dia: number; local: LocalA; razao: string }
export interface UiReunioes { rasc: LinhaRasc[] | null; chave: string; filtro: 'todas' | 'treinador' | 'recrutamento' | 'arquivadas' }
export const uiReunioesInicial = (): UiReunioes => ({ rasc: null, chave: '', filtro: 'todas' });

interface Ctx { UI: { vista: Vista | null; reunioes: UiReunioes }; comando: (c: Comando) => Promise<boolean>; carregarVista: () => Promise<void>; desenharVista: (alvo: HTMLElement) => void; irTactica: () => void }
let X: Ctx;
export function ligarReunioes(c: Ctx) { X = c; }
export const SELECTOR_REU = ['pre-tirar', 'pre-mais', 'pre-repor', 'pre-aprovar', 'reu-filtro', 'reu-aceitar', 'reu-alterar', 'reu-arq', 'reu-del', 'reu-arq-todas', 'reu-del-todas'].map((k) => `[data-${k}]`).join(',');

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

function htmlMensagem(m: MensagemVista, v: VistaReunioes): string {
  const quem = m.autor === 'treinador' ? v.treinador : m.autor === 'recrutamento' ? v.recrutamento : m.autor === 'adjunto' ? v.adjunto : m.autor === 'comercial' ? v.comercial : null;
  const cab = m.autor === 'reuniao' ? `<div class="reu-duo">${av(v.treinador, 34)}${av(v.recrutamento, 34)}</div>` : av(quem, 38);
  const grupos = [...new Set(m.jogadores.map((x) => x.grupo))];
  const jog = grupos.map((g) => `${g ? `<div class="rot" style="margin-top:8px"><b>${esc(g)}</b></div>` : ''}${m.jogadores.filter((x) => x.grupo === g).map((x) => `<div class="linha-kv clic" data-jogador="${x.id}"><span><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade} anos${x.estimado !== null ? ` · ${x.rotulo} ${x.estimado}` : ''}</span><div class="rot">${esc(x.texto)}</div></span></div>`).join('')}`).join('');
  const onze = m.onze ? `<div class="reu-onze"><b>${esc(m.formacao ?? '')}</b> ${m.onze.map((x) => `<span class="clic" data-jogador="${x.id}">${x.pos} ${esc(x.nome)}</span>`).join(' · ')}</div>` : '';
  const acc = m.tipo === 'antevisao' && m === v.mensagens.find((x) => x.tipo === 'antevisao') ? `<div class="reu-accoes"><button class="btn prim" data-reu-aceitar="1">Aceitar o plano do treinador</button><button class="btn" data-reu-alterar="1">Alterar na Táctica</button>${v.sugestaoPendente ? '<span class="rot">Tens uma sugestão enviada: aceitar retira-a.</span>' : ''}</div>` : '';
  const sel = m.tipo === 'convocatoria' ? `<div class="reu-accoes"><button class="btn prim" data-ir="selecoes">Ver as convocatórias de todas as selecções</button></div>`
    : m.tipo === 'camisolas' ? `<div class="reu-accoes"><button class="btn prim" data-ir="financas">Ver as vendas em Finanças</button></div>`
    : m.tipo === 'emprestados' ? `<div class="reu-accoes"><button class="btn prim" data-ir="emprestados">Ver os emprestados no Plantel</button></div>` : '';
  const arr = `<span class="reu-arr"><button class="btn mini" data-reu-arq="${m.id}" title="${m.arquivada ? 'Desarquivar' : 'Arquivar'}">${m.arquivada ? 'Desarquivar' : 'Arquivar'}</button><button class="btn mini" data-reu-del="${m.id}" title="Eliminar" aria-label="Eliminar">✕</button></span>`;
  return `<article class="reu-msg ${m.nova ? 'nova' : ''}"><div class="reu-msg-cab">${cab}<div><b>${esc(m.titulo)}</b><div class="rot">${m.data}${m.nova ? ' · <span class="chip info">nova</span>' : ''}</div></div>${arr}</div>
    ${m.linhas.map((l) => `<p>${esc(l)}</p>`).join('')}${onze}${jog}${acc}${sel}</article>`;
}

export function htmlReunioes(v: VistaReunioes, ui: UiReunioes): string {
  const ms = visiveis(v, ui);
  const nArq = v.mensagens.filter((m) => m.arquivada).length;
  const f = (k: UiReunioes['filtro'], t: string) => `<button class="btn ${ui.filtro === k ? 'prim' : ''}" data-reu-filtro="${k}">${t}</button>`;
  return `<div class="topo"><h1>Reuniões</h1><span class="sub">Treinador e recrutamento</span></div>
  <div class="grelha">${htmlPre(v.pre, ui)}
    <section class="c s12"><h2>Gabinete</h2><div class="reu-accoes">${f('todas', 'Todas')}${f('treinador', 'Treinador')}${f('recrutamento', 'Recrutamento')}${f('arquivadas', `Arquivadas${nArq ? ` (${nArq})` : ''}`)}
      ${ms.length ? (ui.filtro === 'arquivadas' ? '<button class="btn" data-reu-del-todas="1">Eliminar todas as arquivadas</button>' : '<button class="btn" data-reu-arq-todas="1">Arquivar estas</button>') : ''}</div>
    ${ms.length ? ms.map((m) => htmlMensagem(m, v)).join('') : `<div class="rot">${ui.filtro === 'arquivadas' ? 'Sem mensagens arquivadas.' : 'Sem mensagens por ler: chegam com os jogos, no início de cada mês e quando abre a janela. As antigas (mais de 3 semanas) passam para Arquivadas.'}</div>`}</section>
  </div>`;
}

/** Mensagens do filtro: as arquivadas só no separador próprio (à mão ou com mais de 3 semanas). */
function visiveis(v: VistaReunioes, ui: UiReunioes): MensagemVista[] {
  if (ui.filtro === 'arquivadas') return v.mensagens.filter((m) => m.arquivada);
  return v.mensagens.filter((m) => !m.arquivada && (ui.filtro === 'todas' || (ui.filtro === 'treinador' ? m.autor !== 'recrutamento' : m.autor !== 'treinador' && m.autor !== 'adjunto' && m.autor !== 'comercial')));
}

const reu = () => (X.UI.vista?.ecra === 'reunioes' ? X.UI.vista.dados : null);

export async function eventoReunioes(el: HTMLElement, alvo: HTMLElement): Promise<boolean> {
  const d = el.dataset, U = X.UI.reunioes, v = reu();
  if (d.reuFiltro) { U.filtro = d.reuFiltro as UiReunioes['filtro']; X.desenharVista(alvo); return true; }
  if (d.reuAlterar) { X.irTactica(); return true; }
  if (d.reuArq || d.reuDel || d.reuArqTodas || d.reuDelTodas) {
    if (!v) return true;
    const m = v.mensagens.find((x) => String(x.id) === (d.reuArq ?? d.reuDel));
    const ids = d.reuArqTodas || d.reuDelTodas ? visiveis(v, U).map((x) => x.id) : m ? [m.id] : [];
    const accao = d.reuDel || d.reuDelTodas ? 'eliminar' : m?.arquivada ? 'desarquivar' : 'arquivar';
    if (d.reuDelTodas && !confirm(`Eliminar ${ids.length} mensagens arquivadas?`)) return true;
    if (ids.length && await X.comando({ tipo: 'mensagens', ids, accao })) void X.carregarVista();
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
  if (!U.rasc || !v || (d.preDia === undefined && d.preAdv === undefined && d.preLocal === undefined)) return false;
  const i = Number(d.preDia ?? d.preAdv ?? d.preLocal), r = U.rasc[i];
  if (!r) return true;
  if (d.preDia !== undefined) { r.dia = Number(t.value); U.rasc.sort((a, b) => a.dia - b.dia); }
  else if (d.preAdv !== undefined) { r.adversario = t.value; r.nome = t.selectedOptions[0]?.textContent?.replace(/ \(.*$/, '') ?? t.value; r.razao = ''; }
  else r.local = t.value as LocalA;
  X.desenharVista(alvo);
  return true;
}
