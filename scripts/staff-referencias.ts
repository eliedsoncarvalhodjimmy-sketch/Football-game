// Mede, nos clubes do save (modo fm27), os percentis 5, 50 e 95 do valor de cada área do staff (config/staffEfeitos.ts).
// Só conta quem tem ficha no save. Uso: FUTCEO_FONTE=fm27 npx tsx scripts/staff-referencias.ts [todos]
import { mundo } from '../tests/helpers.ts';
import { AREAS } from '../src/config/staffEfeitos.ts';
import { calcularAreas, efeitosClube, IDS_AREA, pessoasDoClube } from '../src/staff/efeitos.ts';
import { IFM } from '../src/config/staffOvr.ts';
const w = await mundo(), F = w.fichas, todos = process.argv[2] === 'todos' || w.fonte !== 'fm27';
const pc = (v: number[], p: number) => (v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : NaN);
const t0 = performance.now(); for (let c = 0; c < w.clubes.length; c++) efeitosClube(w, c);
console.log('ms para as 22 áreas de todos os clubes', (performance.now() - t0).toFixed(0), 'clubes', w.clubes.length, 'pessoas', w.fichas.pessoas);
for (const a of IDS_AREA) {
  const v: number[] = [], e: number[] = [];
  w.clubes.forEach((_, c) => {
    if (w.liga[c] < 0) return;
    const ps = pessoasDoClube(w, c).filter((p) => todos || F.uid[F.linha(p.id)] > 0), x = calcularAreas(w, ps, 0);
    if (ps.some((p) => AREAS[a].quem.includes(p.papel))) v.push(x.valor[IFM[a]]);
    e.push(efeitosClube(w, c).e[IFM[a]]);
  });
  v.sort((x, y) => x - y);
  console.log(a.padEnd(22), 'n', v.length, 'p5', pc(v, 0.05).toFixed(1), 'p50', pc(v, 0.5).toFixed(1), 'p95', pc(v, 0.95).toFixed(1), '| config', AREAS[a].fraco, AREAS[a].mediana, AREAS[a].forte, '| e médio no arranque', (e.reduce((s, x) => s + x, 0) / e.length).toFixed(2));
}
