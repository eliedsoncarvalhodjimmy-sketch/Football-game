// Motor económico do mundo (Prompt 3, Bloco A). Liga-se ao simulador em 4 pontos:
//   - cada semana: salários, staff, manutenção, obras, juros, TV fixa, patrocínios, pára-quedas; bilheteira dos jogos da semana;
//   - cada mês: saúde financeira e obras (decisão do controlador);
//   - fim de época (por calendário): TV por posição, prémios, pára-quedas, patrocínios, balanço, histórico;
//   - abertura de época: contratos dos novos, receita prevista e orçamentos (decisão do controlador).
// A economia não mexe na força das equipas (até ao mercado do Prompt 4): só as instalações de treino e médicas
// têm efeitos pequenos e limitados no jogo.
import { Carteira, carteiraMes } from './carteira.ts';
import { BILHETE_UTILIZADOR } from '../config/negociacaoUtilizador.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { vencedor, type JogoR } from '../engine/competitions/base.ts';
import { cfgSupertaca, type CfgSupertaca } from '../config/supertacas.ts';
import type { Premio, RegrasLiga } from '../data/types.ts';
import { CORTES_CRISE, DESCOBERTO, DIVIDA_INICIAL as DI, RECUPERACAO } from '../config/divida.ts';
import { INFLACAO } from '../config/valor.ts';
import { SALARIO, BILHETEIRA as B, COMERCIAL as CM, ADEPTOS as AD, DESPESAS as DP, FINANCAS_INICIAIS as FI, SAUDE as SA, HISTORICO_CLUBE, CONTRATOS as K } from '../config/economia.ts';
import { RECEITAS_CLUBE as RC } from '../config/receitas.ts';
import { LIGAS_ECONOMIA, COMPONENTES_FIXOS, calcularDistribuicao, renegociarContrato, paraquedasDescida, poolParaquedas, factorAjusteSalarial, arredondarSalario, AJUSTE_SALARIAL, type EntradaDistribuicao, type LigaEconomia } from './ligasEconomia.ts';
import { premiosTaca, multiplicadorCicloUEFA, ehCompeticaoUEFA, bonusValorUCL, pontosCoeficiente, PREMIOS_CONTINENTAIS, COEFICIENTE_UEFA } from './premiosCompeticoes.ts';
import { lerAncoras, ligarAncoras, classesDaLiga, alvosPorClasse, type Ancora, type Classe, type Ligacao } from './receitasReais.ts';
import { limiteSquadCost } from './fairPlay.ts';
import { ESCOLHAS_TREINO, INTENSIDADE_TREINO, TREINO_AUTO, RECUPERACAO_CLUBE as RCL, type IntensidadeTreino } from '../config/condicao.ts';
import { condicaoActual } from '../match/onze.ts';
import { TIPOS_INFRA, INFRA, EFEITOS_INFRA as EI, NIVEIS_INICIAIS, INFRA_REAIS } from '../config/infraestruturas.ts';
import { ClubStore, N_INFRA, RECEITAS, DESPESAS_R, N_RUB, IDX_RUBRICA, type BalancoEpoca, type Rubrica } from '../club/store.ts';
import { IA, custoObra, factorCustoInfra, type ClubController } from '../club/controlador.ts';
import { atrasosMes } from './atrasos.ts';
import { gerirMes, fecharEpocaFinancas, abrirEpocaFinancas, racioDivida, solvenciaMes, type EventoClube } from '../club/financas.ts';
import { IAClubes } from '../club/ia.ts';
import { Direccao } from '../direccao/direccao.ts';
import { MercadoTreinadores } from '../coaches/mercado.ts';
import { StaffMundo, aplicarStaffCsv } from '../staff/staff.ts';
import { STAFF } from '../config/staff.ts';
import { MERCADO_TREINADORES } from '../config/mercadoTreinadores.ts';
import { gerarDono, donoDeCsv, type Dono } from '../donos/dono.ts';
import { Dividas, prestacao } from './dividas.ts';
import { DEF_CREDOR } from '../config/dividas.ts';
import { GestaoDividas } from './gestaoDividas.ts';
import { adeptosActivos, termoProcura, receitaAdeptos } from './adeptos.ts';
import { VendasCamisolas, receitaMediaAno } from './camisolas.ts';
import { garantirContratos, massaSalarial, salarioMercado, indiceRiqueza, fimDeEpoca, tectoSalario } from './contratos.ts';

const EVENTOS_RETENCAO_DIAS = 2 * 365;
const CONTINENTAIS = new Set(['UCL', 'UEL', 'UECL', 'CLI', 'ACLE', 'UCL_PO', 'UEL_PO']);
/** Ordem das fases continentais alcançadas. */
const ORDEM_FASE: Record<string, number> = { liga: 0, grupos: 0, playoff: 1, oitavos: 2, quartos: 3, meias: 4, final: 5, vencedor: 6 };
/** Jogos da fase de liga/grupos por competição (para os prémios por vitória e empate). */
const JOGOS_FASE: Record<string, number> = { UCL: 8, UEL: 8, UECL: 6, CLI: 6, ACLE: 6 };

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Linhas de financas.csv (valores editáveis por clube; "manual" tem prioridade sobre o gerado). */
export type LinhaFinancas = Record<string, string>;

export class Economia {
  clubes = new ClubStore();
  controladores: ClubController[] = [];
  /** Carteira pessoal do Presidente (só o clube do utilizador; Bloco 4 do Prompt 12). */
  carteira: Carteira | null = null;
  /** Dia corrente da economia (última semana ou mês processado). */
  diaActual = 0;
  /** Pedido de verba extra ao accionista (época em que foi pedido), por clube. */
  verbaPedida = new Map<number, number>();
  /** Prémios europeus da última época fechada, por clube. */
  europaUltima = new Map<number, number>();
  /** Resposta ao último pedido de verba extra (texto), por clube. */
  verbaTexto = new Map<number, string>();
  /** Jogadores sem clube (contrato acabou e o clube não renovou): Prompt 4. */
  livres: number[] = [];
  /** Parte fixa anual da TV (igual + comercial) de cada clube na época. */
  tvFixa = new Float64Array(0);
  /** Intensidade de rivalidade (1–3) por par "a|b" (a < b). */
  rivalidade = new Map<string, number>();
  /** Vendas de camisolas do clube do utilizador (17/12/2026). */
  camisolas = new VendasCamisolas();
  /** Dono de cada clube, objectivo da época, eventos financeiros e pontos a deduzir na época seguinte. */
  donos: Dono[] = [];
  objectivos: string[] = [];
  eventos: EventoClube[] = [];
  /** Bloco 6: ano (dia/365) em que o dono ficou sem receber (corta nas injecções e pondera vender) e em que o clube perdeu pontos no licenciamento por dívidas ao fisco. */
  donoRetrai = new Map<number, number>();
  /** Dias das campanhas de angariação junto dos adeptos de cada clube. */
  angariacao = new Map<number, number[]>();
  /** Venda de acções em crise: fracção já vendida (aumentos de capital) e dia da última operação. */
  accoesVendidas = new Map<number, number>();
  accoesDia = new Map<number, number>();
  licenciamentoPenalizado = new Map<number, number>();
  pontosPendentes = new Map<number, number>();
  /** Contratos de dívida de cada clube (Prompt 12) e linhas de dividas.csv por clube. */
  dividas = new Dividas();
  /** Renegociações em curso, programas do fisco e reputação do gestor. */
  gestaoDividas: GestaoDividas = new GestaoDividas(this);
  private dividasCsv = new Map<string, LinhaFinancas[]>();
  private arquetiposCsv = new Map<string, string>();
  /** Índice de inflação de valores e salários (Prompt 4: 2% a cada 2 anos). */
  inflacao = 1;
  /** Prompt 20, Bloco 2.16: multiplicador do contrato de TV de cada liga (renegociado por ciclos de 3 ou 5 anos) e ano
   *  da próxima renegociação. As divisões com `contrato_de` seguem o contrato da liga indicada. */
  tvMult = new Map<string, number>();
  tvProxima = new Map<string, number>();
  tvRenegociadas = new Set<string>();

  /** Configuração económica de uma liga (ligas_economia.json). */
  cfgLiga(id: string): LigaEconomia | undefined {
    return LIGAS_ECONOMIA[id];
  }

  multContrato(id: string): number {
    const cfg = LIGAS_ECONOMIA[id];
    return cfg?.contrato_de ? this.multContrato(cfg.contrato_de) : this.tvMult.get(id) ?? 1;
  }

  /** Pote de TV da liga na época (contrato em vigor; sem inflação anual). */
  tvTotal(r: RegrasLiga): number {
    const cfg = LIGAS_ECONOMIA[r.id];
    return (cfg ? cfg.pote_tv_eur : r.tv.total_eur ?? 0) * this.multContrato(r.id);
  }

  /** Apoio fixo por clube (Arábia Saudita: Ministério; Coreia: subsídios municipais), pago como "outras". */
  apoioClube(c: number): number {
    const l = this.w.liga[c];
    return l >= 0 ? (LIGAS_ECONOMIA[this.w.ligas[l].regras.id]?.apoio_por_clube_eur ?? 0) * this.multContrato(this.w.ligas[l].regras.id) : 0;
  }

  // ---- Prompt 20, Bloco 1: receitas calibradas, âncoras e classes.
  /** Ligações das âncoras (para o relatório e o ecrã de Finanças) e âncora por clube. */
  ligacoes: Ligacao[] = [];
  ancoraDe = new Map<number, Ancora>();
  classe: Classe[] = [];
  /** Alvo da receita recorrente (sem prémios continentais) de cada clube no arranque e comercial calibrado (ano base). */
  alvoReceita = new Map<number, number>();
  comercialBase = new Map<number, { valor: number; ano: number; rep: number }>();
  /** Factor do preço do bilhete por clube (calibração do matchday das âncoras). */
  factorBilhete = new Map<number, number>();
  /** Quota de TV da liga recebida na última época (base dos pára-quedas proporcionais). */
  quotaTV = new Map<number, number>();
  /** Pára-quedas dos anos seguintes ao actual. */
  paraquedasFila = new Map<number, number[]>();
  /** Coeficiente europeu: pontos das últimas 10 épocas por clube (Bloco 4.1-B). */
  coefHist = new Map<number, number[]>();
  /** Fair play (Bloco 6): anos das infracções, lista UEFA reduzida e restrição de mercado (até ao ano). */
  infraccoesFFP = new Map<number, number[]>();
  listaUEFA = new Map<number, number>();
  restricaoMercado = new Map<number, number>();
  /** Listas das provas europeias da época (Bloco 5.1). */
  listasEuropeias = new Map<number, import('../regras/listaEuropeia.ts').ListaEuropeia>();
  /** Lista de inscrição na liga por clube (fecha com a janela). */
  listasLiga = new Map<number, import('../regras/listaLiga.ts').ListaLiga>();
  /** Cache da distribuição da TV prevista por liga (limpa na abertura de época). */
  private cacheTV = new Map<string, { fixa: Map<number, number>; total: Map<number, number> }>();

  /** Escala salarial de cada liga (calibrada no arranque). */
  escalaSalarial = new Map<string, number>();
  private ligaIds = new Set<string>();

  /** IA dos clubes, mercado de treinadores e staff (Bloco C). */
  ia: IAClubes;
  mercadoT: MercadoTreinadores;
  staff: StaffMundo;
  /** Presidente e director desportivo de cada clube (Prompt 16, Bloco A). */
  direccao: Direccao;

  constructor(public w: World, financas: LinhaFinancas[] = [], donosCsv: LinhaFinancas[] = [], extra: { arquetipos?: LinhaFinancas[]; staff?: LinhaFinancas[]; dividas?: LinhaFinancas[]; direccao?: LinhaFinancas[] } = {}) {
    this.ia = new IAClubes(w, this);
    this.mercadoT = new MercadoTreinadores(w, this);
    this.staff = new StaffMundo(w);
    this.direccao = new Direccao(w, this, (extra.direccao ?? []) as Record<string, string>[]);
    this.arquetiposCsv = new Map((extra.arquetipos ?? []).map((l) => [l.clube, l.arquetipo]));
    for (const l of extra.dividas ?? []) { const a = this.dividasCsv.get(l.clube) ?? []; a.push(l); this.dividasCsv.set(l.clube, a); }
    for (const l of w.ligas) {
      this.ligaIds.add(l.regras.id);
      const ct = LIGAS_ECONOMIA[l.regras.id]?.contrato;
      if (ct) this.tvProxima.set(l.regras.id, ct.proxima_renegociacao);
    }
    w.clubes.forEach((cl, a) => {
      for (const r of cl.rivais) {
        const b = w.idx(r);
        this.rivalidade.set(a < b ? `${a}|${b}` : `${b}|${a}`, 2);
      }
    });
    const porId = new Map(financas.map((f) => [f.clube, f]));
    const dia0 = diaReferencia(w);
    for (const l of donosCsv) { const i = w.clubes.findIndex((c) => c.id === l.clube); const d = i >= 0 ? donoDeCsv(l, dia0) : null; if (d) this.donos[i] = d; }
    for (let c = 0; c < w.clubes.length; c++) if (!this.donos[c]) this.donos[c] = gerarDono(w, c, Rng.de(w.semente, 'dono', w.clubes[c].id), dia0);
    this.garantir(w.clubes.length, porId);
    if (w.motor && w.jogadores) {
      this.staff.gerarLivres(dia0);
      if (extra.staff?.length) aplicarStaffCsv(this.staff, w, extra.staff, dia0);
      this.mercadoT.gerarLivres(dia0, MERCADO_TREINADORES.livres);
      this.mercadoT.livresDasEdicoes(dia0);
      for (let c = 0; c < w.clubes.length; c++) this.definirOrcamentos(c);
    }
  }

  // ---------------------------------------------------------------- utilidades

  /** Épocas a decorrer (o simulador liga-as aqui) para as deduções de pontos imediatas. */
  temporadas: Map<string, Temporada> | null = null;

  /** Deduz pontos: na época em curso da liga do clube, se estiver a decorrer; senão na próxima. */
  penalizar(c: number, pts: number, motivo: string, dia = 0) {
    const l = this.w.liga[c];
    if (l >= 0 && this.temporadas) {
      const L = this.w.ligas[l].regras;
      const comp = this.temporadas.get(L.epoca.calendario)?.ligas.get(L.id);
      if (comp && !comp.terminada() && comp.tabela.deduzir(c, pts)) {
        this.eventos.push({ dia, clube: c, tipo: 'pontos', texto: `−${pts} pontos na época em curso (${motivo})`, valor: pts });
        return;
      }
    }
    this.pontosPendentes.set(c, (this.pontosPendentes.get(c) ?? 0) + pts);
  }

  nivelLiga(id: string): number {
    return this.ligaIds.has(id) ? this.w.ligaPorId(id).regras.nivel : 99;
  }

  /** Limite do fair play (Bloco 6.3, decisão do utilizador): Squad Cost Ratio de 80% para todos. */
  limiteFairPlay(c: number): number {
    return limiteSquadCost(this.w.clubes[c]?.pais ?? '', false);
  }

  /** Multiplicador do salário de mercado no clube: escala da liga × capacidade salarial do clube. */
  escala(c: number): number {
    const l = this.w.liga[c];
    return (l >= 0 ? this.escalaSalarial.get(this.w.ligas[l].regras.id) ?? 1 : 1) * (this.clubes.escalaClube[c] || 1);
  }

  /** Calibra a escala salarial de cada liga: massa salarial de mercado = alvo × receita prevista da liga. */
  private calibrarEscalas(dia: number) {
    const w = this.w, st = w.jogadores;
    if (!st) return;
    for (const L of w.ligas) {
      let rec = 0, sal = 0;
      for (const c of L.clubes) {
        rec += this.clubes.receitaPrevista[c];
        for (const j of w.plantel[c]) if (st.clube[j] === c) sal += salarioMercado(st, j, L.regras.indice_riqueza, dia);
      }
      const alvo = L.regras.nivel === 1 ? SALARIO.alvo_massa_receita.nivel1 : SALARIO.alvo_massa_receita.inferiores;
      this.escalaSalarial.set(L.regras.id, sal > 0 ? (alvo * rec) / sal : 1);
    }
  }

  /** Salário anual do treinador principal. */
  custoTreinador(c: number): number {
    return this.w.motor?.treinadores[c]?.salario ?? 0;
  }

  /** Orçamento de staff: treinador + staff técnico + outros (departamentos), com 10% de folga para melhorar um cargo. */
  custoStaffPrevisto(c: number, receita: number): number {
    if (!this.w.motor || !this.staff?.porClube[c]) return DP.staff_fraccao_receita * receita;
    return 1.1 * (this.custoTreinador(c) + this.staff.custo(c)) + STAFF.outros_fraccao * receita;
  }

  /** Regista um evento do clube (finanças, treinadores, staff, filosofia). */
  registar(dia: number, clube: number, tipo: EventoClube['tipo'], texto: string, valor?: number) {
    this.eventos.push({ dia, clube, tipo, texto, valor });
  }

  controlador(c: number): ClubController {
    return this.controladores[c] ?? IA;
  }

  intensidadeRival(a: number, b: number): number {
    return this.rivalidade.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0;
  }

  nivel(c: number, tipo: (typeof TIPOS_INFRA)[number]): number {
    return this.clubes.infra[c * N_INFRA + TIPOS_INFRA.indexOf(tipo)];
  }

  /** Efeito do centro de treino e da intensidade do treino: pontos a somar ao "desenvolvimento" do treinador. */
  bonusTreino(c: number): number {
    return c < this.clubes.n ? EI.treino_desenvolvimento * (this.nivel(c, 'treino') - 5) + this.intensidade(c).desenvolvimento : 0;
  }

  /** Intensidade do treino efectiva do clube (18/12/2026; normal enquanto não houver decisão). */
  intensidade(c: number) {
    const k = c < this.clubes.n ? this.clubes.treinoEfectivo[c] : 0;
    return INTENSIDADE_TREINO[(k ? ESCOLHAS_TREINO[k] : 'normal') as IntensidadeTreino];
  }

  /** Factor de recuperação da condição: staff (fisioterapeuta, preparador físico), departamento médico e intensidade. */
  factorRecuperacao(c: number): number {
    if (c >= this.clubes.n) return 1;
    const staff = this.staff?.porClube[c] ? this.staff.factorRecuperacao(c) : 1;
    return staff * (1 + RCL.medico * (this.nivel(c, 'medico') - 5)) * this.intensidade(c).recuperacao;
  }

  /** Decide a intensidade efectiva de cada clube (a escolhida, ou a do treinador) e escreve o factor de recuperação na
   *  loja dos jogadores. Semanal e quando o utilizador muda a escolha (`so`: só esse clube). */
  actualizarCondicao(dia: number, so?: number) {
    const st = this.w.jogadores, s = this.clubes;
    if (!st) return;
    if (st.recupClube.length < s.n) { const b = new Float32Array(s.n); b.set(st.recupClube); st.recupClube = b; }
    const mes = new Date(dia * 864e5).getUTCMonth() + 1;
    for (let c = so ?? 0; c < (so === undefined ? s.n : so + 1); c++) {
      s.treinoEfectivo[c] = s.treino[c] ? s.treino[c] : ESCOLHAS_TREINO.indexOf(this.treinoDoTreinador(c, dia, mes));
      st.recupClube[c] = this.factorRecuperacao(c);
    }
  }

  /** O treinador decide: leve com o plantel cansado, intenso na pré-temporada ou com o plantel fresco e um formador. */
  private treinoDoTreinador(c: number, dia: number, mes: number): IntensidadeTreino {
    const st = this.w.jogadores!, A = TREINO_AUTO;
    const pl = (this.w.plantel[c] ?? []).filter((j) => st.clube[j] === c && st.ultimoJogo[j] > 0);
    if (A.meses_intenso.includes(mes)) return 'intensa';
    if (!pl.length) return 'normal';
    const usados = pl.sort((a, b) => st.ultimoJogo[b] - st.ultimoJogo[a]).slice(0, A.plantel);
    const media = usados.reduce((x, j) => x + condicaoActual(st, j, dia), 0) / usados.length;
    if (media < A.cansado) return 'leve';
    const dev = this.w.motor?.treinadores[c]?.atributos.desenvolvimento ?? 10;
    return media >= A.fresco && dev >= A.desenvolvimento_intenso ? 'intensa' : 'normal';
  }

  /** Efeito das instalações médicas: factor dos dias de lesão. */
  factorLesao(c: number): number {
    const inst = c < this.clubes.n ? 1 - EI.medico_dias * (this.nivel(c, 'medico') - 5) : 1;
    return inst * (this.staff?.porClube[c] ? this.staff.factorDiasLesao(c) : 1);
  }

  /** Taxa de lesões (preparador físico). */
  factorTaxaLesao(c: number): number {
    return (this.staff?.porClube[c] ? this.staff.factorTaxaLesao(c) : 1) * this.intensidade(c).lesoes;
  }

  private receber(c: number, r: Rubrica, valor: number) {
    if (valor <= 0) return;
    const s = this.clubes;
    s.lancar(c, r, valor);
    s.lancar(c, 'impostos', valor * (DP.outros_por_pais[this.w.clubes[c].pais] ?? DP.outros_padrao));
  }

  // ---------------------------------------------------------------- inicialização

  /** Inicializa os clubes novos (geração do mundo ou entradas do exterior). */
  garantir(n: number, financas = new Map<string, LinhaFinancas>()) {
    const s = this.clubes;
    const n0 = s.n;
    if (n <= n0) return;
    for (let c = n0; c < n; c++) if (!this.donos[c]) this.donos[c] = gerarDono(this.w, c, Rng.de(this.w.semente, 'dono', this.w.clubes[c].id), diaReferencia(this.w));
    s.crescer(n);
    const t = new Float64Array(n);
    t.set(this.tvFixa);
    this.tvFixa = t;
    const dia = this.w.jogadores ? diaReferencia(this.w) : 0;
    for (let c = n0; c < n; c++) this.iniciarClube(c, financas.get(this.w.clubes[c].id));
    this.realismoInfra(n0, n);
    for (let c = n0; c < n; c++) this.clubes.receitaPrevista[c] = this.estimarReceita(c);
    this.cacheTV.clear();
    this.calibrarReceitas(n0, n, financas);
    if (n0 === 0) this.calibrarEscalas(dia);
    for (let c = n0; c < n; c++) this.iniciarCaixa(c, dia, financas.get(this.w.clubes[c].id));
    // Bloco 4: rácio inicial de cada clube (folga herdada nas sanções; ver DIVIDA_INICIAL).
    if (n0 === 0) this.diaInicial = dia;
    for (let c = n0; c < n; c++) this.racioInicial[c] = racioDivida(this, c);
  }

  /** Orçamento salarial anual das folhas reais (referência; Bloco 4). */
  orcSalariosFolha = new Map<number, number>();

  /** Rácio dívida/receita de cada clube no arranque e dia do arranque (folga herdada, Bloco 4). */
  racioInicial: number[] = [];
  diaInicial = 0;

  /** Dívida inicial por rácio (Bloco 4, DIVIDA_INICIAL): banco até ao limite, o excesso ao dono (clubes dos adeptos: fica no
   *  banco); depois dos contratos criados, juro e prazo por rácio. O total não muda. */
  private repartirDividaInicial(c: number) {
    const s = this.clubes, receita = Math.max(1, s.receitaPrevista[c]);
    const lim = DI.banco_max_racio * receita;
    if (s.dividaBanco[c] > lim && this.donos[c] && this.donos[c].tipo !== 'adeptos') {
      s.dividaDono[c] += s.dividaBanco[c] - lim;
      s.dividaBanco[c] = lim;
    }
  }

  private servirDividaInicialPorRacio(c: number) {
    const s = this.clubes, receita = Math.max(1, s.receitaPrevista[c]);
    const lim = DI.banco_max_racio * receita, servico = (DI.servico_max * receita) / 12;
    for (const k of this.dividas.de(c)) {
      if (k.credor !== 'banco' && k.credor !== 'dono') continue;
      if (k.credor === 'banco' && k.capital > lim) k.juro = Math.max(RECUPERACAO.juro / 12, (k.juro * lim) / k.capital);
      if (k.prestacao <= servico) continue;
      k.meses = Math.max(k.meses, DEF_CREDOR[k.credor].prazo_max);
      const p = prestacao(k.capital, k.juro, k.meses, 0);
      if (p > servico) {
        // O que a prestação máxima não amortiza fica como pagamento final: final = (capital − VA das prestações) × (1+j)^n.
        const f = Math.pow(1 + k.juro, k.meses);
        const va = k.juro > 0 ? (servico * (1 - 1 / f)) / k.juro : servico * k.meses;
        k.final = Math.max(0, (k.capital - va) * f);
      }
      k.prestacao = k.prestOriginal = Math.max(0, prestacao(k.capital, k.juro, k.meses, k.final));
    }
  }

  /** Instalações dos clubes reais (INFRA_REAIS): média de cada liga listada no alvo, mantendo a ordem entre clubes. */
  private realismoInfra(n0: number, n: number) {
    const w = this.w, s = this.clubes, R = INFRA_REAIS;
    const porLiga = new Map<string, number[]>();
    for (let c = n0; c < n; c++) {
      const l = w.liga[c], id = l >= 0 ? w.ligas[l].regras.id : '';
      if (s.origem[c] !== 'real' || !R.alvo[id]) continue;
      porLiga.set(id, [...(porLiga.get(id) ?? []), c]);
    }
    for (const [id, cs] of porLiga) R.tipos.forEach((tipo, q) => {
      const k = TIPOS_INFRA.indexOf(tipo), media = cs.reduce((a, c) => a + s.infra[c * N_INFRA + k], 0) / cs.length;
      for (const c of cs) s.infra[c * N_INFRA + k] = clamp(Math.round(R.alvo[id][q] + (s.infra[c * N_INFRA + k] - media) * R.compressao), 1, 10);
    });
  }

  private iniciarClube(c: number, f?: LinhaFinancas) {
    const w = this.w, s = this.clubes;
    const rng = Rng.de(w.semente, 'financas', w.clubes[c].id);
    const rep = w.reputacao[c];
    const ind = indiceRiqueza(w, c);
    s.capacidade[c] = w.clubes[c].capacidade;
    s.adeptos[c] = AD.base + AD.referencia * Math.pow(rep / 100, AD.expoente) * Math.pow(ind / 100, AD.expoente_riqueza);
    s.fidelidade[c] = clamp(Math.round(10 + (4 * (rep - 50)) / 50 + rng.normal(0, AD.fidelidade_desvio)), 1, 20);
    const base = 1 + 9 * Math.pow(rep / 100, NIVEIS_INICIAIS.expoente_reputacao) * Math.pow(0.6 + (0.4 * ind) / 100, 0.3);
    for (let k = 0; k < N_INFRA; k++) s.infra[c * N_INFRA + k] = clamp(Math.round(base + rng.normal(0, NIVEIS_INICIAIS.ruido)), 1, 10);
    s.patrocinio[c] = valorComercial(rep, ind, s.adeptos[c]);
    s.patrocinioFim[c] = epocaDoClube(w, c) + rng.int(0, 3);
    s.juroBanco[c] = FI.juro_banco;
    this.aplicarFinancas(c, f, false);
  }

  /** Contratos, caixa, dívida e orçamentos (depois de calibradas as escalas salariais). */
  private iniciarCaixa(c: number, dia: number, f?: LinhaFinancas) {
    const w = this.w, s = this.clubes;
    const rng = Rng.de(w.semente, 'caixa', w.clubes[c].id);
    if (w.motor && w.jogadores) {
      this.ia.garantir(c + 1, this.arquetiposCsv);
      const t = w.motor.treinadores[c];
      if (t && t.estado === undefined) this.mercadoT.prepararEmpregado(t, c, dia, Rng.de(w.semente, 'contrato-treinador', w.clubes[c].id));
      if (!this.staff.porClube[c]) this.staff.gerarClube(c, dia, s.receitaPrevista[c], this.nivel(c, 'recrutamento'));
    }
    if (w.jogadores) {
      // Capacidade salarial do clube: a massa de mercado do plantel fica à volta do alvo × receita prevista.
      const st = w.jogadores, ind = indiceRiqueza(w, c);
      let mercado = 0;
      for (const j of w.plantel[c]) if (st.clube[j] === c) mercado += salarioMercado(st, j, ind, dia, this.escala(c));
      const alvo = Math.min(SALARIO.alvo_massa_receita.nivel1, this.limiteFairPlay(c) - 0.05) * Math.exp(rng.normal(0, SALARIO.clube.desvio));
      s.escalaClube[c] = mercado > 0 ? clamp((alvo * s.receitaPrevista[c]) / mercado, SALARIO.clube.min, SALARIO.clube.max) : 1;
      s.folha[c] = garantirContratos(w, c, dia, rng, false, this.escala(c));
    }
    const receita = s.receitaPrevista[c];
    s.caixa[c] = receita * FI.caixa_fraccao * Math.exp(rng.normal(0, FI.caixa_ruido));
    s.dividaBanco[c] = rng.chance(FI.divida_prob_zero) ? 0 : receita * FI.divida_max_fraccao * rng.next();
    this.aplicarFinancas(c, f, true);
    // Dívida das folhas (DECISIONS 263): é o total do clube; a parte que a receita paga em poucos anos fica a médio-curto prazo.
    const folhas = f?.origem === 'real' && !this.dividasCsv.get(w.clubes[c].id)?.length;
    let curto: number | undefined;
    if (folhas) {
      const total = s.dividaBanco[c] + s.dividaDono[c];
      curto = Math.min(total, (DI.curto_servico * Math.max(1, s.receitaPrevista[c]) * DI.curto_meses[1]) / 12);
      const banco = Math.min(s.dividaBanco[c], curto);
      s.dividaBanco[c] -= banco;
      s.dividaDono[c] -= curto - banco;
    }
    this.repartirDividaInicial(c);
    // Contratos de dívida: o saldo bancário e dívidas geradas a outros credores; dividas.csv substitui os gerados.
    this.dividas.gerarClube(s, c, w.semente, w.clubes[c].id, dia, curto);
    this.dividas.aplicarCsv(s, c, this.dividasCsv.get(w.clubes[c].id) ?? [], dia);
    if (!this.dividasCsv.get(w.clubes[c].id)?.length) this.servirDividaInicialPorRacio(c);
    this.definirOrcamentos(c);
    this.tvFixa[c] = this.tvFixaPrevista(c);
  }

  /** Valores editados à mão (financas.csv) têm prioridade sobre os gerados. */
  /** Valores de financas.csv: uma linha "manual"/"real", ou um valor diferente do gerado, sobrepõe-se ao gerado e fica "manual". */
  private aplicarFinancas(c: number, f: LinhaFinancas | undefined, dinheiro: boolean) {
    const s = this.clubes;
    if (!f) return;
    const forte = f.origem === 'manual' || f.origem === 'real';
    let mudou = false;
    const num = (k: string) => (f[k] !== undefined && f[k] !== '' ? Number(f[k]) : undefined);
    const set = (a: { [i: number]: number }, i: number, k: string, lim?: [number, number]) => {
      let v = num(k);
      if (v === undefined || Number.isNaN(v)) return;
      if (lim) v = clamp(v, lim[0], lim[1]);
      if (forte || Math.round(a[i]) !== Math.round(v)) { a[i] = v; mudou = true; }
    };
    if (dinheiro) { set(s.caixa, c, 'caixa'); set(s.dividaBanco, c, 'divida_banco'); set(s.dividaDono, c, 'divida_dono'); }
    else {
      set(s.adeptos, c, 'adeptos'); set(s.fidelidade, c, 'fidelidade', [1, 20]); set(s.patrocinio, c, 'patrocinio'); set(s.capacidade, c, 'capacidade');
      TIPOS_INFRA.forEach((tipo, k) => set(s.infra, c * N_INFRA + k, `infra_${tipo}`, [1, 10]));
    }
    if (mudou) s.origem[c] = f.origem === 'real' ? 'real' : 'manual';
    // Bloco 4: orçamento salarial das folhas, só como referência (a massa salarial real é a soma dos salários do FM27).
    const ref = num('orcamento_salarios_folha');
    if (!dinheiro && ref && ref > 0) this.orcSalariosFolha.set(c, ref);
  }

  private definirOrcamentos(c: number) {
    const s = this.clubes;
    const o = this.controlador(c).orcamentos(this.w, this, c, s.receitaPrevista[c]);
    s.orcSalarios[c] = o.salarios;
    s.orcTransferencias[c] = o.transferencias;
    s.orcInfra[c] = o.infra;
    s.orcStaff[c] = o.staff;
  }

  // ---------------------------------------------------------------- receitas: estimativas

  /** Entradas da distribuição da TV de uma liga: com a tabela final (fim de época) ou prevista pela reputação. */
  entradasTV(clubes: number[], tabela?: { clube: number; v: number; e: number; pts: number }[]): EntradaDistribuicao[] {
    const w = this.w, s = this.clubes, st = w.jogadores;
    const pos = new Map<number, number>();
    if (tabela) tabela.forEach((l, i) => pos.set(l.clube, i + 1));
    else [...clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b).forEach((c, i) => pos.set(c, i + 1));
    const lin = new Map((tabela ?? []).map((l) => [l.clube, l]));
    const dia = this.diaActual || diaReferencia(w);
    return clubes.map((c) => {
      // Histórico: a reputação média das últimas 5 épocas fechadas (sobe e desce com os resultados) e a actual.
      const h = (s.balancos[c] ?? []).slice(-5).map((b) => b.reputacao);
      const historico = (h.reduce((a, b) => a + b, 0) + w.reputacao[c]) / (h.length + 1);
      let jovens = 0;
      if (st) for (const j of w.plantel[c] ?? []) if (st.clube[j] === c && st.idade(j, dia) < 23 && st.paises[st.pais[j]] === w.clubes[c].pais) jovens++;
      const l = lin.get(c);
      return { clube: c, posicao: pos.get(c) ?? clubes.length, audiencia: w.reputacao[c], historico, pontos: l?.pts ?? 0, vitorias: l?.v ?? 0, empates: l?.e ?? 0, jovens };
    });
  }

  /** Distribuição prevista (reputação) da TV de uma liga: parte fixa (paga ao longo da época) e total. Em cache. */
  private tvPrevista(li: number): { fixa: Map<number, number>; total: Map<number, number> } {
    const L = this.w.ligas[li], id = L.regras.id;
    let r = this.cacheTV.get(id);
    if (r) return r;
    const cfg = LIGAS_ECONOMIA[id], pote = this.tvTotal(L.regras), es = this.entradasTV(L.clubes);
    if (cfg) {
      const fixa = calcularDistribuicao(cfg, es, pote, COMPONENTES_FIXOS).total, total = calcularDistribuicao(cfg, es, pote).total;
      r = { fixa: new Map(es.map((e, i) => [e.clube, fixa[i]])), total: new Map(es.map((e, i) => [e.clube, total[i]])) };
    } else r = { fixa: new Map(es.map((e) => [e.clube, pote / es.length])), total: new Map(es.map((e) => [e.clube, pote / es.length])) };
    this.cacheTV.set(id, r);
    return r;
  }

  /** Parte fixa anual da TV de um clube na liga actual (componentes que não dependem da classificação). */
  tvFixaPrevista(c: number): number {
    const l = this.w.liga[c];
    return l < 0 ? 0 : this.tvPrevista(l).fixa.get(c) ?? 0;
  }

  /** TV total prevista de um clube (fixa + desempenho pela posição de reputação). */
  tvPrevistaTotal(c: number): number {
    const l = this.w.liga[c];
    return l < 0 ? 0 : this.tvPrevista(l).total.get(c) ?? 0;
  }

  /** Receita prevista de um clube (TV, bilheteira média, comercial, apoios, pára-quedas; sem prémios). */
  estimarReceita(c: number): number {
    const w = this.w;
    const l = w.liga[c];
    if (l < 0) return this.clubes.patrocinio[c];
    return this.tvPrevistaTotal(c) + this.bilheteiraPrevista(c) + this.clubes.patrocinio[c] + this.comercialAdeptos(c) + this.apoioClube(c) + this.clubes.paraquedas[c];
  }

  /** Bilheteira prevista da liga (jogos em casa × receita de um jogo médio, mais 2 jogos de taça). */
  bilheteiraPrevista(c: number): number {
    const l = this.w.liga[c];
    if (l < 0) return 0;
    const L = this.w.ligas[l];
    return ((L.clubes.length - 1) * L.regras.formato.voltas / 2 + 2) * this.receitaJogo(c, -1, 'liga');
  }

  /** Ordem de cada clube europeu no ranking de 10 anos (1 = melhor). */
  rankingCoeficiente(): Map<number, number> {
    const o = [...this.coefHist.entries()].map(([c, h]) => [c, h.reduce((a, b) => a + b, 0)] as [number, number]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    return new Map(o.map(([c], i) => [c, i + 1]));
  }

  private ehLigaUEFA(id: string): boolean {
    return (COEFICIENTE_UEFA.ligas_uefa ?? []).includes(id.slice(0, 3));
  }

  /** Coeficiente inicial (Bloco 4.1-B, sem a tabela real): pontos por época pela reputação, nas ligas da UEFA. */
  private iniciarCoeficiente(n0: number, n: number) {
    const I = COEFICIENTE_UEFA.inicial;
    for (let c = n0; c < n; c++) {
      const l = this.w.liga[c];
      if (l < 0 || !this.ehLigaUEFA(this.w.ligas[l].regras.id)) continue;
      const p = I.max_pontos_epoca * Math.pow(this.w.reputacao[c] / 100, I.expoente_reputacao);
      this.coefHist.set(c, Array(COEFICIENTE_UEFA.janela_anos).fill(p));
    }
  }

  /** Receita europeia esperada de um clube com âncora (parte da âncora que o motor paga como prémios). */
  private europaEsperada(c: number, ordem: Map<number, number>): number {
    const l = this.w.liga[c];
    if (l < 0) return 0;
    const id = this.w.ligas[l].regras.id;
    if (this.ehLigaUEFA(id)) { const o = ordem.get(c) ?? 999; return RC.europa_esperada.find((x) => o <= x.ate)?.eur ?? 0; }
    return id === 'BRA1' || id === 'ARG1' ? RC.america_esperada_eur : 0;
  }

  /**
   * Bloco 1: classes, ligação das âncoras (nome; depois reputação, com coerência de classe) e calibração do comercial
   * (e do bilhete, se a âncora traz o matchday) para a receita recorrente prevista ficar no alvo (±10%). Valores editados
   * à mão (financas.csv "manual") mantêm-se.
   */
  private calibrarReceitas(n0: number, n: number, financas: Map<string, LinhaFinancas>) {
    const w = this.w, s = this.clubes;
    if (n0 === 0) this.iniciarCoeficiente(0, n);
    else this.iniciarCoeficiente(n0, n);
    const ordemCoef = this.rankingCoeficiente();
    // Classes por liga (todas as ligas; os clubes novos recebem a classe da sua posição).
    const mediaLiga = new Map<string, number>();
    for (const L of w.ligas) {
      const cfg = LIGAS_ECONOMIA[L.regras.id];
      const media = cfg?.receita_media_eur ?? (L.clubes.reduce((a, c) => a + s.receitaPrevista[c], 0) / Math.max(1, L.clubes.length));
      mediaLiga.set(L.regras.id, media);
      const cl = classesDaLiga(L.clubes.map((c) => w.reputacao[c]));
      L.clubes.forEach((c, i) => (this.classe[c] = cl[i]));
    }
    if (n0 === 0) {
      const clubes = [];
      for (const L of w.ligas) for (const c of L.clubes) clubes.push({ idx: c, nome: w.clubes[c].nome, pais: w.clubes[c].pais, liga: L.regras.id, reputacao: w.reputacao[c], classe: this.classe[c], mediaLiga: mediaLiga.get(L.regras.id)! });
      this.ligacoes = ligarAncoras(lerAncoras(), clubes);
      for (const lg of this.ligacoes) if (lg.clube !== null && financas.get(w.clubes[lg.clube].id)?.origem !== 'manual') this.ancoraDe.set(lg.clube, lg.ancora);
    }
    for (const L of w.ligas) {
      const alvos = alvosPorClasse(mediaLiga.get(L.regras.id)!, L.clubes.map((c) => this.classe[c]));
      L.clubes.forEach((c, i) => {
        if (c < n0 || financas.get(w.clubes[c].id)?.origem === 'manual') return;
        const a = this.ancoraDe.get(c);
        // Âncora: a parte europeia (prémios esperados pelo escalão do coeficiente e a bilheteira dos jogos europeus em
        // casa) paga-se à parte; o resto é o alvo da receita recorrente prevista.
        const euPremios = a ? this.europaEsperada(c, ordemCoef) : 0;
        const jogosEu = euPremios > 0 && this.ehLigaUEFA(L.regras.id) ? RC.jogos_europa_casa : 0;
        const euBilhete = () => jogosEu * this.receitaJogo(c, -1, 'continental');
        if (a?.matchday_eur) {
          this.factorBilhete.delete(c);
          const base = this.bilheteiraPrevista(c) + euBilhete();
          if (base > 0) this.factorBilhete.set(c, clamp(a.matchday_eur / base, RC.factor_bilhete[0], RC.factor_bilhete[1]));
        }
        const alvo = a ? a.receita_recorrente_eur - euPremios - euBilhete() : alvos[i];
        if (!a?.matchday_eur) {
          // Sem matchday na âncora: a bilheteira não passa de uma fracção do alvo (estádios pequenos de ligas ricas).
          const base = this.bilheteiraPrevista(c);
          if (base > RC.matchday_max_fraccao * alvo) this.factorBilhete.set(c, Math.max(RC.factor_bilhete[0], (RC.matchday_max_fraccao * alvo) / base));
        }
        this.alvoReceita.set(c, alvo);
        for (let k = 0; k < RC.iteracoes; k++) {
          const resto = alvo - (this.estimarReceita(c) - s.patrocinio[c]);
          const novo = Math.max(CM.minimo, resto);
          if (Math.abs(novo - s.patrocinio[c]) <= 1) break;
          s.patrocinio[c] = novo;
        }
        this.comercialBase.set(c, { valor: s.patrocinio[c], ano: epocaDoClube(w, c), rep: w.reputacao[c] });
      });
    }
    for (let c = n0; c < n; c++) s.receitaPrevista[c] = this.estimarReceita(c);
  }

  /** Receita comercial dos adeptos activos (€/ano; Prompt 13, Bloco 4): só nos clubes com as finanças das folhas reais,
   *  onde o patrocínio é apenas o contrato principal. No modo gerado o patrocínio já é o comercial todo (0 aqui). */
  comercialAdeptos(c: number): number {
    return this.clubes.origem[c] === 'real' ? receitaAdeptos(this.clubes.adeptos[c], indiceRiqueza(this.w, c)) : 0;
  }

  /** Preço dos bilhetes escolhido pelo utilizador (multiplicador; 1 = o preço base do clube). */
  precoBilhete = new Map<number, number>();

  /** Lança a obra do tipo dado (próximo nível): custo pago por semana até ao fim. */
  iniciarObra(c: number, tipo: (typeof TIPOS_INFRA)[number], dia: number) {
    const s = this.clubes, k = TIPOS_INFRA.indexOf(tipo);
    const { custo, semanas } = custoObra(tipo, s.infra[c * N_INFRA + k], indiceRiqueza(this.w, c));
    s.obraFim[c * N_INFRA + k] = dia + semanas * 7;
    s.obraSemanal[c * N_INFRA + k] = custo / semanas;
    return { custo, semanas };
  }

  /** Ocupação do estádio (0–1) de um jogo em casa (adversário −1 = médio) — a mesma fórmula de `receitaJogo`, exposta
   *  à parte para quem só precise da lotação (Prompt 10, Bloco 3: escolher o ambiente do estádio, cheio ou vazio). */
  ocupacaoJogo(c: number, adv: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff'): number {
    const w = this.w, s = this.clubes;
    const rep = w.reputacao[c];
    let ocup = B.ocupacao.a + (B.ocupacao.b * rep) / 100 + B.ocupacao.fidelidade * (s.fidelidade[c] - 10) + B.forma * ((s.forma[c] || 1.4) - 1.4);
    ocup += termoProcura(s.adeptos[c], s.capacidade[c]); // Bloco 4: adeptos activos por lugar
    if (adv >= 0) {
      ocup += B.rival * this.intensidadeRival(c, adv);
      if (w.reputacao[adv] > rep + 10) ocup += B.jogo_grande;
    }
    if (tipo === 'continental' || tipo === 'playoff') ocup += B.ocupacao_continental;
    const f = this.precoBilhete.get(c);
    if (f) ocup *= Math.pow(1 / f, BILHETE_UTILIZADOR.elasticidade);
    return clamp(ocup, B.ocupacao.min, 1);
  }

  /** Receita de bilheteira de um jogo em casa (adversário −1 = médio). */
  receitaJogo(c: number, adv: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff'): number {
    const w = this.w, s = this.clubes;
    const rep = w.reputacao[c];
    const ind = indiceRiqueza(w, c);
    let preco = B.preco_base * Math.pow(ind / 100, B.expoente_riqueza) * (B.piso_preco_reputacao + (1 - B.piso_preco_reputacao) * rep / 100);
    preco *= 1 + EI.estadio_preco * (this.nivel(c, 'estadio') - 5);
    if (tipo === 'continental') preco *= B.preco_continental;
    else if (tipo === 'taca') preco *= B.preco_taca;
    else if (tipo === 'playoff') preco *= B.preco_playoff;
    const f = this.precoBilhete.get(c);
    if (f) preco *= f;
    preco *= this.factorBilhete.get(c) ?? 1;
    return s.capacidade[c] * this.ocupacaoJogo(c, adv, tipo) * preco;
  }

  // ---------------------------------------------------------------- semana e mês

  semana(segunda: number, jogos: JogoR[]) {
    this.diaActual = segunda;
    this.clubes.diaLivro = segunda;
    const w = this.w, s = this.clubes;
    this.garantir(w.clubes.length);
    // Receitas comerciais a mais pelos jogadores premiados (Prompt 8, Bloco C), por clube.
    const marcaPremios = this.w.prestigio?.comercial(segunda);
    const util = w.motor?.clubeUtilizador ?? -1;
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      const ind = indiceRiqueza(w, c);
      s.lancar(c, 'salarios', s.folha[c] / 52);
      if (this.w.motor && this.staff.porClube[c]) {
        // Treinador e staff (contratos) + outros custos de pessoal (cortados em crise).
        s.lancar(c, 'staff', (this.custoTreinador(c) + this.staff.custo(c) + (s.emFaltaCaixa(c) ? CORTES_CRISE.staff : 1) * STAFF.outros_fraccao * s.receitaPrevista[c]) / 52);
      } else s.lancar(c, 'staff', (s.emFaltaCaixa(c) ? CORTES_CRISE.staff : 1) * s.orcStaff[c] / 52);
      let manut = s.capacidade[c] * DP.manutencao_por_lugar * Math.pow(ind / 100, 0.3);
      const fc = factorCustoInfra(ind);
      TIPOS_INFRA.forEach((tipo, k) => { const t = INFRA[tipo]; manut += fc * t.manutencao * t.base * Math.pow(t.crescimento, s.infra[c * N_INFRA + k]); });
      s.lancar(c, 'manutencao', manut / 52);
      for (let k = 0; k < N_INFRA; k++) {
        const i = c * N_INFRA + k;
        if (!s.obraSemanal[i]) continue;
        s.lancar(c, 'obras', s.obraSemanal[i]);
        if (s.obraFim[i] <= segunda + 7) { // obra concluída
          s.obraSemanal[i] = 0;
          s.infra[i] = Math.min(10, s.infra[i] + 1);
          if (TIPOS_INFRA[k] === 'estadio') s.capacidade[c] = Math.round(s.capacidade[c] * (1 + EI.estadio_capacidade_por_obra));
        }
      }
      this.receber(c, 'tv', this.tvFixa[c] / 52);
      // Camisolas (17/12/2026): no clube do utilizador, a média que está no comercial dos adeptos dá lugar à venda da semana.
      let camisolas = 0;
      if (c === util && w.jogadores) {
        const rec = this.camisolas.semana(w, c, segunda);
        if (s.origem[c] === 'real') camisolas = rec - receitaMediaAno(w, c) / 52;
      }
      this.receber(c, 'comercial', ((s.patrocinio[c] + this.comercialAdeptos(c)) / 52) * (1 + (marcaPremios?.get(c) ?? 0)) + camisolas);
      const apoio = this.apoioClube(c);
      if (apoio) this.receber(c, 'outras', apoio / 52);
    }
    // Respostas dos credores às renegociações que chegaram esta semana.
    this.gestaoDividas.processar(segunda + 6);
    for (const j of jogos) {
      if (!j.r) continue;
      const pc = j.r.gc > j.r.gf ? 3 : j.r.gc === j.r.gf ? 1 : 0;
      const pf = j.r.gf > j.r.gc ? 3 : j.r.gc === j.r.gf ? 1 : 0;
      s.forma[j.casa] = 0.8 * (s.forma[j.casa] || 1.4) + 0.2 * pc;
      s.forma[j.fora] = 0.8 * (s.forma[j.fora] || 1.4) + 0.2 * pf;
      const sup = cfgSupertaca(j.comp);
      if (sup) this.premiosSupertaca(sup, j);
      if (j.neutro || w.liga[j.casa] < 0) continue;
      const tipo = sup ? 'taca' : CONTINENTAIS.has(j.comp) ? 'continental' : this.ligaIds.has(j.comp) ? 'liga' : j.comp.includes('PO') || j.comp.includes('BAR') ? 'playoff' : 'taca';
      this.receber(j.casa, 'bilheteira', this.receitaJogo(j.casa, j.fora, tipo));
    }
  }

  /** Supertaças (18/12/2026): o prémio da ronda aos dois clubes no dia do jogo e, na final, o extra do vencedor. */
  private premiosSupertaca(cfg: CfgSupertaca, j: JogoR) {
    const P = cfg.premios, nR = cfg.formato === 'quatro' ? 2 : 1;
    const v = P.rondas_eur[j.ronda - 1] ?? 0;
    for (const c of [j.casa, j.fora]) if (v) this.receber(c, 'premios', v);
    if (j.ronda === nR && P.campeao_extra_eur) this.receber(vencedor(j), 'premios', P.campeao_extra_eur);
  }

  mes(dia: number) {
    const w = this.w, s = this.clubes;
    this.diaActual = dia;
    this.clubes.diaLivro = dia;
    // Pára-quedas: 4 prestações trimestrais (Setembro, Dezembro, Março, Junho).
    const mesAno = new Date(dia * 86400000).getUTCMonth();
    const trimestre = mesAno === 8 || mesAno === 11 || mesAno === 2 || mesAno === 5;
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      if (trimestre && s.paraquedasAnos[c]) this.receber(c, 'tv', s.paraquedas[c] / 4);
      s.saude[c] = Math.max(s.saude[c] === 3 ? 3 : 0, this.calcularSaude(c));
      // Em crise de caixa (abaixo do descoberto tolerado) suspende as obras em curso.
      if (s.emFaltaCaixa(c)) for (let k = 0; k < N_INFRA; k++) if (s.obraSemanal[c * N_INFRA + k]) { s.obraSemanal[c * N_INFRA + k] = 0; s.obraFim[c * N_INFRA + k] = 0; }
      const tipo = this.controlador(c).obra(w, this, c, dia);
      if (tipo) this.iniciarObra(c, tipo, dia);
      // Descoberto (DESCOBERTO): a caixa negativa paga juro mensal.
      if (s.caixa[c] < 0) s.lancar(c, 'juros', -s.caixa[c] * DESCOBERTO.juro_mensal, 'juros do descoberto');
      // Prestações das dívidas (juros à rubrica, capital à caixa); depois a gestão do mês.
      this.dividas.reconciliar(s, c, dia);
      this.dividas.pagarMes(s, c);
      gerirMes(this, c, dia);
      if (!s.administracaoAte[c]) atrasosMes(this, c, dia);
      solvenciaMes(this, c, dia);
    }
    carteiraMes(this, dia);
    this.gestaoDividas.mensal(dia);
    if (this.w.motor && this.w.jogadores) this.ia.mes(dia);
  }

  /** Despesa anual estimada (salários, staff, manutenção, juros). */
  despesaAnual(c: number): number {
    const s = this.clubes;
    const fora = Math.max(0, s.dividaBanco[c] - this.dividas.soma(c, (k) => k.credor === 'banco')) * s.juroBanco[c];
    const presidente = this.carteira?.clube === c ? this.carteira.salarioAnual : 0;
    return s.folha[c] + s.orcStaff[c] + presidente + this.dividas.jurosAnuais(c) + fora + s.capacidade[c] * DP.manutencao_por_lugar;
  }

  calcularSaude(c: number): number {
    const s = this.clubes;
    const receita = Math.max(1, s.receitaPrevista[c]);
    // DECISIONS 265: serviço da dívida e dívida executável (sem a do dono), não o stock total.
    const div = s.divida(c) - s.dividaDono[c];
    const serv = this.dividas.servicoAnual(c, true);
    if (s.emFaltaCaixa(c) || serv > SA.crise_servico * receita || div > SA.crise_divida * receita) return 2;
    if (s.caixa[c] < (SA.apertado_meses * this.despesaAnual(c)) / 12 || serv > SA.apertado_servico * receita || div > SA.apertado_divida * receita) return 1;
    return 0;
  }

  // ---------------------------------------------------------------- contratos (chamado na passagem de época, antes da reposição)

  renovarContratos(t: Temporada, dia: number) {
    const w = this.w, st = w.jogadores;
    if (!st) return;
    // Acabam os contratos que terminam antes do início da época seguinte (a época fecha no fim de Junho / Dezembro).
    const limite = dia + 45;
    const s = this.clubes;
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      const ind = indiceRiqueza(w, c);
      const plantel = w.plantel[c].filter((j) => st.clube[j] === c);
      const ordem = [...plantel].sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      let folha = 0;
      for (const j of plantel) if (st.fimContrato[j] > limite) folha += st.salario[j];
      let tamanho = plantel.length;
      for (const j of ordem) {
        if (st.fimContrato[j] > limite) continue;
        const sal = Math.min(tectoSalario(w, c), salarioMercado(st, j, ind, dia, this.escala(c)));
        const ok = this.controlador(c).renovar(w, this, c, { jogador: j, salario: sal, ordem: ordem.indexOf(j), tamanhoPlantel: tamanho, idade: st.idade(j, dia) }, folha);
        if (ok) {
          st.salario[j] = sal;
          st.fimContrato[j] = fimDeEpoca(w, c, limite, Rng.de(w.semente, 'renovacao', st.ids[j], dia).int(K.anos_renovacao[0], K.anos_renovacao[1]));
          folha += sal;
        } else {
          st.clube[j] = -3; // livre
          st.salario[j] = 0;
          this.livres.push(j);
          tamanho--;
        }
      }
      w.plantel[c] = w.plantel[c].filter((j) => st.clube[j] === c);
      s.folha[c] = folha;
    }
  }

  // ---------------------------------------------------------------- fecho e abertura de época

  fecharEpoca(t: Temporada, reg: RegistoEpoca) {
    const w = this.w, s = this.clubes;
    this.garantir(w.clubes.length);
    this.cacheTV.clear();
    // TV da liga (Bloco 2): distribuição com a tabela final; paga-se o que falta à parte fixa já paga durante a época.
    // Prémios de liga, se a folha os tiver.
    for (const [id, tab] of Object.entries(reg.tabelas)) {
      const L = w.ligaPorId(id), cfg = LIGAS_ECONOMIA[id];
      const clubes = tab.map((l) => l.clube);
      const total = cfg ? calcularDistribuicao(cfg, this.entradasTV(clubes, tab), this.tvTotal(L.regras)).total : clubes.map(() => this.tvTotal(L.regras) / clubes.length);
      tab.forEach((linha, i) => {
        const c = linha.clube;
        this.receber(c, 'tv', total[i] - (c < this.tvFixa.length ? this.tvFixa[c] : 0));
        this.quotaTV.set(c, total[i]);
        const pr = L.regras.premios?.find((x) => x.posicao === i + 1);
        if (pr) this.receber(c, 'premios', pr.valor_eur);
      });
    }
    // Taças (Bloco 3): prémio por ronda jogada e extra do campeão; acompanham o contrato de TV da liga do país.
    for (const [id, tc] of t.tacas) {
      let R = 0, R0 = Infinity;
      const ronda = new Map<number, Set<number>>();
      for (const j of t.jogos) if (j.comp === id) {
        R = Math.max(R, j.ronda); R0 = Math.min(R0, j.ronda);
        for (const c of [j.casa, j.fora]) { if (!ronda.has(c)) ronda.set(c, new Set()); ronda.get(c)!.add(j.ronda); }
      }
      if (!ronda.size) continue;
      const liga1 = `${id.split('-')[0]}1`, cfg1 = LIGAS_ECONOMIA[liga1];
      const pote1 = cfg1?.pote_tv_eur ?? (tc.regras.premios?.length ? 0 : 0);
      const nR = R - R0 + 1;
      const tab = premiosTaca(id, nR, pote1, this.multContrato(liga1));
      for (const [c, rs] of ronda) {
        let v = 0;
        for (const r of rs) v += tab.porRonda[r - R0] ?? 0;
        if (reg.tacas[id]?.vencedor === c) v += tab.campeaoExtra;
        this.receber(c, 'premios', v);
      }
    }
    // Continentais (guarda-se quanto cada clube recebeu, para o cenário "falhar a Europa" do ecrã de Finanças).
    const iP = IDX_RUBRICA.premios, antesEuropa = Array.from({ length: s.n }, (_, c) => s.contas[c * N_RUB + iP]);
    const ordemCoef = this.rankingCoeficiente();
    const pontosEpoca = new Map<number, number>();
    for (const [id, rc] of Object.entries(reg.continentais)) this.premiosContinentais(id, rc, t, ordemCoef, pontosEpoca);
    for (const [id, a] of Object.entries(reg.acesso)) {
      const base = id.replace('_PO', '');
      const pr = premiosDe(w, base).find((p) => p.fase.startsWith('Play-off de acesso'));
      const m = ehCompeticaoUEFA(base) ? multiplicadorCicloUEFA(t.ano) : 1;
      if (pr?.por_equipa_eur) for (const c of a.participantes) this.receber(c, 'premios', m * pr.por_equipa_eur);
    }
    // Coeficiente de 10 anos: sai a época mais antiga, entra a que acabou (só no calendário europeu).
    if (t.grupo === 'ago_mai') for (const [c, h] of this.coefHist) { h.push(pontosEpoca.get(c) ?? 0); if (h.length > COEFICIENTE_UEFA.janela_anos) h.shift(); }
    this.europaUltima.clear();
    for (let c = 0; c < s.n; c++) { const v = s.contas[c * N_RUB + iP] - antesEuropa[c]; if (v > 0) this.europaUltima.set(c, v); }
    // Patrocínio: bónus de título; descida corta o contrato.
    const ano = t.ano;
    for (const c of Object.values(reg.campeoes)) this.receber(c, 'comercial', CM.bonus_titulo * s.patrocinio[c]);
    // Movimentos entre divisões do mesmo país (inclui play-offs e descidas administrativas).
    const descidos = new Map<number, [string, string]>(), subidos = new Map<number, [string, string]>();
    for (const m of reg.movimentos) {
      if (m.via === 'exterior' || !this.ligaIds.has(m.de) || !this.ligaIds.has(m.para)) continue;
      const nd = w.ligaPorId(m.de).regras.nivel, np = w.ligaPorId(m.para).regras.nivel;
      if (np > nd) descidos.set(m.clube, [m.de, m.para]); else if (np < nd) subidos.set(m.clube, [m.de, m.para]);
    }
    // Pára-quedas (Bloco 2.14): avança um ano; quem sobe perde o resto.
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      if (subidos.has(c)) { s.paraquedasAnos[c] = 0; s.paraquedas[c] = 0; s.paraquedasProx[c] = 0; this.paraquedasFila.delete(c); continue; }
      if (s.paraquedasAnos[c]) {
        s.paraquedasAnos[c]--;
        const fila = this.paraquedasFila.get(c) ?? [];
        s.paraquedas[c] = s.paraquedasAnos[c] ? fila.shift() ?? 0 : 0;
        s.paraquedasProx[c] = fila[0] ?? 0;
        if (!fila.length) this.paraquedasFila.delete(c);
      }
    }
    const pools = new Map<string, number[]>();
    for (const [c, [de, para]] of descidos) {
      s.patrocinio[c] *= 1 - CM.malus_descida;
      const cfg = LIGAS_ECONOMIA[de], Lde = w.ligaPorId(de), Lpara = w.ligaPorId(para);
      if (cfg?.paraquedas?.tipo === 'pool') { pools.set(de, [...(pools.get(de) ?? []), c]); continue; }
      const hist = (s.balancos[c] ?? []).map((b) => b.liga);
      const na = (k: number) => 1 + hist.slice(-(k - 1)).filter((x) => x === de).length;
      const v = paraquedasDescida(cfg?.paraquedas, {
        quotaAnterior: this.quotaTV.get(c) ?? 0, poteLiga: this.tvTotal(Lde.regras), multContrato: this.multContrato(de),
        mediaQuotaCima: this.tvTotal(Lde.regras) / Math.max(1, Lde.clubes.length), mediaQuotaBaixo: this.tvTotal(Lpara.regras) / Math.max(1, Lpara.clubes.length),
        epocasUltimas3: na(3), epocasUltimas4: na(4), umaEpoca: hist.length > 0 && hist[hist.length - 1] !== de,
      });
      this.definirParaquedas(c, v);
    }
    for (const [de, cs] of pools) {
      const P = LIGAS_ECONOMIA[de].paraquedas!, m = this.multContrato(de);
      const v = poolParaquedas((P.pote_eur ?? 0) * m, (P.min_eur ?? 0) * m, (P.max_eur ?? Infinity) * m, cs.map((c) => this.quotaTV.get(c) ?? 0));
      cs.forEach((c, i) => this.definirParaquedas(c, [v[i]]));
    }
    // Bónus de subida explícito (Brasil: prémio CBF de acesso).
    for (const [c, [de]] of subidos) {
      const b = LIGAS_ECONOMIA[de]?.bonus_subida_eur;
      if (b) this.receber(c, 'premios', (reg.campeoes[de] === c ? b.campeao : b.outros) * this.multContrato(de));
    }
    // Ajuste salarial ao mudar de divisão (Bloco 2.15): plantel principal, treinador e staff; moral.
    for (const [c, [de, para]] of [...descidos, ...subidos]) this.ajustarSalariosDivisao(c, w.ligaPorId(de).regras.nivel, w.ligaPorId(para).regras.nivel);
    // Balanço da época e histórico.
    const posicao = new Map<number, [string, number]>();
    for (const [id, tab] of Object.entries(reg.tabelas)) tab.forEach((l, i) => posicao.set(l.clube, [id, i + 1]));
    for (const [c] of posicao) if (c < s.n) this.fecharBalanco(c, ano, posicao.get(c));
    // Mercado salarial: a capacidade salarial de cada clube ajusta-se devagar à sua receita real (inflação/deflação limitada).
    const A = SALARIO.ajuste_anual;
    for (const [c] of posicao) {
      const b = s.balancos[c].at(-1);
      if (!b || b.massaSalarial <= 0 || b.receita <= 0) continue;
      const alvo = Math.min(SALARIO.alvo_massa_receita.nivel1, this.limiteFairPlay(c) - 0.05);
      s.escalaClube[c] = clamp((s.escalaClube[c] || 1) * clamp(Math.pow((alvo * b.receita) / b.massaSalarial, A.expoente), s.emFaltaCaixa(c) ? CORTES_CRISE.ajuste_min : A.min, A.max), SALARIO.clube.min, SALARIO.clube.max);
    }
    // Patrocínios que acabam: renovam com a reputação actual.
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      if (s.patrocinioFim[c] > ano) continue;
      const rng = Rng.de(w.semente, 'patrocinio', w.clubes[c].id, ano);
      s.patrocinio[c] = this.comercialRenovado(c, ano) * Math.exp(rng.normal(0, CM.ruido_renovacao));
      s.patrocinioFim[c] = ano + rng.int(CM.anos[0], CM.anos[1]);
    }
    fecharEpocaFinancas(this, t, reg);
    if (t.grupo === 'ago_mai') this.direccao.fecharEpoca(t.base + 51 * 7, t.ano, this.w.motor?.clubeUtilizador ?? -1);
    if (this.w.motor && this.w.jogadores) {
      this.ia.fecharEpoca(t, reg);
      if (t.grupo === 'ago_mai') { const dia = t.base + 51 * 7; this.mercadoT.anual(dia); this.staff.repor(dia); }
    }
    if (t.grupo === 'ago_mai') {
      this.podarEventos(t.base + 51 * 7);
      const anos = t.ano + 1 - 2026;
      // Inflação de valores e salários: 2% a cada 2 anos.
      if (anos > 0 && anos % INFLACAO.anos === 0) this.inflacao *= 1 + INFLACAO.taxa;
      // Contratos de TV (Bloco 2.16): no fim do ciclo, ±10–20% (sinal pela força da liga), ou o valor já conhecido.
      this.renegociarTV(t.ano + 1, t.base + 51 * 7);
    }
  }

  /** Renegocia os contratos de TV que acabam antes da época que começa em `anoNovo`. */
  renegociarTV(anoNovo: number, dia: number) {
    const w = this.w;
    const forca = this.forcaLigas();
    for (const L of w.ligas) {
      const id = L.regras.id, cfg = LIGAS_ECONOMIA[id];
      const ct = cfg?.contrato, prox = this.tvProxima.get(id);
      if (!ct || prox === undefined || anoNovo < prox) continue;
      const rng = Rng.de(w.semente, 'tv', id, anoNovo);
      const antes = this.tvTotal(L.regras);
      const r = renegociarContrato(ct, antes, anoNovo, () => rng.next(), forca.get(id) ?? 0, !this.tvRenegociadas.has(id));
      this.tvRenegociadas.add(id);
      this.tvMult.set(id, r.novoPote / cfg.pote_tv_eur);
      this.tvProxima.set(id, r.proxima);
      const pct = Math.round(100 * r.variacao);
      this.registar(dia, L.clubes[0] ?? 0, 'tv', `Novo contrato de TV da ${L.regras.nome ?? id}: ${pct >= 0 ? '+' : ''}${pct}% (${(r.novoPote / 1e6).toFixed(1).replace('.', ',')} M€/época até ${r.proxima - 1}/${String(r.proxima).slice(2)})`, r.novoPote / antes);
    }
    this.cacheTV.clear();
  }

  /** Força de cada liga ∈ [−1, 1]: reputação média dos clubes face às outras 1.ªs divisões e prémios continentais da
   *  última época por clube face à média. */
  forcaLigas(): Map<string, number> {
    const w = this.w, out = new Map<string, number>();
    const reps: number[] = [], eur: number[] = [];
    const dados = w.ligas.filter((L) => L.regras.nivel === 1).map((L) => {
      const r = L.clubes.reduce((a, c) => a + w.reputacao[c], 0) / Math.max(1, L.clubes.length);
      const e = L.clubes.reduce((a, c) => a + (this.europaUltima.get(c) ?? 0), 0) / Math.max(1, L.clubes.length);
      reps.push(r); eur.push(e);
      return { L, r, e };
    });
    const mr = reps.reduce((a, b) => a + b, 0) / Math.max(1, reps.length), me = eur.reduce((a, b) => a + b, 0) / Math.max(1, eur.length) || 1;
    const fd = new Map<string, number>();
    for (const d of dados) fd.set(d.L.regras.id.slice(0, 3), clamp(0.6 * (d.r - mr) / 20 + 0.4 * clamp(d.e / me - 1, -1, 1), -1, 1));
    for (const L of w.ligas) out.set(L.regras.id, fd.get(L.regras.id.slice(0, 3)) ?? 0);
    return out;
  }

  /** Comercial na renovação do patrocínio: base calibrada × (1 + g)^anos × variação de reputação (limitada). */
  comercialRenovado(c: number, ano: number): number {
    const b = this.comercialBase.get(c), w = this.w, s = this.clubes;
    if (!b) return valorComercial(w.reputacao[c], indiceRiqueza(w, c), s.adeptos[c]);
    const fRep = clamp(valorComercial(w.reputacao[c], 100, 0) / Math.max(1, valorComercial(b.rep, 100, 0)), 0.5, 2);
    return Math.max(CM.minimo, b.valor * Math.pow(1 + RC.g_comercial, Math.max(0, ano - b.ano)) * fRep);
  }

  private definirParaquedas(c: number, v: number[]) {
    const s = this.clubes;
    const vs = v.filter((x) => x > 0);
    s.paraquedas[c] = vs[0] ?? 0;
    s.paraquedasAnos[c] = vs.length;
    s.paraquedasProx[c] = vs[1] ?? 0;
    if (vs.length > 1) this.paraquedasFila.set(c, vs.slice(1)); else this.paraquedasFila.delete(c);
  }

  /** Bloco 2.15: salários × factor (−50%/+50% entre 1.ª e 2.ª; ∓25% abaixo) no plantel principal, treinador e staff;
   *  orçamento salarial idem; moral −1 (descida, e −1 a mais nos 10 melhores) ou +1 (subida). Igual para todos. */
  ajustarSalariosDivisao(c: number, de: number, para: number) {
    const f = factorAjusteSalarial(de, para);
    if (f === 1) return;
    const w = this.w, s = this.clubes, st = w.jogadores, M = AJUSTE_SALARIAL.moral;
    if (st) {
      let folha = 0;
      const plantel = w.plantel[c].filter((j) => st.clube[j] === c);
      for (const j of plantel) { st.salario[j] = arredondarSalario(Math.min(Math.max(tectoSalario(w, c), st.salario[j]), st.salario[j] * f)); folha += st.salario[j]; }
      s.folha[c] = folha;
      const topo = new Set([...plantel].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, M.top_n));
      for (const j of plantel) {
        const d = para > de ? M.descida_colectiva - (topo.has(j) ? M.descida_vontade_sair_top : 0) : M.subida_colectiva;
        st.moral[j] = clamp(st.moral[j] + d, 1, 20);
      }
    }
    const t = w.motor?.treinadores[c];
    if (t?.salario) t.salario = arredondarSalario(t.salario * f);
    for (const m of this.staff?.porClube[c] ?? []) if (m.salario) m.salario = arredondarSalario(m.salario * f);
    s.orcSalarios[c] *= f;
    this.registar(this.diaActual, c, 'aviso', `${para > de ? 'Subida' : 'Descida'} de divisão: salários ${f > 1 ? '+' : ''}${Math.round(100 * (f - 1))}% (massa salarial ${(s.folha[c] / 1e6).toFixed(1).replace('.', ',')} M€/ano)`, f);
  }

  private premiosContinentais(id: string, rc: RegistoEpoca['continentais'][string], t: Temporada, ordemCoef = new Map<number, number>(), pontosEpoca = new Map<number, number>()) {
    const premios = premiosDe(this.w, id);
    if (!premios.length) return;
    // Bloco 4.7: valores UEFA × 1,03 por ciclo de 5 anos (a partir de 2027/28). Bloco 4.1-B: pilar "valor" da UCL.
    const mCiclo = ehCompeticaoUEFA(id) ? multiplicadorCicloUEFA(t.ano) : 1;
    const valor = id === 'UCL' ? bonusValorUCL(Object.keys(rc.fases).map(Number), (c) => ordemCoef.get(c) ?? 999, PREMIOS_CONTINENTAIS.pote_ucl_eur * mCiclo) : null;
    // Posição na fase de liga (UEFA) ou no grupo.
    const pos = new Map<number, number>();
    for (const g of rc.tabela) g.forEach((l, i) => pos.set(l.clube, i + 1));
    const n36 = rc.tabela.length === 1 ? rc.tabela[0].length : 0;
    // Vitórias e empates na fase de liga/grupos: os primeiros N jogos de cada clube.
    const vit = new Map<number, number>(), emp = new Map<number, number>(), cont = new Map<number, number>();
    const N = JOGOS_FASE[id] ?? 6;
    for (const j of t.jogos) if (j.comp === id && j.r) for (const [c, gm, gs] of [[j.casa, j.r.gc, j.r.gf], [j.fora, j.r.gf, j.r.gc]] as [number, number, number][]) {
      const k = cont.get(c) ?? 0;
      if (k >= N) continue;
      cont.set(c, k + 1);
      if (gm > gs) vit.set(c, (vit.get(c) ?? 0) + 1); else if (gm === gs) emp.set(c, (emp.get(c) ?? 0) + 1);
    }
    const val = (f: string) => premios.find((p) => p.fase.startsWith(f));
    const p1 = val('Fase de liga: posição final 1'), pU = premios.find((p) => /posição final \d+\.º \(último\)/.test(p.fase));
    for (const [cs, fase] of Object.entries(rc.fases)) {
      const c = Number(cs);
      const o = ORDEM_FASE[fase] ?? 0;
      const ps = pos.get(c) ?? 99;
      let v = 0;
      const add = (p?: Premio) => { if (p?.por_equipa_eur) v += p.por_equipa_eur; };
      add(val('Participação'));
      const bj = val('Fase de liga: bónus por jogo') ?? val('Fase de grupos: bónus por jogo');
      if (bj) v += (vit.get(c) ?? 0) * (bj.por_vitoria_eur ?? 0) + (emp.get(c) ?? 0) * (bj.por_empate_eur ?? 0);
      if (n36 && p1?.por_equipa_eur && pU?.por_equipa_eur && ps <= n36) v += p1.por_equipa_eur + ((pU.por_equipa_eur - p1.por_equipa_eur) * (ps - 1)) / Math.max(1, n36 - 1);
      if (n36) {
        if (ps <= 8) { add(val('Fase de liga: bónus top 8')); if (o >= 2) add(val('Entrada direta')); }
        else if (ps <= 16) add(val('Fase de liga: bónus 9.º–16.º'));
        if (ps > 8 && ps <= 24) { add(val('Play-off de eliminatórias')); if (o >= 2) add(val('Passar o play-off')); }
      } else {
        if (ps === 1) add(val('1.º do grupo'));
        if (ps === 2) add(val('2.º do grupo'));
      }
      if (o >= 3) add(val('Quartos'));
      if (o >= 4) add(val('Meias'));
      if (o >= 5) add(val('Finalista'));
      if (o >= 6) add(val('Campeão'));
      this.receber(c, 'premios', v * mCiclo + (valor?.get(c) ?? 0));
      if (this.coefHist.has(c) && ehCompeticaoUEFA(id)) pontosEpoca.set(c, (pontosEpoca.get(c) ?? 0) + pontosCoeficiente(id, vit.get(c) ?? 0, emp.get(c) ?? 0, o, id === 'UCL'));
    }
  }

  private fecharBalanco(c: number, ano: number, pos?: [string, number]) {
    const w = this.w, s = this.clubes;
    const receitas: Record<string, number> = {}, despesas: Record<string, number> = {};
    RECEITAS.forEach((r, k) => (receitas[r] = s.contas[c * N_RUB + k]));
    DESPESAS_R.forEach((r, k) => (despesas[r] = s.contas[c * N_RUB + RECEITAS.length + k]));
    const receita = s.receitaEpoca(c), despesa = s.despesaEpoca(c);
    const b: BalancoEpoca = {
      epoca: ano, liga: pos?.[0] ?? (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.id : 'exterior'), posicao: pos?.[1] ?? 0,
      receitas, despesas, receita, despesa, resultado: receita - despesa, massaSalarial: despesas.salarios, caixa: s.caixa[c], divida: s.divida(c), reputacao: w.reputacao[c],
    };
    const h = s.balancos[c];
    h.push(b);
    if (h.length > HISTORICO_CLUBE.anos) h.shift();
    s.registarReputacao(c, w.reputacao[c]);
    s.contas.fill(0, c * N_RUB, (c + 1) * N_RUB);
    if (c === s.livroClube) s.inicioLivro = s.seqLivro;
  }

  /** Abertura de época de um calendário: contratos dos novos, receita prevista, TV fixa, orçamentos. */
  abrirEpoca(t: Temporada) {
    const w = this.w, s = this.clubes;
    this.garantir(w.clubes.length);
    const dia = t.base;
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      if (w.jogadores) s.folha[c] = garantirContratos(w, c, dia, Rng.de(w.semente, 'contratos', w.clubes[c].id, t.ano), true, this.escala(c));
      // Receita prevista: metade da última época (sem prémios), metade da estimativa pela fórmula.
      const ult = s.balancos[c][s.balancos[c].length - 1];
      const est = this.estimarReceita(c);
      s.receitaPrevista[c] = ult ? 0.5 * (ult.receita - (ult.receitas.premios ?? 0)) + 0.5 * est : est;
      this.tvFixa[c] = this.tvFixaPrevista(c);
    }
    if (this.w.motor && this.w.jogadores) this.ia.abrirEpoca(t);
    abrirEpocaFinancas(this, t);
    this.direccao.garantir(t.base);
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) this.definirOrcamentos(c);
  }

  /** Eventos de rotina (empréstimos, amortizações, injecções, avisos, staff) só ficam 2 épocas; os importantes (vendas, administrações, treinadores, filosofia, crises, pontos) ficam sempre. */
  podarEventos(dia: number) {
    const rotina = new Set(['emprestimo_banco', 'amortizacao', 'injeccao_anual', 'capital_dono', 'emprestimo_dono', 'aviso', 'aviso_ffp', 'staff', 'fim_proibicao', 'divida', 'atraso']);
    this.eventos = this.eventos.filter((x) => !rotina.has(x.tipo) || dia - x.dia < EVENTOS_RETENCAO_DIAS);
  }

  massaSalarialReal(c: number): number {
    return this.w.jogadores ? massaSalarial(this.w, c) : 0;
  }

  bytes(): number {
    return this.clubes.bytes() + this.tvFixa.byteLength;
  }
}

/** Limite do fair play de uma liga: 80% para todas (Bloco 6.3; os valores reais ficam só como referência). */
export function limiteFairPlayLiga(r: RegrasLiga): number {
  return limiteSquadCost(r.pais ?? '', false);
}

export function valorComercial(rep: number, indice: number, adeptos: number): number {
  return Math.max(CM.minimo, CM.referencia * Math.pow(indice / 100, CM.expoente_riqueza) * Math.pow(rep / 100, CM.expoente_reputacao) * (0.75 + 0.25 * Math.min(1, adeptosActivos(adeptos) / CM.adeptos_referencia)));
}

function premiosDe(w: World, id: string): Premio[] {
  return ((w.continental?.competicoes.find((c) => c.id === id) as { premios?: Premio[] } | undefined)?.premios) ?? [];
}

function epocaDoClube(w: World, c: number): number {
  const l = w.liga[c];
  return l >= 0 ? w.epocaPorGrupo[w.ligas[l].regras.epoca.calendario] ?? w.epoca : w.epoca;
}

function diaReferencia(w: World): number {
  return Math.floor(Date.UTC(w.epoca, 7, 1) / 86400000);
}
