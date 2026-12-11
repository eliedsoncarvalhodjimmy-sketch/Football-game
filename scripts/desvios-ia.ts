// Prompt 18, Bloco 1 (PARAGEM B): desvios dos arquétipos, perfis por arquétipo, exemplos de 6 clubes e benchmark.
// Uso: npx tsx scripts/desvios-ia.ts [épocas] [semente] [ficheiro] → docs/relatorios/prompt18_blocoB_desvios.md (por defeito)
import { writeFileSync } from 'node:fs';
import { fontePacotes, pastaRelatorio } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ARQUETIPOS, NOME_ARQUETIPO, type Arquetipo } from '../src/config/arquetipos.ts';
import { DESVIOS, NOME_CONTEXTO, NOME_TACTICA, type Tactica } from '../src/config/desvios.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';

const N = Number(process.argv[2] ?? 5);
const semente = Number(process.argv[3] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const sim = new Simulador(w), m = w.mercado!, st = w.jogadores!, e = w.economia!, mt = e.ia.mente;
const grupos = [...sim.temporadas.keys()];
const ms: number[] = [], msJan: number[] = [];
// Perfis por arquétipo: compras (idade, gasto), vendas de jovens, parcelas, cláusulas, tácticas.
type Perfil = { compras: number; idadeSoma: number; gasto: number; vendasJovens: number; vendas: number; parcelas: number; clausulas: number; tacticas: Record<string, number> };
const perfil = new Map<Arquetipo, Perfil>(ARQUETIPOS.map((a) => [a, { compras: 0, idadeSoma: 0, gasto: 0, vendasJovens: 0, vendas: 0, parcelas: 0, clausulas: 0, tacticas: {} }]));
const vistos = new Set<number>();
let r0 = 0;
while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < N)) {
  const jan = w.ligas.some((L) => L.clubes.length > 0 && m.janelaAberta(L.clubes[0], sim.segunda + 3));
  const t = performance.now(); sim.simularSemana(); const d = performance.now() - t;
  (jan ? msJan : ms).push(d);
  for (; r0 < m.registo.length; r0++) {
    const r = m.registo[r0];
    if (r.fee <= 0) continue;
    const pc = perfil.get(mt.arquetipo(r.para))!; pc.compras++; pc.idadeSoma += r.idade; pc.gasto += r.fee;
    if (r.de >= 0 && w.liga[r.de] >= 0) { const pv = perfil.get(mt.arquetipo(r.de))!; pv.vendas++; if (r.idade <= 21) pv.vendasJovens++; }
  }
  for (const n of m.concluidos) {
    if (vistos.has(n.id) || n.estado !== 'concluido' || n.tipo !== 'transferencia') continue;
    vistos.add(n.id);
    const pc = perfil.get(mt.arquetipo(n.comprador))!;
    if (n.rondas.some((x) => x.texto.includes('parcelas anuais'))) pc.parcelas++;
    if (n.rondas.some((x) => x.texto.startsWith('cláusula de'))) perfil.get(mt.arquetipo(n.vendedor))!.clausulas++;
    if (n.tactica) pc.tacticas[n.tactica] = (pc.tacticas[n.tactica] ?? 0) + 1;
  }
}
const res = mt.resumo();
const L: string[] = [];
const p = (...x: string[]) => L.push(...x);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
p(`# Prompt 18 — PARAGEM B: IA dos clubes, arquétipo com desvios (${N} épocas, semente ${semente}, modo ${DATA_SOURCE})`, '');
p('## 1. Desvios por arquétipo', '', '| Arquétipo | Alvo | Decisões | Desvios | Taxa | Por decisão (desvios/decisões) |', '|---|---|---|---|---|---|');
for (const a of ARQUETIPOS) {
  const r = res[a];
  p(`| ${NOME_ARQUETIPO[a]} | ${pct(DESVIOS.alvo[a])} | ${r.decisoes} | ${r.desvios} | **${pct(r.taxa)}** | ${Object.entries(r.porDecisao).map(([k, [n, d]]) => `${k} ${d}/${n}`).join(' · ')} |`);
}
p('', '### Histograma da taxa de desvio por arquétipo', '', '```');
for (const a of ARQUETIPOS) p(`${NOME_ARQUETIPO[a].padEnd(22)} | ${'█'.repeat(Math.round(res[a].taxa * 200))} ${pct(res[a].taxa)}`);
p('```', '');
// Motivos.
const motivos = new Map<string, number>();
for (const r of mt.registos) for (const k of r.motivo) motivos.set(k, (motivos.get(k) ?? 0) + 1);
p('### Motivos registados (últimos ' + mt.registos.length + ' desvios)', '', '```');
const mx = Math.max(1, ...motivos.values());
for (const [k, v] of [...motivos].sort((a, b) => b[1] - a[1])) p(`${NOME_CONTEXTO[k as keyof typeof NOME_CONTEXTO].padEnd(38)} | ${'█'.repeat(Math.round((40 * v) / mx))} ${v}`);
p('```', '', `Desvios sem motivo registado: **${mt.registos.filter((r) => !r.motivo.length).length}**.`, '');
p('## 2. Cada arquétipo continua reconhecível', '', '| Arquétipo | Compras | Idade média das compras | Gasto médio | Vendas de sub-21 (das vendas) | Compras parceladas | Vendas com cláusula | Tácticas usadas |', '|---|---|---|---|---|---|---|---|');
for (const a of ARQUETIPOS) {
  const x = perfil.get(a)!;
  const tac = Object.entries(x.tacticas).sort((p1, p2) => p2[1] - p1[1]).map(([k, v]) => `${NOME_TACTICA[k as Tactica]} ${v}`).join('; ');
  p(`| ${NOME_ARQUETIPO[a]} | ${x.compras} | ${(x.idadeSoma / Math.max(1, x.compras)).toFixed(1)} | ${M(x.gasto / Math.max(1, x.compras))} | ${x.vendasJovens}/${x.vendas} (${pct(x.vendasJovens / Math.max(1, x.vendas))}) | ${pct(x.parcelas / Math.max(1, x.compras))} | ${x.clausulas} | ${tac || '—'} |`);
}
p('', '## 3. Exemplos: um clube por arquétipo (decisões típicas e desvios explicados)', '');
for (const a of ARQUETIPOS) {
  // O clube do arquétipo com mais desvios registados (mais material para mostrar).
  const conta = new Map<number, number>();
  for (const r of mt.registos) if (r.arquetipo === a) conta.set(r.clube, (conta.get(r.clube) ?? 0) + 1);
  const c = [...conta].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0]?.[0];
  if (c === undefined) { p(`### ${NOME_ARQUETIPO[a]}: sem desvios registados`, ''); continue; }
  const compras = m.registo.filter((r) => r.para === c && r.fee > 0), vendas = m.registo.filter((r) => r.de === c && r.fee > 0);
  p(`### ${NOME_ARQUETIPO[a]}: ${w.clubes[c].nome}`, '',
    `- Decisões típicas: ${compras.length} compras (idade média ${(compras.reduce((s, r) => s + r.idade, 0) / Math.max(1, compras.length)).toFixed(1)}, ${M(compras.reduce((s, r) => s + r.fee, 0))}), ${vendas.length} vendas (${vendas.filter((r) => r.idade <= 21).length} de sub-21, ${M(vendas.reduce((s, r) => s + r.fee, 0))}).`,
    '- Desvios:');
  for (const r of mt.registos.filter((x) => x.clube === c).slice(0, 5)) p(`  - ${new Date(r.dia * 864e5).toISOString().slice(0, 10)} · ${r.decisao}: ${r.texto} (p = ${r.p.toFixed(2)})`);
  p('');
}
p('## 4. Memória entre clubes', '', `Pares com historial guardado: ${mt.paresComHistorial()} (só pares com negócios, ofertas de desrespeito, leilões ou bluffs).`, '');
const media = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(0.95 * (a.length - 1))] ?? 0;
p('## 5. Benchmark', '', '| Semana | Média | p95 | Máx | Limite |', '|---|---|---|---|---|',
  `| fora da janela | ${media(ms).toFixed(0)} ms | ${p95(ms).toFixed(0)} ms | ${Math.max(...ms).toFixed(0)} ms | 2 000 ms |`,
  `| com janela | ${media(msJan).toFixed(0)} ms | ${p95(msJan).toFixed(0)} ms | ${Math.max(...msJan).toFixed(0)} ms | 5 000 ms |`, '');
const ficheiro = process.argv[4] ?? pastaRelatorio(new URL('../docs/relatorios/prompt18_blocoB_desvios.md', import.meta.url).pathname);
writeFileSync(ficheiro, L.join('\n'));
console.log(L.join('\n'));
