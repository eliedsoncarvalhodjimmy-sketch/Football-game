// Estado gravado das carreiras (18/12/2026; ver src/jogo/instantaneo.ts), no IndexedDB do worker: um por carreira
// (semente + clube), o mais recente. Gravar é síncrono até à clonagem (put), o resto corre em fundo. Sem IndexedDB
// (testes, navegação privada), fica em memória com structuredClone (a mesma clonagem).
import type { EstadoGravado } from '../jogo/instantaneo.ts';

const BD = 'futceo-estado', LOJA = 'estado';
const memoria = new Map<string, EstadoGravado>();
let db: IDBDatabase | null = null;
let aAbrir: Promise<IDBDatabase | null> | null = null;

/** Abre a base (uma vez). Até estar aberta, gravar não faz nada. */
export function abrirEstados(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return (aAbrir ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => { db = r.result; ok(db); };
      r.onerror = () => ok(null);
    } catch { ok(null); }
  }));
}

/** A meta de cada estado também fica à parte (19/12/2026): lê-se sem abrir o estado inteiro. */
const META = '#meta';

export const chaveEstado = (semente: number, clube: string, sorteio?: number) => `${semente}|${clube}${sorteio === undefined ? '' : `|${sorteio}`}`;

/** Grava (substitui) o estado da carreira. A clonagem acontece já; devolve quando a escrita acaba (ou falha). */
export function gravarEstado(chave: string, e: EstadoGravado): Promise<boolean> {
  if (typeof indexedDB === 'undefined') { memoria.set(chave, structuredClone(e)); return Promise.resolve(true); }
  if (!db) { void abrirEstados(); return Promise.resolve(false); }
  try {
    const t = db.transaction(LOJA, 'readwrite');
    t.objectStore(LOJA).put(e, chave);
    t.objectStore(LOJA).put(e.meta, chave + META);
    return new Promise((ok) => { t.oncomplete = () => ok(true); t.onerror = () => ok(false); t.onabort = () => ok(false); });
  } catch { return Promise.resolve(false); }
}

export async function lerEstado(chave: string): Promise<EstadoGravado | null> {
  if (typeof indexedDB === 'undefined') { const e = memoria.get(chave); return e ? structuredClone(e) : null; }
  const d = await abrirEstados();
  if (!d) return null;
  return new Promise((ok) => {
    try {
      const r = d.transaction(LOJA, 'readonly').objectStore(LOJA).get(chave);
      r.onsuccess = () => ok((r.result as EstadoGravado | undefined) ?? null);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}

/** Só a meta do estado (null se não houver; as gravações anteriores a 19/12/2026 não a têm à parte). */
export async function lerMetaEstado(chave: string): Promise<EstadoGravado['meta'] | null> {
  if (typeof indexedDB === 'undefined') return memoria.get(chave)?.meta ?? null;
  const d = await abrirEstados();
  if (!d) return null;
  return new Promise((ok) => {
    try {
      const r = d.transaction(LOJA, 'readonly').objectStore(LOJA).get(chave + META);
      r.onsuccess = () => ok((r.result as EstadoGravado['meta'] | undefined) ?? null);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}

export async function apagarEstado(chave: string): Promise<void> {
  memoria.delete(chave);
  const d = await abrirEstados();
  if (!d) return;
  await new Promise<void>((ok) => { try { const t = d.transaction(LOJA, 'readwrite'); t.objectStore(LOJA).delete(chave); t.objectStore(LOJA).delete(chave + META); t.oncomplete = () => ok(); t.onerror = () => ok(); } catch { ok(); } });
}
