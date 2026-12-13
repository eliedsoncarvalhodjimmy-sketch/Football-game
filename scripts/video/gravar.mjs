// Grava as cenas do estúdio (scripts/video/estudio.html) em mp4. Uso: node scripts/video/gravar.mjs <quais> <saida.mp4> [porta]
// (precisa do servidor de desenvolvimento: npx vite --port <porta>)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
const [quais = 'bola', saida = 'video.mp4', porta = '5199', extra = ''] = process.argv.slice(2);
const dir = join(dirname(saida), '_quadros'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', (m) => { if (m.type() === 'error') console.error('pág:', m.text()); });
await p.goto(`http://localhost:${porta}/scripts/video/estudio.html${extra ? `?${extra}` : ''}`);
await p.waitForFunction(() => window.__cenas);
const cenas = await p.evaluate((q) => window.__cenas(q), quais);
console.log(cenas.length, 'cenas');
let n = 0;
for (let i = 0; i < cenas.length; i++) {
  const q = await p.evaluate((i) => window.__preparar(i), i);
  for (let k = 0; k < q; k++) { await p.evaluate((k) => window.__quadro(k), k); await p.screenshot({ path: join(dir, `${String(n++).padStart(6, '0')}.jpg`), type: 'jpeg', quality: 85 }); }
  console.log(i, cenas[i], q, 'quadros');
}
await b.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, '%06d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', saida]);
rmSync(dir, { recursive: true, force: true });
console.log('ok', saida, n, 'quadros');
