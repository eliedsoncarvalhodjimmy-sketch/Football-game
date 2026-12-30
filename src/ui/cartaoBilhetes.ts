// Prompt 35: cartão dos preços do bilhete de época e da quota (Reuniões e Finanças), com a previsão ao vivo.
import { previsao35 } from '../economia/bilhetes35Motor.ts';
import type { ResultadoBilhetes, VistaBilhetes } from '../jogo/vistaBilhetes.ts';
import type { Comando } from '../jogo/sessao.ts';

const n = (x: number) => Math.round(x).toLocaleString('pt-PT');
const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : `${n(x / 1e3)} mil €`);
const RISCO = [['Os adeptos vão aceitar', 'bom'], ['Alguns protestos', 'aviso'], ['Contestação', 'mau']] as const;
const passoDe = (r: number) => (r >= 300 ? 10 : r >= 60 ? 5 : 1);

/** Rascunho dos dois preços enquanto não se confirma (só do ecrã). */
let rasc: { ano: number; lugar: number; quota: number } | null = null;
let actual: VistaBilhetes | null = null;
const rascunho = (v: VistaBilhetes) => (rasc?.ano === v.ano ? rasc : (rasc = { ano: v.ano, lugar: v.lugar.recomendado, quota: v.quota.recomendado }));

function previsaoHtml(v: VistaBilhetes): string {
  const r = rascunho(v), p = previsao35(v.estado, { ...v.entrada, preco: r.lugar, quota: r.quota }, v.largura, v.desvio), [t, k] = RISCO[p.risco];
  return `<div class="bil-prev"><div><span class="rot">Bilhetes de época</span><b>${n(p.lugares[0])} a ${n(p.lugares[1])}</b><small>${M(p.receita[0])} a ${M(p.receita[1])}</small></div>
    <div><span class="rot">Quotas</span><b>${n(p.socios[0])} a ${n(p.socios[1])}</b><small>${M(p.receitaQuotas[0])} a ${M(p.receitaQuotas[1])}</small></div></div>
    <div class="bil-risco"><span class="chip ${k}">${t}</span><span class="rot">Previsão do ${v.previsor} (±${Math.round(v.largura * 100)}%)</span></div>`;
}

export function htmlBilhetes(v: VistaBilhetes): string {
  actual = v;
  const soc = v.socio;
  if (v.evolucao) {
    const f = v.evolucao.fraccao, [a, b] = v.evolucao.previsto, m = Math.round(((a + b) / 2) * f);
    return `<div class="bil"><div class="linha-kv"><span class="muted">Bilhete de época</span><b>${n(v.lugar.escolhido!)} €</b></div><div class="linha-kv"><span class="muted">Quota anual de ${soc}</span><b>${n(v.quota.escolhido!)} €</b></div>
      <div class="linha-kv"><span class="muted">Vendidos até hoje (previsão ${n(a)} a ${n(b)})</span><b>${n(m)}</b></div><div class="barra"><i style="width:${Math.round(f * 100)}%"></i></div>
      <div class="rot">${v.auto ? 'Preços recomendados, aplicados pelo director. ' : ''}Resultado final a 15 de Julho. Preços fechados até à próxima época.</div></div>`;
  }
  const r = rascunho(v);
  const bloco = (k: 'lugar' | 'quota', titulo: string, q: VistaBilhetes['lugar'], extra: string) => `<div class="bil-c"><b>${titulo}</b>
      <div class="bil-num"><button class="btn" data-bilp="${k}:-1" aria-label="Baixar">−</button><label><input type="number" inputmode="numeric" min="${Math.floor(v.min * q.recomendado)}" max="${Math.ceil(v.max * q.recomendado)}" step="1" value="${r[k]}" data-bil-val="${k}" aria-label="${titulo} (€)"> €</label><button class="btn" data-bilp="${k}:1" aria-label="Subir">+</button></div>
      <div class="linha-kv"><span class="muted">Ano passado</span><span>${n(q.anterior)} €</span></div><div class="linha-kv"><span class="muted">Recomendado</span><span>${n(q.recomendado)} €</span></div><div class="linha-kv"><span class="muted">Média da liga</span><span>${n(q.media)} €</span></div>${extra}</div>`;
  return `<div class="bil"><div class="bil-g">${bloco('quota', `Quota anual de ${soc}`, v.quota, '')}${bloco('lugar', 'Bilhete de época', v.lugar, `<div class="linha-kv"><span class="muted">Por jogo (${v.jogos} em casa)</span><span data-bil-jogo>${(r.lugar / Math.max(1, v.jogos)).toFixed(1).replace('.', ',')} €</span></div>`)}</div>
    <div data-bil-prev>${previsaoHtml(v)}</div><div class="reu-accoes"><button class="btn prim" data-bilok="1">Confirmar preços</button><button class="btn" data-bilp="rec:0">Usar os recomendados</button></div>
    <div class="rot">Prazo: ${v.prazo}. ${v.liga ? `Preços para a época ${v.ano}/${String(v.ano + 1).slice(2)} (${v.liga}).` : ''}</div></div>`;
}

export function htmlResultado(r: ResultadoBilhetes): string {
  const pct = Math.round((100 * r.vendas) / Math.max(1, r.cap));
  const k = (t: string, a: string, s = '') => `<div><span class="rot">${t}</span><b>${a}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  return `<div class="bil"><div class="bil-prev">${k('Bilhetes de época', n(r.vendas), `${pct}% da lotação · ${n(r.preco)} €`)}${k('Receita', M(r.receita), `${n(r.renovacoes)} renovações · ${n(r.novos)} novos`)}${k('Sócios', n(r.socios), `quota ${n(r.quota)} €`)}${k('Quotas', M(r.receitaQuotas), r.fila ? `${n(r.fila)} em lista de espera` : 'sem lista de espera')}</div></div>`;
}

function refrescar() {
  if (!actual || !rasc) return;
  for (const raiz of Array.from(document.querySelectorAll<HTMLElement>('.bil'))) {
    const p = raiz.querySelector<HTMLElement>('[data-bil-prev]');
    if (!p) continue;
    p.innerHTML = previsaoHtml(actual);
    const j = raiz.querySelector<HTMLElement>('[data-bil-jogo]'); if (j) j.textContent = `${(rasc.lugar / Math.max(1, actual.jogos)).toFixed(1).replace('.', ',')} €`;
    for (const i of Array.from(raiz.querySelectorAll<HTMLInputElement>('[data-bil-val]'))) if (i !== document.activeElement) i.value = String(rasc[i.dataset.bilVal as 'lugar' | 'quota']);
  }
}
const limitar = (k: 'lugar' | 'quota', v: number) => { const q = actual![k].recomendado; return Math.max(1, Math.floor(actual!.min * q), Math.min(Math.ceil(actual!.max * q), Math.round(v))); };

/** Campo de escrita: actualiza a previsão sem redesenhar o cartão. */
export function entradaBilhetes(t: HTMLInputElement): boolean {
  const k = t.dataset?.bilVal as 'lugar' | 'quota' | undefined;
  if (!k) return false;
  const v = Number(t.value);
  if (actual && Number.isFinite(v) && v > 0) { rascunho(actual)[k] = limitar(k, v); refrescar(); }
  return true;
}
export async function eventoBilhetes(d: DOMStringMap, comando: (c: Comando) => Promise<boolean>, carregar: () => Promise<void>): Promise<boolean> {
  if (d.bilp && actual) {
    const r = rascunho(actual), [k, s] = d.bilp.split(':');
    if (k === 'rec') { r.lugar = actual.lugar.recomendado; r.quota = actual.quota.recomendado; }
    else { const q = k as 'lugar' | 'quota', p = passoDe(actual[q].recomendado); r[q] = limitar(q, r[q] + Number(s) * p); }
    (document.activeElement as HTMLElement | null)?.blur?.();
    refrescar();
    return true;
  }
  if (d.bilok && actual) { const r = rascunho(actual); if (await comando({ tipo: 'bilhetesEpoca', ano: actual.ano, lugar: r.lugar, quota: r.quota })) await carregar(); return true; }
  return false;
}
