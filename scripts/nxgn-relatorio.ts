// Prompt 16, Bloco B: relatório da NXGN 50 (duas listas e o movimento entre elas) e da precisão dos conselhos dos olheiros.
// Uso: npx tsx scripts/nxgn-relatorio.ts [semente]  → Markdown (no fm27 vai para docs/relatorios/privado/)
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { nomeReal } from '../src/config/nomesReais.ts';

const semente = Number(process.argv[2] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const cUtil = w.ligaPorId('POR1').clubes[0];
w.motor!.definirClubeUtilizador(cUtil);
const sim = new Simulador(w);
const dia = (a: number) => Math.floor(Date.UTC(a, 7, 1) / 864e5);
while (sim.segunda < dia(2027) + 14) sim.simularSemana();
const st = w.jogadores!, nx = w.nxgn!;
const clube = (c: number) => (c >= 0 ? w.clubes[c].nome : 'sem clube');
const nome = nomeReal('nxgn', w.fonte);
console.log(`# ${nome}: listas de 2026 e 2027 (semente ${semente}, modo ${w.fonte})\n`);
console.log('A coluna "pot." é o potencial real e só existe aqui, no relatório de teste. No jogo o potencial nunca é mostrado: aparecem só as estrelas que os olheiros do utilizador conhecem.\n');
for (const ano of [2027, 2026]) {
  const l = nx.lista(ano)!;
  console.log(`## ${nome} ${ano} (20 primeiros)\n\n| # | Mov. | Jogador | Pos. | Idade | Clube (na data) | País | OVR | pot. |\n|---:|---|---|---|---:|---|---|---:|---:|`);
  for (const e of l.entradas.slice(0, 20)) {
    const m = nx.movimento(ano, e.j);
    console.log(`| ${e.rank} | ${m === 'novo' ? 'novo' : m > 0 ? `▲${m}` : m < 0 ? `▼${-m}` : '='} | ${st.nomes[e.j]} | ${POSICOES[st.posNat[e.j]]} | ${e.idade} | ${clube(e.clube)} | ${st.paises[st.pais[e.j]]} | ${e.ovr} | ${e.pot} |`);
  }
  const paises = new Map<string, number>();
  for (const e of l.entradas) { const p = st.paises[st.pais[e.j]]; paises.set(p, (paises.get(p) ?? 0) + 1); }
  console.log(`\nPaíses (50): ${[...paises].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}\n`);
}
const l27 = nx.lista(2027)!;
const ficaram = l27.entradas.filter((e) => nx.movimento(2027, e.j) !== 'novo');
const subiram = ficaram.filter((e) => (nx.movimento(2027, e.j) as number) > 0).length;
console.log(`## Movimento de 2026 para 2027\n\nFicaram ${ficaram.length} (subiram ${subiram}, desceram ou mantiveram ${ficaram.length - subiram}); entraram ${50 - ficaram.length}. Saíram com idade para lá estar: ${nx.sairam(2027).length} (ex.: ${nx.sairam(2027).slice(0, 5).map((e) => st.nomes[e.j]).join(', ')}).\n`);
console.log(`"Não confirmaram" (lista há 4+ anos e OVR < 68): conta a partir de 2030.\n`);
// Conselhos: precisão por qualidade dos olheiros.
const cs = w.mercado!.conselhos, opinioes = new Set(['recomendar', 'caro', 'oculto', 'alternativa', 'oportunidade']);
console.log('## Conselhos dos olheiros: precisão pela qualidade\n\n| Qualidade dos olheiros | Conselhos (opinião) | Certos |\n|---:|---:|---:|');
for (const q of [4, 8, 12, 16, 20]) {
  let n = 0, c = 0;
  for (const L of w.ligas.slice(0, 12)) for (const k of L.clubes.slice(0, 6)) for (const x of cs.candidatos(k, sim.segunda, q)) if (opinioes.has(x.tipo)) { n++; if (x.certo) c++; }
  console.log(`| ${q} | ${n} | ${((100 * c) / n).toFixed(1)}% |`);
}
const porTipo = new Map<string, number>();
for (const x of cs.caixa) porTipo.set(x.tipo, (porTipo.get(x.tipo) ?? 0) + 1);
console.log(`\n## Caixa do clube do utilizador (${clube(cUtil)}) ao fim de ${Math.round((sim.segunda - dia(2026) + 35) / 7)} semanas\n\n${cs.caixa.length} conselhos: ${[...porTipo].map(([t, n]) => `${t} ${n}`).join(', ')}.\n\nExemplos:\n`);
const vistos = new Set<string>();
for (const x of cs.caixa) if (!vistos.has(x.tipo)) { vistos.add(x.tipo); console.log(`- **${x.tipo}** (confiança ${x.confianca}%${x.certo ? '' : ', errado'}): ${x.texto}`); }
