import { fontePacotes } from '../src/data/fonteNode.ts';
// Prompt 12: estabilidade da economia com a dívida por contratos (N épocas, mundo completo).
// Uso: npx tsx scripts/estabilidade-dividas.ts [épocas] [semente]
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';

const N = Number(process.argv[2] ?? 5), semente = Number(process.argv[3] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const e = w.economia!, s = e.clubes;
const sim = new Simulador(w);
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] ?? 0; };
function linha(rot: string) {
  const cs: number[] = [];
  for (const L of w.ligas) cs.push(...L.clubes);
  const rac = cs.map((c) => s.divida(c) / Math.max(1, s.receitaPrevista[c]));
  const saude = [0, 0, 0, 0];
  for (const c of cs) saude[Math.min(3, e.calcularSaude(c) === 2 && s.administracaoAte[c] ? 3 : s.saude[c])]++;
  const contratos = cs.reduce((x, c) => x + ((e as any).dividas?.porClube[c]?.length ?? 0), 0);
  const outros = cs.reduce((x, c) => x + ((s as any).dividaOutros?.[c] ?? 0), 0), total = cs.reduce((x, c) => x + s.divida(c), 0);
  const ev = (t: string) => e.eventos.filter((x) => x.tipo === t).length;
  const nan = cs.filter((c) => !Number.isFinite(s.caixa[c]) || !Number.isFinite(s.divida(c)) || s.divida(c) < -1).length;
  console.log(`${rot}: clubes ${cs.length} · dívida/receita mediana ${med(rac).toFixed(2)} · >1,5× ${rac.filter((r) => r > 1.5).length} · saúde ${saude.join('/')} · contratos ${contratos} · outros ${(100 * outros / Math.max(1, total)).toFixed(0)}% da dívida · caixa<0 ${cs.filter((c) => s.caixa[c] < 0).length} · administração ${ev('administracao')} · RJ ${ev('recuperacao_judicial')} · banco ${ev('emprestimo_banco')} · NaN ${nan} · atrasos ${ev('atraso')} · reneg. IA ${(e as any).gestaoDividas.pedidos.filter((p: any) => p.origem === 'ia').length} (aceites ${(e as any).gestaoDividas.pedidos.filter((p: any) => p.origem === 'ia' && p.estado === 'aceite').length}) · semana máx ${maxSemana} ms`);
}
let maxSemana = 0;
linha('início');
const grupos = [...sim.temporadas.keys()];
for (let k = 1; k <= N; k++) {
  const t0 = Date.now();
  while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < k)) { const t1 = Date.now(); sim.simularSemana(); maxSemana = Math.max(maxSemana, Date.now() - t1); }
  linha(`época ${k} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
