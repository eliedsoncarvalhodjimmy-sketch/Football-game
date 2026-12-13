// Prompt 18, Bloco 2 (PARAGEM C): tempo de jogo dos jovens — saídas dos grandes, destinos, evolução com e sem minutos.
// Uso: npx tsx scripts/minutos-jovens.ts [épocas] [semente] [ficheiro] → docs/relatorios/prompt18_blocoC_minutos.md
import { writeFileSync } from 'node:fs';
import { fontePacotes, pastaRelatorio } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';

const N = Number(process.argv[2] ?? 3);
const semente = Number(process.argv[3] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const sim = new Simulador(w), m = w.mercado!, st = w.jogadores!, mn = m.minutos;
const GRANDE = 70;
const ms: number[] = [];
type Seg = { j: number; c0: number; ovr0: number; pot: number; titular: boolean; min: number; meses: number; mesesEmp: number; saiu: boolean; ovr1: number };
const todos: Seg[] = [];
let seg = new Map<number, Seg>();
const mesDe = (d: number) => new Date(d * 864e5).getUTCMonth(), diaDe = (d: number) => new Date(d * 864e5).getUTCDate();
let epocas = 0;
const inicio = sim.segunda;
const negVistos = new Set<number>();
const saidas: { n: number; j: number; de: number; para: number; tipo: string; dia: number; minO: number; minD: number }[] = [];
while (epocas < N) {
  const s0 = sim.segunda;
  const t = performance.now(); sim.simularSemana(); ms.push(performance.now() - t);
  for (let d = s0; d < s0 + 7; d++) {
    // 1 de Julho (ou o primeiro dia simulado): amostra dos sub-21 de potencial nos grandes, antes da janela de Verão.
    if ((mesDe(d) === 6 && diaDe(d) === 1) || (d === inicio)) {
      seg = new Map();
      for (let c = 0; c < w.clubes.length; c++) {
        if (w.liga[c] < 0 || w.reputacao[c] < GRANDE) continue;
        const plano = m.planos.porClube.get(c);
        for (const j of m.plantel(c)) if (st.idade(j, d) <= 21 && st.pot[j] >= st.ovrNat(j) + 5 && !m.contratos.emprestimo.has(j))
          seg.set(j, { j, c0: c, ovr0: st.ovrNat(j), pot: st.pot[j], titular: !!plano?.lugar.get(j)?.titular, min: 0, meses: 0, mesesEmp: 0, saiu: false, ovr1: 0 });
      }
    }
    // Dia 2 de cada mês com jogos (Set–Mai): minutos do mês fechado.
    if (diaDe(d) === 2 && seg.size && [8, 9, 10, 11, 0, 1, 2, 3, 4].includes(mesDe(d))) for (const x of seg.values()) {
      x.min += mn.parteUltimo(x.j); x.meses++;
      if (m.contratos.emprestimo.has(x.j) || st.clube[x.j] !== x.c0) x.mesesEmp++;
    }
    // 1 de Junho: fecho da época da amostra.
    if (mesDe(d) === 5 && diaDe(d) === 1 && seg.size) {
      for (const x of seg.values()) { x.ovr1 = st.ovrNat(x.j); x.saiu = x.mesesEmp > 0; todos.push(x); }
      seg = new Map(); epocas++;
    }
  }
  for (const n of m.concluidos) {
    if (negVistos.has(n.id) || n.estado !== 'concluido' || (n.tipo !== 'emprestimo' && n.tipo !== 'transferencia') || n.vendedor < 0) continue;
    negVistos.add(n.id);
    if (w.reputacao[n.vendedor] < GRANDE || st.idade(n.jogador, n.dia) > 21) continue;
    saidas.push({ n: n.id, j: n.jogador, de: n.vendedor, para: n.comprador, tipo: n.tipo, dia: n.dia, minO: n.minOrigem ?? 0, minD: n.minDestino ?? 0 });
  }
}
const L: string[] = [];
const p = (...x: string[]) => L.push(...x);
const pct = (x: number) => `${(100 * x).toFixed(0)}%`;
const med = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
p(`# Prompt 18 — PARAGEM C: tempo de jogo dos jovens (${N} épocas, semente ${semente}, modo ${DATA_SOURCE})`, '');
const semLugar = todos.filter((x) => !x.titular);
p('## 1. Sub-21 de potencial nos grandes (reputação ≥ 70) sem lugar de titular', '',
  `- Amostra: ${semLugar.length} jogadores-época (${todos.length} sub-21 de potencial ao todo).`,
  `- Emprestados ou vendidos durante a época: **${pct(semLugar.filter((x) => x.saiu).length / Math.max(1, semLugar.length))}**.`, '');
p('## 2. Destinos das saídas (sub-21 dos grandes)', '', `${saidas.length} saídas (${saidas.filter((x) => x.tipo === 'emprestimo').length} empréstimos, ${saidas.filter((x) => x.tipo === 'transferencia').length} transferências).`, '');
const bucket = (v: number) => (v >= 0.8 ? 'titular (≥ 80%)' : v >= 0.4 ? 'rotação (40–80%)' : 'pouco (< 40%)');
const bk = new Map<string, number>();
for (const x of saidas) bk.set(bucket(x.minD), (bk.get(bucket(x.minD)) ?? 0) + 1);
p('| Minutos esperados no destino | Saídas | % |', '|---|---|---|');
for (const k of ['titular (≥ 80%)', 'rotação (40–80%)', 'pouco (< 40%)']) p(`| ${k} | ${bk.get(k) ?? 0} | ${pct((bk.get(k) ?? 0) / Math.max(1, saidas.length))} |`);
const menos = saidas.filter((x) => x.minD < x.minO - 0.05);
p('', `Saídas para um destino com menos minutos do que os esperados na origem: **${menos.length}** (${pct(menos.length / Math.max(1, saidas.length))}).`, '');
const porNivel = new Map<number, number>();
for (const x of saidas) { const nv = w.liga[x.para] >= 0 ? w.ligas[w.liga[x.para]].regras.nivel : 0; porNivel.set(nv, (porNivel.get(nv) ?? 0) + 1); }
p('| Divisão do destino | Saídas |', '|---|---|', ...[...porNivel].sort((a, b) => a[0] - b[0]).map(([k, v]) => `| ${k ? `${k}.ª` : 'outra'} | ${v} |`), '');
p('## 3. Evolução: emprestados com minutos × ficam sem jogar', '');
const comMin = todos.filter((x) => x.saiu && x.meses && x.min / x.meses >= 0.5), semMin = todos.filter((x) => !x.saiu && x.meses && x.min / x.meses < 0.15);
const linha = (nome: string, a: Seg[]) => `| ${nome} | ${a.length} | ${med(a.map((x) => x.ovr0)).toFixed(1)} | ${med(a.map((x) => x.pot - x.ovr0)).toFixed(1)} | **${med(a.map((x) => x.ovr1 - x.ovr0)).toFixed(2)}** | ${a.filter((x) => x.ovr1 > x.pot).length} |`;
p('| Grupo | Jogadores-época | OVR inicial | Margem (pot − OVR) | Δ OVR na época | Acima do potencial |', '|---|---|---|---|---|---|', linha('Fora (empréstimo ou venda), ≥ 50% dos minutos', comMin), linha('Ficam, < 15% dos minutos', semMin), '');
p('## 4. Cinco casos (grande clube → clube menor)', '');
const casos = saidas.filter((x) => w.reputacao[x.para] < w.reputacao[x.de] - 10).slice(0, 5);
for (const x of casos) {
  const s = todos.find((y) => y.j === x.j);
  const lg = (c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.nome ?? w.ligas[w.liga[c]].regras.id : '—');
  p(`- **${st.nomes[x.j]}** (${Math.floor(st.idade(x.j, x.dia))} anos): ${w.clubes[x.de].nome} (rep ${w.reputacao[x.de].toFixed(0)}) → ${w.clubes[x.para].nome} (rep ${w.reputacao[x.para].toFixed(0)}, ${lg(x.para)}), ${x.tipo === 'emprestimo' ? 'empréstimo' : 'transferência'}. Minutos esperados: ${pct(x.minO)} na origem → ${pct(x.minD)} no destino${s ? `; na época jogou ${pct(s.min / Math.max(1, s.meses))} dos minutos, OVR ${s.ovr0} → ${s.ovr1} (potencial ${s.pot})` : ''}.`);
}
const motivos = new Map<string, number>();
for (const n of m.concluidos) if (n.tipo === 'emprestimo' && n.estado === 'falhou' && n.vendedor >= 0 && w.reputacao[n.vendedor] >= GRANDE) { const k = (n.motivo ?? '?').replace(/^.*recusa o empréstimo.*/, 'o jogador recusa').replace(/^.*não empresta.*/, 'o clube não empresta'); motivos.set(k, (motivos.get(k) ?? 0) + 1); }
p('', '### Empréstimos falhados (grandes, todas as idades)', '', ...[...motivos].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `- ${k}: ${v}`));
p('', '## 5. Benchmark', '', `Semana: média ${med(ms).toFixed(0)} ms, máximo ${Math.max(...ms).toFixed(0)} ms (limite 2 000 ms; 5 000 com janela).`, '');
const ficheiro = process.argv[4] ?? pastaRelatorio(new URL('../docs/relatorios/prompt18_blocoC_minutos.md', import.meta.url).pathname);
writeFileSync(ficheiro, L.join('\n'));
console.log(L.join('\n'));
