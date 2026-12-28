// Adaptador para o browser: os pacotes são empacotados pelo Vite no build.
// Modo fm27 (Prompt 13): os ficheiros de packs-fm27/ (importação local, fora do repositório) sobrepõem-se aos de packs/.
import type { DataSource } from './DataSource.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { ficheirosFm27 } from './globFm27.ts';
import { ficheirosDadosReais } from '../dadosReais/runtime.ts';

const base = import.meta.glob('/packs/**/*.{json,csv}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const geo = import.meta.glob('/data/geo/*.csv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
// A importação feita no aparelho (DECISIONS 290) tem prioridade sobre a da construção local.
const fm27 = ficheirosDadosReais() ?? ficheirosFm27;
const cima: Record<string, string> = DATA_SOURCE === 'fm27' ? Object.fromEntries(Object.entries(fm27).map(([k, v]) => [k.replace(/^\/packs-fm27\//, '/packs/'), v])) : {};
const comCima: Record<string, string> = { ...base, ...cima };

export class GlobSource implements DataSource {
  private readonly ficheiros: Record<string, string>;
  /** `soBase`: só os pacotes de packs/ (a base que o importador do FM27 precisa). */
  constructor(opcoes: { soBase?: boolean } = {}) { this.ficheiros = opcoes.soBase ? base : comCima; }
  async listarPacotes(): Promise<string[]> {
    const s = new Set<string>();
    for (const k of Object.keys(this.ficheiros)) s.add(k.split('/')[2]);
    return [...s].sort();
  }
  async lerTexto(pacote: string, caminho: string): Promise<string | null> {
    if (pacote === '_geo') return geo[`/data/geo/${caminho}`] ?? null;
    return this.ficheiros[`/packs/${pacote}/${caminho}`] ?? null;
  }
  async listarFicheiros(pacote: string, subpasta: string): Promise<string[]> {
    const pref = `/packs/${pacote}/${subpasta}/`;
    return Object.keys(this.ficheiros).filter((k) => k.startsWith(pref)).map((k) => k.slice(pref.length)).sort();
  }
}
