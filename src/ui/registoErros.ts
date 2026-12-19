// Registo de erros (19/12/2026): erros da simulação, do motor, da página e fechos da app pelo Android ficam guardados
// neste aparelho (localStorage, os últimos N) e aparecem nas Definições, para o utilizador os copiar e enviar.
// Só texto técnico (mensagem, sítio no código, versão, data do jogo): nada pessoal.
import { REGISTO_ERROS } from '../config/interface.ts';

declare const __FUTCEO_VERSAO__: string;

export interface ErroRegistado { quando: number; origem: string; msg: string; versao: string; dataJogo?: string }

const CHAVE = 'futceo-erros';
const versao = () => (typeof __FUTCEO_VERSAO__ === 'string' ? __FUTCEO_VERSAO__ : '');
let dataJogo: () => string | undefined = () => undefined;

/** Quem diz a data do jogo (para pôr no registo). */
export function definirDataJogo(f: () => string | undefined) { dataJogo = f; }

export function lerErros(): ErroRegistado[] {
  try { const v = JSON.parse(localStorage.getItem(CHAVE) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function registarErro(origem: string, msg: string) {
  try {
    const l = lerErros();
    const ultimo = l.at(-1);
    // O mesmo erro repetido seguido não enche o registo.
    if (ultimo && ultimo.origem === origem && ultimo.msg === msg && Date.now() - ultimo.quando < 60000) return;
    l.push({ quando: Date.now(), origem, msg: String(msg).slice(0, REGISTO_ERROS.tamanho_mensagem), versao: versao(), dataJogo: dataJogo() });
    localStorage.setItem(CHAVE, JSON.stringify(l.slice(-REGISTO_ERROS.maximo)));
  } catch { /* sem armazenamento: fica só na consola */ }
  console.warn(`[FutCEO] ${origem}: ${msg}`);
}

export function limparErros() { try { localStorage.removeItem(CHAVE); } catch { /* nada */ } }

/** Texto para copiar (um erro por linha). */
export function textoErros(): string {
  return lerErros().map((e) => `${new Date(e.quando).toISOString().slice(0, 16).replace('T', ' ')} · v${e.versao || '?'}${e.dataJogo ? ` · ${e.dataJogo}` : ''} · ${e.origem}: ${e.msg}`).join('\n');
}

/** Erros da página que escapam a tudo (uma vez). */
export function ouvirErrosGlobais() {
  if (typeof window === 'undefined') return;
  window.addEventListener('error', (ev) => registarErro('página', `${ev.message}${ev.filename ? ` [${ev.filename.split('/').pop()}:${ev.lineno}:${ev.colno}]` : ''}`));
  window.addEventListener('unhandledrejection', (ev) => registarErro('página (promessa)', String((ev.reason as Error)?.message ?? ev.reason)));
}

const escH = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Secção das Definições: os erros guardados neste aparelho, para copiar e enviar. */
export function htmlRegistoErros(): string {
  const l = lerErros().slice().reverse();
  return `<section class="c s12 erros-def"><h3>Registo de erros</h3>
  <p class="rot">Erros da simulação e fechos da app ficam guardados aqui (só neste aparelho). Copia e envia para serem corrigidos.</p>
  ${l.length ? `<ul class="erros-lista">${l.slice(0, 20).map((e) => `<li><small>${new Date(e.quando).toLocaleString('pt-PT')}${e.versao ? ` · v${escH(e.versao)}` : ''}${e.dataJogo ? ` · ${escH(e.dataJogo)}` : ''}</small><b>${escH(e.origem)}</b> ${escH(e.msg)}</li>`).join('')}</ul>` : '<p class="rot">Sem erros registados.</p>'}
  <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="erros-copiar" ${l.length ? '' : 'disabled'}>Copiar</button><button class="btn" id="erros-limpar" ${l.length ? '' : 'disabled'}>Limpar</button></div></section>`;
}

export function ligarRegistoErros(el: HTMLElement, redesenhar: () => void) {
  el.querySelector('#erros-copiar')?.addEventListener('click', async () => {
    const t = textoErros();
    try { await navigator.clipboard.writeText(t); alert('Registo copiado.'); }
    catch { prompt('Copia o registo:', t); }
  });
  el.querySelector('#erros-limpar')?.addEventListener('click', () => { if (confirm('Limpar o registo de erros?')) { limparErros(); redesenhar(); } });
}
