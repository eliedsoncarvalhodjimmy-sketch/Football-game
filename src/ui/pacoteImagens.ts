// Protótipo num link (DECISIONS 267): os ~1400 ficheiros de rostos e logos vão em pacotes (pacote-rostos.json,
// pacote-logos.json: caminho → WebP em base64) para caber no limite de ficheiros da página. Só no build com
// FUTCEO_PACOTE_IMAGENS=1 (vite.config.ts); no jogo normal as imagens continuam a ser ficheiros soltos e isto não faz nada.
// Os rostos vêm do worker já como texto SVG com o caminho, por isso a troca faz-se nos elementos da página.

declare const __FUTCEO_PACOTE_IMAGENS__: boolean;

const PACOTES = ['pacote-logos.json', 'pacote-rostos.json', 'pacote-rostos2.json', 'pacote-romano.json', 'pacote-edicoes.json', 'pacote-premios.json', 'pacote-entrada.json'];
const PREFIXOS = /(?:^|\/)((?:logos|rostos2?|romano|edicoes|premios|entrada)\/[^?#"']+)$/;
const mapa = new Map<string, string>();

const tipo = (p: string) => (p.endsWith('.csv') ? 'text/csv' : p.endsWith('.png') ? 'image/png' : p.endsWith('.svg') ? 'image/svg+xml' : p.endsWith('.jpg') ? 'image/jpeg' : p.endsWith('.glb') ? 'model/gltf-binary' : 'image/webp');

/** URL de uma imagem empacotada (blob:), ou null se não estiver em nenhum pacote. */
export function imagemEmpacotada(url: string | null | undefined): string | null {
  if (!url || !mapa.size) return null;
  const m = PREFIXOS.exec(url);
  return m ? mapa.get(m[1]) ?? null : null;
}

function trocar(el: Element) {
  for (const at of ['src', 'href']) {
    const v = el.getAttribute(at);
    const novo = imagemEmpacotada(v);
    if (novo && novo !== v) el.setAttribute(at, novo);
  }
}

function varrer(raiz: ParentNode) {
  if (raiz instanceof Element && (raiz.tagName === 'IMG' || raiz.tagName.toLowerCase() === 'image')) trocar(raiz);
  raiz.querySelectorAll?.('img, image').forEach(trocar);
}

let aObservar = false;
function observar() {
  if (aObservar || !mapa.size || typeof document === 'undefined') return;
  aObservar = true;
  varrer(document);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') trocar(m.target as Element);
      else m.addedNodes.forEach((n) => { if (n instanceof Element) varrer(n); });
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'href'] });
}

/**
 * Imagens guardadas neste aparelho pela importação dos dados reais (DECISIONS 290: logos/ e edicoes/). Entram no mesmo
 * mapa dos pacotes: os caminhos `logos/...` e `edicoes/...` das imagens da página passam a apontar para elas.
 */
export function registarImagensLocais(imagens: Record<string, Uint8Array>): void {
  for (const [k, v] of Object.entries(imagens)) mapa.set(k, URL.createObjectURL(new Blob([v as Uint8Array<ArrayBuffer>], { type: tipo(k) })));
  observar();
}

/** Carrega os pacotes (se o build os tiver) e passa a trocar os caminhos nas imagens que entram na página. */
export async function iniciarPacoteImagens(base: string): Promise<void> {
  if (typeof __FUTCEO_PACOTE_IMAGENS__ === 'undefined' || !__FUTCEO_PACOTE_IMAGENS__) return;
  // Modo leve da APK (?leve=1, depois de falhas seguidas ao abrir): sem as imagens em memória.
  if (new URLSearchParams(location.search).has('leve')) return;
  for (const f of PACOTES) {
    try {
      const r = await fetch(`${base}${f}`);
      if (!r.ok) continue;
      const j = (await r.json()) as Record<string, string>;
      for (const [k, b64] of Object.entries(j)) {
        const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        mapa.set(k, URL.createObjectURL(new Blob([bin], { type: tipo(k) })));
      }
    } catch { /* sem pacote: ficam os caminhos normais */ }
  }
  observar();
}
