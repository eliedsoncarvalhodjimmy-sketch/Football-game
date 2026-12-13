// Métricas de remates e cruzamentos do Motor2D (DECISIONS 247): remates de cabeça/pé/livre, cruzamentos certos,
// passes, dribles, faltas, por equipa e por jogo. Uso: npx tsx scripts/remates-motor2d.ts
import { Motor2D } from '../src/engine/match2d/Motor2D.ts';
import { gerarEquipa2D } from '../src/engine/match2d/equipas.ts';
const N = 10; const c: Record<string, number> = {};
const add = (k: string, v = 1) => { c[k] = (c[k] ?? 0) + v; };
for (let g = 0; g < N; g++) {
  const m = new Motor2D({ semente: `cal${g}`, equipas: [{ nome: 'A', formacao: '4-3-3', estilo: 'neutro' as never, jogadores: gerarEquipa2D('a' + g, 72, '4-3-3') }, { nome: 'B', formacao: '4-4-2', estilo: 'neutro' as never, jogadores: gerarEquipa2D('b' + g, 72, '4-4-2') }] });
  while (m.estado.tick < 54000) m.passo();
  const ev = m.registo;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i];
    if (e.tipo === 'remate') add('remate:' + (e.subtipo ?? 'PE'));
    if (e.tipo === 'golo') add('golo');
    if (e.tipo === 'cruzamento') {
      add('cruz');
      const n = ev.slice(i + 1, i + 12).find((x) => ['recepcao', 'cabeceamento', 'intercepcao', 'defesa', 'desarme', 'fora', 'reposicao', 'remate'].includes(x.tipo));
      if (n && (n.tipo === 'recepcao' || n.tipo === 'cabeceamento' || n.tipo === 'remate') && n.equipa === e.equipa) add('cruz_certo');
    }
  }
  const s = m.estado.estat;
  for (const k of ['passes', 'certos', 'remates', 'aBaliza', 'dribles', 'desarmes', 'faltas', 'cantos']) add('st_' + k, (s as any)[k][0] + (s as any)[k][1]);
  add('xg', s.xg[0] + s.xg[1]);
}
for (const k of Object.keys(c).sort()) console.log(k.padEnd(18), (c[k] / N / 2).toFixed(2));
