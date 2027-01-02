import { defineConfig } from 'vite';
import { resolve, relative } from 'node:path';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import type { Plugin } from 'vite';
import { createHash } from 'node:crypto';
import { empacotarDados } from './src/data/pacoteDados.ts';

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

/**
 * Prompt 16, Bloco D: fotos do jornalista de mercado (romano/web/*.webp, 256 px, feitas por scripts/romano-webp.py a partir
 * de romano/*.jpg). Pasta fora do repositório, uso privado: só no modo fm27 com a importação; no gerado nunca entram
 * (a interface mostra uma silhueta e o nome genérico).
 */
function fotosJornalista(): Plugin {
  const pasta = resolve(__dirname, 'romano/web');
  const activo = () => process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json')) && existsSync(pasta);
  let outDir = 'dist';
  return {
    name: 'futceo-fotos-jornalista',
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/romano\/([a-z0-9_]+\.webp)/.exec(req.url ?? '');
        if (!m || !activo()) return next();
        const f = resolve(pasta, m[1]);
        if (!existsSync(f)) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', 'image/webp');
        res.end(readFileSync(f));
      });
    },
    closeBundle() {
      if (!activo()) return;
      mkdirSync(resolve(__dirname, outDir, 'romano'), { recursive: true });
      for (const n of readdirSync(pasta)) if (n.endsWith('.webp')) copyFileSync(resolve(pasta, n), resolve(__dirname, outDir, 'romano', n));
    },
  };
}

/**
 * Prompt 27: fotografias de referência da Bola de Ouro (assets/premios-fonte/*.jpg; imagens de imprensa, uso privado,
 * docs/creditos_imagens.md). Fora do repositório; servidas em /premios/ e copiadas para dist/premios/ só no modo fm27 com a
 * importação. No gerado nunca entram: a cerimónia desenha o troféu em código. 28/12/2026: a mesma regra para as da entrada
 * em campo (assets/entrada-fonte/*.jpg → /entrada/).
 */
function fotosPrivadas(rota: 'premios' | 'entrada'): Plugin {
  const pasta = resolve(__dirname, `assets/${rota}-fonte`), pedido = new RegExp(`/${rota}/([a-z]+\\.jpg)`);
  const activo = () => process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json')) && existsSync(pasta);
  let outDir = 'dist';
  return {
    name: `futceo-fotos-${rota}`,
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = pedido.exec(req.url ?? '');
        if (!m || !activo()) return next();
        const f = resolve(pasta, m[1]);
        if (!existsSync(f)) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', 'image/jpeg');
        res.end(readFileSync(f));
      });
    },
    closeBundle() {
      if (!activo()) return;
      mkdirSync(resolve(__dirname, outDir, rota), { recursive: true });
      for (const n of readdirSync(pasta)) if (/^[a-z]+\.jpg$/.test(n)) copyFileSync(resolve(pasta, n), resolve(__dirname, outDir, rota, n));
    },
  };
}

/**
 * Protótipo num link (DECISIONS 267): com FUTCEO_PACOTE_IMAGENS=1 junta rostos/, logos/ (excepto o mapa) e corpo/ em
 * pacote-rostos.json e pacote-logos.json (caminho → base64) e apaga os ficheiros soltos, para a página caber no limite de
 * ficheiros. A interface troca os caminhos ao arrancar (src/ui/pacoteImagens.ts).
 */
const PACOTE_IMAGENS = process.env.FUTCEO_PACOTE_IMAGENS === '1';
function pacoteImagens(): Plugin {
  let outDir = 'dist';
  return {
    name: 'futceo-pacote-imagens',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle: {
      order: 'post',
      handler() {
        if (!PACOTE_IMAGENS) return;
        const raiz = resolve(__dirname, outDir);
        // O pacote 2 de rostos (Prompt 34) fica solto na APK (cada imagem só se lê quando aparece); no link vai num pacote, pelo limite de ficheiros.
        for (const pasta of ['rostos', ...(process.env.FUTCEO_APK === '1' ? [] : ['rostos2']), 'logos', 'romano', 'edicoes', 'premios', 'entrada']) {
          const dir = resolve(raiz, pasta);
          if (!existsSync(dir)) continue;
          const out: Record<string, string> = {};
          const andar = (d: string) => {
            for (const n of readdirSync(d)) {
              const f = resolve(d, n);
              if (statSync(f).isDirectory()) { andar(f); continue; }
              if (!/\.(webp|png|jpg|svg|glb)$/i.test(n)) continue;
              out[relative(raiz, f).split('\\').join('/')] = readFileSync(f).toString('base64');
              rmSync(f);
            }
          };
          andar(dir);
          writeFileSync(resolve(raiz, `pacote-${pasta}.json`), JSON.stringify(out));
        }
      },
    },
  };
}

/** App instalada (DECISIONS 290): lista do código em dist/assets/ (sem as páginas de teste), que o sw.js guarda na instalação. */
function listaAssets(): Plugin {
  let outDir = 'dist';
  return {
    name: 'futceo-lista-assets',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      const pasta = resolve(__dirname, outDir, 'assets');
      if (!existsSync(pasta)) return;
      const lista = readdirSync(pasta).filter((n) => !n.startsWith('test-')).map((n) => `assets/${n}`);
      writeFileSync(resolve(__dirname, outDir, 'assets.json'), JSON.stringify(lista));
    },
  };
}

/**
 * Editor de base de dados (DECISIONS 273): fotos de data/fm27/edicoes/fotos/ (fora do repositório, uso pessoal), servidas em
 * /edicoes/ e copiadas para dist/edicoes/ só no modo fm27 com a importação. No gerado nunca entram.
 */
function fotosEditadas(): Plugin {
  const pasta = resolve(__dirname, 'data/fm27/edicoes/fotos');
  const activo = () => process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json')) && existsSync(pasta);
  let outDir = 'dist';
  const tipos: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
  return {
    name: 'futceo-fotos-editadas',
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/edicoes\/([a-z]\/[A-Za-z0-9_-]+\.(webp|jpg|png))/.exec(req.url ?? '');
        if (!m || !activo()) return next();
        const f = resolve(pasta, m[1]);
        if (!existsSync(f)) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', tipos[m[2]]);
        res.end(readFileSync(f));
      });
    },
    closeBundle() {
      if (!activo()) return;
      for (const s of readdirSync(pasta)) {
        if (!statSync(resolve(pasta, s)).isDirectory()) continue;
        mkdirSync(resolve(__dirname, outDir, 'edicoes', s), { recursive: true });
        for (const n of readdirSync(resolve(pasta, s))) copyFileSync(resolve(pasta, s, n), resolve(__dirname, outDir, 'edicoes', s, n));
      }
    },
  };
}

/**
 * Caras fotográficas do pack FM27 (uso pessoal; src/players/rostosFm27.ts): data/fm27/rostos-fm27/p/ (fora do repositório),
 * servidas em /rostos-fm27/p/ e copiadas soltas para dist/rostos-fm27/p/ só no modo fm27 com a importação (nunca no gerado
 * e nunca nos pacotes base64: são ~7000 ficheiros, carregados um a um quando aparecem no ecrã).
 */
function rostosFm27(): Plugin {
  const pasta = resolve(__dirname, 'data/fm27/rostos-fm27/p');
  const activo = () => process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/rostos.json')) && existsSync(pasta);
  let outDir = 'dist';
  return {
    name: 'futceo-rostos-fm27',
    configResolved(c) { outDir = c.build.outDir; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /\/rostos-fm27\/p\/(\d{4}\.webp)/.exec(req.url ?? '');
        if (!m || !activo()) return next();
        const f = resolve(pasta, m[1]);
        if (!existsSync(f)) { res.statusCode = 404; res.end(); return; }
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'max-age=31536000, immutable');
        res.end(readFileSync(f));
      });
    },
    closeBundle() {
      if (!activo()) return;
      mkdirSync(resolve(__dirname, outDir, 'rostos-fm27', 'p'), { recursive: true });
      // Só as caras do índice (as renderizações 3D marcadas 'x' ficam de fora).
      const ind = JSON.parse(readFileSync(resolve(__dirname, 'packs-fm27/_fm27/rostos.json'), 'utf8')) as { rostos: [number, string, string][] };
      ind.rostos.forEach((r, i) => {
        const n = `${String(i).padStart(4, '0')}.webp`;
        if (r[2] !== 'x' && existsSync(resolve(pasta, n))) copyFileSync(resolve(pasta, n), resolve(__dirname, outDir, 'rostos-fm27', 'p', n));
      });
    },
  };
}

/** Modo fm27 com a importação feita (senão: gerado em tudo, sem dados nem logos do FM27 no pacote). */
const FM27_ACTIVO = process.env.FUTCEO_FONTE !== 'gerado' && existsSync(resolve(__dirname, 'packs-fm27/_fm27/assinatura.json'));

/** APK (30/12/2026): os CSV e JSON do jogo vão num ficheiro binário em assets/ e não no código (src/data/pacoteDados.ts). As mesmas
 *  pastas e a mesma regra do GlobSource: os de packs-fm27/ só no modo fm27 com a importação. */
const APK = process.env.FUTCEO_APK === '1';
const DADOS_APK = APK ? (() => {
  const fs: Record<string, string> = {};
  const andar = (d: string, ext: RegExp, fundo: boolean) => {
    for (const n of readdirSync(resolve(__dirname, d))) {
      const f = resolve(__dirname, d, n);
      if (n.startsWith('.')) continue;
      if (statSync(f).isDirectory()) { if (fundo) andar(`${d}/${n}`, ext, true); } else if (ext.test(n)) fs[`/${d}/${n}`] = readFileSync(f, 'utf8');
    }
  };
  andar('packs', /\.(json|csv)$/, true);
  andar('data/geo', /\.csv$/, false);
  if (FM27_ACTIVO) andar('packs-fm27', /\.(json|csv)$/, true);
  const b = empacotarDados(fs);
  return { b, nome: `dados-${createHash('sha256').update(b).digest('hex').slice(0, 8)}.bin` };
})() : null;
function dadosApk(): Plugin {
  let outDir = 'dist';
  return {
    name: 'futceo-dados-apk', apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() { if (DADOS_APK && existsSync(resolve(__dirname, outDir, 'assets'))) writeFileSync(resolve(__dirname, outDir, 'assets', DADOS_APK.nome), DADOS_APK.b); },
  };
}

/** APK (15/12/2026): com FUTCEO_APK=1 a página leva uma política de segurança (CSP) que só deixa carregar e contactar a
 *  própria app — nenhum pedido sai para a internet, mesmo que algum código o tentasse. */
function soLocal(): Plugin {
  const csp = ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self' data: blob:", "worker-src 'self' blob:", "object-src 'none'", "base-uri 'self'", "form-action 'none'"].join('; ');
  return { name: 'futceo-so-local', apply: 'build', transformIndexHtml: (html) => (process.env.FUTCEO_APK === '1' ? html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`) : html) };
}

/** Versão sem dados reais (02/01/2027): as músicas que só existem no aparelho não vão no pacote. */
function semMusicasPrivadas(): Plugin {
  let outDir = 'dist';
  return {
    name: 'futceo-sem-musicas-privadas', apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      const d = resolve(__dirname, outDir, 'audio');
      if (!FM27_ACTIVO && existsSync(d)) for (const n of readdirSync(d)) if (n === 'audio_privado.json' || /^mus_gestao_(1[1-9]|[2-9]\d)\.mp3$/.test(n)) rmSync(resolve(d, n));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [logosLocais(), fotosJornalista(), fotosPrivadas('premios'), fotosPrivadas('entrada'), fotosEditadas(), rostosFm27(), pacoteImagens(), dadosApk(), semMusicasPrivadas(), listaAssets(), soLocal()],
  // Prompt 13/14: no modo gerado (publicável), ou sem a importação, nenhum ficheiro de packs-fm27/ entra no pacote.
  resolve: { alias: [
    ...(FM27_ACTIVO ? [] : [{ find: /^\.\/globFm27\.ts$/, replacement: resolve(__dirname, 'src/data/globFm27Vazio.ts') }]),
    ...(APK ? [{ find: /^\.\.\/data\/GlobSource\.ts$/, replacement: resolve(__dirname, 'src/data/GlobSourceFicheiro.ts') }] : []),
  ] },
  // Prompt 13, Bloco 4: sem a importação do FM27 (packs-fm27/), o modo fm27 é o gerado (config/fm27.ts).
  define: { __FUTCEO_DADOS__: JSON.stringify(DADOS_APK?.nome ?? ''), __FUTCEO_FM27_IMPORTADO__: JSON.stringify(FM27_ACTIVO), __FUTCEO_PACOTE_IMAGENS__: JSON.stringify(PACOTE_IMAGENS), __FUTCEO_VERSAO__: JSON.stringify(process.env.FUTCEO_VERSAO ?? ''), __FUTCEO_BUILD__: JSON.stringify(String(Date.now())) },
  worker: { format: 'es' },
  // JSX dos componentes React (rostos e página de teste) sem plugin: o esbuild do Vite trata do .tsx.
  esbuild: { jsx: 'automatic' },
  build: {
    target: 'es2022',
    // APK: mapas de código à parte (não entram no pacote), para localizar um erro reportado do aparelho (15/12/2026).
    sourcemap: process.env.FUTCEO_APK === '1' ? 'hidden' : false,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        'test-faces': resolve(__dirname, 'test-faces/index.html'),
        'test-cutscene': resolve(__dirname, 'test-cutscene/index.html'),
      },
    },
  },
});
