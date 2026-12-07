// Importa o edicoes.json do Editor de base de dados (claude.ai; DECISIONS 273). Uso pessoal: tudo vai para
// data/fm27/edicoes/ (fora do repositório) e para packs-fm27/_fm27/edicoes.json (só no modo fm27; nunca no pacote publicável).
// Uso: npx tsx scripts/edicoes-importar.ts <caminho/edicoes.json>
// Lê edicoes.jogador e edicoes.staff (por fm_uid), edicoes.clube (por id_clube_folhas) e staff_por_nome (por nome).
// Guarda todos os campos de cada entrada; as fotos saem do JSON para ficheiros (data/fm27/edicoes/fotos/) e ficam com o caminho.
// Junta-se ao que já foi importado (o ficheiro novo ganha, campo a campo).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../src/data/csv.ts';
import { chaveNome, type IndiceEdicoes } from '../src/players/fotosEditadas.ts';

const ent = process.argv[2];
if (!ent) { console.error('Uso: npx tsx scripts/edicoes-importar.ts <edicoes.json>'); process.exit(1); }
const raiz = resolve(import.meta.dirname, '..');
const pasta = resolve(raiz, 'data/fm27/edicoes');
const d = JSON.parse(readFileSync(ent, 'utf8'));
if (d.tipo !== 'futceo_edicoes' || !d.edicoes) throw new Error('Não é um ficheiro de edições do FutCEO (tipo futceo_edicoes).');
for (const s of ['j', 's', 'c', 'n']) mkdirSync(resolve(pasta, 'fotos', s), { recursive: true });

const fInd = resolve(pasta, 'indice.json');
const ind: IndiceEdicoes = existsSync(fInd) ? JSON.parse(readFileSync(fInd, 'utf8')) : { versao: 1, jogador: {}, staff: {}, clube: {}, staffPorNome: {}, importado: [] };

const slug = (n: string) => chaveNome(n).replace(/ /g, '-');
function gravarFoto(dataUrl: string, rel: string): string {
  const m = /^data:image\/(webp|jpeg|png);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error(`foto inválida em ${rel}`);
  const f = `${rel}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  writeFileSync(resolve(pasta, 'fotos', f), Buffer.from(m[2], 'base64'));
  return `edicoes/${f}`;
}
/** Copia os campos; a foto passa a caminho de ficheiro ('' = remover a foto). */
function entrada(e: Record<string, unknown>, rel: string): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(e)) o[k] = k === 'foto' && typeof v === 'string' && v ? gravarFoto(v, rel) : v;
  return o;
}

// Nome original do staff (para o registo de mudanças de nome).
const staffFm = new Map<string, Record<string, string>>();
const fStaff = resolve(raiz, 'data/fm27/futceo_staff_fm27.csv');
if (existsSync(fStaff)) for (const r of parseCsv(readFileSync(fStaff, 'utf8').replace(/^﻿/, ''))) staffFm.set(r.fm_uid, r);

const conta = { jogador: 0, staff: 0, clube: 0, staffPorNome: 0 };
for (const [uid, e] of Object.entries<Record<string, unknown>>(d.edicoes.jogador ?? {})) { ind.jogador[uid] = { ...ind.jogador[uid], ...entrada(e, `j/${uid}`) }; conta.jogador++; }
for (const [uid, e] of Object.entries<Record<string, unknown>>(d.edicoes.staff ?? {})) {
  const o = entrada(e, `s/${uid}`);
  if (staffFm.get(uid)) o.nome_original = staffFm.get(uid)!.nome;
  ind.staff[uid] = { ...ind.staff[uid], ...o }; conta.staff++;
}
for (const [id, e] of Object.entries<Record<string, unknown>>(d.edicoes.clube ?? {})) { ind.clube[id] = { ...ind.clube[id], ...entrada(e, `c/${id}`) }; conta.clube++; }
for (const [nome, e] of Object.entries<Record<string, unknown>>(d.staff_por_nome ?? {})) { ind.staffPorNome[chaveNome(nome)] = { nome, ...entrada(e, `n/${slug(nome)}`) }; conta.staffPorNome++; }
ind.importado.push(`${new Date().toISOString()} (ficheiro de ${d.gerado ?? '?'})`);
writeFileSync(fInd, JSON.stringify(ind, null, 1));
// Cópia para o pacote do fm27 (o importador do FM27 volta a copiá-la quando refaz packs-fm27/).
if (existsSync(resolve(raiz, 'packs-fm27/_fm27'))) writeFileSync(resolve(raiz, 'packs-fm27/_fm27/edicoes.json'), JSON.stringify(ind));
console.log(`Importado: jogadores ${conta.jogador}, staff ${conta.staff}, clubes ${conta.clube}, staff por nome ${conta.staffPorNome}.`);
console.log(`Total guardado: jogadores ${Object.keys(ind.jogador).length}, staff ${Object.keys(ind.staff).length}, clubes ${Object.keys(ind.clube).length}, staff por nome ${Object.keys(ind.staffPorNome).length}.`);
for (const [uid, e] of Object.entries(ind.staff)) if (e.nome && e.nome !== e.nome_original) console.log(`  nome: ${e.nome_original ?? uid} → ${e.nome}`);
