// Estado do motor de jogo no mundo: treinadores e cache de ratings.
import type { NivelViagem } from '../config/viagens.ts';
import type { Treinador } from '../coaches/store.ts';
import { CacheRatings } from './ratings.ts';
import type { PlayerStore } from '../players/store.ts';
import type { Rng } from '../core/rng.ts';
import type { Lado } from './rapido.ts';
import type { Resumo2D } from './jogo2d.ts';
import type { TipoMarcador } from '../config/accoes.ts';
import { novaRelacao, recuperarSemana, sugerir, type RelacaoTreinador, type Sugestao, type ResultadoSugestao, type Decisao } from '../coaches/interferencia.ts';
import type { OrientacaoOnze } from './onze.ts';
import type { RegistoStaffJogo } from './staffJogo.ts';

/** Orientação do presidente ao treinador (18/12/2026) e a decisão dele. */
/** Prompt 32: poupar um jogador, limitar-lhe os minutos (`minutos`), prioridade entre competições e política de rotação (`alvo`). */
export interface OrientacaoDada { tipo: 'jogador' | 'jovens' | 'academia' | 'formacao' | 'poupar' | 'limitar' | 'prioridade' | 'rotacao' | 'mais_forte' | 'rodar'; j?: number;
  /** Ordem do presidente (01/01/2027): cumpre-se sempre; `umJogo` = só no próximo jogo oficial; `alteracoes` feitas no último jogo. */ ordem?: boolean; umJogo?: boolean; alteracoes?: number; formacao?: string; alvo?: string; minutos?: number;
  /** Razão do treinador quando recusa ou aceita só em parte. */ motivo?: string; decisao: Decisao; dia: number;
  /** Desde o pedido (30/12/2026): jogos em que podia jogar, titularidades, utilizações e minutos (num grupo, a soma de todos). */ jogos?: number; tit?: number; usados?: number; min?: number; /** Treinador que decidiu (com outro treinador deixa de valer). */ treinador: string }

export class MotorMundo {
  cache = new CacheRatings();
  /** Correcção provisória da deriva dos plantéis (pontos de força, por clube; ver DERIVA_PLANTEL). */
  correcao: Float32Array;
  /** Clube do utilizador (−1 = nenhum: mundo sem interface) e a sua relação com o treinador. */
  clubeUtilizador = -1;
  relacao: RelacaoTreinador | null = null;
  /** Sugestão do utilizador para o próximo jogo do seu clube (consumida pelo jogo). */
  sugestao: Sugestao | null = null;
  ultimaDecisao: ResultadoSugestao | null = null;
  /** Orientações activas ao treinador do clube do utilizador (as recusadas também ficam, para o histórico). */
  orientacoes: OrientacaoDada[] = [];
  /** Fase a que o presidente pediu mais treino (o treinador aceitou), e até quando (Prompt 31). */
  focoTreino: { fase: string; ate: number; decisao: 'aceita' | 'parcial' | 'ignora' } | null = null;
  /** Como viaja o clube do utilizador para países distantes (Prompt 32): 'auto' = o clube decide pela importância do jogo. */
  nivelViagem: NivelViagem | 'auto' = 'auto';
  /** O staff no último jogo do clube do utilizador (pós-jogo). */
  staffUltimoJogo: RegistoStaffJogo | null = null;
  /** Marcadores de bolas paradas escolhidos pelo utilizador no seu clube (índice do jogador; ausente = o treinador escolhe pelo valor da acção). */
  marcadores: Partial<Record<TipoMarcador, number>> = {};
  /** Marcador fixo de um clube (só o do utilizador tem). */
  marcadorFixo(c: number, tipo: TipoMarcador): number | undefined {
    return c === this.clubeUtilizador ? this.marcadores[tipo] : undefined;
  }
  /** Fase 6 do motor 2D: joga no modo detalhado os jogos do clube do utilizador (definido pela sessão; null = todos no
   *  modo rápido). Recebe os lados preparados e a chave do jogo; devolve o resumo do jogo 2D. */
  jogo2d: ((casa: Lado, fora: Lado, neutro: boolean, dia: number, chave: string) => Resumo2D) | null = null;
  constructor(public treinadores: Treinador[]) {
    this.correcao = new Float32Array(treinadores.length);
  }

  definirClubeUtilizador(c: number) {
    this.clubeUtilizador = c;
    this.relacao = novaRelacao(this.treinadores[c]);
  }

  semana() {
    if (this.relacao) recuperarSemana(this.treinadores[this.clubeUtilizador], this.relacao);
  }

  /** Usada por prepararLado: aplica a sugestão pendente ao clube do utilizador. */
  consumirSugestao(st: PlayerStore, plantel: number[], dia: number, rng: Rng, orient?: OrientacaoOnze): ResultadoSugestao | null {
    if (!this.sugestao || !this.relacao) return null;
    const r = sugerir(st, plantel, this.treinadores[this.clubeUtilizador], this.relacao, this.sugestao, dia, rng, this.cache, orient);
    this.sugestao = null;
    this.ultimaDecisao = r;
    return r;
  }
}
