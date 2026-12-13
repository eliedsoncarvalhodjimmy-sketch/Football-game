// Prompt 18, Bloco 4: leitor dos motion graphics. Sobrepõe as cenas ao ecrã, uma de cada vez, com botão Saltar (e
// toque para saltar), respeita `prefers-reduced-motion` e passa a modo leve (sem aproximação da fotografia) se as
// primeiras frames ficarem abaixo de 40 fps. As imagens carregam só quando a animação vai tocar (sob demanda; o
// service worker guarda-as para offline como as outras de `img/`).
import { MOTION } from '../../config/motion.ts';
import { htmlCena, type Cena } from './cenas.ts';
import { injectarCssMotion } from './estilo.ts';

/** Cor de destaque: a cor principal do clube do utilizador (a mais visível das duas sobre fundo escuro). */
export function corDestaque(cores: [string, string] | undefined): string {
  const lum = (h: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); if (!m) return -1;
    const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  if (!cores) return '#c9a86a';
  const [a, b] = cores, la = lum(a), lb = lum(b);
  if (la >= 0.06) return a;              // a principal lê-se bem sobre o fundo quase preto
  if (lb >= 0.06 && lb < 0.9) return b;  // senão a secundária, desde que não seja branco puro
  return '#c9a86a';                      // as duas escuras (ou inválidas): o tom neutro do protótipo
}

/** Cor dos rótulos pequenos: o mesmo tom, aclarado quando é escuro demais para ler sobre o fundo quase preto. */
export function corTexto(base: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(base.trim()); if (!m) return base;
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255];
  const lum = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  if (lum >= 0.45) return base;
  const t = Math.min(0.6, (0.45 - lum) * 1.4);
  return '#' + c.map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
}

const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const reduzido = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function carregar(src: string): Promise<void> {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(); i.onerror = () => ok(); i.src = src; });
}

/** Mede os fps das primeiras frames; abaixo do mínimo, liga o modo leve. */
function vigiarFps(ov: HTMLElement) {
  let n = 0, t0 = 0;
  const f = (t: number) => {
    if (!ov.isConnected) return;
    if (!t0) t0 = t;
    if (++n < MOTION.amostra_frames) { requestAnimationFrame(f); return; }
    const fps = (n - 1) * 1000 / Math.max(1, t - t0);
    if (fps < MOTION.fps_minimo) ov.classList.add('mo-leve');
    ov.dataset.fps = String(Math.round(fps));
  };
  requestAnimationFrame(f);
}

function contador(sec: HTMLElement, reduz: boolean) {
  const n = sec.querySelector<HTMLElement>('[data-mo-n]'); if (!n) return;
  const alvo = Number(n.dataset.moN);
  if (reduz) { n.textContent = `${alvo}%`; return; }
  let s: number | undefined;
  const g = (t: number) => {
    s ??= t;
    const x = Math.min(Math.max((t - s - MOTION.contador.inicio) / MOTION.contador.dura, 0), 1);
    n.textContent = `${Math.round(alvo * (1 - Math.pow(1 - x, 3)))}%`;
    if (x < 1 && sec.isConnected) requestAnimationFrame(g);
  };
  requestAnimationFrame(g);
}

/** Toca as cenas em sequência; resolve quando acabam ou quando o utilizador salta (salta tudo). */
export async function tocarMotion(cenas: Cena[], cores?: [string, string], doc: Document = document): Promise<void> {
  if (!cenas.length) return;
  injectarCssMotion(doc);
  await Promise.all([...new Set(cenas.map((c) => c.img))].map(carregar));
  const ov = doc.createElement('div');
  ov.className = 'mo-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-live', 'polite');
  const cor = corDestaque(cores);
  ov.style.setProperty('--mo-a', cor); ov.style.setProperty('--mo-a-t', corTexto(cor));
  ov.innerHTML = '<div class="mo-palco"><button class="mo-saltar" type="button">Saltar</button><div class="mo-cena"></div></div>';
  doc.body.appendChild(ov);
  vigiarFps(ov);
  let saltou = false, acorda: (() => void) | null = null;
  const saltar = () => { saltou = true; acorda?.(); };
  ov.addEventListener('click', saltar);
  const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') saltar(); };
  doc.addEventListener('keydown', tecla);
  const reduz = reduzido();
  const alvo = ov.querySelector<HTMLElement>('.mo-cena')!;
  for (const c of cenas) {
    if (saltou) break;
    alvo.innerHTML = htmlCena(c);
    const sec = alvo.firstElementChild as HTMLElement;
    const dur = MOTION.duracao[c.momento] * (reduz ? 0.6 : 1);
    sec.style.setProperty('--mo-dur', `${Math.max(0.5, (dur - MOTION.escada[3]) / 1000)}s`);
    void sec.offsetWidth; sec.classList.add('mo-on');
    contador(sec, reduz);
    await Promise.race([espera(dur), new Promise<void>((r) => { acorda = r; })]);
  }
  doc.removeEventListener('keydown', tecla);
  ov.classList.add('sai');
  await espera(saltou ? 0 : 300);
  ov.remove();
}
