// Fonte dos pacotes em Node (CLI, testes, benchmark): packs/ e, no modo fm27 com a importação feita, packs-fm27/ por cima.
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { LocalFileSource } from './LocalFileSource.ts';
import { CamadaSource } from './CamadaSource.ts';
import type { DataSource } from './DataSource.ts';
import { DATA_SOURCE, FONTE_PEDIDA, FICHEIROS_FM27 } from '../config/fm27.ts';

/** Raiz do repositório (a partir deste ficheiro). */
export const RAIZ_REPO = new URL('../../', import.meta.url).pathname;

/** Há importação do FM27 (packs-fm27/_fm27/assinatura.json)? */
export function temImportacaoFm27(raiz = RAIZ_REPO): boolean {
  return existsSync(join(raiz, FICHEIROS_FM27.overlay, FICHEIROS_FM27.meta, 'assinatura.json'));
}

let avisado = false;
export function fontePacotes(raizPacks = join(RAIZ_REPO, 'packs'), raiz = RAIZ_REPO): DataSource {
  const base = new LocalFileSource(raizPacks);
  if (FONTE_PEDIDA !== 'fm27') return base;
  if (DATA_SOURCE !== 'fm27' || !temImportacaoFm27(raiz)) {
    if (!avisado && !process.env.VITEST) console.warn('[FutCEO] modo fm27 sem importação (packs-fm27/): clubes e jogadores gerados. Corre `npm run fm27:importar`.');
    avisado = true;
    return base;
  }
  return new CamadaSource(base, new LocalFileSource(join(raiz, FICHEIROS_FM27.overlay)));
}

/** Relatórios escritos com dados do FM27 (nomes reais) vão para docs/relatorios/privado/ (fora do repositório). */
export function pastaRelatorio(caminho: string): string {
  if (DATA_SOURCE !== 'fm27' || !temImportacaoFm27() || caminho.includes('/relatorios/privado/')) return caminho;
  const p = caminho.replace('/docs/relatorios/', '/docs/relatorios/privado/');
  mkdirSync(dirname(p), { recursive: true });
  return p;
}
