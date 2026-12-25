// Dívida por contratos (Prompt 12, Bloco 1): cada clube tem contratos com credores (dono, banco, clubes e atletas,
// acordos laborais, fisco, câmara). Prestações constantes, pagas ao mês; juros na rubrica "juros", capital à caixa.
// Os saldos agregados antigos (dividaBanco, dividaDono) continuam a ser os do motor: ficam sincronizados com os contratos
// (e um valor mexido por fora — financas.csv, testes, perdões — é reconciliado nos contratos). Lógica pura e determinística.
import { Rng } from '../core/rng.ts';
import { DEF_CREDOR, juroPorte, DIVIDA_GERADA, GERACAO_DIVIDA as G, ATRASOS, type Credor } from '../config/dividas.ts';
import { DIVIDA_INICIAL as DI } from '../config/divida.ts';
import type { ClubStore } from '../club/store.ts';

export type Garantia = 'tv' | 'bilheteira' | 'estadio' | 'aval_dono';

export interface ContratoDivida {
  id: string;
  credor: Credor;
  /** Descrição do contrato (ex.: "Empréstimo bancário", "Parcelamento fiscal"). */
  tipo: string;
  original: number;
  /** Capital em falta. */
  capital: number;
  /** Juro mensal (fracção). */
  juro: number;
  prestOriginal: number;
  prestacao: number;
  /** Meses que faltam (prestações por pagar, incluindo a do pagamento final). */
  meses: number;
  /** Pagamento final no último mês (inclui os juros diferidos); 0 se não houver. */
  final: number;
  /** Meses de carência que faltam (só juros). */
  carencia: number;
  garantias: Garantia[];
  /** Prestações em atraso (caixa negativa no fim do mês, depois do financiamento). */
  atrasos: number;
  /** Bloco 6: a prestação deste mês ficou por pagar (caixa negativa depois dela) e meses seguidos em atraso. */
  porPagar?: boolean;
  emAtraso?: number;
  renegociacoes: number;
  /** Dia da última renegociação (0 = nunca) e dia até ao qual não se pode pedir nova (espera). */
  ultimaReneg: number;
  esperaAte: number;
  /** Relação com o credor (0–20, 10 neutra). */
  relacao: number;
  inicio: number;
  /** 'carteira': empréstimo do Presidente (utilizador) ao clube, pago à carteira pessoal. */
  origem: 'gerado' | 'manual' | 'jogo' | 'carteira';
  /** Acordo renegociado falhado: caducou, juro agravado, sem renegociar até ao dia. */
  caducou?: boolean;
  /** Último acordo: quem o fez e se ignorou um aviso grave do director (para a avaliação da direcção). */
  acordo?: { origem: 'utilizador' | 'director' | 'ia'; avisoIgnorado: boolean };
}

/** Prestação constante: P = C·i / (1 − (1+i)^−n); com pagamento final B: P = (C − B/(1+i)^n)·i / (1 − (1+i)^−n); i = 0: (C − B)/n. */
export function prestacao(C: number, i: number, n: number, B = 0): number {
  if (n <= 0) return C;
  if (i <= 0) return (C - B) / n;
  const f = Math.pow(1 + i, -n);
  return ((C - B * f) * i) / (1 - f);
}

/** Valor presente de n prestações P (e de um pagamento final B) ao juro i. */
export function valorPresente(P: number, i: number, n: number, B = 0): number {
  if (n <= 0) return B;
  if (i <= 0) return P * n + B;
  const f = Math.pow(1 + i, -n);
  return (P * (1 - f)) / i + B * f;
}

/** Pagamento final que, com prestações P durante n meses, liquida C: B = (C − VP(P))·(1+i)^n. */
export function finalPara(C: number, i: number, n: number, P: number): number {
  return Math.max(0, (C - valorPresente(P, i, n)) * Math.pow(1 + i, n));
}

/** Total que falta pagar: carência (só juros), prestações e pagamento final. */
export function totalAPagar(k: Pick<ContratoDivida, 'capital' | 'juro' | 'prestacao' | 'meses' | 'final' | 'carencia'>): number {
  return k.carencia * k.capital * k.juro + k.prestacao * Math.max(0, k.meses - k.carencia) + k.final;
}

/** Amortiza capital de um contrato (sem caixa): baixa a prestação ou encurta o prazo. Devolve o valor amortizado. */
export function amortizarContrato(k: ContratoDivida, v: number, modo: 'prestacao' | 'prazo' = 'prestacao'): number {
  const a = Math.min(k.capital, Math.max(0, v));
  k.capital -= a;
  if (k.capital <= 1) { k.capital = 0; k.meses = 0; k.final = 0; }
  else if (modo === 'prestacao') { k.final = Math.min(k.final, k.capital * Math.pow(1 + k.juro, k.meses)); k.prestacao = Math.max(0, prestacao(k.capital, k.juro, k.meses - k.carencia, k.final)); }
  else {
    // Encurta o prazo: menos meses com a mesma prestação.
    let n = k.meses;
    while (n > 1 && prestacao(k.capital, k.juro, n - 1 - k.carencia, k.final) <= k.prestacao) n--;
    k.meses = n; k.prestacao = Math.max(0, prestacao(k.capital, k.juro, n - k.carencia, k.final));
  }
  return a;
}

/** Juros que faltam pagar (total − capital). */
export const jurosEmFalta = (k: ContratoDivida) => Math.max(0, totalAPagar(k) - k.capital);

const NOMES: Record<Credor, string> = {
  dono: 'Empréstimo do dono', banco: 'Empréstimo bancário', clubes: 'Dívida a clubes e atletas',
  laboral: 'Acordo laboral', fisco: 'Parcelamento fiscal', camara: 'Acordo com a câmara',
};

export function novoContrato(id: string, credor: Credor, capital: number, juro: number, meses: number, dia: number, origem: ContratoDivida['origem'], extra: Partial<ContratoDivida> = {}): ContratoDivida {
  const P = prestacao(capital, juro, meses, extra.final ?? 0);
  return {
    id, credor, tipo: NOMES[credor], original: capital, capital, juro, prestOriginal: P, prestacao: P, meses, final: 0, carencia: 0,
    garantias: [], atrasos: 0, renegociacoes: 0, ultimaReneg: 0, esperaAte: 0, relacao: 10, inicio: dia, origem, ...extra,
  };
}

/** Contratos de dívida de todos os clubes. */
export class Dividas {
  porClube: ContratoDivida[][] = [];
  private seq = 0;

  de(c: number): ContratoDivida[] {
    return (this.porClube[c] ??= []);
  }

  novoId(c: number) {
    return `d${c}-${++this.seq}`;
  }

  soma(c: number, filtro?: (k: ContratoDivida) => boolean): number {
    let s = 0;
    for (const k of this.de(c)) if (!filtro || filtro(k)) s += k.capital;
    return s;
  }

  /** Prestações do próximo mês (o compromisso mensal). */
  compromissoMensal(c: number): number {
    let s = 0;
    for (const k of this.de(c)) if (k.meses > 0) s += k.carencia > 0 ? k.capital * k.juro : k.meses === 1 ? k.prestacao + k.final : k.prestacao;
    return s;
  }

  /** Serviço anual da dívida (prestações dos próximos 12 meses ao ritmo actual); `semDono` deixa de fora o dono. */
  servicoAnual(c: number, semDono = false): number {
    let s = 0;
    for (const k of this.de(c)) if (k.meses > 0 && !(semDono && k.credor === 'dono')) s += k.carencia > 0 ? 12 * k.capital * k.juro : 12 * k.prestacao;
    return s;
  }

  /** Juro anual de todos os contratos (para a despesa prevista). */
  jurosAnuais(c: number): number {
    let s = 0;
    for (const k of this.de(c)) s += 12 * k.capital * k.juro;
    return s;
  }

  // ---------------------------------------------------------------- geração inicial

  /** Contratos iniciais de um clube: o saldo bancário gerado (ou de financas.csv) e as dívidas a outros credores. */
  /** `curtoPrazo` (dívida das folhas, DECISIONS 263): sem dívida gerada a mais; este valor vai para os credores de
   *  médio-curto prazo (o saldo do banco e do dono já vem sem ele). */
  gerarClube(s: ClubStore, c: number, semente: number, idClube: string, dia: number, curtoPrazo?: number) {
    const rng = Rng.de(semente, 'dividas', idClube);
    const receita = Math.max(1, s.receitaPrevista[c]);
    const lista: ContratoDivida[] = (this.porClube[c] = []);
    const fragil = s.dividaBanco[c] > G.fragil_banco * receita;
    const juro = (cr: Credor) => { const [a, b] = DEF_CREDOR[cr].juro; return (cr === 'banco' ? juroPorte(receita) : 1) * (fragil ? a + (b - a) * (0.6 + 0.4 * rng.next()) : a + (b - a) * 0.6 * rng.next()); };
    const aMeio = (k: ContratoDivida) => {
      // Contrato já a meio: o original era maior e a prestação original é a do original.
      const f = G.ja_pago[0] + (G.ja_pago[1] - G.ja_pago[0]) * rng.next();
      k.original = k.capital / (1 - f);
      return k;
    };
    if (s.dividaBanco[c] > 0) {
      const n = rng.int(G.banco_meses[0], G.banco_meses[1]);
      const k = aMeio(novoContrato(this.novoId(c), 'banco', s.dividaBanco[c], juro('banco'), n, dia, s.origem[c] === 'gerado' ? 'gerado' : 'manual'));
      if (rng.chance(G.banco_garantia_tv)) k.garantias.push('tv');
      lista.push(k);
    }
    if (s.dividaDono[c] > 0) lista.push(novoContrato(this.novoId(c), 'dono', s.dividaDono[c], G.dono_juro, G.dono_novo_meses, dia, 'manual'));
    if (curtoPrazo !== undefined) {
      this.gerarCurtoPrazo(lista, c, curtoPrazo, receita, rng, dia, juro);
      this.sincronizar(s, c);
      return;
    }
    for (const [cr, g] of Object.entries(DIVIDA_GERADA) as [Credor, (typeof DIVIDA_GERADA)['fisco']][]) {
      if (!rng.chance(Math.min(0.95, g.prob * (fragil ? G.fragil_prob : 1)))) continue;
      const v = receita * (g.fraccao[0] + (g.fraccao[1] - g.fraccao[0]) * rng.next()) * (fragil ? G.fragil_valor : 1);
      lista.push(aMeio(novoContrato(this.novoId(c), cr, v, juro(cr), Math.min(DEF_CREDOR[cr].prazo_max, rng.int(g.meses[0], g.meses[1])), dia, 'gerado')));
    }
    this.sincronizar(s, c);
  }

  /** Médio-curto prazo das folhas: o valor reparte-se pelos credores sorteados (probabilidade de DIVIDA_GERADA; pelo menos
   *  um), na proporção do valor médio de cada um; prazo para o serviço anual ficar em DI.curto_servico × receita. */
  private gerarCurtoPrazo(lista: ContratoDivida[], c: number, valor: number, receita: number, rng: Rng, dia: number, juro: (cr: Credor) => number) {
    if (!(valor > 0)) return;
    const tipos = Object.entries(DIVIDA_GERADA) as [Credor, (typeof DIVIDA_GERADA)['fisco']][];
    let escolhidos = tipos.filter(([, g]) => rng.chance(g.prob));
    if (!escolhidos.length) escolhidos = [tipos.reduce((a, b) => (b[1].prob * (b[1].fraccao[0] + b[1].fraccao[1]) > a[1].prob * (a[1].fraccao[0] + a[1].fraccao[1]) ? b : a))];
    const peso = (g: (typeof DIVIDA_GERADA)['fisco']) => g.prob * (g.fraccao[0] + g.fraccao[1]);
    const total = escolhidos.reduce((t, [, g]) => t + peso(g), 0);
    const meses = Math.max(DI.curto_meses[0], Math.min(DI.curto_meses[1], Math.ceil(valor / ((DI.curto_servico * receita) / 12))));
    for (const [cr, g] of escolhidos) lista.push(novoContrato(this.novoId(c), cr, (valor * peso(g)) / total, juro(cr), Math.min(DEF_CREDOR[cr].prazo_max, meses), dia, 'manual'));
  }

  /** Contratos de dividas.csv (substituem os gerados do clube). Colunas: clube, credor, tipo, capital, juro_mensal, meses, pagamento_final, original, garantias, origem. */
  aplicarCsv(s: ClubStore, c: number, linhas: Record<string, string>[], dia: number) {
    if (!linhas.length) return;
    const lista: ContratoDivida[] = (this.porClube[c] = []);
    for (const l of linhas) {
      const cr = l.credor as Credor;
      if (!DEF_CREDOR[cr]) continue;
      const capital = Number(l.capital), juro = Number(l.juro_mensal ?? DEF_CREDOR[cr].juro[0]), meses = Math.max(1, Math.round(Number(l.meses ?? 60)));
      if (!(capital > 0) || Number.isNaN(juro)) continue;
      const final = Number(l.pagamento_final || 0);
      const k = novoContrato(this.novoId(c), cr, capital, juro, meses, dia, l.origem === 'gerado' ? 'gerado' : 'manual', { final });
      if (l.tipo) k.tipo = l.tipo;
      if (Number(l.original) > capital) k.original = Number(l.original);
      if (l.garantias) k.garantias = l.garantias.split('|').filter(Boolean) as Garantia[];
      lista.push(k);
    }
    this.sincronizar(s, c, true);
  }

  // ---------------------------------------------------------------- saldos agregados

  /** Copia os contratos para os saldos do motor (banco, dono, outros) e o juro/prazo médio do banco. */
  sincronizar(s: ClubStore, c: number, outros = true) {
    let banco = 0, dono = 0, out = 0, jb = 0, mb = 0;
    for (const k of this.de(c)) {
      if (k.credor === 'banco') { banco += k.capital; jb += k.capital * k.juro; mb += k.capital * k.meses; }
      else if (k.credor === 'dono') dono += k.capital;
      else out += k.capital;
    }
    s.dividaBanco[c] = banco;
    s.dividaDono[c] = dono;
    if (outros) s.dividaOutros[c] = out;
    if (banco > 0) { s.juroBanco[c] = (12 * jb) / banco; s.prazoBanco[c] = Math.max(1, Math.min(255, Math.round(mb / banco / 12))); }
  }

  /**
   * Um saldo agregado mexido por fora dos contratos (financas.csv, testes, perdões antigos) passa para os contratos:
   * a mais, junta-se ao contrato mais recente do credor (ou abre um); a menos, reduz todos na mesma proporção.
   */
  reconciliar(s: ClubStore, c: number, dia: number) {
    for (const [cr, saldo] of [['banco', s.dividaBanco[c]], ['dono', s.dividaDono[c]]] as [Credor, number][]) {
      const soma = this.soma(c, (k) => k.credor === cr);
      if (Math.abs(saldo - soma) < 1) continue;
      if (saldo > soma) this.emprestar(s, c, cr, saldo - soma, dia, cr === 'banco' ? s.juroBanco[c] / 12 || DEF_CREDOR.banco.juro[0] : G.dono_juro, true);
      else this.reduzir(c, cr, soma > 0 ? 1 - saldo / soma : 1);
    }
    this.sincronizar(s, c);
  }

  /** Corta o capital de todos os contratos de um credor (perdão, fracção 0–1); a prestação desce na mesma proporção. */
  reduzir(c: number, cr: Credor, fraccao: number) {
    const f = Math.max(0, Math.min(1, fraccao));
    for (const k of this.de(c)) if (k.credor === cr) { k.capital *= 1 - f; k.prestacao *= 1 - f; k.final *= 1 - f; }
    this.porClube[c] = this.de(c).filter((k) => k.capital > 1);
  }

  // ---------------------------------------------------------------- operações do motor

  /** Empréstimo novo (banco ou dono): junta-se ao contrato do mesmo credor aberto há menos de um ano, ou abre um. */
  emprestar(s: ClubStore, c: number, cr: Credor, v: number, dia: number, juro: number, semSincronizar = false) {
    if (!(v > 0)) return;
    const k = this.de(c).filter((x) => x.credor === cr && !x.caducou && x.origem !== 'carteira' && dia - x.inicio < G.juntar_dias && x.final === 0 && x.carencia === 0).at(-1);
    if (k) {
      // Juro médio ponderado; prazo que faltava (no mínimo 12 meses); a prestação original passa a ser a nova.
      k.juro = (k.juro * k.capital + juro * v) / (k.capital + v);
      k.capital += v; k.original += v;
      k.meses = Math.max(12, k.meses);
      k.prestacao = k.prestOriginal = prestacao(k.capital, k.juro, k.meses);
    } else {
      const n = cr === 'banco' ? G.banco_novo_meses : G.dono_novo_meses;
      this.de(c).push(novoContrato(this.novoId(c), cr, v, juro, Math.min(DEF_CREDOR[cr].prazo_max, n), dia, 'jogo'));
    }
    if (!semSincronizar) this.sincronizar(s, c);
  }

  /** Amortização antecipada de capital (parcial): baixa a prestação (ou encurta o prazo). Devolve o valor amortizado. */
  amortizar(s: ClubStore, c: number, k: ContratoDivida, v: number, modo: 'prestacao' | 'prazo' = 'prestacao'): number {
    const a = amortizarContrato(k, v, modo);
    this.porClube[c] = this.de(c).filter((x) => x.capital > 1 || x.meses > 0 && x.final > 0);
    this.sincronizar(s, c);
    return a;
  }

  /** Amortiza capital bancário (o mais caro primeiro). */
  amortizarCredor(s: ClubStore, c: number, cr: Credor, v: number): number {
    let falta = v, pago = 0;
    for (const k of [...this.de(c)].filter((x) => x.credor === cr).sort((a, b) => b.juro - a.juro)) {
      if (falta <= 0) break;
      const a = this.amortizar(s, c, k, falta);
      falta -= a; pago += a;
    }
    return pago;
  }

  /** Renegociação imposta (recuperação judicial): juro e prazo novos para todos os contratos de um credor. */
  impor(s: ClubStore, c: number, cr: Credor, juroMensal: number, meses: number, dia: number) {
    for (const k of this.de(c)) {
      if (k.credor !== cr) continue;
      k.juro = juroMensal; k.meses = Math.min(DEF_CREDOR[cr].prazo_max, meses); k.final = 0; k.carencia = 0;
      k.prestacao = prestacao(k.capital, k.juro, k.meses);
      k.ultimaReneg = dia; k.renegociacoes++;
    }
    this.sincronizar(s, c);
  }

  /**
   * Prestações do mês: juros à rubrica "juros", capital à caixa. Na carência só juros; uma prestação abaixo dos juros
   * acumula a diferença ao capital (entra no pagamento final). Com a caixa negativa a prestação conta como atraso.
   */
  /** Recebe as prestações dos empréstimos do Presidente (a carteira pessoal liga-se aqui). */
  aoPagarCarteira: ((c: number, valor: number) => void) | null = null;

  pagarMes(s: ClubStore, c: number) {
    const lista = this.de(c);
    if (!lista.length) return;
    // Paga primeiro a quem castiga mais um atraso (Bloco 6); o dono fica para o fim.
    const ordem = [...lista].sort((a, b) => ATRASOS.ordem.indexOf(a.credor) - ATRASOS.ordem.indexOf(b.credor));
    for (const k of ordem) {
      if (k.meses <= 0) continue;
      const juros = k.capital * k.juro;
      let pago: number;
      if (k.carencia > 0) { pago = juros; k.carencia--; }
      else if (k.meses === 1) pago = k.capital + juros;
      else pago = k.prestacao;
      s.lancar(c, 'juros', Math.min(juros, pago));
      if (k.origem === 'carteira' && pago > 0) this.aoPagarCarteira?.(c, pago);
      const amort = pago - juros;
      if (amort > 0) s.mover(c, -amort, 'amortizacao', `capital das prestações — ${DEF_CREDOR[k.credor].nome}`);
      k.capital = Math.max(0, k.capital - amort);
      k.meses--;
      if (k.meses === 0) { k.capital = 0; k.final = 0; }
      k.porPagar = s.emFaltaCaixa(c);
    }
    this.porClube[c] = lista.filter((k) => k.meses > 0 && k.capital > 0.5);
    this.sincronizar(s, c);
  }

  /** Linhas para dividas.csv (valores actuais, editáveis à mão). */
  linhasCsv(c: number, idClube: string): string[][] {
    return this.de(c).map((k) => [idClube, k.credor, k.tipo, String(Math.round(k.capital)), k.juro.toFixed(5), String(k.meses), String(Math.round(k.final)), String(Math.round(k.original)), k.garantias.join('|'), k.origem]);
  }
}

export const CABECALHO_DIVIDAS_CSV = ['clube', 'credor', 'tipo', 'capital', 'juro_mensal', 'meses', 'pagamento_final', 'original', 'garantias', 'origem'];
