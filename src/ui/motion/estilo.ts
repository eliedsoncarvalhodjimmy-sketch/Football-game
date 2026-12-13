// Prompt 18, Bloco 4: CSS dos motion graphics, copiado do protótipo aprovado (fundo quase preto, fotografia com
// aproximação lenta e correcção de cor sóbria, linha fina e um só tom de destaque, textos a entrar em escada).
// Injectado uma vez, com prefixo `mo-` para não tocar no resto da interface.
import { MOTION } from '../../config/motion.ts';

const [k, h, p, l, r] = MOTION.escada.map((x) => `${x / 1000}s`);

export const CSS_MOTION = `
.mo-ov{position:fixed;inset:0;z-index:9000;background:#0b0c0ef0;display:grid;place-items:center;padding:16px;--mo-a:#c9a86a;color:#f2f2f0;font-family:system-ui,sans-serif;animation:mo-f .3s both}
.mo-ov.sai{animation:mo-o .35s both}
.mo-palco{position:relative;width:100%;max-width:720px}
.mo-s{position:relative;aspect-ratio:4/5;max-height:80vh;width:100%;border-radius:14px;overflow:hidden;background:#16181b;cursor:pointer}
@media(min-width:600px){.mo-s{aspect-ratio:16/10}}
.mo-s img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.7) brightness(.8)}
.mo-v{position:absolute;inset:0;background:linear-gradient(transparent 35%,#0b0c0ef2 92%)}
.mo-t{position:absolute;left:20px;right:20px;bottom:20px}
.mo-k{font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:var(--mo-a-t,var(--mo-a))}
.mo-s h2{font-weight:500;font-size:25px;margin:8px 0 6px;color:#f2f2f0}.mo-s p{font-size:13px;color:#c5c6c4;margin:0}
.mo-l{height:1px;background:var(--mo-a);margin:14px 0 10px;transform-origin:left}
.mo-r{display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#c5c6c4}
.mo-clube{display:inline-flex;align-items:center;gap:6px}.mo-clube .escudo{opacity:.85}
.mo-dest{margin-bottom:10px}.mo-dest .escudo{width:56px;height:56px}
.mo-on img{animation:mo-z 7s cubic-bezier(.2,.6,.2,1) both}.mo-on .mo-v{animation:mo-f 1s both}
.mo-on .mo-dest{animation:mo-u 1s .2s both}
.mo-on .mo-k{animation:mo-u 1s ${k} both}.mo-on h2{animation:mo-u 1s ${h} both}.mo-on p{animation:mo-u 1s ${p} both}
.mo-on .mo-l{animation:mo-w 1.4s ${l} cubic-bezier(.6,0,.2,1) both}.mo-on .mo-r{animation:mo-u 1s ${r} both}
.mo-on .mo-l-cont{animation:mo-f .4s ${l} both,mo-c var(--mo-dur,2s) ${l} linear both}
.mo-apresentacao h2{font-size:32px}
.mo-saltar{position:absolute;top:10px;right:10px;z-index:2;background:#0b0c0ecc;color:#f2f2f0;border:1px solid #ffffff33;border-radius:999px;font-size:12px;padding:6px 12px;cursor:pointer}
.mo-leve .mo-on img{animation:none}
@keyframes mo-z{from{transform:scale(1.12);opacity:0}20%{opacity:1}to{transform:scale(1)}}
@keyframes mo-f{from{opacity:0}}@keyframes mo-o{to{opacity:0}}
@keyframes mo-u{from{opacity:0;transform:translateY(10px)}}@keyframes mo-w{from{transform:scaleX(0)}}
@keyframes mo-c{to{transform:scaleX(0)}}
@media(prefers-reduced-motion:reduce){.mo-ov *,.mo-ov{animation:none!important}}
`;

let injectado = false;
export function injectarCssMotion(doc: Document = document) {
  if (injectado || doc.getElementById('mo-css')) { injectado = true; return; }
  const s = doc.createElement('style'); s.id = 'mo-css'; s.textContent = CSS_MOTION; doc.head.appendChild(s);
  injectado = true;
}
