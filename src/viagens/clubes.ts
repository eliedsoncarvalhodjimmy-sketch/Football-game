// Viagens distantes dos clubes (Prompt 32, secção 3): país onde se joga, ida e volta de cada lado, nível da viagem e custo.
// Só leitura do estado; o que a viagem faz ao corpo aplica-se em src/match/carga.ts.
import { VIAGENS as V, NIVEIS_VIAGEM, CUSTO_VIAGEM as CV, VIAGEM_IA as IA, type NivelViagem } from '../config/viagens.ts';
import { sedeDoJogo } from '../competicoes/finaisUefa/motor.ts';
import { diasAntes, efeitoViagem, fusosQueContam, viagem, type Viagem } from './geo.ts';
import type { ViagemDia } from '../match/carga.ts';
import type { World } from '../engine/world.ts';

/** Viagem de um clube para um jogo num país distante. */
export interface ViagemClube extends Viagem { nivel: NivelViagem; ida: ViagemDia; volta: ViagemDia }

/** País onde se joga: o do clube da casa ou, nas finais em campo neutro com sede, o do estádio. */
export function paisDoJogo(w: World, j: { comp: string; casa: number; neutro?: boolean }, epoca: number, dia: number): string {
  if (j.neutro) { const s = sedeDoJogo(w, j.comp, epoca, dia); if (s?.pais) return s.pais; }
  return w.clubes[j.casa].pais;
}

/** Dia de viagem: o que faz à recuperação e à fadiga e até quando o corpo se adapta aos fusos. */
export function diaDeViagem(v: Viagem, dia: number, nivel: NivelViagem, adaptados = Infinity): ViagemDia {
  const e = efeitoViagem(v, nivel);
  // Na volta só se readapta aos fusos a que já se tinha habituado (um por dia fora).
  const f = Math.max(0, Math.min(fusosQueContam(v), adaptados - V.fusos.livres));
  return { dia, recuperacao: e.recuperacao, fadiga: e.fadiga, jetAte: f > 0 ? dia + Math.ceil(f) : 0, km: v.km };
}

/** Ida e volta entre dois países para um jogo no dia `dia` (null: mesmo país ou país próximo, sem efeito nenhum). */
export function idaEVolta(de: string, para: string, dia: number, nivel: NivelViagem, descanso = Infinity): { v: Viagem; ida: ViagemDia; volta: ViagemDia } | null {
  const v = viagem(de, para);
  if (!v) return null;
  const antes = diasAntes(v, descanso - 1);
  return { v, ida: diaDeViagem(v, dia - antes, nivel), volta: diaDeViagem(v, dia + 1, nivel, antes + 1) };
}

/** Nível da viagem: o que o presidente escolheu (no clube dele) ou, nos outros, pela riqueza e pela importância do jogo. */
export function nivelDaViagem(w: World, c: number, importancia: number): NivelViagem {
  const m = w.motor;
  if (m && c === m.clubeUtilizador && m.nivelViagem && m.nivelViagem !== 'auto') return m.nivelViagem;
  const r = c < (w.economia?.clubes.n ?? 0) ? w.economia!.clubes.receitaPrevista[c] : 0;
  if (r >= IA.fretado_sempre || (r >= IA.fretado.receita && importancia >= IA.fretado.importancia)) return 'fretado';
  return r < IA.economico.receita && importancia < IA.economico.importancia ? 'economico' : 'normal';
}

export function viagemDoClube(w: World, c: number, pais: string, dia: number, importancia: number, descanso: number): ViagemClube | null {
  const de = w.clubes[c].pais;
  if (de === pais) return null;
  const nivel = nivelDaViagem(w, c, importancia), x = idaEVolta(de, pais, dia, nivel, descanso);
  return x ? { ...x.v, nivel, ida: x.ida, volta: x.volta } : null;
}

/** Custo (ida e volta da comitiva, €) de uma viagem distante, antes da riqueza do país. */
export const custoViagem = (km: number, nivel: NivelViagem) => (CV.fixo + CV.por_km * km) * NIVEIS_VIAGEM[nivel].custo;
