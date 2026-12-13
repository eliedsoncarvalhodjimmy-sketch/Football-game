// Prompt 11B: invólucro de DOM da Champions com vídeo (como `cutscene.ts` para a animada). <video playsinline
// preload="auto"> visível por baixo de um <canvas> transparente que só desenha a gráfica do fim; entre ~0,7 s e ~26 s o
// canvas fica escondido e o vídeo corre sozinho. O vídeo nunca é copiado para o canvas (drawImage trava no telemóvel).
// Devolve `false` sem abrir nada se o vídeo não carregar ou não tocar de todo: quem chama usa a reserva animada.
import { Cutscene } from '../cutscene/motor.ts';
import { CUTSCENE, VIDEO_CHAMPIONS } from '../config/cutscene.ts';
import { TL_CHAMPIONS_VIDEO } from '../cutscene/timelines/championsVideo.ts';
import { RelogioVideo } from '../cutscene/relogioVideo.ts';
import { tocarComSomOuMudo, fadeSaidaVideo } from '../cutscene/videoReproducao.ts';
import { canvasLivre, desenharGraficaVideo, enquadramentoVideo } from '../cutscene/cenas/championsVideo.ts';
import type { EscudosCena } from '../cutscene/cena.ts';
import type { ContextoCena, DadosCutscene } from '../cutscene/tipos.ts';
import type { AudioManager } from '../audio/AudioManager.ts';

export interface OpcoesCutsceneVideo {
  dados: DadosCutscene;
  escudos: EscudosCena;
  /** URL do `cut_champions.mp4` (ficheiro normal; nunca `data:`). */
  url: string;
  audio?: AudioManager;
}

/** URL do vídeo da Champions a partir do prefixo do sítio. */
export const urlVideoChampions = (baseUrl = '') => `${baseUrl}${VIDEO_CHAMPIONS.pasta}${VIDEO_CHAMPIONS.ficheiro}`;

/** Espera pelo primeiro fotograma (ou erro, ou o tempo limite). */
function esperarCarregar(v: HTMLVideoElement, ms: number): Promise<boolean> {
  if (v.readyState >= 2) return Promise.resolve(true);
  return new Promise((resolve) => {
    let feito = false;
    const fim = (ok: boolean) => { if (feito) return; feito = true; clearTimeout(timer); v.removeEventListener('loadeddata', bom); v.removeEventListener('error', mau); resolve(ok); };
    const bom = () => fim(true), mau = () => fim(false);
    const timer = setTimeout(() => fim(false), ms);
    v.addEventListener('loadeddata', bom);
    v.addEventListener('error', mau);
  });
}

/** Abre a Champions com vídeo. `true`: está a correr e `aoFechar` será chamado uma vez (fim ou Saltar); `false`:
 *  nada aberto (vídeo em falta, erro ou movimento reduzido) — usar a reserva. */
export async function abrirCutsceneVideo(op: OpcoesCutsceneVideo, aoFechar: () => void): Promise<boolean> {
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const el = document.createElement('div');
  el.className = 'cutscene cs-com-video';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', `Noite europeia: ${op.dados.casa.nome} e ${op.dados.fora.nome}`);
  el.style.visibility = 'hidden'; // até o vídeo ter o primeiro fotograma
  el.innerHTML = `<video class="cs-video" playsinline preload="auto"></video><canvas aria-label="Cutscene"></canvas><button class="cs-saltar" type="button">Saltar ›</button>`;
  const video = el.querySelector('video') as HTMLVideoElement;
  const canvas = el.querySelector('canvas') as HTMLCanvasElement;
  const botaoSaltar = el.querySelector('.cs-saltar') as HTMLElement;
  video.playsInline = true;
  video.setAttribute('webkit-playsinline', '');
  video.src = op.url;
  document.body.appendChild(el);
  const desmontar = () => { try { video.pause(); video.removeAttribute('src'); video.load(); } catch { /* nada */ } el.remove(); };

  if (!(await esperarCarregar(video, VIDEO_CHAMPIONS.carregar_limite_ms))) { desmontar(); return false; }
  op.audio?.abafarParaCutscene(); // música e ambiente em fade out antes do som do vídeo
  const r = await tocarComSomOuMudo(video, op.audio ? op.audio.volumeEfectivo('cutscene') : 1);
  if (r === 'falhou') { desmontar(); op.audio?.cutsceneFechou(); return false; }
  el.style.visibility = '';

  const relogio = new RelogioVideo(video, VIDEO_CHAMPIONS.duracao_s);
  video.addEventListener('ended', () => relogio.acabou());
  let fechado = false;
  const aoRedimensionar = () => cena.redimensionar();
  const fechar = () => {
    if (fechado) return;
    fechado = true;
    window.removeEventListener('resize', aoRedimensionar);
    desmontar();
    op.audio?.cutsceneFechou(); // volta a música de gestão (fade in)
    aoFechar();
  };
  const zoomFinal = TL_CHAMPIONS_VIDEO.actos.zoomFinal;
  let fitAtual = '', tfAtual = '', visAtual = '';
  const desenhar = (c: ContextoCena, ctx: CanvasRenderingContext2D) => {
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const e = enquadramentoVideo(c.largura, c.altura, vw, vh, c.t, zoomFinal);
    if (e.objectFit !== fitAtual) { video.style.objectFit = fitAtual = e.objectFit; }
    if (e.transform !== tfAtual) { video.style.transform = tfAtual = e.transform; }
    const vis = canvasLivre(c.t, zoomFinal, c.opacidadeSaida < 1) ? 'hidden' : 'visible';
    if (vis !== visAtual) { canvas.style.visibility = visAtual = vis; }
    if (vis === 'hidden') return;
    desenharGraficaVideo(c, ctx, op.escudos, vw, vh);
  };
  const cena = new Cutscene({ canvas, tl: TL_CHAMPIONS_VIDEO, dados: op.dados, desenhar, fonteTempo: relogio, aoTerminar: fechar, reduzidoForcado: false });
  cena.aoPoderSaltar((pode) => botaoSaltar.classList.toggle('on', pode));
  el.addEventListener('pointerdown', (ev) => { if ((ev.target as HTMLElement).closest('.cs-saltar')) return; cena.tocouNoEcra(); });
  botaoSaltar.addEventListener('click', () => { cena.saltar(); void fadeSaidaVideo(video, CUTSCENE.saltar_fade_ms); });
  window.addEventListener('resize', aoRedimensionar);
  cena.iniciar();
  return true;
}
