// Estado de cada clube (Prompt 3): finanças, orçamentos, adeptos, infraestruturas, obras e históricos.
// Arrays tipados, um elemento (ou bloco) por clube, como os jogadores.
import { TIPOS_INFRA } from '../config/infraestruturas.ts';
import { HISTORICO_CLUBE } from '../config/economia.ts';
import { DESCOBERTO } from '../config/divida.ts';
import { N_F as N_P22 } from '../economia/adeptos22.ts';
import { N23 } from '../economia/infra23.ts';
import { A_PAGAR, N37, P as P37 } from '../economia/p37.ts';
import type { BalancoAnual } from '../economia/balanco.ts';

// Prompt 35: 'bilheteira' = bilhetes avulsos; os bilhetes de época, as quotas e a hospitalidade têm linhas próprias.
// 01/01/2027: 'venda_futura' = a % da venda de um jogador que já não era nosso (no balanço, «% Venda de Jogador»).
export const RECEITAS = ['tv', 'bilheteira', 'comercial', 'premios', 'transferencias', 'outras', 'bilhetes_epoca', 'quotas', 'hospitalidade', 'venda_futura'] as const;
/** Rubricas do dia de jogo (a soma é a antiga «bilheteira»). */
export const DIA_DE_JOGO = ['bilhetes_epoca', 'quotas', 'bilheteira', 'hospitalidade'] as const;
/** Total de dia de jogo de um balanço (os de antes do Prompt 35 têm tudo em «bilheteira»). */
export const diaDeJogo = (r: Record<string, number>) => DIA_DE_JOGO.reduce((a, k) => a + (r[k] ?? 0), 0);
/** Recebido com jogadores: vendas directas e percentagens de vendas futuras (fora da receita corrente). */
export const receitaJogadores = (r: Record<string, number>) => (r.transferencias ?? 0) + (r.venda_futura ?? 0);
/** Receitas nas gravações antigas, por nº de rubricas de cada clube: 24 = antes dos encargos sociais (Prompt 37), com as dez de hoje; com 23
 *  já havia as nove do Prompt 35; antes, seis. */
const RECEITAS_ANTIGAS = (rubricas: number) => (rubricas === 24 ? 10 : rubricas === 23 ? 9 : 6);
// Prompt 37: encargos sociais (Segurança Social) de jogadores e equipa técnica.
// 24/12/2026: custos operacionais, outros salários, viagens e bónus (no fim, para as gravações antigas: `migrarRubricas`).
export const DESPESAS_R = ['salarios', 'staff', 'agentes', 'manutencao', 'obras', 'juros', 'impostos', 'multas', 'indemnizacoes', 'aquisicoes', 'operacionais', 'outros_salarios', 'viagens', 'bonus', 'encargos'] as const;
export const RUBRICAS = [...RECEITAS, ...DESPESAS_R] as const;
export type Rubrica = (typeof RUBRICAS)[number];
export const IDX_RUBRICA = Object.fromEntries(RUBRICAS.map((r, i) => [r, i])) as Record<Rubrica, number>;
export const N_RUB = RUBRICAS.length;
export const N_INFRA = TIPOS_INFRA.length;
export const SAUDES = ['saudável', 'apertado', 'crise', 'administração'] as const;
export const N_HIST = HISTORICO_CLUBE.anos;

/** Resumo de uma época fechada (histórico de 10 anos por clube). */
export interface BalancoEpoca {
  epoca: number;
  liga: string;
  posicao: number;
  receitas: Record<string, number>;
  despesas: Record<string, number>;
  receita: number;
  despesa: number;
  resultado: number;
  massaSalarial: number;
  caixa: number;
  divida: number;
  reputacao: number;
}

/** Movimentos de caixa fora das rubricas (financiamento): empréstimos recebidos, capital, amortizações, ajustes. */
export const CAT_FINANCIAMENTO = ['emprestimos', 'capital', 'amortizacao', 'ajustes'] as const;
export type CatFinanciamento = (typeof CAT_FINANCIAMENTO)[number];

/** Uma transacção do livro do clube do utilizador: valor com o sinal do efeito na caixa. Prompt 37: `d` = conta nas contas do ano mas o
 *  dinheiro só mexe numa data marcada; esse pagamento é uma linha «calendario», que só mexe na caixa real. */
export interface Transaccao { seq: number; dia: number; cat: Rubrica | CatFinanciamento | 'calendario'; valor: number; texto: string; d?: 1 }

export class ClubStore {
  n = 0;
  /** Livro de transacções (Prompt 12, Bloco 5): só do clube do utilizador; dia corrente; início das contas da época. */
  livroClube = -1;
  diaLivro = 0;
  /** Primeira transacção (seq) da época corrente: as contas da época batem certo com o livro a partir daqui. */
  inicioLivro = 0;
  /** Último `seq` do ano económico anterior (fecho a 10 de Junho); −1: ainda não fechou nenhum neste livro. */
  inicioExercicio = -1;
  seqLivro = 0;
  livro: Transaccao[] = [];
  /** Balanços de fim de época (24/12/2026): guardados a 10 de Junho, depois do imposto (clube do utilizador). */
  balancosEpoca: BalancoAnual[] = [];
  /** Caixa ajustada (Prompt 37): a que o clube teria com tudo recebido e pago à semana. Decide crises, atrasos, juros, orçamentos e a IA. A
   *  do ecrã, e a que paga na hora, é `caixaReal` (ver src/economia/p37.ts). */
  caixa = new Float64Array(0);
  dividaBanco = new Float64Array(0);
  dividaDono = new Float64Array(0);
  /** Parcelas de transferências em dívida (Prompt 4; estrutura pronta). */
  dividaParcelas = new Float64Array(0);
  /** Dívida a outros credores (clubes e atletas, acordos laborais, fisco, câmara): soma dos contratos (Prompt 12). */
  dividaOutros = new Float64Array(0);
  juroBanco = new Float32Array(0);
  saude = new Uint8Array(0);
  // Orçamentos (€/época).
  orcSalarios = new Float64Array(0);
  orcTransferencias = new Float64Array(0);
  orcInfra = new Float64Array(0);
  orcStaff = new Float64Array(0);
  /** Receita prevista da época (base dos orçamentos). */
  receitaPrevista = new Float64Array(0);
  /** Capacidade salarial do clube: multiplica o salário de mercado da liga (clubes ricos pagam mais pelo mesmo jogador). */
  escalaClube = new Float32Array(0);
  /** Massa salarial anual dos contratos actuais. */
  folha = new Float64Array(0);
  // Adeptos.
  adeptos = new Float32Array(0); // milhares
  fidelidade = new Uint8Array(0); // 1–20
  capacidade = new Int32Array(0);
  // Infraestruturas (nível 1–10) e obras (dia de conclusão, custo semanal; 0 = sem obra).
  infra = new Uint8Array(0);
  obraFim = new Int32Array(0);
  obraSemanal = new Float64Array(0);
  /** Intensidade do treino (18/12/2026): a escolha (índice de ESCOLHAS_TREINO; 0 = o treinador decide) e a efectiva da
   *  semana (índice de ESCOLHAS_TREINO; 0 = ainda não decidida, conta normal). */
  treino = new Uint8Array(0);
  treinoEfectivo = new Uint8Array(0);
  // Patrocínio.
  patrocinio = new Float64Array(0); // €/ano
  patrocinioFim = new Int32Array(0); // ano (época) do fim
  /** Pára-quedas: valor anual e épocas restantes. */
  paraquedas = new Float64Array(0);
  paraquedasAnos = new Uint8Array(0);
  /** Pára-quedas do ano seguinte (valor anual). */
  paraquedasProx = new Float64Array(0);
  /** Contas da época a decorrer, por rubrica. */
  contas = new Float64Array(0);
  /** Reputação no fim de cada uma das últimas 10 épocas (anel). */
  repHist = new Float32Array(0);
  repHistN = new Uint8Array(0);
  /** Proibição de contratar em vigor na última verificação (só para as notícias de início e fim; a regra é src/club/proibicao.ts). */
  proibicao = new Uint8Array(0);
  /** Avisos que contam para perda de pontos (caixa/atrasos): quantos e desde quando (janela de 12 meses). */
  avisosN = new Uint8Array(0);
  avisosDesde = new Int32Array(0);
  avisoUltimo = new Int32Array(0);
  /** Limite de dívida ultrapassado (multa anual até a dívida voltar a 1× a receita). */
  banDivida = new Uint8Array(0);
  /** Aviso de dívida ≥ 1,2× já dado (volta a dar quando desce e torna a subir). */
  avisoDivida = new Uint8Array(0);
  /** Última recuperação judicial (dia) e prazo da dívida bancária (anos). */
  rjUltimo = new Int32Array(0);
  prazoBanco = new Uint8Array(0);
  /** Em administração desde o dia (0 = não). */
  administracaoAte = new Int32Array(0);
  /** Épocas seguidas em incumprimento do fair play; épocas seguidas a falhar o objectivo do dono. */
  ffpSeguidas = new Uint8Array(0);
  objectivoFalhado = new Uint8Array(0);
  /** Dinheiro posto pelo dono na época (capital, sem contar empréstimos). */
  injeccoes = new Float64Array(0);
  /** Pontos por jogo recentes (forma, para a bilheteira): média móvel. */
  forma = new Float32Array(0);
  /** Prompt 22: estados lentos e contratos comerciais de cada clube (N_P22 números por clube; ver src/economia/adeptos22.ts). */
  p22 = new Float64Array(0);
  /** Prompt 23: ficha do estádio, pressão de lotação, projecto, licenciamento e blocos Q/C (N23 números por clube; ver src/economia/infra23.ts). */
  p23 = new Float64Array(0);
  /** Prompt 37: custos fixos da época, encargos e calendário de pagamentos (N37 números por clube; ver src/economia/p37.ts). */
  p37 = new Float64Array(0);
  /** Prompt 37: TV, patrocínios, salários e custos fixos mexem na caixa real só nas datas marcadas (false: tudo à semana). */
  calendario = true;
  /** Origem dos valores iniciais por clube ("gerado" ou "manual" se vier de financas.csv). */
  origem: string[] = [];
  /** Últimas 10 épocas fechadas de cada clube. */
  balancos: BalancoEpoca[][] = [];

  crescer(novo: number) {
    if (novo <= this.n) return;
    for (const [k, v] of Object.entries(this)) {
      if (!ArrayBuffer.isView(v)) continue;
      const a = v as Float64Array;
      const por = this.n ? a.length / this.n : k === 'infra' || k === 'obraFim' || k === 'obraSemanal' ? N_INFRA : k === 'contas' ? N_RUB : k === 'repHist' ? N_HIST : k === 'p22' ? N_P22 : k === 'p23' ? N23 : k === 'p37' ? N37 : 1;
      const C = a.constructor as new (n: number) => Float64Array;
      const b = new C(novo * por);
      b.set(a);
      (this as unknown as Record<string, unknown>)[k] = b;
    }
    for (let i = this.n; i < novo; i++) { this.balancos[i] = []; this.origem[i] = 'gerado'; }
    this.n = novo;
  }

  /** Gravações anteriores têm menos rubricas por clube: as contas passam ao passo novo (24/12/2026: despesas no fim; Prompt 35:
   *  três receitas novas a seguir às seis de antes, por isso as despesas avançam; 01/01/2027: mais uma receita). */
  migrarRubricas() {
    if (!this.n) return;
    const por = this.contas.length / this.n;
    if (por === N_RUB || !Number.isInteger(por) || por > N_RUB) return;
    const b = new Float64Array(this.n * N_RUB), rec = RECEITAS_ANTIGAS(por);
    for (let c = 0; c < this.n; c++) for (let k = 0; k < por; k++) b[c * N_RUB + (k < rec ? k : k + RECEITAS.length - rec)] = this.contas[c * por + k];
    this.contas = b;
  }

  conta(c: number, r: Rubrica): number {
    return this.contas[c * N_RUB + IDX_RUBRICA[r]];
  }

  /** Descoberto tolerado do clube (€, positivo). */
  descoberto(c: number): number {
    return DESCOBERTO.limite_receita * Math.max(1, this.receitaPrevista[c]);
  }

  /** Crise de caixa: a caixa passou o descoberto tolerado (antes: qualquer caixa negativa). */
  emFaltaCaixa(c: number): boolean {
    return this.caixa[c] < -this.descoberto(c);
  }

  divida(c: number): number {
    return this.dividaBanco[c] + this.dividaDono[c] + this.dividaParcelas[c] + this.dividaOutros[c];
  }

  /** Dinheiro que separa a caixa real da ajustada: por pagar + recebido adiantado − ganho por receber. */
  diferido(c: number): number {
    const x = this.p37, o = c * N37;
    let s = x[o + P37.TV_SALDO] + x[o + P37.PAT_SALDO];
    for (const k of A_PAGAR) s += x[o + k];
    return s;
  }

  /** A caixa que o clube tem mesmo hoje. */
  caixaReal(c: number): number { return this.caixa[c] + this.diferido(c); }

  /** Dinheiro para pagar na hora: o clube do utilizador paga da caixa real; os outros, da ajustada (a que usam em todas as decisões). */
  paraPagar(c: number): number { return c === this.livroClube ? this.caixaReal(c) : this.caixa[c]; }

  /** Lança um movimento que entra já nas contas (e na caixa ajustada) mas só mexe na caixa real na data marcada (`k`: parcela de P37). */
  lancarAdiado(c: number, r: Rubrica, valor: number, k: number, texto = '') {
    if (!this.calendario) { this.lancar(c, r, valor, texto); return; }
    if (!valor) return;
    this.contas[c * N_RUB + IDX_RUBRICA[r]] += valor;
    const efeito = IDX_RUBRICA[r] < RECEITAS.length ? valor : -valor;
    this.caixa[c] += efeito;
    this.p37[c * N37 + k] -= efeito;
    if (c === this.livroClube) this.registar(r, efeito, texto, 1);
  }

  /** Dinheiro que entra (+) ou sai (−) numa data marcada, da parcela `k`: só mexe na caixa real. */
  acertar(c: number, valor: number, k: number, texto: string) {
    if (!valor) return;
    this.p37[c * N37 + k] += valor;
    if (c === this.livroClube) this.registar('calendario', valor, texto);
  }

  /** Lança um movimento: soma à rubrica e mexe na caixa (receitas +, despesas −). */
  lancar(c: number, r: Rubrica, valor: number, texto = '') {
    if (!valor) return;
    this.contas[c * N_RUB + IDX_RUBRICA[r]] += valor;
    const efeito = IDX_RUBRICA[r] < RECEITAS.length ? valor : -valor;
    this.caixa[c] += efeito;
    if (c === this.livroClube) this.registar(r, efeito, texto);
  }

  /** Movimento de caixa fora das rubricas (empréstimo recebido, capital, amortização de dívida, ajuste). */
  mover(c: number, valor: number, cat: CatFinanciamento, texto = '') {
    if (!valor) return;
    this.caixa[c] += valor;
    if (c === this.livroClube) this.registar(cat, valor, texto);
  }

  private registar(cat: Transaccao['cat'], valor: number, texto: string, d?: 1) {
    const u = this.livro.at(-1);
    // Junta movimentos iguais do mesmo dia (ex.: as prestações de vários contratos).
    if (u && u.seq > Math.max(this.inicioLivro, this.inicioExercicio) && u.dia === this.diaLivro && u.cat === cat && u.texto === texto && u.d === d) { u.valor += valor; return; }
    this.livro.push(d ? { seq: ++this.seqLivro, dia: this.diaLivro, cat, valor, texto, d } : { seq: ++this.seqLivro, dia: this.diaLivro, cat, valor, texto });
    if (this.livro.length > 6000) this.livro = this.livro.filter((t) => t.dia >= this.diaLivro - 3 * 365);
  }

  receitaEpoca(c: number): number {
    let s = 0;
    for (let k = 0; k < RECEITAS.length; k++) s += this.contas[c * N_RUB + k];
    return s;
  }

  despesaEpoca(c: number): number {
    let s = 0;
    for (let k = RECEITAS.length; k < N_RUB; k++) s += this.contas[c * N_RUB + k];
    return s;
  }

  registarReputacao(c: number, rep: number) {
    const n = this.repHistN[c];
    if (n < N_HIST) { this.repHist[c * N_HIST + n] = rep; this.repHistN[c] = n + 1; return; }
    for (let k = 0; k < N_HIST - 1; k++) this.repHist[c * N_HIST + k] = this.repHist[c * N_HIST + k + 1];
    this.repHist[c * N_HIST + N_HIST - 1] = rep;
  }

  resultadoUltimo(c: number): number {
    return this.balancos[c]?.at(-1)?.resultado ?? 0;
  }

  historicoReputacao(c: number): number[] {
    return Array.from(this.repHist.subarray(c * N_HIST, c * N_HIST + this.repHistN[c]));
  }

  bytes(): number {
    let s = 0;
    for (const v of Object.values(this)) if (ArrayBuffer.isView(v)) s += (v as Uint8Array).byteLength;
    return s;
  }
}

/** Abre o livro de transacções do clube do utilizador; o que já está nas contas da época entra como saldo de abertura. */
export function abrirLivro(s: ClubStore, c: number) {
  s.livroClube = c;
  s.livro = [];
  s.inicioLivro = s.seqLivro;
  s.inicioExercicio = -1;
  for (const r of RUBRICAS) {
    const v = s.contas[c * N_RUB + IDX_RUBRICA[r]];
    if (v) s.livro.push({ seq: ++s.seqLivro, dia: s.diaLivro, cat: r, valor: IDX_RUBRICA[r] < RECEITAS.length ? v : -v, texto: 'acumulado antes de assumires o clube' });
  }
}
