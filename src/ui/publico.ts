// Prompt 35: como se escreve o público de um jogo em todos os ecrãs.
import type { Pub, PublicoClube, PublicoVista } from '../jogo/vistaPublico.ts';

/** Milhares separados por espaço, também com 4 algarismos (48 317, 4 210). */
export const nAdeptos = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const pct = ([a, l]: Pub) => (a >= l ? 100 : Math.min(99, Math.round((100 * a) / Math.max(1, l))));
export function textoPublico(p: Pub): string {
  if (!p[0]) return 'Adeptos: 0 (porta fechada)';
  return `Adeptos: ${nAdeptos(p[0])} de ${nAdeptos(p[1])} (${pct(p)}%)${p[0] >= p[1] ? ' · ESGOTADO' : ''}`;
}
/** Versão curta para listas de resultados. */
export function curtoPublico(p: Pub | null | undefined): string {
  if (!p) return '';
  return p[0] ? `<small class="pub" title="${textoPublico(p)}">${nAdeptos(p[0])} adeptos${p[0] >= p[1] ? ' · esgotado' : ''}</small>` : '<small class="pub">porta fechada</small>';
}
const fMe = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${nAdeptos(x / 1e3)} mil €`);
export const textoReceita = (r: PublicoVista['receita']) => (r ? `Receita: ${fMe(r.avulsos + r.hospitalidade)} (avulsos ${fMe(r.avulsos)} · hospitalidade ${fMe(r.hospitalidade)})${r.custo ? `. Custo do dia de jogo: ${fMe(r.custo)}. ${sobra(r.avulsos + r.hospitalidade - r.custo)}` : ''}` : '');
const sobra = (v: number) => (v >= 0 ? `Sobrou: ${fMe(v)}` : `Faltaram: ${fMe(-v)} (os bilhetes de época já foram pagos em Julho)`);
export function textoPrevisao(v: PublicoVista): string {
  if (v.portaFechada) return 'Jogo à porta fechada';
  return v.previsao ? `Previsão de público: ${v.previsao[0] === v.previsao[1] ? nAdeptos(v.previsao[0]) : `${nAdeptos(v.previsao[0])} a ${nAdeptos(v.previsao[1])}`} (lotação ${nAdeptos(v.lotacao)})` : '';
}

/** Tabela do público da liga (separador das Competições). */
export function htmlTabelaPublico(l: PublicoClube[], escudo: (c: [string, string], w: number) => string, esc: (s: string) => string): string {
  const v = (x: number | null) => (x === null ? '—' : nAdeptos(x));
  return `<section class="c"><h2>Público da época</h2><div class="tab-wrap"><table class="tab-pub"><thead><tr><th>Clube</th><th class="r">Média</th><th class="r">Ocup.</th><th class="r">Melhor<i> / pior</i></th><th class="r pb-l">Pior</th><th class="r">B. época</th></tr></thead><tbody>${l.map((x) =>
    `<tr class="${x.meu ? 'meu' : ''}"><td><span class="clube-lig" data-clube="${esc(x.id)}" role="link" tabindex="0">${escudo(x.cores, 18)} <b>${esc(x.clube)}</b></span></td><td class="r num">${v(x.media)}</td><td class="r num">${x.ocupacao === null ? '—' : `${x.ocupacao}%`}</td><td class="r num">${v(x.melhor)}<i>${v(x.pior)}</i></td><td class="r num pb-l">${v(x.pior)}</td><td class="r num">${nAdeptos(x.titulares)}</td></tr>`).join('')}</tbody></table></div>
    <div class="rot" style="margin-top:8px">Jogos em casa da liga. B. época = bilhetes de época vendidos.</div></section>`;
}
