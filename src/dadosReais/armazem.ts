// Armazém dos dados reais no aparelho (DECISIONS 290): IndexedDB, só neste browser/aparelho. Sem importações do jogo
// (é lido no arranque, antes de config/fm27.ts). A camada importada fica num só registo; os metadados à parte (o ecrã
// inicial lê só estes, sem carregar dezenas de MB na interface).

const BD = 'futceo-dados-reais';
const LOJA = 'kv';

export interface MetaDadosReais {
  assinatura: string;
  importadoEm: string;
  jogadores: number;
  clubes: number;
  staff: number;
  /** Tamanho da camada (caracteres ≈ bytes). */
  bytes: number;
  /** Ficheiros lidos do zip. */
  lidos: string[];
  avisos: string[];
  /** O browser garantiu armazenamento persistente (não apaga sozinho quando falta espaço)? */
  persistente: boolean;
  /** Fase 2: edições do Editor de base de dados (totais guardados) e imagens (logos, fotos das edições). */
  edicoes?: { jogadores: number; staff: number; clubes: number; staffPorNome: number; novos: number; fotos: number } | null;
  logos?: number;
  imagensBytes?: number;
}

function abrir(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((res) => {
    const r = indexedDB.open(BD, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(LOJA); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
}

async function op<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest | void): Promise<T | null> {
  const db = await abrir();
  if (!db) return null;
  return new Promise((res, rej) => {
    const t = db.transaction(LOJA, modo);
    const pedido = f(t.objectStore(LOJA));
    t.oncomplete = () => { db.close(); res(pedido ? (pedido.result as T) ?? null : null); };
    t.onerror = () => { db.close(); rej(t.error ?? new Error('IndexedDB')); };
    t.onabort = () => { db.close(); rej(t.error ?? new Error('IndexedDB: espaço insuficiente ou gravação cancelada')); };
  });
}

export const lerMetaDadosReais = (): Promise<MetaDadosReais | null> => op<MetaDadosReais>('readonly', (s) => s.get('meta')).catch(() => null);
export const lerCamadaDadosReais = (): Promise<Record<string, string> | null> => op<Record<string, string>>('readonly', (s) => s.get('camada')).catch(() => null);
/** Imagens (logos, fotos das edições): caminho servido → bytes. */
export const lerImagensDadosReais = (): Promise<Record<string, Uint8Array> | null> => op<Record<string, Uint8Array>>('readonly', (s) => s.get('imagens')).catch(() => null);

/** Grava a camada, as imagens e os metadados na mesma transacção (ou fica tudo, ou nada). */
export async function gravarDadosReais(camada: Record<string, string>, meta: MetaDadosReais, imagens: Record<string, Uint8Array> = {}): Promise<void> {
  await op('readwrite', (s) => { s.put(camada, 'camada'); s.put(imagens, 'imagens'); s.put(meta, 'meta'); });
}

export async function apagarDadosReais(): Promise<void> {
  await op('readwrite', (s) => { s.delete('camada'); s.delete('imagens'); s.delete('meta'); });
}

/** Pede ao browser armazenamento persistente (no iPhone/iPad ajuda sobretudo com a app instalada no ecrã principal). */
export async function pedirPersistencia(): Promise<boolean> {
  const st = (globalThis.navigator as Navigator | undefined)?.storage;
  if (!st?.persist) return false;
  try { return (await st.persisted?.()) || (await st.persist()); } catch { return false; }
}

/** Espaço usado e disponível segundo o browser (estimativa), em bytes. */
export async function espacoAparelho(): Promise<{ usado: number; quota: number } | null> {
  const st = (globalThis.navigator as Navigator | undefined)?.storage;
  if (!st?.estimate) return null;
  try { const e = await st.estimate(); return { usado: e.usage ?? 0, quota: e.quota ?? 0 }; } catch { return null; }
}
