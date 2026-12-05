// Prompt 13, Bloco 4: finanças do modo fm27 por rácios. Lista os clubes em que o orçamento salarial das folhas difere mais
// de 25 % da massa salarial real (soma dos salários do FM27), com os rácios de cada liga.
// Uso: FUTCEO_FONTE=fm27 npx tsx src/cli/fm27-financas.ts
// Privado (gitignored): docs/relatorios/privado/bloco4_financas.md (nomes de clubes). No terminal: só contagens.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { carregarDados } from '../data/load.ts';
import { fontePacotes, temImportacaoFm27, RAIZ_REPO } from '../data/fonteNode.ts';
import { construirMundo } from '../engine/world.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { racioDivida } from '../club/financas.ts';
import { adeptosActivos } from '../economia/adeptos.ts';

if (DATA_SOURCE !== 'fm27' || !temImportacaoFm27()) { console.error('Precisa do modo fm27 e da importação (npm run fm27:importar).'); process.exit(1); }
const LIMIAR = 0.25;
const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' });
const e = w.economia!, s = e.clubes;
const M = (v: number) => `${(v / 1e6).toFixed(1).replace('.', ',')} M€`;
const pct = (x: number) => `${Math.round(100 * x)} %`;

const linhas: string[] = [];
let comRef = 0;
const difere: { liga: string; nome: string; ref: number; massa: number; d: number }[] = [];
for (const L of w.ligas) for (const c of L.clubes) {
  const ref = e.orcSalariosFolha.get(c);
  if (!ref) continue;
  comRef++;
  const d = s.folha[c] / ref - 1;
  if (Math.abs(d) > LIMIAR) difere.push({ liga: L.regras.id, nome: w.clubes[c].nome, ref, massa: s.folha[c], d });
}
difere.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
linhas.push('# Bloco 4 — finanças do modo fm27 (privado)', '', `Clubes com orçamento salarial nas folhas: ${comRef}. Diferença acima de ${pct(LIMIAR)} entre a massa real (soma dos salários do FM27, a que manda) e o orçamento das folhas (só referência): **${difere.length}**.`, '',
  '| Liga | Clube | Orçamento das folhas | Massa real | Diferença |', '|---|---|---:|---:|---:|',
  ...difere.map((x) => `| ${x.liga} | ${x.nome} | ${M(x.ref)} | ${M(x.massa)} | ${x.d > 0 ? '+' : ''}${pct(x.d)} |`), '',
  '## Rácios no arranque por liga (medianas)', '', '| Liga | Clubes | Massa/receita | Dívida/receita | Adeptos (mil) | Activos (mil) |', '|---|---:|---:|---:|---:|---:|');
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
for (const L of w.ligas) {
  const cs = L.clubes;
  linhas.push(`| ${L.regras.id} | ${cs.length} | ${med(cs.map((c) => s.folha[c] / s.receitaPrevista[c])).toFixed(2)} | ${med(cs.map((c) => racioDivida(e, c))).toFixed(2)} | ${Math.round(med(cs.map((c) => s.adeptos[c])))} | ${Math.round(med(cs.map((c) => adeptosActivos(s.adeptos[c]))))} |`);
}
const dir = join(RAIZ_REPO, 'docs/relatorios/privado');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'bloco4_financas.md'), linhas.join('\n') + '\n');
const acima = difere.filter((x) => x.d > 0).length;
console.log(`clubes com orçamento nas folhas: ${comRef}; diferença > ${pct(LIMIAR)}: ${difere.length} (massa acima do orçamento ${acima}, abaixo ${difere.length - acima})`);
console.log('lista em docs/relatorios/privado/bloco4_financas.md');
