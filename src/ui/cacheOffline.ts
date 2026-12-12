// Prompt 11B: pedir ao service worker para guardar ficheiros grandes (vídeo da Champions, músicas) na cache —
// cache-first daí em diante. Usado na véspera de um dia de Champions (só o vídeo) e no botão "Descarregar pacote de
// áudio" das Definições (todos os sons do manifesto + o vídeo). Sem service worker (ex.: npm run dev): não faz nada.
import { urlVideoChampions } from './cutsceneVideo.ts';

/** Pede ao service worker para guardar estes URLs; `false` se não houver service worker a controlar a página. */
export function guardarNaCache(urls: string[]): boolean {
  const sw = typeof navigator !== 'undefined' ? navigator.serviceWorker?.controller : null;
  if (!sw || !urls.length) return false;
  sw.postMessage({ tipo: 'guardar', urls: urls.map((u) => new URL(u, location.href).href) });
  return true;
}

/** Todos os ficheiros do pacote de áudio (lidos do manifesto) + o vídeo da Champions. */
export async function urlsPacoteAudio(baseUrl = ''): Promise<string[]> {
  let itens: { ficheiro: string }[] = [];
  try { const r = await fetch(`${baseUrl}audio/audio.json`); if (r.ok) itens = await r.json(); } catch { /* sem manifesto */ }
  return [...itens.map((i) => `${baseUrl}audio/${i.ficheiro}`), urlVideoChampions(baseUrl)];
}
