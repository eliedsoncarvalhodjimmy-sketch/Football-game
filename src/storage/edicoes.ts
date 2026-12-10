// Edições do utilizador (Prompt 17): a camada fica em IndexedDB (sobrevive a actualizar a app e a reimportar dados) e a
// tranca do editor (palavra-passe, só como hash) desbloqueia uma vez por sessão. Sem IndexedDB, fica em memória.
import { camadaVazia, sha256, type CamadaEdicoes } from '../editor/camada.ts';
import { EDITOR_SENHA_SHA256 } from '../config/editor.ts';

const BD = 'futceo-edicoes', LOJA = 'camada', CHAVE = 'principal';
let memoria: CamadaEdicoes | null = null;

function abrir(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((ok) => {
    try {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}

export async function lerCamada(): Promise<CamadaEdicoes> {
  const db = await abrir();
  if (!db) return memoria ?? camadaVazia();
  return new Promise((ok) => {
    const req = db.transaction(LOJA, 'readonly').objectStore(LOJA).get(CHAVE);
    req.onsuccess = () => ok((req.result as CamadaEdicoes | undefined) ?? memoria ?? camadaVazia());
    req.onerror = () => ok(memoria ?? camadaVazia());
  });
}

export async function guardarCamada(c: CamadaEdicoes): Promise<void> {
  memoria = c;
  const db = await abrir();
  if (!db) return;
  await new Promise<void>((ok) => {
    const t = db.transaction(LOJA, 'readwrite');
    t.objectStore(LOJA).put(c, CHAVE);
    t.oncomplete = () => ok();
    t.onerror = () => ok();
  });
}

// ---- Tranca do editor
const SESSAO = 'futceo.editor.aberto', SENHA = 'futceo.editor.senha';
const ler = (s: Storage, k: string) => { try { return s.getItem(k); } catch { return null; } };
const gravar = (s: Storage, k: string, v: string) => { try { s.setItem(k, v); } catch { /* sem armazenamento: vale só nesta sessão */ } };

/** Editor desbloqueado nesta sessão (a palavra-passe pede-se uma vez por sessão). */
export const editorDesbloqueado = () => ler(sessionStorage, SESSAO) === '1';
export const bloquearEditor = () => { try { sessionStorage.removeItem(SESSAO); } catch { /* nada */ } };

export async function desbloquearEditor(senha: string): Promise<boolean> {
  const certo = ler(localStorage, SENHA) ?? EDITOR_SENHA_SHA256;
  if ((await sha256(senha)) !== certo) return false;
  gravar(sessionStorage, SESSAO, '1');
  return true;
}

/** Muda a palavra-passe (guarda-se só o hash). Devolve false se a antiga estiver errada. */
export async function mudarSenhaEditor(antiga: string, nova: string): Promise<boolean> {
  const certo = ler(localStorage, SENHA) ?? EDITOR_SENHA_SHA256;
  if ((await sha256(antiga)) !== certo || nova.length < 4) return false;
  gravar(localStorage, SENHA, await sha256(nova));
  return true;
}
