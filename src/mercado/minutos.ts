// Prompt 18, Bloco 2: tempo de jogo — necessidade, expectativa e défice de minutos de cada jogador.
// Calculado uma vez por mês (dia 8, com o mercado) para quem está num plantel; a decisão do jogador e a escolha do
// destino dos empréstimos usam estes valores guardados (nada percorre os planteis por semana).
import { MINUTOS as K } from '../config/minutos.ts';
import { POSICOES } from '../config/papeis.ts';
import { quedaMoral } from '../staff/balneario.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export class MinutosJogadores {
  cap = 0;
  /** Minutos do último mês fechado (copiados no dia 1, antes de o contador do mês ser zerado). */
  ultimo = new Uint16Array(0);
  /** Expectativa de minutos no clube actual (fracção, guardada no mês). */
  expectativa = new Float32Array(0);
  /** Défice acumulado (0–3). */
  defice = new Float32Array(0);
  /** Meses seguidos sem minutos (para os avisos ao utilizador). */
  mesesSem = new Uint8Array(0);
  /** Meses seguidos com a promessa de minutos do empréstimo por cumprir. */
  promessaFalhada = new Uint8Array(0);

  constructor(private w: World, private m: Mercado) {}

  garantir(n: number) {
    if (n <= this.cap) return;
    const novo = Math.max(n, Math.ceil(this.cap * 1.5) || 1024);
    const g = <T extends Uint16Array | Float32Array | Uint8Array>(a: T, C: new (n: number) => T): T => { const b = new C(novo); b.set(a); return b; };
    this.ultimo = g(this.ultimo, Uint16Array); this.expectativa = g(this.expectativa, Float32Array); this.defice = g(this.defice, Float32Array);
    this.mesesSem = g(this.mesesSem, Uint8Array); this.promessaFalhada = g(this.promessaFalhada, Uint8Array);
    this.cap = novo;
  }

  /** Dia 1: guarda os minutos do mês que fechou (o mercado só os lê no dia 8). */
  fecharMes() {
    const st = this.w.jogadores!;
    this.garantir(st.minMes.length);
    this.ultimo.set(st.minMes.subarray(0, Math.min(st.minMes.length, this.ultimo.length)));
  }

  /** Fracção de minutos do último mês fechado. */
  /** `ref`: minutos que a equipa jogou nesse mês (sem ele, um mês cheio). */
  parteUltimo(j: number, ref: number = K.referencia_mes): number { return j < this.cap ? Math.min(1, this.ultimo[j] / Math.max(1, Math.min(K.referencia_mes, ref))) : 0; }

  /** Necessidade de minutos (fracção desejada): máxima nos sub-21 e jovens de potencial alto, baixa nos veteranos. */
  necessidade(j: number, dia: number): number {
    const st = this.w.jogadores!, N = K.necessidade, idade = st.idade(j, dia);
    const base = idade <= 21 ? N.sub21 : idade <= 23 ? (st.pot[j] >= st.ovrNat(j) + K.potencial_alto ? N.ate23_potencial : N.ate23) : idade <= 27 ? N.ate27 : idade <= 31 ? N.ate31 : N.veterano;
    return clamp(base + K.necessidade_ambicao * (st.oculto(j, 'amb') - 10), 0.1, 1);
  }

  /** Ajuste da expectativa de um sub-21 num clube: treinador que aposta em jovens, filosofia do arquétipo. */
  private ajusteJovem(j: number, c: number, dia: number): number {
    const st = this.w.jogadores!;
    if (st.idade(j, dia) > 21) return 0;
    const tj = this.w.motor?.treinadores[c]?.atributos.jovens ?? 10;
    return K.expectativa_jovens_treinador * (tj - 10) + (K.expectativa_arquetipo[this.w.economia?.ia?.arquetipo[c] ?? ''] ?? 0);
  }

  /** Expectativa pelo plano do clube actual (lugar de titular, profundidade ou sem lugar). */
  expectativaPlano(j: number, dia: number): number {
    const c = this.w.jogadores!.clube[j];
    if (c < 0) return 0;
    const l = this.m.planos.porClube.get(c)?.lugar.get(j);
    const E = K.expectativa;
    return clamp((l ? (l.titular ? E.titular : E.profundidade) : E.sem_lugar) + this.ajusteJovem(j, c, dia), 0, 1);
  }

  /** Expectativa num destino: OVR na posição natural face ao titular mais fraco dessa posição no plano do destino. */
  expectativaDestino(j: number, d: number, dia: number): number {
    const st = this.w.jogadores!, D = K.destino;
    const plano = this.m.planos.porClube.get(d);
    const pos = POSICOES[st.posNat[j]];
    let base: number;
    let tit = Infinity;
    if (plano) for (const l of plano.lugar.values()) if (l.titular && l.pos === pos && l.nivel < tit) tit = l.nivel;
    if (tit < Infinity) {
      const dif = st.ovrPos(j, pos) - tit;
      base = dif >= D.titular_margem ? D.titular : dif >= D.rotacao_margem ? D.rotacao : D.banco;
    } else {
      // Sem plano (ou sem titular na posição): pela ordem no plantel do destino.
      const ordem = this.m.plantel(d).filter((x) => st.ovrNat(x) > st.ovrNat(j)).length;
      base = ordem < 11 ? D.titular : ordem < 18 ? D.rotacao : D.banco;
    }
    return clamp(base + this.ajusteJovem(j, d, dia), 0, 1);
  }

  /** Peso dos minutos na decisão do jogador: sobe muito nos jovens; o profissionalismo prioriza o desenvolvimento. */
  pesoMinutos(j: number, dia: number): number {
    const st = this.w.jogadores!;
    return (1 + K.peso_jovem * Math.max(0, this.necessidade(j, dia) - 0.5) / 0.35) * Math.max(0.5, 1 + K.peso_profissionalismo * (st.oculto(j, 'prof') - 10));
  }

  /** Mês (dia 8): expectativa (plano misturado com a realidade), défice, moral, pedido de saída e meses sem jogar. */
  actualizar(j: number, dia: number, comJogos: boolean, ref: number = K.referencia_mes, parado = false): { pedeSaida: boolean; semMinutos: number } {
    const st = this.w.jogadores!;
    this.garantir(j + 1);
    const real = this.parteUltimo(j, ref);
    const plano = this.expectativaPlano(j, dia);
    const exp = comJogos ? (1 - K.peso_realidade) * plano + K.peso_realidade * real : plano;
    this.expectativa[j] = exp;
    const nec = this.necessidade(j, dia);
    const anos = (st.fimContrato[j] - dia) / 365;
    const falta = Math.max(0, nec - (comJogos ? real : exp)) * (anos >= 0 && anos < 1 ? K.defice_contrato : 1);
    // Férias e lesões não contam: o défice fica como estava (25/12/2026).
    const d = parado ? this.defice[j] : clamp(this.defice[j] * K.defice_esquecimento + falta, 0, K.defice_max);
    this.defice[j] = d;
    if (!parado && d >= K.defice_moral) st.moral[j] = Math.max(1, st.moral[j] - quedaMoral(this.w, st.clube[j], j, 1, dia));
    if (comJogos) this.mesesSem[j] = real < K.sem_minutos && nec >= 0.6 ? Math.min(255, this.mesesSem[j] + 1) : 0;
    return { pedeSaida: d >= K.defice_pede_saida, semMinutos: this.mesesSem[j] };
  }
}
