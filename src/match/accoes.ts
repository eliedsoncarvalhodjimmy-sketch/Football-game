// Valor das acções por jogador (Prompt 13, Bloco 3). Pesos em config/accoes.ts.
// Pré-calculado por jogador (cache) e limpo quando os atributos mudam (evolução mensal, treino,
// afinação): nada se recalcula lance a lance se o atributo não mudou.
import { ACCOES, IDS_ACCOES, PE_FRACO, MARCADORES, type IdAccao, type PesosAccao, type TipoMarcador } from '../config/accoes.ts';
import { IDX, IDX_OCU, N_ATR, N_OCU } from '../config/atributos.ts';
import { DETALHADO as D } from '../config/motor.ts';
import type { PlayerStore } from '../players/store.ts';

export const N_ACCOES = IDS_ACCOES.length;
export const IDX_ACCAO = Object.fromEntries(IDS_ACCOES.map((a, i) => [a, i])) as Record<IdAccao, number>;

/** Pesos densos: [0, N_ATR) atributos visíveis, [N_ATR, N_ATR + N_OCU) ocultos. */
export function pesosDensos(p: PesosAccao): Float32Array {
  const v = new Float32Array(N_ATR + N_OCU);
  for (const [k, x] of Object.entries(p)) {
    if (k in IDX) v[IDX[k as keyof typeof IDX]] += x;
    else if (k in IDX_OCU) v[N_ATR + IDX_OCU[k as keyof typeof IDX_OCU]] += x;
    else throw new Error(`accoes: atributo desconhecido "${k}"`);
  }
  return v;
}

const DENSO_AT: Float32Array[] = IDS_ACCOES.map((a) => pesosDensos(ACCOES[a].ataque));
const DENSO_DEF: (Float32Array | null)[] = IDS_ACCOES.map((a) => {
  const d = (ACCOES[a] as { defesa?: PesosAccao }).defesa;
  return d ? pesosDensos(d) : null;
});
const COM_PE: boolean[] = IDS_ACCOES.map((a) => !!(ACCOES[a] as { pe?: boolean }).pe);

function soma(st: PlayerStore, j: number, w: Float32Array): number {
  const a = j * N_ATR, o = j * N_OCU;
  let s = 0;
  for (let k = 0; k < N_ATR; k++) if (w[k]) s += w[k] * st.atr[a + k];
  for (let k = 0; k < N_OCU; k++) if (w[N_ATR + k]) s += w[N_ATR + k] * st.ocu[o + k];
  return s;
}

/** Factor do pé fraco (1 = ambidestro perfeito): uso × perda × (forte − fraco) / 19. */
export function factorPeFraco(st: PlayerStore, j: number): number {
  const fraco = Math.min(st.peEsq[j], st.peDir[j]), forte = Math.max(st.peEsq[j], st.peDir[j]);
  return 1 - PE_FRACO.uso * PE_FRACO.perda_maxima * Math.max(0, forte - fraco) / 19;
}

/** Valor (1–20) de um jogador numa acção, a atacar/executar ou a defender. Sem cache. */
export function valorAccao(st: PlayerStore, j: number, a: IdAccao, lado: 'at' | 'def' = 'at'): number {
  const i = IDX_ACCAO[a];
  const w = lado === 'at' ? DENSO_AT[i] : DENSO_DEF[i];
  if (!w) return 0;
  const v = soma(st, j, w);
  return lado === 'at' && COM_PE[i] ? v * factorPeFraco(st, j) : v;
}

/** Duelo: P(ganha quem executa) = 0,5 + K × (ataque − defesa), com a diferença limitada a ±10. */
export function duelo(ataque: number, defesa: number): number {
  const d = ataque - defesa;
  return 0.5 + D.K * (d < -D.diferenca_max ? -D.diferenca_max : d > D.diferenca_max ? D.diferenca_max : d);
}

/**
 * Cache dos valores das acções por jogador: Float32Array (jogador × acção × lado).
 * Calcula-se na primeira leitura; `limpar()` quando mudam atributos (o mundo chama-o com a cache dos ratings).
 */
export class CacheAccoes {
  private v = new Float32Array(0);
  private ok = new Uint8Array(0);
  calculos = 0;

  constructor(private st: PlayerStore) {}

  private garantir(j: number) {
    if (j < this.ok.length) return;
    const n = Math.max(j + 1, this.st.n, Math.ceil(this.ok.length * 1.5));
    const v = new Float32Array(n * N_ACCOES * 2), ok = new Uint8Array(n);
    v.set(this.v); ok.set(this.ok);
    this.v = v; this.ok = ok;
  }

  private preencher(j: number) {
    this.garantir(j);
    if (this.ok[j]) return;
    const b = j * N_ACCOES * 2, pf = factorPeFraco(this.st, j);
    for (let i = 0; i < N_ACCOES; i++) {
      this.v[b + 2 * i] = soma(this.st, j, DENSO_AT[i]) * (COM_PE[i] ? pf : 1);
      this.v[b + 2 * i + 1] = DENSO_DEF[i] ? soma(this.st, j, DENSO_DEF[i]!) : 0;
    }
    this.ok[j] = 1;
    this.calculos++;
  }

  at(j: number, a: IdAccao): number {
    this.preencher(j);
    return this.v[j * N_ACCOES * 2 + 2 * IDX_ACCAO[a]];
  }

  def(j: number, a: IdAccao): number {
    this.preencher(j);
    return this.v[j * N_ACCOES * 2 + 2 * IDX_ACCAO[a] + 1];
  }

  /** Um jogador mudou (treino, evolução): recalcula na próxima leitura. */
  invalidar(j: number) {
    if (j < this.ok.length) this.ok[j] = 0;
  }

  limpar() {
    this.ok.fill(0);
  }
}

/**
 * Marcadores de bolas paradas: os melhores pela acção (penáltis, livres, cantos, lançamentos).
 * `fixo` (escolha do utilizador no seu clube) passa à frente quando está em campo.
 */
export function escolherMarcador(st: PlayerStore, emCampo: readonly number[], tipo: TipoMarcador, fixo?: number, excluirGr = true, cache?: CacheAccoes): number {
  if (fixo !== undefined && fixo >= 0 && emCampo.includes(fixo)) return fixo;
  const a = MARCADORES[tipo];
  let melhor = emCampo[0], v = -1;
  for (const j of emCampo) {
    if (excluirGr && st.posNat[j] === 0) continue;
    const x = cache ? cache.at(j, a) : valorAccao(st, j, a);
    if (x > v) { v = x; melhor = j; }
  }
  return melhor;
}
