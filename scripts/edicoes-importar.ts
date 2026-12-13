// Importa o edicoes.json do Editor de base de dados (claude.ai; DECISIONS 273). Uso pessoal: tudo vai para
// data/fm27/edicoes/ (fora do repositório) e para packs-fm27/_fm27/edicoes.json (só no modo fm27; nunca no pacote publicável).
// Uso: npx tsx scripts/edicoes-importar.ts <caminho/edicoes.json>
// Lê edicoes.jogador e edicoes.staff (por fm_uid), edicoes.clube (por id_clube_folhas) e staff_por_nome (por nome).
// Guarda todos os campos de cada entrada; as fotos saem do JSON para ficheiros (data/fm27/edicoes/fotos/) e ficam com o caminho.
// Junta-se ao que já foi importado (o ficheiro novo ganha, campo a campo).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../src/data/csv.ts';
import type { IndiceEdicoes } from '../src/players/fotosEditadas.ts';
import { converterEdicoes, type ContextoEdicoes } from '../src/fm27/edicoes.ts';
import { readdirSync } from 'node:fs';

const ent = process.argv[2];
if (!ent) { console.error('Uso: npx tsx scripts/edicoes-importar.ts <edicoes.json>'); process.exit(1); }
const raiz = resolve(import.meta.dirname, '..');
const pasta = resolve(raiz, 'data/fm27/edicoes');
const d = JSON.parse(readFileSync(ent, 'utf8'));
for (const s of ['j', 's', 'c', 'n']) mkdirSync(resolve(pasta, 'fotos', s), { recursive: true });

const fInd = resolve(pasta, 'indice.json');
const anterior: IndiceEdicoes | null = existsSync(fInd) ? JSON.parse(readFileSync(fInd, 'utf8')) : null;

// Nome original do staff (para o registo de mudanças de nome).
const nomeStaff = new Map<string, string>();
const fStaff = resolve(raiz, 'data/fm27/futceo_staff_fm27.csv');
if (existsSync(fStaff)) for (const r of parseCsv(readFileSync(fStaff, 'utf8').replace(/^\uFEFF/, ''))) nomeStaff.set(r.fm_uid, r.nome);

// Ids existentes nos pacotes do fm27 (para avisar dos uid que não existem) e clubes por liga + nome do FM27.
const pk = resolve(raiz, 'packs-fm27');
const idsJog = new Set<string>(), clubes: ContextoEdicoes['clubes'] = [];
for (const p of existsSync(pk) ? readdirSync(pk) : []) {
  const f = (n: string) => resolve(pk, p, n);
  if (existsSync(f('players.csv'))) for (const r of parseCsv(readFileSync(f('players.csv'), 'utf8'))) idsJog.add(r.fm_uid);
  if (existsSync(f('clubes.csv'))) for (const r of parseCsv(readFileSync(f('clubes.csv'), 'utf8'))) clubes.push({ pacote: p, id: r.id, liga: r.liga, pais: r.pais, nomes: [r.fm27, r.nome, r.nome_curto].filter(Boolean) });
}
// A conversão é a mesma da importação no aparelho (src/fm27/edicoes.ts); aqui as fotos vão para ficheiros.
const { ind, fotos, conta, naoEncontrados } = converterEdicoes(d, anterior, { nomeStaff, idsJog, clubes });
for (const [rel, bytes] of fotos) writeFileSync(resolve(pasta, 'fotos', rel), bytes);
writeFileSync(fInd, JSON.stringify(ind, null, 1));
// Cópia para o pacote do fm27 (o importador do FM27 volta a copiá-la quando refaz packs-fm27/).
if (existsSync(resolve(raiz, 'packs-fm27/_fm27'))) writeFileSync(resolve(raiz, 'packs-fm27/_fm27/edicoes.json'), JSON.stringify(ind));
console.log(`Importado: jogadores ${conta.jogador}, staff ${conta.staff}, clubes ${conta.clube}, staff por nome ${conta.staffPorNome}, jogadores novos ${conta.novos}.`);
console.log(naoEncontrados.length ? `Não encontrados: ${naoEncontrados.join(', ')}` : 'Todos os uid encontrados.');
console.log(`Total guardado: jogadores ${Object.keys(ind.jogador).length}, staff ${Object.keys(ind.staff).length}, clubes ${Object.keys(ind.clube).length}, staff por nome ${Object.keys(ind.staffPorNome).length}.`);
for (const [uid, e] of Object.entries(ind.staff)) if (e.nome && e.nome !== e.nome_original) console.log(`  nome: ${e.nome_original ?? uid} → ${e.nome}`);
