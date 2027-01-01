// Mundo das selecções (pedido do utilizador, 15/12/2026): janelas FIFA, convocatórias, competições internacionais
// (Liga das Nações, qualificações, Europeu, Copa América, CAN, Taça Asiática, Gold Cup, Mundial), jogos simulados
// (Poisson pela força do onze e do seleccionador), estatísticas dos jogadores e seleccionadores vivos.
// Puro e determinístico (sementes próprias): não gasta números aleatórios de outros módulos.
import { aplicarEstiloReal } from '../engine/arranqueReal.ts';
import { entrarNaSelecao, jogoDosSeleccionadores, sairDaSelecao, tituloDoSeleccionador } from '../coaches/registo.ts';
import { fecharJogoSelecao } from '../players/carreira.ts';
import { aplicarJogo, consolidar, diasDescanso, marcarViagem } from '../match/carga.ts';
import { diaDeViagem, idaEVolta } from '../viagens/clubes.ts';
import { RITMO } from '../config/cargaFisica.ts';
import { SEDES_TORNEIOS, SEDE_CANDIDATAS } from '../config/viagens.ts';
import { Rng } from '../core/rng.ts';
import { comTecto } from '../coaches/assedio.ts';
import { baseDias } from '../engine/calendar/datas.ts';
import { rondasBerger } from '../engine/competitions/roundRobin.ts';
import { SELECOES_NACIONAIS, CONVOCATORIA as CV } from '../config/selecoesNacionais.ts';
import { comPrestigioSeleccao, reputacaoDoCa } from '../coaches/ovr.ts';
import { ficharEstimado, ficharReal, sincTreinador } from '../staff/ligacao.ts';
import { reverSeleccionador, revisaoFim } from '../staff/revisao.ts';
import { fichasFm } from '../fm27/fichasStaff.ts';
import { EVOLUCAO_PESSOAS } from '../config/evolucaoPessoas.ts';
import { limitar, novaReputacao } from '../pessoas/evolucaoPessoas.ts';
import { NIVEL_REAL_TREINADOR } from '../config/treinadores.ts';
import { JANELAS_FIFA, TORNEIO_VERAO, CONFEDERACAO, SUSPENSAS, CICLO, COMPETICOES_SELECOES as COMP, JOGO_SELECOES as J, PREMIOS_SELECOES as PS, SELECCIONADORES as SC } from '../config/competicoesSelecoes.ts';
import { PONTUACAO, CALENDARIO_PREMIOS } from '../config/premios.ts';
import { seleccionadoresFm27 } from '../players/selecoesNacionais.ts';
import { IDX_POS, POSICOES } from '../config/papeis.ts';
import { gerarTreinador } from '../coaches/gerador.ts';
import { nomePessoa } from '../players/nomesPessoas.ts';
import type { Treinador } from '../coaches/store.ts';
import { diaInicioMundo, type World } from '../engine/world.ts';

const DIA_MS = 864e5;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const mediaT = (t: Treinador) => (t.atributos.tactica + t.atributos.motivacao + t.atributos.desenvolvimento + t.atributos.gestao + t.atributos.disciplina) / 5;
const anoDe = (d: number) => new Date(d * DIA_MS).getUTCFullYear();

const SELECCOES_VERAO = [...new Set(Object.values(CICLO.verao).flat())];

/** Golo: marcador e assistente (índices; -1 = sem jogador no mundo / sem assistência) e a equipa. */
export interface GoloSel { j: number; a: number; eq: string }
export interface JogoSel {
  dia: number; comp: string; fase: string; casa: string; fora: string; neutro: boolean;
  gc?: number; gf?: number;
  /** Vencedor nos penáltis (eliminatória empatada no fim). */
  pen?: string;
  golos?: GoloSel[];
  /** Fechado na carreira dos jogadores (contado uma vez). */
  fechado?: 1;
}
export interface GrupoSel { nome: string; equipas: string[]; jogos: JogoSel[] }
export interface LinhaTabelaSel { eq: string; j: number; v: number; e: number; d: number; gm: number; gs: number; pts: number }
export interface CompSel {
  id: string; tipo: string; nome: string; epoca: number;
  grupos: GrupoSel[];
  ko: { ronda: string; jogos: JogoSel[] }[];
  /** Jogos soltos (amigáveis). */
  soltos: JogoSel[];
  /** Fase atingida por cada participante (grupos, quartos, ..., vencedor; apurado / eliminado nas qualificações). */
  fase: Record<string, string>;
  vencedor?: string;
  apurados?: string[];
  /** País onde se joga em campo neutro (Prompt 32: viagens). */
  sede?: string;
  /** Vagas por confederação (qualificações). */
  vagas?: Record<string, number>;
  /** Eliminatórias por jogar (dias de cada ronda: 2 dias = ida e volta) e o dia do sorteio da próxima. */
  rondas?: number[][];
  passo?: number;
  /** Equipas da Liga A (Liga das Nações: as que vão aos quartos). */
  ligaA?: string[];
  inicio: number; fim: number;
  terminada: boolean;
  jogosJog: Map<number, number>;
  marcadores: Map<number, number>;
}
export interface EstatSel { jogos: number; min: number; golos: number; assist: number; notas: number }
export interface Janela { id: string; nome: string; ini: number; fim: number; jogos: number[]; torneio?: string }
/** Convocatória de uma janela (todas as selecções) ou dos torneios de Verão (`equipas`: só as que lá jogam). */
export interface Convocatoria { dia: number; janela: string; nome: string; porSelecao: Map<string, number[]>; equipas?: string[] }
export interface NoticiaSel { dia: number; codigo: string; texto: string }

/** Ordem dos cabeças de série num quadro de K (1.º contra o último, os melhores só se cruzam no fim). */
function ordemQuadro(K: number): number[] {
  let o = [0];
  for (let k = 1; k < K; k *= 2) o = o.flatMap((s) => [s, 2 * k - 1 - s]);
  return o;
}
const nomeRonda = (n: number) => (n === 2 ? 'final' : n === 4 ? 'meias' : n === 8 ? 'quartos' : n === 16 ? 'oitavos' : n === 32 ? '1/16' : `1/${n / 2}`);

/** Tarefa agendada das selecções. */
type Tarefa = { k: 'convocar'; d: number; jan: Janela; Y: number } | { k: 'avaliar'; d: number } | { k: 'verao'; ini: number; Y: number; p: number };

export class MundoSelecoes {
  readonly codigos = SELECOES_NACIONAIS.map((s) => s.codigo);
  readonly nomes = new Map(SELECOES_NACIONAIS.map((s) => [s.codigo, s.nome]));
  comps: CompSel[] = [];
  janelas: Janela[] = [];
  /** Convocados actuais (a última convocatória), o onze provável e a força de cada selecção. */
  convocados = new Map<string, number[]>();
  onze = new Map<string, number[]>();
  forca = new Map<string, number>();
  convocatorias: Convocatoria[] = [];
  treinadores = new Map<string, Treinador>();
  noticias: NoticiaSel[] = [];
  /** Seleccionadores contratados por clubes da IA, por época (ano do prémio). */
  saidasIA = new Map<number, number>();
  /** Estatísticas pela selecção por ano dos prémios (janela 1/8 a 28/7); os totais da carreira estão no PlayerStore. */
  estat = new Map<number, Map<number, EstatSel>>();
  private preparadas = new Set<number>();
  private porDia = new Map<number, JogoSel[]>();
  /** Tarefas por dia (dados, não funções: o estado gravado de 18/12/2026 não guarda funções). */
  private agenda = new Map<number, Tarefa[]>();
  private compDe = new Map<string, CompSel>();
  private aval = new Map<string, { pts: number; jogos: number; extra: number; visto?: { pts: number; jogos: number; extra: number } }>();
  private seq = 0;

  constructor(public w: World, dia: number) {
    this.convocar(dia, null);
    const rng = Rng.de(w.semente, 'seleccionadores-iniciais');
    for (const c of this.codigos) { const t = this.novoTreinador(c, dia, rng, true); entrarNaSelecao(t, c, null); this.treinadores.set(c, t); }
    this.prepararEpoca(this.epocaDe(dia));
  }

  // ------------------------------------------------------------------ calendário

  epocaDe(d: number): number { const y = anoDe(d); return d < baseDias(y) ? y - 1 : y; }

  /** Dias de jogo das 4 janelas da época Y (10 dias). */
  diasJanelas(Y: number): number[] {
    const b = baseDias(Y);
    return JANELAS_FIFA.flatMap((f) => f.jogos.map((o) => b + f.semana * 7 + o));
  }

  /** Dias (de d0 a d1) ocupados pelas selecções, com o nome do que se joga (janelas e torneios). */
  diasSelecoes(d0: number, d1: number): Map<number, string> {
    const out = new Map<number, string>();
    for (let Y = this.epocaDe(d0) - 1; Y <= this.epocaDe(d1); Y++) {
      const b = baseDias(Y);
      for (const f of JANELAS_FIFA) for (let k = 0; k < f.dias; k++) { const d = b + f.semana * 7 + k; if (d >= d0 && d <= d1) out.set(d, `Janela FIFA (${f.nome})`); }
      const ini = b + TORNEIO_VERAO.semana * 7 + TORNEIO_VERAO.dia, p = ((Y - 2026) % 4 + 4) % 4;
      const nomes = (CICLO.verao[p] ?? []).map((t) => COMP[t].nome).join(', ');
      if (nomes) for (let d = ini; d <= ini + TORNEIO_VERAO.rondas.at(-1)!; d++) if (d >= d0 && d <= d1) out.set(d, nomes);
    }
    return out;
  }

  private agendar(d: number, f: Tarefa) { const a = this.agenda.get(d); if (a) a.push(f); else this.agenda.set(d, [f]); }
  private executar(t: Tarefa) {
    if (t.k === 'convocar') { this.convocar(t.d, t.jan); this.amigaveis(t.jan, t.Y); }
    else if (t.k === 'avaliar') this.avaliar(t.d);
    else {
      const { ini, Y } = t, verao = CICLO.verao[t.p] ?? [];
      const nomes = verao.map((x) => `${COMP[x].nome} ${Y + 1}`);
      this.convocar(ini - 3, { id: `verao-${Y + 1}`, nome: nomes.join(', '), ini, fim: ini + TORNEIO_VERAO.rondas.at(-1)!, jogos: [], torneio: verao.join(',') });
      const equipas = verao.flatMap((x) => this.criarTorneio(x, Y, ini));
      const conv = this.convocatorias.at(-1);
      if (conv) conv.equipas = equipas;
    }
  }
  private marcar(j: JogoSel) { const a = this.porDia.get(j.dia); if (a) a.push(j); else this.porDia.set(j.dia, [j]); }
  jogosDoDia(d: number): JogoSel[] { return this.porDia.get(d) ?? []; }

  /** Um dia do mundo: prepara a época, faz o que está agendado (convocatórias, sorteios) e joga os jogos do dia. */
  dia(d: number) {
    const Y = this.epocaDe(d);
    // A época anterior à do mundo (carreira a começar a 23 de Junho) já passou: não se prepara.
    if (!this.preparadas.has(Y) && Y >= this.epocaDe(diaInicioMundo())) this.prepararEpoca(Y);
    const ag = this.agenda.get(d);
    if (ag) { this.agenda.delete(d); for (const f of ag) this.executar(f); }
    for (const c of this.comps) if (!c.terminada && c.passo !== undefined && c.passo <= d) this.avancar(c, d);
    this.apresentar(d);
    const js = this.porDia.get(d);
    if (js?.length) {
      const rng = Rng.de(this.w.semente, 'selecoes-jogos', d);
      for (const j of js) if (j.gc === undefined) this.jogar(j, rng);
      for (const c of this.comps) if (!c.terminada && c.passo !== undefined && c.passo <= d) this.avancar(c, d);
    }
    this.libertar(d);
  }

  private prepararEpoca(Y: number) {
    this.preparadas.add(Y);
    const b = baseDias(Y), p = ((Y - 2026) % 4 + 4) % 4, slots = this.diasJanelas(Y);
    for (const f of JANELAS_FIFA) {
      const ini = b + f.semana * 7, jan: Janela = { id: `${f.id}-${Y}`, nome: `Janela FIFA de ${f.nome}`, ini, fim: ini + f.dias - 1, jogos: f.jogos.map((o) => ini + o) };
      this.janelas.push(jan);
      this.agendar(ini - 7, { k: 'convocar', d: ini - 7, jan, Y });
      this.agendar(jan.fim, { k: 'avaliar', d: jan.fim });
    }
    // Contratos que acabam a 31 de Julho: renovação ou saída a 1 de Agosto.
    const ago = Math.floor(Date.UTC(Y, 7, 1) / DIA_MS);
    if (ago > b) this.agendar(ago, { k: 'avaliar', d: ago });
    const rng = Rng.de(this.w.semente, 'selecoes-epoca', Y);
    const uefa = this.porForca(this.ativas('UEFA'));
    if (CICLO.nacoes.fases.includes(p)) this.criarNacoes(Y, uefa, slots, rng);
    if (CICLO.qualif_euro.fases.includes(p)) this.criarQualif('QEURO', `QEURO-${Y + 1}`, `Qualificação do Europeu ${Y + 1}`, Y, [['UEFA', uefa]], slots, { UEFA: CICLO.qualif_euro.vagas }, CICLO.qualif_euro.grupo, rng);
    if (p === 3) this.criarQualif('QMUNDIAL', `QMUNDIAL-${Y + 1}-UEFA`, `Qualificação do Mundial ${Y + 1} (UEFA)`, Y, [['UEFA', uefa]], slots, { UEFA: CICLO.qualif_mundial.vagas.UEFA }, 5, rng);
    if (p === 2) {
      const dois = [...slots, ...this.diasJanelas(Y + 1)];
      const confs = (['CONMEBOL', 'CONCACAF', 'AFC', 'CAF'] as const).map((k) => [k, this.porForca(this.ativas(k))] as [string, string[]]);
      const { UEFA: _, ...vagas } = CICLO.qualif_mundial.vagas;
      this.criarQualif('QMUNDIAL', `QMUNDIAL-${Y + 2}`, `Qualificação do Mundial ${Y + 2}`, Y, confs, dois, vagas, 0, rng);
    }
    const ini = b + TORNEIO_VERAO.semana * 7 + TORNEIO_VERAO.dia;
    const verao = CICLO.verao[p] ?? [];
    if (verao.length) this.agendar(ini - 3, { k: 'verao', ini, Y, p });
  }

  ativas(conf: string): string[] { return this.codigos.filter((c) => CONFEDERACAO[c] === conf && !SUSPENSAS.includes(c)); }
  porForca(cs: string[]): string[] { return [...cs].sort((a, b) => this.forcaDe(b) - this.forcaDe(a) || a.localeCompare(b)); }
  forcaDe(c: string): number {
    const f = this.forca.get(c) ?? 50, t = this.treinadores.get(c);
    return f + (t ? (mediaT(t) - 10) * J.treinador_por_ponto : 0);
  }

  // ------------------------------------------------------------------ convocatórias

  /** Convocatória de todas as selecções (os melhores 3 GR e 23 de campo com clube, sem lesões longas). `jan` null =
   *  só para calcular a força (início do mundo). */
  convocar(d: number, jan: Janela | null) {
    const st = this.w.jogadores!, porPais = new Map<string, number[]>();
    for (let j = 0; j < st.n; j++) {
      if (st.clube[j] < 0 || st.idade(j, d) < CV.idade_minima || st.indisponivelAte[j] > d + 10) continue;
      // Prompt 24: a selecção escolhida (diáspora); pendente → a do país de formação (a nacionalidade).
      const p = this.w.academia?.juventude.selecaoDe(j) ?? st.paises[st.pais[j]];
      if (!this.nomes.has(p)) continue;
      let a = porPais.get(p);
      if (!a) porPais.set(p, (a = []));
      a.push(j);
    }
    const ovr = new Map<number, number>();
    for (const a of porPais.values()) { for (const j of a) ovr.set(j, st.ovrNat(j)); a.sort((x, y) => st.ovrNat(y) - st.ovrNat(x) || x - y); }
    this.convocados = new Map(); this.onze = new Map(); this.forca = new Map();
    for (const c of this.codigos) {
      const a = porPais.get(c) ?? [];
      const gr = a.filter((j) => st.posNat[j] === IDX_POS.GR).slice(0, CV.guarda_redes);
      const campo = a.filter((j) => st.posNat[j] !== IDX_POS.GR).slice(0, CV.tamanho - gr.length);
      this.convocados.set(c, [...gr, ...campo]);
      const xi = [...gr.slice(0, 1), ...campo.slice(0, 10)];
      this.onze.set(c, xi);
      // Selecção com menos de 11: os lugares vazios contam como 45.
      this.forca.set(c, (xi.reduce((s, j) => s + ovr.get(j)!, 0) + (11 - xi.length) * 45) / 11);
    }
    if (jan) this.convocatorias.push({ dia: d, janela: jan.id, nome: jan.nome, porSelecao: new Map(this.convocados) });
    if (this.convocatorias.length > 12) this.convocatorias.shift();
  }

  /** Convocatória mais recente (para o ecrã e para a mensagem do adjunto). */
  ultimaConvocatoria(): Convocatoria | null { return this.convocatorias.at(-1) ?? null; }

  // ------------------------------------------------------------------ competições

  private nova(id: string, tipo: string, nome: string, Y: number, inicio: number): CompSel {
    const c: CompSel = { id, tipo, nome, epoca: Y, grupos: [], ko: [], soltos: [], fase: {}, inicio, fim: inicio, terminada: false, jogosJog: new Map(), marcadores: new Map() };
    this.comps.push(c); this.compDe.set(id, c);
    return c;
  }
  comp(id: string): CompSel | undefined { return this.compDe.get(id); }

  /** Grupos por potes: os `n` primeiros (pela força) vão um para cada grupo, e assim por diante. */
  private potes(equipas: string[], nG: number, rng: Rng): string[][] {
    const g: string[][] = Array.from({ length: nG }, () => []);
    for (let k = 0; k < equipas.length; k += nG) {
      const pote = rng.shuffle(equipas.slice(k, k + nG));
      pote.forEach((e, i) => g[i].push(e));
    }
    return g;
  }

  /** Jogos de um grupo (todos contra todos, 1 ou 2 voltas) nos dias dados (um por jornada, espaçados). */
  private jogosGrupo(c: CompSel, nome: string, eqs: string[], voltas: number, dias: number[], neutro: boolean): GrupoSel {
    const rondas = rondasBerger(eqs.length, voltas), g: GrupoSel = { nome, equipas: eqs, jogos: [] };
    if (rondas.length > dias.length) throw new Error(`${c.id}: ${rondas.length} jornadas para ${dias.length} dias`);
    rondas.forEach((rd, r) => {
      const dia = dias.length === rondas.length ? dias[r] : dias[Math.round((r * (dias.length - 1)) / Math.max(1, rondas.length - 1))];
      for (const [h, a] of rd) { const j: JogoSel = { dia, comp: c.id, fase: nome, casa: eqs[h], fora: eqs[a], neutro }; g.jogos.push(j); this.marcar(j); }
    });
    for (const e of eqs) c.fase[e] = 'grupos';
    c.grupos.push(g);
    c.fim = Math.max(c.fim, ...g.jogos.map((j) => j.dia));
    return g;
  }

  private criarNacoes(Y: number, uefa: string[], slots: number[], rng: Rng) {
    const c = this.nova(`UNL-${Y}`, 'UNL', `${COMP.UNL.nome} ${Y}/${String(Y + 1).slice(2)}`, Y, slots[0]);
    const [nA, nB] = CICLO.nacoes.ligas, ligas: [string, string[]][] = [['A', uefa.slice(0, nA)], ['B', uefa.slice(nA, nA + nB)], ['C', uefa.slice(nA + nB)]];
    for (const [L, eqs] of ligas) {
      if (eqs.length < 2) continue;
      const nG = Math.max(1, Math.round(eqs.length / 4));
      this.potes(eqs, nG, rng).forEach((g, i) => this.jogosGrupo(c, `Liga ${L} · Grupo ${i + 1}`, g, 2, slots.slice(0, 6), false));
    }
    c.ligaA = ligas[0][1];
    // Liga A: quartos (Março, ida e volta) e Final Four (Junho).
    c.rondas = [[slots[6], slots[7]], [slots[8]], [slots[9]]];
    c.passo = slots[5] + 1;
    c.fim = slots[9];
  }

  private criarQualif(tipo: string, id: string, nome: string, Y: number, confs: [string, string[]][], dias: number[], vagas: Record<string, number>, tamanho: number, rng: Rng) {
    const c = this.nova(id, tipo, nome, Y, dias[0]);
    c.vagas = vagas;
    for (const [conf, eqs] of confs) {
      if (!eqs.length) continue;
      // Liga única (CONMEBOL, CONCACAF), 2 grupos (AFC), grupos de 4 (CAF) ou de `tamanho` (UEFA).
      const nG = tamanho ? Math.ceil(eqs.length / tamanho) : conf === 'AFC' ? CICLO.qualif_mundial.grupos_afc : conf === 'CAF' ? Math.ceil(eqs.length / CICLO.qualif_mundial.grupo_caf) : 1;
      this.potes(eqs, nG, rng).forEach((g, i) => this.jogosGrupo(c, nG === 1 ? conf : `${conf} · Grupo ${String.fromCharCode(65 + i)}`, g, 2, dias, false));
    }
    c.passo = c.fim + 1;
  }

  /** Torneio de Verão: participantes, grupos (por potes, campo neutro) e quadro das eliminatórias. */
  private criarTorneio(tipo: string, Y: number, ini: number): string[] {
    const ano = Y + 1;
    let eqs: string[];
    const conf = (k: string) => this.porForca(this.ativas(k));
    if (tipo === 'MUNDIAL') {
      const ap = [...(this.comp(`QMUNDIAL-${ano}-UEFA`)?.apurados ?? []), ...(this.comp(`QMUNDIAL-${ano}`)?.apurados ?? [])];
      // Sem qualificação completa (mundo começado a meio do ciclo): os melhores de cada confederação pelas vagas.
      for (const [k, n] of Object.entries(CICLO.qualif_mundial.vagas)) { const tem = ap.filter((e) => CONFEDERACAO[e] === k).length; ap.push(...conf(k).filter((e) => !ap.includes(e)).slice(0, Math.max(0, n - tem))); }
      eqs = ap;
    } else if (tipo === 'EURO') {
      eqs = this.comp(`QEURO-${ano}`)?.apurados ?? conf('UEFA').slice(0, CICLO.qualif_euro.vagas);
    } else if (tipo === 'COPA') eqs = [...conf('CONMEBOL'), ...conf('CONCACAF').slice(0, CICLO.copa_convidados)];
    else eqs = conf(tipo === 'CAN' ? 'CAF' : tipo === 'ASIA' ? 'AFC' : 'CONCACAF');
    if (eqs.length < 2) return [];
    const c = this.nova(`${tipo}-${ano}`, tipo, `${COMP[tipo].nome} ${ano}`, Y, ini);
    const rng = Rng.de(this.w.semente, 'selecoes-torneio', tipo, ano);
    const nG = eqs.length >= 6 ? Math.round(eqs.length / 4) : 1;
    const grupos = this.potes(this.porForca(eqs), nG, rng);
    const nr = Math.max(...grupos.map((g) => (g.length % 2 ? g.length : g.length - 1)));
    const R = TORNEIO_VERAO.rondas.map((o) => ini + o);
    grupos.forEach((g, i) => this.jogosGrupo(c, `Grupo ${String.fromCharCode(65 + i)}`, g, 1, R.slice(0, g.length % 2 ? g.length : g.length - 1), true));
    let K = 2; while (K < 2 * nG) K *= 2;
    if (nG === 1) K = Math.min(4, 2 ** Math.floor(Math.log2(eqs.length)));
    const nk = Math.log2(K);
    c.rondas = R.slice(nr, nr + nk).map((x) => [x]);
    c.passo = R[nr - 1] + 1;
    c.fim = R[nr + nk - 1];
    this.cortes.set(c.id, K);
    return eqs;
  }
  private cortes = new Map<string, number>();

  /** Tabela de um grupo (pontos, diferença, golos marcados, nome). */
  tabela(g: GrupoSel): LinhaTabelaSel[] {
    const t = new Map(g.equipas.map((e) => [e, { eq: e, j: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, pts: 0 }]));
    for (const j of g.jogos) {
      if (j.gc === undefined) continue;
      const a = t.get(j.casa)!, b = t.get(j.fora)!;
      a.j++; b.j++; a.gm += j.gc; a.gs += j.gf!; b.gm += j.gf!; b.gs += j.gc;
      if (j.gc > j.gf!) { a.v++; b.d++; a.pts += 3; } else if (j.gc < j.gf!) { b.v++; a.d++; b.pts += 3; } else { a.e++; b.e++; a.pts++; b.pts++; }
    }
    return [...t.values()].sort((x, y) => y.pts - x.pts || (y.gm - y.gs) - (x.gm - x.gs) || y.gm - x.gm || x.eq.localeCompare(y.eq));
  }

  /** Classificados de vários grupos por lugar: os 1.os, depois os 2.os, ... (entre iguais: pontos por jogo, diferença, golos). */
  private porLugar(grupos: GrupoSel[]): { eq: string; lugar: number }[] {
    const out: { eq: string; lugar: number; l: LinhaTabelaSel }[] = [];
    for (const g of grupos) this.tabela(g).forEach((l, i) => out.push({ eq: l.eq, lugar: i, l }));
    const ppj = (l: LinhaTabelaSel) => l.pts / Math.max(1, l.j), dif = (l: LinhaTabelaSel) => (l.gm - l.gs) / Math.max(1, l.j);
    return out.sort((a, b) => a.lugar - b.lugar || ppj(b.l) - ppj(a.l) || dif(b.l) - dif(a.l) || b.l.gm - a.l.gm || a.eq.localeCompare(b.eq));
  }

  /** Avança uma prova: fecha a fase de grupos ou a eliminatória anterior e sorteia a seguinte. */
  private avancar(c: CompSel, d: number) {
    c.passo = undefined;
    if (c.tipo === 'QEURO' || c.tipo === 'QMUNDIAL') {
      if (c.grupos.some((g) => g.jogos.some((j) => j.gc === undefined))) { c.passo = d + 1; return; }
      c.apurados = [];
      for (const [conf, n] of Object.entries(c.vagas ?? {})) {
        const gs = c.grupos.filter((g) => g.nome.startsWith(conf));
        // Sem grupos (OFC: só a Nova Zelândia no jogo): apura-se directamente.
        c.apurados.push(...(gs.length ? this.porLugar(gs).map((x) => x.eq) : this.porForca(this.ativas(conf))).slice(0, n));
      }
      for (const g of c.grupos) for (const e of g.equipas) c.fase[e] = c.apurados.includes(e) ? 'apurado' : 'eliminado';
      // Falhar o apuramento sendo das favoritas pesa na avaliação do seleccionador.
      for (const [conf, n] of Object.entries(c.vagas ?? {})) for (const e of this.porForca(c.grupos.filter((g) => g.nome.startsWith(conf)).flatMap((g) => g.equipas)).slice(0, Math.ceil(n * 0.75))) if (!c.apurados.includes(e)) this.falhanco(e, d, `falha o apuramento (${c.nome})`);
      return this.terminar(c);
    }
    const ultima = c.ko.at(-1);
    if (ultima?.jogos.some((j) => j.gc === undefined) || (!ultima && c.grupos.some((g) => g.jogos.some((j) => j.gc === undefined)))) { c.passo = d + 1; return; }
    let quadro: string[];
    if (!ultima) {
      if (c.tipo === 'UNL') {
        const gA = c.grupos.filter((g) => g.nome.startsWith('Liga A'));
        const t = gA.map((g) => this.tabela(g));
        quadro = [];
        for (let i = 0; i + 1 < t.length; i += 2) quadro.push(t[i][0].eq, t[i + 1][1].eq, t[i + 1][0].eq, t[i][1].eq);
        if (quadro.length < 2) return this.terminar(c);
      } else {
        const K = this.cortes.get(c.id) ?? 2, ap = this.porLugar(c.grupos).slice(0, K).map((x) => x.eq);
        quadro = ordemQuadro(K).map((s) => ap[s]);
      }
    } else {
      quadro = [];
      for (let k = 0; k < ultima.jogos.length; k += ultima.jogos[0] && this.idaVolta(ultima) ? 2 : 1) quadro.push(this.vencedorEliminatoria(ultima, k));
    }
    if (quadro.length === 1) {
      c.vencedor = quadro[0]; c.fase[quadro[0]] = 'vencedor';
      if (COMP[c.tipo].peso !== 'amigavel') { this.titulo(quadro[0]); tituloDoSeleccionador(this.treinadores.get(quadro[0]), quadro[0], c.nome, anoDe(d)); this.noticia(d, quadro[0], `${this.nomes.get(quadro[0])} vence ${COMP[c.tipo].artigo ?? 'o'} ${c.nome}.`); }
      return this.terminar(c);
    }
    const dias = c.rondas?.shift();
    if (!dias) return this.terminar(c);
    const ronda = { ronda: nomeRonda(quadro.length), jogos: [] as JogoSel[] };
    for (let k = 0; k + 1 < quadro.length; k += 2) {
      const [a, b] = [quadro[k], quadro[k + 1]];
      c.fase[a] = c.fase[b] = ronda.ronda;
      if (dias.length === 2) {
        // Ida em casa do pior classificado (b), volta em casa do melhor.
        for (const [i, [h, f]] of ([[b, a], [a, b]] as [string, string][]).entries()) { const j: JogoSel = { dia: dias[i], comp: c.id, fase: ronda.ronda, casa: h, fora: f, neutro: false }; ronda.jogos.push(j); this.marcar(j); }
      } else { const j: JogoSel = { dia: dias[0], comp: c.id, fase: ronda.ronda, casa: a, fora: b, neutro: true }; ronda.jogos.push(j); this.marcar(j); }
    }
    c.ko.push(ronda);
    c.passo = dias.at(-1)! + 1;
  }

  private idaVolta(r: { jogos: JogoSel[] }) { return r.jogos.length >= 2 && r.jogos[0].casa === r.jogos[1].fora && r.jogos[0].fora === r.jogos[1].casa; }

  /** Vencedor da eliminatória que começa no jogo k (ida e volta: soma dos golos; empate: penáltis no 2.º jogo). */
  private vencedorEliminatoria(r: { jogos: JogoSel[] }, k: number): string {
    const j1 = r.jogos[k];
    if (this.idaVolta(r)) {
      const j2 = r.jogos[k + 1], a = j2.casa, b = j2.fora;
      const ga = j2.gc! + j1.gf!, gb = j2.gf! + j1.gc!;
      return ga > gb ? a : gb > ga ? b : j2.pen!;
    }
    return j1.gc! > j1.gf! ? j1.casa : j1.gf! > j1.gc! ? j1.fora : j1.pen!;
  }

  private terminar(c: CompSel) {
    c.terminada = true; c.passo = undefined;
    // Eliminados nas eliminatórias: falhanço se eram dos 4 mais fortes da prova e saíram antes das meias.
    if (c.ko.length && (COMP[c.tipo].peso === 'mundial' || COMP[c.tipo].peso === 'continental')) {
      const fortes = this.porForca(Object.keys(c.fase)).slice(0, 4);
      for (const e of fortes) if (['grupos', '1/16', 'oitavos'].includes(c.fase[e])) this.falhanco(e, c.fim, `cai cedo (${c.nome}, ${c.fase[e] === 'grupos' ? 'fase de grupos' : c.fase[e]})`);
    }
    this.avaliar(c.fim);
  }

  /** Amigáveis nos dias da janela para quem não tem jogo oficial (pares ao acaso, perto em força). */
  private amigaveis(jan: Janela, Y: number) {
    let c = this.comp(`AMIG-${Y}`);
    if (!c) { c = this.nova(`AMIG-${Y}`, 'AMIG', `${COMP.AMIG.nome} ${Y}/${String(Y + 1).slice(2)}`, Y, jan.ini); c.terminada = true; }
    const rng = Rng.de(this.w.semente, 'selecoes-amigaveis', jan.id);
    for (const d of jan.jogos) {
      const ocupadas = new Set(this.jogosDoDia(d).flatMap((j) => [j.casa, j.fora]));
      // Eliminatórias ainda por sortear nesse dia (ex.: final da Liga das Nações): quem ainda está em prova fica de fora.
      for (const c2 of this.comps) if (!c2.terminada && c2.rondas?.some((r) => r.includes(d))) for (const j of c2.ko.at(-1)?.jogos ?? []) ocupadas.add(j.casa).add(j.fora);
      const livres = this.porForca(this.codigos.filter((e) => !ocupadas.has(e)));
      // Baralha dentro de blocos de 8 (adversários de nível parecido), depois emparelha.
      const ordem: string[] = [];
      for (let k = 0; k < livres.length; k += 8) ordem.push(...rng.shuffle(livres.slice(k, k + 8)));
      for (let k = 0; k + 1 < ordem.length; k += 2) {
        const j: JogoSel = { dia: d, comp: c.id, fase: 'amigável', casa: ordem[k], fora: ordem[k + 1], neutro: false };
        c.soltos.push(j); this.marcar(j);
      }
      c.fim = Math.max(c.fim, d);
    }
  }

  // ------------------------------------------------------------------ jogo

  /** Simula um jogo: golos (Poisson pela força), escalações, marcadores, assistências, notas e internacionalizações. */
  private jogar(g: JogoSel, rng: Rng) {
    const st = this.w.jogadores!;
    const fc = this.forcaDe(g.casa), ff = this.forcaDe(g.fora), adv = g.neutro ? 1 : J.casa;
    const lc = clamp(J.golos_base * Math.exp(J.por_ponto * (fc - ff)) * adv, J.lambda[0], J.lambda[1]);
    const lf = clamp(J.golos_base * Math.exp(J.por_ponto * (ff - fc)) / adv, J.lambda[0], J.lambda[1]);
    g.gc = rng.poisson(lc); g.gf = rng.poisson(lf);
    const c = this.compDe.get(g.comp)!, amig = c.tipo === 'AMIG';
    // Eliminatória a uma mão empatada, ou 2.ª mão com a soma empatada: penáltis.
    if (!amig && c.ko.length) {
      const r = c.ko.find((x) => x.jogos.includes(g));
      if (r) {
        const i = r.jogos.indexOf(g), iv = this.idaVolta(r) && i % 2 === 1, j1 = iv ? r.jogos[i - 1] : null;
        const empate = iv ? g.gc + j1!.gf! === g.gf + j1!.gc! : g.gc === g.gf;
        if (empate) g.pen = rng.chance(clamp(0.5 + J.penaltis_por_ponto * (fc - ff), 0.3, 0.7)) ? g.casa : g.fora;
      }
    }
    g.golos = [];
    const fecho: { eq: string; jogaram: number[]; golos: Map<number, number> }[] = [];
    const anoP = this.anoPremio(g.dia);
    let est = this.estat.get(anoP);
    if (!est) this.estat.set(anoP, (est = new Map()));
    for (const [eq, marc, sofr, venceu, perdeu] of [[g.casa, g.gc, g.gf, g.gc > g.gf, g.gc < g.gf], [g.fora, g.gf, g.gc, g.gf > g.gc, g.gf < g.gc]] as [string, number, number, boolean, boolean][]) {
      const xi = (this.onze.get(eq) ?? []).filter((j) => st.clube[j] >= 0);
      const banco = (this.convocados.get(eq) ?? []).filter((j) => st.clube[j] >= 0 && !xi.includes(j) && st.posNat[j] !== IDX_POS.GR);
      const titulares = [...xi];
      if (amig) for (let k = 1; k < titulares.length && banco.length; k++) if (rng.chance(J.rotacao_amigavel)) { const s = banco.splice(rng.int(0, banco.length - 1), 1)[0]; titulares[k] = s; }
      const min = new Map(titulares.map((j) => [j, 90]));
      const nS = Math.min(banco.length, rng.int(J.suplentes[0], J.suplentes[1]));
      for (let k = 0; k < nS; k++) {
        const sai = titulares[rng.int(1, Math.max(1, titulares.length - 1))], entra = banco.splice(rng.int(0, banco.length - 1), 1)[0];
        if (sai === undefined || !min.has(sai) || min.get(sai)! < 90) continue;
        const m = rng.int(J.minuto_troca[0], J.minuto_troca[1]);
        min.set(sai, m); min.set(entra, 90 - m);
      }
      const jog = [...min.keys()];
      this.carga(g, c, eq, min, amig);
      const escolher = (pesos: readonly number[], sem = -1) => {
        let tot = 0; const ws = jog.map((j) => { const x = j === sem ? 0 : pesos[st.posNat[j]] * (st.ovrNat(j) / 70) ** 3 * (min.get(j)! / 90); tot += x; return x; });
        let u = rng.next() * tot;
        let ult = -1;
        for (let i = 0; i < jog.length; i++) { if (ws[i] <= 0) continue; ult = jog[i]; if ((u -= ws[i]) <= 0) return jog[i]; }
        return ult;
      };
      const gl = new Map<number, number>(), as = new Map<number, number>();
      for (let k = 0; k < marc; k++) {
        // Selecção sem jogadores no mundo (gerado): o golo conta sem marcador (j = -1).
        const m = escolher(J.peso_golo); if (m < 0) { g.golos.push({ j: -1, a: -1, eq }); continue; }
        const a = rng.chance(J.assistida) ? escolher(J.peso_assist, m) : -1;
        g.golos.push({ j: m, a, eq });
        gl.set(m, (gl.get(m) ?? 0) + 1); if (a >= 0) as.set(a, (as.get(a) ?? 0) + 1);
      }
      const N = J.nota;
      for (const j of jog) {
        const defesa = st.posNat[j] <= IDX_POS.ALE;
        const nota = clamp(N.base + (venceu ? N.vitoria : perdeu ? N.derrota : 0) + N.golo * (gl.get(j) ?? 0) + N.assist * (as.get(j) ?? 0)
          + (defesa ? (sofr === 0 ? N.zero : N.sofrido * sofr) : 0) + rng.normal(0, N.ruido), 3, 10);
        const e = est.get(j) ?? { jogos: 0, min: 0, golos: 0, assist: 0, notas: 0 };
        e.jogos++; e.min += min.get(j)!; e.golos += gl.get(j) ?? 0; e.assist += as.get(j) ?? 0; e.notas += nota;
        est.set(j, e);
        c.jogosJog.set(j, (c.jogosJog.get(j) ?? 0) + 1);
        if (gl.has(j)) c.marcadores.set(j, (c.marcadores.get(j) ?? 0) + gl.get(j)!);
      }
      fecho.push({ eq, jogaram: jog, golos: gl });
    }
    // Carreira (18/12/2026): internacionalizações e golos pela selecção, uma vez por jogo.
    fecharJogoSelecao(this.w, g, g.dia, fecho);
    jogoDosSeleccionadores(this.treinadores, g);
    // Prompt 24 §4: o primeiro jogo oficial A prende o jogador à selecção (amigáveis não).
    const juv = this.w.academia?.juventude;
    if (juv) for (const f of fecho) juv.jogoSelecao(f.eq, f.jogaram, c.id, c.tipo, g.dia);
    // Avaliação do seleccionador: pontos acima ou abaixo do esperado (só provas oficiais).
    if (!amig) for (const [eq, la, lb, gm, gs] of [[g.casa, lc, lf, g.gc, g.gf], [g.fora, lf, lc, g.gf, g.gc]] as [string, number, number, number, number][]) {
      const a = this.aval.get(eq) ?? { pts: 0, jogos: 0, extra: 0 };
      a.pts += (gm > gs ? 3 : gm === gs ? 1 : 0) - pontosEsperados(la, lb); a.jogos++;
      this.aval.set(eq, a);
    }
  }

  // ------------------------------------------------------------------ viagens e carga dos convocados (Prompt 32, 3.5)

  /** Convocados fora do clube: país onde estão, dia em que lá chegaram e último jogo da selecção. */
  private fora = new Map<number, { eq: string; onde: string; desde: number; ultimo: number }>();

  /** País onde se joga: o da casa ou, em campo neutro, a sede da prova. */
  paisDoJogo(g: JogoSel): string {
    if (!g.neutro) return g.casa;
    const c = this.compDe.get(g.comp);
    return c ? this.sede(c) : g.casa;
  }
  /** Sede de uma prova em campo neutro: a anunciada; a Final Four fica com a 1.ª meia-final; as outras, sorteada entre as mais fortes. */
  sede(c: CompSel): string {
    if (c.sede) return c.sede;
    const meias = c.ko.find((r) => r.ronda === 'meias');
    if (c.tipo === 'UNL') return meias?.jogos[0]?.casa ?? c.ko.at(-1)?.jogos[0]?.casa ?? '';
    const l = this.porForca(Object.keys(c.fase)).slice(0, SEDE_CANDIDATAS);
    return (c.sede = SEDES_TORNEIOS[c.id] ?? l[Rng.de(this.w.semente, 'sede-seleccoes', c.id).int(0, Math.max(0, l.length - 1))] ?? '');
  }

  /** Início de uma janela ou de um torneio: os convocados saem dos clubes até ao dia do regresso. */
  private apresentar(d: number) {
    const conv = this.convocatorias.at(-1);
    if (!conv) return;
    const jan = this.janelas.find((x) => x.ini === d && x.id === conv.janela), verao = !jan && conv.equipas && conv.dia === d;
    if (!jan && !verao) return;
    const st = this.w.jogadores!, ate = jan ? jan.jogos.at(-1)! + 1 : d + 3 + TORNEIO_VERAO.rondas.at(-1)! + 1;
    for (const [eq, js] of this.convocados) {
      if (verao && !conv.equipas!.includes(eq)) continue;
      for (const j of js) if (st.clube[j] >= 0 && st.selecaoAte[j] < ate) st.selecaoAte[j] = ate;
    }
  }

  /** Um jogo no corpo dos convocados: a viagem até ao país do jogo e os minutos. Os que não jogam também viajam. */
  private carga(g: JogoSel, c: CompSel, eq: string, min: Map<number, number>, amig: boolean) {
    const st = this.w.jogadores!, d = g.dia, pais = this.paisDoJogo(g);
    for (const j of new Set([...(this.convocados.get(eq) ?? []), ...min.keys()])) {
      if (st.clube[j] < 0) continue;
      const f = this.fora.get(j), de = f?.onde ?? this.w.clubes[st.clube[j]].pais;
      const v = idaEVolta(de, pais, d, 'normal', diasDescanso(st, j, d));
      // Chegou há pouco: o corpo só se adapta aos dias que lá passou (na ida e volta entre jogos).
      const ida = v ? (f ? diaDeViagem(v.v, v.ida.dia, 'normal', d - f.desde) : v.ida) : null;
      const m = min.get(j) ?? 0;
      if (m) aplicarJogo(st, j, d, POSICOES[st.posNat[j]], m, 1, amig ? RITMO.amigavel : RITMO.jogo, ida); else consolidar(st, j, d, ida);
      if (st.selecaoAte[j] < d) st.selecaoAte[j] = d;
      if (f) { if (f.onde !== pais) { f.onde = pais; f.desde = d; } f.ultimo = d; } else this.fora.set(j, { eq, onde: pais, desde: d, ultimo: d });
    }
  }

  /** Regresso ao clube no dia a seguir ao último jogo: o fim da janela ou a eliminação no torneio (com 21 dias de férias). */
  private libertar(d: number) {
    if (!this.fora.size) return;
    const st = this.w.jogadores!, verao = this.comps.filter((c) => c.ko && SELECCOES_VERAO.includes(c.tipo) && c.inicio <= d && c.fim >= d - 3);
    const emProva = (eq: string) => verao.some((c) => !c.terminada && eq in c.fase && (!c.ko.length || c.ko.at(-1)!.jogos.some((g) => g.casa === eq || g.fora === eq)));
    const jan = this.janelas.find((x) => x.ini <= d && x.fim >= d), fimJan = !jan || d >= jan.jogos.at(-1)!;
    const estado = new Map<string, boolean>();
    for (const [j, f] of this.fora) {
      const torneio = verao.some((c) => f.eq in c.fase);
      let sai = estado.get(f.eq);
      if (sai === undefined) estado.set(f.eq, (sai = torneio ? !emProva(f.eq) : fimJan));
      if (!sai) continue;
      this.fora.delete(j);
      if (st.clube[j] < 0) continue;
      const v = idaEVolta(f.onde, this.w.clubes[st.clube[j]].pais, f.ultimo, 'normal'), volta = f.ultimo + 1;
      st.selecaoAte[j] = volta;
      if (v) { marcarViagem(st, j, diaDeViagem(v.v, volta, 'normal', volta - f.desde)); st.chegada[j] = volta; }
      if (torneio) st.feriasAte[j] = volta + RITMO.ferias.torneio;
    }
  }

  /** Ano dos prémios a que conta um dia (janela de 1 de Agosto a 28 de Julho do ano seguinte). */
  anoPremio(d: number): number {
    const x = new Date(d * DIA_MS), ini = CALENDARIO_PREMIOS.inicio;
    return x.getUTCMonth() + 1 > ini.mes || (x.getUTCMonth() + 1 === ini.mes && x.getUTCDate() >= ini.dia) ? x.getUTCFullYear() + 1 : x.getUTCFullYear();
  }

  // ------------------------------------------------------------------ prémios

  /** Pontos de selecção de todos os jogadores com jogos pela selecção na janela dos prémios do ano `ano`. */
  pontosPremios(ano: number): Map<number, number> {
    const out = new Map<number, number>();
    for (const j of this.estat.get(ano)?.keys() ?? []) { const p = this.pontosPremio(j, ano); out.set(j, p.titulos + p.rendimento); }
    return out;
  }

  /** Pontos de selecção de um jogador para os prémios do ano `ano`: títulos e fases (× participação) e rendimento. */
  pontosPremio(j: number, ano: number): { titulos: number; rendimento: number } {
    let titulos = 0;
    const T = PONTUACAO.titulos;
    for (const c of this.comps) {
      const peso = COMP[c.tipo].peso;
      if (!c.terminada || this.anoPremio(c.fim) !== ano || (peso !== 'mundial' && peso !== 'continental' && peso !== 'nacoes')) continue;
      const jj = c.jogosJog.get(j);
      if (!jj) continue;
      const eq = this.w.jogadores!.paises[this.w.jogadores!.pais[j]];
      const f = PS.fase[c.fase[eq] ?? 'grupos'] ?? 0;
      if (!f) continue;
      const jogosEq = [...c.grupos.flatMap((g) => g.jogos), ...c.ko.flatMap((r) => r.jogos)].filter((x) => x.gc !== undefined && (x.casa === eq || x.fora === eq)).length;
      const base = peso === 'mundial' ? T.mundial : peso === 'continental' ? T.continental_seleccoes : PS.nacoes;
      titulos += base * f * Math.min(1, jj / Math.max(1, jogosEq));
    }
    const e = this.estat.get(ano)?.get(j), R = PS.rendimento;
    const rendimento = e ? clamp((e.notas / e.jogos - R.referencia) * R.nota * Math.min(1, e.jogos / R.jogos_cheios) + R.golo * e.golos + R.assist * e.assist, -R.tecto, R.tecto) : 0;
    return { titulos, rendimento };
  }

  // ------------------------------------------------------------------ seleccionadores

  private repAlvo(c: string) { return clamp(Math.round(((this.forca.get(c) ?? 60) - 55) * SC.reputacao_por_ponto + SC.reputacao_base), 1, 100); }

  /** Um seleccionador novo (gerado ao nível da selecção; no início, o real quando o pacote fm27 o traz). */
  private novoTreinador(c: string, dia: number, rng: Rng, inicial = false): Treinador {
    const w = this.w, rep = this.repAlvo(c);
    let modelo = 0, melhor = Infinity;
    for (let k = 0; k < w.clubes.length; k++) { if (w.liga[k] < 0) continue; const dd = Math.abs(w.reputacao[k] - rep); if (dd < melhor) { melhor = dd; modelo = k; } }
    const t = gerarTreinador(w, modelo, rng, `sel_${c}_${dia}_${++this.seq}`, rng.int(45, 66));
    t.pais = c; t.nome = nomePessoa(c, rng); t.clube = -1; t.estado = 'empregado'; t.selecao = c;
    t.reputacao = clamp(rep + Math.round(rng.normal(0, 5)), 1, 100); t.moral = 70; t.carreira = [];
    const real = inicial ? seleccionadoresFm27().find((s) => s.nacao === this.nomes.get(c)) : undefined;
    if (real?.nome) {
      t.nome = real.nome; if (real.idade) t.idade = real.idade; t.origem = 'real'; aplicarEstiloReal(t);
      // 21/12/2026: o nível do seleccionador real sai do CA (real ou estimado), não da força da selecção.
      const ca = real.CA ?? real.CA_estimado;
      if (ca) { this.fichaReal(t, ca, real.fm_uid); t.reputacao = comPrestigioSeleccao(reputacaoDoCa(ca), this.forca.get(c) ?? 60); t.nivelReal = NIVEL_REAL_TREINADOR.versao; }
    }
    this.contrato(t, dia, rng);
    return t;
  }

  /** Ficha de um seleccionador real (Prompt 30): a do save, se a houver; senão OVR pelo CA e atributos estimados. */
  fichaReal(t: Treinador, ca: number, uid?: number | null) {
    const f = uid ? fichasFm().get(uid) : undefined;
    if (f) ficharReal(this.w, t.id, f, t.idade); else ficharEstimado(this.w, t.id, t.nome, ca, t.idade ?? 55);
    sincTreinador(this.w, t);
  }

  /** Gravações com o nível antigo (26/12/2026): a reputação dos seleccionadores reais passa uma vez à escala dos treinadores de clube,
   *  mesmo que entretanto estejam livres ou num clube. */
  nivelSeleccionadoresReais() {
    const ca = new Map(seleccionadoresFm27().map((s) => [s.nome, s.CA ?? s.CA_estimado]));
    for (const t of [...this.treinadores.values(), ...(this.w.motor?.treinadores ?? []), ...(this.w.economia?.mercadoT?.livres ?? [])]) {
      if (!t || t.origem !== 'real' || !t.id.startsWith('sel_') || t.nivelReal === NIVEL_REAL_TREINADOR.versao) continue;
      const v = ca.get(t.nome);
      if (!v) continue;
      t.reputacao = reputacaoDoCa(v, t.selecao ? undefined : t.reputacao);
      if (t.selecao) t.reputacao = comPrestigioSeleccao(t.reputacao, this.forca.get(t.selecao) ?? 60);
      t.nivelReal = NIVEL_REAL_TREINADOR.versao;
    }
  }

  /** Fecho da época (26/12/2026): idade, reputação e, raramente, atributos dos seleccionadores pelos resultados da época. */
  evoluirSeleccionadores(dia: number, ano: number) {
    const E = EVOLUCAO_PESSOAS.seleccao;
    for (const c of this.codigos) {
      const t = this.treinadores.get(c);
      if (!t) continue;
      t.idade = (t.idade ?? 50) + 1;
      const a = this.aval.get(c);
      if (!a) { reverSeleccionador(this.w, t, 0, revisaoFim(ano), dia); continue; }
      const v = a.visto ?? { pts: 0, jogos: 0, extra: 0 }, jogos = a.jogos - v.jogos;
      const s = limitar((jogos ? ((a.pts - v.pts) / jogos) * E.por_ponto * Math.min(1, jogos / E.jogos_cheios) : 0) + (a.extra - v.extra) * E.extra);
      a.visto = { pts: a.pts, jogos: a.jogos, extra: a.extra };
      t.reputacao = novaReputacao(t.reputacao ?? 50, s);
      reverSeleccionador(this.w, t, s, revisaoFim(ano), dia);
    }
  }

  private contrato(t: Treinador, dia: number, rng: Rng) {
    t.salario = Math.round((t.reputacao ?? 50) * SC.salario_por_rep / 1000) * 1000;
    t.contratoFim = Math.floor(Date.UTC(anoDe(dia) + rng.int(SC.anos[0], SC.anos[1]), 6, 31) / DIA_MS);
    t.clausula = t.salario * SC.indemnizacao_anos;
  }

  private noticia(dia: number, codigo: string, texto: string) { this.noticias.push({ dia, codigo, texto }); if (this.noticias.length > 300) this.noticias.shift(); }
  private falhanco(e: string, d: number, porque: string) { const a = this.aval.get(e) ?? { pts: 0, jogos: 0, extra: 0 }; a.extra -= SC.falhanco; this.aval.set(e, a); this.noticia(d, e, `${this.nomes.get(e)}: ${porque}.`); }
  private titulo(e: string) { const a = this.aval.get(e) ?? { pts: 0, jogos: 0, extra: 0 }; a.extra += SC.titulo; this.aval.set(e, a); }

  /** Índice do seleccionador: pontos por jogo acima do esperado + falhanços/títulos. */
  indice(c: string): number { const a = this.aval.get(c); return a ? a.pts / Math.max(1, a.jogos) + a.extra : 0; }

  /** Fim de janela ou de prova: despedimentos (maus resultados) e contratos que acabam. */
  private avaliar(d: number) {
    const rng = Rng.de(this.w.semente, 'seleccionadores', d);
    for (const c of this.codigos) {
      const t = this.treinadores.get(c)!, a = this.aval.get(c), ind = this.indice(c);
      if (a && a.jogos >= SC.jogos_minimos && ind < SC.limite && rng.chance(SC.prob_despedir)) {
        this.substituir(c, d, rng, `${this.nomes.get(c)} despede o seleccionador ${t.nome} (maus resultados)`, true);
      } else if ((t.contratoFim ?? Infinity) <= d) {
        if (ind >= 0 && (t.idade ?? 50) < 70) { this.contrato(t, d, rng); this.noticia(d, c, `${t.nome} renova como seleccionador (${this.nomes.get(c)}).`); }
        else this.substituir(c, d, rng, `${t.nome} deixa a selecção (${this.nomes.get(c)}) no fim do contrato`, false);
      }
    }
  }

  /** O seleccionador sai (para os livres) e a federação contrata outro. */
  private substituir(c: string, d: number, rng: Rng, texto: string, despedido: boolean) {
    const t = this.treinadores.get(c)!;
    this.largar(t, despedido, d);
    const novo = this.contratar(c, d, rng, t);
    this.noticia(d, c, `${texto}; ${novo.nome} é o novo seleccionador.`);
  }

  private largar(t: Treinador, despedido: boolean, d: number) {
    const mt = this.w.economia?.mercadoT;
    sairDaSelecao(t, d);
    t.selecao = undefined; t.clube = -1; t.estado = 'livre'; t.salario = 0;
    if (despedido) t.reputacao = clamp((t.reputacao ?? 50) - 3, 1, 100);
    mt?.livres.push(t);
  }

  /** A federação escolhe entre os treinadores livres (reputação perto da que a selecção pede; preferência pelos do
   *  país); sem ninguém que sirva, um treinador novo. */
  private contratar(c: string, d: number, rng: Rng, saiu?: Treinador): Treinador {
    const mt = this.w.economia?.mercadoT, alvo = this.repAlvo(c);
    const cand = (mt?.livres ?? []).filter((t) => t !== saiu && (t.reputacao ?? 0) >= alvo - 20 && (t.reputacao ?? 0) <= alvo + 15 && (t.idade ?? 50) < 70)
      .map((t) => ({ t, v: (t.reputacao ?? 50) - Math.abs((t.reputacao ?? 50) - alvo) * 0.4 + (t.pais === c ? 12 : 0) + mediaT(t) }))
      .sort((a, b) => b.v - a.v || a.t.id.localeCompare(b.t.id));
    let t = cand.slice(0, 5).find(() => rng.chance(0.7))?.t;
    if (t && mt) mt.livres = mt.livres.filter((x) => x !== t);
    t ??= this.novoTreinador(c, d, rng);
    t.selecao = c; t.clube = -1; t.estado = 'empregado'; t.moral = 70;
    t.reputacao = novaReputacao(t.reputacao ?? 50, SC.reputacao_nomeacao);
    this.contrato(t, d, rng);
    entrarNaSelecao(t, c, d);
    this.treinadores.set(c, t);
    this.aval.set(c, { pts: 0, jogos: 0, extra: 0 });
    return t;
  }

  /** Seleccionadores que um clube pode tentar contratar (reputação até à do clube + folga). */
  candidatosClube(rep: number): Treinador[] {
    return [...this.treinadores.values()].filter((t) => (t.reputacao ?? 50) <= rep + SC.folga_clube).sort((a, b) => (b.reputacao ?? 0) - (a.reputacao ?? 0) || a.id.localeCompare(b.id));
  }

  /** Os clubes da IA ainda podem ir buscar seleccionadores nesta época? */
  podeSairParaIA(d: number): boolean { return (this.saidasIA.get(this.anoPremio(d)) ?? 0) < SC.max_saidas_ia; }

  /** Um clube contrata o seleccionador: a federação recebe a indemnização (fora do mundo) e contrata outro. */
  saiParaClube(t: Treinador, clube: number, d: number, ia = true): number {
    const c = t.selecao!;
    if (ia) this.saidasIA.set(this.anoPremio(d), (this.saidasIA.get(this.anoPremio(d)) ?? 0) + 1);
    const custo = Math.round(comTecto((t.salario ?? 0) * SC.indemnizacao_anos));
    t.selecao = undefined;
    sairDaSelecao(t, d);
    const novo = this.contratar(c, d, Rng.de(this.w.semente, 'seleccionador-sai', c, d));
    this.noticia(d, c, `${t.nome} deixa a selecção (${this.nomes.get(c)}) para treinar o ${this.w.clubes[clube].nome}; ${novo.nome} é o novo seleccionador.`);
    return custo;
  }
}

/** Pontos esperados de uma equipa com golos esperados la contra lb (Poisson até 10 golos). */
export function pontosEsperados(la: number, lb: number): number {
  const pa: number[] = [], pb: number[] = [];
  let fa = Math.exp(-la), fb = Math.exp(-lb);
  for (let k = 0; k <= 10; k++) { pa.push(fa); pb.push(fb); fa *= la / (k + 1); fb *= lb / (k + 1); }
  let v = 0, e = 0;
  for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) { const p = pa[x] * pb[y]; if (x > y) v += p; else if (x === y) e += p; }
  return 3 * v + e;
}
