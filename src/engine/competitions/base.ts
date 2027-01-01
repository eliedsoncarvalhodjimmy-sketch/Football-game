// Tipos comuns das competições em execução.
import type { NivelViagem } from '../../config/viagens.ts';
import type { Jogo } from '../calendar/types.ts';

export interface Resultado {
  gc: number;
  gf: number;
  /** Houve prolongamento (golos do prolongamento já incluídos em gc/gf). */
  prol?: boolean;
  /** Penáltis [casa, fora]. */
  pen?: [number, number];
  /** 22/12/2026 (só no jogo do utilizador no motor 2D): golos do prolongamento [lado, jogador (−1 autogolo), minuto] e a
   *  série de penáltis [lado, jogador, marcou]. */
  extra?: { g: [0 | 1, number, number][]; p: [0 | 1, number, 0 | 1][] };
}

export interface ViagemJogo { para: string; km: number; fusos: number; nivel: NivelViagem }

export interface JogoR extends Jogo {
  /** Jogo que tem de ter vencedor (jogo único a eliminar ou 2.ª mão). */
  decisivo?: boolean;
  /** Na 2.ª mão: a 1.ª mão (casa/fora trocados). */
  ida?: JogoR;
  r?: Resultado;
  /** Golos esperados e remates de cada equipa (modo com jogadores). */
  est?: { xg: [number, number]; remates: [number, number] };
  /** Jogado no modo detalhado (motor 2D: o jogo do utilizador). */
  detalhado?: boolean;
  /** Dia absoluto (dias desde 1970-01-01), preenchido quando o jogo é simulado. */
  diaAbs?: number;
  /** Marcadores e expulsos de cada lado [casa, fora] (modo com jogadores; para a imprensa, Prompt 16). */
  ev?: { m: [number[], number[]]; v: [number[], number[]]; a?: [number[], number[]] };
  /** Viagens a países distantes de cada lado [casa, fora] (Prompt 32; ausente se nenhum viajou). */
  viagens?: [ViagemJogo | null, ViagemJogo | null];
  /** Público: [bilhetes, lotação desse dia] (Prompt 35; decidido antes de se jogar). */
  pub?: [number, number];
  /** Receita do jogo em casa do utilizador: [avulsos, hospitalidade] (€). */
  rec?: [number, number, number?];
  /** Fechado na carreira dos jogadores (contado uma vez; src/players/carreira.ts). */
  fechado?: 1;
}

export interface Competicao {
  id: string;
  nome: string;
  tipo: 'liga' | 'playoff' | 'barragem' | 'taca' | 'continental' | 'supertaca';
  /** Jogos marcados para a semana (pode criar a ronda seguinte quando a anterior terminou). */
  jogosDaSemana(semana: number): JogoR[];
  /** Regista um jogo já simulado. */
  registar(j: JogoR): void;
  terminada(): boolean;
  /** Jogos já marcados para a semana, sem criar rondas nem sortear nada (leitura para a interface). */
  jogosPrevistos?(semana: number): JogoR[];
  /** Os mesmos jogos, só os do clube e até à semana `ate`, juntos a `out` (sem criar listas: usa-se em cada jogo do mundo). */
  previstosDo?(semana: number, clube: number, out: JogoR[], ate?: number): void;
  /** Rondas ainda por sortear em que o clube jogará se continuar em prova (semana e dias possíveis; leitura para o
   *  calendário, 16/12/2026). */
  rondasFuturas?(clube: number): RondaFutura[];
}

export interface RondaFutura { semana: number; dias: number[]; ronda: number; final: boolean }

/** Vencedor de um jogo decisivo (considera a 1.ª mão, prolongamento e penáltis). */
export function vencedor(j: JogoR): number {
  const r = j.r!;
  let c = r.gc;
  let f = r.gf;
  if (j.ida) {
    // Na ida, a equipa da casa da 2.ª mão jogou fora.
    c += j.ida.r!.gf;
    f += j.ida.r!.gc;
  }
  if (c !== f) return c > f ? j.casa : j.fora;
  if (!r.pen) throw new Error(`jogo decisivo sem vencedor: ${j.comp} ${j.casa}-${j.fora}`);
  return r.pen[0] > r.pen[1] ? j.casa : j.fora;
}

export function perdedor(j: JogoR): number {
  return vencedor(j) === j.casa ? j.fora : j.casa;
}
