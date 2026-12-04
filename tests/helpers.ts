import { fontePacotes, temImportacaoFm27 } from '../src/data/fonteNode.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados, type Dados } from '../src/data/load.ts';
import { construirMundo, type World } from '../src/engine/world.ts';

const RAIZ = new URL('../packs/', import.meta.url).pathname;
let cache: Dados | null = null;

export async function dados(): Promise<Dados> {
  if (!cache) cache = await carregarDados(fontePacotes());
  return cache;
}

export async function mundo(semente = 2026): Promise<World> {
  // Recarrega para não partilhar objectos de clubes entre mundos.
  const d = await carregarDados(fontePacotes());
  return construirMundo(d, { semente, modo: 'teste' });
}

/** Mundo com os dados do FM27 (modo fm27 e importação feita): os testes do mundo fictício verificam então as regras do modo. */
export const COM_FM27 = DATA_SOURCE === 'fm27' && temImportacaoFm27();
