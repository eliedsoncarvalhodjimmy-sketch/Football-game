import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

export default defineConfig({
  base: './',
  // Prompt 13, Bloco 4: sem a importação do FM27 (packs-fm27/), o modo fm27 é o gerado (config/fm27.ts).
  define: { __FUTCEO_FM27_IMPORTADO__: JSON.stringify(existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json'))) },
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
