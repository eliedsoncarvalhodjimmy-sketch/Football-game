// npm run fm27:titulos — só os títulos reais dos clubes (Prompt 29): lê data/fm27/titulos_clubes.csv e a lista de clubes do
// save e escreve packs-fm27/_fm27/titulos.json, sem refazer a importação dos jogadores. Uso pessoal: fora do repositório.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FICHEIROS_FM27 as F } from '../config/fm27.ts';
import { RAIZ_REPO } from '../data/fonteNode.ts';
import { clubesDaCamada, converterTitulos } from '../fm27/titulos.ts';

const pasta = join(RAIZ_REPO, F.pasta), saida = join(RAIZ_REPO, F.overlay);
const ler = (f: string) => readFileSync(join(pasta, f), 'utf8').replace(/^\uFEFF/, '');
for (const f of [F.titulos, F.clubes_fm27, F.clubes_reais]) if (!existsSync(join(pasta, f))) { console.error(`falta ${F.pasta}/${f}`); process.exit(1); }
if (!existsSync(join(saida, F.meta, 'assinatura.json'))) { console.error('falta a importação dos dados (npm run fm27:importar)'); process.exit(1); }
const camada: Record<string, string> = {};
for (const p of readdirSync(saida)) { const f = join(saida, p, 'clubes.csv'); if (!p.startsWith('_') && existsSync(f)) camada[`${p}/clubes.csv`] = readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); }
const t0 = performance.now();
const { indice, relatorio: r } = converterTitulos(ler(F.titulos), clubesDaCamada(camada), ler(F.clubes_fm27), ler(F.clubes_reais));
const txt = JSON.stringify(indice);
writeFileSync(join(saida, F.meta, 'titulos.json'), txt);
console.log(`Títulos (${Math.round(performance.now() - t0)} ms, ${Math.round(Buffer.byteLength(txt) / 1024)} KB): ${r.lidas} linhas, ${r.repetidas} repetidas, ${r.comUid} com fm_uid, ${r.semUid} sem fm_uid`);
console.log(`  clubes do jogo com títulos ${r.clubesComTitulos} de ${r.clubes}; linhas com fm_uid de clubes fora do jogo ${r.foraDoJogo}; fm_uid desconhecidos ${r.uidsDesconhecidos.length}; clubes sem ligação ${indice.semLigacao.length}; com ano de fundação ${Object.keys(indice.fundacao).length}`);
