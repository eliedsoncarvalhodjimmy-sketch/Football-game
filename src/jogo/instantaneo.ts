// Estado gravado (18/12/2026). Carregar uma carreira refazia-a toda desde o início (minutos no telemóvel ao fim de
// algumas semanas). Agora, no fim de cada semana, o estado inteiro do worker é guardado (IndexedDB, clonagem estruturada:
// mapas, conjuntos, tabelas e referências partilhadas mantêm-se). O que a clonagem perde volta aqui:
//   · as classes (protótipos): cada instância é guardada numa lista ao lado, com o nome da classe neste registo;
//   · as funções (não se clonam): ficam a null na cópia e o dono religa-as (`religar()` das competições, sessão).
// O estado só se usa na mesma compilação e na mesma carreira (semente, clube, comandos até esse ponto); senão, refaz-se.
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
import { PlanosRecrutamento } from '../scouting/planoRecrutamento.ts';

/** Classes que podem estar no estado (nome estável, mesmo com o código minificado). */
const CLASSES: Record<string, abstract new (...a: never[]) => unknown> = {
  World, Simulador, Temporada, CompLiga, MataMata, Taca, Supertaca, FaseLigaUEFA, GruposEliminatorias, Tabela, Rng, Prestigio, JanelaPremios,
  Nxgn, Scouting, Conselhos, MissoesJovens, Romano, Imprensa, TreinoPosicao, PlayerStore, ControladorUtilizador, IAClubes,
  ControladorIA, ClubStore, MenteClubes, Direccao, Atractividade, MercadoUtilizador, Contratos, Direitos, Mercado, PlanosPlantel,
  MinutosJogadores, PlanosRecrutamento, LigasJuvenis, Academia, PreTemporada, Gabinete, Balneario, GeradorNomes, StaffMundo, MercadoTreinadores, Carteira,
  GestaoDividas, Economia, Dividas, VendasCamisolas, CacheAccoes, MotorMundo, Notas2D, CacheRatings, HistoricoMundo, MundoSelecoes, CarreiraEpocas,
};
const NOME = new Map<object, string>(Object.entries(CLASSES).map(([n, c]) => [c.prototype as object, n]));
const BASE = new Set<object | null>([Object.prototype, Array.prototype, Map.prototype, Set.prototype, Date.prototype, RegExp.prototype, null]);

export interface MetaEstado {
  /** Compilação e versão do motor: outro código, outro estado. */
  build: string;
  semente: number;
  clube: string;
  fonte: string;
  assinaturaFm27: string;
  /** Semanas completas (o estado é o do fecho da última, antes de a seguinte arrancar). */
  semanas: number;
  /** Comandos aplicados até aqui (quantos e uma impressão digital). */
  nComandos: number;
  impressao: string;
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

/** Devolve as classes a um estado clonado (sem as funções: o dono religa-as). */
export function restaurarClasses(e: EstadoGravado) {
  if (e.classes.length !== e.nomes.length) throw new Error('estado gravado incompleto');
  e.nomes.forEach((n, i) => {
    const c = CLASSES[n];
    if (!c) throw new Error(`classe desconhecida no estado gravado: ${n}`);
    Object.setPrototypeOf(e.classes[i], c.prototype);
  });
  // Competições: as funções dos play-offs, das fases finais e das taças.
  for (const o of e.classes) if (o instanceof Temporada || o instanceof FaseLigaUEFA || o instanceof GruposEliminatorias) o.religar();
}
