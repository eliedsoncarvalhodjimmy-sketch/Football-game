// Adaptador para o browser: os pacotes são empacotados pelo Vite no build.
// Modo fm27 (Prompt 13): os ficheiros de packs-fm27/ (importação local, fora do repositório) sobrepõem-se aos de packs/.
import type { DataSource } from './DataSource.ts';
import { DATA_SOURCE } from '../config/fm27.ts';

const base = import.meta.glob('/packs/**/*.{json,csv}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const fm27 = import.meta.glob('/packs-fm27/**/*.{json,csv}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const cima: Record<string, string> = DATA_SOURCE === 'fm27' ? Object.fromEntries(Object.entries(fm27).map(([k, v]) => [k.replace(/^\/packs-fm27\//, '/packs/'), v])) : {};
const ficheiros: Record<string, string> = { ...base, ...cima };

export class GlobSource implements DataSource {
  async listarPacotes(): Promise<string[]> {
    const s = new Set<string>();
    for (const k of Object.keys(ficheiros)) s.add(k.split('/')[2]);
    return [...s].sort();
  }
  async lerTexto(pacote: string, caminho: string): Promise<string | null> {
    return ficheiros[`/packs/${pacote}/${caminho}`] ?? null;
  }
  async listarFicheiros(pacote: string, subpasta: string): Promise<string[]> {
    const pref = `/packs/${pacote}/${subpasta}/`;
    return Object.keys(ficheiros).filter((k) => k.startsWith(pref)).map((k) => k.slice(pref.length)).sort();
  }
}
