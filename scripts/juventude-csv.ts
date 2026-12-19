// Prompt 24: converte os CSV editáveis de src/config/juventude/ (índice juvenil, diáspora, países) em dados.json, lido
// pelo motor (o mesmo ficheiro serve o navegador, o worker e as ferramentas da linha de comandos).
// Uso: npx tsx scripts/juventude-csv.ts   (o teste tests/juventude.test.ts falha se o JSON não bater com os CSV)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lerCsvJuventude } from '../src/academia/csvJuventude.ts';

const pasta = resolve(import.meta.dirname, '../src/config/juventude');
// As colunas de texto longo (fonte, nota) ficam só nos CSV.
const ler = (n: string) => lerCsvJuventude(readFileSync(resolve(pasta, n), 'utf8')).map((l) => { const { fonte: _f, nota: _n, ...r } = l; void _f; void _n; return r; });
const dados = { indice: ler('indice_juvenil_paises.csv'), diaspora: ler('diaspora_pesos.csv'), paises: ler('paises.csv') };
writeFileSync(resolve(pasta, 'dados.json'), JSON.stringify(dados));
console.log(`dados.json: ${dados.indice.length} países, ${dados.diaspora.length} pesos de diáspora`);
