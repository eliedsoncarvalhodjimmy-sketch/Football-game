// Prompt 11B: tocar o vídeo da Champions — com som ao volume do canal `cutscene`; se o navegador recusar o `play()`
// com som, toca sem som (nunca bloqueia); e o fade curto do som ao saltar. Puro: só a forma mínima do <video>, para
// se testar em Node com um vídeo falso.
export interface VideoControlo { muted: boolean; volume: number; play(): Promise<void> | void; pause(): void }

export type ResultadoPlay = 'som' | 'mudo' | 'falhou';

/** Tenta tocar com som (volume 0 = já sem som); recusado → tenta sem som; recusado outra vez → 'falhou'. */
export async function tocarComSomOuMudo(v: VideoControlo, volume: number): Promise<ResultadoPlay> {
  const vol = Math.max(0, Math.min(1, volume));
  v.volume = vol;
  v.muted = vol <= 0;
  try { await v.play(); return v.muted ? 'mudo' : 'som'; } catch { /* som recusado (política de reprodução) */ }
  v.muted = true;
  try { await v.play(); return 'mudo'; } catch { return 'falhou'; }
}

/** Baixa o som do vídeo a 0 em `ms` e pausa-o (Saltar). `agendar` é injectável nos testes. */
export function fadeSaidaVideo(v: VideoControlo, ms: number, agendar: (f: () => void, ms: number) => unknown = setTimeout): Promise<void> {
  const passos = Math.max(1, Math.round(ms / 30)), v0 = v.volume;
  return new Promise((resolve) => {
    let i = 0;
    const passo = () => {
      i++;
      v.volume = Math.max(0, v0 * (1 - i / passos));
      if (i >= passos) { try { v.pause(); } catch { /* já parado */ } resolve(); return; }
      agendar(passo, ms / passos);
    };
    agendar(passo, ms / passos);
  });
}
