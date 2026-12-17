// Índice das caras do pack FM27 (uso pessoal; src/players/rostosFm27.ts). Lê as medidas de scripts/rostos/pack-fm27.py
// (data/fm27/rostos-fm27/medidas*.json) e escreve data/fm27/rostos-fm27/indice.json e packs-fm27/_fm27/rostos.json.
// Tom de pele 0–7 pelo tom do FM (nome do ficheiro); cor do cabelo pela cor medida no topo da cabeça (a mesma regra dos
// rostos ilustrados); com barba → staff, sem barba → jogadores; renderizações 3D antigas (pouco detalhe) → fora.
// Uso: npx tsx scripts/rostos/pack-fm27-indice.ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROSTOS_FM27 } from '../../src/config/rostosFm27.ts';
import { tomCabelo } from '../../src/players/rostosIlustrados.ts';
import type { IndiceRostosFm27, LinhaRostoFm27 } from '../../src/players/rostosFm27.ts';

interface Medida { i: number; nome: string; tom: number; barba: number; cabelo: string; detalhe: number }
const raiz = resolve(import.meta.dirname, '../..');
const pasta = resolve(raiz, 'data/fm27/rostos-fm27');
const medidas: Medida[] = readdirSync(pasta).filter((n) => /^medidas(-\d+)?\.json$/.test(n))
  .flatMap((n) => (JSON.parse(readFileSync(resolve(pasta, n), 'utf8')) as { rostos: Medida[] }).rostos)
  .sort((a, b) => a.i - b.i);
if (!medidas.length || medidas.some((m, k) => m.i !== k)) throw new Error('medidas em falta ou com buracos');

const TOM: Record<string, LinhaRostoFm27[1]> = { escuro: 'e', careca: 'e', medio: 'm', claro: 'c', ruivo: 'r' };
const rostos: LinhaRostoFm27[] = medidas.map((m) => [ROSTOS_FM27.tom_fm_para_pele[m.tom] ?? 3, TOM[tomCabelo(m.cabelo)],
  m.detalhe < ROSTOS_FM27.detalhe_minimo ? 'x' : m.barba >= ROSTOS_FM27.barba_staff ? 's' : 'j']);
const ind: IndiceRostosFm27 = { versao: 1, rostos };
writeFileSync(resolve(pasta, 'indice.json'), JSON.stringify(ind));
if (existsSync(resolve(raiz, 'packs-fm27/_fm27'))) writeFileSync(resolve(raiz, 'packs-fm27/_fm27/rostos.json'), JSON.stringify(ind));
const conta = (f: (r: LinhaRostoFm27) => boolean) => rostos.filter(f).length;
console.log(`${rostos.length} caras: ${conta((r) => r[2] === 'j')} jogadores, ${conta((r) => r[2] === 's')} staff, ${conta((r) => r[2] === 'x')} fora (3D)`);
for (let p = 0; p < 8; p++) console.log(`  pele ${p}: ${conta((r) => r[0] === p && r[2] === 'j')} jogadores, ${conta((r) => r[0] === p && r[2] === 's')} staff`);
