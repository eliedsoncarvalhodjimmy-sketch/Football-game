// Mercado de transferências (Prompt 4, Bloco A). Substitui a renovação automática, a lista de livres sem uso e
// a venda forçada do Prompt 3. Negócios em rondas ao longo de dias: oferta → resposta (aceita, recusa, contra-proposta)
// → termos pessoais → exames → registo; rivais e leilão; falhas por rival, lesão, orçamento ou falta de tempo.
// A IA nunca percorre todos os jogadores: usa índices por grupo de posições (ordenados por OVR), listados, livres e
// contratos a acabar, e escolhe de amostras curtas. (O nevoeiro de informação chega no Bloco B.)
import { entradaReforco } from '../equipa/entrosamento.ts';
import { ESC } from '../academia/academia.ts';
import { avisarAbordagem } from '../academia/chefeJuvenil.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import { entradasJanela, falhouHaPouco, podeSair, precoEsperado } from './alvos.ts';
import { negociosDoComprador, negociosDoJogador } from './indiceNegocios.ts';
import { conhecerElegiveis, elegivel, recusaPolitica, soPelaClausula, temPolitica } from './politicaClube.ts';
import { POLITICA_BASCA } from '../config/politicaClube.ts';
import { avaliar, diaAnuncios, limiteFifa, maximoInteressados, melhorInteressado, termosDe, MAX_RECEBIDOS, type Anuncio, type ProcuraIA } from './listados.ts';
import { LISTADOS as L35 } from '../config/listados.ts';
import { Rng, hash32 } from '../core/rng.ts';
import { exJogador } from '../pessoas/carreira.ts';
import { DEADLINE } from '../config/romano.ts';
import { EFEITO_DD } from '../config/direccao.ts';
import { BALNEARIO_STAFF } from '../config/staffEfeitos.ts';
import { autoridadeMes, passoRecuperacao, quedaMoral } from '../staff/balneario.ts';
import { factorSalarios, rondasNegociador } from '../staff/efeitos.ts';
import { NXGN } from '../config/nxgn.ts';
import { DESVIOS, CONTEXTO as CTX, RELACOES as REL, CONTRAPARTE as CPT, NOME_TACTICA, type Tactica } from '../config/desvios.ts';
import type { Contextos } from '../club/desvios.ts';
import { Conselhos } from '../scouting/conselhos.ts';
import { folgaFinanciamento, cobrirFalta } from '../club/financas.ts';
import { aperto, reservaDefice, saudePlano } from '../economia/aperto37.ts';
import { APERTO37 } from '../config/custos37.ts';
import { CONTRATO, EMPRESTIMOS, ESTATUTOS, type Estatuto } from '../config/contratosJogador.ts';
import { CLAUSULAS as CL } from '../config/clausulas.ts';
import { NEGOCIACAO as N, IA_MERCADO as IA, PLANO_PLANTEL, GIGANTES, RIVAL_DIRECTO } from '../config/negociacao.ts';
import { PlanosRecrutamento } from '../scouting/planoRecrutamento.ts';
import { descontoCarga } from './profundidade.ts';
import { PlanosPlantel, type Necessidade, type PlanoClube } from './planoPlantel.ts';
import { IDX_POS, FAMILIARIDADE, POSICOES as POS_NOMES, NOME_POSICAO } from '../config/papeis.ts';
import { CONFEDERACAO_PAIS } from '../config/paises.ts';
import { foraDaListaLiga } from '../regras/listaLiga.ts';
import { VALOR, PRECO } from '../config/valor.ts';
import { Contratos, type Emprestimo } from './contratos.ts';
import { baseEmprestimo, lesaoGrave } from './emprestados.ts';
import { fixarNumeros, herdarNumeros } from '../players/numeros.ts';
import { NUMEROS } from '../config/numeros.ts';
import { Scouting } from '../scouting/conhecimento.ts';
import { PROMOCAO, JUNIORES, ESCALOES, LIMITES_JUVENIS } from '../config/academia.ts';
import { CONHECIMENTO, PREMIO_SALARIAL_DONO } from '../config/scouting.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { regrasDoPais, maxEstrangeirosLista } from '../regras/inscricao.ts';
import { valorMercado, valorBruto, precoPedido, grupoPos, escalaReal, tectoCaroJogador, tectoComprador } from './valor.ts';
import { saoRivais } from '../match/rapido.ts';
import { BOM_SENSO } from '../config/bomSenso.ts';
import { grandeLiga, montra } from './montra.ts';
import { estatutoClube } from '../club/estatuto.ts';
import { eEstrela, eJoia, gosto, idadeRenovar, naoEmpresta, naoVende, precoMinimo } from './bomSenso.ts';
import { aceita, minutosEsperados, salarioPedido, actualizarDescontentamento, pontuarProposta } from './decisaoJogador.ts';
import { salarioMercado, indiceRiqueza, fimDeEpoca, fimEmprestimo, emprestimoAMeio, tectoSalario } from '../economia/contratos.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { MercadoUtilizador, TermosUtilizador } from './mercadoUtilizador.ts';
import { NEG_CLUBE } from '../config/negociacaoUtilizador.ts';
import { PRESTIGIO } from '../config/premios.ts';
import { Direitos, planearDireitos } from './direitos.ts';
import { avisarParcelaVenda, avisarParteDeOutros, avisarVendaFutura } from '../gabinete/financeiro.ts';
import { DIREITOS, FIM_CONTRATO as FC } from '../config/contratosJogador.ts';
import { aleatorio } from '../engine/decision/rng.ts';
import { LIVRES_INICIAIS } from '../config/mundo.ts';
import { gerarJogador, ovrAlvoClube } from '../players/gerador.ts';
import type { POSICOES as POSICOES_J } from '../config/papeis.ts';
import { MinutosJogadores } from './minutos.ts';
import { MINUTOS as MIN } from '../config/minutos.ts';
import { Atractividade, europeia } from './atractividade.ts';
import { ATRACTIVIDADE as ATR } from '../config/atractividade.ts';
import { DECISAO, INTERESSE_VENDA as IV } from '../config/decisaoJogador.ts';
import { IDX, N_ATR } from '../config/atributos.ts';

export type TipoNegocio = 'transferencia' | 'livre' | 'emprestimo' | 'clausula' | 'pre_contrato' | 'formacao';
export type EstadoNegocio = 'oferta' | 'recompra' | 'termos' | 'exames' | 'registo' | 'concluido' | 'falhou';

export interface Negocio {
  id: number;
  tipo: TipoNegocio;
  jogador: number;
  vendedor: number; // −1 = livre
  comprador: number;
  /** Prompt 16: porquê da abordagem (o DD e a necessidade do plano), para o relatório e as notícias. */
  porque?: string;
  /** Reforço "estrela" da janela (Bloco C). */
  estrela?: boolean;
  /** Grande golpe do Verão (29/12/2026). */
  golpe?: boolean;
  estado: EstadoNegocio;
  oferta: number;
  pedido: number;
  maximo: number;
  /** Deadline Day (Prompt 16, Bloco D): o negócio espera pelo último dia da janela para ser registado. */
  esperaAte?: number;
  salario: number;
  estatuto: Estatuto;
  dia: number;
  inicio: number;
  rondas: { dia: number; texto: string }[];
  /** Respostas do vendedor até agora; última contra-proposta. */
  respostas?: number;
  contra?: number;
  motivo?: string;
  /** Empréstimo: fracção do salário paga pelo clube que recebe, opção/obrigação de compra. */
  /** Termos do empréstimo; meses (17/12/2026): duração negociada (sem ela, até ao fim da época). */
  emprestimo?: { salario: number; opcao: number; obrigacao: boolean; meses?: number; /** Prompt 35: taxa, minutos mínimos e direito de o chamar em Janeiro. */ taxa?: number; minutos?: number; chamar?: boolean; /** % de futura venda se comprarem (pontos). */ vendaFutura?: number };
  /** Negócio fechado pelo utilizador (Prompt 5): os termos que ele acordou substituem os sorteados. */
  util?: TermosUtilizador;
  /** Oferta por um jogador do utilizador à espera da resposta dele. */
  aguardaUtilizador?: boolean;
  /** Interesse do jogador já avaliado (19/12/2026); `pressao`: o jogador quer sair e pressiona o vendedor. */
  interesseVisto?: boolean;
  pressao?: boolean;
  /** Direitos que o vendedor (IA) pede nesta venda (Prompt 6): % de venda futura e múltiplo de recompra (0 = nenhum). */
  direitosPlano?: { vendaFutura: number; recompra: number; anosRecompra: number };
  /** 01/01/2027: % de futura venda pedida na última contra-proposta do utilizador (pontos); a que o comprador aceitou está em direitosPlano. */
  contraVenda?: number;
  /** O vendedor aceitou, mas um clube tem a recompra: espera a decisão dele até este dia. */
  recompraAte?: number;
  /** Negócio criado pelo exercício de uma recompra. */
  deRecompra?: boolean;
  /** Onde retoma se o titular não exercer a recompra (termos pessoais, ou concluir já: opção de compra de empréstimo). */
  depoisRecompra?: 'termos' | 'concluir';
  /** Prompt 18: táctica de negociação do comprador (IA); bluff já tentado; desrespeito já contado; jóia/ídolo do vendedor. */
  tactica?: Tactica;
  bluff?: number;
  desrespeito?: boolean;
  joia?: boolean;
  idolo?: boolean;
  /** Prompt 18, Bloco 2: minutos esperados no destino e no clube de origem, no momento dos termos (auditoria). */
  minDestino?: number;
  minOrigem?: number;
}

export interface Parcela { pagador: number; recebedor: number; valor: number; dia: number;
  /** Parcela de uma % de venda futura (01/01/2027): o jogador, qual é e de quantas. */ vf?: { nome: string; k: number; n: number } }

const GRUPOS = ['GR', 'DEF', 'MED', 'AVA'] as const;
/** Plantel mínimo (Prompt 3): o vendedor não vende abaixo disto. */
export const K_MIN = 22;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const data = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);
const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)} M€` : `${Math.round(x / 1e3)} mil €`);

const JANELAS = new WeakMap<object, Map<number, boolean[]>>();

/** «MM-DD» → MMDD, guardado (as janelas são regras fixas das ligas). */
const MES_DIA = new Map<string, number>();
function mesDia(x: string): number {
  let v = MES_DIA.get(x);
  if (v === undefined) { const [m, d] = x.split('-').map(Number); MES_DIA.set(x, (v = m * 100 + d)); }
  return v;
}

export class Mercado {
  contratos = new Contratos();
  /** Direitos futuros (venda futura, recompra): uma estrutura e uma liquidação (Prompt 6, Bloco A). */
  direitos: Direitos;
  /** Plano de plantel por clube (Prompt 6, Bloco B): necessidades, excedentes, insubstituíveis. */
  planos: PlanosPlantel;
  /** Posições reforçadas por clube na janela em curso (para os pedidos do treinador). */
  reforcosJanela = new Map<number, string[]>();
  /** Clubes que já contrataram a estrela da janela (Bloco C: uma por janela). */
  estrelaJanela = new Map<number, number>();
  /** Conselhos dos olheiros ao utilizador (Prompt 16, Bloco B). */
  conselhos: Conselhos;
  negocios: Negocio[] = [];
  concluidos: Negocio[] = [];
  parcelas: Parcela[] = [];
  /** Índices: jogadores contratados por grupo, ordenados por OVR (reconstruídos todos os meses). */
  private porGrupo = new Map<string, Int32Array>();
  private ovrGrupo = new Map<string, Uint8Array>();
  /** Livres por grupo. */
  livres = new Map<string, number[]>();
  /** Gasto e vendas na janela por clube. */
  gastoJanela = new Map<number, number>();
  private vendasJanela = new Map<number, number>();
  private seq = 0;
  /** Prompt 18: jovens que o clube decidiu (em desvio) manter nesta janela em vez de emprestar. */
  private ficaJanela = new Set<number>();
  /** Registo compacto dos negócios fechados (relatórios e calibração). */
  /** Transferências concluídas. `neg` = id do negócio; `anos` = anos de contrato (Prompt 16: Top 50 e jornalista). */
  /** Negócios que caíram ao fecho da janela (Deadline Day; Prompt 16, Bloco D). */
  caidosFecho: { dia: number; jogador: number; de: number; para: number; tipo: TipoNegocio; motivo: string }[] = [];
  /** Jogadores que o agente oferece a outros clubes (fim de contrato sem renovação, 21/12/2026): dia em que começou. */
  oferecidoAgente = new Map<number, number>();
  /** Termos acordados pelo utilizador num pré-contrato (aplicam-se quando o jogador chega). */
  termosPreContrato = new Map<number, TermosUtilizador>();
  registo: { dia: number; tipo: TipoNegocio; jogador: number; de: number; para: number; fee: number; valor: number; idade: number; ovr: number; neg?: number; anos?: number }[] = [];
  /** Contadores (relatórios e testes). */
  estat = { transferencias: 0, livres: 0, emprestimos: 0, clausulas: 0, preContratos: 0, renovacoes: 0, falhados: 0, faltaTempo: 0, renovSemFolga: 0, renovRecusadas: 0, expirados: 0, rescisoes: 0 };

  /** Nevoeiro de informação e scouting (Bloco B). */
  scouting: Scouting;
  /** Listados para venda por grupo (propostas dos agentes) e jovens emprestáveis dos clubes grandes. */
  private listados = new Map<string, number[]>();
  private emprestaveis = new Map<string, number[]>();
  private ordem = new Map<number, number>();
  hoje = 0;
  /** Prompt 35: anúncios do utilizador (condições e clubes interessados) e interesse guardado pelos listados da IA. */
  anuncios = new Map<number, Anuncio>();
  procuraIA = new Map<number, ProcuraIA>();
  /** Último dia em que os anúncios do utilizador correram. */
  diaAnunciado = 0;
  /** Mercado do clube do utilizador (Prompt 5): negociações, ofertas recebidas, shortlist. */
  util: MercadoUtilizador | null = null;
  /** Prompt 18, Bloco 2: necessidade, expectativa e défice de minutos (mensal). */
  minutos: MinutosJogadores;
  /** Plano de recrutamento por época de cada clube (18/12/2026). */
  recrutamento: PlanosRecrutamento;
  /** Prompt 18, Bloco 3: atractividade dos clubes (peso continental, região, montra), calculada no mês. */
  atractividade: Atractividade;

  constructor(public w: World, clausulasCsv: Record<string, string>[] = []) {
    const st = w.jogadores!;
    this.scouting = new Scouting(w);
    this.conselhos = new Conselhos(w, this);
    this.direitos = new Direitos(w);
    this.planos = new PlanosPlantel(w, this);
    this.recrutamento = new PlanosRecrutamento(w, this);
    this.minutos = new MinutosJogadores(w, this);
    this.atractividade = new Atractividade(w, () => this.registo);
    this.contratos.garantir(st.cap);
    this.minutos.garantir(st.cap);
    for (const g of GRUPOS) this.livres.set(g, []);
    const dia = Math.floor(Date.UTC(w.epoca, 6, 1) / 864e5);
    const csv = new Map(clausulasCsv.map((l) => [l.jogador, Number(l.valor)]));
    // Dados reais: a escala do valor tem de existir antes das cláusulas geradas (senão saem com os valores da escala antiga).
    if (w.fonte === 'fm27') this.escala = escalaReal(w);
    // Contratos iniciais: estatuto pela ordem no plantel, bónus, chegada, formação, cláusulas.
    for (let c = 0; c < w.clubes.length; c++) {
      const rng = Rng.de(w.semente, 'contratos-iniciais', w.clubes[c].id);
      const pl = (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      pl.forEach((j, i) => {
        this.definirEstatuto(j, i, dia);
        this.bonus(j);
        this.contratos.chegada[j] = dia - rng.int(0, 6) * 365;
        if (st.paises[st.pais[j]] === w.clubes[c].pais && rng.chance(0.25)) this.contratos.formadoClube[j] = c;
      });
      const semCsv = w.liga[c] >= 0 && CL.sem_clausula_csv.includes(w.ligas[w.liga[c]].regras.id);
      for (const j of pl) {
        const v = semCsv || this.semClausula(j, c) ? 0 : csv.get(st.ids[j]);
        if (v) { this.contratos.clausula[j] = v; this.contratos.clausulaDesde[j] = dia; }
      }
      for (const j of pl) if (!this.contratos.clausula[j]) this.talvezClausula(j, c, dia, rng);
    }
    this.gerarLivresIniciais(dia);
    for (const j of w.economia?.livres ?? []) this.tornarLivre(j, dia);
    this.reindexar();
  }

  /** Funções que o estado gravado não guarda (18/12/2026). */
  religar() { this.atractividade.ligar(() => this.registo); }

  /** Jogadores livres no início do mundo (LIVRES_INICIAIS): por liga, perto do nível dos clubes mais fracos dela. */
  private gerarLivresIniciais(dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia;
    if (!e) return;
    const L = LIVRES_INICIAIS;
    const pos = Object.entries(L.posicoes);
    const tot = pos.reduce((a, [, p]) => a + p, 0);
    w.ligas.forEach((liga) => {
      if (!liga.clubes.length) return;
      const rng = Rng.de(w.semente, 'livres-iniciais', liga.regras.id);
      const base = Math.min(...liga.clubes.map((c) => ovrAlvoClube(w, c)));
      const pais = w.clubes[liga.clubes[0]].pais;
      const n = Math.round(liga.clubes.length * L.por_clube);
      for (let k = 0; k < n; k++) {
        let u = rng.next() * tot;
        const p = (pos.find(([, x]) => (u -= x) < 0) ?? pos[0])[0] as (typeof POSICOES_J)[number];
        const idade = rng.int(L.idade[0], L.idade[1]) + rng.next();
        const ovr = Math.max(35, Math.round(base - rng.int(L.desconto[0], L.desconto[1])));
        const j = gerarJogador(st, rng, { id: `livre_${liga.regras.id}_${k}`, pais, pos: p, idade, dia, ovr, potencial: Math.max(ovr, Math.round(ovr + Math.max(0, 26 - idade) * 1.5)), clube: -3 });
        const c = liga.clubes[liga.clubes.length - 1];
        this.contratos.salarioAnterior.set(j, Math.round(this.salarioMercado(j, c, dia) / 1000) * 1000);
        this.contratos.garantir(st.cap);
        this.tornarLivre(j, dia);
        this.contratos.livreDesde[j] = dia - rng.int(L.meses_livre[0], L.meses_livre[1]) * 30;
      }
    });
  }

  // ---------------------------------------------------------------- utilidades

  private grupo(j: number) { return grupoPos(this.w.jogadores!.posNat[j]); }

  plantel(c: number): number[] {
    const st = this.w.jogadores!;
    return (this.w.plantel[c] ?? []).filter((j) => st.clube[j] === c);
  }

  /** Salário de mercado do jogador no clube c (escala da liga e do clube, inflação). */
  salarioMercado(j: number, c: number, dia: number): number {
    const e = this.w.economia!;
    return Math.min(tectoSalario(this.w, c), salarioMercado(this.w.jogadores!, j, indiceRiqueza(this.w, c), dia, e.escala(c)) * e.inflacao);
  }

  definirEstatuto(j: number, ordem: number, dia: number) {
    const st = this.w.jogadores!;
    const idade = st.idade(j, dia);
    const est: Estatuto = ordem < 11 ? 'titular' : ordem < 18 ? 'rotacao' : idade <= 21 ? 'promessa' : 'suplente';
    this.contratos.estatuto[j] = ESTATUTOS.indexOf(est);
  }

  bonus(j: number) {
    const s = this.w.jogadores!.salario[j];
    const k = this.contratos;
    k.bonusJogo[j] = Math.round(s * CONTRATO.bonus_jogo);
    k.bonusGolo[j] = Math.round(s * CONTRATO.bonus_golo);
    k.bonusAssist[j] = Math.round(s * CONTRATO.bonus_assistencia);
    k.bonusTitulo[j] = Math.round(s * CONTRATO.bonus_titulo);
  }

  /** Janela de transferências aberta para a liga do clube no dia? */
  janelaAberta(c: number, dia: number): boolean {
    const l = this.w.liga[c];
    if (l < 0) return true;
    // As janelas são regras fixas da liga: a conta do dia serve para todos os clubes dela (memória fora da gravação).
    // Guardam-se os últimos dias perguntados: a semana inteira pergunta-se clube a clube.
    let m = JANELAS.get(this);
    if (!m) JANELAS.set(this, m = new Map());
    let x = m.get(dia);
    if (!x) { if (m.size >= 16) m.clear(); m.set(dia, x = []); }
    return x[l] ??= this.janelaDaLiga(l, dia);
  }

  private janelaDaLiga(l: number, dia: number): boolean {
    const r = this.w.ligas[l].regras;
    const jan = r.janelas_transferencias;
    const d = new Date(dia * 864e5);
    const md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
    for (const x of jan) {
      const a = mesDia(x.abre), f = mesDia(x.fecha);
      if (a <= f ? md >= a && md <= f : md >= a || md <= f) return true;
    }
    return false;
  }

  /** Prompt 35: dias da semana (0–6, a partir da segunda-feira) em que a janela do clube está aberta: [primeiro, último], ou
   *  null. A IA age logo no dia da abertura, seja qual for o dia da semana (antes só se via a quinta-feira). */
  diasDeJanela(c: number, segunda: number): [number, number] | null {
    let a = -1, b = -1;
    for (let d = 0; d < 7; d++) if (this.janelaAberta(c, segunda + d)) { if (a < 0) a = d; b = d; }
    return a < 0 ? null : [a, b];
  }

  /** Dia em que a IA abre um negócio nesta semana: o sorteado, dentro dos dias com janela aberta. */
  private diaNegocio(c: number, segunda: number, sorteado: number): number {
    const j = this.diasDeJanela(c, segunda);
    return segunda + (j ? Math.min(j[1], Math.max(j[0], sorteado)) : sorteado);
  }

  /** Último dia da janela aberta (ou o dia, se fechada). */
  fimJanela(c: number, dia: number): number {
    const k = this.w.liga[c] * 100000 + dia, x = this.cacheFimJanela.get(k);
    if (x !== undefined) return x;
    let d = dia;
    while (this.janelaAberta(c, d + 1) && d - dia < 120) d++;
    if (this.cacheFimJanela.size > 5000) this.cacheFimJanela.clear();
    this.cacheFimJanela.set(k, d);
    return d;
  }
  private cacheFimJanela = new Map<number, number>();

  /** Liga em que quase todos os contratos têm cláusula (Espanha). */
  clausulaUniversal(c: number): boolean { const l = this.w.liga[c]; return l >= 0 && CL.ligas_universal.includes(this.w.ligas[l].regras.id); }

  /** Titular ou reserva imediato (ou 1.º/2.º guarda-redes) de um dos principais clubes: contrato sem cláusula. */
  semClausula(j: number, c: number): boolean {
    const w = this.w, st = w.jogadores!, N = CL.nucleo;
    if (w.reputacao[c] < N.reputacao || temPolitica(w, c)) return false;
    const o = st.ovrNat(j), gr = st.posNat[j] === 0;
    let n = 0, ng = 0;
    for (const x of this.plantel(c)) {
      if (x === j) continue;
      const q = st.ovrNat(x);
      if (q > o || (q === o && x < j)) { n++; if (gr && st.posNat[x] === 0) ng++; }
    }
    return n < N.jogadores || (gr && ng < N.guarda_redes);
  }

  /** Retira as cláusulas de quem está nesse grupo; `compensa`: com aumento de salário (não nas gravações antigas).
   *  `ate`: só as cláusulas assinadas até esse dia. */
  retirarClausulasNucleo(c: number, compensa: boolean, ate = Infinity) {
    const k = this.contratos, st = this.w.jogadores!;
    for (const j of this.plantel(c)) {
      if (!k.clausula[j] || k.clausulaDesde[j] > ate || !this.semClausula(j, k.emprestimo.get(j)?.dono ?? c)) continue;
      k.clausula[j] = 0; k.clausulaDesde[j] = 0;
      if (compensa) st.salario[j] = Math.round((st.salario[j] * (1 + CL.recusada_salario)) / 1000) * 1000;
    }
  }

  /** O que o agente pensa de uma cláusula neste contrato (21/12/2026): «quer» uma porta de saída (jovem ambicioso de
   *  potencial acima do clube, ou estrela acima do nível do clube), «evita»-a (jogador feito ao nível do clube, ou clube
   *  grande), ou é-lhe indiferente. */
  preferenciaClausula(j: number, c: number, dia: number): 'quer' | 'evita' | 'neutro' {
    const w = this.w, st = w.jogadores!, X = CL.contexto;
    const nivel = 35 + 0.6 * w.reputacao[c], idade = st.idade(j, dia), ovr = st.ovrNat(j);
    const uni = this.clausulaUniversal(c);
    if (this.semClausula(j, c)) return 'evita';
    if (!uni && w.reputacao[c] >= X.grande_reputacao && ovr < nivel + X.estrela_margem) return 'evita';
    if (idade <= X.jovem_idade && st.pot[j] >= nivel + X.jovem_margem && st.oculto(j, 'amb') >= X.jovem_ambicao) return 'quer';
    if (ovr >= nivel + X.estrela_margem) return 'quer';
    if (!uni && idade >= X.feito_idade && ovr <= nivel + X.feito_margem) return 'evita';
    return 'neutro';
  }

  /** Valor de uma cláusula para este contrato: múltiplo do valor de mercado, mais alto para jovens de potencial e para
   *  jogadores-chave de clubes que não vendem (proibitiva); mais baixo quando é a porta de saída pedida pelo agente. */
  valorClausula(j: number, c: number, dia: number, rng: Rng) {
    const w = this.w, st = w.jogadores!, X = CL.contexto;
    const jovem = st.idade(j, dia) <= 21 ? clamp((st.pot[j] - st.ovrNat(j)) / 20, 0, 1) : 0;
    const MU = this.clausulaUniversal(c) ? CL.universal_multiplo : CL.multiplo;
    let mult = (MU[0] + (MU[1] - MU[0]) * (0.3 * rng.next() + 0.7 * jovem)) * (w.prestigio?.marca(j, dia) ?? 1);
    const top3 = this.plantel(c).map((x) => st.ovrNat(x)).sort((a, b) => b - a)[2] ?? 0;
    const pref = this.preferenciaClausula(j, c, dia);
    if (st.ovrNat(j) >= top3 && w.economia?.ia?.arquetipo[c] !== 'vendedor') mult *= X.chave;
    else if (pref === 'quer') mult = Math.max(X.minimo, mult * X.saida);
    if (temPolitica(w, c)) mult = Math.max(mult, POLITICA_BASCA.clausula_minimo);
    return Math.round((valorMercado(w, j, dia, w.economia!.inflacao) * mult) / 100000) * 100000;
  }

  /** Decide a cláusula de um contrato novo ou renovado da IA (21/12/2026): conforme o costume, o que o agente quer, o arquétipo, o prestígio do jogador e o tamanho do clube; limite por plantel.
   *  Devolve o valor (0 = sem cláusula). Usa um gerador próprio (não mexe na sequência do mercado). */
  decidirClausula(j: number, c: number, dia: number, temAgora = false): number {
    const w = this.w, l = w.liga[c];
    const id = l >= 0 ? w.ligas[l].regras.id : '';
    if (this.semClausula(j, c)) return 0;
    const rng = Rng.de(w.semente, 'clausula', j, c, dia);
    const comum = CL.ligas_comum.includes(id), X = CL.contexto;
    if (this.clausulaUniversal(c) && !temPolitica(w, c)) return rng.chance(CL.costume.universal) ? this.valorClausula(j, c, dia, rng) : 0;
    let p = comum ? CL.costume.comum : CL.costume.rara;
    const pref = this.preferenciaClausula(j, c, dia);
    if (pref === 'quer') p += X.quer; else if (pref === 'evita') p *= X.evita;
    p += CL.arquetipo[w.economia?.ia?.arquetipo[c] ?? ''] ?? 0;
    p += (PRESTIGIO.clausula_prob * (w.prestigio?.valor(j, dia) ?? 0)) / 100; // premiados: mais cláusulas (Prompt 8, Bloco C)
    if (w.reputacao[c] >= X.grande_reputacao) p *= X.grande_factor;
    const max = comum ? CL.maximo_tradicao : CL.maximo_plantel;
    const com = this.plantel(c).filter((x) => x !== j && this.contratos.clausula[x] > 0).length;
    // Clube que só vende pela cláusula (config/politicaClube.ts): todos os contratos a têm.
    const sempre = temPolitica(w, c);
    if (com >= max && !temAgora && !sempre) return 0;
    return rng.chance(sempre ? 1 : Math.min(1, p)) ? this.valorClausula(j, c, dia, rng) : 0;
  }

  /** Cláusula de um contrato novo da IA (no arranque e nas contratações). */
  talvezClausula(j: number, c: number, dia: number, _rng?: Rng) {
    const v = this.decidirClausula(j, c, dia);
    if (v > 0) { this.contratos.clausula[j] = v; this.contratos.clausulaDesde[j] = dia; }
  }

  /** Probabilidade de um jogador recusar renovar para procurar um clube mais forte (21/12/2026): só as estrelas acima
   *  do nível do clube; a ambição pesa, ser da casa e a idade atenuam. */
  recusaRenovar(j: number, c: number, dia: number) {
    const w = this.w, st = w.jogadores!, R = FC.recusa;
    const nivel = 35 + 0.6 * w.reputacao[c], topo = 35 + 0.6 * this.reputacaoTopo(dia);
    let p = clamp((Math.min(st.ovrNat(j), topo) - nivel - R.margem) / R.escala, 0, R.maximo) * (R.base_ambicao + (1 - R.base_ambicao) * st.oculto(j, 'amb') / 20);
    if (this.contratos.formadoClube[j] === c) p *= R.formado;
    if (st.idade(j, dia) >= R.veterano_idade) p *= R.veterano;
    if (temPolitica(w, c)) p *= POLITICA_BASCA.recusa_renovar;
    return p;
  }

  /** Reputação do n-ésimo clube do mundo (FC.recusa.topo_n), guardada por dia. */
  private repTopo = { dia: -1, v: 0 };
  reputacaoTopo(dia: number): number {
    if (this.repTopo.dia !== dia) {
      const r = Array.from(this.w.reputacao).sort((a, b) => b - a);
      this.repTopo = { dia, v: r[Math.min(r.length - 1, FC.recusa.topo_n - 1)] ?? 0 };
    }
    return this.repTopo.v;
  }

  /** Melhores livres do mundo (IA.estrela_livre.top, por OVR natural), guardados por semana. */
  private topoLivres = { dia: -1, js: [] as number[] };
  livresTopo(segunda: number): number[] {
    if (this.topoLivres.dia !== segunda) {
      const st = this.w.jogadores!;
      const js = this.todosLivres().filter((j) => st.clube[j] === -3).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, IA.estrela_livre.top);
      this.topoLivres = { dia: segunda, js };
    }
    return this.topoLivres.js;
  }

  /** Probabilidade de aceitar um pré-contrato: x, ou y se for muito procurado (vários clubes interessados, ou estrela
   *  acima do nível do clube onde está). */
  aceitaPreContrato(j: number, dia: number) {
    const w = this.w, st = w.jogadores!, c = st.clube[j];
    const interessados = new Set(negociosDoJogador(this, j).filter((n) => n.estado !== 'falhou' && n.estado !== 'concluido').map((n) => n.comprador)).size;
    const estrela = c >= 0 && st.ovrNat(j) >= 35 + 0.6 * w.reputacao[c] + FC.procurado_margem;
    return interessados >= FC.procurado_interessados || estrela || this.oferecidoAgente.has(j) ? FC.pre_contrato_procurado : FC.pre_contrato_aceita;
  }

  /** Decisão estável (a mesma durante todo o contrato) de recusar renovar por ambição. */
  querSair(j: number, c: number, dia: number) {
    return aleatorio(`${this.w.semente}|recusa-renovar|${j}|${this.w.jogadores!.fimContrato[j]}`) < this.recusaRenovar(j, c, dia);
  }

  tornarLivre(j: number, dia: number) {
    const st = this.w.jogadores!;
    st.clube[j] = -3;
    if (st.salario[j] > 0) this.contratos.salarioAnterior.set(j, st.salario[j]);
    st.salario[j] = 0;
    this.contratos.livreDesde[j] = dia;
    this.contratos.clausula[j] = 0;
    this.contratos.listado[j] = 0;
    this.contratos.preContrato[j] = -1;
    this.contratos.emprestimo.delete(j);
    this.livres.get(this.grupo(j))!.push(j);
  }

  /** Massa salarial do clube, com os empréstimos (o receptor paga a sua parte; o dono o resto). */
  recalcularFolha(c: number) {
    const w = this.w, st = w.jogadores!, e = w.economia!;
    let f = 0;
    for (const j of this.plantel(c)) { const em = this.contratos.emprestimo.get(j); f += st.salario[j] * (em ? em.salarioReceptor : 1); }
    this.contratos.emprestimo.forEach((em, j) => { if (em.dono === c) f += st.salario[j] * (1 - em.salarioReceptor); });
    e.clubes.folha[c] = f;
  }

  /** Reconstrói os índices por grupo (contratados em clubes em jogo, ordenados por OVR). */
  /** Valor (sem tecto) do 3.º jogador mais valioso do mundo: quem está acima pode passar dos 200 M€ (até 300 M€). */
  limiarTop3 = Infinity;
  /** Dados reais: OVR → OVR equivalente da fórmula do valor (escalaReal), recalculada aqui uma vez por mês. */
  escala: Float32Array | null = null;

  reindexar(dia = this.hoje) {
    const w = this.w, st = w.jogadores!;
    this.hoje = dia;
    if (w.fonte === 'fm27') this.escala = escalaReal(w);
    {
      const vs: number[] = [];
      for (let j = 0; j < st.clube.length; j++) if (st.clube[j] >= 0 && st.ovrNat(j) >= VALOR.top3_ovr_minimo) vs.push(valorBruto(w, j, dia, w.economia?.inflacao ?? 1));
      vs.sort((a, b) => b - a);
      this.limiarTop3 = vs.length >= 3 ? vs[2] : Infinity;
    }
    const por = new Map<string, number[]>(GRUPOS.map((g) => [g, []]));
    this.ordem.clear();
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) this.plantel(c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).forEach((j, i) => { por.get(this.grupo(j))!.push(j); this.ordem.set(j, i); });
    // Reserva compacta (modo fm27): os de 18+ entram nos índices (listados para empréstimo ou venda), fora do plantel.
    if (w.academia) for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0) for (const j of w.academia.reservaDisponivel(c, this.hoje)) { por.get(this.grupo(j))!.push(j); this.ordem.set(j, 99); }
    for (const g of GRUPOS) {
      const a = por.get(g)!.sort((x, y) => st.ovrNat(x) - st.ovrNat(y));
      this.porGrupo.set(g, Int32Array.from(a));
      this.ovrGrupo.set(g, Uint8Array.from(a, (j) => st.ovrNat(j)));
      this.livres.set(g, this.livres.get(g)!.filter((j) => st.clube[j] === -3));
      this.listados.set(g, a.filter((j) => this.contratos.listado[j] > 0));
      // Emprestáveis: jovens (≤ 21) de clubes grandes sem lugar no plano de plantel (antes do 1.º plano: fora dos 18 primeiros).
      // Mais os excedentes do plano (até 27 anos), de qualquer clube: emprestar vem antes de rescindir.
      this.emprestaveis.set(g, a.filter((j) => { const c = st.clube[j]; if (this.contratos.emprestimo.has(j)) return false; if (this.util?.paraEmprestar.includes(j)) return true; const id = st.idade(j, this.hoje); if (id <= PLANO_PLANTEL.excedente_emprestar_idade && this.planos.excedente(c, j)) return true; const plano = this.planos.porClube.get(c); if (plano?.emprestar.includes(j)) return id <= EMPRESTIMOS.idade_maxima; return w.reputacao[c] >= EMPRESTIMOS.emprestador_reputacao && id <= EMPRESTIMOS.idade_maxima && !plano && (this.ordem.get(j) ?? 0) >= 18; }));
    }
  }

  /** Listados para venda e emprestáveis (todos os grupos), para a interface do Mercado. */
  /** (Calculados na hora: os índices só se refazem uma vez por mês.) */
  todosListados(): number[] { const st = this.w.jogadores!; return GRUPOS.flatMap((g) => [...(this.porGrupo.get(g) ?? [])]).filter((j) => st.clube[j] >= 0 && this.contratos.listado[j] > 0); }
  todosEmprestaveis(dia: number): number[] {
    const w = this.w, st = w.jogadores!;
    const out: number[] = [];
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || w.reputacao[c] < EMPRESTIMOS.emprestador_reputacao) continue;
      this.plantel(c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).forEach((j, i) => { if (i >= 18 && st.idade(j, dia) <= EMPRESTIMOS.idade_maxima && !this.contratos.emprestimo.has(j)) out.push(j); });
    }
    return out;
  }
  todosLivres(): number[] { return GRUPOS.flatMap((g) => this.livres.get(g) ?? []); }

  /** Amostra de até n jogadores do grupo com OVR em [a, b] (pesquisa binária no índice). */
  amostra(g: string, a: number, b: number, n: number, rng: Rng): number[] {
    const ovr = this.ovrGrupo.get(g)!, idx = this.porGrupo.get(g)!;
    const lo = (v: number) => { let l = 0, h = ovr.length; while (l < h) { const m = (l + h) >> 1; if (ovr[m] < v) l = m + 1; else h = m; } return l; };
    const i0 = lo(a), i1 = lo(b + 1);
    const out: number[] = [];
    if (i1 <= i0) return out;
    for (let k = 0; k < n; k++) out.push(idx[i0 + rng.int(0, i1 - i0 - 1)]);
    return [...new Set(out)];
  }

  /** Um livre conta como conhecido se o clube o conhece ou se os agentes já o divulgaram (livre há 2+ semanas, mesma confederação). */
  private livreConhecido(c: number, j: number, dia: number): boolean {
    if (this.scouting.nivel(c, j, dia) >= CONHECIMENTO.minimo_alvo) return true;
    const st = this.w.jogadores!;
    return dia - this.contratos.livreDesde[j] >= 14 && CONFEDERACAO_PAIS[st.paises[st.pais[j]]] === CONFEDERACAO_PAIS[this.w.clubes[c].pais];
  }

  /** Amostra de livres do grupo (a lista pode ser longa): até n, ao acaso. */
  private amostraLivres(g: string, n: number, rng: Rng, c: number): number[] {
    // Clube com política de origem: vê todos os elegíveis, que são poucos.
    if (temPolitica(this.w, c)) return (this.livres.get(g) ?? []).filter((j) => elegivel(this.w, c, j));
    const a = this.livres.get(g) ?? [];
    if (a.length <= n) return a;
    const out: number[] = [];
    for (let k = 0; k < n; k++) out.push(a[rng.int(0, a.length - 1)]);
    return out;
  }

  /** Alvos do clube: só jogadores que conhece (scouts, jogos, propostas), avaliados pela estimativa (nevoeiro). */
  alvos(c: number, g: string, a: number, b: number, i0: number, i1: number, dia: number, rng: Rng): { j: number; est: number }[] {
    const w = this.w, st = w.jogadores!, sc = this.scouting;
    const out = sc.estimadosEntre(c, g, a, b, dia, CONHECIMENTO.minimo_alvo, (j) => {
      const d = st.clube[j], id = st.idade(j, dia);
      return d >= 0 && d !== c && w.liga[d] >= 0 && id >= i0 && id <= i1 && elegivel(w, c, j) && !this.contratos.emprestimo.has(j);
    });
    for (let k = out.length - 1; k > 0; k--) { const r = rng.int(0, k); [out[k], out[r]] = [out[r], out[k]]; }
    return out.slice(0, IA.candidatos);
  }

  /** Procura dirigida do departamento de um clube da IA para uma necessidade do plano (sorteio próprio, por semana). */
  private procurar(c: number, n: Necessidade, g: string, a: number, b: number, i0: number, i1: number, dia: number) {
    const st = this.w.jogadores!, sc = this.scouting, rng = Rng.de(this.w.semente, 'procura', this.w.clubes[c].id, n.pos, dia);
    let faltam = CONHECIMENTO.procura.find((x) => this.w.reputacao[c] >= x[0])![1] * (n.substituir || (n.pos === 'GR' && n.urgencia >= PLANO_PLANTEL.urgencia.profundidade) ? BOM_SENSO.procura_urgente : 1);
    const conf = CONFEDERACAO_PAIS[this.w.clubes[c].pais], F = CONHECIMENTO.procura_fora;
    // As figuras dos clubes fortes de fora das cinco ligas estão à vista de quem lá joga (02/01/2027).
    if (grandeLiga(this.w, c)) {
      const p = IDX_POS[n.pos], serve = montra(this.w, dia).filter((j) => { const id = st.idade(j, dia), o = st.ovrNat(j); return st.clube[j] >= 0 && st.clube[j] !== c && id >= i0 && id <= i1 && o >= a && o <= b && st.fam[j * POS_NOMES.length + p] >= FAMILIARIDADE.natural; });
      for (let k = 0; k < CONHECIMENTO.montra.nomes && serve.length; k++) {
        const j = serve.splice(rng.int(0, serve.length - 1), 1)[0], nv = sc.nivel(c, j, dia);
        if (nv < CONHECIMENTO.minimo_alvo + 5) sc.conhecer(c, j, CONHECIMENTO.minimo_alvo + 5 - nv, dia, true);
      }
    }
    for (const j of this.amostra(g, a, b, faltam * 8, rng)) {
      if (faltam <= 0) break;
      const d = st.clube[j], id = st.idade(j, dia);
      if (d < 0 || d === c || this.w.liga[d] < 0 || id < i0 || id > i1 || st.fam[j * POS_NOMES.length + IDX_POS[n.pos]] < FAMILIARIDADE.natural) continue;
      if (conf !== 'UEFA' && id < F.idade + 1 && CONFEDERACAO_PAIS[this.w.clubes[d].pais] !== conf && !rng.chance(F.prob)) continue;
      faltam--;
      const nv = sc.nivel(c, j, dia);
      if (nv < CONHECIMENTO.minimo_alvo + 5) sc.conhecer(c, j, CONHECIMENTO.minimo_alvo + 5 - nv, dia, true);
    }
  }

  /** Agentes propõem jogadores listados (e livres) ao clube: o clube passa a conhecê-los. */
  private propostasAgentes(c: number, g: string, dia: number, rng: Rng) {
    const sc = this.scouting;
    for (const fonte of [this.listados.get(g) ?? [], this.livres.get(g) ?? [], this.emprestaveis.get(g) ?? []]) {
      for (let k = 0; k < 2 && fonte.length; k++) sc.conhecer(c, fonte[rng.int(0, fonte.length - 1)], CONHECIMENTO.ganho_proposta, dia);
    }
  }

  // ---------------------------------------------------------------- inscrições

  nacional(j: number, c: number): boolean {
    const st = this.w.jogadores!;
    return st.paises[st.pais[j]] === this.w.clubes[c].pais;
  }

  estrangeiro(j: number, c: number): boolean {
    const st = this.w.jogadores!;
    const l = this.w.liga[c];
    const conf = l >= 0 ? this.w.pacotes.find((p) => p.ligas.includes(l))?.manifest.confederacao : undefined;
    return !!conf && CONFEDERACAO_PAIS[st.paises[st.pais[j]]] !== conf;
  }

  /** Escalão jovem de destino (18/12/2026, regra do utilizador): uma compra (transferência ou cláusula) de um jogador que está
   *  no Sub-21 ou no Sub-18 de outro clube entra no mesmo escalão do comprador, fora das regras de inscrição da equipa principal.
   *  0 = entra na equipa principal. */
  escalaoJovemEntrada(j: number, c: number, tipo?: TipoNegocio | 'livre' | 'pre_contrato'): number {
    const ac = this.w.academia;
    if (!ac || (tipo !== 'transferencia' && tipo !== 'clausula') || this.w.jogadores!.clube[j] === c) return 0;
    const esc = ac.escalao[j];
    if (esc !== ESC.sub21 && esc !== ESC.sub18) return 0;
    // Com 19 anos já é Sub-21; com mais de 21, só entra lá enquanto houver lugar para os mais velhos (31/12/2026).
    const idade = this.w.jogadores!.idade(j, this.hoje);
    if (idade >= LIMITES_JUVENIS.velhos_idade && ac.velhosSub21(c, this.hoje) >= LIMITES_JUVENIS.velhos_maximo) return 0;
    return idade >= ESCALOES.sub21.idade[0] ? ESC.sub21 : esc;
  }

  /** Regras de entrada de um negócio: vaga no escalão jovem de destino ou, na equipa principal, as regras de inscrição. */
  inscricaoEntrada(j: number, c: number, tipo: TipoNegocio | undefined, util: boolean): string | null {
    const pol = recusaPolitica(this.w, c, j);
    if (pol) return pol;
    const esc = this.escalaoJovemEntrada(j, c, tipo);
    if (esc) return this.w.academia!.vagaEscalao(c, esc);
    return this.podeInscrever(j, c, util ? undefined : tipo);
  }

  private inscricaoNegocio(n: Negocio): string | null {
    return this.inscricaoEntrada(n.jogador, n.comprador, n.tipo, !!n.util);
  }

  /** Restrição de mercado do fair play (Prompt 20, Bloco 6): só gasta o que vender na janela. Margem que resta; null sem restrição. */
  margemRestricaoFfp(c: number): number | null {
    const e = this.w.economia;
    if (!e || (e.restricaoMercado.get(c) ?? -1) < this.w.epoca) return null;
    return (this.vendasJanela.get(c) ?? 0) - (this.gastoJanela.get(c) ?? 0);
  }

  /** Pode o clube inscrever o jogador? (tamanho do plantel, mínimo de nacionais, máximo de estrangeiros) */
  /** `tipo`: negócio da IA (a lista cheia só trava livres e empréstimos); sem tipo (utilizador), trava tudo. */
  podeInscrever(j: number, c: number, tipo?: TipoNegocio): string | null {
    const pol = recusaPolitica(this.w, c, j);
    if (pol) return pol;
    const w = this.w;
    const l = w.liga[c];
    if (l < 0) return null;
    const r = w.ligas[l].regras;
    const pl = this.plantel(c);
    const max = r.plantel?.max ?? 35;
    if (pl.length + 1 > max) return `plantel cheio (${max})`;
    // Prompt 20, Bloco 5: regras do país (regras_inscricao.json). O motivo volta ao utilizador como aviso ("vaga de
    // estrangeiro": a oferta fica condicionada a libertar vaga); a IA não fecha o negócio.
    const R = regrasDoPais(w.clubes[c].pais), ano = w.epoca, st = w.jogadores!, dia = this.diaRef();
    const nac = (x: number) => this.nacional(x, c);
    const minNac = R.min_nacionais_lista ?? 0;
    if (minNac && !nac(j)) {
      const n = pl.filter(nac).length;
      if (max - (pl.length + 1) < minNac - n) return `faltam nacionais (mínimo ${minNac})`;
    }
    if (R.max_nao_formados != null && !nac(j) && !(R.isencao_sub21 && st.idade(j, dia) < 21)) {
      const n = pl.filter((x) => !nac(x) && !(R.isencao_sub21 && st.idade(x, dia) < 21)).length;
      if (n + 1 > R.max_nao_formados) return `máximo de ${R.max_nao_formados} não formados localmente: liberte uma vaga`;
    }
    if (R.max_nao_UE != null && this.estrangeiro(j, c) && pl.filter((x) => this.estrangeiro(x, c)).length + 1 > R.max_nao_UE) return `vaga de extracomunitário (máximo ${R.max_nao_UE}): liberte uma vaga`;
    const me = maxEstrangeirosLista(R, ano);
    if (me != null && !nac(j)) {
      const est = pl.filter((x) => !nac(x));
      if (est.length + 1 > me) return `vaga de estrangeiro (máximo ${me}): liberte uma vaga`;
      if (R.min_estrangeiros_jovens && R.nascidos_depois_de) {
        const lim = Math.floor(Date.parse(R.nascidos_depois_de) / 86400000);
        const velho = (x: number) => st.nasc[x] < lim;
        if (velho(j) && est.filter(velho).length + 1 > me - R.min_estrangeiros_jovens) return `regra ${me - R.min_estrangeiros_jovens}+${R.min_estrangeiros_jovens}: só ${me - R.min_estrangeiros_jovens} estrangeiros nascidos antes de ${R.nascidos_depois_de.slice(0, 4)}`;
      }
    }
    // Lista da liga cheia: só entra quem ficaria inscrito (empurra o pior para fora); senão não se contrata.
    const maxL = R.max_plantel_lista;
    if ((tipo === undefined || tipo === 'livre') && maxL != null && !(R.isencao_sub21 && st.idade(j, dia) < 21)) {
      const conta = pl.filter((x) => !(R.isencao_sub21 && st.idade(x, dia) < 21)).length;
      if (conta >= maxL && foraDaListaLiga(w, c, dia, [...pl, j]).includes(j)) return `lista da liga cheia (${maxL}): ${st.nomes[j]} não ficaria inscrito`;
    }
    return null;
  }

  /** Dia de referência para idades nas inscrições (início da época corrente). */
  private diaRef(): number {
    return Math.floor(Date.UTC(this.w.epoca, 7, 1) / 86400000);
  }

  // ---------------------------------------------------------------- negociação

  private caiuNoFecho(n: Negocio, dia: number, motivo: string) {
    this.caidosFecho.push({ dia, jogador: n.jogador, de: n.vendedor, para: n.comprador, tipo: n.tipo, motivo });
    if (this.caidosFecho.length > 2000) this.caidosFecho.splice(0, 1000);
  }

  /** Assinou um pré-contrato com outro clube (31/12/2026): não renova, não se vende nem se empresta a mais ninguém. */
  comprometido(j: number, comprador = -1): boolean {
    const p = this.contratos.preContrato[j];
    return p !== undefined && p >= 0 && p !== comprador && p !== this.w.jogadores!.clube[j] && this.w.jogadores!.fimContrato[j] > 0;
  }

  abrir(tipo: TipoNegocio, j: number, comprador: number, dia: number, oferta: number, maximo: number, rng: Rng): Negocio | null {
    const st = this.w.jogadores!;
    if (negociosDoJogador(this, j).some((n) => n.comprador === comprador)) return null;
    // Emprestado (19/12/2026): ninguém o contrata nem o pede emprestado até voltar ao dono (o pré-contrato é com o jogador).
    if (tipo !== 'pre_contrato' && tipo !== 'livre' && this.contratos.emprestimo.has(j)) return null;
    // Pré-contrato assinado (31/12/2026): está comprometido; só o clube com quem assinou o pode contratar já.
    if (this.comprometido(j, comprador)) return null;
    // Recém-contratado (19/12/2026): só se vende depois de 6 meses de contrato.
    if ((tipo === 'transferencia' || tipo === 'clausula') && this.vendivelEm(j) > dia) return null;
    // Proibição de contratar (src/club/proibicao.ts): o clube não abre negócios de entrada.
    if (proibicaoContratar(this.w.economia, comprador) || recusaPolitica(this.w, comprador, j)) return null;
    // 29/12/2026: ninguém refaz o plantel inteiro numa janela (a IA; o utilizador decide o seu).
    if (tipo !== 'pre_contrato' && comprador !== this.util?.clube && entradasJanela(this, comprador, dia) + negociosDoComprador(this, comprador).filter((n) => n.estado !== 'falhou' && n.estado !== 'concluido' && n.tipo !== 'pre_contrato').length >= PLANO_PLANTEL.entradas_max
      && this.plantel(comprador).length >= PLANO_PLANTEL.minimo_plantel) return null;
    const vend = tipo === 'livre' ? -1 : st.clube[j];
    // Prompt 35: regras da FIFA nos empréstimos internacionais.
    if (tipo === 'emprestimo' && limiteFifa(this, j, vend, comprador, dia)) return null;
    // Um jogador que o utilizador anunciou não tem dezenas de propostas ao mesmo tempo: disputam-no os primeiros.
    if (this.util && vend === this.util.clube && this.anuncios.has(j)) {
      const pedido = this.anuncios.get(j)!.cond.preco ?? 0;
      if (this.interessados(j).length >= maximoInteressados(this, j, dia) || (tipo === 'transferencia' && maximo < pedido * L35.preco.abertura[0])) return null;
    }
    // Deadline Day: nos últimos dias da janela a IA entra em pânico e paga mais (oferta e lance máximo).
    if (tipo === 'transferencia' && this.janelaAberta(comprador, dia) && this.fimJanela(comprador, dia) - dia <= DEADLINE.panico_dias) {
      oferta = Math.round((oferta * DEADLINE.panico_lance) / 1e4) * 1e4; maximo = Math.round((maximo * DEADLINE.panico_lance) / 1e4) * 1e4;
    }
    // 28/12/2026: a IA também não oferece 150 M€ ou mais por quem não o justifica (antes só o pedido e o leilão tinham tecto).
    if (tipo === 'transferencia' && maximo >= PRECO.caro.limiar && vend !== this.util?.clube && comprador !== this.util?.clube) {
      const t = tectoComprador(this.w, this, j, comprador, dia, valorMercado(this.w, j, dia, this.w.economia!.inflacao));
      oferta = Math.min(oferta, t); maximo = Math.min(maximo, t);
    }
    // 30/12/2026: ao meu clube ninguém oferece valores partidos (€20 328 682): arredonda para baixo.
    if (tipo === 'transferencia' && vend === this.util?.clube) { const p = oferta >= 1e7 ? 1e5 : oferta >= 1e6 ? 5e4 : oferta >= 1e5 ? 5e3 : 1e3; if (oferta > p) oferta = Math.floor(oferta / p) * p; }
    // 01/01/2027: um jovem do utilizador sem contrato profissional (ou a assinar um pré-contrato por outro) não recebe logo a proposta:
    // o chefe juvenil avisa e o presidente decide se lhe oferece contrato ou o deixa ir pela compensação.
    if (this.util && vend === this.util.clube && comprador !== vend && (tipo === 'transferencia' || tipo === 'pre_contrato')) {
      const esc = this.w.academia?.escalao[j];
      if ((esc === ESC.sub21 || esc === ESC.sub18) && (tipo === 'pre_contrato' || !(st.salario[j] > 0))) { avisarAbordagem(this.w, j, comprador, dia, st.salario[j] > 0 ? 'fim_contrato' : 'sem_contrato'); return null; }
    }
    const n: Negocio = {
      id: ++this.seq, tipo, jogador: j, vendedor: vend, comprador, estado: tipo === 'livre' || tipo === 'pre_contrato' ? 'termos' : 'oferta',
      oferta, pedido: 0, maximo, salario: 0, estatuto: 'rotacao', dia, inicio: dia, rondas: [],
    };
    const nome = st.nomes[j], cn = this.w.clubes[comprador].nome;
    const tx = tipo === 'livre' ? `${cn} aborda ${nome} (livre)` : tipo === 'pre_contrato' ? `${cn} propõe um pré-contrato a ${nome}` : tipo === 'clausula' ? `${cn} paga a cláusula de rescisão de ${nome} (${M(oferta)})` : tipo === 'emprestimo' ? `${cn} pede ${nome} emprestado ao ${this.w.clubes[vend].nome}` : `${cn} oferece ${M(oferta)} ao ${this.w.clubes[vend].nome} por ${nome}`;
    n.rondas.push({ dia, texto: tx });
    if (tipo === 'clausula') { n.estado = 'termos'; this.notificarRecompra(n, 'termos'); }
    this.negocios.push(n);
    void rng;
    return n;
  }

  /** Interessados activos no jogador (leilão). */
  interessados(j: number): Negocio[] {
    return negociosDoJogador(this, j).filter((n) => n.estado !== 'falhou' && n.estado !== 'concluido' && n.tipo !== 'pre_contrato');
  }

  /** Avança um negócio uma ronda. */
  ronda(n: Negocio, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!;
    const cn = w.clubes[n.comprador].nome;
    const rival = this.interessados(n.jogador);
    if (n.tipo !== 'pre_contrato' && n.tipo !== 'livre' && (n.estado === 'oferta' || n.estado === 'termos' || n.estado === 'exames') && this.contratos.emprestimo.has(n.jogador)) return this.falhar(n, `${st.nomes[n.jogador]} está emprestado`);
    if (this.comprometido(n.jogador, n.comprador)) return this.falhar(n, `${st.nomes[n.jogador]} já assinou um pré-contrato com o ${w.clubes[this.contratos.preContrato[n.jogador]].nome}`);
    if (n.estado === 'oferta') {
      if (n.tipo === 'emprestimo' && this.plantel(n.vendedor).length <= K_MIN) return this.falhar(n, `${w.clubes[n.vendedor].nome} não empresta: plantel no mínimo`);
      // DECISIONS 265: o empréstimo acaba no fim da época do clube que recebe; não pode ir além do contrato com o dono
      // (senão o jogador voltaria já sem contrato e ficaria no plantel sem passar pela renovação).
      if (n.tipo === 'emprestimo' && st.fimContrato[n.jogador] < fimEmprestimo(w, n.comprador, n.dia, n.emprestimo?.meses)) return this.falhar(n, `o contrato de ${st.nomes[n.jogador]} acaba antes do fim do empréstimo`);
      if (n.tipo === 'emprestimo' && this.util && n.vendedor === this.util.clube) {
        const r = this.util.respostaOferta(n);
        if (r === 'aguarda') { n.aguardaUtilizador = true; return; }
        // Contra-proposta de termos (17/12/2026): o clube que pede aceita ou desiste.
        if (typeof r === 'object' && 'emprestimo' in r) {
          const motivo = this.util.recusaContraEmprestimo(n, r.emprestimo);
          if (motivo) return this.falhar(n, `${cn} recusa os termos do empréstimo: ${motivo}`);
          const t = r.emprestimo;
          n.emprestimo = { ...n.emprestimo, salario: t.salario, opcao: t.opcao, obrigacao: !!t.opcao && !!t.obrigacao, ...(t.meses ? { meses: t.meses } : {}), vendaFutura: t.opcao ? t.vendaFutura ?? 0 : 0 };
          n.rondas.push({ dia: n.dia, texto: `${cn} aceita os teus termos do empréstimo` });
          if (st.fimContrato[n.jogador] < fimEmprestimo(w, n.comprador, n.dia, t.meses)) return this.falhar(n, `o contrato de ${st.nomes[n.jogador]} acaba antes do fim do empréstimo`);
        } else if (r !== 'aceitar') return this.falhar(n, r === 'expirou' ? `${w.clubes[n.vendedor].nome} não respondeu ao pedido de empréstimo` : `${w.clubes[n.vendedor].nome} recusa emprestar`);
      }
      if (n.tipo === 'emprestimo') { n.estado = 'termos'; n.rondas.push({ dia: n.dia, texto: `${w.clubes[n.vendedor].nome} aceita emprestar` }); return; }
      if (st.clube[n.jogador] !== n.vendedor) return this.falhar(n, 'o jogador já saiu do clube');
      // Interesse do jogador (19/12/2026): sem interesse no destino, o vendedor recusa logo; quem quer sair pressiona.
      if (n.tipo === 'transferencia' && !n.interesseVisto && this.contratos.listado[n.jogador] !== 3) {
        n.interesseVisto = true;
        const it = this.interesseJogador(n.jogador, n.comprador, n.dia, n.tipo), nome = st.nomes[n.jogador], vn = w.clubes[n.vendedor].nome;
        if (it.quer) { n.pressao = true; n.rondas.push({ dia: n.dia, texto: `${nome} quer sair e pressiona o ${vn} para ser vendido` }); }
        else if (!(this.util && n.vendedor === this.util.clube) && this.recusaVenda(it, n.jogador, n.comprador, n.dia))
          return this.falhar(n, `${vn} recusa vender: ${it.semEspaco ? `${nome} não vê espaço no plantel do ${cn}` : `${nome} não quer ir para o ${cn}`}`);
      }
      // O vendedor não fica abaixo do plantel mínimo (excepto na venda forçada).
      if (this.contratos.listado[n.jogador] !== 3 && this.plantel(n.vendedor).length <= K_MIN) return this.falhar(n, `${w.clubes[n.vendedor].nome} não vende: plantel no mínimo`);
      // Nem abaixo do mínimo absoluto do grupo de posições (Bloco C).
      { const g = this.grupo(n.jogador); if (this.contratos.listado[n.jogador] !== 3 && this.plantel(n.vendedor).filter((x) => this.grupo(x) === g).length <= PROMOCAO.minimos_posicao[g]) return this.falhar(n, `${w.clubes[n.vendedor].nome} não vende: fica sem ${g}`); }
      const pp = precoPedido(w, this, n.jogador, n.comprador, n.dia, rival.length);
      n.pedido = pp.preco;
      // Direitos futuros (Prompt 6): o vendedor (IA) pode pedir % de venda futura e/ou recompra; em troca aceita um
      // preço um pouco mais baixo (a mesma regra do mercado do utilizador: x por ponto percentual).
      const vendeUtil = !!this.util && n.vendedor === this.util.clube;
      if (!vendeUtil && n.tipo === 'transferencia') {
        n.direitosPlano ??= planearDireitos(w, this.contratos, this.direitos, n.jogador, n.vendedor, n.comprador, n.pedido, n.dia, `${w.semente}|dir|${n.id}`);
        if (n.direitosPlano.vendaFutura > 0) n.pedido = Math.round((n.pedido * (1 - 100 * n.direitosPlano.vendaFutura * NEG_CLUBE.venda_futura_por_ponto)) / 10000) * 10000;
        // Insubstituível no plano do vendedor (titular sem alternativa): só sai muito acima do valor (Bloco B).
        // Quem luta pela permanência não vende titulares (salvo muito acima do valor), como os insubstituíveis.
        const pv = this.planos.porClube.get(n.vendedor);
        if (this.contratos.listado[n.jogador] !== 3 && (pv?.insubstituiveis.has(n.jogador) || (pv?.lugar.get(n.jogador)?.titular && this.planos.abaixoDaLiga(n.vendedor))))
          n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, Math.round(valorMercado(w, n.jogador, n.dia, e.inflacao) * PLANO_PLANTEL.insubstituivel_multiplo / 10000) * 10000));
        // Prompt 18: memória entre clubes, fiabilidade do comprador e estado do vendedor; jóia do formador e ídolo do tradicional.
        n.pedido = Math.round(n.pedido * e.ia.mente.factorPreco(n.vendedor, n.comprador) * (n.bluff && n.bluff > 0 ? n.bluff : 1) / 10000) * 10000;
        { const E = DESVIOS.efeito, arqV = e.ia.mente.arquetipo(n.vendedor), idd = st.idade(n.jogador, n.dia), livre = this.contratos.listado[n.jogador] !== 0;
          n.joia = arqV === 'formador' && !livre && idd <= E.joia_idade && st.pot[n.jogador] >= st.ovrNat(n.jogador) + E.joia_margem_potencial;
          n.idolo = arqV === 'tradicional' && !livre && idd >= E.idolo_idade && (n.dia - this.contratos.chegada[n.jogador]) / 365 >= E.idolo_anos;
          if (n.joia) n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, Math.round(valorMercado(w, n.jogador, n.dia, e.inflacao) * E.joia_multiplo / 10000) * 10000)); }
        // Oferta de desrespeito (muito abaixo do pedido): a relação piora uma vez.
        if (!n.desrespeito && n.oferta < REL.desrespeito_fraccao * n.pedido) { n.desrespeito = true; e.ia.mente.mexerRelacao(n.vendedor, n.comprador, REL.desrespeito); }
        // Gigantes: um titular do plano só sai muito acima do valor (salvo crise grave do clube).
        const G = GIGANTES, rv = estatutoClube(w, n.vendedor);
        if (this.contratos.listado[n.jogador] !== 3 && rv >= G.reputacao_min && pv?.lugar.get(n.jogador)?.titular && e.clubes.saude[n.vendedor] < G.crise_saude) {
          const mult = 1 + (G.multiplo_max - 1) * Math.min(1, (rv - G.reputacao_min) / (G.reputacao_max - G.reputacao_min));
          n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, Math.round(valorMercado(w, n.jogador, n.dia, e.inflacao) * mult / 10000) * 10000));
        }
      }
      // Bom senso (01/01/2027): rivais históricos, estrelas, jóias e o único guarda-redes (também se ficou a sê-lo a meio da negociação).
      if (!vendeUtil && n.tipo === 'transferencia') { const nv = naoVende(w, this, n.jogador, n.comprador, n.dia); if (nv) return this.falhar(n, `${w.clubes[n.vendedor].nome} ${nv}`); }
      // Concorrente directo (14/12/2026; mesma liga, reputação perto ou acima): um dos melhores só muito acima do valor. A cláusula
      // paga e a venda forçada passam por cima.
      if (!vendeUtil && n.tipo === 'transferencia' && this.contratos.listado[n.jogador] !== 3 && (this.ordem.get(n.jogador) ?? 99) < RIVAL_DIRECTO.top) {
        if (w.liga[n.vendedor] === w.liga[n.comprador] && w.reputacao[n.comprador] >= w.reputacao[n.vendedor] - RIVAL_DIRECTO.margem_reputacao)
          n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, Math.round(valorMercado(w, n.jogador, n.dia, e.inflacao) * RIVAL_DIRECTO.multiplo / 10000) * 10000));
      }
      // Pressão do jogador que quer sair: o vendedor (IA) baixa o pedido.
      if (n.pressao && !vendeUtil) { n.pedido = Math.round((n.pedido * (1 - (eEstrela(w, this, n.jogador, n.dia) ? BOM_SENSO.estrela.pressao : IV.desconto_pressao))) / 10000) * 10000; n.idolo = false; }
      if (n.tipo === 'transferencia' && !vendeUtil) n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, precoMinimo(w, this, n.jogador, n.dia, valorMercado(w, n.jogador, n.dia, e.inflacao))));
      if (n.tipo === 'transferencia' && !vendeUtil) n.pedido = tectoCaroJogador(w, n.jogador, n.dia, valorMercado(w, n.jogador, n.dia, e.inflacao), n.pedido);
      // Contra-proposta do vendedor igualada: aceita.
      let resp: 'aceitar' | 'recusar' | { contra: number; vendaFutura?: number };
      if (n.contra && n.oferta >= n.contra && Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0)) >= (n.contraVenda ?? 0)) resp = 'aceitar';
      else if (this.util && n.vendedor === this.util.clube) {
        // Jogador do utilizador: a oferta espera a resposta dele (Mercado → Ofertas).
        const r = this.util.respostaOferta(n);
        if (r === 'aguarda') { n.aguardaUtilizador = true; return; }
        n.aguardaUtilizador = false;
        if (r === 'expirou') return this.falhar(n, `${w.clubes[n.vendedor].nome} não respondeu à oferta`);
        if (r === 'recusar' || (typeof r === 'object' && 'emprestimo' in r)) { if (n.pressao) this.pressaoRecusada(n); return this.falhar(n, `${w.clubes[n.vendedor].nome} recusa vender`); }
        resp = r;
      } else resp = e.controlador(n.vendedor).responderOferta?.(w, e, n.vendedor, { jogador: n.jogador, comprador: n.comprador, oferta: n.oferta, pedido: n.pedido }) ?? this.respostaIA(n);
      if (resp === 'aceitar') {
        // Leilão: com outros interessados, o preço sobe em lances de +5% até só sobrar quem pode pagar.
        const outros = rival.filter((x) => x !== n && x.estado === 'oferta');
        let ganha = n, preco = n.oferta;
        // Com % de futura venda acordada connosco, o leilão faz-se nas mesmas condições: cada um cede até ao seu máximo, e isso baixa o que paga.
        const pv = vendeUtil ? Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0)) : 0;
        const cede = (x: Negocio) => (pv ? Math.min(pv, x === n ? pv : this.util!.maxVendaFutura(n.jogador, x.comprador, n.dia)) : 0), teto = (x: Negocio) => x.maximo * (1 - cede(x) * NEG_CLUBE.venda_futura_por_ponto);
        if (outros.length) {
          let ativos = [n, ...outros];
          for (let k = 0; k < 60 && ativos.filter((x) => teto(x) >= preco * 1.05).length >= 2; k++) {
            preco *= 1.05;
            ativos = ativos.filter((x) => teto(x) >= preco);
          }
          ganha = [n, ...outros].sort((a, b) => teto(b) - teto(a))[0];
          if (pv) ganha.direitosPlano = { vendaFutura: cede(ganha) / 100, recompra: 0, anosRecompra: 0 };
          let final = Math.min(teto(ganha), preco);
          // 27/12/2026: o leilão também respeita o tecto dos negócios muito caros (≥ 150 M€ só por quem o justifica).
          if (n.tipo === 'transferencia' && !vendeUtil) final = Math.min(final, ganha.comprador === this.util?.clube ? tectoCaroJogador(w, n.jogador, n.dia, valorMercado(w, n.jogador, n.dia, e.inflacao), final) : tectoComprador(w, this, n.jogador, ganha.comprador, n.dia, valorMercado(w, n.jogador, n.dia, e.inflacao)));
          ganha.oferta = Math.round(Math.max(ganha.oferta, final) / 10000) * 10000;
          for (const x of [n, ...outros]) x.rondas.push({ dia: n.dia, texto: `leilão entre ${[n, ...outros].map((y) => w.clubes[y.comprador].nome).join(' e ')}: o preço sobe até ${M(ganha.oferta)}` });
        }
        ganha.rondas.push({ dia: n.dia, texto: `${w.clubes[n.vendedor].nome} aceita ${M(ganha.oferta)}${vendeUtil && ganha.direitosPlano?.vendaFutura ? ` e ${Math.round(100 * ganha.direitosPlano.vendaFutura)}% de futura venda` : ''} do ${w.clubes[ganha.comprador].nome}` });
        ganha.estado = 'termos';
        // Recompra: o titular é notificado e tem alguns dias para a exercer ao preço fixo.
        this.notificarRecompra(ganha, 'termos');
        for (const x of [n, ...outros]) if (x !== ganha) { this.falhar(x, `perdeu o leilão para o ${w.clubes[ganha.comprador].nome}`); e.ia.mente.mexerRelacao(n.vendedor, x.comprador, REL.leilao_perdido); }
        return;
      }
      n.respostas = (n.respostas ?? 0) + 1;
      // O que o comprador cede da futura venda baixa o que pode pagar agora, com a mesma regra por ponto das nossas compras.
      const pedeV = typeof resp === 'object' && vendeUtil ? resp.vendaFutura ?? 0 : 0, cedeV = pedeV ? Math.min(pedeV, this.util!.maxVendaFutura(n.jogador, n.comprador, n.dia)) : 0;
      const maxAgora = n.maximo * (1 - cedeV * NEG_CLUBE.venda_futura_por_ponto);
      // Prompt 18: táctica do comprador (IA) e estado do momento (prazo).
      const ef = e.ia.mente.efeitoTactica(n.tactica);
      if (n.tactica === 'ultimato' && (resp === 'recusar' || resp.contra > maxAgora || pedeV > cedeV)) return this.falhar(n, `ultimato recusado: o ${cn} retira a oferta`);
      const maisRondas = rondasNegociador(w, n.comprador);
      if (n.tactica && n.tactica !== 'ultimato' && n.respostas > N.rondas_max + maisRondas + ef.rondas + e.ia.mente.rondasExtra(n.comprador)) return this.falhar(n, 'negociação arrastada: o comprador desiste');
      if (!n.tactica && n.respostas > N.rondas_max + maisRondas) return this.falhar(n, 'negociação arrastada: o comprador desiste');
      // Bluff (uma vez): o comprador diz ter outro alvo; um vendedor pouco paciente baixa o pedido, os outros notam e a relação piora.
      if (n.tactica === 'bluff' && n.bluff === undefined) {
        const mt = e.ia.mente, cola = hash32('bluff', w.semente, n.id) / 4294967296 < 1 - mt.paciencia[n.vendedor];
        n.bluff = cola ? 0.95 : 0;
        if (cola) n.rondas.push({ dia: n.dia, texto: `${cn} diz ter outro alvo; o ${w.clubes[n.vendedor].nome} baixa o pedido` });
        else { mt.mexerRelacao(n.vendedor, n.comprador, -3); n.rondas.push({ dia: n.dia, texto: `${cn} diz ter outro alvo; o ${w.clubes[n.vendedor].nome} não acredita` }); }
      }
      // Recusa: o comprador aproxima-se do pedido (metade da distância, pelo menos +x%).
      if (resp === 'recusar') { n.rondas.push({ dia: n.dia, texto: `${w.clubes[n.vendedor].nome} recusa (pede ${M(n.pedido)})` }); return this.subir(n, Math.min(n.pedido, Math.max(n.oferta * (1 + N.subida * ef.subida), n.oferta + 0.5 * ef.subida * (n.pedido - n.oferta)))); }
      n.contra = resp.contra;
      n.rondas.push({ dia: n.dia, texto: `${w.clubes[n.vendedor].nome} faz contra-proposta: ${M(resp.contra)}${pedeV ? ` e ${pedeV}% de futura venda` : ''}` });
      if (pedeV || n.contraVenda) return this.responderVendaFutura(n, resp.contra, pedeV, cedeV, maxAgora);
      return this.subir(n, resp.contra);
    }
    if (n.estado === 'recompra') return this.decidirRecompra(n, rng);
    if (n.estado === 'termos') {
      // Cláusula paga: o clube não pode recusar, mas o jogador pode não querer ir (26/12/2026).
      if (n.tipo === 'clausula' && !n.util && !n.interesseVisto) {
        n.interesseVisto = true;
        const mot = this.semInteresseClausula(n.jogador, n.comprador, n.dia);
        if (mot) {
          if (this.util && n.vendedor === this.util.clube) this.util.avisar(n.dia, `O ${cn} quis pagar a cláusula de rescisão de ${st.nomes[n.jogador]} (${M(n.oferta)}), mas o jogador não tem interesse: ${mot}.`);
          return this.falhar(n, `${st.nomes[n.jogador]} não tem interesse em juntar-se ao ${cn}: ${mot}`);
        }
      }
      // Termos pessoais: o jogador decide (salário pedido no clube comprador, minutos pelo estatuto previsto).
      const ordem = this.plantel(n.comprador).filter((x) => st.ovrNat(x) > st.ovrNat(n.jogador)).length;
      n.estatuto = ordem < 11 ? 'titular' : ordem < 18 ? 'rotacao' : st.idade(n.jogador, n.dia) <= 21 ? 'promessa' : 'suplente';
      n.salario = this.salarioTermos(n.jogador, n.comprador, n.tipo, n.dia);
      // Prompt 18, Bloco 2: o jovem avalia os minutos que teria no destino; o empréstimo também precisa do sim do jogador.
      const jovemMin = this.minutos.necessidade(n.jogador, n.dia) >= MIN.condicao_necessidade;
      const minDest = jovemMin ? this.minutos.expectativaDestino(n.jogador, n.comprador, n.dia) : CONTRATO.minutos_prometidos[n.estatuto];
      const prop = { clube: n.comprador, salario: n.salario, minutos: minDest, emprestimo: n.tipo === 'emprestimo' };
      n.minDestino = minDest; n.minOrigem = n.jogador < this.minutos.cap ? this.minutos.expectativa[n.jogador] : 0;
      // Pré-contrato (21/12/2026): o jogador só o aceita em metade dos casos, ou quase sempre se for muito procurado.
      if (n.tipo === 'pre_contrato' && aleatorio(`${w.semente}|pre-contrato|${n.jogador}|${n.comprador}`) >= this.aceitaPreContrato(n.jogador, n.dia)) return this.falhar(n, `${st.nomes[n.jogador]} não quer assinar já um pré-contrato`);
      if (aceita(w, this, n.jogador, prop, n.dia, rng)) {
        n.rondas.push({ dia: n.dia, texto: `${st.nomes[n.jogador]} aceita os termos: ${M(n.salario)}/ano, ${n.estatuto}` });
        n.estado = n.tipo === 'pre_contrato' ? 'registo' : 'exames';
        return;
      }
      // Uma segunda tentativa com +15% de salário.
      const p2 = { ...prop, salario: n.salario * 1.15 };
      if (n.tipo === 'emprestimo') return this.falhar(n, `${st.nomes[n.jogador]} recusa o empréstimo ao ${cn}${jovemMin && minDest < MIN.condicao_destino ? ' (teria poucos minutos)' : ''}`);
      if (n.rondas.filter((r) => r.texto.includes('recusa os termos')).length === 0 && aceita(w, this, n.jogador, p2, n.dia, rng)) {
        n.salario = Math.round(p2.salario / 1000) * 1000;
        n.rondas.push({ dia: n.dia, texto: `${st.nomes[n.jogador]} recusa os termos; aceita com +15% (${M(n.salario)}/ano)` });
        n.estado = n.tipo === 'pre_contrato' ? 'registo' : 'exames';
        return;
      }
      return this.falhar(n, `${st.nomes[n.jogador]} recusa os termos do ${cn}`);
    }
    if (n.estado === 'exames') {
      if (st.indisponivelAte[n.jogador] > n.dia && rng.chance(N.exames_falha_lesionado)) return this.falhar(n, 'chumba nos exames médicos (lesionado)');
      n.rondas.push({ dia: n.dia, texto: 'passa nos exames médicos' });
      n.estado = 'registo';
      return;
    }
    if (n.estado === 'registo') {
      if (n.tipo === 'pre_contrato') { this.contratos.preContrato[n.jogador] = n.comprador; this.contratos.salarioPreContrato.set(n.jogador, n.salario); n.estado = 'concluido'; this.estat.preContratos++; n.rondas.push({ dia: n.dia, texto: `pré-contrato assinado: muda-se no fim do contrato (${data(st.fimContrato[n.jogador])})` }); this.concluidos.push(n); if (this.util && n.vendedor === this.util.clube) this.util.avisar(n.dia, `${st.nomes[n.jogador]} assinou um pré-contrato com o ${cn}: sai sem custos no fim do contrato (${data(st.fimContrato[n.jogador])}).`); return; }
      // O vendedor já não o tem (rescindiu, foi vendido): não há o que registar.
      if (n.tipo !== 'livre' && st.clube[n.jogador] !== n.vendedor) return this.falhar(n, 'o jogador já saiu do clube');
      if (n.tipo !== 'livre' && !this.janelaAberta(n.comprador, n.dia)) return this.falhar(n, 'a janela fechou');
      // Deadline Day: parte dos negócios das últimas semanas fica para o último dia (e alguns caem ao fecho).
      if ((n.tipo === 'transferencia' || n.tipo === 'emprestimo') && !n.util && n.comprador !== (w.motor?.clubeUtilizador ?? -1)) {
        const fim = this.fimJanela(n.comprador, n.dia);
        if (n.esperaAte === undefined && fim > n.dia && fim - n.dia <= DEADLINE.adiar_dias && hash32('dd-adiar', w.semente, n.id) / 4294967296 < DEADLINE.adiar_prob) {
          n.esperaAte = fim;
          n.rondas.push({ dia: n.dia, texto: 'tudo acertado; o registo fica para o último dia da janela' });
          return;
        }
        if (n.esperaAte === n.dia && hash32('dd-colapso', w.semente, n.id) / 4294967296 < DEADLINE.colapso) { this.caiuNoFecho(n, n.dia, 'os papéis não chegaram antes do fecho'); return this.falhar(n, 'falta de tempo: os papéis não chegaram antes do fecho'); }
      }
      if (n.vendedor >= 0 && n.tipo !== 'emprestimo' && !(n.util && n.tipo === 'clausula') && this.contratos.listado[n.jogador] !== 3 && this.plantel(n.vendedor).length <= K_MIN) return this.falhar(n, `${w.clubes[n.vendedor].nome} ficaria abaixo do plantel mínimo`);
      // Proibição de contratar: só passa a obrigação de compra de um empréstimo (já estava assinada).
      const pb = n.rondas[0]?.texto.includes('cumpre a obrigação') ? null : proibicaoContratar(e, n.comprador);
      if (pb) return this.falhar(n, `${w.clubes[n.comprador].nome} está proibido de contratar (${pb.motivo === 'insolvencia' ? 'insolvência' : 'dívida a clubes e atletas'})`);
      const insc = this.inscricaoNegocio(n);
      if (insc) return this.falhar(n, `não pode inscrever: ${insc}`);
      // Prompt 35: ninguém (da IA) acaba com jogadores a mais para o mesmo lugar, por muitos negócios que tenha em curso.
      if (n.comprador !== this.util?.clube && this.w.plantel[n.comprador].filter((x) => st.clube[x] === n.comprador && st.posNat[x] === st.posNat[n.jogador]).length >= PLANO_PLANTEL.max_mesma_posicao) return this.falhar(n, `${w.clubes[n.comprador].nome} já tem jogadores a mais para a posição`);
      { const f = n.tipo === 'emprestimo' ? limiteFifa(this, n.jogador, n.vendedor, n.comprador, n.dia) : null; if (f) return this.falhar(n, f); }
      if (n.tipo !== 'emprestimo' && n.tipo !== 'livre' && e.clubes.paraPagar(n.comprador) < n.oferta * NEG_CLUBE.parcelas[1].vista) { e.ia.mente.mexerContraparte(n.comprador, CPT.falha); return this.falhar(n, 'o comprador ficou sem orçamento'); }
      this.concluir(n, rng);
    }
  }

  /** O titular da recompra decide: exerce (o negócio com o outro clube cai e ele compra ao preço fixo) ou deixa seguir
   *  (o direito extingue-se). IA: exerce se o jogador melhora o seu plantel, o preço é inferior ao valor de mercado e há
   *  caixa e vaga. Utilizador: um evento com uma decisão (sem resposta até ao prazo = recusa). */
  /** Se um clube (que não o comprador nem o vendedor) tem a recompra do jogador, notifica-o: o negócio espera a decisão
   *  dele (3 a 5 dias) e, se não a exercer, retoma em `depois`. Vale para todas as saídas com preço: oferta aceite,
   *  cláusula de rescisão paga e opção/obrigação de compra de empréstimo. */
  private notificarRecompra(n: Negocio, depois: 'termos' | 'concluir'): boolean {
    const rc = this.direitos.recompra(n.jogador, n.dia);
    if (!rc || rc.clube === n.comprador || rc.clube === n.vendedor) return false;
    const [p0, p1] = DIREITOS.recompra.prazo_dias;
    n.estado = 'recompra';
    n.depoisRecompra = depois;
    n.recompraAte = n.dia + p0 + (n.id % (p1 - p0 + 1));
    n.rondas.push({ dia: n.dia, texto: `o ${this.w.clubes[rc.clube].nome} tem a recompra (${M(rc.preco)}) e é notificado: decide até ${data(n.recompraAte)}` });
    return true;
  }

  private decidirRecompra(n: Negocio, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!, j = n.jogador;
    const rc = this.direitos.recompra(j, n.dia);
    const retomar = () => { if (n.depoisRecompra === 'concluir') this.concluir(n, rng); else n.estado = 'termos'; };
    if (!rc) return retomar();
    const h = rc.clube;
    let exerce: boolean;
    if (this.util && h === this.util.clube) {
      const r = this.util.respostaRecompra(n, rc, n.dia);
      if (r === 'aguarda' && n.dia < (n.recompraAte ?? n.dia)) return;
      exerce = r === 'exercer' && !proibicaoContratar(e, h);
    } else {
      // Exerce se o jogador cobre uma necessidade do seu plano de plantel (Bloco B).
      const melhora = !!this.planos.cobre(h, j, n.dia);
      const barato = rc.preco < DIREITOS.recompra.abaixo_do_valor * valorMercado(w, j, n.dia, e.inflacao);
      exerce = melhora && barato && e.clubes.caixa[h] > rc.preco && !this.podeInscrever(j, h) && this.janelaAberta(h, n.dia) && !proibicaoContratar(e, h);
    }
    this.direitos.recompraDecidida(j, rc, exerce, n.dia);
    if (!exerce) {
      n.rondas.push({ dia: n.dia, texto: `o ${w.clubes[h].nome} não exerce a recompra: o negócio segue` });
      return retomar();
    }
    this.falhar(n, `o ${w.clubes[h].nome} exerceu a recompra`);
    if (this.util && n.vendedor === this.util.clube) this.util.avisar(n.dia, `O ${w.clubes[h].nome} exerceu a recompra de ${st.nomes[j]}: sai por ${M(rc.preco)} (o preço fixo do contrato), em vez da venda ao ${w.clubes[n.comprador].nome}.`);
    const ordem = this.plantel(h).filter((x) => st.ovrNat(x) > st.ovrNat(j)).length;
    const r: Negocio = { id: ++this.seq, tipo: 'transferencia', jogador: j, vendedor: n.vendedor, comprador: h, estado: 'registo', oferta: rc.preco, pedido: rc.preco, maximo: rc.preco,
      salario: Math.round(this.salarioMercado(j, h, n.dia) / 1000) * 1000, estatuto: ordem < 11 ? 'titular' : ordem < 18 ? 'rotacao' : 'promessa', dia: n.dia, inicio: n.dia, deRecompra: true,
      rondas: [{ dia: n.dia, texto: `${w.clubes[h].nome} exerce a recompra de ${st.nomes[j]} por ${M(rc.preco)} (cláusula do contrato: o jogador não pode recusar)` }] };
    this.negocios.push(r);
  }

  /** Resposta do comprador a uma contra-proposta nossa com (ou que retira) % de futura venda: paga até ao que pode com a % que cede. Se não
   *  melhora nada em relação ao que já oferecia, desiste. */
  private responderVendaFutura(n: Negocio, contra: number, pede: number, cede: number, maxAgora: number) {
    const cn = this.w.clubes[n.comprador].nome, antes = Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0)), antesV = n.oferta;
    const nova = Math.round(Math.min(contra, maxAgora) / 10000) * 10000;
    if (cede === antes && nova <= antesV) return this.falhar(n, `${cn} desiste (máximo ${M(antesV)}${cede ? ` e ${cede}% de futura venda` : ''})`);
    n.contraVenda = pede;
    n.direitosPlano = cede ? { vendaFutura: cede / 100, recompra: 0, anosRecompra: 0 } : undefined;
    n.oferta = nova;
    const falta = [cede < pede ? `não passa dos ${cede}% de futura venda` : '', nova < Math.round(contra / 10000) * 10000 ? `${cede ? 'com essa percentagem ' : ''}não paga mais` : ''].filter(Boolean).join(' e ');
    n.rondas.push({ dia: n.dia, texto: `${cn} propõe ${M(nova)}${cede ? ` e ${cede}% de futura venda` : ''}${falta ? `: ${falta}` : ''}` });
    if (falta) this.util?.avisar(n.dia, `${cn} responde à tua contra-proposta por ${this.w.jogadores!.nomes[n.jogador]}: ${M(nova)}${cede ? ` e ${cede}% de futura venda` : ''} (${falta}).`);
  }

  private subir(n: Negocio, nova: number) {
    if (nova > n.maximo) {
      if (n.oferta >= n.maximo) return this.falhar(n, `${this.w.clubes[n.comprador].nome} desiste (máximo ${M(n.maximo)})`);
      nova = n.maximo;
    }
    n.oferta = Math.round(nova / 10000) * 10000;
    n.rondas.push({ dia: n.dia, texto: `${this.w.clubes[n.comprador].nome} sobe a oferta para ${M(n.oferta)}` });
  }

  /** Interesse do jogador na mudança para `comprador` (19/12/2026): a pontuação da decisão do jogador com o salário que
   *  pediria (pelo menos o actual) e os minutos que espera lá (sem lugar na equipa principal se entrar no Sub-21/Sub-18). `quer`: quer sair. */
  interesseJogador(j: number, comprador: number, dia: number, tipo: TipoNegocio): { total: number; clube: number; semEspaco: boolean; quer: boolean; parcelas: Record<string, number> } {
    const w = this.w, st = w.jogadores!;
    const esc = this.escalaoJovemEntrada(j, comprador, tipo);
    const ordem = this.plantel(comprador).filter((x) => x !== j && st.ovrNat(x) > st.ovrNat(j)).length;
    const estatuto = ordem < 11 ? 'titular' : ordem < 18 ? 'rotacao' : st.idade(j, dia) <= 21 ? 'promessa' : 'suplente';
    const jovemMin = this.minutos.necessidade(j, dia) >= MIN.condicao_necessidade;
    const minutos = esc ? CONTRATO.minutos_prometidos.promessa : jovemMin ? this.minutos.expectativaDestino(j, comprador, dia) : CONTRATO.minutos_prometidos[estatuto];
    // O salário negoceia-se: conta o melhor que os termos oferecem (com a segunda tentativa, +15%) e pelo menos o actual.
    const salario = Math.max(st.salario[j], this.salarioTermos(j, comprador, tipo, dia) * 1.15);
    const pp = pontuarProposta(w, this, j, { clube: comprador, salario, minutos, emprestimo: tipo === 'emprestimo' }, dia);
    // Ir para os Sub-21/Sub-18 pesa contra, excepto num clube mais prestigiado do que o actual (os juniores de um grande atraem).
    const actual = st.clube[j], penJovem = esc && !(actual >= 0 && w.reputacao[comprador] > w.reputacao[actual]) ? IV.escalao_jovem : 0;
    // Clube da terra (política do clube): pesa a favor.
    const casa = temPolitica(w, comprador) ? POLITICA_BASCA.interesse_casa : 0;
    const total = pp.total - penJovem + casa;
    // O que o clube comprador desperta (sem o salário e a ligação ao clube actual, que se tratam nos termos pessoais).
    const clube = IV.parcelas_clube.reduce((a, k) => a + (pp.parcelas[k] ?? 0), 0) - penJovem + casa;
    // A mudança de sonho é para um clube maior, e não para um rival (01/01/2027).
    const sonho = actual < 0 || (estatutoClube(w, comprador) >= estatutoClube(w, actual) + BOM_SENSO.sonho_reputacao && !saoRivais(w, actual, comprador));
    const quer = this.contratos.descontentamento[j] >= DECISAO.pede_saida || this.contratos.listado[j] === 2 || (sonho && total >= DECISAO.limiar + IV.margem_quer_ir);
    return { total, clube, semEspaco: esc > 0 || estatuto === 'suplente', quer, parcelas: pp.parcelas };
  }

  /** Cláusula paga: o jogador pode não ter interesse no clube (26/12/2026). Devolve o motivo, ou null se aceita negociar.
   *  A resposta é a mesma durante o mês (insistir no dia seguinte não a muda). */
  semInteresseClausula(j: number, comprador: number, dia: number): string | null {
    const w = this.w, st = w.jogadores!, k = this.contratos, X = IV.clausula;
    if (k.descontentamento[j] >= DECISAO.pede_saida || k.listado[j] === 2) return null;
    const it = this.interesseJogador(j, comprador, dia, 'clausula'), d = new Date(dia * 864e5);
    const rng = Rng.de(w.semente, 'interesse-clausula', st.ids[j], comprador, d.getUTCFullYear() * 12 + d.getUTCMonth());
    if (it.semEspaco && st.idade(j, dia) >= X.sem_espaco.idade && k.nomeEstatuto(j) === 'titular' && rng.chance(X.sem_espaco.prob)) return 'aqui é titular e lá não teria lugar';
    if (it.quer || it.clube + rng.normal(0, DECISAO.ruido) >= -X.margem_recusa) return null;
    const p = it.parcelas, MOTIVO: Record<string, string> = { prestigio: 'o clube está abaixo do actual', descida: 'o clube está abaixo do actual', projecto: 'o projecto desportivo não o convence', europa: 'quer jogar nas competições europeias', regiao: 'não quer mudar-se para essa liga', minutos: 'teria menos minutos' };
    const pior = IV.parcelas_clube.reduce((a, b) => ((p[b] ?? 0) < (p[a] ?? 0) ? b : a));
    return MOTIVO[pior] ?? 'a mudança não faz sentido para ele';
  }

  /** O clube vendedor recusa: o jogador não quer sair e o comprador não lhe desperta interesse (ou não tem lugar para ele). */
  recusaVenda(it: { clube: number; quer: boolean }, j: number, comprador: number, dia: number): boolean {
    return !it.quer && it.clube + Rng.de(this.w.semente, 'recusa-venda', this.w.jogadores!.ids[j], comprador, dia).normal(0, DECISAO.ruido) < -IV.margem_recusa;
  }

  /** Salário que o comprador oferece nos termos pessoais (o pedido no mercado do comprador; prémio dos donos ricos). */
  private salarioTermos(j: number, comprador: number, tipo: TipoNegocio, dia: number): number {
    const w = this.w, st = w.jogadores!;
    let sal = salarioPedido(w, j, this.salarioMercado(j, comprador, dia), dia);
    if (tipo === 'livre') sal *= Math.max(CONTRATO.livre_minimo, 1 - CONTRATO.livre_desconto_mes * ((dia - this.contratos.livreDesde[j]) / 30));
    if (tipo === 'emprestimo') sal = st.salario[j];
    // Donos ricos e ambiciosos pagam acima do mercado para atrair reforços (pago com as injecções).
    const dn = w.economia!.donos[comprador];
    if (tipo !== 'emprestimo' && dn && PREMIO_SALARIAL_DONO[dn.tipo]) sal *= 1 + PREMIO_SALARIAL_DONO[dn.tipo] * Math.max(0, dn.atributos.ambicao - 10) / 10;
    // Director desportivo do comprador (Prompt 31): ±5% do salário, contra a média da liga.
    if (tipo !== 'emprestimo') sal *= factorSalarios(w, comprador);
    return Math.round(Math.min(tectoSalario(w, comprador), sal) / 1000) * 1000;
  }

  /** O utilizador recusou vender quem quer sair: o descontentamento sobe e a moral desce (e pode pedir para sair). */
  private pressaoRecusada(n: Negocio) {
    const st = this.w.jogadores!, k = this.contratos, j = n.jogador;
    k.descontentamento[j] = Math.min(100, k.descontentamento[j] + IV.descontentamento_recusa);
    st.moral[j] = Math.max(1, st.moral[j] - quedaMoral(this.w, st.clube[j], j, IV.moral_recusa, n.dia));
    if (k.descontentamento[j] >= DECISAO.pede_saida && k.listado[j] === 0) k.listado[j] = 2;
    this.util?.avisar(n.dia, `${st.nomes[j]} queria ir para o ${this.w.clubes[n.comprador].nome} e não gostou da recusa: a moral desce.`);
  }

  /** Resposta da IA do vendedor: aceita a partir do pedido; contra-proposta perto dele; recusa longe. */
  respostaIA(n: Negocio): 'aceitar' | 'recusar' | { contra: number } {
    const w = this.w, st = w.jogadores!, e = w.economia!, mt = e.ia.mente, E = DESVIOS.efeito;
    const c = n.vendedor, j = n.jogador, dia = n.dia;
    // Resposta do arquétipo: aceita a partir do pedido; contra-proposta perto dele (limiar pela boa vontade); recusa longe.
    // O ídolo do tradicional não se vende.
    const limiar = c >= 0 && n.comprador >= 0 ? mt.limiarContra(c, n.comprador, 0.75) : 0.75;
    const contra = () => ({ contra: Math.round((n.oferta + N.contra * (n.pedido - n.oferta)) / 10000) * 10000 });
    const base: 'aceitar' | 'recusar' | { contra: number } = n.idolo ? 'recusar' : n.oferta >= n.pedido ? 'aceitar' : n.oferta >= limiar * n.pedido ? contra() : 'recusar';
    if (c < 0 || n.tipo !== 'transferencia') return base;
    if (soPelaClausula(w, this, j, dia)) return n.oferta >= n.pedido ? 'aceitar' : 'recusar'; // só pela cláusula
    // O jogador quer sair: o vendedor não trava a venda pelo contexto.
    if (base === 'aceitar' && n.pressao) return base;
    // Prompt 18: desvios por contexto.
    const ctx = mt.contextos(c, dia), chave = n.id * 16 + (n.respostas ?? 0);
    const titular = !!this.planos.porClube.get(c)?.lugar.get(j)?.titular;
    if (base === 'aceitar') {
      // Alternativa: não vender (luta pelo título ou euforia com um titular; comprador rival).
      const x: Contextos = {};
      if (titular && ctx.titulo) x.titulo = ctx.titulo;
      if (titular && ctx.euforia) x.euforia = ctx.euforia;
      const r = mt.rel(c, n.comprador);
      if (r < 0) x.rival = -r / 100;
      if (mt.decidir(c, 'vender', dia, x, ['titulo', 'euforia', 'rival'], chave, `recusa vender ${st.nomes[j]} ao ${w.clubes[n.comprador].nome} por ${M(n.oferta)}`).desvia) {
        n.pedido = Math.min(PRECO.preco_maximo, Math.max(n.pedido, Math.round(n.oferta * 1.25 / 10000) * 10000));
        if (n.tipo === 'transferencia') n.pedido = Math.max(Math.min(n.pedido, tectoCaroJogador(w, j, dia, valorMercado(w, j, dia, w.economia!.inflacao), n.pedido)), Math.min(n.oferta, n.pedido));
        return 'recusar';
      }
      return base;
    }
    // Alternativa: aceitar abaixo do pedido (crise, fim de janela, oferta rara; o ídolo só numa crise).
    const valor = valorMercado(w, j, dia, e.inflacao);
    const minimo = n.joia ? E.joia_excepcional * valor : E.aceitar_abaixo * n.pedido;
    if (n.oferta < minimo) return base;
    const x: Contextos = {};
    if (ctx.crise) x.crise = ctx.crise;
    if (!n.idolo) {
      if (this.janelaAberta(c, dia) && this.fimJanela(c, dia) - dia <= CTX.fim_janela_dias) x.fim_janela = 1 - (this.fimJanela(c, dia) - dia) / (CTX.fim_janela_dias + 1);
      const rv = n.oferta / Math.max(1, valor);
      if (rv >= CTX.oferta_rara) x.oportunidade = Math.min(1, (rv - 1) / 0.8);
    }
    const alt = n.joia ? `vende a jóia ${st.nomes[j]} por ${M(n.oferta)}` : n.idolo ? `vende o ídolo ${st.nomes[j]} (${Math.floor(st.idade(j, dia))} anos)` : `aceita ${M(n.oferta)} por ${st.nomes[j]}, abaixo do pedido`;
    if (mt.decidir(c, 'vender', dia, x, n.idolo ? ['crise'] : ['crise', 'fim_janela', 'oportunidade'], chave, alt).desvia) return 'aceitar';
    return base;
  }

  /** Troca do utilizador (18/12/2026): o jogador oferecido passa para o vendedor logo no fecho do acordo. */
  entregarTroca(n: Negocio) {
    const st = this.w.jogadores!, t = n.util?.troca ?? null;
    if (!n.util || t === null || n.util.trocaEntregue || st.clube[t] !== n.comprador) return;
    this.mover(t, n.comprador, n.vendedor, n.dia);
    this.contratos.listado[t] = 0;
    if (this.util) this.util.paraEmprestar = this.util.paraEmprestar.filter((x) => x !== t);
    n.util.trocaEntregue = true;
    this.recalcularFolha(n.comprador); this.recalcularFolha(n.vendedor);
    n.rondas.push({ dia: n.dia, texto: `${st.nomes[t]} segue para o ${this.w.clubes[n.vendedor].nome} na troca` });
  }

  falhar(n: Negocio, motivo: string) {
    // Negócio caído: o jogador da troca (já entregue) volta.
    const t = n.util?.troca ?? null, st = this.w.jogadores!;
    if (n.util?.trocaEntregue && t !== null && st.clube[t] === n.vendedor) {
      this.mover(t, n.vendedor, n.comprador, n.dia);
      n.util.trocaEntregue = false;
      this.recalcularFolha(n.comprador); this.recalcularFolha(n.vendedor);
      n.rondas.push({ dia: n.dia, texto: `${st.nomes[t]} volta ao ${this.w.clubes[n.comprador].nome}` });
    }
    n.estado = 'falhou';
    n.motivo = motivo;
    n.rondas.push({ dia: n.dia, texto: `negócio falha: ${motivo}` });
    this.estat.falhados++;
    this.concluidos.push(n);
  }

  /** Conclui: dinheiro (à cabeça e parcelas), agentes, % de venda futura, contrato novo, mudança de clube. */
  concluir(n: Negocio, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!, s = e.clubes, k = this.contratos;
    const j = n.jogador, de = n.vendedor, para = n.comprador;
    const valorAntes = valorMercado(w, j, n.dia, e.inflacao);
    if (this.util?.paraEmprestar.includes(j)) this.util.paraEmprestar = this.util.paraEmprestar.filter((x) => x !== j);
    if (n.tipo === 'emprestimo') {
      // Empréstimo com minutos mínimos (Prompt 18): prometidos quando o destino espera pô-lo a jogar.
      const expD = this.minutos.expectativaDestino(j, para, n.dia);
      // O fim conta-se do dia em que o empréstimo se conclui (19/12/2026): um acordo antigo que só fecha quando a janela
      // abre não pode ficar com um fim já passado (o jogador nunca voltaria ao dono).
      const dc = Math.max(n.dia, this.hoje);
      let ate = fimEmprestimo(w, para, dc, n.emprestimo?.meses);
      if (ate <= dc) ate = fimEmprestimo(w, para, dc);
      k.emprestimo.set(j, { base: baseEmprestimo(w, j), ovr0: st.ovrNat(j), dono: de, ate, salarioReceptor: n.emprestimo?.salario ?? 1, opcao: n.emprestimo?.opcao ?? 0, obrigacao: !!n.emprestimo?.obrigacao, chamar: !!n.emprestimo?.chamar, ...(n.emprestimo?.opcao && n.emprestimo.vendaFutura ? { vendaFutura: n.emprestimo.vendaFutura } : {}), minutos: n.emprestimo?.minutos ? n.emprestimo.minutos : expD >= MIN.promessa_minima ? Math.round(expD * 100) / 100 : 0 });
      if (n.emprestimo?.taxa) { s.lancar(para, 'aquisicoes', n.emprestimo.taxa, 'taxa de empréstimo'); s.lancar(de, 'transferencias', n.emprestimo.taxa, 'taxa de empréstimo'); n.rondas.push({ dia: n.dia, texto: `taxa de empréstimo: ${M(n.emprestimo.taxa)}` }); }
      this.mover(j, de, para, n.dia);
      this.recalcularFolha(de); this.recalcularFolha(para);
      this.estat.emprestimos++;
      n.rondas.push({ dia: n.dia, texto: `empréstimo concluído até ${data(k.emprestimo.get(j)!.ate)}${n.emprestimo?.meses ? ` (${n.emprestimo.meses} meses)` : ''} (${Math.round(100 * (n.emprestimo?.salario ?? 1))}% do salário pago pelo ${w.clubes[para].nome}${n.emprestimo?.opcao ? `, ${n.emprestimo.obrigacao ? 'obrigação' : 'opção'} de compra por ${M(n.emprestimo.opcao)}` : ''})` });
    } else {
      const fee = n.tipo === 'livre' ? 0 : n.oferta;
      if (fee > 0) {
        // Direitos futuros (Prompt 6): liquidação única. Os titulares de % de venda futura recebem a sua parte do preço
        // (o vendedor recebe o líquido), à vista e nas parcelas na mesma proporção; todas as cláusulas se extinguem.
        const partilhas = this.direitos.liquidar(j, de, para, fee, n.dia);
        const recebedores: [number, number][] = [[de, 1 - partilhas.reduce((a, p) => a + p.fraccao, 0)], ...partilhas.map((p) => [p.clube, p.fraccao] as [number, number])];
        const receber = (valor: number) => recebedores.forEach(([c, f], i) => (i ? s.lancar(c, 'venda_futura', valor * f, st.nomes[j]) : s.lancar(c, 'transferencias', valor * f)));
        const parcelar = (resto: number, nP: number, dias: number) => {
          s.dividaParcelas[para] += resto;
          for (let a = 1; a <= nP; a++) recebedores.forEach(([c, f], i) => this.parcelas.push({ pagador: para, recebedor: c, valor: (resto / nP) * f, dia: n.dia + a * dias, ...(i ? { vf: { nome: st.nomes[j], k: a, n: nP } } : {}) }));
        };
        // Pagamento (Bloco D): à vista ou parcelado, os mesmos dois modos para o utilizador e para a IA (sem esquemas sorteados).
        const U = n.util, [VISTA, PARCELADO] = NEG_CLUBE.parcelas;
        const modo = U ? NEG_CLUBE.parcelas.find((x) => x.id === U.parcelas) ?? VISTA : fee > CONTRATO.parcelas_acima && (n.tactica === 'parcelas' || rng.chance(CONTRATO.parcelas_aceita[Math.min(2, s.saude[de])])) ? PARCELADO : VISTA;
        const vista = modo.n > 0 ? Math.round(fee * modo.vista / 10000) * 10000 : fee;
        s.lancar(para, 'aquisicoes', vista);
        receber(vista);
        if (vista < fee) {
          parcelar(fee - vista, modo.n, modo.dias);
          n.rondas.push({ dia: n.dia, texto: `pagamento: ${M(vista)} à vista e ${modo.n} parcelas ${modo.dias >= 365 ? 'anuais' : 'semestrais'} de ${M((fee - vista) / modo.n)}` });
        } else n.rondas.push({ dia: n.dia, texto: `pagamento: ${M(fee)} à vista` });
        // O utilizador é sempre avisado da % que recebe (mensagem do director financeiro; 01/01/2027).
        for (const p of partilhas) if (p.clube === this.util?.clube) avisarVendaFutura(w, n.dia, { j, de, para, preco: fee, pct: p.fraccao, vista: vista * p.fraccao, parcelas: vista < fee ? modo.n : 0, dias: modo.dias });
        if (partilhas.length && de === this.util?.clube) avisarParteDeOutros(w, n.dia, { j, para, preco: fee, partes: partilhas, vista, parcelas: vista < fee ? modo.n : 0, dias: modo.dias });
        for (const p of partilhas) n.rondas.push({ dia: n.dia, texto: `${M(p.fraccao * fee)} (${Math.round(100 * p.fraccao)}% de venda futura) para o ${w.clubes[p.clube].nome}, que perde o direito` });
        if (this.direitos.verificar) {
          const soma = recebedores.reduce((a, [, f]) => a + f, 0);
          if (Math.abs(soma - 1) > 1e-9 || recebedores[0][1] < 0.5 - 1e-9) this.direitos.erros.push(`negócio ${n.id}: preço ≠ vendedor + beneficiários (${soma})`);
        }
        s.lancar(para, 'agentes', n.util ? n.util.agente : CONTRATO.agentes * fee);
        // Direitos novos: os do utilizador (a % que acordou) ou os que o vendedor (IA) pediu na negociação.
        if (n.util) {
          if (n.util.vendaFutura > 0) this.direitos.criar(j, 'venda_futura', de, n.util.vendaFutura / 100, n.dia, fee, 0, para);
          const t = n.util.troca;
          if (t !== null && !n.util.trocaEntregue && st.clube[t] === para) {
            this.mover(t, para, de, n.dia);
            k.listado[t] = 0;
            n.rondas.push({ dia: n.dia, texto: `${st.nomes[t]} segue para o ${w.clubes[de].nome} na troca` });
          }
        } else if (n.direitosPlano && !n.deRecompra) {
          const pl = n.direitosPlano;
          if (pl.vendaFutura > 0) {
            const d = this.direitos.criar(j, 'venda_futura', de, pl.vendaFutura, n.dia, fee, 0, para);
            if (d) n.rondas.push({ dia: n.dia, texto: `cláusula de venda futura: ${Math.round(100 * d.pct)}% da próxima venda pelo ${w.clubes[para].nome} para o ${w.clubes[de].nome}` });
            if (d && de === this.util?.clube) this.util.avisar(n.dia, `Ficamos com ${Math.round(100 * d.pct)}% da próxima venda de ${st.nomes[j]} pelo ${w.clubes[para].nome}.`);
          }
          if (pl.recompra > 0) {
            const d = this.direitos.criar(j, 'recompra', de, fee * pl.recompra, n.dia, fee, pl.anosRecompra);
            if (d) n.rondas.push({ dia: n.dia, texto: `cláusula de recompra: o ${w.clubes[de].nome} pode recomprar por ${M(d.preco)} até ${data(d.ate)}` });
          }
        }
        e.clubes.orcTransferencias[para] = Math.max(0, e.clubes.orcTransferencias[para] - fee);
        this.gastoJanela.set(para, (this.gastoJanela.get(para) ?? 0) + fee);
        this.vendasJanela.set(de, (this.vendasJanela.get(de) ?? 0) + fee);
        if (n.tipo === 'clausula') this.estat.clausulas++; else this.estat.transferencias++;
        // Prompt 18: memória (negócio bem-sucedido), fiabilidade do comprador e rivais a mexer-se.
        { const mt = e.ia.mente; mt.mexerRelacao(de, para, REL.negocio); mt.mexerContraparte(para, CPT.cumprido); mt.comprou(para, n.dia); }
      } else {
        s.lancar(para, 'agentes', n.util ? n.util.agente : CONTRATO.agentes * n.salario);
        this.estat.livres++;
      }
      // Contrato novo (os anos acordados pelo utilizador, ou sorteados pela idade).
      const [a0, a1] = CONTRATO.anos(st.idade(j, n.dia));
      st.salario[j] = n.salario;
      st.fimContrato[j] = fimDeEpoca(w, para, n.dia + 60, n.util ? n.util.anos : rng.int(a0, a1));
      if (n.util?.premio) s.lancar(para, 'aquisicoes', n.util.premio);
      k.estatuto[j] = ESTATUTOS.indexOf(n.estatuto);
      k.clausula[j] = 0; k.listado[j] = 0; k.descontentamento[j] = 0; k.livreDesde[j] = 0; k.preContrato[j] = -1; k.salarioAnterior.delete(j); k.salarioPreContrato.delete(j);
      this.oferecidoAgente.delete(j); this.termosPreContrato.delete(j);
      k.emprestimo.delete(j);
      this.bonus(j);
      if (n.util) {
        if (n.util.clausula > 0) { k.clausula[j] = n.util.clausula; k.clausulaDesde[j] = n.dia; }
        const b = n.util.bonus;
        if (b && b.modo === 'Por cada') { if (b.tipo === 'Golos') k.bonusGolo[j] = b.valor; else if (b.tipo === 'Jogos') k.bonusJogo[j] = b.valor; else if (b.tipo === 'Assistências') k.bonusAssist[j] = b.valor; }
      } else this.talvezClausula(j, para, n.dia, rng);
      this.estruturaSalarial(para, j);
      // Compra a um Sub-21/Sub-18 de outro clube: entra no mesmo escalão do comprador (fora das regras da equipa principal).
      const escJ = this.escalaoJovemEntrada(j, para, n.tipo);
      k.assinou[j] = n.dia;
      if (de >= 0) this.mover(j, de, para, n.dia);
      else { st.clube[j] = para; w.plantel[para].push(j); k.chegada[j] = n.dia; entradaReforco(w, j, -1, para); const g = this.livres.get(this.grupo(j))!; const i = g.indexOf(j); if (i >= 0) g.splice(i, 1); }
      if (escJ && w.academia) { w.plantel[para] = w.plantel[para].filter((x) => x !== j); w.academia.entrarEscalao(j, para, escJ, n.dia); }
      if (de >= 0) this.recalcularFolha(de);
      this.recalcularFolha(para);
      n.rondas.push({ dia: n.dia, texto: `${st.nomes[j]} assina pelo ${w.clubes[para].nome}${escJ ? ` (${escJ === ESC.sub21 ? 'Sub-21' : 'Sub-18'})` : ''} até ${data(st.fimContrato[j])}${k.clausula[j] ? ` (cláusula de rescisão de ${M(k.clausula[j])})` : ''}` });
    }
    // Amortização (limite tipo PSR): preço ÷ anos de contrato, por ano; e a falta de caixa do comprador cobre-se já.
    if (n.oferta > 0 && n.tipo !== 'livre' && n.tipo !== 'emprestimo' && n.tipo !== 'pre_contrato') {
      const anos = Math.max(1, (st.fimContrato[j] - n.dia) / 365);
      k.amortAnual[j] = n.oferta / anos; k.amortAte[j] = st.fimContrato[j];
      if (para >= 0 && w.liga[para] >= 0) cobrirFalta(e, para, n.dia, Rng.de(w.semente, 'compra-financiamento', n.id));
    } else { k.amortAnual[j] = 0; k.amortAte[j] = 0; }
    // O plantel mudou: os planos dos dois clubes recalculam-se (quem vendeu 10 numa janela tem de repor).
    if (n.tipo !== 'pre_contrato') { if (n.comprador >= 0) this.planos.invalidar(n.comprador); if (de >= 0) this.planos.invalidar(de); }
    if (n.estrela) this.estrelaJanela.set(n.comprador, (this.estrelaJanela.get(n.comprador) ?? 0) + 1);
    // Posições reforçadas pelo comprador nesta janela (as necessidades do plano cobertas; pedidos do treinador).
    if (n.comprador >= 0 && n.tipo !== 'pre_contrato') {
      const st2 = this.w.jogadores!, NP = POS_NOMES.length;
      const r = this.reforcosJanela.get(n.comprador) ?? [];
      for (let p = 0; p < NP; p++) if (st2.fam[n.jogador * NP + p] >= FAMILIARIDADE.competente) r.push(POS_NOMES[p]);
      this.reforcosJanela.set(n.comprador, r);
    }
    n.estado = 'concluido';
    this.concluidos.push(n);
    this.registo.push({ dia: n.dia, tipo: n.tipo, jogador: j, de, para, fee: n.tipo === 'livre' || n.tipo === 'emprestimo' ? 0 : n.oferta, valor: valorAntes, idade: Math.floor(st.idade(j, n.dia)), ovr: st.ovrNat(j), neg: n.id, anos: Math.max(0, Math.round((st.fimContrato[j] - n.dia) / 365)) });
    // Avisos ao utilizador (Bloco D): saídas que não decidiu e os direitos que vêm com um jogador comprado.
    const u = this.util;
    if (u && de === u.clube && n.tipo === 'clausula') u.avisar(n.dia, `${st.nomes[j]} sai para o ${w.clubes[para].nome}: pagaram a cláusula de rescisão (${M(n.oferta)}).`);
    if (u && de === u.clube && n.rondas[0]?.texto.includes('de compra (')) u.avisar(n.dia, `${st.nomes[j]} fica no ${w.clubes[para].nome}, que ${n.rondas[0].texto.includes('obrigação') ? 'cumpriu a obrigação' : 'exerceu a opção'} de compra do empréstimo (${M(n.oferta)}).`);
    if (u && para === u.clube && n.tipo !== 'emprestimo') {
      const rc = this.direitos.recompra(j, n.dia), vf = this.direitos.de(j).filter((d) => d.tipo === 'venda_futura' && d.clube !== u.clube);
      if (rc) u.avisar(n.dia, `${st.nomes[j]} chega com recompra para o ${w.clubes[rc.clube].nome}: pode levá-lo de volta por ${M(rc.preco)} até ${data(rc.ate)}.`);
      for (const d of vf) u.avisar(n.dia, `${st.nomes[j]} chega com ${Math.round(100 * d.pct)}% de venda futura para o ${w.clubes[d.clube].nome} (recebe essa parte quando o venderes).`);
    }
    // O registo do mundo encurta-se; as transferências do clube do utilizador ficam todas (histórico no Escritório).
    if (this.registo.length > 60000) { const uc = this.util?.clube ?? -1, corte = this.registo.length - 30000; this.registo = this.registo.filter((x, i) => i >= corte || (uc >= 0 && (x.de === uc || x.para === uc))); }
    for (const x of this.interessados(j)) if (x !== n) this.falhar(x, `${st.nomes[j]} assinou por outro clube`);
  }

  /** Dia a partir do qual o jogador pode ser vendido (0 = já pode): CONTRATO.venda_minima_dias depois de assinar. */
  vendivelEm(j: number): number {
    const a = this.contratos.assinou[j] ?? 0;
    return a > 0 ? a + CONTRATO.venda_minima_dias : 0;
  }

  private mover(j: number, de: number, para: number, dia: number) {
    const w = this.w, st = w.jogadores!;
    w.academia?.sair(j); // reserva ou escalão de formação (modo fm27)
    w.plantel[de] = w.plantel[de].filter((x) => x !== j);
    w.plantel[para].push(j);
    st.clube[j] = para;
    entradaReforco(w, j, de, para);
    this.contratos.chegada[j] = dia;
  }

  /** Estrutura salarial: um salário muito acima do maior do plantel baixa a moral dos outros titulares. */
  private estruturaSalarial(c: number, j: number) {
    const st = this.w.jogadores!;
    const pl = this.plantel(c).filter((x) => x !== j);
    const max = Math.max(0, ...pl.map((x) => st.salario[x]));
    if (max > 0 && st.salario[j] > CONTRATO.estrutura_limite * max) {
      for (const x of pl.sort((a, b) => st.salario[b] - st.salario[a]).slice(0, 5)) st.moral[x] = Math.max(1, st.moral[x] - quedaMoral(this.w, c, x, CONTRATO.estrutura_moral, st.fimContrato[j]));
    }
  }

  // ---------------------------------------------------------------- ciclo semanal (chamado pelo simulador)

  /** Arranque da semana (16/12/2026: antes era no fecho): parcelas, novas abordagens e empréstimos da IA. Os negócios
   *  ficam com o dia da 1.ª ronda nesta semana e correm no próprio dia (`dia`). */
  inicioSemana(segunda: number) {
    const w = this.w;
    const rng = Rng.de(w.semente, 'mercado', segunda);
    // Parcelas que vencem.
    const s = w.economia!.clubes;
    this.parcelas = this.parcelas.filter((p) => {
      if (p.dia > segunda + 7) return true;
      s.lancar(p.pagador, 'aquisicoes', p.valor); s.dividaParcelas[p.pagador] = Math.max(0, s.dividaParcelas[p.pagador] - p.valor);
      s.lancar(p.recebedor, p.vf ? 'venda_futura' : 'transferencias', p.valor, p.vf?.nome);
      if (p.vf && p.recebedor === this.util?.clube) avisarParcelaVenda(w, segunda, p.vf, p.pagador, p.valor);
      w.economia!.ia.mente.mexerContraparte(p.pagador, CPT.parcela_paga);
      return false;
    });
    // Fora das janelas europeias de Verão e de Inverno o gasto da janela recomeça.
    const mes = new Date(segunda * 864e5).getUTCMonth();
    if (mes === 4 || mes === 10) { this.procuraIA.clear(); this.gastoJanela.clear(); this.vendasJanela.clear(); this.ficaJanela.clear(); }
    // IA: novas abordagens (compras e empréstimos na janela; livres sempre que faltam jogadores).
    conhecerElegiveis(w, segunda);
    this.emprestimosAMeio(segunda);
    this.preContratosVencidos(segunda);
    this.devolucoesPorLesao(segunda);
    this.abordagens(segunda, rng);
    this.preContratosIA(segunda);
    this.colocarEmprestimos(segunda, rng);
    this.oferecerExcedentes(segunda, Rng.de(w.semente, 'oferecer', segunda));
  }

  /** Sorte de cada negócio na semana (a mesma sequência que quando a semana corria de uma vez). */
  private rngSemana = new Map<number, Rng>();
  /** Dias da semana em que já se viram as obrigações de compra pendentes. */
  private obrigacoesVistas = new Set<number>();
  /** Negócios adiados para o fecho da janela: já não correm mais nesta semana. */
  private adiadosSemana = new Set<number>();

  /** Fim de cada dia `d` da semana: as rondas dos negócios marcadas até esse dia (16/12/2026: no próprio dia). */
  dia(segunda: number, d: number) {
    const w = this.w;
    const ate = Math.min(d, segunda + 6);
    for (let x = segunda; x <= ate; x++) if (!this.obrigacoesVistas.has(x)) { this.obrigacoesVistas.add(x); this.obrigacoesPendentes(x); }
    for (const n of [...this.negocios]) {
      const activo = (x: Negocio) => x.estado !== 'concluido' && x.estado !== 'falhou';
      if (!activo(n) || n.dia > ate || this.adiadosSemana.has(n.id)) continue;
      let r = this.rngSemana.get(n.id);
      if (!r) { r = Rng.de(w.semente, 'negocio', n.id, segunda); this.rngSemana.set(n.id, r); }
      while (activo(n) && n.dia <= ate) {
        this.ronda(n, r);
        // Prompt 35: o que o utilizador acordou (e só ele) assina-se no próprio dia: exames e registo sem esperar.
        if (n.estado === 'registo' && n.comprador === this.util?.clube) continue;
        n.dia = n.esperaAte !== undefined && n.dia < n.esperaAte ? n.esperaAte : n.dia + r.int(N.dias_ronda[0], N.dias_ronda[1]);
        // Último dia da janela: o que não fechou cai por falta de tempo (com probabilidade).
        if (activo(n) && n.tipo !== 'livre' && n.tipo !== 'pre_contrato' && !this.janelaAberta(n.comprador, n.dia)) {
          if (r.chance(N.falta_tempo)) { this.estat.faltaTempo++; let d = n.dia; while (d > n.dia - 14 && !this.janelaAberta(n.comprador, d)) d--; this.caiuNoFecho(n, d, 'a janela fechou'); this.falhar(n, 'falta de tempo: a janela fechou'); }
          else { n.dia = this.fimJanela(n.comprador, n.dia - 3); this.adiadosSemana.add(n.id); }
          break;
        }
      }
    }
    for (let x = this.diaAnunciado + 1 < segunda ? segunda : this.diaAnunciado + 1; x <= ate; x++) { this.diaAnunciado = x; diaAnuncios(this, x); }
    this.util?.semana(segunda);
  }

  /** Fecho da semana: observação dos olheiros, conselhos, direitos, jornalista e limpeza dos negócios fechados. */
  semana(segunda: number, jogos: JogoR[] = []) {
    const w = this.w;
    this.dia(segunda, segunda + 6);
    this.rngSemana.clear(); this.adiadosSemana.clear(); this.obrigacoesVistas.clear();
    this.scouting.semana(segunda, jogos);
    this.conselhos.semana(segunda);
    const planosNovos = this.recrutamento.semana(segunda + 7);
    const cu = w.motor?.clubeUtilizador ?? -1;
    if (cu >= 0 && planosNovos.includes(cu) && !w.gabinete?.objectivosPendentes(segunda + 7)) w.gabinete?.planoRecrutamento(segunda + 7);
    this.direitos.caducar(segunda, (j) => this.contratos.emprestimo.get(j)?.dono ?? w.jogadores!.clube[j]);
    // Prompt 16, Bloco D: o jornalista de mercado lê os estados reais da semana (antes de se apagarem os que caíram).
    w.romano?.semana(segunda);
    this.negocios = this.negocios.filter((n) => n.estado !== 'concluido' && n.estado !== 'falhou');
    this.util?.semana(segunda);
    // Números das camisolas de quem chegou (17/12/2026): no clube do utilizador, as estrelas pedem e ele decide.
    for (let c = 0; c < w.clubes.length; c++) fixarNumeros(w, c, segunda, this.util && c === this.util.clube ? (j, n, dono) => this.util!.pedidoNumero(j, n, dono, segunda) : undefined, this.janelaAberta(c, segunda));
    // 25/12/2026: uma vez por ano, com a janela aberta, os melhores da IA ficam com os números clássicos que vagaram.
    { const d = new Date(segunda * 864e5); if (d.getUTCMonth() === NUMEROS.heranca.mes && d.getUTCDate() <= 7) for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && c !== this.util?.clube && this.janelaAberta(c, segunda)) herdarNumeros(w, c, segunda); }
    // 25/12/2026: guarda 1000 livres e 1000 dos outros; sem isto, as centenas de livres por semana apagavam as transferências pagas (e o porquê delas).
    if (this.concluidos.length > 4000) {
      const livres = new Set(this.concluidos.filter((n) => n.tipo === 'livre').slice(-1000)), pagos = new Set(this.concluidos.filter((n) => n.tipo !== 'livre').slice(-1000));
      this.concluidos = this.concluidos.filter((n) => livres.has(n) || pagos.has(n));
    }
  }

  /** Mensal: índices, listagens, descontentamento, renovações e pré-contratos. */
  mes(dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia!;
    this.reindexar(dia);
    this.scouting.actualizarTopo();
    const at = this.atractividade;
    at.actualizar(dia);
    // Os scouts são reatribuídos no início de cada janela (Julho e Janeiro).
    const mes = new Date(dia * 864e5).getUTCMonth();
    if (mes === 0 || mes === 6) for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && !this.scouting.fixas.has(c)) this.scouting.atribuir(c, Rng.de(w.semente, 'scouts', w.clubes[c].id, dia));
    // Fim da janela (Setembro e Fevereiro): os pedidos do treinador que ficaram por cumprir baixam-lhe a moral.
    if (mes === 8 || mes === 1) {
      // (Com os planos da janela, antes de se recalcularem.)
      for (const [c, plano] of this.planos.porClube) {
        const t = w.motor?.treinadores[c];
        if (!t) continue;
        const feitos = this.reforcosJanela.get(c) ?? [];
        const falhados = plano.necessidades.filter((n) => n.pedido && !feitos.includes(n.pos)).length;
        if (falhados) t.moral = Math.max(0, (t.moral ?? 60) - PLANO_PLANTEL.moral_pedido * falhados);
      }
      // Plantéis acima do máximo ou com uma posição repetida demais: rescinde os piores excedentes do plano.
      for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && this.util?.clube !== c) this.rescindirExcedentes(c, dia);
    }
    if (mes === 0 || mes === 6) { this.reforcosJanela.clear(); this.estrelaJanela.clear(); }
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const rng = Rng.de(w.semente, 'mercado-mes', w.clubes[c].id, dia);
      const pl = this.plantel(c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      // Prompt 18, Bloco 2: minutos do mês fechado (guardados no dia 1; o contador do mês já vai no dia 8).
      // 25/12/2026: os minutos medem-se face aos que a equipa jogou no mês; as férias e as lesões não contam contra o clube.
      const mn = this.minutos, refMes = pl.reduce((a, x) => Math.max(a, mn.ultimo[x]), 0), comJogos = refMes >= MIN.mes_com_jogos, doUtil = this.util?.clube === c;
      pl.forEach((j, i) => {
        const parado = !comJogos || st.indisponivelAte[j] > dia - MIN.lesao_conta;
        if (i < 30) actualizarDescontentamento(w, this, j, Math.min(1, mn.ultimo[j] / Math.min(MIN.referencia_contrato, Math.max(1, refMes))), parado);
        // Estatuto revisto uma vez por ano (fecho da janela de Verão): o jogador sabe o lugar que tem no plantel.
        if (mes === 8 && !doUtil) this.definirEstatuto(j, i, dia);
        // Prompt 18, Bloco 3: o clube perdeu a Europa (queda do peso continental desde Abril): em Agosto, os melhores
        // ficam descontentes (mais os ambiciosos) e podem pedir para sair.
        if (mes === 7 && i < ATR.perda_europa_top && !doUtil && at.abril[c] - at.europa[c] >= ATR.perda_europa_queda && st.idade(j, dia) <= 31) {
          const ct = this.contratos;
          ct.descontentamento[j] = Math.min(100, ct.descontentamento[j] + (ATR.perda_europa_descontentamento * st.oculto(j, 'amb')) / 10);
          if (ct.descontentamento[j] >= DECISAO.pede_saida && ct.listado[j] === 0) ct.listado[j] = 2;
        }
        const r = mn.actualizar(j, dia, comJogos, refMes, parado);
        // Jovem com défice persistente pede saída (ou empréstimo); o utilizador recebe o aviso com a sugestão.
        if (r.pedeSaida && st.idade(j, dia) <= 23 && this.contratos.listado[j] === 0 && !doUtil && !(st.idade(j, dia) < 19 && eJoia(w, this, j, dia))) this.contratos.listado[j] = 2;
        if (doUtil && r.semMinutos >= MIN.aviso_meses && r.semMinutos % MIN.aviso_meses === 0 && mn.necessidade(j, dia) >= MIN.condicao_necessidade)
          this.util!.avisar(dia, `${st.nomes[j]} está sem minutos há ${r.semMinutos} meses: risco de pedir saída. Sugestão: emprestá-lo a um clube onde jogue.`);
        // Empréstimo com minutos mínimos: promessa quebrada baixa a moral e a relação entre os clubes.
        const em = this.contratos.emprestimo.get(j);
        if (em && em.minutos > 0 && comJogos) {
          if (mn.parteUltimo(j, refMes) < em.minutos - MIN.promessa_falha) mn.promessaFalhada[j]++; else mn.promessaFalhada[j] = 0;
          if (mn.promessaFalhada[j] >= MIN.promessa_meses) {
            mn.promessaFalhada[j] = 0;
            st.moral[j] = Math.max(1, st.moral[j] - quedaMoral(w, c, j, MIN.promessa_moral, dia));
            e.ia.mente.mexerRelacao(em.dono, c, MIN.promessa_relacao);
            if (this.util?.clube === em.dono) this.util.avisar(dia, `O ${w.clubes[c].nome} não está a dar a ${st.nomes[j]} os minutos prometidos no empréstimo.`);
          }
        }
        // Primeiro contrato de jovem: aumento depois de N jogos na equipa principal.
        const n = this.contratos.aumentoJogos[j];
        if (n && st.eJogos[j] >= n) { st.salario[j] += Math.round(CONTRATO.jovem_aumento * Math.max(0, this.salarioMercado(j, c, dia) - st.salario[j])); this.contratos.aumentoJogos[j] = 0; }
      });
      // Plano de plantel do mês (Bloco B): as listagens saem dos excedentes do plano (a mais na posição, sem lugar,
      // não encaixa no sistema); mais as intenções da IA do clube e a venda forçada.
      const doUtilizador = this.util?.clube === c;
      const plano = this.planos.calcular(c, dia);
      this.reverInsatisfacao(c, pl, plano, dia, mes, doUtilizador);
      if (!doUtilizador) this.retirarClausulasNucleo(c, true);
      const nucleo = (j: number) => eEstrela(w, this, j, dia) || eJoia(w, this, j, dia);
      if (!doUtilizador) for (const x of plano.excedentes) if (!this.contratos.listado[x.j] && !nucleo(x.j)) this.contratos.listado[x.j] = 1;
      if (!doUtilizador) for (const j of e.controlador(c).listarParaVenda?.(w, e, c) ?? []) if (st.clube[j] === c && !this.contratos.listado[j] && !nucleo(j)) this.contratos.listado[j] = 1;
      // Prompt 37: com as contas do ano por fechar, põe à venda quem mais pesa na folha fora dos melhores (os titulares só no caso grave).
      const ap = doUtilizador ? 0 : aperto(e, c);
      if (ap > 0) {
        const aVenda = pl.reduce((t, j) => t + (this.contratos.listado[j] ? 1 : 0), 0);
        let falta = Math.min(APERTO37.venda_mes[ap], pl.length - APERTO37.plantel_minimo - aVenda);
        for (const j of [...pl.slice(APERTO37.protegidos)].sort((a, b) => st.salario[b] - st.salario[a] || a - b)) {
          if (falta <= 0) break;
          if (this.contratos.listado[j] || this.contratos.emprestimo.has(j) || st.clube[j] !== c || nucleo(j) || (ap < 2 && plano.lugar.get(j)?.titular)) continue;
          this.contratos.listado[j] = 1; falta--;
        }
      }
      // Clube-vendedor (Prompt 18, Bloco 3): antes da janela de Verão põe à venda o jovem de potencial mais valioso fora dos
      // melhores do plantel (faz montra e vende). Só o plantel do próprio clube, uma vez por ano. O formador faz o mesmo com
      // o jovem que não cabe no onze.
      const arqM = e.ia?.arquetipo[c];
      const VJ = arqM === 'formador' ? PRECO.formador_montra : PRECO.vendedor_montra;
      if (!doUtilizador && mes === VJ.mes && (arqM === 'vendedor' || arqM === 'formador')) {
        for (let q = 0; q < VJ.quantos; q++) {
          let melhor = -1, mv = 0;
          for (let i = VJ.fora_top; i < pl.length; i++) {
            const j = pl[i];
            if (st.idade(j, dia) > VJ.idade || st.pot[j] < st.ovrNat(j) + VJ.margem || this.contratos.listado[j] || this.contratos.emprestimo.has(j) || nucleo(j)) continue;
            const v = valorMercado(w, j, dia, e.inflacao);
            if (v > mv) { mv = v; melhor = j; }
          }
          if (melhor < 0) break;
          this.contratos.listado[melhor] = 1;
        }
      }
      // Renovações (último ano de contrato): os melhores e os jovens de potencial.
      for (const [i, j] of pl.entries()) {
        if (doUtilizador) break; // as renovações do utilizador fazem-se no Escritório
        const anos = (st.fimContrato[j] - dia) / 365;
        // A partir de 2 anos do fim (21/12/2026); no penúltimo ano tenta-se menos vezes.
        if (anos > FC.anos_conversa || anos < 0 || this.contratos.preContrato[j] >= 0) continue;
        // Renova quem tem lugar no plano (titular ou profundidade) e os jovens de potencial; não os excedentes.
        let quer = (plano.lugar.has(j) && !plano.excedentes.some((x) => x.j === j)) || (st.idade(j, dia) <= 23 && st.pot[j] >= st.ovrNat(j) + 5);
        const EG = IA.estrela_grande, grande = w.reputacao[c] >= EG.reputacao && i < EG.top && st.idade(j, dia) <= EG.idade_max;
        if (grande) quer = true;
        else if (ap === 2 && !plano.lugar.get(j)?.titular && st.idade(j, dia) > 23) quer = false;
        // Prompt 18: renova quem o plano dispensava (euforia, título) ou deixa sair quem queria (crise).
        if (!grande && st.idade(j, dia) <= 34 && i < 25) {
          const mt = e.ia.mente, ctx = mt.contextos(c, dia);
          const fim = st.fimContrato[j];
          if (!quer && mt.decidirUmaVez(`r${j}|${fim}|n`, fim, c, 'renovar', dia, ctx, ['euforia', 'titulo', 'mudanca'], j, `renova ${st.nomes[j]}, que o plano dispensava`).desvia) quer = true;
          else if (quer && i >= 3 && mt.decidirUmaVez(`r${j}|${fim}|s`, fim, c, 'renovar', dia, ctx, ['crise', 'pressao'], j + 1e6, `deixa ${st.nomes[j]} sair no fim do contrato`).desvia) quer = false;
        }
        // Quem não vai ser renovado é posto à venda no último ano (melhor do que sair a custo zero).
        const limite = idadeRenovar(st.posNat[j] === IDX_POS.GR, !!plano.lugar.get(j)?.titular);
        if (!quer || st.idade(j, dia) > limite) { if (anos <= 1 && !doUtilizador && !this.contratos.listado[j] && st.idade(j, dia) <= 33) this.contratos.listado[j] = 1; continue; }
        const veterano = st.idade(j, dia) >= BOM_SENSO.veterano.desde;
        if (veterano && anos > 1) continue;
        if (anos > 1) { if (aleatorio(`${w.semente}|renovar-cedo|${j}|${dia}`) >= (grande ? EG.chance_penultimo : FC.chance_penultimo)) continue; }
        else if (!grande && !rng.chance(FC.chance_ultimo)) continue;
        // Estrela acima do nível do clube: quer um desafio maior e não renova (no último ano, o clube põe-no à venda).
        if (this.querSair(j, c, dia)) { this.estat.renovRecusadas++; if (anos <= 1 && !this.contratos.listado[j]) this.contratos.listado[j] = 1; continue; }
        // A oferta não desce abaixo de x × o salário actual (o clube quer mantê-lo).
        const pedido = salarioPedido(w, j, this.salarioMercado(j, c, dia), dia) * (grande ? EG.oferta : 1);
        const folga = e.clubes.orcSalarios[c] - e.clubes.folha[c] + st.salario[j];
        let sal = Math.round(Math.min(Math.max(tectoSalario(w, c), st.salario[j]), Math.max(pedido, IA.renovacao_minimo_actual * st.salario[j])) / 1000) * 1000;
        // Um titular renova-se mesmo sem folga, mas com um aumento contido (25/12/2026): senão a folha subia todos os anos.
        if (i < 11 && sal > folga) sal = Math.min(sal, Math.round(Math.max(folga, st.salario[j] * IA.renovacao_titular_sem_folga[grande ? 1 : 0]) / 1000) * 1000);
        if (veterano) sal = Math.min(sal, Math.round((st.salario[j] * BOM_SENSO.veterano.aumento) / 1000) * 1000);
        // Sem folga salarial só se deixa sair quem pede um aumento grande (os outros renovam-se ao salário pedido).
        if (sal > folga && i >= 11 && sal > st.salario[j] * IA.renovacao_aumento_sem_folga) { this.estat.renovSemFolga++; continue; }
        const sc = pontuarProposta(w, this, j, { clube: c, salario: sal, minutos: CONTRATO.minutos_prometidos[this.contratos.nomeEstatuto(j)] }, dia);
        // Ficar: a ligação conta a favor, o descontentamento contra.
        if (-sc.parcelas.ligacao + sc.parcelas.salario - this.contratos.descontentamento[j] / IA.renovacao_descontentamento + IA.renovacao_ficar + (grande ? EG.ficar : 0) + rng.normal(0, 0.3) > 0) {
          st.salario[j] = sal;
          const [a0, a1] = CONTRATO.anos(st.idade(j, dia));
          // Uma renovação nunca encurta o contrato: no mínimo, mais uma época além do fim actual (24/12/2026).
          const novo = fimDeEpoca(w, c, dia + 60, veterano ? 1 : rng.int(a0, a1));
          st.fimContrato[j] = novo > st.fimContrato[j] ? novo : fimDeEpoca(w, c, st.fimContrato[j] + 1, 1);
          this.definirEstatuto(j, i, dia);
          this.bonus(j);
          // A cláusula revê-se na renovação: pode entrar, sair ou mudar de valor (21/12/2026).
          const cl = this.decidirClausula(j, c, dia, this.contratos.clausula[j] > 0);
          this.contratos.clausula[j] = cl; this.contratos.clausulaDesde[j] = cl > 0 ? dia : 0;
          // Queria uma cláusula e o clube não a deu: compensa-se no salário (25/12/2026).
          if (!cl && this.preferenciaClausula(j, c, dia) === 'quer') st.salario[j] = Math.round((sal * (1 + CL.recusada_salario)) / 1000) * 1000;
          this.estat.renovacoes++;
        } else this.estat.renovRecusadas++;
      }
      this.recalcularFolha(c);
    }
  }

  /** Insatisfação (25/12/2026): o pedido de saída retira-se quando o motivo desaparece; quem está à venda e voltou a ter
   *  lugar sai da lista depois do fecho da janela; a moral de quem não está descontente volta aos poucos ao normal; e um
   *  jogador influente muito descontente arrasta o balneário. */
  private reverInsatisfacao(c: number, pl: number[], plano: PlanoClube, dia: number, mes: number, doUtil: boolean) {
    const st = this.w.jogadores!, k = this.contratos, D = DECISAO;
    // Autoridade do treinador (Prompt 31): contestação da estrela ou desgaste do grupo.
    const a = autoridadeMes(this.w, c, dia);
    if (a && doUtil) {
      const t = this.w.motor!.treinadores[c], r = this.w.motor!.relacao;
      if (a.tipo === 'contesta' && r) r.conflito = Math.min(100, r.conflito + BALNEARIO_STAFF.contesta.conflito);
      this.util?.avisar(dia, a.tipo === 'contesta' ? `${st.nomes[a.j]} contestou ${t.nome} no balneário: o treinador tem pouca autoridade para o segurar.` : `O grupo está cansado da dureza de ${t.nome}: a moral de alguns jogadores desce.`);
    }
    let contagia = -1;
    for (const [i, j] of pl.entries()) {
      const d = k.descontentamento[j];
      if (k.listado[j] === 2 && d < D.retira_pedido && (j >= this.minutos.cap || this.minutos.defice[j] < MIN.defice_moral)) k.listado[j] = 0;
      if (!doUtil && k.listado[j] === 1 && (mes === 1 || mes === 8) && plano.lugar.has(j) && !plano.excedentes.some((x) => x.j === j)) k.listado[j] = 0;
      if (d < D.moral_descontente) st.moral[j] += passoRecuperacao(this.w, c, j, D.moral_referencia - st.moral[j], dia);
      if (d >= D.influente_minimo && contagia < 0 && (i < D.influente_top || st.atr[j * N_ATR + IDX.lid] >= D.influente_lideranca)) contagia = j;
    }
    if (contagia < 0) return;
    for (const j of pl) if (j !== contagia && st.moral[j] > D.contagio_minimo) st.moral[j] -= quedaMoral(this.w, c, j, 1, dia);
    if (doUtil) this.util!.avisar(dia, `${st.nomes[contagia]} está muito insatisfeito e tem peso no balneário: a moral do plantel desceu.`);
  }

  /** Porque é que o jogador está insatisfeito ou quer sair (texto curto), ou nulo. */
  motivoInsatisfacao(j: number, dia: number): string | null {
    const st = this.w.jogadores!, k = this.contratos, c = st.clube[j], d = k.descontentamento[j], def = j < this.minutos.cap ? this.minutos.defice[j] : 0;
    if (c < 0 || (k.listado[j] !== 2 && d < DECISAO.moral_descontente)) return null;
    const pede = k.listado[j] === 2 ? (st.idade(j, dia) <= 23 ? 'pede para ser emprestado ou vendido' : 'pede para sair') : 'está insatisfeito';
    const pouco = def >= MIN.defice_moral || this.minutos.parteUltimo(j) < minutosEsperados(this.w, this, j) - 0.15;
    return `${pede}: ${pouco ? 'joga pouco' : this.querSair(j, c, dia) ? 'quer um clube mais forte' : 'o clube ficou aquém do que esperava'}`;
  }

  /** Fim da janela, último recurso: os excedentes do plano que não se venderam (com o preço a descer) nem emprestaram.
   *  Só quando o plantel passa do máximo ou uma posição natural tem jogadores a mais (os piores primeiro; nunca abaixo
   *  de 22), e conforme o arquétipo (quem gasta muito corta; o tradicional e o formador mantêm e vendem mais tarde). */
  rescindirExcedentes(c: number, dia: number) {
    const w = this.w, st = w.jogadores!, e = w.economia!, P = PLANO_PLANTEL;
    const disposicao = P.rescisao_arquetipo[e.ia?.arquetipo[c] ?? ''] ?? 0.5;
    const rng = Rng.de(w.semente, 'rescisao', w.clubes[c].id, dia);
    const plano = this.planos.calcular(c, dia);
    let pl = this.plantel(c);
    const contar = () => { const n = new Map<number, number>(); for (const j of pl) n.set(st.posNat[j], (n.get(st.posNat[j]) ?? 0) + 1); return n; };
    // Quem já tem a saída acertada com outro clube não se rescinde (01/01/2027).
    const deSaida = new Set(this.negocios.filter((n) => n.vendedor === c && (n.estado === 'exames' || n.estado === 'registo')).map((n) => n.jogador));
    for (const { j, motivo } of plano.excedentes) {
      if (pl.length <= 22) break;
      if (deSaida.has(j)) continue;
      if (motivo.startsWith('não encaixa')) continue; // esses ficam à venda (são bons jogadores noutro sistema)
      const porPos = contar();
      // Quem luta pela permanência guarda a profundidade: só rescinde acima do plantel máximo.
      const repetido = (porPos.get(st.posNat[j]) ?? 0) >= P.repetidos_max && !this.planos.abaixoDaLiga(c);
      if (pl.length <= P.plantel_max && !repetido) continue;
      if (this.contratos.emprestimo.has(j) || st.clube[j] !== c) continue;
      if (pl.length <= P.plantel_limite && !rng.chance(disposicao)) continue; // fica à venda para a próxima janela
      const anos = Math.max(0, (st.fimContrato[j] - dia) / 365);
      e.clubes.lancar(c, 'indemnizacoes', P.rescisao_fraccao * anos * st.salario[j]);
      w.plantel[c] = w.plantel[c].filter((x) => x !== j);
      this.tornarLivre(j, dia);
      this.estat.rescisoes++;
      pl = this.plantel(c);
    }
    this.recalcularFolha(c);
  }

  /** Abordagens da IA (Prompt 6, Bloco B): só por necessidade do plano de plantel. Procura nos índices por grupo,
   *  filtrados pela posição necessária (natural ou competente), na faixa de nível e de idade da necessidade. */
  private abordagens(segunda: number, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!, s = e.clubes;
    const N_POS = POS_NOMES.length;
    // Serve a necessidade: posição natural; só com um titular em falta (urgência) vale um competente. Assim um central
    // não é comprado para lateral ou trinco de reserva (os plantéis não acumulam centrais e médios).
    const natural = (j: number, n: Necessidade) => st.fam[j * N_POS + IDX_POS[n.pos]] >= FAMILIARIDADE.natural;
    const serve = (j: number, n: Necessidade) => n.urgencia >= PLANO_PLANTEL.urgencia.titular_em_falta && n.motivo === 'profundidade' ? st.fam[j * N_POS + IDX_POS[n.pos]] >= FAMILIARIDADE.competente : natural(j, n);
    const fd = (c: number) => w.ligas[w.liga[c]].regras.forca_desportiva ?? 0, fdTopo = Math.max(...w.ligas.map((l) => l.regras.forca_desportiva ?? 0));
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      if (e.controlador(c).tipo === 'utilizador') continue; // o utilizador decide (Prompt 5)
      const aberta = !!this.diasDeJanela(c, segunda);
      const pl = this.plantel(c);
      const plano = this.planos.obter(c, segunda);
      // As necessidades ainda por cobrir nesta janela (uma contratação para a posição cobre a qualidade e a sucessão; a
      // profundidade só desaparece quando o plano recalculado já tem gente que chegue).
      const feitos = this.reforcosJanela.get(c) ?? [];
      // 25/12/2026: os alvos da janela acabam quando o clube já contratou os que planeou (no Inverno, uma parte deles).
      const mesJ = new Date(segunda * 864e5).getUTCMonth(), quer = plano.alvos ?? PLANO_PLANTEL.necessidades_max;
      const faltam = (mesJ >= 4 ? quer : Math.max(1, Math.round(quer * PLANO_PLANTEL.alvos.inverno))) - entradasJanela(this, c, segunda) - negociosDoComprador(this, c).filter((n) => n.estado !== 'falhou' && n.estado !== 'concluido').length;
      let vagas = Math.max(0, faltam);
      const nec = plano.necessidades.filter((n) => n.motivo === 'profundidade' || n.substituir || (!feitos.includes(n.pos) && vagas-- > 0));
      // Estrelas livres (24/12/2026): conhecidas de todos; o clube aborda a melhor que o reforce (mesmo sem necessidade).
      const EL = IA.estrela_livre;
      if (aleatorio(`${w.semente}|estrela-livre|${c}|${segunda}`) < EL.chance) {
        // Só clubes à altura: nível do clube (35 + 0,6 × reputação) a menos de x pontos do da estrela (ou do topo do mundo).
        const nivelC = 35 + 0.6 * w.reputacao[c], topo = 35 + 0.6 * this.reputacaoTopo(segunda);
        const ligaForte = fd(c) >= fdTopo - EL.liga.forca;
        const alvo = this.livresTopo(segunda).filter((j) => st.clube[j] === -3 && elegivel(w, c, j) && st.idade(j, segunda) <= EL.idade_max && st.ovrNat(j) >= plano.nivel + EL.acima_nivel
          && nivelC >= Math.min(st.ovrNat(j), topo) - EL.margem_prestigio
          && (ligaForte || st.idade(j, segunda) > EL.liga.idade || st.ovrNat(j) < topo - EL.liga.margem));
        if (alvo.length) this.abrir('livre', alvo[0], c, segunda + 1, 0, 0, rng);
      }
      if (!nec.length) continue; // sem necessidade não se compra (acabou o "comprar o melhor possível")
      const nivel = plano.nivel;
      // Livres: a qualquer momento, quando falta gente numa posição (profundidade) ou o plantel está curto.
      const urgente = nec.find((n) => n.motivo === 'profundidade');
      const curto = pl.length < IA.tamanho_alvo;
      if ((urgente || curto) && rng.chance(0.6)) {
        const n = urgente ?? nec[0], g = grupoPos(IDX_POS[n.pos]);
        this.propostasAgentes(c, g, segunda, rng);
        const sc = this.scouting;
        const semTitular = urgente?.texto.includes('titular');
        const cand = this.amostraLivres(g, IA.amostra_livres, rng, c).filter((j) => serve(j, n) && (semTitular || this.livreConhecido(c, j, segunda)))
          .map((j) => ({ j, est: sc.estimarOVR(c, j, segunda).estimado })).filter((x) => x.est >= n.nivelMin - (semTitular ? 12 : IA.livre_falta_margem) && x.est <= nivel + IA.livre_acima);
        const melhor = cand.sort((a, b) => b.est - a.est)[0]?.j;
        if (melhor !== undefined) this.abrir('livre', melhor, c, segunda + rng.int(0, 4), 0, 0, rng);
      }
      if (!aberta) continue;
      for (const n of nec) if (rng.chance(0.5)) this.propostasAgentes(c, grupoPos(IDX_POS[n.pos]), segunda, rng);
      const fim = this.fimJanela(c, segunda + (this.diasDeJanela(c, segunda)?.[0] ?? 0));
      const pico = fim - segunda < 7 ? N.pico_ultima_semana : 1;
      // Prompt 18: estado do momento do comprador (urgência) e contextos da janela.
      const mt = e.ia.mente, ctxC = mt.contextos(c, segunda);
      const emFalta = nec.some((x) => x.urgencia >= PLANO_PLANTEL.urgencia.titular_em_falta);
      mt.definirUrgencia(c, (emFalta ? 0.6 : nec.some((x) => x.motivo === 'profundidade') ? 0.3 : 0.1) + (fim - segunda <= CTX.fim_janela_dias ? 0.3 : 0));
      if (fim - segunda <= CTX.fim_janela_dias) ctxC.fim_janela = 1 - (fim - segunda) / (CTX.fim_janela_dias + 1);
      const arqC = mt.arquetipo(c);
      // Uma tentativa por necessidade por semana: as mais urgentes e todas as de profundidade (sem tecto rígido).
      const nProf = nec.filter((n) => n.motivo === 'profundidade').length;
      // Prompt 16: direcção do comprador. Presidente: orçamento; DD: ritmo (planeamento), alvos vistos (rede), jovens,
      // posição natural (adaptação ao treinador) e negociação (oferta e lance máximo).
      const dir = e.direccao, ddc = dir?.dd(c);
      const fPres = dir?.efeito(c).orcamento ?? 1;
      const dN = (a: Parameters<NonNullable<typeof dir>['ddN']>[1]) => dir?.ddN(c, a) ?? 0;
      const ritmo = pico > 1 ? 1 : Math.max(0.3, 1 + EFEITO_DD.planeamento_prob * dN('planeamento'));
      const nCand = Math.max(5, Math.round(EFEITO_DD.candidatos_base + EFEITO_DD.candidatos_por_ponto * dN('rede')));
      const bNatural = PLANO_PLANTEL.bonus_natural * (1 + EFEITO_DD.adaptacao_natural * dN('adaptacao'));
      this.scouting.vez(c);
      this.grandeGolpe(c, segunda, plano, pl);
      for (const n of nec.slice(0, Math.min(PLANO_PLANTEL.tentativas_max, Math.max(PLANO_PLANTEL.tentativas_semana, nProf)))) {
        if (!rng.chance(Math.min(0.95, IA.prob_abordagem * pico * ritmo))) continue;
        // Orçamento da janela: o maior entre o da caixa e uma fracção da receita (pela ambição), mais as vendas da janela, até ao tecto.
        const amb = e.ia?.ambicao[c] ?? 0.5;
        const PC = this.poderCompra(c), R = s.receitaPrevista[c];
        let orc = (Math.min(PC.tecto * R, Math.max(s.orcTransferencias[c], PC.janela * (0.5 + amb) * R) + (this.vendasJanela.get(c) ?? 0)) - (this.gastoJanela.get(c) ?? 0)) * (IA.prudencia_saude[saudePlano(e, c)] ?? 0) * fPres;
        // Prompt 20, Bloco 6: restrição de mercado do fair play (reincidência grave): só gasta o que vender.
        const mffp = this.margemRestricaoFfp(c);
        if (mffp !== null) orc = Math.min(orc, mffp);
        const g = grupoPos(IDX_POS[n.pos]);
        const E = PLANO_PLANTEL.estrela;
        // Estrela: o orçamento da janela vai até ao tecto (concentra-se num negócio grande). Num só negócio, nenhum clube
        // paga mais do que x da receita.
        // Dinheiro: pagável com a caixa acima da reserva, o que o dono ainda pode injectar e a folga de dívida bancária
        // (o pagamento é à vista ou parcelado; a falta de caixa cobre-se logo a seguir à compra).
        const livreCaixa = Math.max(0, s.caixa[c] - (IA.reserva_meses / 12) * e.despesaAnual(c));
        const pagavel = Math.max(0, livreCaixa + folgaFinanciamento(e, c) - reservaDefice(e, c));
        // Limite tipo PSR: salários + amortizações (+ o reforço) ≤ x × a receita (mais margem para donos ricos).
        const dn = e.donos[c];
        const limitePSR = (IA.psr.custo_plantel_max + (dn ? IA.psr.bonus_dono[dn.tipo] ?? 0 : 0)) * R;
        const custoPl = this.custoPlantel(c, segunda);
        const orcN = Math.min(PC.negocio * R, pagavel, n.estrela ? Math.max(orc, PC.tecto * R - (this.gastoJanela.get(c) ?? 0)) * (IA.prudencia_saude[saudePlano(e, c)] ?? 0) : orc);
        const PD = BOM_SENSO.profundidade, tectoPlantel = n.motivo === 'profundidade' && n.urgencia < PLANO_PLANTEL.urgencia.titular_em_falta && R >= PD.receita ? Math.max(PD.base, PD.maximo * R) : Infinity;
        let alvoMin = n.nivelMin, alvoMax = n.nivelMin + (n.estrela ? E.faixa : 10);
        let [i0, i1] = n.idade;
        // Prompt 18: desvio na compra, pelo arquétipo. Comprador de estrelas e magnata: aposta num jovem (crise, mudança);
        // formador: compra um jogador feito (título, pressão, euforia); os outros: pagam acima do máximo (fim de janela,
        // titular lesionado, rival a mexer-se, título).
        const DE = DESVIOS.efeito;
        const ctxN: Contextos = { ...ctxC };
        { const lesionado = pl.some((x) => st.indisponivelAte[x] > segunda + CTX.lesao_dias && st.posNat[x] === IDX_POS[n.pos] && plano.lugar.get(x)?.titular); if (lesionado) ctxN.lesao = 1; }
        const tipoDesvio = arqC === 'comprador_estrelas' || arqC === 'magnata_impaciente' ? 'jovem' : arqC === 'formador' ? 'feito' : 'acima';
        const relev = tipoDesvio === 'jovem' ? (['crise', 'mudanca'] as const) : tipoDesvio === 'feito' ? (['titulo', 'pressao', 'euforia'] as const) : (['fim_janela', 'lesao', 'rival', 'titulo'] as const);
        const posN = (NOME_POSICAO[n.pos as keyof typeof NOME_POSICAO] ?? n.pos).toLowerCase();
        const altTxt = tipoDesvio === 'jovem' ? `aposta num jovem (${posN})` : tipoDesvio === 'feito' ? `compra um jogador feito (${posN})` : `paga acima do máximo por um ${posN}`;
        const desvioCompra = mt.decidirUmaVez(`c${c}|${n.pos}|${n.motivo}`, fim, c, 'comprar', segunda, ctxN, relev, hash32(n.pos, n.motivo), altTxt).desvia;
        if (desvioCompra && tipoDesvio === 'jovem') { [i0, i1] = DE.jovem_idade; alvoMin -= DE.jovem_margem_nivel; alvoMax -= DE.jovem_margem_nivel; }
        if (desvioCompra && tipoDesvio === 'feito') [i0, i1] = DE.feito_idade;
        // Empréstimo (pouco orçamento, profundidade, clube pequeno): jovens de clubes grandes sem lugar no plano deles.
        // Quem luta pela permanência procura mais empréstimos (excedentes dos maiores).
        if (orc < 0.02 * s.receitaPrevista[c] || (n.motivo === 'profundidade' && rng.chance(0.4)) || ((w.reputacao[c] < 60 || this.planos.abaixoDaLiga(c)) && rng.chance(IA.prob_emprestimo))) {
          // Jovens sem lugar dos clubes grandes; ou excedentes do plano de outro clube (de reputação maior), que os empresta
          // antes de pensar em rescindir.
          const cand = this.alvos(c, g, alvoMin - 4, alvoMax, 16, PLANO_PLANTEL.excedente_emprestar_idade, segunda, rng).map((x) => x.j).filter((j) => {
            const d = st.clube[j];
            if (!serve(j, n) || naoEmpresta(w, this, j, segunda) || gosto(w, c, j, segunda) === null) return false;
            if (this.planos.excedente(d, j) || this.util?.paraEmprestar.includes(j)) return w.reputacao[d] > w.reputacao[c];
            return st.idade(j, segunda) <= EMPRESTIMOS.idade_maxima && (w.reputacao[d] >= EMPRESTIMOS.emprestador_reputacao || !!this.planos.porClube.get(d)?.emprestar.includes(j)) && w.reputacao[d] > w.reputacao[c] + 10;
          });
          // Prompt 35: entre os que servem, primeiro os do mesmo país; ao estrangeiro só vai às vezes.
          const j = cand.find((x) => w.clubes[st.clube[x]].pais === w.clubes[c].pais) ?? (cand.length && rng.chance(IA.emprestimo_fora) ? cand[0] : undefined);
          if (j !== undefined) {
            const recebidos = [...this.contratos.emprestimo.values()].filter((x) => x.dono !== c && pl.some((p) => this.contratos.emprestimo.get(p) === x)).length;
            if (recebidos < EMPRESTIMOS.max_recebidos) {
              const ne = this.abrir('emprestimo', j, c, this.diaNegocio(c, segunda, rng.int(0, 4)), 0, 0, rng);
              // Um jogador anunciado pelo utilizador pede-se com as condições do anúncio.
              if (ne) { const k = this.anuncios.get(j)?.cond, t = this.termosEmprestimo(j, segunda, rng); ne.emprestimo = k && Object.keys(k).length ? termosDe(k, t.salario) : t; }
            }
          }
          if (orc < 0.02 * s.receitaPrevista[c]) continue;
        }
        this.procurar(c, n, g, alvoMin, alvoMax, i0, i1, segunda);
        // Compra: candidatos que servem a posição, na faixa de nível e de idade da necessidade, dentro do orçamento.
        const possivel = (x: { j: number }) => serve(x.j, n) && this.cabePosicao(c, x.j) && !falhouHaPouco(this, c, x.j, segunda) && podeSair(w, this, x.j, c, segunda) && gosto(w, c, x.j, segunda) !== null;
        const cand = this.alvos(c, g, alvoMin, alvoMax, i0, i1, segunda, rng);
        // As figuras da montra à frente: são as que o clube foi ver (02/01/2027).
        const naMontra = grandeLiga(w, c) ? new Set(montra(w, segunda)) : null;
        if (naMontra) cand.sort((x, y) => (naMontra.has(y.j) ? 1 : 0) - (naMontra.has(x.j) ? 1 : 0));
        // Plano de recrutamento (18/12/2026): os do perfil planeado para a posição primeiro (ordem estável, sem sorteios).
        const prio = this.recrutamento.prioridade(c, n.pos);
        if (prio) { const dentro = (j: number) => { const a = st.idade(j, segunda); return a >= prio.idade[0] && a <= prio.idade[1] ? 1 : 0; }; cand.sort((x, y) => dentro(y.j) - dentro(x.j)); }
        let melhor = -1, mv = -Infinity, mp = 0;
        let vistos = 0;
        const avaliar = (lista: { j: number; est: number }[]) => { for (const x of lista) {
          if (vistos >= nCand) break;
          const { j, est } = x;
          if (!possivel(x)) continue;
          // Só quem se pode inscrever (25/12/2026): antes o negócio caía no registo.
          if (this.inscricaoEntrada(j, c, 'transferencia', false)) continue;
          vistos++;
          const pp = precoEsperado(w, this, j, c, segunda, this.ordem.get(j) ?? 99);
          const clau = this.contratos.clausula[j];
          const custo = Math.min(pp.preco, clau > 0 ? clau : Infinity);
          if (custo >= PRECO.caro.limiar && custo > tectoComprador(w, this, j, c, segunda, pp.valor)) continue;
          if (custo > Math.min(orcN, tectoPlantel) || custoPl + this.salarioMercado(j, c, segunda) + custo / CONTRATO.anos(st.idade(j, segunda))[1] > limitePSR) continue;
          // A estrela escolhe-se pelo nível (o custo só desempata); as outras pelo nível face ao custo.
          const v = est + (gosto(w, c, j, segunda) ?? 0) - n.nivelMin - descontoCarga(w, j, plano.jogos ?? 0) - custo / Math.max(1, orcN) * (n.estrela ? 0.5 : 3) + (this.contratos.listado[j] || this.oferecidoAgente.has(j) ? 2 : 0) + (natural(j, n) ? bNatural : 0)
            + (custo < pp.valor ? EFEITO_DD.pechincha_bonus * Math.max(0, dN('rede')) : 0) + (st.idade(j, segunda) <= EFEITO_DD.jovens_idade ? EFEITO_DD.jovens_bonus * dN('jovens') : 0) + (w.nxgn?.naLista(j) ? NXGN.interesse : 0) + (naMontra?.has(j) ? CONHECIMENTO.montra.interesse : 0) + (w.academia?.destaques.has(j) ? JUNIORES.destaques.interesse : 0);
          if (v > mv) { mv = v; melhor = j; mp = custo; }
        } };
        avaliar(cand);
        // Ninguém do nível pedido ao alcance: aposta num jovem um pouco abaixo (25/12/2026).
        const AP = PLANO_PLANTEL.alvos.aposta;
        if (melhor < 0 && n.motivo !== 'profundidade') { vistos = 0; avaliar(this.alvos(c, g, alvoMin - AP.nivel, alvoMin - 1, 17, AP.idade, segunda, rng)); }
        // Livres conhecidos que servem a necessidade: sem custo de transferência, preferidos.
        const sc = this.scouting;
        for (const j of this.amostraLivres(g, IA.amostra_livres, rng, c)) {
          if (!serve(j, n) || !this.livreConhecido(c, j, segunda) || !this.cabePosicao(c, j)) continue;
          const id = st.idade(j, segunda);
          if (id < i0 - 2 || id > i1 + 3) continue;
          const est = sc.estimarOVR(c, j, segunda).estimado;
          if (est < alvoMin - 2 || est > alvoMax) continue;
          const v = est - n.nivelMin - descontoCarga(w, j, plano.jogos ?? 0) + IA.livre_bonus + (natural(j, n) ? bNatural : 0);
          if (v > mv) { mv = v; melhor = j; mp = 0; }
        }
        if (melhor < 0) continue;
        if (st.clube[melhor] === -3) { this.abrir('livre', melhor, c, segunda + rng.int(0, 4), 0, 0, rng); continue; }
        const pp = precoEsperado(w, this, melhor, c, segunda, this.ordem.get(melhor) ?? 99);
        const clau = this.contratos.clausula[melhor];
        if (clau > 0 && clau <= pp.preco && clau <= orcN) { const nc = this.abrir('clausula', melhor, c, this.diaNegocio(c, segunda, rng.int(0, 4)), clau, clau, rng); if (nc && n.estrela) nc.estrela = true; continue; }
        // Pré-contrato: jogador nos últimos 6 meses de contrato (sem custo de transferência).
        // Um jovem da academia ainda sem contrato profissional não tem fim de contrato (01/01/2027): só sai com proposta ao clube.
        if (st.fimContrato[melhor] > 0 && (st.fimContrato[melhor] - segunda) / 30 <= CONTRATO.pre_contrato_meses && this.contratos.preContrato[melhor] < 0) { this.abrir('pre_contrato', melhor, c, segunda + rng.int(0, 4), 0, 0, rng); continue; }
        // Prompt 18: táctica de negociação (pelo estado do momento) e agressividade.
        const tac = mt.tactica(c, segunda, melhor), ef = mt.efeitoTactica(tac), agr = mt.agressividade(c);
        const oferta = Math.min(pp.preco, pp.preco * (IA.oferta_inicial[0] + rng.next() * (IA.oferta_inicial[1] - IA.oferta_inicial[0])) * ef.oferta * agr);
        // Lance máximo: +15% sobre o pedido; a estrela e o desespero (titular em falta nas últimas semanas) vão mais longe.
        const D = PLANO_PLANTEL.desespero;
        const desespero = n.motivo === 'profundidade' && n.urgencia >= PLANO_PLANTEL.urgencia.titular_em_falta && fim - segunda <= D.semanas * 7;
        // O analítico não passa do pedido; em desvio (ou "acima") vai até x × o pedido.
        const base = arqC === 'analitico' && !n.estrela && !desespero ? DE.lance_analitico : 1.15;
        const lance = (desvioCompra && tipoDesvio === 'acima' ? DE.lance_desvio : n.estrela ? E.lance_maximo : desespero ? D.lance_maximo : base) * ef.lance * agr;
        const nt = this.abrir('transferencia', melhor, c, this.diaNegocio(c, segunda, rng.int(0, 4)), oferta, Math.min(desvioCompra && tipoDesvio === 'acima' ? Math.max(orcN, Math.min(pagavel, mp * lance)) : orcN, mp * lance), rng);
        if (nt) { nt.tactica = tac; nt.rondas.push({ dia: nt.dia, texto: `táctica do ${w.clubes[c].nome}: ${NOME_TACTICA[tac]}` }); }
        if (nt && n.estrela) nt.estrela = true;
        if (nt) nt.porque = `${ddc ? `DD ${ddc.nome}` : 'direcção'}: ${n.texto}`;
      }
    }
    this.scouting.vez(-1);
  }

  /** Grande golpe do Verão (29/12/2026, PRECO.caro.golpe): um clube rico que gasta em estrelas vai a uma das mais valiosas do mundo. Só
   *  com dinheiro, dentro do limite do plantel, e se ela melhorar mesmo o onze. Sorteio próprio (não mexe nos outros negócios). */
  private grandeGolpe(c: number, segunda: number, plano: PlanoClube, pl: number[]) {
    const w = this.w, st = w.jogadores!, e = w.economia!, s = e.clubes, K = PRECO.caro, G = K.golpe, R = s.receitaPrevista[c];
    const mes = new Date(segunda * 864e5).getUTCMonth(), ano = new Date(segunda * 864e5).getUTCFullYear();
    if (c === this.util?.clube || mes < 5 || mes > 7 || R < K.grande.receita || saudePlano(e, c) > 0 || this.margemRestricaoFfp(c) !== null) return;
    if (!K.arquetipos.includes(e.ia?.arquetipo[c] ?? '') && R < K.grande.receita_topo) return;
    const rng = Rng.de(w.semente, 'golpe', w.clubes[c].id, ano);
    if (!rng.chance(G.chance)) return;
    const caros = this.registo.filter((r) => r.fee >= K.limiar && r.dia > segunda - 330);
    if (caros.length >= G.max_epoca || caros.some((r) => r.para === c)) return;
    if (this.negocios.some((n) => n.comprador === c && n.golpe && n.estado !== 'falhou' && n.estado !== 'concluido')) return;
    const pagavel = Math.max(0, Math.max(0, s.caixa[c] - (IA.reserva_meses / 12) * e.despesaAnual(c)) + folgaFinanciamento(e, c) - reservaDefice(e, c)), PC = this.poderCompra(c);
    const max = Math.min(G.negocio * R, pagavel, PC.tecto * R - (this.gastoJanela.get(c) ?? 0));
    if (max < K.limiar) return;
    const dn = e.donos[c], limitePSR = (IA.psr.custo_plantel_max + (dn ? IA.psr.bonus_dono[dn.tipo] ?? 0 : 0)) * R, custoPl = this.custoPlantel(c, segunda);
    // O titular mais fraco de cada posição natural.
    const titular = new Map<number, number>();
    for (const j of pl) if (plano.lugar.get(j)?.titular) titular.set(st.posNat[j], Math.min(titular.get(st.posNat[j]) ?? 99, st.ovrNat(j)));
    let melhor = -1, mv = 0, mp = 0;
    for (let j = 0; j < st.n; j++) {
      const t = titular.get(st.posNat[j]), v = st.clube[j];
      if (t === undefined || v < 0 || v === c || w.liga[v] < 0 || estatutoClube(w, v) > estatutoClube(w, c) + G.acima || st.ovrNat(j) < t + G.melhoria || st.idade(j, segunda) > 29 || !elegivel(w, c, j) || this.contratos.emprestimo.has(j)) continue;
      const valor = valorMercado(w, j, segunda, e.inflacao);
      if (valor < K.valor_min * (1 + K.folga) || v === this.util?.clube || falhouHaPouco(this, c, j, segunda) || !podeSair(w, this, j, c, segunda)) continue;
      const preco = precoEsperado(w, this, j, c, segunda, this.ordem.get(j) ?? 99).preco;
      if (preco > max || preco > tectoComprador(w, this, j, c, segunda, valor) || this.inscricaoEntrada(j, c, 'transferencia', false)) continue;
      if (custoPl + this.salarioMercado(j, c, segunda) + preco / CONTRATO.anos(st.idade(j, segunda))[1] > limitePSR) continue;
      const x = st.ovrNat(j) - t + rng.next() * 6;
      if (x > mv) { mv = x; melhor = j; mp = preco; }
    }
    if (melhor < 0) return;
    const n = this.abrir('transferencia', melhor, c, this.diaNegocio(c, segunda, rng.int(0, 4)), mp * IA.oferta_inicial[1], Math.min(max, mp * 1.15), rng);
    if (!n) return;
    n.golpe = true; n.estrela = true;
    n.porque = `direcção: quer ${st.nomes[melhor]} como a grande contratação do Verão`;
  }

  /** Há lugar para mais um jogador da posição natural de j? (25/12/2026: nem reforços nem excedentes a mais no mesmo sítio;
   *  contam os negócios já em curso.) */
  private cabePosicao(c: number, j: number): boolean {
    const st = this.w.jogadores!, p = st.posNat[j];
    let n = 0;
    for (const x of this.w.plantel[c] ?? []) if (st.posNat[x] === p && st.clube[x] === c) n++;
    if (n < PLANO_PLANTEL.max_mesma_posicao - 2) return true;
    for (const x of negociosDoComprador(this, c)) if (x.estado !== 'falhou' && x.estado !== 'concluido' && st.posNat[x.jogador] === p) n++;
    return n < PLANO_PLANTEL.max_mesma_posicao;
  }

  /** Poder de compra do clube pela sua receita (escalões em IA_MERCADO.poder_compra): o clube, não a liga. */
  poderCompra(c: number) {
    const r = this.w.economia?.clubes.receitaPrevista[c] ?? 0;
    return IA.poder_compra.find((x) => r >= x.receita) ?? IA.poder_compra[IA.poder_compra.length - 1];
  }

  /** Custo do plantel tipo PSR: salários + amortização anual das transferências pagas (preço ÷ anos do contrato). */
  custoPlantel(c: number, dia: number): number {
    const k = this.contratos;
    let a = 0;
    for (const j of this.plantel(c)) if (k.amortAte[j] > dia) a += k.amortAnual[j];
    return (this.w.economia?.clubes.folha[c] ?? 0) + a;
  }

  /** Termos de um empréstimo: fracção do salário paga por quem recebe, opção e obrigação de compra (sorteadas). */
  private termosEmprestimo(j: number, dia: number, rng: Rng) {
    const semOpcao = eJoia(this.w, this, j, dia);
    const t = { salario: EMPRESTIMOS.salario_receptor[0] + rng.next() * (EMPRESTIMOS.salario_receptor[1] - EMPRESTIMOS.salario_receptor[0]), opcao: rng.chance(EMPRESTIMOS.prob_opcao) ? Math.round(valorMercado(this.w, j, dia, this.w.economia!.inflacao) * EMPRESTIMOS.opcao_multiplo) : 0, obrigacao: rng.chance(EMPRESTIMOS.prob_obrigacao) };
    const st = this.w.jogadores!, dono = st.clube[j];
    if (semOpcao) { t.opcao = 0; t.obrigacao = false; }
    if (dono >= 0 && EMPRESTIMOS.sem_opcao_jovens.includes(this.w.economia?.ia?.arquetipo[dono] ?? '') && st.idade(j, dia) <= EMPRESTIMOS.idade_maxima) { t.opcao = 0; t.obrigacao = false; }
    return t;
  }

  /** Quem tem jovens sem lugar no plano (a emprestar) anuncia-os (Prompt 35): na janela, um por semana segue para o clube
   *  interessado onde melhor encaixa (src/mercado/listados.ts, a mesma regra dos listados do utilizador). */
  private colocarEmprestimos(segunda: number, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!, P = PLANO_PLANTEL, NP = POS_NOMES.length;
    const emJogo: number[] = [];
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && e.controlador(c).tipo !== 'utilizador') emJogo.push(c);
    const cedidos = new Map<number, number>(), recebidos = new Map<number, number>();
    for (const [j, x] of this.contratos.emprestimo) { cedidos.set(x.dono, (cedidos.get(x.dono) ?? 0) + 1); recebidos.set(st.clube[j], (recebidos.get(st.clube[j]) ?? 0) + 1); }
    // 18/12/2026: os pedidos de empréstimo em curso também contam para o limite de recebidos (antes, vários clubes
    // ofereciam ao mesmo destino na mesma semana e ele ficava com 7 de uma vez).
    for (const n of this.negocios) if (n.tipo === 'emprestimo' && n.estado !== 'falhou' && n.estado !== 'concluido') recebidos.set(n.comprador, (recebidos.get(n.comprador) ?? 0) + 1);
    const ritmo = this.ritmoInverno(segunda);
    for (const [c, plano] of this.planos.porClube) {
      // Os jovens a emprestar e os excedentes novos (até x anos).
      const lista = [...plano.emprestar, ...plano.excedentes.filter((x) => !x.motivo.startsWith('não encaixa') && st.idade(x.j, segunda) <= P.colocar_idade_excedente).map((x) => x.j)];
      // Prompt 18: jovens com défice de minutos persistente (sem lugar de titular) também procuram empréstimo.
      // Nos grandes, também os sub-21 de potencial sem lugar de titular que esperam poucos minutos.
      const grandeC = w.reputacao[c] >= MIN.grande_reputacao;
      for (const x of this.plantel(c)) {
        if (lista.includes(x) || plano.lugar.get(x)?.titular || x >= this.minutos.cap) continue;
        const idade = st.idade(x, segunda);
        if ((this.minutos.defice[x] >= MIN.defice_pede_saida && idade <= 23) || (grandeC && idade <= P.jovem_emprestar && st.pot[x] >= st.ovrNat(x) + 5 && this.minutos.expectativa[x] < MIN.emprestar_expectativa
          && (!plano.lugar.has(x) || hash32('emprestar-prof', w.semente, st.ids[x], new Date(segunda * 864e5).getUTCFullYear()) / 4294967296 < MIN.emprestar_profundidade))) lista.push(x);
      }
      if (!lista.length || e.controlador(c).tipo === 'utilizador' || !this.diasDeJanela(c, segunda)) continue;
      if ((cedidos.get(c) ?? 0) >= EMPRESTIMOS.max_cedidos || !rng.chance(P.colocar_prob * ritmo)) continue;
      // Prompt 35: listar é anunciar; quem se interessa vem do nível e da posição dele, e não de clubes ao acaso.
      let novas = L35.ia_por_semana;
      for (const j of lista) {
        if (st.clube[j] !== c || this.contratos.emprestimo.has(j) || naoEmpresta(w, this, j, segunda) || this.ficaJanela.has(j) || negociosDoJogador(this, j).length) continue;
        const paga = Math.round(100 * (EMPRESTIMOS.salario_receptor[0] + (hash32('salario-emp', w.semente, st.ids[j], w.epoca) / 4294967296) * (EMPRESTIMOS.salario_receptor[1] - EMPRESTIMOS.salario_receptor[0]))) / 100, cond = { salario: 1 - paga };
        const tinha = this.procuraIA.get(j);
        const melhor = melhorInteressado(this, j, 'emprestimo', cond, segunda + 6, segunda, novas > 0, (d) => this.cabePosicao(d, j) && (recebidos.get(d) ?? 0) < MAX_RECEBIDOS && !!this.diasDeJanela(d, segunda) && !falhouHaPouco(this, d, j, segunda) && avaliar(this, j, d, 'emprestimo', cond, segunda).ok);
        if (this.procuraIA.get(j) !== tinha) novas--;
        if (melhor < 0) continue;
        // Prompt 18: em vez de emprestar, fica (titular lesionado no grupo dele, treinador novo que quer vê-lo).
        const mt = e.ia.mente, ctx = mt.contextos(c, segunda), g = this.grupo(j);
        if (this.plantel(c).some((x) => x !== j && this.grupo(x) === g && st.indisponivelAte[x] > segunda + CTX.lesao_dias && plano.lugar.get(x)?.titular)) ctx.lesao = 1;
        if (mt.decidirUmaVez(`e${j}|${c}`, this.fimJanela(c, segunda), c, 'emprestar', segunda, ctx, ['lesao', 'mudanca', 'titulo'], j, `fica com ${st.nomes[j]} em vez de o emprestar`).desvia) { this.ficaJanela.add(j); continue; }
        this.scouting.conhecer(melhor, j, CONHECIMENTO.ganho_proposta, segunda);
        const ne = this.abrir('emprestimo', j, melhor, this.diaNegocio(melhor, segunda, rng.int(0, 4)), 0, 0, rng);
        if (ne) { ne.emprestimo = { ...this.termosEmprestimo(j, segunda, rng), salario: paga }; recebidos.set(melhor, (recebidos.get(melhor) ?? 0) + 1); }
        break;
      }
    }
  }

  /** Em Janeiro fazem-se menos negócios destes do que no Verão. */
  private ritmoInverno(segunda: number) { const mes = new Date((segunda + 3) * 864e5).getUTCMonth(); return mes === 11 || mes <= 1 ? PLANO_PLANTEL.ritmo_inverno : 1; }

  /** Quem tem excedentes ou jogadores que pediram para sair oferece-os (25/12/2026): cada semana de janela, até
   *  `por_semana` por clube da IA, a quem se interessou pelo anúncio (Prompt 35) e os pode inscrever e pagar. */
  private oferecerExcedentes(segunda: number, rng: Rng) {
    const w = this.w, st = w.jogadores!, e = w.economia!, P = PLANO_PLANTEL, O = P.oferecer;
    const emJogo: number[] = [];
    for (let c = 0; c < w.clubes.length; c++) if (w.liga[c] >= 0 && e.controlador(c).tipo !== 'utilizador') emJogo.push(c);
    // Quem pode receber alguém hoje (janela, saúde, lugar no plantel): igual para todos os jogadores oferecidos.
    const recebe = new Uint8Array(w.clubes.length);
    for (const d of emJogo) {
      if (e.clubes.saude[d] >= 2 || !this.diasDeJanela(d, segunda)) continue;
      const plano = this.planos.porClube.get(d);
      if (plano && (this.plantel(d).length < P.plantel_max || plano.necessidades.some((n) => n.motivo === 'profundidade'))) recebe[d] = 1;
    }
    const ocupado = new Set(this.negocios.filter((n) => n.estado !== 'falhou' && n.estado !== 'concluido').map((n) => n.jogador));
    const ritmo = O.prob * this.ritmoInverno(segunda);
    for (const c of emJogo) {
      // Prompt 37: quem tem o dinheiro a acabar mexe-se todas as semanas e mostra mais jogadores.
      const grave = aperto(e, c) === 2, sorte = rng.chance(ritmo);
      if (!this.diasDeJanela(c, segunda) || (!sorte && !grave)) continue;
      // O clube-vendedor mostra também os jovens com futuro que pôs à venda (nos outros, os novos a mais emprestam-se).
      const VM = PRECO.vendedor_montra, montra = e.ia?.arquetipo[c] === 'vendedor' ? (j: number) => st.idade(j, segunda) < VM.idade + 1 && st.pot[j] >= st.ovrNat(j) + VM.margem : () => false;
      const lista = this.plantel(c).filter((j) => this.contratos.listado[j] > 0 && !ocupado.has(j) && !this.contratos.emprestimo.has(j) && (this.contratos.listado[j] === 2 || st.idade(j, segunda) > P.colocar_idade_excedente || montra(j)));
      let novas = L35.ia_por_semana * (grave ? APERTO37.oferecer : 1), feitos = 0;
      while (feitos < O.por_semana * (grave ? APERTO37.oferecer : 1) && lista.length) {
        const j = lista.splice(rng.int(0, lista.length - 1), 1)[0], ordem = this.ordem.get(j) ?? 99;
        if (!podeSair(w, this, j, -1, segunda)) continue; // o próprio clube não o pode largar agora
        const tinha = this.procuraIA.get(j);
        let preco = 0;
        const melhor = melhorInteressado(this, j, 'venda', {}, segunda + 6, segunda, novas > 0, (d) => {
          if (!recebe[d] || !this.cabePosicao(d, j) || falhouHaPouco(this, d, j, segunda) || !podeSair(w, this, j, d, segunda)) return false;
          const a = avaliar(this, j, d, 'venda', {}, segunda);
          if (!a.ok) return false;
          preco = precoEsperado(w, this, j, d, segunda, ordem).preco;
          return preco <= a.disposto;
        });
        if (this.procuraIA.get(j) !== tinha) novas--;
        if (melhor < 0) continue;
        this.scouting.conhecer(melhor, j, CONHECIMENTO.ganho_proposta, segunda);
        const n = this.abrir('transferencia', j, melhor, this.diaNegocio(melhor, segunda, rng.int(0, 4)), Math.round((preco * O.preco) / 1e4) * 1e4, Math.round((preco * 1.05) / 1e4) * 1e4, rng);
        feitos++;
        if (n) n.porque = `oferecido pelo ${w.clubes[c].nome}`;
      }
    }
  }

  // ---------------------------------------------------------------- fim de época (chamado na passagem, antes da reposição de jovens)

  /** Fim de um empréstimo: opção/obrigação de compra ou regresso ao dono (se o contrato também acabou, fica livre).
   *  Obrigação de compra (19/12/2026): o valor foi fixado na negociação; a compra faz-se quando abre a janela seguinte ao
   *  fim do empréstimo (já, se estiver aberta). Até lá o jogador fica no clube que o recebeu, nas mesmas condições. */
  private acabarEmprestimo(j: number, c: number, em: Emprestimo, dia: number, limite: number) {
    const w = this.w, st = w.jogadores!, k = this.contratos;
    if (em.opcao > 0 && em.obrigacao) {
      if (this.janelaAberta(c, dia)) { this.cumprirObrigacao(j, c, em, dia); return; }
      if (!em.aguardaObrigacao) {
        em.aguardaObrigacao = true;
        // O contrato com o dono não acaba antes de a compra se fazer.
        const abre = this.proximaAbertura(c, dia);
        if (st.fimContrato[j] < abre) st.fimContrato[j] = abre;
        if (this.util && (c === this.util.clube || em.dono === this.util.clube)) this.util.avisar(dia, `Acabou o empréstimo de ${st.nomes[j]} ao ${w.clubes[c].nome}: a obrigação de compra (${M(em.opcao)}) cumpre-se quando abrir a janela de transferências (${data(abre)}).`);
      }
      return;
    }
    const rng = Rng.de(w.semente, 'fim-emprestimo', st.ids[j], dia);
    // 31/12/2026: no clube do utilizador é ele que decide a opção (antes do fim); sem a exercer, o jogador volta ao dono.
    const doUtil = !!this.util && c === this.util.clube;
    if (doUtil) this.util!.fimDaOpcao(j, em, dia);
    if (!doUtil && em.opcao > 0 && st.ovrNat(j) >= 50 && rng.chance(0.4) && !proibicaoContratar(w.economia, c) && w.economia!.clubes.caixa[c] > em.opcao) {
      this.comprarEmprestado(j, c, em, dia, 'exerce a opção', rng);
    } else {
      k.emprestimo.delete(j);
      this.mover(j, c, em.dono, dia);
      // Volta ao clube dono; se o contrato também acabou, fica livre.
      if (st.fimContrato[j] > 0 && st.fimContrato[j] <= limite) this.expirar(j, em.dono, dia);
      this.recalcularFolha(em.dono);
    }
  }

  /** Compra do emprestado pelo valor acordado no empréstimo. `acordo`: contrato que o utilizador negociou com o jogador. */
  comprarEmprestado(j: number, c: number, em: Emprestimo, dia: number, accao: string, rng: Rng, acordo?: { termos: TermosUtilizador; salario: number; estatuto: Negocio['estatuto'] }): Negocio {
    const w = this.w, st = w.jogadores!;
    const n: Negocio = { id: ++this.seq, tipo: 'transferencia', jogador: j, vendedor: em.dono, comprador: c, estado: 'registo', oferta: em.opcao, pedido: em.opcao, maximo: em.opcao, salario: st.salario[j], estatuto: 'rotacao', dia, inicio: dia, rondas: [{ dia, texto: `${w.clubes[c].nome} ${accao} de compra (${M(em.opcao)})` }] };
    if (em.vendaFutura) n.direitosPlano = { vendaFutura: em.vendaFutura / 100, recompra: 0, anosRecompra: 0 };
    if (acordo) { n.util = acordo.termos; n.salario = acordo.salario; n.estatuto = acordo.estatuto; }
    this.contratos.emprestimo.delete(j);
    st.clube[j] = em.dono; w.plantel[c] = w.plantel[c].filter((x) => x !== j); w.plantel[em.dono].push(j);
    // Com recompra de outro clube, o titular é notificado (o negócio espera na fila); senão conclui já.
    if (this.notificarRecompra(n, 'concluir')) this.negocios.push(n);
    else {
      // Já cá jogava: mantém o entrosamento e o tempo de casa.
      const ent = st.entrosamento[j], ch = this.contratos.chegada[j];
      this.concluir(n, rng);
      if (st.clube[j] === c) { st.entrosamento[j] = ent; this.contratos.chegada[j] = ch; }
    }
    return n;
  }

  /** A obrigação de compra cumpre-se sempre (é contratual): sem olhar ao caixa nem à proibição de contratar. */
  private cumprirObrigacao(j: number, c: number, em: Emprestimo, dia: number) {
    const w = this.w, st = w.jogadores!;
    const avisa = this.util && (c === this.util.clube || em.dono === this.util.clube);
    this.comprarEmprestado(j, c, em, dia, 'cumpre a obrigação', Rng.de(w.semente, 'obrigacao', st.ids[j], dia));
    if (avisa) this.util!.avisar(dia, `Abriu a janela: o ${w.clubes[c].nome} cumpriu a obrigação de compra de ${st.nomes[j]} (${M(em.opcao)}).`);
    // 31/12/2026: a compra é contratual, o contrato com o jogador não: o utilizador negoceia-o a seguir.
    if (this.util && c === this.util.clube && st.clube[j] === c) this.util.contratoDepoisDaCompra(j, em.dono, dia);
  }

  /** Obrigações de compra à espera da janela (corre todos os dias): cumprem-se no dia em que a janela do comprador abre. */
  private obrigacoesPendentes(dia: number) {
    const st = this.w.jogadores!;
    for (const [j, em] of [...this.contratos.emprestimo]) {
      if (!em.aguardaObrigacao) continue;
      const c = st.clube[j];
      if (c < 0) { this.contratos.emprestimo.delete(j); continue; }
      if (this.janelaAberta(c, dia)) this.cumprirObrigacao(j, c, em, dia);
    }
  }

  /** Primeiro dia (a partir de `dia`) com a janela do clube aberta. */
  proximaAbertura(c: number, dia: number): number {
    let d = dia;
    while (!this.janelaAberta(c, d) && d - dia < 400) d++;
    return d;
  }

  /** Lesão grave de um emprestado (17/12/2026): a IA que o recebeu pode devolvê-lo ao dono; com o utilizador, fica o aviso
   *  e o botão «Devolver» (comando devolverEmprestado). Avalia-se uma vez por lesão. */
  private devolucoesPorLesao(segunda: number) {
    const w = this.w, st = w.jogadores!;
    for (const [j, em] of [...this.contratos.emprestimo]) {
      const c = st.clube[j];
      if (c < 0 || em.aguardaObrigacao || em.lesaoVista === st.indisponivelAte[j] || !lesaoGrave(w, j, segunda)) continue;
      em.lesaoVista = st.indisponivelAte[j];
      const dias = st.indisponivelAte[j] - segunda;
      if (this.util && c === this.util.clube) { this.util.avisar(segunda, `${st.nomes[j]} (emprestado pelo ${w.clubes[em.dono].nome}) vai parar ${dias} dias: podes devolvê-lo ao clube dono.`); continue; }
      if (!Rng.de(w.semente, 'devolve-lesao', st.ids[j], segunda).chance(EMPRESTIMOS.devolucao_lesao_prob_ia)) continue;
      this.devolverEmprestado(j, segunda);
      if (this.util && em.dono === this.util.clube) this.util.avisar(segunda, `O ${w.clubes[c].nome} devolveu ${st.nomes[j]}: lesão grave (${dias} dias de paragem).`);
    }
  }

  /** Devolve um emprestado ao dono antes do fim (lesão grave): sem cláusula de compra. */
  devolverEmprestado(j: number, dia: number) {
    const k = this.contratos, em = k.emprestimo.get(j), c = this.w.jogadores!.clube[j];
    if (!em || c < 0) throw new Error('O jogador não está emprestado.');
    if (em.aguardaObrigacao) throw new Error('O empréstimo já acabou: a obrigação de compra cumpre-se quando abrir a janela.');
    k.emprestimo.delete(j);
    this.mover(j, c, em.dono, dia);
    // Contrato a acabar (janela do fim de contratos): fica livre em vez de voltar sem contrato.
    const f = this.w.jogadores!.fimContrato[j];
    if (f > 0 && f <= dia + 45) this.expirar(j, em.dono, dia);
    this.recalcularFolha(c); this.recalcularFolha(em.dono);
  }

  /** Empréstimos que acabam a meio da época (duração negociada, 17/12/2026): devolvem-se na semana em que acabam. */
  private emprestimosAMeio(segunda: number) {
    const w = this.w;
    for (const [j, em] of [...this.contratos.emprestimo]) {
      const c = w.jogadores!.clube[j];
      // Com a janela do fim de contratos (+45 dias): quem volta depois do fecho de época do dono com o contrato a acabar fica livre.
      if (em.aguardaObrigacao) continue;
      if (em.ate <= segunda && c >= 0 && emprestimoAMeio(w, c, em.ate)) this.acabarEmprestimo(j, c, em, segunda, segunda + 45);
      // Rede de segurança (19/12/2026): um empréstimo que já acabou há mais de uma semana e que a passagem de época não
      // fechou (outro calendário, acordo concluído tarde) acaba agora: o jogador volta ao dono.
      else if (em.ate < segunda - 7 && c >= 0) this.acabarEmprestimo(j, c, em, segunda, segunda + 45);
    }
  }

  /** Contrato que acaba: segue para o clube do pré-contrato ou fica livre. */
  expirar(j: number, c: number, dia: number) {
    const w = this.w, st = w.jogadores!, k = this.contratos, pre = k.preContrato[j];
    w.academia?.sair(j);
    w.plantel[c] = w.plantel[c].filter((x) => x !== j);
    if (pre >= 0 && pre !== c) {
      const n: Negocio = { id: ++this.seq, tipo: 'livre', jogador: j, vendedor: -1, comprador: pre, estado: 'registo', oferta: 0, pedido: 0, maximo: 0, salario: k.salarioPreContrato.get(j) ?? st.salario[j], estatuto: 'rotacao', dia, inicio: dia, rondas: [{ dia, texto: `${st.nomes[j]} chega ao ${w.clubes[pre].nome} com o pré-contrato` }] };
      const termos = this.termosPreContrato.get(j);
      if (termos) { n.util = termos; this.termosPreContrato.delete(j); }
      st.clube[j] = -3;
      this.concluir(n, Rng.de(w.semente, 'pre', st.ids[j]));
    } else {
      this.tornarLivre(j, dia);
      this.estat.expirados++;
    }
  }

  /** A IA assina pré-contratos com quem está nos últimos meses de contrato, também com a janela fechada (01/01/2027): antes só o
   *  fazia em Janeiro e quase todos acabavam livres. Jovens da academia e emprestados ficam de fora. Sorteios próprios. */
  private preContratosIA(segunda: number) {
    const w = this.w, st = w.jogadores!, e = w.economia!, k = this.contratos, P = IA.pre_contrato, N_POS = POS_NOMES.length;
    const porPos = new Map<number, number[]>(), assinados = new Map<number, number>();
    const activo = (n: Negocio) => n.estado !== 'concluido' && n.estado !== 'falhou';
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      for (const j of this.plantel(c)) {
        const fim = st.fimContrato[j];
        if (!(fim > segunda) || (fim - segunda) / 30 > CONTRATO.pre_contrato_meses || k.emprestimo.has(j) || w.academia?.escalao[j]) continue;
        const pre = k.preContrato[j];
        if (pre >= 0) { assinados.set(pre, (assinados.get(pre) ?? 0) + 1); continue; }
        if (negociosDoJogador(this, j).some(activo)) continue;
        for (let p = 0; p < N_POS; p++) if (st.fam[j * N_POS + p] >= FAMILIARIDADE.natural) { const l = porPos.get(p); if (l) l.push(j); else porPos.set(p, [j]); }
      }
    }
    if (!porPos.size) return;
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || e.controlador(c).tipo === 'utilizador') continue;
      const rng = Rng.de(w.semente, 'pre-contrato-ia', c, segunda);
      if (!rng.chance(P.chance)) continue;
      const aCaminho = (assinados.get(c) ?? 0) + negociosDoComprador(this, c).filter((n) => activo(n) && n.tipo === 'pre_contrato').length;
      if (aCaminho >= P.maximo) continue;
      const R = e.clubes.receitaPrevista[c], dn = e.donos[c], limite = (IA.psr.custo_plantel_max + (dn ? IA.psr.bonus_dono[dn.tipo] ?? 0 : 0)) * R, custo = this.custoPlantel(c, segunda);
      for (const n of this.planos.obter(c, segunda).necessidades) {
        let melhor = -1, mv = -Infinity;
        for (const j of porPos.get(IDX_POS[n.pos]) ?? []) {
          const id = st.idade(j, segunda);
          if (st.clube[j] === c || id < n.idade[0] - P.idade_folga || id > n.idade[1] + P.idade_folga || Math.abs(st.ovrNat(j) - n.nivelMin) > P.corte) continue;
          const est = this.scouting.estimarOVR(c, j, segunda).estimado;
          if (est < n.nivelMin - P.abaixo || est > n.nivelMin + P.acima || est <= mv || !elegivel(w, c, j) || falhouHaPouco(this, c, j, segunda) || gosto(w, c, j, segunda) === null || saoRivais(w, st.clube[j], c)) continue;
          if (custo + this.salarioMercado(j, c, segunda) > limite) continue;
          mv = est; melhor = j;
        }
        if (melhor < 0) continue;
        this.abrir('pre_contrato', melhor, c, segunda + rng.int(0, 4), 0, 0, rng);
        break;
      }
    }
  }

  /** Pré-contratos cujo contrato já acabou e que a passagem de época não apanhou (clube fora das ligas em jogo, contrato que
   *  acaba a meio da época): o jogador muda-se já (31/12/2026). */
  private preContratosVencidos(dia: number) {
    const st = this.w.jogadores!, k = this.contratos;
    for (const j of [...k.salarioPreContrato.keys()].sort((a, b) => a - b)) {
      const c = st.clube[j], pre = k.preContrato[j];
      if (!(pre >= 0) || c < 0 || c === pre || !(st.fimContrato[j] > 0)) { k.salarioPreContrato.delete(j); this.termosPreContrato.delete(j); if (pre >= 0) k.preContrato[j] = -1; continue; }
      if (st.fimContrato[j] >= dia || k.emprestimo.has(j)) continue;
      this.expirar(j, c, dia);
      this.recalcularFolha(c);
    }
  }

  fimDeContratos(t: Temporada, dia: number) {
    const w = this.w, st = w.jogadores!, k = this.contratos;
    const limite = dia + 45;
    const clubes = t.pacotes.flatMap((p) => p.ligas).flatMap((li) => w.ligas[li].clubes);
    for (const c of clubes) {
      for (const j of this.plantel(c)) {
        // Empréstimos que acabam: opção/obrigação de compra ou regresso.
        const em = k.emprestimo.get(j);
        if (em && em.ate <= limite) {
          this.acabarEmprestimo(j, c, em, dia, limite);
          continue;
        }
        // O empréstimo continua: as estatísticas da época acabaram de zerar (relatório do adjunto).
        if (em) em.base = [0, 0, 0, 0, 0];
        // Sem contrato ainda (gerados que entram do exterior, juniores promovidos): a economia dá-lhes o primeiro contrato.
        if (st.fimContrato[j] > limite || st.fimContrato[j] === 0) continue;
        this.expirar(j, c, dia);
      }
      // As cláusulas descem com o tempo.
      for (const j of this.plantel(c)) if (k.clausula[j] > 0) k.clausula[j] = Math.max(valorMercado(w, j, dia, w.economia!.inflacao) * 1.2, k.clausula[j] * (1 - CL.desce_por_ano));
      this.recalcularFolha(c);
    }
    // Livres muito velhos deixam o futebol.
    // E os que passam mais de N dias sem clube também (Bloco C: os juniores libertados enchiam a lista).
    for (const g of GRUPOS) this.livres.set(g, this.livres.get(g)!.filter((j) => { if (st.idade(j, dia) >= 36 || dia - this.contratos.livreDesde[j] > IA.livre_dias_maximo) { st.clube[j] = -2; this.contratos.salarioAnterior.delete(j); if (st.idade(j, dia) >= 30) exJogador(w, st, j, -1, dia); return false; } return true; }));
    void VALOR;
  }

  bytes(): number {
    return this.contratos.bytes() + this.direitos.bytes() + this.parcelas.length * 40 + [...this.livres.values()].reduce((a, b) => a + b.length * 8, 0);
  }
}
