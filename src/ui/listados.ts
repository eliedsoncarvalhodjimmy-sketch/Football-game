// Prompt 35, secção 6: painel "No mercado" (Mercado › Os meus jogadores): interessados, condições e "Oferecer a clubes".
import type { AnuncioVista, EmprestadoVista, VistaOferecer } from '../jogo/vistaListados.ts';
import type { Condicoes } from '../mercado/listados.ts';
import { esc, fE, fM } from './ecras.ts';
import { escudo } from './icones.ts';
import { htmlPartilha } from './partilha.ts';

export const UI_LISTA = { aberto: '', oferecer: null as VistaOferecer | null, sel: [] as string[] };
const CHIP: Record<string, string> = { interessado: 'info', proposta: 'bom', recusou: 'mau', desistiu: '', 'à espera': 'aviso' };
const lista = (id: string, campo: string, rot: string, ops: [number, string][], v: number) => `<label>${rot}<select data-ls-campo="${id}:${campo}">${ops.map(([x, t]) => `<option value="${x}" ${Math.abs(x - v) < 1e-6 ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const euros = (id: string, campo: string, rot: string, v: number | undefined, sug: string) => `<label>${rot}<input class="inp-eur" inputmode="numeric" data-ls-campo="${id}:${campo}" value="${v ? fE(v) : ''}" placeholder="${esc(sug)}"></label>`;

function condicoes(a: AnuncioVista): string {
  const k = a.cond, vender = a.modos.includes('venda'), emprestar = a.modos.includes('emprestimo');
  return `<div class="ls-cond">${vender ? euros(a.id, 'preco', 'Preço pedido', k.preco, `sem preço (vale ${fM(a.valor)})`) : ''}
    ${emprestar ? euros(a.id, 'taxa', 'Taxa de empréstimo', k.taxa, 'sem taxa') + lista(a.id, 'salario', 'Salário que pagamos', [[-1, 'eles propõem'], ...[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 1].map((x) => [x, `${Math.round(100 * x)}%`] as [number, string])], k.salario ?? -1)
      + lista(a.id, 'minutos', 'Minutos mínimos', [[0, 'sem mínimo'], [0.3, '30%'], [0.5, '50%'], [0.7, '70%']], k.minutos ?? 0)
      + euros(a.id, 'opcao', 'Opção de compra', k.opcao, 'sem opção') + lista(a.id, 'obrigacao', 'Compra no fim', [[0, 'opcional'], [1, 'obrigatória']], k.obrigacao ? 1 : 0)
      + lista(a.id, 'chamar', 'Chamá-lo em Janeiro', [[0, 'não'], [1, 'sim']], k.chamar ? 1 : 0) : ''}
    <button class="btn prim" data-ls-cond="${a.id}">Guardar condições</button></div>`;
}

function oferecer(a: AnuncioVista): string {
  const o = UI_LISTA.oferecer;
  if (!o || o.jogador !== a.id) return `<div class="ls-ofe"><button class="btn" data-ls-sug="${a.id}">Oferecer a clubes</button><button class="btn" data-ls-dir="${a.id}">O director desportivo escolhe</button></div>`;
  const n = UI_LISTA.sel.length;
  return `<div class="ls-esc"><div class="rot">Escolhe até ${o.maximo} clubes. Respondem em 1 a 4 dias.</div>${o.clubes.length ? o.clubes.map((c) => { const on = UI_LISTA.sel.includes(c.id); return `<button class="btn ls-cl${on ? ' on' : ''}" data-ls-mar="${esc(c.id)}" aria-pressed="${on}" ${!on && n >= o.maximo ? 'disabled' : ''}>${escudo(c.cores, 18)}<span><b>${on ? '✓ ' : ''}${esc(c.nome)}</b><small>${esc(c.liga)}${c.texto ? ` · ${esc(c.texto)}` : ''}</small></span></button>`; }).join('') : '<div class="rot">Não há mais clubes a quem ele sirva nestas condições. Muda o preço, o salário ou os minutos.</div>'}
    <div class="ls-ofe"><button class="btn prim" data-ls-ofe="${a.id}" ${n ? '' : 'disabled'}>Oferecer a ${n} ${n === 1 ? 'clube' : 'clubes'}</button><button class="btn" data-ls-sug="">Fechar</button></div></div>`;
}

function resumoCond(a: AnuncioVista): string {
  const k = a.cond;
  return [a.modos.includes('venda') ? (k.preco ? `pedimos ${fM(k.preco)}` : 'sem preço fixado') : '', k.taxa ? `taxa ${fM(k.taxa)}` : '', a.modos.includes('emprestimo') && k.salario !== undefined ? `pagamos ${Math.round(100 * k.salario)}% do salário` : '',
    k.minutos ? `${Math.round(100 * k.minutos)}% dos minutos` : '', k.opcao ? `${k.obrigacao ? 'obrigação' : 'opção'} de compra ${fM(k.opcao)}` : '', k.chamar ? 'podemos chamá-lo em Janeiro' : ''].filter(Boolean).join(' · ');
}

function cartao(a: AnuncioVista): string {
  const vivos = a.clubes.filter((c) => c.estado === 'interessado' || c.estado === 'proposta').length, ab = UI_LISTA.aberto === a.id;
  return `<article class="ls-j"><button class="ls-cab" data-ls-abrir="${a.id}" aria-expanded="${ab}"><span><b>${esc(a.nome)}</b> <span class="muted">${a.pos} · ${a.ovr} · ${a.idade} anos</span></span>
      <span class="chip ${vivos ? 'bom' : ''}">${vivos ? `${vivos} ${vivos === 1 ? 'interessado' : 'interessados'}` : 'sem interessados'}</span>
      <small>${a.modos.map((q) => (q === 'venda' ? 'à venda' : 'para empréstimo')).join(' e ')} há ${a.dias} ${a.dias === 1 ? 'dia' : 'dias'} · ${fM(a.salario)}/ano${resumoCond(a) ? ` · ${resumoCond(a)}` : ''}</small></button>
    ${ab && a.partilha && a.modos.includes('venda') ? htmlPartilha(a.partilha, a.cond.preco ?? a.valor, a.cond.preco ? 'Preço pedido' : 'Pelo valor de mercado') : ''}
    ${a.razao ? `<div class="ls-razao"><b>Director desportivo:</b> ${esc(a.razao)}</div>` : ''}
    ${ab ? `${a.clubes.length ? `<div class="ls-int">${a.clubes.map((c) => `<div>${escudo(c.cores, 20)}<span><b>${esc(c.nome)}</b> <span class="muted">${esc(c.liga)}</span><small>${c.modo === 'venda' ? 'compra' : 'empréstimo'} · ${esc(c.papel)}${c.texto ? ` · ${esc(c.texto)}` : ''}</small></span><span class="chip ${CHIP[c.estado]}">${c.estado}</span></div>`).join('')}</div>${a.clubes.some((c) => c.estado === 'proposta') ? '<button class="btn prim" data-tabm="ofertas">Ver as propostas</button>' : ''}` : '<div class="rot">Ainda ninguém se manifestou. O interesse aparece nos dias seguintes.</div>'}
      ${oferecer(a)}<details class="ls-det" ${UI_LISTA.oferecer ? '' : 'open'}><summary>Condições</summary>${condicoes(a)}</details>` : ''}</article>`;
}

export function htmlListados(v: { anuncios: AnuncioVista[]; chamar: EmprestadoVista[] }): string {
  if (!v.anuncios.length && !v.chamar.length) return '';
  const l = [...v.anuncios].sort((a, b) => b.clubes.length - a.clubes.length || b.ovr - a.ovr);
  return `<section class="c ls"><h2>No mercado</h2>${l.map(cartao).join('') || '<div class="rot">Ninguém à venda nem para empréstimo.</div>'}
    ${v.chamar.length ? `<h3>Emprestados que podes chamar em Janeiro</h3>${v.chamar.map((x) => `<div class="linha-kv"><span><b>${esc(x.nome)}</b> <span class="muted">${esc(x.clube)}</span></span><button class="btn" data-ls-chamar="${x.id}" ${x.chamar ? `disabled title="${esc(x.chamar)}"` : ''}>${x.chamar ? 'Só em Janeiro' : 'Chamar de volta'}</button></div>`).join('')}` : ''}</section>`;
}

/** Lê os campos das condições do cartão aberto. */
export function lerCondicoes(alvo: HTMLElement, id: string): Condicoes {
  const k: Record<string, number | boolean> = {};
  for (const el of Array.from(alvo.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-ls-campo]'))) {
    const [j, campo] = el.dataset.lsCampo!.split(':');
    if (j !== id) continue;
    if (el instanceof HTMLSelectElement) { const x = Number(el.value); if (campo === 'salario' ? x >= 0 : x > 0) k[campo] = campo === 'obrigacao' || campo === 'chamar' ? true : x; } else { const x = Number(el.value.replace(/[^\d]/g, '')); if (x > 0) k[campo] = x; }
  }
  return k as Condicoes;
}
