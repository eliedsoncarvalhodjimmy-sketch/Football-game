// Recorte de foto para o editor (Prompt 17, secção 6): abre a imagem escolhida (galeria ou câmara), deixa arrastar e fazer
// zoom dentro de um quadrado, mostra a pré-visualização nos tamanhos em que aparece e guarda em WebP 256×256. Nunca estica:
// o zoom mínimo é o que cobre o quadrado e a imagem só se move dentro dele.
import { EDITOR } from '../config/editor.ts';

const L = EDITOR.foto.lado;

export function recortarFoto(ficheiro: File): Promise<string | null> {
  return new Promise((ok) => {
    const img = new Image();
    const url = URL.createObjectURL(ficheiro);
    img.onerror = () => { URL.revokeObjectURL(url); alert('Não consegui abrir essa imagem.'); ok(null); };
    img.onload = () => {
      const base = Math.max(L / img.width, L / img.height); // cobre o quadrado sem esticar
      let zoom = 1, ox = (L - img.width * base) / 2, oy = (L - img.height * base) / 2, forma: 'quadrado' | 'redondo' = 'quadrado';
      const fundo = document.createElement('div');
      fundo.className = 'ed-modal';
      fundo.innerHTML = `<div class="ed-caixa" role="dialog" aria-label="Recortar foto"><h3>Recortar foto</h3>
        <canvas class="ed-corte" width="${L}" height="${L}" aria-label="Arrasta para enquadrar"></canvas>
        <label class="ed-linha">Zoom <input type="range" id="rz" min="1" max="4" step="0.01" value="1"></label>
        <div class="ed-linha"><button class="btn" id="rf">Forma: quadrada</button></div>
        <div class="ed-prev"><canvas width="96" height="96" data-t="96"></canvas><canvas width="56" height="56" data-t="56"></canvas><canvas width="32" height="32" data-t="32"></canvas><span class="rot">ficha · notícia · lista</span></div>
        <div class="ed-nav"><button class="btn" id="rc">Cancelar</button><button class="btn prim" id="rg">Usar esta foto</button></div></div>`;
      document.body.appendChild(fundo);
      const cv = fundo.querySelector<HTMLCanvasElement>('.ed-corte')!, g = cv.getContext('2d')!;
      const prevs = Array.from(fundo.querySelectorAll<HTMLCanvasElement>(".ed-prev canvas"));
      const limitar = () => {
        const w = img.width * base * zoom, h = img.height * base * zoom;
        ox = Math.min(0, Math.max(L - w, ox)); oy = Math.min(0, Math.max(L - h, oy));
      };
      const desenhar = () => {
        limitar();
        g.clearRect(0, 0, L, L);
        g.drawImage(img, ox, oy, img.width * base * zoom, img.height * base * zoom);
        for (const p of prevs) {
          const t = p.width, c = p.getContext('2d')!;
          c.clearRect(0, 0, t, t); c.save();
          if (forma === 'redondo') { c.beginPath(); c.arc(t / 2, t / 2, t / 2, 0, Math.PI * 2); c.clip(); }
          c.drawImage(cv, 0, 0, L, L, 0, 0, t, t); c.restore();
        }
        cv.style.borderRadius = forma === 'redondo' ? '50%' : '6px';
      };
      desenhar();
      let arrasto: { x: number; y: number } | null = null;
      const k = () => L / cv.getBoundingClientRect().width;
      cv.addEventListener('pointerdown', (e) => { arrasto = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { if (!arrasto) return; ox += (e.clientX - arrasto.x) * k(); oy += (e.clientY - arrasto.y) * k(); arrasto = { x: e.clientX, y: e.clientY }; desenhar(); });
      cv.addEventListener('pointerup', () => { arrasto = null; });
      fundo.querySelector<HTMLInputElement>('#rz')!.addEventListener('input', (e) => {
        const novo = Number((e.target as HTMLInputElement).value), cx = (L / 2 - ox) / (base * zoom), cy = (L / 2 - oy) / (base * zoom);
        zoom = novo; ox = L / 2 - cx * base * zoom; oy = L / 2 - cy * base * zoom; desenhar();
      });
      fundo.querySelector('#rf')!.addEventListener('click', (e) => { forma = forma === 'quadrado' ? 'redondo' : 'quadrado'; (e.target as HTMLElement).textContent = `Forma: ${forma === 'quadrado' ? 'quadrada' : 'redonda'}`; desenhar(); });
      const fechar = (v: string | null) => { URL.revokeObjectURL(url); fundo.remove(); ok(v); };
      fundo.querySelector('#rc')!.addEventListener('click', () => fechar(null));
      // A foto guardada é sempre o quadrado; a forma redonda é só do ecrã (CSS), por isso nada se perde.
      fundo.querySelector('#rg')!.addEventListener('click', () => fechar(cv.toDataURL(EDITOR.foto.tipo, EDITOR.foto.qualidade)));
    };
    img.src = url;
  });
}
