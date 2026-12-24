// Prompt 28: estado das sedes das finais da UEFA (dados simples, gravado no mundo em `w.finais`).
// Sem DOM, sem cutscene, sem áudio. Determinístico (Rng com semente do mundo).
import type { World } from '../../engine/world.ts';
import { ESTADIOS_SEDE, PERFIS, type CompFinal, type EstadioSede } from '../../config/finais_uefa.ts';
import { G, N23 } from '../../economia/infra23.ts';
import { baseDias } from '../../engine/calendar/datas.ts';
import { CALENDARIO } from '../../config/calendario.ts';

/** Estádio candidato/sede: `v:<id>` (ESTADIOS_SEDE) ou `c:<id do clube>` (estádio de um clube do mundo). */
export interface InfoEstadio { chave: string; nome: string; cidade: string; pais: string; capacidade: number; clube: number; categoria: number; estado: number; logistica: number; origem: 'gerado' | 'real' | 'clube' }

export type EstadoSede = 'nomeada' | 'retirada' | 'realizada';
export interface Sede {
  comp: CompFinal; ano: number; estadio: string; nome: string; cidade: string; pais: string; capacidade: number;
  /** Pontuação da decisão (null nas sedes reais carregadas). */
  pontuacao: number | null;
  /** Dia absoluto da decisão (null: decidida antes do mundo começar). */
  decidida: number | null;
  origem: 'real' | 'concurso' | 'reserva' | 'inicial';
  fonte?: string;
  estado: EstadoSede;
  motivo?: string;
  inspeccao?: 'aprovada' | 'reservas' | 'reprovada';
  /** Qualidade da organização (0–100), depois da final. */
  organizacao?: number;
  /** Bilhetes por finalista [casa, fora] e finalistas (ids), na semana da final. */
  bilhetes?: [number, number];
  finalistas?: [string, string];
  vencedor?: string;
}

export interface Candidato { estadio: string; nome: string; cidade: string; pais: string; capacidade: number; pontuacao: number; util?: boolean; reserva?: boolean }
export interface Concurso {
  id: number;
  /** Finais a decidir (comp + ano). */
  finais: { comp: CompFinal; ano: number }[];
  abertura: number; interesse: number; dossiers: number; decisao: number;
  fase: 'aberto' | 'interesse' | 'dossiers' | 'decidido';
  reaberto: boolean;
  /** Candidatos por final (`comp:ano`). */
  candidatos: Record<string, Candidato[]>;
}

/** Candidatura do utilizador no ciclo em curso. */
export interface CandidaturaUtil {
  concurso: number;
  escolha: 'esta' | 'qualquer' | 'nao' | 'adiar' | null;
  comp?: CompFinal; ano?: number;
  pago?: boolean;
  resultado?: string;
}

/** Caminho para a final (Prompt 28 §8): uma por finalista. */
export interface JogoCaminho { f: string; adv: string; l: 'c' | 'f' | 'n'; gm: number; gs: number; pen?: [number, number]; prol?: boolean; m: string[] }
export interface CaminhoFinal {
  comp: CompFinal; ano: number; clube: string;
  jogos: JogoCaminho[];
  stats: { j: number; v: number; e: number; d: number; gm: number; gs: number };
  destaque: { nome: string; golos: number } | null;
  treinador: string | null;
  momento: string;
  linha: string;
  historia: string;
}

export interface EstadoFinais {
  sedes: Sede[];
  concursos: Concurso[];
  seq: number;
  util: CandidaturaUtil | null;
  /** Ajuste da reputação das federações pela organização (soma-se à base da config). */
  repFed: Record<string, number>;
  caminhos: CaminhoFinal[];
  /** Mensagens já publicadas (chaves), para não repetir. */
  feitas: string[];
}

export const chaveFinal = (comp: CompFinal, ano: number) => `${comp}:${ano}`;

/** Dia (aprox.) da final: semana das finais do calendário; Super Cup na semana 6 (Agosto) do próprio ano. */
export function diaFinal(comp: CompFinal, ano: number): number {
  const m = CALENDARIO.modelos.ago_mai;
  if (comp === 'UESC') return baseDias(ano) + 6 * 7 + 2;
  return baseDias(ano - 1) + m.continentais.final * 7 + (comp === 'UCL' ? 5 : 3);
}

/** Ano da final da época que começa em `epoca`. */
export const anoFinal = (comp: CompFinal, epoca: number) => (comp === 'UESC' ? epoca : epoca + 1);

/** Ano (época) a que um dia pertence: a época que começa em Julho. */
export function epocaDoDia(dia: number): number {
  const x = new Date(dia * 864e5), a = x.getUTCFullYear();
  return x.getUTCMonth() >= 6 ? a : a - 1;
}

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Clube do mundo ligado a um estádio de sede (pelo nome do clube ou do estádio), ou -1. */
export function clubeDoEstadio(w: World, e: EstadioSede): number {
  // Só pelo nome do estádio (a config pública não liga estádios a clubes reais).
  const ne = norm(e.nome);
  for (let c = 0; c < w.clubes.length; c++) {
    const k = w.clubes[c];
    if (k.pais !== e.pais) continue;
    if (norm(k.estadio) === ne) return c;
  }
  return -1;
}

/** Ficha P23 de um clube (capacidade actual, categoria UEFA, estado). */
function fichaClube(w: World, c: number): { capacidade: number; categoria: number; estado: number } {
  const s = w.economia?.clubes;
  const cap = s && s.capacidade.length > c ? s.capacidade[c] : w.clubes[c].capacidade;
  if (!s || s.p23.length < (c + 1) * N23) return { capacidade: cap, categoria: cap >= 8000 ? 4 : 3, estado: 75 };
  const o = c * N23;
  return { capacidade: cap, categoria: s.p23[o + G.UEFA] || 4, estado: s.p23[o + G.ESTADO] || 75 };
}

/** Informação de um estádio pela chave. */
export function infoEstadio(w: World, chave: string): InfoEstadio | null {
  if (chave.startsWith('v:')) {
    const e = ESTADIOS_SEDE.find((x) => x.id === chave.slice(2));
    if (!e) return null;
    const c = clubeDoEstadio(w, e);
    if (c >= 0) {
      const f = fichaClube(w, c);
      // Valores editados pelo utilizador (capacidade do clube) prevalecem sobre os da config.
      return { chave, nome: w.clubes[c].estadio || e.nome, cidade: w.clubes[c].cidade || e.cidade, pais: e.pais, capacidade: f.capacidade, clube: c, categoria: f.categoria, estado: f.estado, logistica: e.logistica, origem: 'clube' };
    }
    return { chave, nome: e.nome, cidade: e.cidade, pais: e.pais, capacidade: e.capacidade, clube: -1, categoria: 4, estado: 85, logistica: e.logistica, origem: e.origem };
  }
  const id = chave.slice(2), c = w.clubes.findIndex((k) => k.id === id);
  if (c < 0) return null;
  const k = w.clubes[c], f = fichaClube(w, c);
  return { chave, nome: k.estadio, cidade: k.cidade, pais: k.pais, capacidade: f.capacidade, clube: c, categoria: f.categoria, estado: f.estado, logistica: 0.5 + 0.3 * Math.min(1, w.reputacao[c] / 90), origem: 'clube' };
}

/** Chave do estádio de um clube (a de ESTADIOS_SEDE se o clube estiver ligado a um, senão `c:id`). */
export function chaveEstadioClube(w: World, c: number): string {
  for (const e of ESTADIOS_SEDE) if (e.pais === w.clubes[c].pais && clubeDoEstadio(w, e) === c) return `v:${e.id}`;
  return `c:${w.clubes[c].id}`;
}

/** O estádio cumpre o perfil da competição? */
export const cumprePerfil = (comp: CompFinal, cap: number) => cap >= PERFIS[comp].min && cap <= (PERFIS[comp].max ?? Infinity);

/** Sede activa (nomeada ou realizada) de uma final. */
export function sedeDe(st: EstadoFinais | null | undefined, comp: CompFinal, ano: number): Sede | null {
  return st?.sedes.find((s) => s.comp === comp && s.ano === ano && s.estado !== 'retirada') ?? null;
}
