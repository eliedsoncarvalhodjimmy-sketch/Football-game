// Motor económico do mundo (Prompt 3, Bloco A). Liga-se ao simulador em 4 pontos:
//   - cada semana: salários, staff, manutenção, obras, juros, TV fixa, patrocínios, pára-quedas; bilheteira dos jogos da semana;
//   - cada mês: saúde financeira e obras (decisão do controlador);
//   - fim de época (por calendário): TV por posição, prémios, pára-quedas, patrocínios, balanço, histórico;
//   - abertura de época: contratos dos novos, receita prevista e orçamentos (decisão do controlador).
// A economia não mexe na força das equipas (até ao mercado do Prompt 4): só as instalações de treino e médicas
// têm efeitos pequenos e limitados no jogo.
import { Carteira, carteiraMes } from './carteira.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { vencedor, type JogoR } from '../engine/competitions/base.ts';
import { cfgSupertaca, type CfgSupertaca } from '../config/supertacas.ts';
import type { Premio, RegrasLiga } from '../data/types.ts';
import { CORTES_CRISE, DESCOBERTO, DIVIDA_INICIAL as DI, RECUPERACAO } from '../config/divida.ts';
import { INFLACAO } from '../config/valor.ts';
import { balanco, balancoAnual, epocaExercicio, inicioBalanco, textoClassificacao } from './balanco.ts';
import { provasDaEpoca, type ProvasDaEpoca } from '../engine/season/rollover.ts';
import { CUSTOS_CLUBE as CC } from '../config/economia.ts';
import { custoDoJogo, custosAntigos, encargosAno, encargosDaReceita, fixarCustos, outrosSalariosAno, registarEuropa, semanaCustos, tecnicosAno } from './custos37.ts';
import { abrirTV, acertarPatrocinios, patrociniosAno } from './calendario37.ts';
import { N37, P as P37 } from './p37.ts';
import { CUSTOS37 } from '../config/custos37.ts';
import { actualizarAperto } from './aperto37.ts';
import { SALARIO, BILHETEIRA as B, COMERCIAL as CM, ADEPTOS as AD, DESPESAS as DP, FINANCAS_INICIAIS as FI, SAUDE as SA, HISTORICO_CLUBE, CONTRATOS as K } from '../config/economia.ts';
import { RECEITAS_CLUBE as RC } from '../config/receitas.ts';
import { LIGAS_ECONOMIA, COMPONENTES_FIXOS, calcularDistribuicao, renegociarContrato, paraquedasDescida, poolParaquedas, factorAjusteSalarial, arredondarSalario, AJUSTE_SALARIAL, type EntradaDistribuicao, type LigaEconomia } from './ligasEconomia.ts';
import { premiosTaca, multiplicadorCicloUEFA, ehCompeticaoUEFA, bonusValorUCL, pontosCoeficiente, PREMIOS_CONTINENTAIS, COEFICIENTE_UEFA } from './premiosCompeticoes.ts';
import { lerAncoras, ligarAncoras, classesDaLiga, alvosPorClasse, type Ancora, type Classe, type Ligacao } from './receitasReais.ts';
import { limiteSquadCost } from './fairPlay.ts';
import { ESCOLHAS_TREINO, INTENSIDADE_TREINO, TREINO_AUTO, type IntensidadeTreino } from '../config/condicao.ts';
import { condicaoActual, consolidar } from '../match/carga.ts';
import { CARGA_INICIAL } from '../config/cargaFisica.ts';
import { custoViagem } from '../viagens/clubes.ts';
import { nomePais } from '../viagens/geo.ts';
import { NIVEIS_VIAGEM } from '../config/viagens.ts';
import { TIPOS_INFRA, INFRA, EFEITOS_INFRA as EI, NIVEIS_INICIAIS, INFRA_REAIS } from '../config/infraestruturas.ts';
import { ClubStore, N_INFRA, RECEITAS, DESPESAS_R, N_RUB, IDX_RUBRICA, type BalancoEpoca, type Rubrica, receitaJogadores } from '../club/store.ts';
import { IA, custoObra, factorCustoInfra, type ClubController } from '../club/controlador.ts';
import { atrasosMes } from './atrasos.ts';
import { gerirMes, fecharEpocaFinancas, abrirEpocaFinancas, racioDivida, solvenciaMes, type EventoClube } from '../club/financas.ts';
import { IAClubes } from '../club/ia.ts';
import { Direccao } from '../direccao/direccao.ts';
import { MercadoTreinadores } from '../coaches/mercado.ts';
import { dispersarExteriores, fecharAnoStaff, reverJaneiro, reverLivres, revisaoFim } from '../staff/revisao.ts';
import { StaffMundo, aplicarStaffCsv } from '../staff/staff.ts';
import { MERCADO_TREINADORES } from '../config/mercadoTreinadores.ts';
import { gerarDono, donoDeCsv, type Dono } from '../donos/dono.ts';
import { Dividas, prestacao } from './dividas.ts';
import { DEF_CREDOR } from '../config/dividas.ts';
import { GestaoDividas } from './gestaoDividas.ts';
import { adeptosActivos } from './adeptos.ts';
import { VendasCamisolas } from './camisolas.ts';
import { E22, ANCORAS_22, CHOQUES_22, PAIS_MACRO, type Ancora22 } from '../config/economia22.ts';
import { aplicarPropostas, bonusTermos, NOME_PATROC, type PropostaPatroc, type TermosPatroc } from './patrociniosUtil.ts';
import { MACRO_22 } from './ligasEconomia.ts';
import { BILHETES } from '../config/bilhetesEpoca.ts';
import { precoSentido } from './bilhetes35.ts';
import { acertoMensal, calibrar35, fraccaoLugares, jogosCasaLiga, partesJogo, refLugar, type DecisaoBilhetes, type ResultadoBilhetes } from './bilhetes35Motor.ts';
import { G as G23, N23, factorAmbiente, factorAluguer, factorHospitalidade, factorCapacidade, registarPressao } from './infra23.ts';
import { iniciar23, calibrar23, semana23, licenca23, fecharEpoca23, decidirObraIA, obraBloco, suspenderBlocos, efeitoCamposTreino, efeitoGinasio, efeitoClinica, efeitoReabilitacao } from './infra23Motor.ts';
import { INSTALACOES } from '../config/infraestruturas/instalacoes.ts';
import { SCOUTING_DEP } from '../config/infraestruturas/scouting.ts';
import { ESTADIO as ESTADIO23 } from '../config/infraestruturas/estadio.ts';
import { EVOLUCAO_STAFF_JOGADORES as EVJ, LESOES_STAFF as LS, TECTOS } from '../config/staffEfeitos.ts';
import { eArea, efeitosClube, ritmoTreino } from '../staff/efeitos.ts';
import { F, N_F, EV, passoMes, fechoAno, ocupacao22, procura22, calibrarProcura, macroDe, inflacao22, ipcMercado, proximoMPatroc, fasActivos, sPrestigio, efeitoEstrelas, factorRenovacao, royaltiesAno, comercialAno, tectoContrato, type CtxAno } from './adeptos22.ts';
import { normalizarNome, ehReserva } from './receitasReais.ts';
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
  /** Prompt 37: parte da regra nova dos custos em vigor (1 em jogos novos; nas gravações de antes sobe por passos, a partir de Julho). */
  fase37 = 1;
  /** Prompt 37: dia em que o calendário de pagamentos começa (gravações de antes: dia 1 do mês seguinte; Infinity = tudo à semana). */
  calendarioDesde = 0;
  /** Dia em que uma gravação de antes recebeu a regra (mensagem por enviar; 0 = nada) e mês da última previsão avisada. */
  migracao37 = 0;
  /** O dia em curso (para dizer quando entra a próxima parte da TV ou dos patrocínios). */
  hoje37 = 0;
  aviso37 = 0;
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
  /** Factor do preço do bilhete por clube (calibração do matchday das âncoras). */
  factorBilhete = new Map<number, number>();
  /** Quota de TV da liga recebida na última época (base dos pára-quedas proporcionais). */
  quotaTV = new Map<number, number>();
  /** Última época com os prémios das provas pagos e último ano económico fechado (o ano em que começaram; −1: nenhum). */
  premiosPagos = -1;
  exercicio = -1;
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
  /** Prompt 22: mercado de patrocínio por país (m_patroc, base 1 em 2026), choques em curso [valor, anos] e âncoras ligadas. */
  mPatroc = new Map<string, number>();
  /** Propostas de patrocínio do director comercial ao clube do utilizador e os termos escolhidos (21/12/2026). */
  patrocPropostas: PropostaPatroc[] = [];
  patrocTermos: TermosPatroc[] = [];
  choquePais = new Map<string, number[]>();
  /** Âncoras P22 ligadas só pela ordem na liga (modo gerado): royalties limitadas no ano 0. */
  ancoras22Ordem = new Set<number>();
  ancoras22 = new Map<number, string>();
  /** Prompt 23: textos da ficha do estádio (naming `n<clube>`, partilha `p<clube>`) e contadores dos projectos. */
  estadio23Texto = new Map<string, string>();
  projectos23 = { cancelados: 0, atrasados: 0 };
  /** Nível do estádio dado à mão no financas.csv (só no arranque: a ficha é ajustada para o reproduzir). */
  estadioManual23 = new Map<number, number>();
  private estadiosCsv = new Map<string, Record<string, string>>();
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

  constructor(public w: World, financas: LinhaFinancas[] = [], donosCsv: LinhaFinancas[] = [], extra: { arquetipos?: LinhaFinancas[]; staff?: LinhaFinancas[]; dividas?: LinhaFinancas[]; direccao?: LinhaFinancas[]; estadios?: LinhaFinancas[] } = {}) {
    for (const l of extra.estadios ?? []) if (l.clube || l.clube_id) this.estadiosCsv.set(l.clube || l.clube_id, l as Record<string, string>);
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
    return 1.1 * (this.custoTreinador(c) + this.staff.custo(c)) + outrosSalariosAno(this, c);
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
    return c < this.clubes.n ? efeitoCamposTreino(this, c) + this.intensidade(c).desenvolvimento : 0;
  }

  /** Intensidade do treino efectiva do clube (18/12/2026; normal enquanto não houver decisão). */
  intensidade(c: number) {
    const k = c < this.clubes.n ? this.clubes.treinoEfectivo[c] : 0;
    return INTENSIDADE_TREINO[(k ? ESCOLHAS_TREINO[k] : 'normal') as IntensidadeTreino];
  }

  /** «Desenvolvimento» (1 ponto = 2,5% de evolução) dos seniores: neutro + staff (±10%) e campos de treino, juntos até ±15%
   *  (Prompt 31), + a intensidade escolhida para o treino. */
  desenvolvimento(c: number, gr = false): number {
    if (c >= this.clubes.n) return EVJ.neutro;
    const s = this.staff?.porClube[c]?.length ? EVJ.por_ritmo * ritmoTreino(efeitosClube(this.w, c), gr, false) : 0;
    return EVJ.neutro + clamp(s + efeitoCamposTreino(this, c), -EVJ.tecto_pontos, EVJ.tecto_pontos) + this.intensidade(c).desenvolvimento;
  }

  /** Recuperação da condição: staff (preparação física) e ginásio, juntos até ±15%. Os dias de treino estão na carga (Prompt 32). */
  factorRecuperacao(c: number): number {
    if (c >= this.clubes.n) return 1;
    const staff = this.staff?.porClube[c] ? this.staff.factorRecuperacao(c) : 1;
    return clamp(staff * efeitoGinasio(this, c), 1 - TECTOS.fora_total, 1 + TECTOS.fora_total);
  }

  /** Decide a intensidade efectiva de cada clube (a escolhida, ou a do treinador) e escreve o factor de recuperação na
   *  loja dos jogadores. Semanal e quando o utilizador muda a escolha (`so`: só esse clube). */
  actualizarCondicao(dia: number, so?: number) {
    const st = this.w.jogadores, s = this.clubes;
    if (!st) return;
    if (st.recupClube.length < s.n) { const b = new Float32Array(s.n); b.set(st.recupClube); st.recupClube = b; }
    if (st.treinoClube.length < s.n) { const b = new Uint8Array(s.n); b.set(st.treinoClube); st.treinoClube = b; }
    const mes = new Date(dia * 864e5).getUTCMonth() + 1;
    for (let c = so ?? 0; c < (so === undefined ? s.n : so + 1); c++) {
      // Quem está parado há semanas fica com o estado de hoje guardado (com o treino que teve até aqui): senão refaziam-se meses de cada vez.
      if (so === undefined) for (const j of this.w.plantel[c] ?? []) if (st.clube[j] === c && st.diaCarga[j] > 0 && dia - st.diaCarga[j] > CARGA_INICIAL.guardar_dias) consolidar(st, j, dia);
      s.treinoEfectivo[c] = s.treino[c] ? s.treino[c] : ESCOLHAS_TREINO.indexOf(this.treinoDoTreinador(c, dia, mes));
      st.recupClube[c] = this.factorRecuperacao(c); st.treinoClube[c] = s.treinoEfectivo[c];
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

  /** Factor dos dias de lesão: clínica (até −20%) × fisioterapia (±10%), juntos até ±25%. */
  factorLesao(c: number): number {
    if (c >= this.clubes.n) return 1;
    return clamp(efeitoClinica(this, c) * (this.staff?.porClube[c] ? this.staff.factorDiasLesao(c) : 1), 1 - TECTOS.lesao_total, 1 + TECTOS.lesao_total);
  }

  /** Taxa de lesões: ciência do desporto (±10%) e recaídas (fisioterapia e reabilitação, na parte das lesões que são recaídas). O treino
   *  conta pela carga (Prompt 32). */
  factorTaxaLesao(c: number): number {
    const tem = !!this.staff?.porClube[c], rec = tem ? 1 - LS.recaidas * INSTALACOES.efeito.fraccao_recaidas * eArea(this.w, c, 'fisioterapia') : 1;
    const inst = c < this.clubes.n ? efeitoReabilitacao(this, c) : 1;
    return clamp((tem ? this.staff.factorTaxaLesao(c) : 1) * rec * inst, 1 - TECTOS.fora_total, 1 + TECTOS.fora_total);
  }

  receber(c: number, r: Rubrica, valor: number, texto = '') {
    if (valor <= 0) return;
    const s = this.clubes;
    s.lancar(c, r, valor, texto);
    // Prompt 37: nenhuma receita traz custos; só as gravações de antes, enquanto a regra nova não entra por inteiro.
    custosAntigos(this, c, valor);
  }

  /** Receita ganha à semana mas paga numa data marcada (TV fixa, contratos comerciais): `k` é a parcela de P37. */
  private receberAdiado(c: number, r: Rubrica, valor: number, k: number) {
    if (valor <= 0) return;
    this.clubes.lancarAdiado(c, r, valor, k);
    custosAntigos(this, c, valor);
  }

  /** Viagens, bónus por vitória e multas por incidentes de um jogo (24/12/2026; CUSTOS_CLUBE). */
  private custosJogo(j: JogoR, tipo: string, dia: number) {
    const w = this.w, s = this.clubes, st = w.jogadores, V = CC.viagens;
    const rng = Rng.de(w.semente, 'custosJogo', j.comp, j.ronda, j.casa, j.fora, dia);
    const viajam = j.neutro ? [j.casa, j.fora] : [j.fora];
    for (const c of viajam) {
      if (c >= s.n || w.liga[c] < 0) continue;
      const pc = w.clubes[c].pais, adv = c === j.casa ? j.fora : j.casa, intl = w.clubes[adv].pais !== pc;
      const nivel = s.receitaPrevista[c] >= V.conforto.alto.receita ? V.conforto.alto : s.receitaPrevista[c] >= V.conforto.medio.receita ? V.conforto.medio : V.conforto.baixo;
      const imp = rng.chance(V.imprevisto.p);
      // Prompt 32: viagem a um país distante, paga pela distância e pelo nível, em vez do custo normal da deslocação.
      const longe = j.viagens?.[c === j.casa ? 0 : 1];
      const custo = (longe ? custoViagem(longe.km, longe.nivel) / nivel.custo : intl ? V.internacional : V.nacional) * (!longe && V.paises_grandes.includes(pc) ? V.factor_pais_grande : 1) * factorCustoInfra(indiceRiqueza(w, c)) * nivel.custo
        * (imp ? V.imprevisto.custo[0] + rng.next() * (V.imprevisto.custo[1] - V.imprevisto.custo[0]) : 1);
      s.lancar(c, 'viagens', custo, longe ? `Viagem a ${nomePais(longe.para)}: ${longe.km} km, ${NIVEIS_VIAGEM[longe.nivel].nome.toLowerCase()}${imp ? ' (imprevisto)' : ''}` : `Viagem a ${w.clubes[adv].nome}${imp ? ' (imprevisto)' : ''}`);
      // Pouco conforto numa viagem internacional: a moral de quem jogou. O cansaço das viagens está na carga (Prompt 32).
      const dm = intl ? nivel.moral_int : 0;
      if (st && dm) for (const x of w.plantel[c] ?? []) if (st.clube[x] === c && st.ultimoJogo[x] === dia && st.moral[x] > 1) st.moral[x]--;
    }
    // Bónus por vitória (fracção da folha semanal).
    const d = j.r!.gc - j.r!.gf, venc = d > 0 ? j.casa : d < 0 ? j.fora : j.r!.pen ? (j.r!.pen[0] > j.r!.pen[1] ? j.casa : j.fora) : -1;
    const bv = CC.bonus.vitoria[tipo] ?? 0;
    if (venc >= 0 && venc < s.n && bv && w.liga[venc] >= 0) s.lancar(venc, 'bonus', (s.folha[venc] / 52) * bv, 'Prémios de jogo (vitória)');
    // Multas por incidentes (raras; mais nos dérbis e nos jogos a eliminar).
    const M = CC.multas, derbi = w.clubes[j.casa].rivais.includes(w.clubes[j.fora].id);
    if (rng.chance(M.p_base * (derbi ? M.derbi : 1) * (j.decisivo || j.ida ? M.eliminatoria : 1))) {
      const c = rng.chance(M.casa) ? j.casa : j.fora;
      if (c < s.n && w.liga[c] >= 0) s.lancar(c, 'multas', (M.valor[0] + rng.next() * (M.valor[1] - M.valor[0])) * factorCustoInfra(indiceRiqueza(w, c)), `Multa por incidentes (${w.clubes[j.casa].nome}–${w.clubes[j.fora].nome})`);
    }
  }

  /** Imposto sobre o lucro da época (24/12/2026): a 10 de Junho, sobre receitas − despesas (se positivo). */
  private impostoAnual(dia: number) {
    const w = this.w, s = this.clubes, T = CC.imposto;
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      const lucro = s.receitaEpoca(c) - s.despesaEpoca(c) + s.conta(c, 'impostos');
      if (lucro <= 0) continue;
      s.diaLivro = dia;
      s.lancar(c, 'impostos', lucro * (T.por_pais[w.clubes[c].pais] ?? T.padrao), 'Imposto sobre o lucro da época');
    }
    // Fecho do ano económico: o balanço da época do clube do utilizador fica no histórico (Escritório).
    if (s.livroClube >= 0) {
      const ep = epocaExercicio(new Date(dia * 864e5).getUTCFullYear() - 1), ini = inicioBalanco(s);
      if (!s.balancosEpoca.some((x) => x.epoca === ep)) s.balancosEpoca.push({ ...balancoAnual(balanco(s.livro, ini, dia, dia), ep, dia), caixa: Math.round(s.caixaReal(s.livroClube)), divida: Math.round(s.divida(s.livroClube)),
        capital: Math.round(s.livro.reduce((x, t) => x + (t.seq > ini && t.cat === 'capital' ? t.valor : 0), 0)) });
    }
  }

  /** Bónus por título pago ao plantel (fracção da folha anual). */
  bonusTitulo(c: number, tipo: 'liga' | 'taca' | 'continental', nome: string) {
    const s = this.clubes, b = CC.bonus.titulo[tipo];
    if (c >= 0 && c < s.n && b) s.lancar(c, 'bonus', s.folha[c] * b, `Prémio de título: ${nome}`);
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
    // Prompt 23: ficha do estádio e blocos Q/C (os níveis passam a derivados).
    iniciar23(this, n0, n, this.estadiosCsv);
    this.iniciar22(n0, n, financas);
    for (let c = n0; c < n; c++) this.clubes.receitaPrevista[c] = this.estimarReceita(c);
    this.cacheTV.clear();
    this.calibrarReceitas(n0, n, financas);
    calibrar23(this, n0, n);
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
      if (!this.staff.porClube[c]) { this.staff.gerarClube(c, dia, s.receitaPrevista[c], this.nivel(c, 'recrutamento')); this.ia.alinharStaff(c); }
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
    fixarCustos(this, c);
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
      // Prompt 23: o nível do estádio é derivado da ficha; um valor manual ajusta a ficha no arranque (iniciar23).
      const ne = num('infra_estadio');
      if (forte && ne !== undefined && !Number.isNaN(ne)) this.estadioManual23.set(c, clamp(Math.round(ne), 1, 10));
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
    return this.tvPrevistaTotal(c) + this.bilheteiraPrevista(c) + this.clubes.patrocinio[c] + this.comercialExtra(c) + this.apoioClube(c) + this.clubes.paraquedas[c];
  }

  /** Dia de jogo previsto (Prompt 22, Bloco 5): jogos em casa da liga (mais 2 de taça) × receita de um jogo médio, mais as
   *  quotas dos sócios. */
  bilheteiraPrevista(c: number): number {
    const l = this.w.liga[c];
    if (l < 0) return 0;
    const s = this.clubes, x = s.p22, o = c * N_F;
    if (!(x[o + F.KA] > 0)) return this.jogosCasaPrevistos(c) * this.receitaJogo(c, -1, 'liga') + this.quotasAno(c);
    // Prompt 35: bilhetes de época + avulsos e hospitalidade dos jogos da liga + 2 jogos de taça + quotas. Com a venda da
    // época ainda por fazer contam os preços de referência.
    const porVender = !x[o + F.MENSAL] && x[o + F.VENDA_ANO] !== epocaDoClube(this.w, c), J = jogosCasaLiga(this.w, l);
    const total = s.capacidade[c] * factorCapacidade(s.p23, c * N23) * this.ocupacaoJogo(c, -1, 'liga'), r = partesJogo(this, c, 'liga', total, x[o + F.LA]);
    return x[o + F.LA] * (porVender ? refLugar(this, c) : x[o + F.P_LA]) + J * (r.avulsos + r.hospitalidade) + (this.jogosCasaPrevistos(c) - J) * this.receita22(c, 'liga', total) + x[o + F.SOC] * (porVender ? x[o + F.QREF] : x[o + F.QUOTA]);
  }

  jogosCasaPrevistos(c: number): number {
    const L = this.w.ligas[this.w.liga[c]];
    return L ? (L.clubes.length - 1) * L.regras.formato.voltas / 2 + 2 : 0;
  }

  /** Quotas dos sócios por ano (€). */
  quotasAno(c: number): number {
    const x = this.clubes.p22, o = c * N_F;
    return c < this.clubes.n ? x[o + F.SOC] * x[o + F.QUOTA] : 0;
  }

  /** Comercial além do patrocínio principal (Prompt 22, Bloco 7): secundários, equipamento, outros e royalties. */
  comercialExtra(c: number): number {
    if (c >= this.clubes.n) return 0;
    const x = this.clubes.p22, o = c * N_F;
    return x[o + F.SEC] + x[o + F.KIT] + x[o + F.OUTROS] + royaltiesAno(x, o) + this.clubes.p23[c * N23 + G23.NAMING];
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
          const q = this.quotasAno(c), base = this.bilheteiraPrevista(c) - q + euBilhete();
          if (base > 0) this.factorBilhete.set(c, clamp((a.matchday_eur - q) / base, RC.factor_bilhete[0], RC.factor_bilhete[1]));
        }
        const alvo = a ? a.receita_recorrente_eur - euPremios - euBilhete() : alvos[i];
        if (!a?.matchday_eur) {
          // Sem matchday na âncora: a bilheteira não passa de uma fracção do alvo (estádios pequenos de ligas ricas).
          const q = this.quotasAno(c), base = this.bilheteiraPrevista(c) - q;
          if (base + q > RC.matchday_max_fraccao * alvo && base > 0) this.factorBilhete.set(c, Math.max(RC.factor_bilhete[0], Math.max(0, RC.matchday_max_fraccao * alvo - q) / base));
        }
        this.alvoReceita.set(c, alvo);
        for (let k = 0; k < RC.iteracoes; k++) {
          const resto = alvo - (this.estimarReceita(c) - s.patrocinio[c]);
          const novo = Math.max(CM.minimo, resto);
          if (Math.abs(novo - s.patrocinio[c]) <= 1) break;
          s.patrocinio[c] = novo;
        }
      });
    }
    for (let c = n0; c < n; c++) this.dividirComercial22(c, financas.get(w.clubes[c].id));
    // Prompt 35: bilhetes de época, avulsos, hospitalidade e quotas ao preço de referência = o dia de jogo calibrado acima.
    calibrar35(this, n0, n, financas as Map<string, Record<string, string | undefined>>);
    for (let c = n0; c < n; c++) s.receitaPrevista[c] = this.estimarReceita(c);
  }

  /** Prompt 35: preços da próxima época por decidir (ou decididos) e o último resultado, do clube do utilizador; clubes a jogar
   *  à porta fechada (jogos que faltam). */
  decisaoBilhetes: DecisaoBilhetes | null = null;
  resultadoBilhetes: ResultadoBilhetes | null = null;
  portaFechada = new Map<number, number>();
  /** OVR (1–20) de quem trata da bilheteira: director comercial, senão o financeiro; null = ninguém. */
  ovrComercial(c: number): number | null {
    const l = this.staff.porClube[c] ?? [], m = l.find((x) => x.cargo === 'diretor_comercial') ?? l.find((x) => x.cargo === 'diretor_financeiro');
    return m ? m.nivel : null;
  }

  /** Preço dos bilhetes avulsos escolhido pelo utilizador (multiplicador; 1 = o preço base do clube). */
  precoBilhete = new Map<number, number>();

  /** Lança a obra do tipo dado (próximo nível): custo pago por semana até ao fim. */
  iniciarObra(c: number, tipo: (typeof TIPOS_INFRA)[number], dia: number) {
    const s = this.clubes, k = TIPOS_INFRA.indexOf(tipo);
    const base = custoObra(tipo, s.infra[c * N_INFRA + k], indiceRiqueza(this.w, c));
    const custo = base.custo, [m0, m1] = SCOUTING_DEP.prazo_meses;
    const semanas = Math.round(clamp(base.semanas, (m0 * 30) / 7, (m1 * 30) / 7));
    s.obraFim[c * N_INFRA + k] = dia + semanas * 7;
    s.obraSemanal[c * N_INFRA + k] = custo / semanas;
    if (tipo === 'recrutamento') { const o = c * N23; s.p23[o + G23.SC_INI] = dia; s.p23[o + G23.SC_CUSTO] = custo; s.p23[o + G23.SC_PAGO] = 0; }
    return { custo, semanas };
  }

  /** Ocupação do estádio (0–1) de um jogo em casa (adversário −1 = médio; Prompt 22, Bloco 5): lugares anuais (chão) +
   *  procura avulsa × forma × adversário × dia (sem dia: a média) × importância × preço^(−elasticidade da liga). */
  ocupacaoJogo(c: number, adv: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff', dia?: number): number {
    const w = this.w, s = this.clubes, x = s.p22, o = c * N_F, K = E22.ocupacao;
    if (c >= s.n) return K.minimo;
    const esp = x[o + F.FORMA_ESP] || 1.4;
    let f = clamp(1 + K.forma_por_ponto * ((s.forma[c] || esp) - esp), K.forma[0], K.forma[1]);
    if (adv >= 0) f *= clamp(1 + K.rival * this.intensidadeRival(c, adv) + (w.reputacao[adv] > w.reputacao[c] + 10 ? K.jogo_grande : 0) + clamp((w.reputacao[adv] - 60) / K.rep_adv, -0.05, 0.05), K.adversario[0], K.adversario[1]);
    f *= dia === undefined ? K.dia.media : this.factorDia(c, dia);
    if (tipo !== 'liga') f *= K.importancia[tipo];
    const el = this.cfg22(c)?.elasticidade_preco ?? K.generica.elasticidade;
    const x23 = s.p23, o23 = c * N23;
    f *= factorAmbiente(x23, o23) * factorAluguer(x23, o23);
    this.factorProcuraUltimo = { f, preco: this.precoRelativo(c), el };
    return ocupacao22(x, o, s.capacidade[c], f, this.precoRelativo(c), el, factorCapacidade(x23, o23));
  }

  /** Procura de um jogo em casa (adeptos que querem bilhete) antes do limite da lotação (Prompt 23: pressão de lotação). */
  procuraJogo(c: number, adv: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff', dia?: number): number {
    const s = this.clubes;
    if (c >= s.n) return 0;
    const oc = this.ocupacaoJogo(c, adv, tipo, dia), cap = s.capacidade[c] * factorCapacidade(s.p23, c * N23);
    // Abaixo da lotação a procura é a ocupação; esgotado, a procura vem do modelo sem tecto.
    if (oc < E22.ocupacao.esgotado) return oc * cap;
    return procura22(s.p22, c * N_F, this.factorProcuraUltimo);
  }

  /** Último factor de jogo usado em `ocupacaoJogo` (para a procura sem tecto). */
  private factorProcuraUltimo = { f: 1, preco: 1, el: 0 };

  /** Preço do bilhete relativo ao de referência: escolha do utilizador × índice do clube sem a inflação. */
  precoRelativo(c: number): number {
    const x = this.clubes.p22, o = c * N_F;
    return (this.precoBilhete.get(c) ?? 1) * (x[o + F.PRECO] / Math.max(1e-6, x[o + F.INFL]));
  }

  /** Dia e hora do jogo: fim-de-semana 1; sexta/segunda 0,95; a meio da semana 0,90; chuva 0,95 (sorteada pela semente). */
  factorDia(c: number, dia: number): number {
    const D = E22.ocupacao.dia, d = new Date(dia * 864e5).getUTCDay();
    const base = d === 0 || d === 6 ? D.fim_de_semana : d === 1 || d === 5 ? D.sexta_segunda : D.semana;
    return base * (Rng.de(this.w.semente, 'chuva', c, dia).chance(D.prob_chuva) ? D.chuva : 1);
  }

  /** Receita de um jogo em casa (adversário −1 = médio): público × preço × (1 + hospitalidade). */
  receitaJogo(c: number, adv: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff', dia?: number): number {
    const s = this.clubes;
    if (c >= s.n) return 0;
    const lugares = s.capacidade[c] * factorCapacidade(s.p23, c * N23), total = lugares * this.ocupacaoJogo(c, adv, tipo, dia);
    if (s.p22[c * N_F + F.KA] > 0) { const r = partesJogo(this, c, tipo, total, s.p22[c * N_F + F.LA]); return r.avulsos + r.hospitalidade + r.lugares; }
    return this.receita22(c, tipo, total) * (this.precoBilhete.get(c) ?? 1);
  }

  /** Receita de `total` adeptos aos preços do Prompt 22 (bilhete médio e hospitalidade juntos): base da calibração do dia de jogo. */
  private receita22(c: number, tipo: 'liga' | 'taca' | 'continental' | 'playoff', total: number): number {
    const s = this.clubes;
    let p = this.precoBase(c);
    if (tipo === 'continental') p *= B.preco_continental;
    else if (tipo === 'taca') p *= B.preco_taca;
    else if (tipo === 'playoff') p *= B.preco_playoff;
    return total * p * (1 + s.p22[c * N_F + F.HOSP] * factorHospitalidade(s.p23, c * N23));
  }

  /** Bilhete médio de um jogo da liga do clube (€), sem o preço escolhido pelo utilizador. */
  precoBase(c: number): number {
    const w = this.w, s = this.clubes;
    const rep = w.reputacao[c];
    const ind = indiceRiqueza(w, c);
    const x = s.p22, o = c * N_F;
    let preco = B.preco_base * Math.pow(ind / 100, B.expoente_riqueza) * (B.piso_preco_reputacao + (1 - B.piso_preco_reputacao) * rep / 100);
    preco *= 1 + EI.estadio_preco * (this.nivel(c, 'estadio') - 5);
    return preco * (x[o + F.PRECO] || 1) * (this.factorBilhete.get(c) ?? 1);
  }

  // ---------------------------------------------------------------- semana e mês

  semana(segunda: number, jogos: JogoR[], t?: Temporada) {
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
      s.lancarAdiado(c, 'salarios', s.folha[c] / 52, P37.AP_JOG);
      if (this.w.motor && this.staff.porClube[c]) {
        // Treinador e staff (contratos) + outros custos de pessoal (cortados em crise).
        // 24/12/2026: os outros custos de pessoal (fora do futebol) passam à rubrica «outros salários».
        s.lancarAdiado(c, 'staff', (this.custoTreinador(c) + this.staff.custo(c)) / 52, P37.AP_TEC);
      } else s.lancarAdiado(c, 'staff', (s.emFaltaCaixa(c) ? CORTES_CRISE.staff : 1) * tecnicosAno(this, c) / 52, P37.AP_TEC);
      // Prompt 37: funcionamento, comercial e marketing, outros salários e encargos sociais.
      semanaCustos(this, c);
      // Prompt 23: manutenção do estádio (fracção do custo de reposição) ou renda, instalações, projectos e obras dos blocos.
      semana23(this, c, segunda, factorCustoInfra(ind));
      // Departamento de Scouting (o único com o mecanismo de obra antigo: Qualidade +1 ao fim de 3–6 meses).
      const ir = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento');
      if (s.obraSemanal[ir]) {
        const oS = c * N23, falta = s.p23[oS + G23.SC_CUSTO] - s.p23[oS + G23.SC_PAGO], acaba = s.obraFim[ir] <= segunda + 7;
        const v = !s.p23[oS + G23.SC_CUSTO] ? s.obraSemanal[ir] : acaba ? falta : Math.min(falta, s.obraSemanal[ir]);
        s.lancar(c, 'obras', v, 'obra: Departamento de Scouting'); s.p23[oS + G23.SC_PAGO] += v;
        if (acaba) { s.p23[oS + G23.SC_INI] = s.p23[oS + G23.SC_CUSTO] = s.p23[oS + G23.SC_PAGO] = 0; s.obraSemanal[ir] = 0; s.obraFim[ir] = 0; s.infra[ir] = Math.min(10, s.infra[ir] + 1); }
      }
      this.receberAdiado(c, 'tv', this.tvFixa[c] / 52, P37.TV_SALDO);
      // Camisolas (17/12/2026): detalhe semanal por jogador do clube do utilizador (os royalties pagam-se por mês, Prompt 22).
      if (c === util && w.jogadores) this.camisolas.semana(w, c, segunda);
      // Contratos comerciais (Prompt 22, Bloco 7): principal, secundários, equipamento e outros, pagos por semana.
      // Prompt 37: o dinheiro entra em duas partes adiantadas; o efeito dos jogadores premiados continua a pagar-se à semana.
      const pat = patrociniosAno(this, c) / 52;
      this.receberAdiado(c, 'comercial', pat, P37.PAT_SALDO);
      this.receber(c, 'comercial', pat * (marcaPremios?.get(c) ?? 0));
      acertarPatrocinios(this, c, segunda + 6);
      const apoio = this.apoioClube(c);
      if (apoio) this.receber(c, 'outras', apoio / 52);
    }
    // Imposto sobre o lucro (24/12/2026): na semana que contém o dia 10 de Junho.
    { const T = CC.imposto, dT = Date.UTC(new Date(segunda * 864e5).getUTCFullYear(), T.mes, T.dia) / 864e5; if (dT >= segunda && dT < segunda + 7) {
      const provas = t && provasDaEpoca(t);
      if (provas) this.pagarPremiosEpoca(t, provas);
      this.fecharExercicio(new Date(dT * 864e5).getUTCFullYear() - 1, dT);
    } }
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
      const baseC = j.comp.replace(/_(pe|ko)$/, '');
      this.custosJogo(j, sup ? 'taca' : CONTINENTAIS.has(j.comp) || CONTINENTAIS.has(baseC) ? 'continental' : this.ligaIds.has(j.comp) ? 'liga' : j.comp.includes('PO') || j.comp.includes('BAR') ? 'playoff' : 'taca', j.diaAbs ?? segunda);
      if (j.neutro || w.liga[j.casa] < 0) continue;
      const tipo = sup ? 'taca' : CONTINENTAIS.has(j.comp) ? 'continental' : this.ligaIds.has(j.comp) ? 'liga' : j.comp.includes('PO') || j.comp.includes('BAR') ? 'playoff' : 'taca';
      const diaJ = j.diaAbs ?? segunda;
      // Prompt 35: público do jogo (já decidido antes de se jogar); na liga o titular do bilhete de época já pagou em Julho.
      const oJ = j.casa * N_F, lot = s.capacidade[j.casa] * factorCapacidade(s.p23, j.casa * N23);
      const total = j.pub ? j.pub[0] : lot * this.ocupacaoJogo(j.casa, j.fora, tipo, diaJ), r = partesJogo(this, j.casa, tipo, total, s.p22[oJ + F.LA]);
      this.receber(j.casa, 'bilheteira', r.avulsos);
      this.receber(j.casa, 'hospitalidade', r.hospitalidade);
      // Prompt 37: segurança, limpeza e pessoal do estádio (porta fechada: só os lugares).
      const custoJ = this.fase37 * custoDoJogo(this, j, total, j.pub?.[1] ?? lot, r.hospitalidade);
      s.lancar(j.casa, 'operacionais', custoJ, 'Dia de jogo');
      if (j.casa === w.motor?.clubeUtilizador) j.rec = [Math.round(r.avulsos), Math.round(r.hospitalidade), Math.round(custoJ)];
      if (this.portaFechada.has(j.casa)) { const k = this.portaFechada.get(j.casa)! - 1; if (k > 0) this.portaFechada.set(j.casa, k); else this.portaFechada.delete(j.casa); }
      if (r.lugares > 0 && s.p22[oJ + F.MENSAL]) this.receber(j.casa, 'bilhetes_epoca', r.lugares);
      if (tipo === 'liga' && j.casa < s.n) {
        // Ocupação da época (preço do ano seguinte): jogos esgotados e média.
        const oc = total / Math.max(1, j.pub?.[1] ?? lot), o = oJ, x = s.p22;
        // Prompt 23: procura do jogo antes do limite da lotação (pressão de lotação).
        const capEf = s.capacidade[j.casa] * factorCapacidade(s.p23, j.casa * N23);
        registarPressao(s.p23, j.casa * N23, this.procuraJogo(j.casa, j.fora, tipo, diaJ), Math.max(1, capEf));
        s.p22[o + F.JOGOS]++; s.p22[o + F.OCUP_SOMA] += oc;
        if (oc >= E22.ocupacao.esgotado) s.p22[o + F.ESG]++;
        x[o + F.PUB_N]++; x[o + F.PUB_SOMA] += total; x[o + F.PUB_LOT] += j.pub?.[1] ?? lot;
        if (total > x[o + F.PUB_MAX]) x[o + F.PUB_MAX] = total;
        if (!x[o + F.PUB_MIN] || total < x[o + F.PUB_MIN]) x[o + F.PUB_MIN] = total;
      }
    }
  }

  /** Supertaças (18/12/2026): o prémio da ronda aos dois clubes no dia do jogo e, na final, o extra do vencedor. */
  private premiosSupertaca(cfg: CfgSupertaca, j: JogoR) {
    const P = cfg.premios, nR = cfg.formato === 'quatro' ? 2 : 1;
    const v = P.rondas_eur[j.ronda - 1] ?? 0;
    for (const c of [j.casa, j.fora]) if (v) this.receber(c, 'premios', v, cfg.nome);
    if (j.ronda === nR && P.campeao_extra_eur) this.receber(vencedor(j), 'premios', P.campeao_extra_eur, cfg.nome);
  }

  mes(dia: number) {
    const w = this.w, s = this.clubes;
    this.diaActual = dia;
    this.clubes.diaLivro = dia;
    // Pára-quedas: 4 prestações trimestrais (Setembro, Dezembro, Março, Junho).
    const mesAno = new Date(dia * 86400000).getUTCMonth();
    // Revisão pequena do staff a meio da época (Prompt 30).
    if (mesAno === 0 && w.motor && w.jogadores) reverJaneiro(w, dia);
    const trimestre = mesAno === 8 || mesAno === 11 || mesAno === 2 || mesAno === 5;
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      if (trimestre && s.paraquedasAnos[c]) this.receber(c, 'tv', s.paraquedas[c] / 4);
      s.saude[c] = Math.max(s.saude[c] === 3 ? 3 : 0, this.calcularSaude(c));
      actualizarAperto(this, c);
      // Em crise de caixa (abaixo do descoberto tolerado) suspende as obras em curso.
      if (s.emFaltaCaixa(c)) { for (let k = 0; k < N_INFRA; k++) if (s.obraSemanal[c * N_INFRA + k]) { s.obraSemanal[c * N_INFRA + k] = 0; s.obraFim[c * N_INFRA + k] = 0; } suspenderBlocos(this, c); }
      const ob = this.controlador(c).obra(w, this, c, dia);
      if (ob) { if ('scouting' in ob) this.iniciarObra(c, 'recrutamento', dia); else obraBloco(this, c, ob.bloco, ob.modo, dia); }
      // Prompt 23: licenciamento (aviso → obras → outro estádio → multa → pontos).
      licenca23(this, c, dia);
      // Descoberto (DESCOBERTO): a caixa negativa paga juro mensal.
      if (s.caixa[c] < 0) s.lancar(c, 'juros', -s.caixa[c] * DESCOBERTO.juro_mensal, 'juros do descoberto');
      // Prestações das dívidas (juros à rubrica, capital à caixa); depois a gestão do mês.
      this.dividas.reconciliar(s, c, dia);
      this.dividas.pagarMes(s, c);
      gerirMes(this, c, dia);
      if (!s.administracaoAte[c]) atrasosMes(this, c, dia);
      solvenciaMes(this, c, dia);
    }
    this.mes22(dia);
    carteiraMes(this, dia);
    this.gestaoDividas.mensal(dia);
    if (this.w.motor && this.w.jogadores) this.ia.mes(dia);
  }

  // ---------------------------------------------------------------- Prompt 22: adeptos, sócios, ocupação, camisolas e contratos

  /** Parâmetros economia_v22 da liga do clube. */
  cfg22(c: number) {
    const l = this.w.liga[c];
    return l >= 0 ? LIGAS_ECONOMIA[this.w.ligas[l].regras.id]?.economia_v22 : undefined;
  }

  /** País da tabela macro de um clube (o da liga nas ligas mistas sem o país do clube). */
  paisMacro(c: number): string {
    const p = this.w.clubes[c].pais, k = PAIS_MACRO[p] ?? p;
    return MACRO_22[k] ? k : this.cfg22(c)?.pais_macro ?? 'EUR';
  }

  /** Efeito de estrelas do plantel (melhor + metade da segunda, pelo OVR). */
  estrelaAlvo(c: number): number {
    const st = this.w.jogadores;
    if (!st) return this.clubes.p22[c * N_F + F.EST_ALVO];
    const ovrs: number[] = [];
    for (const j of this.w.plantel[c] ?? []) if (st.clube[j] === c) ovrs.push(st.ovrNat(j));
    return efeitoEstrelas(ovrs);
  }

  /** Liga as âncoras do Prompt 22: pela âncora de receita já ligada (mesmo id), pelo nome no país, ou pela ordem na liga. */
  private ligarAncoras22(n0: number, n: number) {
    const w = this.w, usados = new Set(this.ancoras22.keys());
    const porNome = new Map<string, number[]>();
    for (let c = n0; c < n; c++) {
      if (ehReserva(w.clubes[c].nome)) continue;
      const k = normalizarNome(w.clubes[c].nome);
      porNome.set(k, [...(porNome.get(k) ?? []), c]);
    }
    const ligado = (a: Ancora22, c: number) => { this.ancoras22.set(c, a.id); usados.add(c); };
    const resto: Ancora22[] = [];
    for (const a of ANCORAS_22) {
      if ([...this.ancoras22.values()].includes(a.id)) continue;
      const p20 = this.ligacoes.find((l) => l.ancora.clube_id === a.id && l.clube !== null && l.clube >= n0 && l.clube < n && !usados.has(l.clube));
      if (p20) { ligado(a, p20.clube!); continue; }
      const cs = [a.id, ...(a.nomes ?? [])].map(normalizarNome).flatMap((k) => porNome.get(k) ?? []).filter((c) => w.clubes[c].pais === a.pais && !usados.has(c));
      if (cs.length) { cs.sort((x, y) => w.reputacao[y] - w.reputacao[x] || x - y); ligado(a, cs[0]); continue; }
      resto.push(a);
    }
    for (const a of resto) {
      if (!a.ordem || !this.ligaIds.has(a.liga)) continue;
      const L = w.ligaPorId(a.liga);
      const ord = [...L.clubes].filter((c) => c >= n0 && c < n && !ehReserva(w.clubes[c].nome)).sort((x, y) => w.reputacao[y] - w.reputacao[x] || x - y);
      const c = ord[a.ordem - 1];
      if (c !== undefined && !usados.has(c)) { ligado(a, c); this.ancoras22Ordem.add(c); }
    }
  }

  /** Estados iniciais (ano 0): camadas, satisfação, prestígio, sócios, lugares anuais e procura (calibrada à ocupação da
   *  liga), camisolas (âncoras ou topo/meio/cauda da liga), preços e índices. Os contratos dividem-se depois da calibração. */
  private iniciar22(n0: number, n: number, financas: Map<string, LinhaFinancas>) {
    const w = this.w, s = this.clubes, x = s.p22, Cm = E22.camadas, Oc = E22.ocupacao, Sc = E22.socios;
    if (n0 === 0) for (const k of Object.keys(MACRO_22)) this.mPatroc.set(k, 1);
    this.ligarAncoras22(n0, n);
    const anc = (c: number) => { const id = this.ancoras22.get(c); return id ? ANCORAS_22.find((a) => a.id === id) : undefined; };
    const ipcGer = ipcMercado(MACRO_22[Sc.pais_ref]);
    for (let c = n0; c < n; c++) {
      const o = c * N_F, rep = w.reputacao[c], T = Math.max(0.5, s.adeptos[c]);
      const g = clamp(Cm.globais_a + Cm.globais_b * Math.pow(clamp((rep - Cm.globais_r0) / (100 - Cm.globais_r0), 0, 1), Cm.globais_e), 0, Cm.globais_max);
      x[o + F.G] = T * g; x[o + F.N] = T * (1 - g) * Cm.nucleo; x[o + F.C] = T - x[o + F.G] - x[o + F.N];
      x[o + F.SAT] = x[o + F.SAT_ANT] = E22.satisfacao.inicial;
      x[o + F.FDIV] = x[o + F.PRECO] = x[o + F.INFL] = x[o + F.MKIT] = x[o + F.MFORMA] = 1;
      x[o + F.FORMA_ESP] = 1.4;
      const cfg = this.cfg22(c), a = anc(c);
      x[o + F.ROY] = a?.royalty ?? cfg?.royalty_pct ?? E22.camisolas.royalty;
      x[o + F.HOSP] = E22.hospitalidade.min + (E22.hospitalidade.max - E22.hospitalidade.min) * clamp((rep - E22.hospitalidade.r0) / (100 - E22.hospitalidade.r0), 0, 1);
      const m = macroDe(this.paisMacro(c));
      x[o + F.QUOTA] = Math.max(Sc.quota_min, (Sc.quota_ref * ipcMercado(m)) / ipcGer);
      x[o + F.PRECO_CAM] = a?.preco ?? cfg?.preco_camisola_lista_eur ?? Math.round(60 * ipcMercado(m));
      const e0 = this.estrelaAlvo(c);
      x[o + F.EST] = x[o + F.EST0] = x[o + F.EST_PICO] = x[o + F.EST_ALVO] = e0;
      const l = w.liga[c];
      x[o + F.TV0] = l >= 0 ? Math.max(1, this.tvTotal(w.ligas[l].regras)) : 1;
    }
    // Por liga: forma esperada, prestígio e Europa pela ordem de reputação; procura calibrada à ocupação alvo; camisolas.
    const ordem = this.rankingCoeficiente();
    for (const L of w.ligas) {
      const cs = L.clubes.filter((c) => c >= n0 && c < n);
      if (!cs.length) continue;
      const cfg = LIGAS_ECONOMIA[L.regras.id]?.economia_v22, nv = L.regras.nivel, uefa = this.ehLigaUEFA(L.regras.id);
      const ord = [...L.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b), nL = ord.length;
      const pesoNivel = Math.pow(0.5, nv - 1);
      for (const c of cs) {
        const o = c * N_F, k = ord.indexOf(c), rep = w.reputacao[c], frac = nL > 1 ? 1 - k / (nL - 1) : 0.5;
        x[o + F.FORMA_ESP] = E22.forma.esperada_min + (E22.forma.esperada_max - E22.forma.esperada_min) * frac;
        x[o + F.POS_MED] = frac * pesoNivel;
        x[o + F.TIT_NAC] = nv === 1 ? [2, 1.2, 0.6, 0.3][k] ?? 0 : 0;
        const oc = ordem.get(c) ?? 999;
        x[o + F.TIT_EUR] = uefa ? (rep >= 90 ? 1.2 : rep >= 85 ? 0.6 : rep >= 80 ? 0.2 : 0) : nv === 1 && k === 0 && rep >= 75 ? 0.4 : 0;
        x[o + F.EUROPA] = x[o + F.EUR_REF] = nv !== 1 ? 0 : uefa ? (oc <= 36 ? 1 : oc <= 72 ? 0.6 : oc <= 108 ? 0.35 : 0) : k < 2 ? 1 : k < 4 ? 0.6 : 0;
      }
      // Procura: e^(a + b·z)·capacidade (z = reputação normalizada); a por bisecção para a ocupação média da liga.
      const reps = cs.map((c) => w.reputacao[c]), mu = reps.reduce((p, q) => p + q, 0) / reps.length;
      const sd = Math.sqrt(reps.reduce((p, q) => p + (q - mu) ** 2, 0) / reps.length) || 1;
      const alvo = cfg?.ocupacao_media_alvo ?? Oc.generica.ocupacao;
      const ordRep = [...L.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a] || a - b), frac = new Map(cs.map((c) => [c, fraccaoLugares(L.regras.id, ordRep.indexOf(c))]));
      const definir = (aa: number) => {
        for (const c of cs) {
          const o = c * N_F, cap = Math.max(1, s.capacidade[c]), fr = frac.get(c)!, D = Math.exp(aa + Oc.dispersao * (w.reputacao[c] - mu) / sd) * cap;
          x[o + F.LA] = Math.min(E22.lugares.tecto * cap, fr * Math.min(D, cap));
          x[o + F.AVULSA0] = Math.max(0, D - x[o + F.LA]);
          x[o + F.C_REF] = x[o + F.C];
        }
      };
      const media = (aa: number) => {
        definir(aa);
        let t = 0, k = 0;
        for (const c of cs) for (const d of cs) if (d !== c) { t += this.ocupacaoJogo(c, d, 'liga'); k++; }
        return k ? t / k : alvo;
      };
      definir(calibrarProcura(media, alvo));
      // Camisolas: âncoras; os outros pela interpolação geométrica (reputação) entre cauda, meio e topo da liga.
      const livres = cs.filter((c) => !anc(c)?.unidades).sort((a, b) => w.reputacao[a] - w.reputacao[b]);
      const pts: [number, number][] = livres.length ? [[w.reputacao[livres[0]], cfg?.unidades_cauda ?? 2000], [w.reputacao[livres[Math.floor(livres.length / 2)]], cfg?.unidades_meio ?? 6000], [w.reputacao[livres[livres.length - 1]], cfg?.unidades_topo ?? 20000]] : [];
      const B = pts.length && pts[2][0] > pts[0][0] ? clamp((Math.log(pts[2][1]) - Math.log(pts[0][1])) / (pts[2][0] - pts[0][0]), 0, E22.camisolas.declive_max) : 0;
      for (const c of cs) {
        const o = c * N_F, a = anc(c);
        x[o + F.UNID0] = a?.unidades ?? interpolarGeo(pts, w.reputacao[c]);
        x[o + F.B_REP] = B;
        x[o + F.GLOBAL] = (a?.unidades ?? 0) >= E22.camisolas.global_unidades || w.reputacao[c] >= E22.reputacao.global ? 1 : 0;
      }
    }
    for (let c = n0; c < n; c++) {
      const o = c * N_F, a = anc(c), cfg = this.cfg22(c), f = financas.get(w.clubes[c].id);
      if (w.liga[c] < 0) {
        const cap = Math.max(1, s.capacidade[c]);
        x[o + F.LA] = E22.lugares.fraccao * Oc.generica.ocupacao * cap; x[o + F.AVULSA0] = (1 - E22.lugares.fraccao) * Oc.generica.ocupacao * cap; x[o + F.C_REF] = x[o + F.C];
        x[o + F.UNID0] = 2000;
      }
      // Editor (financas.csv): os valores do utilizador têm prioridade.
      const num = (k: string) => { const v = f?.[k]; return v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined; };
      const fN = num('fas_nucleo'), fC = num('fas_casuais'), fG = num('fas_globais');
      if (fN !== undefined) x[o + F.N] = Math.max(0, fN);
      if (fC !== undefined) x[o + F.C] = Math.max(0, fC);
      if (fG !== undefined) x[o + F.G] = Math.max(0, fG);
      if (fC !== undefined) x[o + F.C_REF] = x[o + F.C];
      const la = num('lugares_anuais');
      if (la !== undefined) { const D = x[o + F.LA] + x[o + F.AVULSA0]; x[o + F.LA] = clamp(la, 0, s.capacidade[c]); x[o + F.AVULSA0] = Math.max(0, Math.max(D, Math.min(s.capacidade[c], x[o + F.LA] / BILHETES.tecto)) - x[o + F.LA]); }
      x[o + F.FILA] = num('fila_espera') ?? 0;
      x[o + F.UNID0] = num('camisolas_ano') ?? x[o + F.UNID0];
      s.adeptos[c] = x[o + F.N] + x[o + F.C] + x[o + F.G];
      x[o + F.SOC] = num('socios') ?? a?.socios ?? Math.min((cfg?.frac_socios ?? Oc.generica.frac_socios) * x[o + F.N] * 1000, E22.socios.max_capacidade * Math.max(1, s.capacidade[c]));
      const local = x[o + F.N] + 0.3 * x[o + F.C];
      x[o + F.SOC_K] = x[o + F.SOC] / Math.max(1e-6, local);
      x[o + F.SOC_MAX] = x[o + F.SOC_INI] = x[o + F.SOC];
      x[o + F.LA_REF] = x[o + F.LA]; x[o + F.LOC0] = local;
      // Bases dos alvos: no ano 0 cada camada está no seu alvo.
      x[o + F.BL] = x[o + F.N] / (0.9 + (0.2 * x[o + F.SAT]) / 100);
      x[o + F.BR] = x[o + F.C] / (0.6 + 0.4 * 0.5);
      x[o + F.BG] = x[o + F.G] / ((0.5 + 0.5 * sPrestigio(x, o)) * (1 + x[o + F.EST]) * (1 + 0.25 * x[o + F.EUROPA]));
      x[o + F.FANS0] = x[o + F.FAS_ANT] = fasActivos(x, o); x[o + F.REP0] = w.reputacao[c];
      x[o + F.CAM] = x[o + F.CAM_INI] = x[o + F.UNID0];
      x[o + F.N_INI] = x[o + F.N]; x[o + F.C_INI] = x[o + F.C]; x[o + F.G_INI] = x[o + F.G];
      x[o + F.F0] = factorRenovacao(w.reputacao[c], sPrestigio(x, o), 1, 1, 1);
      x[o + F.INICIADO] = 1;
    }
  }

  /** Divide o comercial calibrado (patrocínio residual) em contratos: equipamento (âncora, ou total − royalties, ou 40%
   *  dos royalties), principal, secundários e outros; durações sorteadas. Valores do editor por cima. */
  private dividirComercial22(c: number, f?: LinhaFinancas) {
    const w = this.w, s = this.clubes, x = s.p22, o = c * N_F, K = E22.comercial;
    const id = this.ancoras22.get(c), a = id ? ANCORAS_22.find((q) => q.id === id) : undefined;
    const rng = Rng.de(w.semente, 'contratos22', w.clubes[c].id);
    const manual = f?.origem === 'manual';
    // Âncora ligada só pela ordem na liga, sem âncora P20 ou sem âncora: as royalties não passam de uma fracção do comercial calibrado
    // (as unidades descem; o total do ano 0 fica igual).
    const roy0 = royaltiesAno(x, o), tot = s.patrocinio[c] + roy0, lim = E22.camisolas.royalty_max_fraccao * tot;
    if (!manual && (!a || this.ancoras22Ordem.has(c) || !this.ancoraDe.has(c)) && f?.camisolas_ano === undefined && roy0 > lim && roy0 > 0) {
      const k = lim / roy0;
      x[o + F.UNID0] *= k; x[o + F.CAM] *= k; x[o + F.CAM_INI] *= k; x[o + F.CAM_EPOCA] *= k;
      s.patrocinio[c] = tot - royaltiesAno(x, o);
    }
    const R = s.patrocinio[c], roy = royaltiesAno(x, o);
    let kit = 0, princ = R, sec = 0, outros = 0;
    if (!manual) {
      kit = a?.kit_base ?? (a?.kit_total ? Math.max(0, a.kit_total - roy) : Math.max(E22.camisolas.base_minimo, E22.camisolas.base_equipamento * roy * (E22.camisolas.royalty / Math.max(1e-6, x[o + F.ROY]))));
      kit = Math.min(kit, tectoContrato('equipamento', epocaDoClube(w, c)), Math.max(0, K.kit_max * (R + roy) - roy), Math.max(0, R - CM.minimo));
      const resto = R - kit;
      princ = Math.max(CM.minimo * K.principal, resto * K.principal); sec = resto * K.secundarios;
      // 22/12/2026: contratos reais dos grandes (âncora) e tectos mundiais; o resto da calibração vai para «outros».
      const ano0 = epocaDoClube(w, c);
      princ = Math.min(a?.principal ?? princ, tectoContrato('principal', ano0), resto);
      sec = Math.min(a?.secundarios ?? sec, tectoContrato('secundarios', ano0), Math.max(0, resto - princ));
      outros = Math.max(0, resto - princ - sec);
    }
    const ano = epocaDoClube(w, c);
    const num = (k: string) => { const v = f?.[k]; return v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined; };
    x[o + F.PRINC] = princ; x[o + F.PRINC_FIM] = s.patrocinioFim[c] || ano + rng.int(0, 3);
    x[o + F.SEC] = num('contrato_secundarios') ?? sec; x[o + F.SEC_FIM] = num('contrato_secundarios_fim') ?? ano + rng.int(0, 2);
    x[o + F.KIT] = num('contrato_equipamento') ?? kit; x[o + F.KIT_FIM] = num('contrato_equipamento_fim') ?? ano + rng.int(1, 7);
    x[o + F.OUTROS] = num('contrato_outros') ?? outros;
    x[o + F.PRINC_FIM] = num('patrocinio_fim') ?? x[o + F.PRINC_FIM];
    x[o + F.PRINC0] = x[o + F.PRINC]; x[o + F.SEC0] = x[o + F.SEC]; x[o + F.KIT0] = x[o + F.KIT];
    s.patrocinio[c] = x[o + F.PRINC]; s.patrocinioFim[c] = x[o + F.PRINC_FIM];
    x[o + F.COM_INI] = comercialAno(x, o);
  }

  /** Mês de jogo: estados de cada clube (O(clubes)), royalties das camisolas e quotas dos sócios. */
  private mes22(dia: number) {
    const w = this.w, s = this.clubes, x = s.p22, d = new Date(dia * 864e5), mes = d.getUTCMonth(), ano = d.getUTCFullYear();
    for (let c = 0; c < s.n; c++) {
      if (w.liga[c] < 0) continue;
      const o = c * N_F;
      if (!x[o + F.INICIADO]) continue;
      const r = passoMes(x, o, { mes, ano, rep: w.reputacao[c], forma: s.forma[c] || x[o + F.FORMA_ESP], saude: s.administracaoAte[c] ? 3 : s.saude[c], estrelaAlvo: this.estrelaAlvo(c), precoRel: precoSentido(x, o, this.precoRelativo(c)) });
      s.adeptos[c] = x[o + F.N] + x[o + F.C] + x[o + F.G];
      if (r.royalties > 0) this.receber(c, 'comercial', r.royalties);
      // Clube do utilizador: vendas a mais por números novos, jogadores em grande forma e reforços (25/12/2026).
      if (c === (w.motor?.clubeUtilizador ?? -1) && this.camisolas.extraPorPagar > 0) { this.receber(c, 'comercial', this.camisolas.extraPorPagar); this.camisolas.extraPorPagar = 0; }
      // Prompt 35: as quotas entram na caixa a 15 de Julho; depois só se acertam os sócios que entram e saem. Gravações de
      // antes acabam a época em curso ao mês.
      if (x[o + F.MENSAL]) this.receber(c, 'quotas', this.quotasAno(c) / 12);
      else { const v = acertoMensal(this, c, mes); if (v > 0) this.receber(c, 'quotas', v, 'Sócios novos'); else if (v < 0) s.lancar(c, 'quotas', v, 'Sócios que saíram'); }
      if (r.eventos) this.eventos22(dia, c, r.eventos);
    }
  }

  /** Textos dos eventos do Prompt 22 (alertas na UI e imprensa). */
  eventosAdeptos(dia: number, c: number, ev: number) { this.eventos22(dia, c, ev); }
  private eventos22(dia: number, c: number, ev: number, extra?: { renovado?: { tipo: string; valor: number; anos: number }[] }) {
    const s = this.clubes, x = s.p22, o = c * N_F, nome = this.w.clubes[c].nome, M = (v: number) => `${(v / 1e6).toFixed(1).replace('.', ',')} M€`;
    const sat = Math.round(x[o + F.SAT]);
    if (ev & EV.PROTESTO) this.registar(dia, c, 'adeptos', `Adeptos do ${nome} em protesto (satisfação ${sat}/100)`, sat);
    if (ev & EV.BOICOTE) this.registar(dia, c, 'adeptos', `Boicote dos adeptos do ${nome}: assistências −${Math.round(100 * (1 - E22.satisfacao.boicote_assistencia))}% durante ${E22.satisfacao.boicote_meses} meses`, sat);
    if (ev & EV.CRISE) this.registar(dia, c, 'adeptos', `Crise entre o ${nome} e os adeptos (satisfação ${sat}/100)`, sat);
    if (ev & EV.ESTRELA_CHEGA) this.registar(dia, c, 'adeptos', `Chegada de uma estrela ao ${nome}: mais adeptos e vendas de camisolas a disparar`);
    if (ev & EV.ESGOTADAS) this.registar(dia, c, 'adeptos', `Camisolas esgotadas no ${nome}: ritmo de ${Math.round(x[o + F.CAM]).toLocaleString('pt-PT')} por ano`, x[o + F.CAM]);
    if (ev & EV.ESTRELA_SAI) this.registar(dia, c, 'adeptos', `Saída da estrela do ${nome}: metade dos adeptos que trouxe fica`);
    if (ev & EV.RECORDE_SOCIOS) this.registar(dia, c, 'adeptos', `Recorde de sócios no ${nome}: ${Math.round(x[o + F.SOC]).toLocaleString('pt-PT')}`, x[o + F.SOC]);
    if (ev & EV.CLAUSULA_DESCIDA) this.registar(dia, c, 'comercial', `Cláusula de descida: o patrocínio principal do ${nome} cai para ${M(x[o + F.PRINC])}/ano e o equipamento para ${M(x[o + F.KIT])}/ano`, x[o + F.PRINC]);
    if (ev & EV.CLAUSULA_EUROPA) this.registar(dia, c, 'comercial', `Sem Europa: o patrocínio principal do ${nome} desce ${Math.round(100 * E22.comercial.sem_europa)}% (${M(x[o + F.PRINC])}/ano)`, x[o + F.PRINC]);
    if (ev & EV.ESCANDALO) this.registar(dia, c, 'comercial', `Escândalo no ${nome}: um patrocinador rescinde e paga a multa do contrato`);
    const NOME: Record<string, string> = { principal: 'o patrocínio principal', secundarios: 'os patrocínios secundários', equipamento: 'o contrato de equipamento' };
    for (const r of extra?.renovado ?? []) this.registar(dia, c, 'comercial', `${nome} renova ${NOME[r.tipo]}: ${M(r.valor)}/ano por ${r.anos} ${r.anos === 1 ? 'época' : 'épocas'}`, r.valor);
  }

  /** Fecho da época (Prompt 22): mercado de patrocínio dos países, depois cada clube das ligas do calendário. */
  private fecharEpoca22(t: Temporada, reg: RegistoEpoca, descidos: Map<number, [string, string]>, subidos: Map<number, [string, string]>) {
    const w = this.w, s = this.clubes, x = s.p22, ano = t.ano, dia = t.base + 51 * 7;
    if (t.grupo === 'ago_mai') this.actualizarMacro22(ano + 1);
    const campeoes = new Set(Object.values(reg.campeoes));
    const europa = new Map<number, number>(), tituloEur = new Map<number, number>(), finalEur = new Set<number>(), ucl = new Set<number>(), uel = new Set<number>();
    for (const [id, rc] of Object.entries(reg.continentais)) {
      const base = id.replace(/_PO$/, ''), peso = E22.europa[base] ?? 0;
      for (const [cs, fase] of Object.entries(rc.fases)) {
        const c = Number(cs);
        europa.set(c, Math.max(europa.get(c) ?? 0, peso));
        if (base === 'UCL') ucl.add(c);
        if (base === 'UEL') uel.add(c);
        if (fase === 'final' || fase === 'vencedor') finalEur.add(c);
      }
      if (rc.vencedor >= 0) tituloEur.set(rc.vencedor, Math.max(tituloEur.get(rc.vencedor) ?? 0, base === 'UCL' ? 1 : base === 'UEL' ? E22.prestigio.eur_uel : E22.prestigio.eur_uecl));
    }
    const pos = new Map<number, number>();
    for (const [id, tab] of Object.entries(reg.tabelas)) {
      const nv = this.nivelLiga(id), n = tab.length;
      tab.forEach((l, i) => pos.set(l.clube, (n > 1 ? 1 - i / (n - 1) : 0.5) * Math.pow(0.5, Math.max(0, nv - 1))));
    }
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      const o = c * N_F;
      if (c >= s.n || !x[o + F.INICIADO]) continue;
      const pm = this.paisMacro(c), m = macroDe(pm);
      const ligaNova = descidos.get(c)?.[1] ?? subidos.get(c)?.[1] ?? w.ligas[li].regras.id;
      const cfgN = LIGAS_ECONOMIA[ligaNova]?.economia_v22;
      const sector = cfgN ? Object.values(cfgN.peso_sector).reduce((a, b) => a + b, 0) : 1;
      const ctx: CtxAno = {
        ano, rep: w.reputacao[c], capacidade: s.capacidade[c], campeao: campeoes.has(c), europa: europa.get(c) ?? 0, tituloEuropeu: tituloEur.get(c) ?? 0,
        finalEuropeia: finalEur.has(c), ucl: ucl.has(c), desceu: descidos.has(c), subiu: subidos.has(c), posScore: pos.get(c) ?? x[o + F.POS_MED], crise: s.saude[c] >= 2,
        mPatroc: this.mPatroc.get(pm) ?? 1, choqueRenovacao: CHOQUES_22.renovacao[pm]?.[ano] ?? 0,
        fTV: Math.pow(Math.max(1, this.ligaIds.has(ligaNova) ? this.tvTotal(w.ligaPorId(ligaNova).regras) : x[o + F.TV0]) / Math.max(1, x[o + F.TV0]), E22.comercial.expoente_tv),
        sector, inflacao: inflacao22(m, ano + 1),
      };
      // Clube do utilizador (21/12/2026): propostas do director comercial e bónus próprios dos contratos escolhidos.
      const util = c === (w.motor?.clubeUtilizador ?? -1);
      const props = util ? this.patrocPropostas.filter((p) => p.ano === ano) : [];
      if (util) {
        ctx.naoRenovar = props.reduce((b, p) => b | ({ principal: 1, secundarios: 2, equipamento: 4 } as const)[p.tipo], 0);
        ctx.semBonusPrincipal = this.patrocTermos.some((t) => t.tipo === 'principal' && t.ate >= ano);
        ctx.semBonusKit = this.patrocTermos.some((t) => t.tipo === 'equipamento' && t.ate >= ano);
      }
      const bonusProprio = util ? bonusTermos(w, c, ano, this.patrocTermos, { ucl: ucl.has(c), uel: uel.has(c), campeao: campeoes.has(c) }) : 0;
      const r = fechoAno(x, o, ctx, Rng.de(w.semente, 'p22', w.clubes[c].id, ano));
      if (r.bonus + bonusProprio > 0) this.receber(c, 'comercial', r.bonus + bonusProprio);
      if (bonusProprio > 0) this.registar(dia, c, 'comercial', `Bónus dos patrocinadores (Europa/título): ${(bonusProprio / 1e6).toFixed(1)} M€`, bonusProprio);
      if (util) {
        for (const f of aplicarPropostas(w, c, ano, props, this.patrocTermos)) this.registar(dia, c, 'comercial', `${NOME_PATROC[f.tipo]}: ${f.op.nome.toLowerCase()} — ${(f.op.valor / 1e6).toFixed(1)} M€/ano por ${f.op.anos} épocas`, f.op.valor);
        this.patrocPropostas = this.patrocPropostas.filter((p) => p.ano > ano);
        this.patrocTermos = this.patrocTermos.filter((t) => t.ate > ano);
      }
      s.patrocinio[c] = x[o + F.PRINC]; s.patrocinioFim[c] = x[o + F.PRINC_FIM];
      s.adeptos[c] = x[o + F.N] + x[o + F.C] + x[o + F.G];
      if (r.eventos) this.eventos22(dia, c, r.eventos, r);
      // Aviso ao utilizador: contratos que acabam na próxima época (renovação ao fecho, com o prestígio e o mercado de então).
      if (c === (w.motor?.clubeUtilizador ?? -1)) {
        const fim: [string, number][] = [['o patrocínio principal', x[o + F.PRINC_FIM]], ['os patrocínios secundários', x[o + F.SEC_FIM]], ['o contrato de equipamento', x[o + F.KIT_FIM]]];
        const exp = fim.filter(([, f]) => f <= ano + Math.ceil(E22.comercial.aviso_meses / 12)).map(([n]) => n);
        if (exp.length) this.registar(dia, c, 'comercial', `Expira no fim da próxima época: ${exp.join(', ')} do ${w.clubes[c].nome}`);
      }
    }
  }

  /** m_patroc de cada país para o ano (inflação efectiva + 0,6·crescimento + choque raro em ciclos de 2–3 anos). */
  actualizarMacro22(ano: number) {
    const M = E22.macro;
    for (const k of Object.keys(MACRO_22)) {
      const rng = Rng.de(this.w.semente, 'macro22', k, ano);
      let ch = this.choquePais.get(k);
      if (ch && ch[1] <= 0) { this.choquePais.delete(k); ch = undefined; }
      if (!ch && rng.chance(M.choque_prob)) { ch = [(2 * rng.next() - 1) * M.choque, rng.int(M.choque_anos[0], M.choque_anos[1])]; this.choquePais.set(k, ch); }
      const choque = ch ? ch[0] : 0;
      if (ch) ch[1]--;
      this.mPatroc.set(k, proximoMPatroc(this.mPatroc.get(k) ?? 1, k, MACRO_22[k], ano, choque));
    }
  }

  /** Previsão da receita comercial das próximas épocas (contratos em vigor até ao fim; depois a renovação estimada). */
  previsaoComercial22(c: number, anos = 3): { epoca: number; valor: number }[] {
    const w = this.w, s = this.clubes, x = s.p22, o = c * N_F, ano = epocaDoClube(w, c);
    const pm = this.paisMacro(c), m = macroDe(pm);
    const fr = factorRenovacao(w.reputacao[c], sPrestigio(x, o), this.mPatroc.get(pm) ?? 1, 1, 1) / Math.max(1e-9, x[o + F.F0]);
    const out: { epoca: number; valor: number }[] = [];
    for (let k = 1; k <= anos; k++) {
      const a = ano + k;
      const v = (x[o + F.PRINC_FIM] >= a ? x[o + F.PRINC] : x[o + F.PRINC0] * fr) + (x[o + F.SEC_FIM] >= a ? x[o + F.SEC] : x[o + F.SEC0] * fr)
        + (x[o + F.KIT_FIM] >= a ? x[o + F.KIT] : x[o + F.KIT0] * Math.sqrt(fr)) + x[o + F.OUTROS] * Math.pow(1 + inflacao22(m, a), k) + royaltiesAno(x, o) + s.p23[c * N23 + G23.NAMING];
      out.push({ epoca: a, valor: Math.round(v) });
    }
    return out;
  }

  /** Despesa anual estimada (salários, encargos, staff, manutenção, juros). */
  despesaAnual(c: number): number {
    const s = this.clubes;
    const fora = Math.max(0, s.dividaBanco[c] - this.dividas.soma(c, (k) => k.credor === 'banco')) * s.juroBanco[c];
    const presidente = this.carteira?.clube === c ? this.carteira.salarioAnual : 0;
    const x23 = s.p23, o23 = c * N23;
    return s.folha[c] + s.orcStaff[c] + this.fase37 * encargosAno(this, c) + presidente + this.dividas.jurosAnuais(c) + fora + (x23[o23 + G23.RENDA] || ESTADIO23.manutencao * x23[o23 + G23.REPOS]);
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

  /** Prémios das provas da época (classificação na liga, taças e competições continentais), uma vez por época: na semana do
   *  fecho do ano económico, com as provas já acabadas, para entrarem nesse balanço (01/01/2027); senão, no fecho da época. */
  private pagarPremiosEpoca(t: Temporada, reg: ProvasDaEpoca) {
    if (this.premiosPagos === t.ano) return;
    this.premiosPagos = t.ano;
    const w = this.w, s = this.clubes;
    this.cacheTV.clear();
    // TV da liga (Bloco 2): distribuição com a tabela final; paga-se o que falta à parte fixa já paga durante a época.
    // Prémios de liga, se a folha os tiver.
    for (const [id, tab] of Object.entries(reg.tabelas)) {
      const L = w.ligaPorId(id), cfg = LIGAS_ECONOMIA[id];
      const clubes = tab.map((l) => l.clube);
      const total = cfg ? calcularDistribuicao(cfg, this.entradasTV(clubes, tab), this.tvTotal(L.regras)).total : clubes.map(() => this.tvTotal(L.regras) / clubes.length);
      tab.forEach((linha, i) => {
        const c = linha.clube;
        const texto = textoClassificacao(L.regras.nome, i + 1);
        this.receber(c, 'tv', total[i] - (c < this.tvFixa.length ? this.tvFixa[c] : 0), texto);
        this.quotaTV.set(c, total[i]);
        const pr = L.regras.premios?.find((x) => x.posicao === i + 1);
        if (pr) this.receber(c, 'premios', pr.valor_eur, texto);
        if (i === 0) this.bonusTitulo(c, 'liga', L.regras.nome);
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
        if (reg.tacas[id]?.vencedor === c) { v += tab.campeaoExtra; this.bonusTitulo(c, 'taca', tc.regras.nome ?? id); }
        this.receber(c, 'premios', v, tc.regras.nome ?? id);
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
      if (pr?.por_equipa_eur) for (const c of a.participantes) this.receber(c, 'premios', m * pr.por_equipa_eur, `${nomeCont(w, base)} (play-off de acesso)`);
    }
    // Coeficiente de 10 anos: sai a época mais antiga, entra a que acabou (só no calendário europeu).
    if (t.grupo === 'ago_mai') for (const [c, h] of this.coefHist) { h.push(pontosEpoca.get(c) ?? 0); if (h.length > COEFICIENTE_UEFA.janela_anos) h.shift(); }
    this.europaUltima.clear();
    for (let c = 0; c < s.n; c++) { const v = s.contas[c * N_RUB + iP] - antesEuropa[c]; if (v > 0) this.europaUltima.set(c, v); }
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) if (c < s.n) registarEuropa(this, c, this.europaUltima.get(c) ?? 0);
  }

  /** Imposto e balanço do ano económico `ano`/`ano+1`, uma só vez (gravações antigas: o balanço guardado diz se já se fez). */
  private fecharExercicio(ano: number, dia: number) {
    if (this.exercicio === ano || (this.exercicio < 0 && this.clubes.balancosEpoca.some((x) => x.epoca === epocaExercicio(ano)))) return;
    this.exercicio = ano;
    this.impostoAnual(dia);
    this.clubes.inicioExercicio = this.clubes.seqLivro;
  }

  fecharEpoca(t: Temporada, reg: RegistoEpoca) {
    const w = this.w, s = this.clubes;
    this.garantir(w.clubes.length);
    this.pagarPremiosEpoca(t, reg);
    // Ano económico ainda por fechar (10 de Junho na última semana da época): fecha-se antes de as contas começarem de novo.
    this.fecharExercicio(t.ano, Date.UTC(t.ano + 1, CC.imposto.mes, CC.imposto.dia) / 864e5);
    const ano = t.ano;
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
      if (b) this.receber(c, 'premios', (reg.campeoes[de] === c ? b.campeao : b.outros) * this.multContrato(de), 'Bónus de subida');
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
      // Prompt 37: nunca acima do que os outros custos deixam pagar, sobre a receita sem vendas de jogadores (essas não se repetem todos os anos).
      const alvo = Math.min(SALARIO.alvo_massa_receita.nivel1, this.limiteFairPlay(c) - 0.05, IA.salariosSustentaveis(this, c));
      const corrente = Math.max(0.5 * b.receita, b.receita - receitaJogadores(b.receitas));
      s.escalaClube[c] = clamp((s.escalaClube[c] || 1) * clamp(Math.pow((alvo * corrente) / b.massaSalarial, A.expoente), s.emFaltaCaixa(c) ? CORTES_CRISE.ajuste_min : A.min, A.max), SALARIO.clube.min, SALARIO.clube.max);
    }
    // Prompt 22: adeptos, sócios, lugares anuais, camisolas e contratos comerciais (cláusulas, bónus e renovações).
    // Prompt 23: pressão, desgaste, naming, crises e decisões de obra do estádio (lê a ocupação antes do fecho do P22).
    { const util = this.w.motor?.clubeUtilizador ?? -1, dia = t.base + 51 * 7;
      for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) if (c < s.n) fecharEpoca23(this, c, ano, dia, descidos.has(c), c === util); }
    this.fecharEpoca22(t, reg, descidos, subidos);
    fecharEpocaFinancas(this, t, reg);
    if (t.grupo === 'ago_mai') this.direccao.fecharEpoca(t.base + 51 * 7, t.ano, this.w.motor?.clubeUtilizador ?? -1);
    if (this.w.motor && this.w.jogadores) {
      this.ia.fecharEpoca(t, reg);
      if (t.grupo === 'ago_mai') { const dia = t.base + 51 * 7; dispersarExteriores(w); reverLivres(w, revisaoFim(t.ano), dia); this.mercadoT.anual(dia); this.staff.repor(dia); this.w.selecoes?.evoluirSeleccionadores(dia, t.ano); w.quadro.anual(dia); fecharAnoStaff(w, t.ano); }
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
      if (o >= 6) { add(val('Campeão')); this.bonusTitulo(c, 'continental', nomeCont(this.w, id)); }
      this.receber(c, 'premios', v * mCiclo + (valor?.get(c) ?? 0), nomeCont(this.w, id));
      if (this.coefHist.has(c) && ehCompeticaoUEFA(id)) pontosEpoca.set(c, (pontosEpoca.get(c) ?? 0) + pontosCoeficiente(id, vit.get(c) ?? 0, emp.get(c) ?? 0, o, id === 'UCL'));
    }
  }

  private fecharBalanco(c: number, ano: number, pos?: [string, number]) {
    const w = this.w, s = this.clubes;
    // Brasil e Argentina: os encargos sobre a receita que entrou desde a última semana, antes de as contas recomeçarem.
    { const v = encargosDaReceita(this, c); if (this.fase37 > 0) s.lancarAdiado(c, 'encargos', this.fase37 * v, P37.AP_ENC); }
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
    s.contas.fill(0, c * N_RUB, (c + 1) * N_RUB); s.p37[c * N37 + P37.ENC_REC] = 0;
    if (c === s.livroClube) s.inicioLivro = s.seqLivro;
  }

  /** Abertura de época de um calendário: contratos dos novos, receita prevista, TV fixa, orçamentos. */
  abrirEpoca(t: Temporada) {
    const w = this.w, s = this.clubes;
    this.garantir(w.clubes.length);
    const dia = t.base;
    // Prompt 37: numa gravação de antes, os custos novos entram em três passos, um por época.
    if (t.grupo === 'ago_mai') this.fase37 = CUSTOS37.passos.find((x) => x > this.fase37) ?? 1;
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
      if (w.jogadores) s.folha[c] = garantirContratos(w, c, dia, Rng.de(w.semente, 'contratos', w.clubes[c].id, t.ano), true, this.escala(c));
      // Receita prevista: metade da última época (sem prémios), metade da estimativa pela fórmula.
      const ult = s.balancos[c][s.balancos[c].length - 1];
      const est = this.estimarReceita(c);
      s.receitaPrevista[c] = ult ? 0.5 * (ult.receita - (ult.receitas.premios ?? 0)) + 0.5 * est : est;
      this.tvFixa[c] = this.tvFixaPrevista(c);
      abrirTV(this, c);
      fixarCustos(this, c);
    }
    if (this.w.motor && this.w.jogadores) this.ia.abrirEpoca(t);
    abrirEpocaFinancas(this, t);
    for (let c = 0; c < this.w.clubes.length; c++) actualizarAperto(this, c);
    this.direccao.garantir(t.base);
    for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) this.definirOrcamentos(c);
  }

  /** Eventos de rotina (empréstimos, amortizações, injecções, avisos, staff) só ficam 2 épocas; os importantes (vendas, administrações, treinadores, filosofia, crises, pontos) ficam sempre. */
  podarEventos(dia: number) {
    const rotina = new Set(['emprestimo_banco', 'amortizacao', 'injeccao_anual', 'capital_dono', 'emprestimo_dono', 'aviso', 'aviso_ffp', 'staff', 'fim_proibicao', 'divida', 'atraso']);
    // 30/12/2026: com um clube escolhido, os dos outros clubes também só ficam 2 épocas (os ecrãs mostram só os do clube do
    // utilizador; a imprensa só lê os da semana). Eram 2,7 MB por época na gravação.
    const cu = this.w.motor?.clubeUtilizador ?? -1;
    this.eventos = this.eventos.filter((x) => dia - x.dia < EVENTOS_RETENCAO_DIAS || (!rotina.has(x.tipo) && (cu < 0 || x.clube === cu)));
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

/** Interpolação geométrica (log) entre pontos (reputação, unidades) ordenados por reputação. */
function interpolarGeo(pts: [number, number][], r: number): number {
  if (!pts.length) return 2000;
  if (r <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [r0, u0] = pts[i - 1], [r1, u1] = pts[i];
    if (r <= r1) return r1 > r0 ? Math.exp(Math.log(u0) + ((Math.log(u1) - Math.log(u0)) * (r - r0)) / (r1 - r0)) : u1;
  }
  return pts[pts.length - 1][1];
}

function premiosDe(w: World, id: string): Premio[] {
  return ((w.continental?.competicoes.find((c) => c.id === id) as { premios?: Premio[] } | undefined)?.premios) ?? [];
}

export function epocaDoClube(w: World, c: number): number {
  const l = w.liga[c];
  return l >= 0 ? w.epocaPorGrupo[w.ligas[l].regras.epoca.calendario] ?? w.epoca : w.epoca;
}

export function diaReferencia(w: World): number {
  return Math.floor(Date.UTC(w.epoca, 7, 1) / 86400000);
}

/** Nome de uma competição continental (para o livro de transacções). */
function nomeCont(w: World, id: string): string {
  return w.continental?.competicoes.find((x) => x.id === id)?.nome ?? id;
}
