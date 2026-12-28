// Fases a eliminar (28/12/2026): cartaz por fase, com um desenho próprio para a Champions (azul com arcos), a Liga Europa
// (preto com ondas laranja), a Conference (preto com hexágonos verdes) e as taças (bordô e dourado). Só HTML e SVG nossos.
import type { EliminatoriaV } from '../jogo/vistasA4.ts';
import { CARTOES_ATE, LUGARES_FASE, temaKO, type TemaKO } from '../config/mataMata.ts';
import { esc } from './ecras.ts';
import { escudo, escudoGenerico, logoCompeticao, svg } from './icones.ts';
import { urlLogoCompeticao } from './logos.ts';

const hex = (x: number, y: number, r: number) => `M${[0, 1, 2, 3, 4, 5].map((k) => `${(x + r * Math.sin((k * Math.PI) / 3)).toFixed(1)} ${(y - r * Math.cos((k * Math.PI) / 3)).toFixed(1)}`).join('L')}Z`;
const FUNDO: Record<TemaKO, string> = {
  // Arcos largos que se afinam (as pontas da estrela) e linhas de luz.
  ucl: `<g fill="#1b36ff" opacity=".5"><path d="M-20 330C70 200 210 120 430 96L430 108C220 136 90 214-14 344Z"/><path d="M252 44C300 150 338 250 372 262C392 330 330 420 226 520L214 512C300 420 352 330 346 270C310 250 280 160 240 50Z"/><path d="M-20 470C120 520 260 540 430 516L430 530C250 556 110 540-20 486Z"/></g>
    <g fill="none" stroke="#38b6ff" stroke-width="1.3" opacity=".55"><path d="M-10 250C90 150 250 60 420 30"/><path d="M60 620C40 420 150 260 420 190"/><path d="M-10 560C140 470 300 470 420 400"/></g>`,
  // Fitas onduladas laranja sobre preto.
  uel: `<defs><linearGradient id="ko-uel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff3d00"/><stop offset=".55" stop-color="#ff7a00"/><stop offset="1" stop-color="#ffb347"/></linearGradient></defs>
    <g fill="url(#ko-uel)"><path opacity=".7" transform="translate(0 -36)" d="M-20 60C80 0 150 120 260 60S400-20 430 20L430 44C380 20 340 60 262 100S90 60-20 110Z"/><path opacity=".32" transform="translate(0 -36)" d="M-20 132C80 80 170 170 270 122S390 60 430 76L430 86C390 78 350 100 272 146S80 120-20 160Z"/><path opacity=".5" d="M-20 520C80 460 170 570 280 520S400 470 430 486L430 520C390 510 350 540 282 566S80 520-20 566Z"/><path opacity=".9" d="M-20 590C100 540 190 630 290 590S400 550 430 560L430 640L-20 640Z"/></g>
    <g fill="none" stroke="#ff8a1f" stroke-width="1" opacity=".4"><path d="M-20 200C90 150 180 240 280 190S390 140 430 150"/><path d="M-20 214C90 166 180 254 280 204S390 154 430 164"/><path d="M-20 440C90 390 180 480 280 430S390 380 430 390"/></g>`,
  // Malha de hexágonos a crescer dos cantos.
  uecl: `<g fill="none" stroke="#1fe06a" stroke-width="2">${[0, 1, 2, 3, 4, 5, 6].map((k) => `<path opacity="${(0.75 - k * 0.09).toFixed(2)}" d="${hex(395, 40, 34 + k * 24)}"/>`).join('')}${[0, 1, 2, 3, 4, 5].map((k) => `<path opacity="${(0.65 - k * 0.09).toFixed(2)}" d="${hex(5, 590, 30 + k * 24)}"/>`).join('')}</g><path fill="#1fe06a" opacity=".9" d="${hex(395, 40, 22)}"/><path fill="#1fe06a" opacity=".8" d="${hex(5, 590, 18)}"/>`,
  // Fitas douradas e confetes.
  copa: `<g fill="#e9bf5b"><path opacity=".55" d="M-20 20C60 60 60 130-20 190L-20 176C40 130 40 74-20 40Z"/><path opacity=".55" d="M420 20C340 60 340 130 420 190L420 176C360 130 360 74 420 40Z"/><path opacity=".3" d="M-20 60C90 90 90 170-20 250L-20 238C70 170 70 100-20 74Z"/><path opacity=".3" d="M420 60C310 90 310 170 420 250L420 238C330 170 330 100 420 74Z"/></g>
    <g fill="#f5d98b" opacity=".6">${[[60, 60, 20], [96, 22, 60], [130, 78, 110], [300, 30, 35], [276, 84, 80], [346, 120, 15], [44, 140, 95], [210, 14, 50], [24, 400, 30], [380, 430, 70], [36, 560, 120], [366, 580, 10], [200, 604, 45]].map(([x, y, a]) => `<rect x="${x}" y="${y}" width="7" height="3" rx="1" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g>`,
};

const lado = (id: string, nome: string, cores: [string, string], w: number, cls: string) => id
  ? { escudo: `<span class="ko-esc ${cls}" data-clube="${esc(id)}" role="link" tabindex="0" aria-label="${esc(nome)}">${escudo(cores, w)}</span>`, nome: `<span class="ko-nome ${cls}${nome.split(/[\s-]/).some((p) => p.length > 10) ? ' longo' : ''}" data-clube="${esc(id)}">${esc(nome)}</span>` }
  : { escudo: `<span class="ko-esc">${escudoGenerico(undefined, w)}</span>`, nome: '<span class="ko-nome fora">A definir</span>' };

const VAZIA: EliminatoriaV = { a: '', b: '', idA: '', idB: '', coresA: ['', ''], coresB: ['', ''], jogos: [], agregado: '', apurado: '', unico: false, meu: false };

const semPen = (r: string) => r.replace(/ \(.+\)/, '');
const troca = (r: string) => r.replace(/(\d+)–(\d+)/g, '$2–$1');

/** A duas mãos, depois da 1.ª: quem recebe a 2.ª mão passa para a esquerda (resultados vistos desse lado). */
export function virada(e: EliminatoriaV): EliminatoriaV {
  if (e.unico || !e.jogos[0]?.res) return e;
  return { ...e, a: e.b, b: e.a, idA: e.idB, idB: e.idA, coresA: e.coresB, coresB: e.coresA, agregado: troca(e.agregado), apurado: e.apurado === 'a' ? 'b' : e.apurado === 'b' ? 'a' : '',
    jogos: e.jogos.map((j) => ({ ...j, res: troca(j.res), casaA: !j.casaA })) };
}

/** Placar: VS antes do 1.º jogo; a duas mãos, depois da 1.ª fica em branco com o agregado por baixo, e depois da 2.ª mostra o
 *  resultado dela e o agregado; penáltis por baixo. */
function placar(e: EliminatoriaV): string {
  const [ida, volta] = e.jogos, ult = e.unico ? ida?.res : volta?.res, pen = /\((.+)\)/.exec(ult ?? '')?.[1] ?? '';
  if (!ida?.res) return '<b class="ko-vs">VS</b>';
  const agr = e.unico ? '' : `<small class="ko-agr">(agr. ${e.agregado || semPen(ida.res)})</small>`;
  return `${ult ? `<b class="ko-res">${semPen(ult)}</b>` : '<b class="ko-res ko-branco" aria-label="2.ª mão por jogar"><i></i>–<i></i></b>'}${agr}${pen ? `<small>${pen}</small>` : ''}`;
}

/** Uma eliminatória: `cartao` (quadrados com os escudos) ou faixa. */
function eliminatoria(x: EliminatoriaV, cartao: boolean, final: boolean): string {
  const e = virada(x), w = final ? 84 : cartao ? 64 : 40, k = (l: 'a' | 'b') => (!e.apurado ? '' : e.apurado === l ? 'ap' : 'fora');
  const A = lado(e.idA, e.a, e.coresA, w, k('a')), B = lado(e.idB, e.b, e.coresB, w, k('b')), meio = `<span class="ko-meio">${placar(e)}</span>`;
  const maos = e.jogos.map((j, i) => `<span>${e.unico ? '' : `${i + 1}.ª mão · `}${j.data}${j.res && !e.unico && i === 0 ? ` · <b>${j.res}</b>` : ''}</span>`).join('');
  const rodape = maos ? `<div class="ko-maos">${maos}</div>` : '';
  if (!cartao) return `<div class="ko-faixa ${e.meu ? 'meu' : ''}"><div class="ko-linha">${A.escudo}${A.nome}${meio}${B.nome}${B.escudo}</div>${rodape}</div>`;
  return `<div class="ko-cartao ${e.meu ? 'meu' : ''} ${final ? 'final' : ''}"><div class="ko-quadros">${A.escudo}${meio}${B.escudo}</div><div class="ko-nomes">${A.nome}${B.nome}</div>${rodape}</div>`;
}

/** Em que ponto está a fase: por sortear, 1.ª mão, 2.ª mão, jogo único ou decidida. */
export function estadoFase(l: EliminatoriaV[]): string {
  if (!l.length) return 'Por sortear';
  if (l.every((e) => e.apurado)) return l.length === 1 ? 'Decidida' : 'Apurados';
  if (l.every((e) => e.unico)) return 'Jogo único';
  return l.some((e) => !e.jogos[0]?.res) ? '1.ª mão' : '2.ª mão';
}

/** Cartaz de uma fase a eliminar. `id` e `nome` são os da competição (tema e logo). */
export function htmlFaseKO(id: string, nome: string, fase: string, eliminatorias: EliminatoriaV[]): string {
  const tema = temaKO(id), final = fase === 'Final', base = id.split('_')[0];
  const l = eliminatorias.length ? [...eliminatorias].sort((a, b) => Number(b.meu) - Number(a.meu)) : Array.from({ length: LUGARES_FASE[fase] ?? 0 }, () => VAZIA);
  const cartao = l.length <= CARTOES_ATE, campeao = final && l[0]?.apurado ? (l[0].apurado === 'a' ? l[0].a : l[0].b) : '';
  const logo = urlLogoCompeticao(id) ? logoCompeticao(id, nome, 54) : urlLogoCompeticao(base) ? logoCompeticao(base, nome, 54) : `<span class="ko-taca" aria-hidden="true">${svg('taca')}</span>`;
  return `<section class="ko ko-${tema}"><svg class="ko-fundo" viewBox="0 0 400 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${FUNDO[tema]}</svg>
    <header class="ko-topo">${logo}<small>${esc(nome.replace(/ \(.+\)$/, ''))}</small><h2>${esc(fase)}</h2><span>${campeao ? `Vencedor: ${esc(campeao)}` : final && !eliminatorias.length ? 'Por disputar' : estadoFase(eliminatorias)}</span></header>
    <div class="ko-lista ${cartao ? 'cartoes' : 'faixas'}">${l.map((e) => eliminatoria(e, cartao, final && l.length === 1)).join('')}</div></section>`;
}
