// Prompt 11B: relógio mestre da Champions com vídeo — `video.currentTime` enquanto o vídeo corre; depois do fim,
// a duração do vídeo + o tempo decorrido desde que acabou (o último fotograma fica parado até ao fade). Puro: recebe
// só a forma mínima do <video> e um `agora()` em ms (injectável nos testes).
import type { FonteTempo } from './relogio.ts';

export interface VideoTempo { readonly currentTime: number; readonly ended: boolean }

export class RelogioVideo implements FonteTempo {
  private fimMs: number | null = null;

  constructor(private video: VideoTempo, private duracaoVideo: number, private agora: () => number = () => performance.now()) {}

  /** O <video> disparou `ended` (também se deteta sozinho, por `video.ended`). */
  acabou() { if (this.fimMs === null) this.fimMs = this.agora(); }

  t(): number {
    if (this.video.ended) this.acabou();
    if (this.fimMs !== null) return this.duracaoVideo + (this.agora() - this.fimMs) / 1000;
    return this.video.currentTime;
  }

  tempoCanal(): number { return this.t(); }
}
