// Carreira dos jogadores (18/12/2026): jogos, golos e assistências pelo clube e jogos e golos pela selecção A.
// Um só ponto de registo por jogo ("fecho de jogo"), nos dois motores de jogos que existem:
//   · clubes (liga, taças, supertaças, provas europeias): Temporada.simularOnze → fecharJogoClube (motor rápido e 2D);
//   · selecções A (qualificações, fases finais, Liga das Nações, amigáveis): MundoSelecoes.jogar → fecharJogoSelecao.
// Cada fecho marca o jogo (`fechado`): um segundo fecho do mesmo jogo não conta nada (idempotente pelo jogo).
// Totais da carreira no PlayerStore (cJogos, cGolos, cAssist, internacionalizacoes, selGolos) e a época corrente pela
// selecção (eSelJogos, eSelGolos); o registo por época (todas as épocas jogadas) é esta tabela compacta.
import { ESTIMATIVA_CARREIRA as E, MARCOS_CARREIRA as M } from '../config/carreira.ts';
import { POSICOES } from '../config/papeis.ts';
import { N_ATR, IDX } from '../config/atributos.ts';
import type { PlayerStore } from './store.ts';
import type { World } from '../engine/world.ts';

/** Um jogo que se fecha uma vez. */
export interface Fechavel { fechado?: 1 }
export interface MarcoCarreira { dia: number; j: number; tipo: 'internacionalizacoes' | 'golos_carreira' | 'golos_selecao' | 'recorde_selecao'; n: number; eq?: string }
export interface EpocaCarreira { epoca: number; clube: number; jogos: number; golos: number; assist: number; selJogos: number; selGolos: number }

const U16 = E.maximo;
const mais = (a: Uint16Array, j: number, n = 1) => { a[j] = Math.min(U16, a[j] + n); };
const mais8 = (a: Uint8Array, j: number, n = 1) => { a[j] = Math.min(255, a[j] + n); };

/** Registo por época (estrutura de arrays, cresce por duplicação): uma linha por jogador e época em que jogou. */
export class CarreiraEpocas {
  n = 0;
  rJog = new Int32Array(1024); rAnt = new Int32Array(1024); rClube = new Int32Array(1024); rEpoca = new Uint16Array(1024);
  rJogos = new Uint8Array(1024); rGolos = new Uint8Array(1024); rAssist = new Uint8Array(1024); rSelJogos = new Uint8Array(1024); rSelGolos = new Uint8Array(1024);
  /** Última linha de cada jogador (−1 = nenhuma). */
  ult = new Int32Array(0);
  /** Marcos por noticiar (a imprensa tira-os à semana). */
  marcos: MarcoCarreira[] = [];
  /** Recorde de golos de cada selecção (nome do país → golos e recordista). */
  recordes = new Map<string, { n: number; j: number }>();

  private crescer() {
    const k = this.rJog.length * 2;
    for (const c of ['rJog', 'rAnt', 'rClube', 'rEpoca', 'rJogos', 'rGolos', 'rAssist', 'rSelJogos', 'rSelGolos'] as const) {
      const a = this[c], b = new (a.constructor as new (n: number) => typeof a)(k);
      b.set(a as never); (this as Record<string, unknown>)[c] = b;
    }
  }

  /** Fim da época de um grupo de calendário: uma linha para cada jogador com jogos pelo clube (os de `clubeJs`) e, se
   *  `selecao` (o grupo de Agosto a Maio, o das janelas FIFA), pela selecção — que então se zera. */
  fecharEpoca(st: PlayerStore, epoca: number, clubeJs: Set<number>, selecao: boolean) {
    if (this.ult.length < st.n) { const u = new Int32Array(st.cap).fill(-1); u.set(this.ult); this.ult = u; }
    for (let j = 0; j < st.n; j++) {
      const clube = clubeJs.has(j) && st.eJogos[j] > 0, sel = selecao && st.eSelJogos[j] > 0;
      if (!clube && !sel) continue;
      if (this.n === this.rJog.length) this.crescer();
      const i = this.n++;
      this.rJog[i] = j; this.rAnt[i] = this.ult[j]; this.ult[j] = i; this.rEpoca[i] = epoca; this.rClube[i] = clube ? st.clube[j] : -1;
      this.rJogos[i] = clube ? Math.min(255, st.eJogos[j]) : 0; this.rGolos[i] = clube ? Math.min(255, st.eGolos[j]) : 0; this.rAssist[i] = clube ? Math.min(255, st.eAssist[j]) : 0;
      this.rSelJogos[i] = sel ? st.eSelJogos[j] : 0; this.rSelGolos[i] = sel ? st.eSelGolos[j] : 0;
    }
    if (selecao) { st.eSelJogos.fill(0); st.eSelGolos.fill(0); }
  }

  /** Épocas de um jogador, da mais recente para a mais antiga. */
  epocas(j: number): EpocaCarreira[] {
    const out: EpocaCarreira[] = [];
    for (let i = j < this.ult.length ? this.ult[j] : -1; i >= 0; i = this.rAnt[i]) {
      out.push({ epoca: this.rEpoca[i], clube: this.rClube[i], jogos: this.rJogos[i], golos: this.rGolos[i], assist: this.rAssist[i], selJogos: this.rSelJogos[i], selGolos: this.rSelGolos[i] });
    }
    return out;
  }

  /** Bytes ocupados (capacidade alocada). */
  bytes(): number {
    return this.rJog.length * (4 + 4 + 4 + 2 + 5) + this.ult.byteLength;
  }
}

/** Marcos de um contador que passou de `antes` para `depois`. */
function marcos(c: CarreiraEpocas | null, dia: number, j: number, tipo: MarcoCarreira['tipo'], lista: number[], antes: number, depois: number) {
  if (!c) return;
  for (const m of lista) if (antes < m && depois >= m) c.marcos.push({ dia, j, tipo, n: m });
}

/** Fecho de um jogo de clube: quem jogou (titulares e suplentes usados), golos (sem autogolos) e assistências. */
export function fecharJogoClube(w: World, jogo: Fechavel, dia: number, lados: { participantes: number[]; marcadores: number[]; assistencias: number[] }[]): boolean {
  if (jogo.fechado) return false;
  jogo.fechado = 1;
  const st = w.jogadores!, c = w.carreiras;
  for (const l of lados) {
    for (const j of l.participantes) mais(st.cJogos, j);
    for (const j of l.marcadores) { const a = st.cGolos[j]; mais(st.cGolos, j); marcos(c, dia, j, 'golos_carreira', M.golos_carreira, a, st.cGolos[j]); }
    for (const j of l.assistencias) mais(st.cAssist, j);
  }
  return true;
}

/** Fecho de um jogo da selecção A (os dois lados): uma internacionalização a quem entrou em campo (titulares e suplentes
 *  usados) e os golos (sem autogolos nem penáltis do desempate). */
export function fecharJogoSelecao(w: World, jogo: Fechavel, dia: number, lados: { eq: string; jogaram: Iterable<number>; golos: Map<number, number> }[]): boolean {
  if (jogo.fechado) return false;
  jogo.fechado = 1;
  const st = w.jogadores!, c = w.carreiras;
  for (const { eq, jogaram, golos } of lados) for (const j of jogaram) {
    const a = st.internacionalizacoes[j];
    mais(st.internacionalizacoes, j); mais8(st.eSelJogos, j);
    marcos(c, dia, j, 'internacionalizacoes', M.internacionalizacoes, a, st.internacionalizacoes[j]);
    const g = golos.get(j) ?? 0;
    if (!g) continue;
    const ag = st.selGolos[j];
    mais(st.selGolos, j, g); mais8(st.eSelGolos, j, g);
    marcos(c, dia, j, 'golos_selecao', M.golos_selecao, ag, st.selGolos[j]);
    if (c) {
      // Recorde da selecção: só se noticia quando passa outro jogador (o recordista a somar golos não é notícia).
      const rec = c.recordes.get(eq) ?? { n: 0, j: -1 };
      if (st.selGolos[j] > rec.n) { if (rec.j !== j && st.selGolos[j] >= M.recorde_minimo) c.marcos.push({ dia, j, tipo: 'recorde_selecao', n: st.selGolos[j], eq }); c.recordes.set(eq, { n: st.selGolos[j], j }); }
    }
  }
  return true;
}

const interp = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return va + ((x - a) / (b - a)) * (vb - va); }
  return pts[pts.length - 1][1];
};

/** Números iniciais (os ficheiros não trazem jogos nem golos de carreira): estimados pela idade, posição e nível, e
 *  marcados (carEstimada: 1 = clube, 2 = golos pela selecção). Determinístico, sem sorteios. Os recém-gerados ficam a zero. */
export function iniciarCarreira(w: World, dia: number) {
  const st = w.jogadores!;
  w.carreiras ??= new CarreiraEpocas();
  for (let j = 0; j < st.n; j++) {
    const anos = Math.max(0, st.idade(j, dia) - E.idade_inicio);
    const pos = POSICOES[st.posNat[j]];
    const jogos = Math.round(anos * interp(E.jogos_por_epoca, st.ovrNat(j)));
    const tg = (E.golos_por_jogo[pos] ?? 0) * (st.atr[j * N_ATR + IDX.fin] / 14), ta = (E.assist_por_jogo[pos] ?? 0) * (st.atr[j * N_ATR + IDX.pas] / 14);
    st.cJogos[j] = Math.min(U16, jogos); st.cGolos[j] = Math.min(U16, Math.round(jogos * tg)); st.cAssist[j] = Math.min(U16, Math.round(jogos * ta));
    st.selGolos[j] = Math.min(U16, Math.round(st.internacionalizacoes[j] * tg * E.factor_selecao));
    st.carEstimada[j] = (anos > 0 ? 1 : 0) | (st.selGolos[j] > 0 || st.intEstimada[j] ? 2 : 0);
  }
  // Recorde de cada selecção (para as notícias de recorde): o melhor marcador actual de cada país.
  for (let j = 0; j < st.n; j++) {
    const p = st.paises[st.pais[j]];
    if (st.selGolos[j] > (w.carreiras.recordes.get(p)?.n ?? 0)) w.carreiras.recordes.set(p, { n: st.selGolos[j], j });
  }
}
