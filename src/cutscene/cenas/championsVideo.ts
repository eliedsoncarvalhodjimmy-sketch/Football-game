// Prompt 11B: a Champions com o vídeo de abertura (`cut_champions.mp4`). O vídeo é um <video> real por baixo do
// <canvas> (descodificado pelo hardware; nunca copiado para o canvas com drawImage); aqui só se calcula o
// enquadramento e se desenha a gráfica do jogo por cima no fim (fase, escudos, VS, estádio/cidade/data) — portado tal
// como está em `cutscene-realista/index.html` (`vidRect`, `cenaCLVideo`, ramo do vídeo em `draw`). Sem DOM: quem
// aplica o enquadramento ao <video> e esconde o canvas a meio é o invólucro (`src/ui/cutsceneVideo.ts`).
import { PALETA_CUTSCENE, VIDEO_CHAMPIONS } from '../../config/cutscene.ts';
import { clamp, easeInOut, easeOut, lerp, prog } from '../utilitarios.ts';
import { fitText, fnt } from '../efeitos.ts';
import { desenharEscudo } from '../escudo.ts';
import type { EscudosCena } from './comum.ts';
import type { ContextoCena } from '../tipos.ts';

export interface Rect { x: number; y: number; w: number; h: number }

/** Rectângulo do vídeo no ecrã: z = 0 é "contain" (cabe todo), z = 1 é "cover" (enche o ecrã). */
export function vidRect(W: number, H: number, vw: number, vh: number, z: number): Rect {
  const s = lerp(Math.min(W / vw, H / vh), Math.max(W / vw, H / vh), z), w = vw * s, h = vh * s;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

/** Ecrã vertical (telemóvel de pé)? O mesmo critério do protótipo. */
export const ehRetrato = (W: number, H: number) => W < H * 1.2;

/** Enquadramento do <video> num instante: ecrã largo = `cover` sem transformações; vertical = `contain` e, no zoom
 *  final, `scale(k)` com k = largura em cover / largura em contain. Nunca as duas coisas juntas. */
export function enquadramentoVideo(W: number, H: number, vw: number, vh: number, t: number, zoomFinal: [number, number]): { objectFit: 'cover' | 'contain'; transform: string } {
  if (!ehRetrato(W, H)) return { objectFit: 'cover', transform: 'none' };
  const z = easeInOut(prog(t, zoomFinal));
  const k = vidRect(W, H, vw, vh, z).w / vidRect(W, H, vw, vh, 0).w;
  return { objectFit: 'contain', transform: k > 1.001 ? `scale(${k.toFixed(4)})` : 'none' };
}

/** O canvas pode ficar escondido (o vídeo corre sozinho, mais fluido)? Entre ~0,7 s e pouco antes do zoom final,
 *  e nunca durante o fade de saltar. */
export function canvasLivre(t: number, zoomFinal: [number, number], saltando: boolean): boolean {
  return !saltando && t > VIDEO_CHAMPIONS.canvas_escondido_desde_s && t < zoomFinal[0] - VIDEO_CHAMPIONS.canvas_volta_antes_s;
}

/** Geometria do logótipo do vídeo no ecrã final (medida no último fotograma: y 34–65 %, x 41–59 % do vídeo). */
export function logoNoEcra(W: number, H: number, vw: number, vh: number) {
  const L = VIDEO_CHAMPIONS.logo;
  const rf = vidRect(W, H, vw, vh, 1);
  const lx = rf.x + L.cx * rf.w, ly = rf.y + L.cy * rf.h, lh = L.h * rf.h, lw = L.w * rf.w;
  return { lx, ly, lh, lw, lTop: ly - lh / 2, lBot: ly + lh / 2 };
}

/** A gráfica do jogo por cima do vídeo (só desenha a partir de `fase`, 27,6 s), mais os fades de entrada e do fim.
 *  `vw`/`vh`: dimensões do vídeo (1280×720 por omissão, se ainda não forem conhecidas). */
export function desenharGraficaVideo(c: ContextoCena, ctx: CanvasRenderingContext2D, escudos: EscudosCena, vw = 1280, vh = 720) {
  const { t, tl, largura: W, altura: H, dados: D } = c;
  const a = tl.actos, P = PALETA_CUTSCENE.champions;
  const retrato = ehRetrato(W, H);
  const { lx, ly, lh, lw, lTop, lBot } = logoNoEcra(W, H, vw, vh);
  const fp = easeOut(prog(t, a.fase)), hp = easeOut(prog(t, a.home)), ap = easeOut(prog(t, a.away)), vp = prog(t, a.vs), ep = easeOut(prog(t, a.estadio));
  const m = Math.min(W, H * 0.62);
  // escurecer a base para ler o rodapé por cima das linhas de néon
  if (ep > 0) { const g = ctx.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, 'rgba(2,6,31,0)'); g.addColorStop(1, `rgba(2,6,31,${(0.8 * ep).toFixed(2)})`); ctx.fillStyle = g; ctx.fillRect(0, H * 0.7, W, H * 0.3); }
  // fase (duas linhas, acima do logótipo)
  if (fp > 0) {
    const partes = D.fase.split('·').map((s) => s.trim());
    ctx.save(); ctx.globalAlpha = fp; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 10;
    const y2 = lTop - Math.max(H * 0.035, 14) + (1 - fp) * H * 0.02;
    let s2 = 0;
    if (partes[1]) { ctx.fillStyle = P.acc; s2 = fitText(ctx, partes[1].toUpperCase(), W * 0.8, m * 0.042, 600); ctx.fillText(partes[1].toUpperCase(), W / 2, y2); }
    const y1 = y2 - (s2 ? s2 * 1.5 : 0);
    ctx.fillStyle = '#fff'; const s1 = fitText(ctx, partes[0].toUpperCase(), W * 0.88, m * 0.064, 700); ctx.fillText(partes[0].toUpperCase(), W / 2, y1);
    ctx.shadowBlur = 0; ctx.fillStyle = P.acc; ctx.fillRect(W / 2 - fp * m * 0.2, y1 + s1 * 0.3, fp * m * 0.4, Math.max(2, m * 0.005));
    ctx.restore();
  }
  // escudos: ao lado do logótipo (ecrã largo) ou por baixo, com VS (vertical)
  const nomeMax = W * 0.36;
  if (!retrato) {
    const S = Math.min(lh * 0.78, W * 0.16), dx = lw / 2 + W * 0.06 + S / 2;
    if (hp > 0) desenharEscudo(ctx, escudos.casa, lerp(lx - dx - W * 0.15, lx - dx, hp), ly, S, D.casa, hp, nomeMax);
    if (ap > 0) desenharEscudo(ctx, escudos.fora, lerp(lx + dx + W * 0.15, lx + dx, ap), ly, S, D.fora, ap, nomeMax);
  } else {
    const S = Math.min(W * 0.26, H * 0.11), yE = lBot + H * 0.025 + S * 0.58;
    if (hp > 0) desenharEscudo(ctx, escudos.casa, lerp(-S, W * 0.25, hp), yE, S * (0.7 + 0.3 * hp), D.casa, hp, nomeMax);
    if (ap > 0) desenharEscudo(ctx, escudos.fora, lerp(W + S, W * 0.75, ap), yE, S * (0.7 + 0.3 * ap), D.fora, ap, nomeMax);
    if (vp > 0) {
      const pop = vp < 0.3 ? easeOut(vp / 0.3) * 1.25 : lerp(1.25, 1, easeOut((vp - 0.3) / 0.7));
      ctx.save(); ctx.translate(W / 2, yE); ctx.scale(pop, pop); ctx.globalAlpha = clamp(vp * 4);
      ctx.shadowColor = P.acc; ctx.shadowBlur = m * 0.05; ctx.fillStyle = '#fff'; ctx.font = fnt(S * 0.42, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('VS', 0, 0); ctx.restore();
    }
  }
  // rodapé: estádio · cidade, e a data
  if (ep > 0) {
    ctx.save(); ctx.globalAlpha = ep; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 8;
    const y = H * (retrato ? 0.915 : 0.895) + (1 - ep) * H * 0.03, txt = `${D.estadio} · ${D.cidade}`.toUpperCase();
    ctx.fillStyle = '#fff'; const s1 = fitText(ctx, txt, W * 0.9, m * 0.05, 700); ctx.fillText(txt, W / 2, y);
    ctx.fillStyle = P.acc; fitText(ctx, D.data.toUpperCase(), W * 0.9, m * 0.04, 600); ctx.fillText(D.data.toUpperCase(), W / 2, y + s1 * 1.35);
    ctx.restore();
  }
  // fades naturais: entrada (0–0,6 s) e o acto `fade` (o de saltar é o motor que o desenha)
  const fa = Math.max(1 - prog(t, [0, 0.6]), prog(t, a.fade));
  if (fa > 0) { ctx.fillStyle = `rgba(0,0,0,${fa.toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
}
