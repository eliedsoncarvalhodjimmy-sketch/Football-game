// npm run fm27:bilhetes — só os bilhetes de época reais (Prompt 35): lê data/fm27/bilhetes_epoca_reais.csv e preenche as
// colunas de packs-fm27/<país>/financas.csv, sem refazer a importação. Uso pessoal: fora do repositório.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { RAIZ_REPO } from '../data/fonteNode.ts';
import { aplicarBilhetesReais } from '../fm27/bilhetes.ts';

const pasta = join(RAIZ_REPO, F.pasta), saida = join(RAIZ_REPO, F.overlay), ler = (f: string) => readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
for (const f of [F.bilhetes, F.clubes_fm27]) if (!existsSync(join(pasta, f))) { console.error(`falta ${F.pasta}/${f}`); process.exit(1); }
const camada: Record<string, string> = {};
for (const p of readdirSync(saida)) for (const n of ['clubes.csv', 'financas.csv']) { const f = join(saida, p, n); if (!p.startsWith('_') && existsSync(f)) camada[`${p}/${n}`] = ler(f); }
const r = aplicarBilhetesReais(camada, ler(join(pasta, F.bilhetes)), ler(join(pasta, F.clubes_fm27)));
for (const [f, t] of Object.entries(r.mudados)) writeFileSync(join(saida, f), t);
console.log(`Bilhetes de época reais: ${r.ligados} clubes ligados pelo fm_uid, ${r.semClube.length} sem clube no jogo${r.semClube.length ? ` (${r.semClube.join(', ')})` : ''}.`);
