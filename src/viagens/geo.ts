// Distâncias entre países (Prompt 32, 3.2): um ponto de referência por país, linha recta (haversine) e a tabela
// país × país calculada uma só vez, quando os dados carregam.
import { VIAGENS as V, NIVEIS_VIAGEM, type NivelViagem } from '../config/viagens.ts';

export interface PontoPais { codigo: string; nome: string; lat: number; lon: number; fuso: number; fonte: string }

const RAIO = 6371.0088;
export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2;
  return 2 * RAIO * Math.asin(Math.min(1, Math.sqrt(h)));
}

let pontos: PontoPais[] = [];
let idx = new Map<string, number>();
/** Quilómetros (arredondados) de cada par. */
let KM = new Uint16Array(0);
const semPonto = new Set<string>();

/** Carrega os pontos (linhas de data/geo/paises.csv) e calcula a tabela. */
export function definirGeo(linhas: Record<string, string>[]) {
  pontos = linhas.filter((l) => l.codigo && Number.isFinite(+l.lat) && Number.isFinite(+l.lon)).map((l) => ({ codigo: l.codigo, nome: l.pais, lat: +l.lat, lon: +l.lon, fuso: +l.fuso || 0, fonte: l.fonte ?? '' }));
  idx = new Map(pontos.map((p, i) => [p.codigo, i]));
  const n = pontos.length;
  KM = new Uint16Array(n * n);
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) KM[a * n + b] = KM[b * n + a] = Math.round(haversine(pontos[a], pontos[b]));
  semPonto.clear();
}
export const pontosGeo = (): readonly PontoPais[] => pontos;
export const nomePais = (c: string): string => pontos[idx.get(c) ?? -1]?.nome ?? c;
/** Países pedidos que não têm ponto de referência (contam como próximos). */
export const paisesSemPonto = (): string[] => [...semPonto].sort();

export interface Viagem { de: string; para: string; km: number; fusos: number; classe: number }
/** Viagem entre dois países; `null` se é o mesmo país, um país próximo (< minimo_km) ou um país sem ponto. */
export function viagem(de: string, para: string): Viagem | null {
  if (de === para || !de || !para) return null;
  const a = idx.get(de), b = idx.get(para);
  if (a === undefined || b === undefined) { if (pontos.length) semPonto.add(a === undefined ? de : para); return null; }
  const km = KM[a * pontos.length + b];
  if (km < V.minimo_km) return null;
  return { de, para, km, fusos: difFusos(pontos[a].fuso, pontos[b].fuso), classe: V.classes.findIndex((c) => km < c.ate) };
}
/** Distância em linha recta e fusos (sem limiar), para mostrar. */
export function distancia(de: string, para: string): { km: number; fusos: number } | null {
  const a = idx.get(de), b = idx.get(para);
  return a === undefined || b === undefined ? null : { km: KM[a * pontos.length + b], fusos: Math.abs(difFusos(pontos[a].fuso, pontos[b].fuso)) };
}
/** Diferença de fusos com sinal (+ leste), pelo lado mais curto do globo. */
function difFusos(a: number, b: number): number { let d = b - a; if (d > 12) d -= 24; else if (d < -12) d += 24; return d; }

/** O que uma viagem faz ao corpo no dia em que se faz: recuperação (×) e fadiga (+), com o nível da viagem. */
export function efeitoViagem(v: Viagem | null, nivel: NivelViagem = 'normal'): { recuperacao: number; fadiga: number } {
  if (!v) return { recuperacao: 1, fadiga: 0 };
  const c = V.classes[v.classe], p = NIVEIS_VIAGEM[nivel].penalizacao;
  return { recuperacao: Math.max(0, 1 - (1 - c.recuperacao) * p), fadiga: c.fadiga * p };
}
/** Fusos que contam para o rendimento (acima dos livres; leste e oeste com o seu factor). */
export function fusosQueContam(v: Viagem | null): number {
  if (!v) return 0;
  return Math.max(0, Math.abs(v.fusos) - V.fusos.livres) * (v.fusos > 0 ? V.fusos.leste : V.fusos.oeste);
}
/** Dias antes do jogo em que se viaja. */
export const diasAntes = (v: Viagem, folga = Infinity) => (v.km >= V.dois_dias_km && folga > 2 ? 2 : 1);
