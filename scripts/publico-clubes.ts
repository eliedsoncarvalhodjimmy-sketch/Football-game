// Prompt 35, secção 2.3: público da época de todos os clubes (média, lotação, ocupação e origem do valor).
// Mundo gerado → docs/relatorios/publico_clubes.csv; dados reais → docs/relatorios/privado/ (fora do repositório).
import { mkdirSync, writeFileSync } from 'node:fs';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { carregarDados } from '../src/data/load.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { F, N_F } from '../src/economia/adeptos22.ts';
import { LIGAS_ECONOMIA } from '../src/economia/ligasEconomia.ts';

const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' }), e = w.economia!, s = e.clubes, x = s.p22, sim = new Simulador(w);
const real = DATA_SOURCE === 'fm27', linhas: string[] = [], porLiga = new Map<string, [number, number, number]>();
// Até ao fim das ligas (as contas da época só fecham depois).
for (let k = 0; k < 47; k++) sim.simularSemana();
const lig = (c: number) => w.ligas[w.liga[c]].regras.id;
for (let c = 0; c < s.n; c++) {
  const o = c * N_F, n = x[o + F.PUB_N];
  if (w.liga[c] < 0 || !n) continue;
  const media = x[o + F.PUB_SOMA] / n, cap = x[o + F.PUB_LOT] / n, l = porLiga.get(lig(c)) ?? [0, 0, 0];
  l[0] += media; l[1] += media / cap; l[2]++; porLiga.set(lig(c), l);
  linhas.push([w.clubes[c].id, `"${w.clubes[c].nome.replace(/"/g, '')}"`, lig(c), n, Math.round(media), Math.round(cap), ((100 * media) / cap).toFixed(1), Math.round(x[o + F.PUB_MAX]), Math.round(x[o + F.PUB_MIN]), Math.round(x[o + F.LA]), Math.round(x[o + F.P_LA]), e.ancoras22.has(c) || x[o + F.TECTO] ? 'real' : 'gerado'].join(','));
}
const pasta = real ? 'docs/relatorios/privado' : 'docs/relatorios';
mkdirSync(pasta, { recursive: true });
writeFileSync(`${pasta}/publico_clubes.csv`, ['clube_id,clube,liga,jogos,publico_medio,lotacao,ocupacao_pct,melhor_casa,pior_casa,bilhetes_epoca,preco_bilhete_epoca,origem', ...linhas].join('\n') + '\n');
// A âncora do Prompt 22 é a média da ocupação dos clubes da liga.
let fora = 0;
for (const [id, [m, soma, n]] of porLiga) {
  const alvo = LIGAS_ECONOMIA[id]?.economia_v22?.ocupacao_media_alvo ?? 0, oc = soma / n, d = alvo ? oc / alvo - 1 : 0;
  if (Math.abs(d) > 0.1) fora++;
  console.log(id, Math.round(m / n), `${(100 * oc).toFixed(1)}%`, alvo ? `alvo ${(100 * alvo).toFixed(1)}% (${(100 * d).toFixed(1)}%)` : '');
}
console.log('clubes', linhas.length, 'ligas fora de ±10%', fora);
