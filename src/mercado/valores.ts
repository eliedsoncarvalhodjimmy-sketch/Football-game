// Prompt 25: valor de mercado com estado (como o Transfermarkt). O valor de cada jogador fica guardado e só muda nas
// actualizações trimestrais (8 de Setembro, Dezembro, Março e Junho): o alvo do modelo (valorModelo.ts) com a forma e as
// lesões longas, suavizado (60% alvo + 40% anterior), limitado a ±8% (±25% com um gatilho explícito), puxado pelas
// transferências (âncora limitada) e arredondado como no mercado. Números em config/valorMercado.ts.
import { VALOR_MERCADO as VM } from '../config/valorMercado.ts';
import { VALOR as V } from '../config/valor.ts';
import { NXGN } from '../config/nxgn.ts';
import { tabelaRanking, valorModelo, valorModeloRapido } from './valorModelo.ts';
import type { World } from '../engine/world.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Arredondamento do mercado (25 mil, 100 mil, 500 mil, 1 M€, 5 M€ conforme o valor). */
export function arredondarValor(v: number): number {
  const A = VM.arredondamento;
  for (let i = 0; i < A.length; i++) if (v < A[i][0]) return Math.max(VM.minimo, Math.round(v / A[i][1]) * A[i][1]);
  return v;
}
/** Escalão do clube (0 gigante … 3 pequeno) pela reputação. */
function escalaoIdx(rep: number): number {
  const E = VM.escaloes_clube;
  return rep >= E.gigante ? 0 : rep >= E.grande ? 1 : rep >= E.medio ? 2 : 3;
}

const LR = new WeakMap<World, Float32Array>();
/** Tabela do ranking do mundo (a da última actualização; sem mercado, calculada uma vez). */
export function rankingValor(w: World): Float32Array {
  const vm = w.mercado?.valores;
  if (vm && vm.ultima > 0) return vm.lr;
  let lr = LR.get(w);
  if (!lr) { lr = tabelaRanking(w); LR.set(w, lr); }
  return lr;
}

/** Propensão a lesões (oculto): o mercado desconta quem passa meses lesionado (pedido do utilizador, 17/12/2026). */
function fPropensao(w: World, j: number): number {
  const les = w.jogadores!.oculto(j, 'les');
  return les >= V.lesoes.a_partir ? Math.max(V.lesoes.minimo, 1 - V.lesoes.por_ponto * (les - V.lesoes.a_partir + 1)) : 1;
}

/** Valor-alvo (€, sem arredondar): modelo × propensão a lesões × NXGN × inflação, com tecto. `formaLn` (ln F_forma) entra
 *  na guarda de coerência; `lesao` é o F_lesão da actualização. */
export function valorAlvo(w: World, j: number, dia: number, inflacao = w.economia?.inflacao ?? 1, formaLn = 0, lesao = 1, f?: Record<string, number>): number {
  const fn = w.nxgn?.naLista(j) ? 1 + NXGN.valor : 1;
  const lr = rankingValor(w);
  const v = (f ? valorModelo(w, j, dia, lr, f, formaLn) : valorModeloRapido(w, j, dia, lr, formaLn)) * fPropensao(w, j) * fn * lesao * inflacao;
  return clamp(v, VM.minimo, VM.tecto);
}

/** F_lesão: só as lesões longas (dias de baixa que faltam). */
export function fLesao(diasFora: number): number {
  const L = VM.lesao;
  if (diasFora < L.a_partir) return 1;
  return L.minimo - (L.minimo - L.fundo) * Math.min(1, (diasFora - L.a_partir) / (L.maximo_dias - L.a_partir));
}

export interface ResumoActualizacao {
  dia: number;
  /** Top 100 (pelo valor novo): iguais, a subir, a descer. */
  iguais: number; sobem: number; descem: number;
  /** Jogadores com gatilho (variação até ±25%), com âncora aplicada, e a taxa de inversão de sinal. */
  gatilhos: number; ancoras: number; inversoes: number;
  /** Gatilhos por tipo: lesão longa, salto de OVR, mudança de escalão de clube, fim de contrato, forma excepcional. */
  porGatilho: [number, number, number, number, number];
  /** Mediana dos 1000 mais valiosos e a variação face à anterior (aviso acima de VM.aviso_mediana). */
  medianaTop: number; variacaoMediana: number; aviso: boolean;
}

export class ValoresMercado {
  cap = 0;
  /** Valor actual (€; 0 = ainda sem valor guardado: conta o alvo), máximo da carreira e dia da última mudança. */
  valor = new Float64Array(0);
  maximo = new Float64Array(0);
  diaValor = new Int32Array(0);
  /** Último preço de transferência desde a última actualização (âncora; 0 = nenhum). */
  pago = new Float64Array(0);
  /** Na última actualização: OVR, escalão do clube (0 gigante … 3 pequeno, −1 sem clube), minutos, jogos e notas da
   *  época (para a forma do trimestre) e o sinal da variação (inversões). */
  ovr = new Uint8Array(0);
  escalao = new Int8Array(0);
  minutos = new Uint16Array(0);
  jogos = new Uint16Array(0);
  notas = new Int32Array(0);
  sinal = new Int8Array(0);
  /** ln do lugar no ranking por OVR (da última actualização). */
  lr = new Float32Array(121);
  ultima = 0;
  resumos: ResumoActualizacao[] = [];

  garantir(n: number) {
    if (n <= this.cap) return;
    const novo = Math.max(n, Math.ceil(this.cap * 1.5) || 1024);
    for (const [k, v] of Object.entries(this)) {
      if (!ArrayBuffer.isView(v) || k === 'lr') continue;
      const a = v as Int32Array;
      const b = new (a.constructor as new (n: number) => Int32Array)(novo);
      b.set(a);
      (this as Record<string, unknown>)[k] = b;
    }
    this.cap = novo;
  }

  /** Preço de uma transferência (âncora da próxima actualização). */
  transferencia(j: number, preco: number) {
    this.garantir(j + 1);
    if (preco > 0) this.pago[j] = preco;
  }

  /** Valores iniciais: o alvo de cada jogador (sem forma nem histórico) e as referências da próxima actualização. */
  iniciar(w: World, dia: number) {
    const st = w.jogadores!;
    this.garantir(st.cap);
    this.lr = tabelaRanking(w) as Float32Array<ArrayBuffer>;
    this.ultima = dia;
    const infl = w.economia?.inflacao ?? 1;
    for (let j = 0; j < st.n; j++) {
      if (st.clube[j] === -2) continue;
      const v = arredondarValor(valorAlvo(w, j, dia, infl));
      this.valor[j] = v; this.maximo[j] = v; this.diaValor[j] = dia;
      this.fotografar(w, j);
    }
  }

  private fotografar(w: World, j: number) {
    const st = w.jogadores!, c = st.clube[j];
    this.ovr[j] = Math.min(255, st.ovrNat(j));
    this.escalao[j] = c >= 0 ? escalaoIdx(w.reputacao[c]) : -1;
    this.minutos[j] = st.eMinutos[j]; this.jogos[j] = st.eJogos[j]; this.notas[j] = st.eNotas[j];
  }

  /** F_forma (ln) do trimestre: minutos face aos esperados pelo lugar no plantel e nota face à média do clube. */
  private formas(w: World): Float32Array {
    const st = w.jogadores!, F = VM.forma, out = new Float32Array(st.n);
    const dMin = (j: number) => (st.eMinutos[j] >= this.minutos[j] ? st.eMinutos[j] - this.minutos[j] : st.eMinutos[j]);
    const dJog = (j: number) => (st.eJogos[j] >= this.jogos[j] ? st.eJogos[j] - this.jogos[j] : st.eJogos[j]);
    const dNot = (j: number) => (st.eNotas[j] >= this.notas[j] && st.eJogos[j] >= this.jogos[j] ? st.eNotas[j] - this.notas[j] : st.eNotas[j]);
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
      if (!pl.length) continue;
      let maxMin = 0, somaN = 0, somaJ = 0;
      for (const j of pl) { maxMin = Math.max(maxMin, dMin(j)); somaN += dNot(j); somaJ += dJog(j); }
      if (maxMin < 90 * F.jogos_min) continue; // trimestre sem jogos (pausa): sem forma
      const mediaNota = somaJ ? somaN / somaJ : 0;
      pl.forEach((j, i) => {
        const esperado = F.minutos_esperados.find(([ate]) => i < ate)![1];
        const mMin = clamp((dMin(j) / maxMin - esperado) / F.escala_minutos, -1, 1);
        const jg = dJog(j);
        const mNota = jg >= F.jogos_min && mediaNota > 0 ? clamp((dNot(j) / jg - mediaNota) / (10 * F.escala_nota), -1, 1) : 0;
        out[j] = F.peso_minutos * mMin + F.peso_nota * mNota;
      });
    }
    return out;
  }

  /** Actualização trimestral de todos os jogadores. Determinística; devolve o resumo (também guardado). */
  actualizar(w: World, dia: number): ResumoActualizacao {
    const st = w.jogadores!, G = VM.gatilhos, infl = w.economia?.inflacao ?? 1;
    this.garantir(st.cap);
    // O ranking de referência é o da época (refeito na primeira actualização, em Setembro): a evolução dos jovens durante
    // a época enche o topo da escala e, com o ranking refeito a cada trimestre, toda a gente descia sem razão.
    if (new Date(dia * 864e5).getUTCMonth() === VM.actualizacao.meses[0]) this.lr = tabelaRanking(w) as Float32Array<ArrayBuffer>;
    const forma = this.formas(w);
    let gatilhos = 0, ancoras = 0, inversoes = 0, mudaram = 0;
    const porGatilho: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    const antes = new Float64Array(st.n);
    for (let j = 0; j < st.n; j++) {
      if (st.clube[j] === -2) continue;
      const c = st.clube[j];
      const ant = this.valor[j] > 0 ? this.valor[j] : 0;
      antes[j] = ant;
      const fora = Math.max(st.lesaoDias[j], st.indisponivelAte[j] - dia);
      const fl = fLesao(fora);
      const m = forma[j];
      const alvo = valorAlvo(w, j, dia, infl, Math.log(1 + VM.forma.maximo * m), fl);
      if (!ant) { const v = arredondarValor(alvo); this.valor[j] = v; this.maximo[j] = Math.max(this.maximo[j], v); this.diaValor[j] = dia; this.fotografar(w, j); continue; }
      // Gatilhos explícitos das excepções.
      const esc = c >= 0 ? escalaoIdx(w.reputacao[c]) : -1;
      const g0 = fora >= G.lesao_dias, g1 = Math.abs(st.ovrNat(j) - this.ovr[j]) >= G.salto_ovr;
      const g2 = (esc >= 0 && this.escalao[j] >= 0 && Math.abs(esc - this.escalao[j]) >= G.escaloes_clube) || (esc < 0) !== (this.escalao[j] < 0);
      const g3 = c >= 0 && st.fimContrato[j] - dia < G.fim_contrato_dias, g4 = Math.abs(m) >= G.forma_excepcional;
      const gat = g0 || g1 || g2 || g3 || g4;
      if (gat) { gatilhos++; if (g0) porGatilho[0]++; if (g1) porGatilho[1]++; if (g2) porGatilho[2]++; if (g3) porGatilho[3]++; if (g4) porGatilho[4]++; }
      const lim = gat ? VM.variacao_excepcao : VM.variacao_normal;
      let novo = clamp(VM.suavizacao * alvo + (1 - VM.suavizacao) * ant, ant * (1 - lim), ant * (1 + lim));
      // Âncora: uma transferência a um preço plausível puxa o valor (no máximo 15%).
      const p = this.pago[j];
      if (p > 0) {
        const r = p / novo;
        if (r >= VM.ancora.faixa[0] && r <= VM.ancora.faixa[1]) { novo *= 1 + clamp(r - 1, -VM.ancora.maximo, VM.ancora.maximo); ancoras++; }
        this.pago[j] = 0;
      }
      // Banda morta: variações pequenas não mexem no valor (no Transfermarkt muitos ficam iguais).
      if (Math.abs(novo / ant - 1) < VM.banda_morta && !p) novo = ant;
      novo = Math.min(VM.tecto, arredondarValor(novo));
      if (novo !== ant) {
        const s = novo > ant ? 1 : -1;
        if (this.sinal[j] && this.sinal[j] !== s) inversoes++;
        this.sinal[j] = s; mudaram++;
        this.valor[j] = novo; this.diaValor[j] = dia;
        if (novo > this.maximo[j]) this.maximo[j] = novo;
      }
      this.fotografar(w, j);
    }
    // Resumo: dinâmica do top 100 e mediana dos 1000 mais valiosos.
    // (Só os 1000 de cima se ordenam: o limiar sai de uma ordenação numérica dos valores.)
    const vs = new Float64Array(st.n);
    let nv = 0;
    for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0 && this.valor[j] > 0) vs[nv++] = this.valor[j];
    const limiar = nv ? vs.subarray(0, nv).sort()[Math.max(0, nv - 1000)] : 0;
    const ordem: number[] = [];
    for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0 && this.valor[j] > 0 && this.valor[j] >= limiar) ordem.push(j);
    ordem.sort((a, b) => this.valor[b] - this.valor[a] || a - b);
    let iguais = 0, sobem = 0, descem = 0;
    for (const j of ordem.slice(0, 100)) { if (this.valor[j] > antes[j]) sobem++; else if (this.valor[j] < antes[j]) descem++; else iguais++; }
    const top = ordem.slice(0, 1000).map((j) => this.valor[j]);
    const medianaTop = top.length ? top[top.length >> 1] : 0;
    const anterior = this.resumos.length ? this.resumos[this.resumos.length - 1].medianaTop : medianaTop;
    const variacaoMediana = anterior ? medianaTop / anterior - 1 : 0;
    const r: ResumoActualizacao = {
      dia, iguais, sobem, descem, gatilhos, porGatilho, ancoras, inversoes: mudaram ? inversoes / mudaram : 0,
      medianaTop, variacaoMediana, aviso: Math.abs(variacaoMediana) > VM.aviso_mediana,
    };
    this.resumos.push(r);
    if (this.resumos.length > 40) this.resumos.shift();
    this.ultima = dia;
    return r;
  }

  /** É dia de actualização trimestral? */
  static diaDeActualizacao(dia: number): boolean {
    const d = new Date(dia * 864e5);
    return d.getUTCDate() === VM.actualizacao.dia && VM.actualizacao.meses.includes(d.getUTCMonth());
  }
}
