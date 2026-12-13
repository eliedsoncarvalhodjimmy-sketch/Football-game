// Métricas de posicionamento do Motor2D por fase (referencial de cada equipa: ataca para x = 105), contra referências de
// futebol real. Uso: npx tsx scripts/posicional-motor2d.ts [jogos] [estiloA] [estiloB] [saida.json]
import { writeFileSync } from 'node:fs';
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
import { paraEquipa } from '../src/engine/match2d/referencial.ts';
import { grupo } from '../src/engine/match2d/jogadas.ts';
import { foraDaLinha, daLinha } from '../src/engine/match2d/linhas.ts';
import type { Fase } from '../src/engine/match2d/tipos.ts';

const [Ns, eA = 'neutro', eB = 'neutro', saida] = process.argv.slice(2);
const N = Number(Ns ?? 6);
const FASES: Fase[] = ['DEF_ORGANIZADA', 'ATQ_CONSTRUCAO', 'ATQ_CRIACAO', 'ATQ_FINALIZACAO'];
type Acc = Record<string, number[]>;
const acc: Record<string, Acc> = Object.fromEntries(FASES.map((f) => [f, {}]));
const forma: Record<string, Record<string, [number, number, number]>> = Object.fromEntries(FASES.map((f) => [f, {}]));
const put = (f: string, k: string, v: number) => { (acc[f][k] ??= []).push(v); };
const sd = (a: number[]) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
for (let g = 0; g < N; g++) {
  const m = new Motor2D({ semente: `pos${g}`, equipas: [{ nome: 'A', formacao: '4-3-3', estilo: eA as never, jogadores: gerarEquipa2D('a' + g, 70, '4-3-3') }, { nome: 'B', formacao: '4-4-2', estilo: eB as never, jogadores: gerarEquipa2D('b' + g, 70, '4-4-2') }] });
  while (m.estado.tick < 54000) {
    m.passo();
    const s = m.estado;
    if (s.tick % 10 || s.reposicao) continue;
    for (const e of [0, 1] as const) {
      const fase = s.equipas[e].fase;
      if (!FASES.includes(fase)) continue;
      const js = s.jogadores.filter((j) => j.equipa === e && j.chave !== 'GR').map((j) => ({ g: grupo(j.chave)!, c: j.chave, p: paraEquipa(e, j.p) }));
      const bola = paraEquipa(e, s.bola.p);
      const def = js.filter((j) => j.g === 'DC' || j.g === 'LAT'), med = js.filter((j) => j.g === 'MDC' || j.g === 'MC' || j.g === 'MO' || (j.g === 'EXT' && /^M[DE]$/.test(j.c))), atq = js.filter((j) => j.g === 'PL' || (j.g === 'EXT' && /^E[DE]$/.test(j.c)));
      const xs = (a: typeof js) => a.map((j) => j.p.x), ys = (a: typeof js) => a.map((j) => j.p.y);
      put(fase, 'linha_def_desvio', sd(xs(def)));
      // Linhas vivas: algum defesa fora da linha (a marcar/pressionar) e o maior buraco entre os que ficam (m).
      const linha = s.jogadores.filter((j) => j.equipa === e && daLinha(j)), fora = linha.filter(foraDaLinha);
      put(fase, 'defesa_fora_da_linha', fora.length ? 1 : 0);
      if (fora.length) { const yy = linha.filter((j) => !fora.includes(j)).map((j) => paraEquipa(e, j.p).y).sort((a, b) => a - b); let g = 0; for (let k = 1; k < yy.length; k++) g = Math.max(g, yy[k] - yy[k - 1]); put(fase, 'maior_buraco_com_saida', g); }
      put(fase, 'linha_def_largura', Math.max(...ys(def)) - Math.min(...ys(def)));
      put(fase, 'linha_def_x', mean(xs(def)));
      put(fase, 'linha_med_desvio', sd(xs(med)));
      put(fase, 'def_med', mean(xs(med)) - mean(xs(def)));
      put(fase, 'med_atq', mean(xs(atq)) - mean(xs(med)));
      put(fase, 'bloco_comprimento', Math.max(...xs(js)) - Math.min(...xs(js)));
      put(fase, 'bloco_largura', Math.max(...ys(js)) - Math.min(...ys(js)));
      put(fase, 'deslize', (mean(ys(js)) - 34) * Math.sign(bola.y - 34 || 1));
      put(fase, 'bola_y_desvio', Math.abs(bola.y - 34));
      let perto = 0; for (let i = 0; i < js.length; i++) for (let k = i + 1; k < js.length; k++) if (Math.hypot(js[i].p.x - js[k].p.x, js[i].p.y - js[k].p.y) < 3) perto++;
      put(fase, 'pares_a_menos_3m', perto);
      // Corredores (5 de 13,6 m) ocupados por jogadores no meio-campo ofensivo; e pares alinhados (mesma faixa horizontal ±1,5 m, a < 15 m).
      const fr = js.filter((j) => j.p.x > 52.5), cor = new Set(fr.map((j) => Math.min(4, Math.floor(j.p.y / 13.6))));
      put(fase, 'corredores_ocupados', cor.size);
      let alin = 0; for (let i = 0; i < js.length; i++) for (let k = i + 1; k < js.length; k++) if (Math.abs(js[i].p.x - js[k].p.x) < 1.5 && Math.abs(js[i].p.y - js[k].p.y) < 15 && js[i].g === js[k].g && js[i].g !== 'DC') alin++;
      put(fase, 'alinhados_sem_escalonamento', alin);
      put(fase, 'atras_da_bola', js.filter((j) => j.p.x < bola.x).length);
      // Bola num flanco do último terço: colegas dentro da área (o cruzamento precisa de destinatários).
      if (bola.x > 75 && Math.abs(bola.y - 34) > 14) put(fase, 'na_area_bola_no_flanco', js.filter((j) => j.p.x > 88.5 && j.p.y > 13.84 && j.p.y < 54.16).length);
      if (e === 0) for (const j of js) { const f = (forma[fase][j.c] ??= [0, 0, 0]); f[0] += j.p.x; f[1] += j.p.y; f[2]++; }
    }
  }
}
const REF: Record<string, string> = {
  linha_def_desvio: '≤ 1,5 m (DEF); a atacar pode subir', linha_def_largura: '30–40 m (DEF)', def_med: '8–12 m', med_atq: '8–14 m',
  bloco_comprimento: '28–38 m (DEF)', bloco_largura: '38–45 m (DEF), 55–65 m (ATQ)', deslize: '> 3 m para o lado da bola (DEF)',
  pares_a_menos_3m: '≈ 0–1', defesa_fora_da_linha: 'fracção do tempo', maior_buraco_com_saida: '≤ 15 m (os colegas fecham)', na_area_bola_no_flanco: '≥ 3 (finalização)', corredores_ocupados: '5 (ATQ criação/finalização)', alinhados_sem_escalonamento: 'baixo (ATQ)',
};
const out: Record<string, Record<string, number>> = {};
for (const f of FASES) { out[f] = {}; for (const [k, v] of Object.entries(acc[f])) out[f][k] = +mean(v).toFixed(2); out[f].amostras = acc[f].linha_def_x?.length ?? 0; }
console.log(`Posicionamento — ${N} jogos, ${eA} (4-3-3) × ${eB} (4-4-2), amostras a cada 1 s\n`);
const ks = Object.keys(out.DEF_ORGANIZADA);
console.log(['métrica'.padEnd(28), ...FASES.map((f) => f.padEnd(15)), 'referência'].join(' '));
for (const k of ks) console.log([k.padEnd(28), ...FASES.map((f) => String(out[f][k]).padEnd(15)), REF[k] ?? ''].join(' '));
if (saida) writeFileSync(saida, JSON.stringify({ metricas: out, forma: Object.fromEntries(FASES.map((f) => [f, Object.fromEntries(Object.entries(forma[f]).map(([c, [x, y, n]]) => [c, [x / n, y / n]]))])) }));
