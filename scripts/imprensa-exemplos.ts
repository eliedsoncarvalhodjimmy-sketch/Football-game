// Prompt 16, Bloco C: exemplos de textos da imprensa (relatórios semanais, destaques, rumores) e custo por semana.
// Uso: npx tsx scripts/imprensa-exemplos.ts [semente] [semanas]  → Markdown (no fm27 vai para docs/relatorios/privado/)
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';

const semente = Number(process.argv[2] ?? 2026), N = Number(process.argv[3] ?? 14);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const c = w.ligaPorId('POR1').clubes[0];
w.motor!.definirClubeUtilizador(c);
const sim = new Simulador(w);
let ms = 0;
for (let k = 0; k < N; k++) {
  const ant = w.imprensa!.semana.bind(w.imprensa!);
  w.imprensa!.semana = (...a) => { const t0 = performance.now(); ant(...a); ms += performance.now() - t0; };
  sim.simularSemana();
  w.imprensa!.semana = ant;
}
const im = w.imprensa!, data = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10);
console.log(`# Imprensa: exemplos (semente ${semente}, modo ${w.fonte}, clube ${w.clubes[c].nome}, ${N} semanas)\n`);
console.log(`Custo médio da imprensa por semana: ${(ms / N).toFixed(2)} ms. Itens no feed: ${im.itens.length} (notícias ${im.itens.filter((x) => x.tipo === 'noticia').length}, destaques ${im.itens.filter((x) => x.tipo === 'destaque').length}, rumores ${im.itens.filter((x) => x.tipo === 'rumor').length}).\n`);
console.log('## Relatórios semanais (os 4 últimos)\n');
for (const r of im.relatorios.slice(-4)) {
  console.log(`### Semana de ${data(r.segunda)}${r.foraEpoca ? ' (fora de época)' : ''}: tom ${r.tom}\n`);
  for (const x of r.itens) console.log(`- **${x.titulo}**: ${x.texto}`);
  console.log('');
}
const porCat = new Map<string, string>();
for (const x of im.itens) if (!porCat.has(x.cat)) porCat.set(x.cat, `- **${x.cat}** (${x.tipo}): ${x.texto}`);
console.log(`## Um exemplo de cada tipo no feed\n\n${[...porCat.values()].join('\n')}\n`);
const tons = new Map<string, number>();
for (const r of im.relatorios) tons.set(r.tom, (tons.get(r.tom) ?? 0) + 1);
console.log(`## Tom nas ${im.relatorios.length} semanas\n\n${[...tons].map(([t, n]) => `${t} ${n}`).join(', ')}`);
