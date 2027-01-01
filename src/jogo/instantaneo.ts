// Estado gravado (18/12/2026). Carregar uma carreira refazia-a toda desde o início (minutos no telemóvel ao fim de
// algumas semanas). Agora, no fim de cada semana, o estado inteiro do worker é guardado (IndexedDB, clonagem estruturada:
// mapas, conjuntos, tabelas e referências partilhadas mantêm-se). O que a clonagem perde volta aqui:
//   · as classes (protótipos): cada instância é guardada numa lista ao lado, com o nome da classe neste registo;
//   · as funções (não se clonam): ficam a null na cópia e o dono religa-as (`religar()` das competições, sessão).
// O estado só se usa na mesma compilação e na mesma carreira (semente, clube, comandos até esse ponto); senão, refaz-se.
import { RegistoCarga } from '../match/registoCarga.ts';
import { World } from '../engine/world.ts';
import { Simulador } from '../engine/simulador.ts';
import { Temporada } from '../engine/season/temporada.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { MataMata } from '../engine/competitions/matamata.ts';
import { Taca } from '../engine/competitions/taca.ts';
import { Supertaca } from '../engine/competitions/supertaca.ts';
import { FaseLigaUEFA } from '../engine/competitions/leaguePhase.ts';
import { GruposEliminatorias } from '../engine/competitions/groups.ts';
import { Tabela } from '../engine/competitions/table.ts';
import { Rng } from '../core/rng.ts';
import { Prestigio } from '../premios/prestigio.ts';
import { JanelaPremios } from '../premios/janela.ts';
import { Nxgn } from '../scouting/nxgn.ts';
import { Scouting } from '../scouting/conhecimento.ts';
import { Conselhos } from '../scouting/conselhos.ts';
import { MissoesJovens } from '../scouting/missoesJovens.ts';
import { Romano } from '../imprensa/romano.ts';
import { Imprensa } from '../imprensa/imprensa.ts';
import { TreinoPosicao } from '../players/treinoPosicao.ts';
import { PlayerStore } from '../players/store.ts';
import { ControladorUtilizador } from '../club/controladorUtilizador.ts';
import { IAClubes } from '../club/ia.ts';
import { ControladorIA } from '../club/controlador.ts';
import { ClubStore } from '../club/store.ts';
import { MenteClubes } from '../club/desvios.ts';
import { Direccao } from '../direccao/direccao.ts';
import { Atractividade } from '../mercado/atractividade.ts';
import { MercadoUtilizador } from '../mercado/mercadoUtilizador.ts';
import { Contratos } from '../mercado/contratos.ts';
import { Direitos } from '../mercado/direitos.ts';
import { Mercado } from '../mercado/mercado.ts';
import { PlanosPlantel } from '../mercado/planoPlantel.ts';
import { MinutosJogadores } from '../mercado/minutos.ts';
import { LigasJuvenis } from '../academia/ligasJuvenis.ts';
import { Academia } from '../academia/academia.ts';
import { PreTemporada } from '../gabinete/pretemporada.ts';
import { Gabinete } from '../gabinete/gabinete.ts';
import { Balneario } from '../balneario/balneario.ts';
import { GeradorNomes } from '../gen/nomes.ts';
import { StaffMundo } from '../staff/staff.ts';
import { MercadoTreinadores } from '../coaches/mercado.ts';
import { Carteira } from '../economia/carteira.ts';
import { GestaoDividas } from '../economia/gestaoDividas.ts';
import { Economia } from '../economia/motorEconomico.ts';
import { Dividas } from '../economia/dividas.ts';
import { VendasCamisolas } from '../economia/camisolas.ts';
import { CacheAccoes } from '../match/accoes.ts';
import { MotorMundo } from '../match/motorMundo.ts';
import { Notas2D } from '../match/notas2d.ts';
import { CacheRatings } from '../match/ratings.ts';
import { HistoricoMundo } from '../historico/historico.ts';
import { MundoSelecoes } from '../selecoes/mundoSelecoes.ts';
import { CarreiraEpocas } from '../players/carreira.ts';
import { Passagens } from '../players/passagens.ts';
import { PlanosRecrutamento } from '../scouting/planoRecrutamento.ts';
import { FichasStaff } from '../staff/fichas.ts';
import { QuadroStaff } from '../staff/quadro.ts';
import { Juventude } from '../academia/juventude.ts';
import { ValoresMercado } from '../mercado/valoresLegado.ts';

/** Classes que podem estar no estado (nome estável, mesmo com o código minificado). */
const CLASSES: Record<string, abstract new (...a: never[]) => unknown> = {
  World, Simulador, Temporada, CompLiga, MataMata, Taca, Supertaca, FaseLigaUEFA, GruposEliminatorias, Tabela, Rng, Prestigio, JanelaPremios,
  Nxgn, Scouting, Conselhos, MissoesJovens, Romano, Imprensa, TreinoPosicao, PlayerStore, ControladorUtilizador, IAClubes,
  ControladorIA, ClubStore, MenteClubes, Direccao, Atractividade, MercadoUtilizador, Contratos, Direitos, Mercado, PlanosPlantel,
  MinutosJogadores, PlanosRecrutamento, LigasJuvenis, Academia, PreTemporada, Gabinete, Balneario, GeradorNomes, StaffMundo, MercadoTreinadores, Carteira,
  GestaoDividas, Economia, Dividas, VendasCamisolas, CacheAccoes, MotorMundo, Notas2D, CacheRatings, HistoricoMundo, MundoSelecoes, CarreiraEpocas, Passagens, Juventude, ValoresMercado, FichasStaff, QuadroStaff, RegistoCarga,
};
const NOME = new Map<object, string>(Object.entries(CLASSES).map(([n, c]) => [c.prototype as object, n]));
const BASE = new Set<object | null>([Object.prototype, Array.prototype, Map.prototype, Set.prototype, Date.prototype, RegExp.prototype, null]);

export interface MetaEstado {
  /** Compilação e versão do motor: outro código, outro estado. */
  build: string;
  semente: number;
  sorteio?: number;
  clube: string;
  fonte: string;
  assinaturaFm27: string;
  /** Semanas completas (o estado é o do fecho da última, antes de a seguinte arrancar). */
  semanas: number;
  /** Comandos aplicados até aqui (quantos e uma impressão digital). */
  nComandos: number;
  impressao: string;
  /** Registo da carreira neste ponto, sem as edições (30/12/2026): se a app fechar entre gravar este estado e gravar a
   *  carreira, o estado fica um dia à frente e a carreira continua daqui em vez de se refazer desde o início. */
  registo?: import('./sessao.ts').RegistoJogo;
}
export interface EstadoGravado { meta: MetaEstado; raiz: Record<string, unknown>; classes: object[]; nomes: string[] }

/** Impressão digital (FNV-1a de 53 bits) de um texto. */
export function impressao(t: string): string {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${t.length.toString(36)}`;
}

/**
 * Prepara o estado para gravar: percorre o grafo a partir de `raiz`, regista as instâncias de classes e põe a null as
 * funções (devolvidas em `repor`, que as volta a pôr — chamar logo depois de clonar). Lança erro numa classe sem registo
 * ou numa função dentro de um mapa, conjunto ou lista (o estado não se grava; carrega-se refazendo).
 */
export function prepararEstado(meta: MetaEstado, raiz: Record<string, unknown>): { estado: EstadoGravado; repor: () => void } {
  const vistos = new Set<object>(), classes: object[] = [], nomes: string[] = [], funcoes: [Record<string, unknown>, string, unknown][] = [];
  const pilha: unknown[] = [raiz];
  const repor = () => { for (const [o, k, f] of funcoes) o[k] = f; };
  try {
    while (pilha.length) {
      const o = pilha.pop();
      if (o === null || typeof o !== 'object' || vistos.has(o)) { if (typeof o === 'function') throw new Error('função fora de um campo'); continue; }
      vistos.add(o);
      if (ArrayBuffer.isView(o) || o instanceof ArrayBuffer) continue;
      const p = Object.getPrototypeOf(o);
      if (!BASE.has(p)) {
        const n = NOME.get(p);
        if (!n) throw new Error(`classe sem registo no estado gravado: ${p?.constructor?.name ?? '?'}`);
        classes.push(o); nomes.push(n);
      }
      if (o instanceof Map) { for (const [k, v] of o) pilha.push(k, v); continue; }
      if (o instanceof Set) { for (const v of o) pilha.push(v); continue; }
      if (Array.isArray(o)) { for (const v of o) pilha.push(v); continue; }
      const r = o as Record<string, unknown>;
      for (const k of Object.keys(r)) {
        const v = r[k];
        if (typeof v === 'function') { funcoes.push([r, k, v]); r[k] = null; } else pilha.push(v);
      }
    }
  } catch (e) { repor(); throw e; }
  return { estado: { meta, raiz, classes, nomes }, repor };
}

/** Valores por omissão dos campos de cada classe, tirados de um mundo acabado de criar (para abrir um estado gravado
 *  por outra compilação, 19/12/2026): um valor simples ou uma cópia de dados simples; uma tabela tipada com o tamanho
 *  de outra tabela irmã; 'x' quando o valor tem objectos de classes ou funções (aí não se completa: refaz-se a carreira). */
export type ModeloCampo = { k: 'v'; v: unknown } | { k: 'ta'; v: ArrayBufferView; irmao: string | null } | { k: 'x' };
export type Modelos = Map<string, Map<string, ModeloCampo>>;
/** Nome do modelo dos campos da própria sessão (a raiz do estado). */
export const MODELO_RAIZ = '__raiz';

/** Dados simples (sem classes nem funções), até um limite de nós. */
function dadosSimples(v: unknown, limite = { n: 200000 }): boolean {
  if (v === null || typeof v !== 'object') return typeof v !== 'function' && typeof v !== 'symbol';
  if (--limite.n < 0) return false;
  if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) return true;
  const p = Object.getPrototypeOf(v);
  if (v instanceof Map) { for (const [k, x] of v) if (!dadosSimples(k, limite) || !dadosSimples(x, limite)) return false; return p === Map.prototype; }
  if (v instanceof Set) { for (const x of v) if (!dadosSimples(x, limite)) return false; return p === Set.prototype; }
  if (Array.isArray(v)) { for (const x of v) if (!dadosSimples(x, limite)) return false; return p === Array.prototype; }
  if (p !== Object.prototype && p !== null) return false;
  for (const x of Object.values(v as Record<string, unknown>)) if (!dadosSimples(x, limite)) return false;
  return true;
}

function modeloCampos(o: Record<string, unknown>): Map<string, ModeloCampo> {
  const m = new Map<string, ModeloCampo>();
  const tipadas = Object.keys(o).filter((k) => ArrayBuffer.isView(o[k]) && !(o[k] instanceof DataView));
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (ArrayBuffer.isView(v) && !(v instanceof DataView)) {
      const len = (v as unknown as { length: number }).length;
      const irmao = tipadas.find((x) => x !== k && (o[x] as unknown as { length: number }).length === len) ?? null;
      m.set(k, { k: 'ta', v, irmao }); // referência (sem cópia): o resto do mundo novo sai da memória
    } else if (dadosSimples(v)) m.set(k, { k: 'v', v: v !== null && typeof v === 'object' ? structuredClone(v) : v });
    else m.set(k, { k: 'x' });
  }
  return m;
}

/** Modelos dos campos (uma instância de cada classe) a partir da raiz de um mundo acabado de criar. */
export function recolherModelos(raiz: Record<string, unknown>): Modelos {
  const out: Modelos = new Map([[MODELO_RAIZ, modeloCampos(raiz)]]);
  const vistos = new Set<object>(), pilha: unknown[] = Object.values(raiz);
  while (pilha.length) {
    const o = pilha.pop();
    if (o === null || typeof o !== 'object' || vistos.has(o)) continue;
    vistos.add(o);
    if (ArrayBuffer.isView(o) || o instanceof ArrayBuffer) continue;
    const p = Object.getPrototypeOf(o);
    if (!BASE.has(p)) { const n = NOME.get(p); if (n && !out.has(n)) out.set(n, modeloCampos(o as Record<string, unknown>)); }
    if (o instanceof Map) { for (const [k, v] of o) pilha.push(k, v); continue; }
    if (o instanceof Set) { for (const v of o) pilha.push(v); continue; }
    if (Array.isArray(o)) { for (const v of o) pilha.push(v); continue; }
    for (const v of Object.values(o as Record<string, unknown>)) if (typeof v !== 'function') pilha.push(v);
  }
  return out;
}

/** Completa os campos que faltam num objecto (campos novos de outra compilação). Devolve o campo que não se pode
 *  completar, ou null. */
export function completarObjecto(o: Record<string, unknown>, modelo: Map<string, ModeloCampo> | undefined, nome: string, ignorar?: Set<string>): string | null {
  if (!modelo) return null;
  for (const [k, d] of modelo) {
    if (k in o || ignorar?.has(k)) continue;
    if (d.k === 'x') return `${nome}.${k}`;
    if (d.k === 'v') { o[k] = d.v !== null && typeof d.v === 'object' ? structuredClone(d.v) : d.v; continue; }
    const irmao = d.irmao ? o[d.irmao] : undefined;
    const len = irmao && ArrayBuffer.isView(irmao) ? (irmao as unknown as { length: number }).length : (d.v as unknown as { length: number }).length;
    const C = (d.v as unknown as { constructor: new (n: number) => { set(a: ArrayLike<number>): void; length: number } }).constructor;
    const t = new C(len), base = d.v as unknown as ArrayLike<number>;
    t.set(base.length > len ? Array.prototype.slice.call(base, 0, len) as number[] : base);
    o[k] = t;
  }
  return null;
}

/** Campos novos (objectos de classes) que a sessão cria ao abrir um estado antigo, em vez de refazer a carreira. */
// Prompt 28: `World.finais` (dados simples) não se copia do mundo novo — a simulação cria-o no 1.º dia da gravação antiga;
// o mesmo com `World.coesao` (25/12/2026), medido pelo tempo do treinador no clube.
const MIGRADOS_NA_SESSAO: Record<string, Set<string>> = { Academia: new Set(['juventude']), IAClubes: new Set(['estilo', 'estiloDesde']), World: new Set(['finais', 'coesao', 'fichas', 'quadro', 'carga', 'passagens', 'rostos2', 'registoTreinadores']),
  // Prompt 37: uma gravação de antes não começa com a regra nova (`migrar37`).
  ClubStore: new Set(['p37', 'calendario']), Economia: new Set(['fase37', 'calendarioDesde']) };

/** Devolve as classes a um estado clonado (sem as funções: o dono religa-as). Com `modelos` (estado de outra
 *  compilação), completa os campos novos; se algum não se puder completar, lança erro (refaz-se a carreira). */
export function restaurarClasses(e: EstadoGravado, modelos?: Modelos | null) {
  if (e.classes.length !== e.nomes.length) throw new Error('estado gravado incompleto');
  e.nomes.forEach((n, i) => {
    const c = CLASSES[n];
    if (!c) throw new Error(`classe desconhecida no estado gravado: ${n}`);
    Object.setPrototypeOf(e.classes[i], c.prototype);
  });
  if (modelos) e.nomes.forEach((n, i) => {
    const falta = completarObjecto(e.classes[i] as Record<string, unknown>, modelos.get(n), n, MIGRADOS_NA_SESSAO[n]);
    if (falta) throw new Error(`campo novo sem valor por omissão: ${falta}`);
  });
  // Competições: as funções dos play-offs, das fases finais e das taças.
  for (const o of e.classes) if (o instanceof Temporada || o instanceof FaseLigaUEFA || o instanceof GruposEliminatorias) o.religar();
}
