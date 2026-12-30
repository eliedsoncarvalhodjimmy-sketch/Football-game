// Substituto de GlobSource.ts na APK (vite.config.ts): os mesmos dados, lidos de um ficheiro da app em vez de irem no código.
// O ficheiro fica em memória só enquanto se lê; ao fim de uns segundos sem uso larga-se.
import type { DataSource } from './DataSource.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { INTERFACE } from '../config/interface.ts';
import { ficheirosDadosReais } from '../dadosReais/runtime.ts';
import { LeitorDados } from './pacoteDados.ts';

declare const __FUTCEO_DADOS__: string;

let aberto: Promise<LeitorDados> | null = null;
let largar: ReturnType<typeof setTimeout> | undefined;
/** Endereço do ficheiro (ao lado do código, em assets/). */
const endereco = () => { const aqui = import.meta.url; return new URL(__FUTCEO_DADOS__, aqui).href; };

function abrir(): Promise<LeitorDados> {
  clearTimeout(largar);
  largar = setTimeout(() => { aberto = null; }, INTERFACE.dados_largar_ms);
  return (aberto ??= (async () => {
    const r = await fetch(endereco());
    if (!r.ok) throw new Error(`Dados do jogo em falta (${r.status}).`);
    return new LeitorDados(new Uint8Array(await r.arrayBuffer()));
  })().catch((e) => { aberto = null; throw e; }));
}

export class GlobSource implements DataSource {
  private readonly soBase: boolean;
  /** `soBase`: só os pacotes de packs/ (a base que o importador do FM27 precisa). */
  constructor(opcoes: { soBase?: boolean } = {}) { this.soBase = !!opcoes.soBase; }
  /** A importação feita no aparelho (DECISIONS 290) tem prioridade sobre a da construção local. */
  private get comReais() { return !this.soBase && DATA_SOURCE === 'fm27'; }
  private async caminhos(): Promise<Set<string>> {
    const todos = (await abrir()).caminhos(), s = new Set(todos.filter((k) => k.startsWith('/packs/')));
    if (this.comReais) for (const k of Object.keys(ficheirosDadosReais() ?? {}).concat(ficheirosDadosReais() ? [] : todos)) if (k.startsWith('/packs-fm27/')) s.add(k.replace(/^\/packs-fm27\//, '/packs/'));
    return s;
  }
  async listarPacotes(): Promise<string[]> {
    const s = new Set<string>();
    for (const k of await this.caminhos()) s.add(k.split('/')[2]);
    return [...s].sort();
  }
  async lerTexto(pacote: string, caminho: string): Promise<string | null> {
    const l = await abrir();
    if (pacote === '_geo') return l.texto(`/data/geo/${caminho}`);
    const k = `/${pacote}/${caminho}`, ap = ficheirosDadosReais();
    const cima = this.comReais ? (ap ? ap[`/packs-fm27${k}`] ?? null : l.texto(`/packs-fm27${k}`)) : null;
    return cima ?? l.texto(`/packs${k}`);
  }
  async listarFicheiros(pacote: string, subpasta: string): Promise<string[]> {
    const pref = `/packs/${pacote}/${subpasta}/`;
    return [...(await this.caminhos())].filter((k) => k.startsWith(pref)).map((k) => k.slice(pref.length)).sort();
  }
}
