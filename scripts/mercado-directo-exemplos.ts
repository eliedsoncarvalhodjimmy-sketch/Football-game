// Prompt 16, Bloco D: exemplos do mercado em directo (feed do jornalista, Here we go!, Top 50 da janela de Verão,
// Deadline Day hora a hora) e custo da semana mundial durante a janela.
// Uso: npx tsx scripts/mercado-directo-exemplos.ts [semente]  → Markdown (no fm27 vai para docs/relatorios/privado/)
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { vistaImprensa } from '../src/jogo/vistaImprensa.ts';
import { ROMANO } from '../src/config/romano.ts';

const semente = Number(process.argv[2] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const c = w.ligaPorId('POR1').clubes[0];
w.motor!.definirClubeUtilizador(c);
const sim = new Simulador(w);
w.mercado!.util = new MercadoUtilizador(w, w.mercado!, c);
const fimSim = Math.floor(Date.UTC(2026, 8, 14) / 864e5);
const tempos: { ms: number; janela: boolean }[] = [];
while (sim.segunda < fimSim) {
  const jan = w.mercado!.janelaAberta(c, sim.segunda + 3), t0 = performance.now();
  sim.simularSemana();
  tempos.push({ ms: performance.now() - t0, janela: jan });
}
const v = vistaImprensa(w, c, [...sim.temporadas.values()], 0, { janela: '2026-V' }, 0, sim.segunda);
const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
const jan = tempos.filter((t) => t.janela);
const ro = w.romano!;
const primeiras = ro.itens.filter((x) => x.fase === 'interesse' || (x.fase === 'conversas' && !x.errado));
console.log(`# Mercado em directo: exemplos (semente ${semente}, modo ${w.fonte}, clube ${w.clubes[c].nome})\n`);
console.log(`Jornalista: **${v.mercado.jornalista}**. Itens: ${ro.itens.length} · primeiras notícias ${primeiras.length}, das quais erradas ${primeiras.filter((x) => x.errado).length} (declarado ${ROMANO.taxa_errados * 100} %) · Here we go! ${ro.itens.filter((x) => x.fase === 'here_we_go').length} · oficiais ${ro.itens.filter((x) => x.fase === 'oficial').length} · caídos ${ro.itens.filter((x) => x.fase === 'caiu').length}.\n`);
console.log(`Semana mundial com a janela aberta: média ${(jan.reduce((s, t) => s + t.ms, 0) / jan.length).toFixed(0)} ms, máximo ${Math.max(...jan.map((t) => t.ms)).toFixed(0)} ms (limite 2000 ms).\n`);
console.log('## Feed do jornalista (30 itens, os mais recentes primeiro)\n');
for (const x of v.mercado.itens.slice(0, 30)) console.log(`- ${x.data} · **${x.fase}**${x.caiu && x.fase !== 'caiu' ? ' (caiu depois)' : ''}: ${x.texto}`);
const hwg = v.mercado.itens.filter((x) => x.fase === 'here_we_go');
console.log(`\n## Here we go! (${hwg.length})\n\n${hwg.map((x) => `- ${x.data}: ${x.texto} (cartão: ${x.nome}, ${x.pos}, ${x.idade} anos, OVR que sabes ${x.ovr})`).join('\n') || '- nenhum'}\n`);
console.log(`## Top 50: ${v.top50.nomeJanela} (os 15 primeiros)\n`);
console.log('| # | Jogador | Idade | Pos. | Preço | De | Para | Contrato | OVR (o que sabes) |\n|---|---|---|---|---|---|---|---|---|');
for (const x of v.top50.linhas.slice(0, 15)) console.log(`| ${x.pos} | ${x.nome} | ${x.idade} | ${x.posicao} | ${M(x.fee)} | ${x.de} | ${x.para} | ${x.anos} ${x.anos === 1 ? "ano" : "anos"} | ${x.info} |`);
if (v.top50.recorde) console.log(`\nRecorde absoluto: ${v.top50.recorde.nome}, ${M(v.top50.recorde.fee)} (${v.top50.recorde.janela}). Empréstimos na lista à parte: ${v.top50.emprestimos.length}.\n`);
const D = v.deadline, R = D.resumo;
console.log(`## Deadline Day: ${D.data}\n`);
console.log(`${R.negocios} negócios no dia · ${R.fatia} % da janela (${R.comPreco} de ${R.totalJanela} com preço) · pânico ${R.panico} · empréstimos ${R.emprestimos} · livres ${R.livres} · caíram ${R.caidos} · maior: ${R.maior}.\n`);
for (const l of D.linhas.slice(0, 40)) console.log(`- ${l.hora} ${l.texto}`);
if (D.linhas.length > 40) console.log(`- … (+${D.linhas.length - 40})`);
console.log('- 24:00 A janela fecha.');
