// Prompt 27: linha de tempo declarativa da cerimónia dos prémios (porta do protótipo aprovado). Pura: só lê a vista
// (os resultados gravados) e devolve os passos por ordem. Os tempos estão em config/cerimonia.ts.
// Ordem fixa: abertura; Lev Yashin (nomeados, 5.º e 4.º, final); Golden Boy (nomeados, 30.º–21.º, 20.º–11.º, top 10 um a
// um até ao 4.º, final); transição; Bola de Ouro (igual ao Golden Boy, com mais aparato); quadro-resumo. Antes de
// qualquer classificação aparecem sempre todos os nomeados, por ordem alfabética e sem posições.
import { CERIMONIA_CUTSCENE as CC } from '../../config/cerimonia.ts';
import type { VistaCerimonia, PremioCerimonia } from '../../jogo/vistaCerimonia.ts';

export type Som = 'gala' | 'tick' | 'rufar' | 'win' | null;
/** Fundo: fotografia (se existir no aparelho) ou o troféu desenhado em código. */
export type Fundo = 'abertura' | 'transicao' | 'vencedor' | 'suspense' | 'maos' | null;

interface Base {
  /** Bloco (para "Saltar bloco" e para retomar). */
  bloco: string;
  /** Prémio a que o passo pertence (acento de cor), se algum. */
  premio: string | null;
  cor: string;
  /** Duração em segundos (0 = espera pelo toque: o quadro-resumo). */
  d: number;
  fundo: Fundo;
  som: Som;
  /** Volume da música neste passo (fracção). */
  volume: number;
  /** Rola até ao fim enquanto passa (ecrãs de 10, nomeados). */
  rolar?: boolean;
  /** Bola de Ouro: luzes a apagar no suspense. */
  escuro?: boolean;
}
export type Passo = Base & (
  | { t: 'titulo'; titulo: string; sub: string }
  | { t: 'nomeados' }
  /** Lugares `de`..`ate` (1 = vencedor), mostrados do pior para o melhor. */
  | { t: 'lista'; de: number; ate: number; titulo: string }
  | { t: 'cartao'; lugar: number }
  /** Suspense: `lugares` ainda por revelar (3 = silhuetas; 2 = rosto e nome visíveis). */
  | { t: 'suspense'; lugares: number[]; texto: string }
  | { t: 'vence' }
  | { t: 'transicao' }
  | { t: 'resumo' }
);

const T = CC.tempos, V = CC.volume;

/** Os passos da cerimónia, por ordem. Com menos de 30 (ou 5) nomeados mostra os que houver. */
export function guiao(v: VistaCerimonia): Passo[] {
  const S: Passo[] = [];
  const ouro = CC.cores.melhor_do_mundo;
  S.push({ t: 'titulo', bloco: 'Abertura', premio: null, cor: ouro, d: T.abertura, fundo: 'abertura', som: 'gala', volume: V.normal, titulo: `Ballon d'Or<br>Ceremony · ${v.ano}`, sub: v.data });
  for (const p of v.premios) {
    const bola = p.id === 'melhor_do_mundo', n = p.lista.length;
    const b = { bloco: p.nome, premio: p.id, cor: p.cor };
    if (bola) S.push({ ...b, t: 'transicao', d: T.transicao, fundo: 'transicao', som: 'rufar', volume: V.transicao });
    S.push({ ...b, t: 'titulo', d: T.titulo, fundo: bola ? 'abertura' : null, som: 'gala', volume: V.normal, titulo: bola ? "Ballon d'Or" : p.nome, sub: CC.subtitulos[p.id] ?? '' });
    S.push({ ...b, t: 'nomeados', d: n > 5 ? T.nomeados_muitos : T.nomeados_poucos, fundo: null, som: 'tick', volume: V.normal, rolar: true });
    // Do último ao 11.º em ecrãs de 10 (só no top 30); do 10.º (ou do último, se forem menos) ao 4.º um a um.
    for (const [ate, de, titulo] of [[30, 21, 'Do 30.º ao 21.º'], [20, 11, 'Do 20.º ao 11.º']] as const) {
      const fim = Math.min(ate, n);
      if (n > 10 && fim >= de) S.push({ ...b, t: 'lista', d: T.ecra_10, fundo: null, som: 'tick', volume: V.normal, rolar: true, de, ate: fim, titulo: fim === ate ? titulo : `Do ${fim}.º ao ${de}.º` });
    }
    if (n > 10) S.push({ ...b, t: 'titulo', d: T.top10, fundo: null, som: 'gala', volume: V.normal, titulo: 'Top 10', sub: p.nome });
    for (let l = Math.min(n, 10); l >= 4; l--) S.push({ ...b, t: 'cartao', d: bola ? T.cartao_bola : T.cartao, fundo: null, som: 'tick', volume: V.normal, lugar: l });
    finalistas(S, p, bola);
  }
  S.push({ t: 'resumo', bloco: 'Resumo', premio: null, cor: ouro, d: 0, fundo: 'maos', som: 'gala', volume: V.normal });
  return S;
}

/** Final de cada prémio (igual nos três): suspense entre três; o 3.º; suspense entre os dois que sobram (rosto e nome
 *  visíveis); "O vencedor é..." e o nome, com o 2.º por baixo. */
function finalistas(S: Passo[], p: PremioCerimonia, bola: boolean) {
  const b = { bloco: p.nome, premio: p.id, cor: p.cor, escuro: bola }, x = bola ? T.extra_bola : 0, n = p.lista.length;
  const sus = (lugares: number[], d: number, texto: string): Passo => ({ ...b, t: 'suspense', d, fundo: 'suspense', som: 'rufar', volume: V.suspense, lugares, texto });
  if (n >= 3) {
    S.push(sus([1, 2, 3], T.suspense_tres + x, 'Restam três'));
    S.push(sus([1, 2, 3], T.suspense_terceiro + x, 'Em terceiro lugar...'));
    S.push({ ...b, escuro: false, t: 'cartao', d: T.terceiro, fundo: null, som: 'tick', volume: V.normal, lugar: 3 });
  }
  if (n >= 2) {
    S.push(sus([1, 2], T.suspense_dois + x, 'Restam dois'));
    S.push(sus([1, 2], T.suspense_vencedor + x, 'O vencedor é...'));
  }
  S.push({ ...b, escuro: false, t: 'vence', d: bola ? T.vence_bola : T.vence, fundo: 'vencedor', som: 'win', volume: V.vence });
}

/** Índice do primeiro passo do bloco do passo `i` (para retomar no mesmo bloco e para "Saltar bloco"). */
export function inicioDoBloco(S: Passo[], i: number): number {
  let k = Math.max(0, Math.min(i, S.length - 1));
  while (k > 0 && S[k - 1].bloco === S[k].bloco) k--;
  return k;
}
/** Primeiro passo do bloco seguinte ao do passo `i`. */
export function proximoBloco(S: Passo[], i: number): number {
  let k = i;
  while (k < S.length - 1 && S[k].bloco === S[i].bloco) k++;
  return k;
}
/** Duração total (segundos) — informativa. */
export const duracao = (S: Passo[]) => S.reduce((a, p) => a + p.d, 0);
