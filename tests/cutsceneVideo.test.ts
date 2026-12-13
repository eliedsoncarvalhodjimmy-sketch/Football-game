// Prompt 11B: Champions com o vídeo de abertura + músicas de gestão lidas do manifesto. Corre em Node (sem <video>
// nem canvas): o relógio, o enquadramento, o esconder do canvas, a gráfica (num contexto 2D falso), o play recusado,
// o Saltar e a cadeia de reservas são todos puros. A reprodução a sério verifica-se no navegador (ver o relatório).
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { TL_CHAMPIONS_VIDEO } from '../src/cutscene/timelines/championsVideo.ts';
import { TL_CHAMPIONS } from '../src/cutscene/timelines/champions.ts';
import { TL_EUROPA } from '../src/cutscene/timelines/europa.ts';
import { RelogioVideo } from '../src/cutscene/relogioVideo.ts';
import { canvasLivre, desenharGraficaVideo, enquadramentoVideo, logoNoEcra, vidRect } from '../src/cutscene/cenas/championsVideo.ts';
import { tocarComSomOuMudo, fadeSaidaVideo, type VideoControlo } from '../src/cutscene/videoReproducao.ts';
import { abrirComReserva } from '../src/cutscene/reserva.ts';
import { VIDEO_CHAMPIONS } from '../src/config/cutscene.ts';
import { AUDIO, RE_FAIXA_GESTAO } from '../src/config/audio.ts';
import { AudioManager } from '../src/audio/AudioManager.ts';
import { faixasGestao } from '../src/audio/playlist.ts';
import type { ContextoCena, DadosCutscene } from '../src/cutscene/tipos.ts';

const DADOS: DadosCutscene = {
  competicao: 'champions', fase: 'Oitavos de final · 1.ª mão', estadio: 'Estádio da Luz', cidade: 'Lisboa', data: '10 Março 2027 · 21:00',
  casa: { nome: 'Benfica', sigla: 'SLB', cor: '#d7263d' }, fora: { nome: 'Arsenal', sigla: 'ARS', cor: '#1f6feb' },
};

/** Contexto 2D falso: conta as operações de desenho (fillText, fillRect, drawImage, fill, stroke). */
function ctxFalso() {
  const ops: string[] = [];
  const desenho = new Set(['fillText', 'fillRect', 'drawImage', 'fill', 'stroke', 'strokeText']);
  const alvo: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 8 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  const ctx = new Proxy(alvo, {
    get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { void a; if (desenho.has(k)) ops.push(k); }),
    set: (o, k: string, v) => { o[k] = v; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}
const contexto = (t: number, W = 390, H = 844): ContextoCena => ({ t, tl: TL_CHAMPIONS_VIDEO, dados: DADOS, largura: W, altura: H, dpr: 1, opacidadeSaida: 1, modoLeve: false });

describe('Champions com vídeo: linha de tempo (Prompt 11B, igual ao protótipo)', () => {
  it('~35 s; o vídeo de 0 a 31,28 s; a gráfica entra aos 27,6 s; fade 34,4–35', () => {
    expect(TL_CHAMPIONS_VIDEO.dur).toBe(35);
    expect(TL_CHAMPIONS_VIDEO.actos).toEqual({ video: [0, 31.28], zoomFinal: [26.3, 27.6], fase: [27.6, 28.6], home: [28, 29], away: [28.4, 29.4], vs: [28.8, 29.6], estadio: [29.4, 30.4], fade: [34.4, 35] });
    expect(VIDEO_CHAMPIONS.duracao_s).toBe(31.28);
  });
  it('a reserva animada (sem vídeo) e a Liga Europa ficam iguais ao protótipo', () => {
    expect(TL_CHAMPIONS).toEqual({ dur: 38, actos: { fundo: [0, 1.5], marca: [5, 8.5], marcaSobe: [10, 13], fase: [12.5, 15], painel: [14, 16], home: [16, 19.5], away: [21, 24.5], vs: [24, 27], estadio: [29, 33], trofeu: [29, 33], climax: [33, 37], fade: [37, 38] } });
    expect(TL_EUROPA).toEqual({ dur: 38, actos: { fundo: [0.5, 3], faixas: [0, 6], marca: [9, 12], fase: [12.5, 15.5], painel: [18, 20], home: [20, 23], away: [20, 23], vs: [22.5, 25], estadio: [27, 30], climax: [33, 37], fade: [37.5, 38] } });
  });
});

describe('Champions com vídeo: gráfica só a partir de 27,6 s', () => {
  for (const [W, H] of [[390, 844], [1024, 768]]) {
    it(`${W}×${H}: nada desenhado de 1 s a 27,5 s; fase, escudos e rodapé depois`, () => {
      for (const t of [1, 5, 15, 26, 27.5]) {
        const { ctx, ops } = ctxFalso();
        desenharGraficaVideo(contexto(t, W, H), ctx, { casa: null, fora: null });
        expect(ops, `t=${t}`).toEqual([]);
      }
      const { ctx, ops } = ctxFalso();
      desenharGraficaVideo(contexto(31, W, H), ctx, { casa: null, fora: null });
      expect(ops.filter((o) => o === 'fillText').length).toBeGreaterThanOrEqual(5); // fase (2), nomes (2), rodapé (2)
    });
  }
  it('o canvas fica escondido entre ~0,7 s e ~26 s (o vídeo corre sozinho), e nunca durante o Saltar', () => {
    const z = TL_CHAMPIONS_VIDEO.actos.zoomFinal;
    expect(canvasLivre(0.5, z, false)).toBe(false);
    expect(canvasLivre(15, z, false)).toBe(true);
    expect(canvasLivre(26.2, z, false)).toBe(false);
    expect(canvasLivre(15, z, true)).toBe(false);
  });
  it('o logótipo do vídeo (y 34–65 %, x 41–59 %) posiciona a gráfica', () => {
    const r = vidRect(1024, 768, 1280, 720, 1);
    const l = logoNoEcra(1024, 768, 1280, 720);
    expect((l.lTop - r.y) / r.h).toBeCloseTo(0.343, 2);
    expect((l.lBot - r.y) / r.h).toBeCloseTo(0.654, 2);
    expect((l.lx - l.lw / 2 - r.x) / r.w).toBeCloseTo(0.404, 2);
  });
});

describe('Champions com vídeo: enquadramento', () => {
  it('ecrã largo: cover, sem transformações, em qualquer instante', () => {
    for (const t of [0, 27, 33]) expect(enquadramentoVideo(1024, 768, 1280, 720, t, TL_CHAMPIONS_VIDEO.actos.zoomFinal)).toEqual({ objectFit: 'cover', transform: 'none' });
  });
  it('vertical: contain; no zoom final, scale(k) com k = largura em cover / largura em contain', () => {
    const z = TL_CHAMPIONS_VIDEO.actos.zoomFinal;
    expect(enquadramentoVideo(390, 844, 1280, 720, 20, z)).toEqual({ objectFit: 'contain', transform: 'none' });
    const k = (844 / 720) / (390 / 1280);
    expect(enquadramentoVideo(390, 844, 1280, 720, 30, z)).toEqual({ objectFit: 'contain', transform: `scale(${k.toFixed(4)})` });
  });
});

describe('Champions com vídeo: relógio (o último fotograma fica parado até ao fade)', () => {
  it('currentTime enquanto corre; depois do fim, 31,28 s + o tempo decorrido; chega aos 35 s', () => {
    let agora = 0;
    const v = { currentTime: 12.5, ended: false };
    const r = new RelogioVideo(v, 31.28, () => agora);
    expect(r.t()).toBe(12.5);
    v.currentTime = 31.28; v.ended = true; agora = 1000;
    expect(r.t()).toBeCloseTo(31.28, 5);
    agora = 1000 + 3720;
    expect(r.t()).toBeCloseTo(35, 5);
    expect(r.tempoCanal()).toBeCloseTo(35, 5);
  });
});

/** Vídeo falso: `recusaSom` recusa o play() com som; `recusaTudo` recusa sempre. */
function videoFalso(recusaSom: boolean, recusaTudo = false): VideoControlo & { tocando: boolean } {
  return {
    muted: false, volume: 1, tocando: false,
    play() { if (recusaTudo || (recusaSom && !this.muted)) return Promise.reject(new Error('NotAllowedError')); this.tocando = true; return Promise.resolve(); },
    pause() { this.tocando = false; },
  };
}

describe('Champions com vídeo: som', () => {
  it('play() com som aceite: toca ao volume do canal cutscene', async () => {
    const v = videoFalso(false);
    expect(await tocarComSomOuMudo(v, 0.6)).toBe('som');
    expect(v.volume).toBe(0.6); expect(v.muted).toBe(false); expect(v.tocando).toBe(true);
  });
  it('play() com som recusado: corre sem som, sem bloquear (a duração é a do vídeo, igual)', async () => {
    const v = videoFalso(true);
    expect(await tocarComSomOuMudo(v, 1)).toBe('mudo');
    expect(v.muted).toBe(true); expect(v.tocando).toBe(true);
  });
  it('tudo recusado: "falhou" (quem chama passa à reserva)', async () => {
    expect(await tocarComSomOuMudo(videoFalso(true, true), 1)).toBe('falhou');
  });
  it('Saltar: o som do vídeo desce a 0 e o vídeo pára', async () => {
    const v = videoFalso(false); await tocarComSomOuMudo(v, 0.8);
    await fadeSaidaVideo(v, 300, (f) => f());
    expect(v.volume).toBe(0); expect(v.tocando).toBe(false);
  });
  it('música e ambiente fazem fade out antes do vídeo e voltam ao fechar (Saltar ou fim)', async () => {
    const a = new AudioManager();
    const fades: [string, number][] = [];
    vi.spyOn(a as unknown as { fadeCanal: (c: string, v: number, ms: number) => void }, 'fadeCanal').mockImplementation((c, v) => { fades.push([c, v]); });
    a.abafarParaCutscene();
    expect(fades).toEqual([['musica', 0], ['ambiente', 0]]);
    fades.length = 0;
    a.cutsceneFechou();
    await new Promise((r) => setTimeout(r, AUDIO.fade.cutscene_saida_ms + 50));
    expect(fades).toContainEqual(['musica', AUDIO.volume_defeito.musica]);
    expect(fades).toContainEqual(['ambiente', AUDIO.volume_defeito.ambiente]);
  });
  it('volume efectivo do canal cutscene: 0 se tudo silenciado', () => {
    const a = new AudioManager();
    expect(a.volumeEfectivo('cutscene')).toBeCloseTo(AUDIO.volume_geral_defeito * AUDIO.volume_defeito.cutscene, 5);
    a.silenciarTudo(true);
    expect(a.volumeEfectivo('cutscene')).toBe(0);
  });
});

describe('Champions: reservas (vídeo → animada → o dia segue)', () => {
  it('vídeo em falta/erro: abre a animada (que fecha sozinha no fim)', async () => {
    let fechou = 0;
    const i = await abrirComReserva([async () => false, async (fim) => { setTimeout(fim, 5); return true; }], () => { fechou++; });
    expect(i).toBe(1);
    expect(fechou).toBe(0);
    await new Promise((r) => setTimeout(r, 20));
    expect(fechou).toBe(1);
  });
  it('sem nada (vídeo falha e a animada lança): o dia segue já, uma só vez', async () => {
    let fechou = 0;
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const i = await abrirComReserva([async () => false, async () => { throw new Error('sem imagens'); }], () => { fechou++; });
    aviso.mockRestore();
    expect(i).toBe(-1);
    expect(fechou).toBe(1);
  });
  it('o vídeo é um ficheiro normal em public/cutscene/ (nunca data:), e o código nunca o copia para o canvas', () => {
    expect(VIDEO_CHAMPIONS.pasta + VIDEO_CHAMPIONS.ficheiro).toBe('cutscene/cut_champions.mp4');
    if (existsSync('public/cutscene/cut_champions.mp4')) expect(readFileSync('public/cutscene/cut_champions.mp4').subarray(4, 8).toString()).toBe('ftyp');
    for (const f of ['src/ui/cutsceneVideo.ts', 'src/cutscene/cenas/championsVideo.ts']) {
      const txt = readFileSync(f, 'utf8');
      expect(txt, f).not.toMatch(/drawImage\(\s*video/);
      expect(txt, f).not.toMatch(/data:video/);
    }
  });
  it('service worker: o vídeo não é pré-cacheado na instalação; cache-first depois de guardado na véspera', () => {
    const sw = readFileSync('public/sw.js', 'utf8');
    const pre = /PRE_CACHE_AUDIO\s*=\s*(\[[^\]]*\])/.exec(sw)![1];
    expect(pre).not.toMatch(/mp4/);
    expect(sw).toMatch(/CACHE_VIDEO/);
    expect(sw).toMatch(/guardarNaCache/);
  });
});

describe('Música de gestão: qualquer número de faixas mus_gestao_N, lidas do manifesto (Prompt 11B)', () => {
  it('faixasGestao: só mus_gestao_N, por ordem numérica; aceita mais faixas sem mudar código', () => {
    const ids = ['mus_menu', 'mus_gestao_10', 'mus_gestao_2', 'mus_gestao_1', 'cut_champions', 'mus_gestao_12', 'mus_gestao_x'];
    expect(faixasGestao(ids)).toEqual(['mus_gestao_1', 'mus_gestao_2', 'mus_gestao_10', 'mus_gestao_12']);
    expect(RE_FAIXA_GESTAO.test('mus_gestao_99')).toBe(true);
  });
  it('o manifesto real tem mus_gestao_5…10 (se gerado)', () => {
    if (!existsSync('public/audio/audio.json')) return;
    const ids = (JSON.parse(readFileSync('public/audio/audio.json', 'utf8')) as { id: string }[]).map((i) => i.id);
    const faixas = faixasGestao(ids);
    for (let n = 5; n <= 10; n++) expect(faixas).toContain(`mus_gestao_${n}`);
  });
  it('a playlist lê as faixas do catálogo (sem lista fixa no código)', () => {
    const txt = readFileSync('src/config/audio.ts', 'utf8');
    expect(txt).not.toMatch(/PLAYLIST_GESTAO\s*=/);
  });
});

describe('regras de ouro (Prompt 11B)', () => {
  it('o motor de simulação (e o 2D) nunca importa src/audio/ nem src/cutscene/', () => {
    const ficheiros = ['src/engine', 'src/match', 'src/players', 'src/economia', 'src/mercado', 'src/premios', 'src/motor2d'].flatMap(listarTs);
    expect(ficheiros.length).toBeGreaterThan(10);
    for (const f of ficheiros) expect(readFileSync(f, 'utf8'), f).not.toMatch(/from ['"].*\/(audio|cutscene)\//);
  });
});

function listarTs(dir: string): string[] {
  let entradas: import('node:fs').Dirent[];
  try { entradas = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entradas.flatMap((e) => (e.isDirectory() ? listarTs(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));
}
