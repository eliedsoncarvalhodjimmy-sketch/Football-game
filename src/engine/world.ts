// Estado do mundo em estruturas compactas. Os clubes são indexados por um
// inteiro (0..N-1); os atributos usados na simulação vivem em arrays tipados.
import { iniciarCarga } from '../match/carga.ts';
import { iniciarCoesao } from '../equipa/entrosamento.ts';
import { novoEstadoFinais } from '../competicoes/finaisUefa/sedes.ts';
import { definirRostosFm27 } from '../players/rostosFm27.ts';
import { definirRostosTreinadores } from '../players/rostosTreinadores.ts';
import { definirAvatares } from '../players/rostosPacote2.ts';
import { JanelaPremios } from '../premios/janela.ts';
import { Prestigio } from '../premios/prestigio.ts';
import { Nxgn } from '../scouting/nxgn.ts';
import { Imprensa } from '../imprensa/imprensa.ts';
import { Romano } from '../imprensa/romano.ts';
import { iniciarCarreira } from '../players/carreira.ts';
import { iniciarInternacionalizacoes } from '../players/selecoes.ts';
import { MundoSelecoes } from '../selecoes/mundoSelecoes.ts';
import type { Dados, Continental } from '../data/load.ts';
import type { Clube, Manifest, Pacote, RegrasLiga, RegrasTaca } from '../data/types.ts';
import { completarPacote, novoContexto, clamp, type OpcoesGeracao, type ContextoGeracao } from '../gen/mundoFicticio.ts';
import { FORCA } from '../config/forca.ts';
import { afinarPlantel } from '../players/afinacao.ts';
import { registarReferencia } from '../players/evolucao.ts';
import { Economia } from '../economia/motorEconomico.ts';
import { Mercado } from '../mercado/mercado.ts';
import { Academia } from '../academia/academia.ts';
import { definirTitulos } from '../historico/palmares.ts';
import { HistoricoMundo } from '../historico/historico.ts';
import { Rng } from '../core/rng.ts';
import { baseSupertacasInicial } from './season/supertacas.ts';
import { vagasIniciais, type EntradaLiga } from './season/qualify.ts';
import { PlayerStore } from '../players/store.ts';
import { gerarPlantel } from '../players/gerador.ts';
import { importarLinhas } from '../players/csv.ts';
import { MotorMundo } from '../match/motorMundo.ts';
import { gerarTreinadores, aplicarTreinadoresCsv } from '../coaches/gerador.ts';
import { MUNDO } from '../config/mundo.ts';
import { carregarJogadoresFm, aplicarContratosFm, linhaDoFm, type EstadoFm27 } from '../fm27/mundoFm.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { FichasStaff } from '../staff/fichas.ts';
import { QuadroStaff } from '../staff/quadro.ts';
import { definirStaffFm, libertarStaffFm } from '../fm27/fichasStaff.ts';
import { iniciarArranqueReal, definirEstilosReais, definirDesdeReais, definirNiveisReais, definirCarreirasReais, type ArranqueReal } from './arranqueReal.ts';
import { chaveNome, definirFotosEditadas, quarentenaFotos } from '../players/fotosEditadas.ts';
import { definirSelecoesFm27 } from '../players/selecoesNacionais.ts';
import { coresComEscudo } from '../data/escudos.ts';
import { ESCUDOS } from '../config/logos.ts';

/** Dia absoluto do início do mundo (1 de Julho de 2026). */
export function diaInicioMundo(): number {
  return Math.round(new Date(`${MUNDO.inicio}T00:00:00Z`).getTime() / 86400000);
}

export interface LigaInfo {
  idx: number;
  regras: RegrasLiga;
  pacote: string;
  /** Índices dos clubes nesta liga, na época actual. */
  clubes: number[];
}

export interface Qualificado {
  clube: number;
  pais: string;
  /** Liga que deu a vaga (ex.: "ENG1"). */
  liga: string;
  /** Como se qualificou: "campeão", "2.º", "taça", "reputação (1.ª época)"... */
  via: string;
}

export interface PacoteInfo {
  manifest: Manifest;
  ligas: number[]; // índices em World.ligas, por nível
  tacas: RegrasTaca[];
}

export class World {
  /** Semente dos sorteios da carreira (jogos, calendários, mercado…). */
  semente: number;
  /** 01/01/2027: semente com que se geraram as pessoas do mundo, quando a carreira tem um sorteio próprio; e quantos jogadores nasceram com ele. */
  sementeMundo?: number;
  jogadoresMundo?: number;
  epoca: number; // ano de início da época (2026 = 2026/27)
  clubes: Clube[] = [];
  ligas: LigaInfo[] = [];
  pacotes: PacoteInfo[] = [];
  continental: Continental | null;
  // Arrays tipados (um elemento por clube; crescem quando entram clubes do exterior).
  reputacao: Float32Array;
  ataque: Float32Array;
  defesa: Float32Array;
  liga: Int16Array; // -1 = exterior (saiu do jogo)
  /** Contexto do gerador (nomes já usados), para os clubes que entram do exterior. */
  ctx: ContextoGeracao = novoContexto();
  modo: 'teste' | 'gerado' = 'teste';
  /** Qualificados para as competições continentais da época actual. */
  qualificados = new Map<string, Qualificado[]>();
  /** Época actual de cada calendário (calendário único, ago_mai: 2026 = 2026/27). */
  epocaPorGrupo: Record<string, number> = { ago_mai: 2026 };
  /** Última classificação conhecida da liga principal de cada pacote (para as vagas). */
  entradasVagas = new Map<string, EntradaLiga>();
  /** Campeões em título (UCL, UEL, UECL) e ligas com o bónus do ranking, para as próximas vagas. */
  detentores = new Map<string, number>();
  /** Supertaças (18/12/2026): por liga principal, a última classificação (campeão primeiro) e o vencedor e o finalista da
   *  taça principal da época anterior (null sem taça conhecida). */
  baseSupertacas = new Map<string, { ordem: number[]; taca: [number, number] | null }>();
  bonusRanking: string[] = [];
  /** Jogadores (Fase 2) e plantel de cada clube (índices de jogadores). */
  jogadores: PlayerStore | null = null;
  plantel: number[][] = [];
  /** Média do OVR do plantel − nível do clube, na geração (âncora da reposição). */
  ovrReferencia?: Float32Array;
  /** Motor de jogo (treinadores, cache de ratings). */
  motor: MotorMundo | null = null;
  /** Economia dos clubes (Prompt 3). */
  economia: Economia | null = null;
  /** Mercado de transferências e contratos (Prompt 4). */
  mercado: Mercado | null = null;
  /** Academia e juniores (Prompt 4, Bloco C). */
  academia: Academia | null = null;
  /** Histórico das competições e dos prémios (real + jogo). */
  historico: HistoricoMundo | null = null;
  /** Janela dos prémios individuais (Prompt 8): 1 de Agosto a 28 de Julho. */
  janelaPremios: JanelaPremios | null = null;
  /** Selos dos prémios e prestígio dos jogadores (Prompt 8, Bloco C). */
  prestigio: Prestigio | null = null;
  /** NXGN 50 (Prompt 16, Bloco B). */
  nxgn: Nxgn | null = null;
  /** Imprensa (Prompt 16, Bloco C): feed, rumores e relatório semanal do clube do utilizador. */
  imprensa: Imprensa | null = null;
  /** Jornalista de mercado (Prompt 16, Bloco D). */
  romano: Romano | null = null;
  /** Pré-temporada do clube do utilizador (reunião com o treinador e amigáveis); só existe com um clube escolhido. */
  pretemporada: import('../gabinete/pretemporada.ts').PreTemporada | null = null;
  /** Treinos de mudança de posição do clube do utilizador (15/12/2026). */
  treinoPosicao: import('../players/treinoPosicao.ts').TreinoPosicao | null = null;
  /** Mundo das selecções (15/12/2026): janelas FIFA, competições internacionais e seleccionadores. */
  selecoes: import('../selecoes/mundoSelecoes.ts').MundoSelecoes | null = null;
  /** Carreira dos jogadores por época (18/12/2026). */
  /** Prompt 32: registo da carga física (criado no primeiro jogo; src/match/registoCarga.ts). */
  carga: import('../match/registoCarga.ts').RegistoCarga | null = null;
  carreiras: import('../players/carreira.ts').CarreiraEpocas | null = null;
  /** Estatísticas da época por jogador, clube e competição (29/12/2026; criado no primeiro jogo). */
  passagens: import('../players/passagens.ts').Passagens | null = null;
  /** Pacote 2 de rostos (Prompt 34): quem entrou depois desta marca pode receber os rostos novos (cópia de RegistoJogo.rostos2). */
  rostos2: import('../jogo/rostosPack.ts').MarcaRostos2 | null = null;
  /** Gabinete do presidente: mensagens do treinador e do chefe de recrutamento (só leitura do mundo). */
  gabinete: import('../gabinete/gabinete.ts').Gabinete | null = null;
  /** Balneário do clube do utilizador (18/12/2026): queixas, capitão, folga e bónus. */
  balneario: import('../balneario/balneario.ts').Balneario | null = null;
  /** Prompt 28: sedes das finais da UEFA (dados simples; criado no arranque, ou no 1.º dia de uma gravação antiga). */
  finais: import('../competicoes/finaisUefa/estado.ts').EstadoFinais | null = null;
  /** Entrosamento das equipas (25/12/2026; dados simples: criado no arranque, ou na 1.ª vez numa gravação antiga). */
  /** O registo de jogos e títulos dos treinadores está em dia (31/12/2026; ausente nas gravações anteriores, que o refazem). */
  registoTreinadores = 0;
  coesao: import('../equipa/entrosamento.ts').EstadoCoesao | null = null;
  /** Ordem do presidente para o staff seguir a filosofia do clube e as respostas (31/12/2026; dados simples). */
  filosofiaStaff: import('../coaches/filosofia.ts').EstadoFilosofia | null = null;
  /** Fichas do staff (Prompt 30): 22 atributos, OVR, POT e evolução de treinadores, staff e directores. */
  fichas: FichasStaff;
  /** Quadro alargado: gente do save sem um dos lugares do jogo (vazio no modo gerado). */
  quadro: QuadroStaff;
  /** Projecção das classificações (24/12/2026): fotografia de 1 de Agosto (ligas) e 1 de Setembro (Europa), por competição. */
  projecoes: Record<string, import('../competicoes/projecao.ts').ProjecaoComp> = {};
  /** Origem dos dados (Prompt 13): 'gerado' ou 'fm27'; assinatura dos ficheiros do FM27 (vazia sem importação). */
  fonte: 'gerado' | 'fm27' = DATA_SOURCE;
  assinaturaFm27 = '';
  /** Importação do FM27 (plantéis reais, academia, contratos); null nos mundos gerados. */
  fm27: EstadoFm27 | null = null;
  /** Arranque realista da 1.ª época (só fm27 com arranque.json; src/engine/arranqueReal.ts). */
  arranqueReal: ArranqueReal | null = null;
  private porId = new Map<string, number>();

  /** Semente que identifica uma pessoa gerada (edições guardadas): a do mundo, ou a da carreira para quem nasceu já durante ela. */
  sementeDe(j?: number): number { return this.sementeMundo !== undefined && !(j !== undefined && j >= (this.jogadoresMundo ?? Infinity)) ? this.sementeMundo : this.semente; }

  /** Dá à carreira o seu próprio sorteio: o mundo (plantéis, pessoas, clubes) fica o mesmo e o que acontece nele passa a ser outro. */
  sortear(sorteio: number) { this.sementeMundo = this.semente; this.jogadoresMundo = this.jogadores?.n ?? 0; this.semente = sorteio; this.fichas.sorteio = sorteio; }

  constructor(semente: number, epoca: number, continental: Continental | null) {
    this.semente = semente;
    this.fichas = new FichasStaff(semente);
    this.quadro = new QuadroStaff(this);
    this.epoca = epoca;
    this.continental = continental;
    this.reputacao = new Float32Array(0);
    this.ataque = new Float32Array(0);
    this.defesa = new Float32Array(0);
    this.liga = new Int16Array(0);
  }

  /** Índice do clube ou −1 (sem lançar: rivais que não estão no mundo). */
  idxOu(id: string): number { return this.porId.get(id) ?? -1; }

  idx(id: string): number {
    const i = this.porId.get(id);
    if (i === undefined) throw new Error(`clube desconhecido: ${id}`);
    return i;
  }

  ligaPorId(id: string): LigaInfo {
    const l = this.ligas.find((x) => x.regras.id === id);
    if (!l) throw new Error(`liga desconhecida: ${id}`);
    return l;
  }

  adicionarClubes(novos: Clube[]) {
    const n0 = this.clubes.length;
    const n = n0 + novos.length;
    const cresce = <T extends Float32Array | Int16Array>(a: T, C: new (n: number) => T): T => {
      const b = new C(n);
      b.set(a);
      return b;
    };
    this.reputacao = cresce(this.reputacao, Float32Array);
    this.ataque = cresce(this.ataque, Float32Array);
    this.defesa = cresce(this.defesa, Float32Array);
    this.liga = cresce(this.liga, Int16Array);
    novos.forEach((c, k) => {
      const i = n0 + k;
      c.cores = coresComEscudo(c, DATA_SOURCE === 'fm27');
      this.clubes.push(c);
      this.porId.set(c.id, i);
      this.reputacao[i] = c.reputacao;
      const l = this.ligas.findIndex((x) => x.regras.id === c.liga);
      this.liga[i] = l;
      if (l >= 0) this.ligas[l].clubes.push(i);
    });
    this.recalcularForca(n0);
  }

  /** Calendário (grupo) de uma liga. */
  grupoDaLiga(l: number): string {
    return this.ligas[l].regras.epoca.calendario;
  }

  /** Força derivada da reputação e da força desportiva da liga (Fase 1, sem jogadores).
   *  `grupo`: só recalcula os clubes das ligas desse calendário (na passagem de época desse calendário). */
  recalcularForca(desde = 0, grupo?: string) {
    for (let i = desde; i < this.clubes.length; i++) {
      const l = this.liga[i];
      if (l < 0) continue;
      const g = this.grupoDaLiga(l);
      if (grupo && g !== grupo) continue;
      const fd = this.ligas[l].regras.forca_desportiva;
      const f = this.reputacao[i] * (FORCA.base + (FORCA.peso_forca_desportiva * fd) / 100);
      // Choque de forma e ruído por época: mudanças de plantel, lesões, treinador.
      const rng = Rng.de(this.semente, 'forca', this.clubes[i].id, `${g}|${this.epocaPorGrupo[g]}`);
      const forma = rng.normal(0, FORCA.choque_forma);
      this.ataque[i] = clamp(f + forma + rng.normal(0, FORCA.ruido_ataque_defesa), 1, 100);
      this.defesa[i] = clamp(f + forma + rng.normal(0, FORCA.ruido_ataque_defesa), 1, 100);
    }
  }

  /** Nº de clubes activos (em alguma liga). */
  activos(): number {
    let n = 0;
    for (let i = 0; i < this.liga.length; i++) if (this.liga[i] >= 0) n++;
    return n;
  }
}

/** Liga as fichas do staff do save (privadas; vazias no modo gerado), com os nomes mudados nas edições. */
function ligarStaffFm(d: Dados) {
  const nomes: Record<string, string> = {};
  for (const [uid, e] of Object.entries(d.fm27?.edicoes?.staff ?? {})) if (typeof e.nome === 'string' && e.nome) nomes[uid] = e.nome;
  definirStaffFm(d.fm27?.staff ?? null, nomes);
}

/** Estado dos módulos que vem dos dados (fotos editadas, rostos, selecções), ao restaurar um estado gravado (18/12/2026). */
export function religarModulos(w: World, d: Dados) {
  ligarStaffFm(d);
  definirFotosEditadas(d.fm27?.edicoes ?? null);
  definirRostosFm27(d.fm27?.rostos ?? null);
  definirAvatares(d.fm27?.avatares ?? null);
  definirRostosTreinadores(d.fm27?.rostosTreinadores ?? null, chaveNome);
  definirSelecoesFm27(d.fm27?.selecoes ?? null);
  definirTitulos(d.fm27?.titulos ?? null);
  if (w.jogadores && d.fm27) quarentenaFotos((id) => w.jogadores?.idx(id) !== undefined);
}

export function construirMundo(d: Dados, op: OpcoesGeracao, epoca = 2026): World {
  const w = new World(op.semente, epoca, d.continental);
  w.modo = op.modo;
  const ctx = w.ctx;
  ligarStaffFm(d);
  const pacotes = d.pacotes.filter((p) => p.manifest.activo).sort((a, b) => a.manifest.id.localeCompare(b.manifest.id));
  for (const pk of pacotes) {
    const idxs: number[] = [];
    for (const id of pk.manifest.piramide) {
      const regras = pk.ligas.find((l) => l.id === id)!;
      idxs.push(w.ligas.length);
      w.ligas.push({ idx: w.ligas.length, regras, pacote: pk.manifest.id, clubes: [] });
    }
    w.pacotes.push({ manifest: pk.manifest, ligas: idxs, tacas: pk.tacas });
  }
  for (const pk of pacotes) w.adicionarClubes(completarPacote(pk, ctx, op));
  if (d.fm27) rivaisReais(w, pacotes);
  // Fotos da camada de edições: só no fm27; o modo gerado limpa qualquer camada que um mundo anterior tenha deixado.
  definirFotosEditadas(d.fm27?.edicoes ?? null);
  definirRostosFm27(d.fm27?.rostos ?? null);
  definirAvatares(d.fm27?.avatares ?? null);
  definirRostosTreinadores(d.fm27?.rostosTreinadores ?? null, chaveNome);
  definirSelecoesFm27(d.fm27?.selecoes ?? null);
  definirTitulos(d.fm27?.titulos ?? null);
  // FM27: clubes donos fora do mundo (só para o regresso dos emprestados), sem liga, sem plantel.
  if (d.fm27) {
    w.assinaturaFm27 = d.fm27.assinatura;
    w.adicionarClubes(d.fm27.externos.map((e) => ({ id: e.id, nome: e.nome, nome_curto: e.nome.slice(0, 3).toUpperCase(), pais: '', cidade: '', cores: [ESCUDOS.padrao[0], ESCUDOS.padrao[1]] as [string, string], reputacao: 30, estadio: '', capacidade: 0, liga: '', rivais: [], origem: 'real' as const })));
  }
  w.recalcularForca();
  // Histórico real das competições e dos prémios (PDFs do utilizador); as épocas do jogo juntam-se à medida que passam.
  // Vem antes das vagas: os vencedores reais da última época são os detentores da 1.ª (DECISIONS 266).
  w.historico = new HistoricoMundo(w, d.historico ?? {});
  w.qualificados = vagasIniciais(w, w.historico.ultimosVencedores());
  baseSupertacasInicial(w);
  if (op.jogadores !== false) gerarJogadoresMundo(w, d, op.afinar !== false);
  if (op.jogadores !== false && d.fm27) quarentenaFotos((id) => w.jogadores?.idx(id) !== undefined);
  // Arranque realista da 1.ª época (relatório do utilizador; privado, só no fm27).
  definirEstilosReais(d.fm27?.arranque?.estilos);
  definirDesdeReais(d.fm27?.arranque?.desde);
  definirNiveisReais(d.fm27?.arranque?.niveis);
  definirCarreirasReais(d.fm27?.arranque?.carreiras);
  if (op.jogadores !== false && d.fm27?.arranque) w.arranqueReal = iniciarArranqueReal(w, d.fm27.arranque);
  if (op.jogadores !== false && op.economia !== false) iniciarEconomia(w, d);
  if (op.jogadores !== false) w.selecoes = new MundoSelecoes(w, diaInicioMundo());
  // Prompt 30: o resto das funções técnicas do save fica no quadro alargado.
  if (op.jogadores !== false && op.economia !== false) w.quadro.iniciar(diaInicioMundo());
  w.fichas.registar(epoca - 1);
  libertarStaffFm();
  w.janelaPremios = new JanelaPremios(w);
  w.prestigio = new Prestigio(w);
  if (op.jogadores !== false) { w.nxgn = new Nxgn(w); w.imprensa = new Imprensa(w); w.romano = new Romano(w); }
  w.prestigio.registarReais(w.historico.premiosReais, w.epoca);
  // Prompt 28: calendário das sedes das finais UEFA (reais e o resto do horizonte).
  w.finais = novoEstadoFinais(w, diaInicioMundo());
  // Entrosamento: tempo do treinador no clube e resultados recentes.
  if (op.jogadores !== false) iniciarCoesao(w, diaInicioMundo());
  // Prompt 32: condição, fadiga e ritmo de quem vem de férias.
  if (w.jogadores) iniciarCarga(w.jogadores, diaInicioMundo());
  return w;
}

/** Gera os plantéis de todos os clubes e aplica as edições de players.csv (manual > real > gerado). */
export function gerarJogadoresMundo(w: World, d: Dados, afinar = true) {
  const st = new PlayerStore(w.clubes.length * 26);
  w.jogadores = st;
  const dia = diaInicioMundo();
  // FM27 (Prompt 13): os clubes com jogadores do ficheiro não geram plantel; os sem liga (donos externos) ficam vazios.
  const linhasFm = d.fm27 ? d.pacotes.flatMap((p) => (p.jogadores ?? []).filter(linhaDoFm)) : [];
  const comFm = new Set(linhasFm.map((r) => r.clube));
  w.plantel = w.clubes.map((c, i) => (comFm.has(c.id) || w.liga[i] < 0 ? [] : gerarPlantel(w, st, i, dia, Rng.de(w.semente, 'plantel', c.id))));
  if (linhasFm.length) w.fm27 = carregarJogadoresFm(w, st, linhasFm, dia, d.fm27!.assinatura);
  for (const p of d.pacotes) { const outras = (p.jogadores ?? []).filter((r) => !linhaDoFm(r)); if (outras.length) importarLinhas(w, st, outras); }
  const treinadores = gerarTreinadores(w);
  const tCsv = d.pacotes.flatMap((p) => p.treinadoresCsv ?? []);
  if (tCsv.length) aplicarTreinadoresCsv(w, treinadores, tCsv);
  w.motor = new MotorMundo(treinadores);
  if (afinar) for (let c = 0; c < w.clubes.length; c++) if (!w.fm27?.comDados[c] && w.liga[c] >= 0) afinarPlantel(w, c, w.motor.treinadores[c], dia + 40, Rng.de(w.semente, 'afinacao', w.clubes[c].id));
  for (let c = 0; c < w.clubes.length; c++) registarReferencia(w, st, c);
  // Jogos pela selecção (Prompt 6B): os que não vieram dos ficheiros estimam-se (e ficam assinalados).
  iniciarInternacionalizacoes(w, dia);
  // Carreira (18/12/2026): jogos e golos pelo clube e pela selecção contam desde o início do jogo.
  iniciarCarreira(w);
}

/** Rivais (01/01/2027): no fm27 mandam os pares reais das folhas; antes ficavam os que o gerador inventa (clubes da mesma cidade). */
function rivaisReais(w: World, pacotes: Pacote[]) {
  if (!pacotes.some((p) => p.rivalidades?.length)) return;
  for (const c of w.clubes) c.rivais = [];
  for (const p of pacotes) for (const r of p.rivalidades ?? []) {
    const a = w.idxOu(r.clube_a), b = w.idxOu(r.clube_b);
    if (a < 0 || b < 0 || a === b) continue;
    for (const [x, y] of [[a, b], [b, a]]) if (!w.clubes[x].rivais.includes(w.clubes[y].id)) w.clubes[x].rivais.push(w.clubes[y].id);
  }
}

/** Economia (Prompt 3): estádios e rivalidades editáveis (estadios.csv, rivalidades.csv) e finanças iniciais (financas.csv). */
export function iniciarEconomia(w: World, d: Dados) {
  for (const p of d.pacotes) {
    for (const e of p.estadios ?? []) {
      const i = w.clubes.findIndex((c) => c.id === e.clube);
      if (i >= 0 && Number(e.capacidade) > 0) { w.clubes[i].capacidade = Number(e.capacidade); if (e.nome) w.clubes[i].estadio = e.nome; }
    }
  }
  w.economia = new Economia(w, d.pacotes.flatMap((p) => p.financas ?? []), d.pacotes.flatMap((p) => p.donos ?? []), { arquetipos: d.pacotes.flatMap((p) => p.arquetipos ?? []), staff: d.pacotes.flatMap((p) => p.staffCsv ?? []), dividas: d.pacotes.flatMap((p) => p.dividas ?? []), direccao: d.pacotes.flatMap((p) => p.direccao ?? []), estadios: d.pacotes.flatMap((p) => p.estadios ?? []) });
  w.mercado = new Mercado(w, d.pacotes.flatMap((p) => p.clausulas ?? []));
  w.academia = new Academia(w);
  if (w.fm27) aplicarContratosFm(w, w.fm27, diaInicioMundo());
  for (const p of d.pacotes) for (const r of p.rivalidades ?? []) {
    const a = w.clubes.findIndex((c) => c.id === r.clube_a), b = w.clubes.findIndex((c) => c.id === r.clube_b);
    if (a >= 0 && b >= 0) w.economia.rivalidade.set(a < b ? `${a}|${b}` : `${b}|${a}`, Math.max(1, Math.min(3, Number(r.intensidade) || 2)));
  }
}
