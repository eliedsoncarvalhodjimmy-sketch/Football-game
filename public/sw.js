// Service worker mínimo: offline-first (cache dos ficheiros pedidos).
const CACHE = 'futceo-v1';
// Prompt 10, Bloco 5: o áudio fica numa cache à parte, cache-first (não volta a pedir à rede uma vez guardado) e
// com limite e limpeza — nunca pré-cacheia o pacote todo na instalação, só `mus_menu` (o resto só quando é usado).
const CACHE_AUDIO = 'futceo-audio-v1';
const LIMITE_AUDIO_BYTES = 100 * 1024 * 1024; // 20 músicas de gestão (02/01/2027)
// Prompt 11B: o vídeo da Champions numa cache própria — nunca na instalação; guardado na véspera de um dia de
// Champions (ou pelo "Descarregar pacote de áudio") e servido daí em diante sem rede, com pedidos de intervalo (Range).
const CACHE_VIDEO = 'futceo-video-v1';
const PRE_CACHE_AUDIO = ['audio/audio.json', 'audio/mus_menu.mp3'];
// Prompt 18, Bloco 4: as 7 fotografias dos motion graphics das negociações (~175 KB) ficam disponíveis offline desde o início.
const PRE_CACHE_MOTION = ['mesa', 'contraproposta', 'leilao', 'assinatura', 'fechado', 'apresentacao', 'divida'].map((m) => `img/motion/${m}.webp`);

// App instalada (PWA): a página e o código de arranque já carregaram antes de o service worker existir, por isso
// guardam-se na instalação — a página inicial, o manifesto, os ícones e todo o código (assets.json).
const PRE_CACHE_SHELL = ['./', 'img/intro.jpg', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
async function preCacheShell() {
  const c = await caches.open(CACHE);
  await Promise.all(PRE_CACHE_SHELL.map((p) => fetch(p).then((r) => (r.ok ? c.put(p, r) : null)).catch(() => null)));
  // assets.json: todo o código da construção (o vite.config.ts escreve-o); sem ele (vite dev), nada a guardar.
  const lista = await fetch('assets.json').then((r) => (r.ok ? r.json() : [])).catch(() => []);
  await Promise.all(lista.map((p) => fetch(p).then((r) => (r.ok ? c.put(p, r) : null)).catch(() => null)));
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  const pre = (nome, lista) => caches.open(nome).then((c) => Promise.all(
    lista.map((p) => fetch(p).then((r) => (r.ok ? c.put(p, r) : null)).catch(() => null)),
  ));
  e.waitUntil(Promise.all([pre(CACHE_AUDIO, PRE_CACHE_AUDIO), pre(CACHE, PRE_CACHE_MOTION), preCacheShell()]));
});
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

/** Apaga as entradas mais antigas da cache de áudio até caber no orçamento (nunca apaga `mus_menu`, pré-cacheado). */
async function limparCacheAudio(c) {
  const chaves = await c.keys();
  const pesos = await Promise.all(chaves.map(async (req) => {
    const res = await c.match(req);
    return { req, tam: Number(res?.headers.get('content-length') ?? 0) };
  }));
  let total = pesos.reduce((s, p) => s + p.tam, 0);
  for (const p of pesos) {
    if (total <= LIMITE_AUDIO_BYTES) break;
    if (p.req.url.endsWith('mus_menu.mp3')) continue;
    await c.delete(p.req);
    total -= p.tam;
  }
}

/** Guarda estes URLs inteiros (200) na cache certa, se ainda lá não estiverem (mensagem da página). */
async function guardarNaCache(urls) {
  for (const u of urls) {
    const nome = u.endsWith('.mp4') ? CACHE_VIDEO : u.includes('/audio/') ? CACHE_AUDIO : CACHE;
    try {
      const c = await caches.open(nome);
      if (await c.match(u)) continue;
      const r = await fetch(u);
      if (r.status === 200) { await c.put(u, r); if (nome === CACHE_AUDIO) await limparCacheAudio(c); }
    } catch { /* sem rede: fica para a próxima */ }
  }
}
self.addEventListener('message', (e) => {
  if (e.data && e.data.tipo === 'guardar' && Array.isArray(e.data.urls)) e.waitUntil(guardarNaCache(e.data.urls));
});

/** Vídeo: da cache (inteiro ou o intervalo pedido, 206); sem cache, passa à rede tal como foi pedido (sem guardar). */
async function servirVideo(req) {
  const hit = await (await caches.open(CACHE_VIDEO)).match(req.url);
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer(), n = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let ini = m && m[1] ? Number(m[1]) : 0, fim = m && m[2] ? Number(m[2]) : n - 1;
  if (m && !m[1] && m[2]) { ini = Math.max(0, n - Number(m[2])); fim = n - 1; }
  fim = Math.min(fim, n - 1);
  if (ini > fim) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
  return new Response(buf.slice(ini, fim + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${ini}-${fim}/${n}`, 'Content-Length': String(fim - ini + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.pathname.endsWith('.mp4')) { e.respondWith(servirVideo(e.request)); return; }
  // Dados de referência da calibração (data/referencia/): nunca entram na cache (nem no jogo).
  if (url.pathname.includes('/data/referencia/')) return;
  const ehAudio = url.pathname.includes('/audio/');
  e.respondWith(
    caches.open(ehAudio ? CACHE_AUDIO : CACHE).then(async (c) => {
      // ignoreVary: os módulos pedidos pela página levam Origin, os guardados na instalação não.
      const hit = await c.match(e.request, { ignoreVary: true });
      if (ehAudio && hit) return hit; // cache-first: um som já guardado nunca volta a pedir à rede
      const rede = fetch(e.request).then(async (r) => {
        if (r.ok) { await c.put(e.request, r.clone()); if (ehAudio) await limparCacheAudio(c); }
        return r;
      }).catch(() => hit ?? (e.request.mode === 'navigate' ? c.match('./') : undefined));
      return hit || rede;
    }),
  );
});
