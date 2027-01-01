// Gravações (Prompt 5, Bloco A1): ranhuras por conta em IndexedDB. Cada gravação guarda o registo do jogo (semente,
// clube, perfil, semanas e comandos) e um resumo para a lista; carregar = reconstruir o jogo no worker.
// Sem IndexedDB (navegação privada, testes), as gravações ficam em memória durante a sessão.
import type { RegistoJogo } from '../jogo/sessao.ts';
import { apagarEstado, chaveEstado } from './estadoGravado.ts';

export interface Gravacao {
  conta: string;
  ranhura: number;
  clube: string;
  cores: [string, string];
  liga: string;
  data: string;
  epoca: string;
  semanas: number;
  /** Momento da gravação (relógio do aparelho). */
  gravadoEm: number;
  automatica: boolean;
  registo: RegistoJogo;
}

const BD = 'futceo-gravacoes', LOJA = 'ranhuras';
const memoria = new Map<string, Gravacao>();
const chave = (conta: string, r: number) => `${conta}/${r}`;

/** Uma só ligação (30/12/2026): antes abria-se outra a cada gravação (uma por dia simulado) e nenhuma se fechava. */
let ligacao: Promise<IDBDatabase | null> | null = null;
function abrir(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return (ligacao ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
      r.onsuccess = () => {
        // Fechada pelo sistema ou por outra versão: a próxima gravação volta a abrir.
        r.result.onclose = () => { ligacao = null; };
        r.result.onversionchange = () => { r.result.close(); ligacao = null; };
        ok(r.result);
      };
      r.onerror = () => { ligacao = null; ok(null); };
    } catch { ligacao = null; ok(null); }
  }));
}

async function tx<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await abrir();
  if (!db) return null;
  return new Promise((ok, erro) => {
    try {
      const t = db.transaction(LOJA, modo);
      const req = f(t.objectStore(LOJA));
      t.oncomplete = () => ok(req.result);
      t.onerror = () => erro(t.error);
      // Sem espaço no aparelho a transacção é cancelada: sem isto, a promessa nunca acabava e a simulação ficava presa.
      t.onabort = () => erro(t.error ?? new Error('gravação cancelada'));
    } catch (e) { ligacao = null; erro(e); }
  });
}

const estadoDe = (g: Gravacao) => chaveEstado(g.registo.semente, g.registo.clube, g.registo.sorteio);
/** O estado gravado de uma carreira (dezenas de MB) sai quando já nenhuma gravação é dessa carreira. */
async function largarEstado(g: Gravacao): Promise<void> {
  const k = estadoDe(g), todas = (await tx('readonly', (s) => s.getAll() as IDBRequest<Gravacao[]>)) ?? [...memoria.values()];
  if (!todas.some((x) => estadoDe(x) === k)) await apagarEstado(k);
}

export async function guardar(g: Gravacao): Promise<void> {
  const ch = chave(g.conta, g.ranhura), antes = memoria.get(ch) ?? (await tx('readonly', (s) => s.get(ch) as IDBRequest<Gravacao | undefined>)) ?? null;
  memoria.set(ch, g);
  await tx('readwrite', (s) => s.put(g, ch));
  if (antes && estadoDe(antes) !== estadoDe(g)) await largarEstado(antes); // outra carreira ocupou a ranhura
}

export async function listar(conta: string): Promise<Gravacao[]> {
  const todas = (await tx('readonly', (s) => s.getAll() as IDBRequest<Gravacao[]>)) ?? [...memoria.values()];
  return todas.filter((g) => g.conta === conta).sort((a, b) => a.ranhura - b.ranhura);
}

export async function apagar(conta: string, ranhura: number): Promise<void> {
  const g = memoria.get(chave(conta, ranhura)) ?? (await tx('readonly', (s) => s.get(chave(conta, ranhura)) as IDBRequest<Gravacao | undefined>)) ?? null;
  memoria.delete(chave(conta, ranhura));
  await tx('readwrite', (s) => s.delete(chave(conta, ranhura)));
  if (g) await largarEstado(g);
}

/** Primeira ranhura livre (1…n), ou null. */
export async function ranhuraLivre(conta: string, n: number): Promise<number | null> {
  const usadas = new Set((await listar(conta)).map((g) => g.ranhura));
  for (let r = 1; r <= n; r++) if (!usadas.has(r)) return r;
  return null;
}
