// Dividir o orçamento entre transferências e salários (28/12/2026): dois valores exactos, ligados entre si, com − e +.
// O ecrã não é redesenhado enquanto se escreve: `actualizarDivisao` mexe só nos números.
import { DIVISAO_ORCAMENTO as D } from '../config/divisaoOrcamento.ts';

export type LadoOrc = 'transferencias' | 'salarios';
export const UI_DIVISAO = { passo: D.passo_inicial };

export const passosDe = (total: number) => D.passos.find((p) => total < p.ate)!.valores;

/** Euros por extenso, sem arredondar a mais (37,25 M€; 850 mil €). */
export function valorOrc(v: number): string {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 3 })} M€`;
  return Math.abs(v) >= 1e3 ? `${(v / 1e3).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mil €` : `${Math.round(v)} €`;
}
/** Texto do campo, em milhões. */
export const textoCampo = (v: number) => String(Math.round(v / 1e3) / 1e3).replace('.', ',');

/** Lê o que se escreve: "12,5", "12.5 M", "800 mil", "12.500.000". Devolve euros, ou null se não for um valor. */
export function lerValorOrc(texto: string): number | null {
  const t = texto.toLowerCase().replace(/[\s€]/g, '');
  const m = /^([\d.,]+)(mil|k|m)?$/.exec(t);
  if (!m || !/\d/.test(m[1])) return null;
  const partes = m[1].split(/[.,]/);
  // Vários separadores: milhares (12.500.000). Um só: casa decimal.
  const n = partes.length > 2 ? Number(partes.join('')) : Number(m[1].replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const mult = m[2] === 'm' ? 1e6 : m[2] ? 1e3 : partes.length > 2 || n >= D.euros_desde ? 1 : 1e6;
  return Math.round(n * mult);
}

const limitar = (v: number, total: number) => Math.max(0, Math.min(total, Math.round(v)));
/** Transferências depois de fixar um dos lados; o outro fica com o resto. */
export const fixarLado = (lado: LadoOrc, valor: number, total: number) => (lado === 'transferencias' ? limitar(valor, total) : total - limitar(valor, total));
export const mexerLado = (lado: LadoOrc, sentido: number, transf: number, total: number) =>
  fixarLado(lado, (lado === 'transferencias' ? transf : total - transf) + sentido * passosDe(total)[UI_DIVISAO.passo], total);

export interface DadosDivisao { transferencias: number; salarios: number; massa: number }

function nota(sal: number, massa: number): string {
  const folga = sal - massa;
  return folga >= 0 ? `Massa salarial actual ${valorOrc(massa)} · folga de ${valorOrc(folga)} para novos salários`
    : `Atenção: fica ${valorOrc(-folga)} abaixo da massa salarial actual (${valorOrc(massa)})`;
}

export function htmlDivisao(d: DadosDivisao, rasc: number | null): string {
  const total = d.transferencias + d.salarios, tr = limitar(rasc ?? d.transferencias, total), sal = total - tr, mudou = tr !== d.transferencias;
  const linha = (lado: LadoOrc, nome: string, v: number) => `<div class="div-linha"><label for="div-${lado}">${nome}</label>
      <div class="div-ctl"><button class="btn" data-orc-mexe="${lado}:-1" aria-label="Tirar a ${nome}">−</button>
      <span class="div-campo"><input id="div-${lado}" type="text" inputmode="decimal" autocomplete="off" data-orc="${lado}" value="${textoCampo(v)}"><i>M€</i></span>
      <button class="btn" data-orc-mexe="${lado}:1" aria-label="Pôr em ${nome}">+</button></div></div>`;
  return `<div class="div-orc" data-tr="${d.transferencias}" data-sal="${d.salarios}" data-massa="${d.massa}">
    <div class="div-topo"><h3>Dividir transferências e salários</h3><span class="rot">Total <b>${valorOrc(total)}</b></span></div>
    <div class="div-passo"><span class="rot">Cada toque muda</span><div class="seg" role="group" aria-label="Valor de cada toque">${passosDe(total).map((p, i) => `<button data-orc-passo="${i}" class="${i === UI_DIVISAO.passo ? 'on' : ''}">${valorOrc(p)}</button>`).join('')}</div></div>
    ${linha('transferencias', 'Transferências', tr)}${linha('salarios', 'Salários', sal)}
    <div class="rot div-nota${sal < d.massa ? ' mau' : ''}">${nota(sal, d.massa)}</div>
    <div class="div-fim"${mudou ? '' : ' hidden'}><button class="btn" data-orc-cancelar="1">Cancelar</button><button class="btn prim" data-orc-aplicar="1">Aplicar</button></div></div>`;
}

/** Actualiza os números no sítio; o campo em que se está a escrever (`excepto`) fica como está. */
export function actualizarDivisao(alvo: HTMLElement, rasc: number | null, excepto?: HTMLElement) {
  const el = alvo.querySelector<HTMLElement>('.div-orc');
  if (!el) return;
  const t0 = Number(el.dataset.tr), total = t0 + Number(el.dataset.sal), massa = Number(el.dataset.massa);
  const tr = limitar(rasc ?? t0, total), sal = total - tr;
  el.querySelectorAll<HTMLInputElement>('[data-orc]').forEach((i) => { if (i !== excepto) i.value = textoCampo(i.dataset.orc === 'salarios' ? sal : tr); });
  el.querySelectorAll<HTMLElement>('[data-orc-passo]').forEach((b) => b.classList.toggle('on', Number(b.dataset.orcPasso) === UI_DIVISAO.passo));
  const n = el.querySelector<HTMLElement>('.div-nota')!;
  n.textContent = nota(sal, massa); n.classList.toggle('mau', sal < massa);
  el.querySelector<HTMLElement>('.div-fim')!.hidden = tr === t0;
}
