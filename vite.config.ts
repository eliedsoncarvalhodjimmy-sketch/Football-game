import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, copyFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Prompt 14: logos dos clubes e competições, da pasta local logos/ (fora do repositório; marcas registadas, uso privado).
 * Só no modo fm27 com a importação: servidos em /logos/ no desenvolvimento e copiados para dist/logos/ na construção.
 * No modo publicável (gerado), ou sem a pasta, nada é servido nem copiado (a interface usa o escudo genérico).
 */
function logosLocais(): Plugin {
  const pasta = resolve(__dirname, 'logos');
  const pedido = process.env.FUTCEO_FONTE === 'gerado' ? 'gerado' : 'fm27';
  const activo = () => pedido === 'fm27' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json')) && existsSync(resolve(pasta, 'logos_mapa.csv'));
  const tipos: Record<string, string> = { webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', csv: 'text/csv; charset=utf-8' };
  let outDir = 'dist';
  return {
    name: 'futceo-logos',
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/logos\/([^?#]+)/.exec(req.url ?? '');
        if (!m || !activo()) return next();
        const f = resolve(pasta, decodeURIComponent(m[1]));
        if (!f.startsWith(pasta + '/') || !existsSync(f) || !statSync(f).isFile()) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', tipos[f.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'max-age=86400');
        res.end(readFileSync(f));
      });
    },
    closeBundle() {
      if (!activo()) return;
      const copiar = (de: string, para: string) => {
        mkdirSync(para, { recursive: true });
        for (const n of readdirSync(de)) { const a = resolve(de, n), b = resolve(para, n); if (statSync(a).isDirectory()) copiar(a, b); else copyFileSync(a, b); }
      };
      copiar(pasta, resolve(__dirname, outDir, 'logos'));
    },
  };
}

/** Modo fm27 com a importação feita (senão: gerado em tudo, sem dados nem logos do FM27 no pacote). */
const FM27_ACTIVO = process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json'));

export default defineConfig({
  base: './',
  plugins: [logosLocais()],
  // Prompt 13/14: no modo gerado (publicável), ou sem a importação, nenhum ficheiro de packs-fm27/ entra no pacote.
  resolve: { alias: FM27_ACTIVO ? [] : [{ find: /^\.\/globFm27\.ts$/, replacement: resolve(__dirname, 'src/data/globFm27Vazio.ts') }] },
  // Prompt 13, Bloco 4: sem a importação do FM27 (packs-fm27/), o modo fm27 é o gerado (config/fm27.ts).
  define: { __FUTCEO_FM27_IMPORTADO__: JSON.stringify(FM27_ACTIVO) },
  worker: { format: 'es' },
  // JSX dos componentes React (rostos e página de teste) sem plugin: o esbuild do Vite trata do .tsx.
  esbuild: { jsx: 'automatic' },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        'test-faces': resolve(__dirname, 'test-faces/index.html'),
        'test-cutscene': resolve(__dirname, 'test-cutscene/index.html'),
      },
    },
  },
});
