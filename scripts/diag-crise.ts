import { fontePacotes } from '../src/data/fonteNode.ts';
// Diagnóstico: de onde vem a crise dos clubes (Prompt 12, Bloco 6). Uso: npx tsx scripts/diag-crise.ts [épocas] [semente]
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';

const N = Number(process.argv[2] ?? 4), semente = Number(process.argv[3] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const e = w.economia!, s = e.clubes;
const sim = new Simulador(w);
const grupos = [...sim.temporadas.keys()];
for (let k = 1; k <= N; k++) while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < k)) sim.simularSemana();
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] ?? 0; };
const cs = w.ligas.flatMap((l) => l.clubes);
const linha = (rot: string, xs: number[]) => {
  const f = (g: (c: number) => number) => med(xs.map(g)).toFixed(3);
  const R = (c: number) => Math.max(1, s.receitaPrevista[c]);
  const ult = (c: number) => s.balancos[c].at(-1);
  console.log(`${rot} (${xs.length}): folha/receita ${f((c) => s.folha[c] / R(c))} · serviço da dívida/receita ${f((c) => (12 * e.dividas.compromissoMensal(c)) / R(c))} · juros/receita ${f((c) => e.dividas.jurosAnuais(c) / R(c))} · dívida/receita ${f((c) => s.divida(c) / R(c))} · outros/receita ${f((c) => e.dividas.soma(c, (k) => k.credor !== 'banco' && k.credor !== 'dono') / R(c))} · caixa/receita ${f((c) => s.caixa[c] / R(c))} · resultado/receita ${f((c) => (ult(c)?.resultado ?? 0) / R(c))} · transf. líquidas/receita ${f((c) => ((ult(c)?.receitas.transferencias ?? 0) - (ult(c)?.despesas.aquisicoes ?? 0)) / R(c))} · injecções/receita ${f((c) => s.injeccoes[c] / R(c))}`);
};
const crise = cs.filter((c) => e.calcularSaude(c) >= 2), sa = cs.filter((c) => e.calcularSaude(c) === 0);
linha('todos', cs); linha('em crise', crise); linha('saudáveis', sa);
const porArq = new Map<string, [number, number]>();
for (const c of cs) { const a = e.ia.arquetipo[c] ?? '?'; const v = porArq.get(a) ?? [0, 0]; v[0]++; if (e.calcularSaude(c) >= 2) v[1]++; porArq.set(a, v); }
console.log('crise por arquétipo:', [...porArq].map(([a, [n, k]]) => `${a} ${k}/${n}`).join(' · '));
const porNivel = new Map<number, [number, number]>();
for (const c of cs) { const l = e.nivelLiga(w.ligas[w.liga[c]].regras.id); const v = porNivel.get(l) ?? [0, 0]; v[0]++; if (e.calcularSaude(c) >= 2) v[1]++; porNivel.set(l, v); }
console.log('crise por nível de liga:', [...porNivel].sort((a, b) => a[0] - b[0]).map(([a, [n, k]]) => `${a}: ${k}/${n}`).join(' · '));
