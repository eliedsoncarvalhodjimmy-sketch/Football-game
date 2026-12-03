// Campo 3D do ecrã do jogo (Anexo C, C1/C5): vista em perspectiva com Canvas 2D (sem WebGL), porte do protótipo
// "Campo FutCEO 3D". Só desenha — as posições, a altura da bola e a orientação dos jogadores vêm das fotografias do
// Motor2D (o resultado do jogo é sempre o do motor). Relvado com faixas, bancadas e painéis em cores lisas (sem
// marcas), balizas com rede, jogadores como bolinhas 3D com número e seta de orientação, bola com sombra e rasto.
import type { Motor2D } from '../engine/match2d/Motor2D.ts';
import { TICK_S } from '../config/match2d/fisica.ts';
import { Animador, J, CONTACTO, type BancoAnimacoes } from './animacoes.ts';
import { fisicoJogador } from '../players/fisico.ts';
import type { CamadaGL } from './corpo3d.ts';

type Foto = ReturnType<Motor2D['fotografia']>;
export type ModoCamara = 0 | 1 | 2 | 3;
export const NOMES_CAMARA = ['lateral', 'baliza', 'campo todo', 'perto'] as const;

/** Segundos em que a bola fica na rede depois de um golo (o lance mostra ~4 s depois do golo). */
const APOS_GOLO_S = 4;
const PW = 105, PH = 68, GH = 3.66, GBAR = 2.44, GD = 2.2, BR = 0.11, TAU = Math.PI * 2;
/** Plano perto da câmara (m): o que está mais perto (ou atrás) é cortado antes de projectar. */
const PERTO = 1;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hyp = Math.hypot;
type P3 = [number, number, number];
type Proj = [number, number, number, number]; // x, y no ecrã; profundidade; píxeis por metro

/** Câmaras (C5): lateral 74 m / 53°, baliza 38 m / 31°, campo todo ~140 m; suavização exponencial de 0,5 s. */
const CAMARAS = [
  { D: 74, th: 0.92 },
  { D: 38, th: 0.55 },
  { D: 142, th: 1.1 },
  // Perto: segue a bola de lado, a ~18 m (vê-se o corpo e os movimentos dos jogadores).
  { D: 18, th: 0.42 },
];
const SUAVIZAR_S = 0.5;
/** De longe os jogadores e a bola desenham-se maiores do que o real (até 3×), para se verem: escala = ESCALA_LONGE ÷ px por metro
 *  (a 24 px/m ou mais, tamanho real). */
const ESCALA_LONGE = 24;
/** Raio real da bola (m). */
const R_BOLA = 0.11;
/** 12 manchas da bola (os pentágonos da bola clássica: vértices de um icosaedro). */
const MANCHAS: P3[] = (() => { const f = (1 + Math.sqrt(5)) / 2, v: P3[] = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) v.push([0, a, b], [a, b, 0], [b, 0, a]);
  return v.map(([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l] as P3; }); })();
/** Rasto da bola a partir de 9 m/s (C1). */
const RASTO_V = 9;

/** Gerador determinístico (as bancadas têm sempre o mesmo aspecto). */
function rndSemente(s: number) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

interface Bancada { a: P3; l: P3; s: P3; d: [number, number, string][] }
const PALETA_ADEPTOS = ['#d7263d', '#2457c5', '#f4f1de', '#f2c94c', '#6d597a', '#2a9d8f', '#f28482', '#1d3557'];
const CORES_PAINEIS = ['#e63946', '#f1c40f', '#2a9d8f', '#f4f1de', '#1d3557', '#ff7f11'];

/** Camisola (cor e o tom escuro), calções, e as cores do guarda-redes. */
export interface Equipamento { cor: string; escuro: string; calcao: string; gr: string; grEscuro: string }

export class Campo3D {
  private g: CanvasRenderingContext2D;
  private W = 2; private H = 2;
  private cam = { fx: 52.5, fy: 34, psi: Math.PI / 2, D: 74, th: 0.92 };
  /** Fintas em curso (DECISIONS 245): jogador → tipo, início (s de jogo) e lado (+1/−1). */
  private fintas = new Map<string, { tipo: string; t0: number; lado: number }>();
  private fintasTick = -1;
  /** Inclinação do corpo (DECISIONS 246): velocidade anterior e aceleração suavizada por jogador. */
  private inercia = new Map<string, { vx: number; vy: number; ax: number; ay: number }>();
  private C = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, ux: 0, uy: 0, uz: 0, fx: 0, fy: 0, fz: 0, F: 1 };
  private bancadas: Bancada[];
  private rasto: P3[] = [];
  /** Bola: orientação (matriz 3×3, por linhas), rotação no ar (eixo e rad/s), posição anterior e o desvio dos toques na
   *  condução em relação à posição do motor. */
  private bolaRot = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private bolaEixo: P3 = [1, 0, 0];
  private bolaW = 0;
  private bolaAnt: P3 | null = null;
  private desvio = { x: 0, y: 0 };
  /** Pontas dos pés de cada jogador no quadro anterior (DECISIONS 247): no campo e no referencial do jogador (x para o
   *  lado, z para a frente), para a bola tocar mesmo no pé. */
  private pes = new Map<string, { e: P3; d: P3; le: [number, number]; ld: [number, number]; x: number; y: number; fx: number; fy: number }>();
  /** Condução: bola no referencial do portador (lx, lz), velocidade relativa para a frente e a ponta de cada pé antes. */
  private cond: { id: string; lx: number; lz: number; vz: number; ze: number; zd: number } | null = null;
  /** Contacto num passe, remate ou recepção: a bola sai do (ou chega ao) pé e o desvio desaparece em `dur` s. */
  private contacto: { t0: number; ox: number; oy: number; oz: number; dur: number } | null = null;
  /** A armar um passe/remate (DECISIONS 248): a bola espera no ponto onde o pé lhe vai tocar (referencial do jogador). */
  private armar: { id: string; t1: number; lx: number; lz: number } | null = null;
  /** Recepção: no tick em que a bola chega, ela vai da posição em voo até ao pé (e depois é amortecida). */
  private chegada: { tAnt: number; tAct: number; de: [number, number]; pe: [number, number] } | null = null;
  private contactoTick = -1;
  /** Tufos de relva levantados nos ressaltos: posição, velocidade, vida (s). */
  private tufos: { p: P3; v: P3; t: number }[] = [];
  private ultimoRastoT = -1;
  private abanar = 0;
  private golosVistos = -1;
  private rede = { gx: -1, amt: 0, y: 34, z: 1 };
  /** Depois de um golo: a bola fica na rede e a câmara na baliza onde entrou (o motor já a leva para a saída). */
  private aposGolo = { t: 0, gx: 0, y: 34 };
  modo: ModoCamara = 0;
  /** Distância e inclinação da câmara "perto" (por omissão as da câmara; o estúdio de vídeo aproxima-a). */
  pertoD?: number; pertoTh?: number;
  nomes = true;
  /** Cilindros articulados com as animações do pacote do utilizador (sem elas, os cilindros simples). */
  private anim: Animador | null = null;
  private tJogoAnt = -1;
  /** Orientação de cada jogador suavizada (o motor roda o corpo de repente; ~0,12 s de constante de tempo). */
  private angSuave = new Map<string, number>();
  /** Modo simples automático: se o desenho levar em média mais de 12 ms por quadro, os jogadores ficam sem gradientes
   *  nem brilhos (telemóveis mais lentos). */
  private msMedio = 0;
  private nQuadros = 0;
  simples = false;
  /** Liga o modo simples sozinho quando o desenho é lento (desligável para gravações de referência). */
  autoSimples = true;
  usarAnimacoes(b: BancoAnimacoes | null) { this.anim = b ? new Animador(b) : null; this.tJogoAnt = -1; }
  /** Corpos com pele em WebGL (Anexo E1; src/ui/corpo3d.ts): com eles, os jogadores, a bola e os postes desenham-se
   *  numa camada WebGL copiada para este canvas; sem eles (ou sem animações), ficam os bonecos em Canvas 2D. */
  private gl: CamadaGL | null = null;
  usarCorpos(c: CamadaGL | null) { this.gl = c; }

  constructor(private cv: HTMLCanvasElement, private kit: [Equipamento, Equipamento]) {
    this.g = cv.getContext('2d')!;
    const r = rndSemente(2026);
    const bancada = (a: P3, l: P3, s: P3, n: number): Bancada => ({ a, l, s, d: Array.from({ length: n }, () => [r(), r(), PALETA_ADEPTOS[(r() * PALETA_ADEPTOS.length) | 0]] as [number, number, string]) });
    this.bancadas = [
      bancada([-6, 72, 1], [117, 0, 0], [0, 14, 8], 700), bancada([-6, -4, 1], [117, 0, 0], [0, -14, 8], 700),
      bancada([-8, -4, 1], [0, 76, 0], [-14, 0, 8], 500), bancada([113, -4, 1], [0, 76, 0], [14, 0, 8], 500),
    ];
  }

  // ---------------------------------------------------------------- câmara e projecção
  private montarCamara() {
    const { cam, C } = this, h = [Math.cos(cam.psi), Math.sin(cam.psi)], ct = Math.cos(cam.th), st = Math.sin(cam.th);
    C.px = cam.fx - h[0] * cam.D * ct; C.py = cam.fy - h[1] * cam.D * ct; C.pz = cam.D * st; C.rx = h[1]; C.ry = -h[0];
    C.ux = h[0] * st; C.uy = h[1] * st; C.uz = ct; C.fx = h[0] * ct; C.fy = h[1] * ct; C.fz = -st; C.F = this.W * 1.05;
  }
  private pr(x: number, y: number, z: number): Proj {
    const C = this.C, dx = x - C.px, dy = y - C.py, dz = z - C.pz, zc = dx * C.fx + dy * C.fy + dz * C.fz, k = C.F / Math.max(zc, 0.5);
    return [this.W / 2 + (dx * C.rx + dy * C.ry) * k, this.H / 2 - (dx * C.ux + dy * C.uy + dz * C.uz) * k, zc, k];
  }
  private poly(pts: Proj[], fill?: string, stroke?: string) {
    const g = this.g; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
  /** Profundidade de um ponto no referencial da câmara (o que está atrás dela tem profundidade negativa). */
  private prof(x: number, y: number, z: number) { const C = this.C; return (x - C.px) * C.fx + (y - C.py) * C.fy + (z - C.pz) * C.fz; }
  /** Corta um polígono 3D pelo plano perto da câmara (profundidade ≥ PERTO): sem isto, os pontos atrás da câmara
   *  projectavam-se torcidos e as linhas do campo e a baliza apareciam fora do sítio na câmara perto. */
  private cortar(pts: P3[]): P3[] {
    const out: P3[] = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], da = this.prof(...a) - PERTO, db = this.prof(...b) - PERTO;
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
    }
    return out;
  }
  private poly3(pts: P3[], f: string) { const c = this.cortar(pts); if (c.length >= 3) this.poly(c.map((p) => this.pr(...p)), f); }
  private quad(a: P3, b: P3, c: P3, d: P3, f: string) { this.poly3([a, b, c, d], f); }
  private path3(pts: number[][], col: string, w: number) {
    const g = this.g; g.beginPath();
    for (let i = 0; i + 1 < pts.length; i++) {
      let a: P3 = [pts[i][0], pts[i][1], pts[i][2] ?? 0], b: P3 = [pts[i + 1][0], pts[i + 1][1], pts[i + 1][2] ?? 0];
      const da = this.prof(...a) - PERTO, db = this.prof(...b) - PERTO;
      if (da < 0 && db < 0) continue;
      if (da < 0) { const t = da / (da - db); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      else if (db < 0) { const t = da / (da - db); b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      const p = this.pr(...a), q = this.pr(...b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
    }
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
  }
  private arco(cx: number, cy: number, r: number, a0: number, a1: number, n = 40): P3[] {
    return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a), 0] as P3; });
  }

  /** Segue o lance: lateral (foco entre a bola e a baliza atacada), atrás de quem ataca, ou campo todo. */
  private seguir(dt: number, bx: number, by: number, gx: number) {
    const a = 1 - Math.exp(-dt / SUAVIZAR_S), c = CAMARAS[this.modo], cam = this.cam;
    let tp: number, tfx: number, tfy: number;
    if (this.modo === 0) { tp = Math.PI / 2; tfx = lerp(bx, gx, 0.35); tfy = 34 + (by - 34) * 0.3; }
    else if (this.modo === 1) { tp = gx > PW / 2 ? 0 : Math.PI; tfx = lerp(bx, gx, 0.5); tfy = 34 + (by - 34) * 0.5; }
    else if (this.modo === 3) { tp = Math.PI / 2; tfx = bx; tfy = by; }
    else { tp = Math.PI / 2; tfx = 52.5; tfy = 34; }
    let dp = tp - cam.psi; dp = Math.atan2(Math.sin(dp), Math.cos(dp));
    const cD = this.modo === 3 && this.pertoD ? this.pertoD : c.D, cTh = this.modo === 3 && this.pertoTh ? this.pertoTh : c.th;
    cam.psi += dp * a; cam.D += (cD - cam.D) * a; cam.th += (cTh - cam.th) * a; cam.fx += (tfx - cam.fx) * a; cam.fy += (tfy - cam.fy) * a;
  }

  // ---------------------------------------------------------------- estádio
  private desenharBancada(s: Bancada) {
    const o = (u: number, w: number): P3 => [s.a[0] + s.l[0] * u + s.s[0] * w, s.a[1] + s.l[1] * u + s.s[1] * w, s.a[2] + s.l[2] * u + s.s[2] * w];
    this.quad(o(0, 0), o(1, 0), o(1, 1), o(0, 1), '#2b303b');
    const g = this.g;
    for (const d of s.d) { const p = this.pr(...o(d[0], d[1])); if (p[2] < 2) continue; const z = Math.max(1.5, 0.3 * p[3]); g.fillStyle = d[2]; g.fillRect(p[0] - z / 2, p[1] - z / 2, z, z); }
  }
  private paineis(longe: boolean) {
    const zf = this.pr(this.cam.fx, this.cam.fy, 0)[2];
    for (let i = 0; i < 24; i++) {
      const x0 = -4 + i * 4.8, c = CORES_PAINEIS[i % 6];
      for (const ay of [-3, 71]) { const zc = this.pr(x0 + 2.4, ay, 0)[2]; if ((zc >= zf) === longe) this.quad([x0, ay, 0], [x0 + 4.8, ay, 0], [x0 + 4.8, ay, 0.9], [x0, ay, 0.9], c); }
    }
    for (let j = 0; j < 16; j++) {
      const y0 = -3 + j * 4.6, c = CORES_PAINEIS[(j + 2) % 6];
      for (const x of [-4, 109]) { const zc = this.pr(x, y0, 0)[2]; if ((zc >= zf) === longe) this.quad([x, y0, 0], [x, y0 + 4.6, 0], [x, y0 + 4.6, 0.9], [x, y0, 0.9], c); }
    }
  }
  private relvado() {
    const g = this.g;
    g.fillStyle = '#0e1317'; g.fillRect(0, 0, this.W, this.H);
    this.quad([-30, -30, 0], [135, -30, 0], [135, 100, 0], [-30, 100, 0], '#2a6326');
    const zf = this.pr(this.cam.fx, this.cam.fy, 0)[2];
    for (const s of this.bancadas) {
      g.save(); if (this.abanar > 0) g.translate(0, (Math.floor(this.abanar * 14) % 2 ? -3 : 3));
      const q = this.pr(s.a[0] + s.l[0] / 2 + s.s[0] / 2, s.a[1] + s.l[1] / 2 + s.s[1] / 2, s.a[2] + s.s[2] / 2);
      if (q[2] > zf) this.desenharBancada(s);
      g.restore();
    }
    this.paineis(true);
    this.quad([-4, -4, 0], [109, -4, 0], [109, 72, 0], [-4, 72, 0], '#3a8a33');
    for (let i = 0; i < 20; i++) this.quad([i * 5.25, 0, 0], [(i + 1) * 5.25, 0, 0], [(i + 1) * 5.25, PH, 0], [i * 5.25, PH, 0], i % 2 ? '#47a73f' : '#4fb045');
    // Textura da relva: tufos numa grelha de 0,5 m à volta do foco da câmara, com posição e forma fixas por célula
    // (não tremem com a câmara); só onde se vêem (≥ 12 px por metro). Projecção feita aqui, sem criar objectos.
    const k0 = this.pr(this.cam.fx, this.cam.fy, 0)[3];
    if (!this.simples && k0 >= 12) {
      const C = this.C, W2 = this.W / 2, H2 = this.H / 2, claro = new Path2D(), escuro = new Path2D(), PASSO = 0.5;
      const R = Math.min(18, this.cam.D * (k0 / 12 - 1) * 0.6 + 4);
      const x0 = Math.floor((this.cam.fx - R) / PASSO), x1 = Math.ceil((this.cam.fx + R) / PASSO), y0 = Math.floor((this.cam.fy - R) / PASSO), y1 = Math.ceil((this.cam.fy + R) / PASSO);
      for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) {
        let h = (ix * 73856093) ^ (iy * 19349663); h = Math.imul(h ^ (h >>> 13), 1274126177); const u = ((h >>> 0) % 1000) / 1000, w = (((h >>> 10) >>> 0) % 1000) / 1000;
        const x = ix * PASSO + u * PASSO, y = iy * PASSO + w * PASSO;
        if (x < -3 || x > PW + 3 || y < -3 || y > PH + 3) continue;
        const dx = x - C.px, dy = y - C.py, dz = -C.pz, zc = dx * C.fx + dy * C.fy + dz * C.fz;
        if (zc < 0.5) continue;
        const k = C.F / zc; if (k < 12) continue;
        const sx = W2 + (dx * C.rx + dy * C.ry) * k, sy = H2 - (dx * C.ux + dy * C.uy + dz * C.uz) * k;
        if (sx < -4 || sx > this.W + 4 || sy < -4 || sy > this.H + 4) continue;
        const alt = (0.05 + 0.04 * u) * k, inc = (w - 0.5) * 0.04 * k, pth = u > 0.5 ? claro : escuro;
        pth.moveTo(sx, sy); pth.lineTo(sx + inc, sy - alt);
        pth.moveTo(sx + 0.02 * k, sy); pth.lineTo(sx + 0.02 * k - inc * 0.6, sy - alt * 0.75);
      }
      g.lineWidth = 1; g.lineCap = 'round';
      g.strokeStyle = 'rgba(140,215,100,.34)'; g.stroke(claro);
      g.strokeStyle = 'rgba(25,80,25,.32)'; g.stroke(escuro);
      g.lineCap = 'butt';
    }
    // Marcações (Leis do Jogo): linhas de 12 cm pintadas no relvado, desenhadas como faixas no chão (em perspectiva: de
    // perto largas, de longe finas, como na televisão); de longe nunca menos de 1 px para não desaparecerem.
    const L = '#eef2e8', LW = 0.12;
    const ret = (x1: number, y1: number, x2: number, y2: number) => this.faixa([[x1, y1], [x2, y1], [x2, y2], [x1, y2]], LW, L, true);
    ret(0, 0, PW, PH); this.faixa([[52.5, 0], [52.5, PH]], LW, L);
    ret(0, 13.84, 16.5, 54.16); ret(0, 24.84, 5.5, 43.16); ret(88.5, 13.84, PW, 54.16); ret(99.5, 24.84, PW, 43.16);
    this.faixa(this.arco(52.5, 34, 9.15, 0, TAU, 72), LW, L, true);
    this.faixa(this.arco(11, 34, 9.15, -0.927, 0.927, 24), LW, L); this.faixa(this.arco(94, 34, 9.15, Math.PI - 0.927, Math.PI + 0.927, 24), LW, L);
    // Arcos de canto (1 m).
    for (const [x, y, a] of [[0, 0, 0], [PW, 0, Math.PI / 2], [PW, PH, Math.PI], [0, PH, -Math.PI / 2]] as [number, number, number][]) this.faixa(this.arco(x, y, 1, a, a + Math.PI / 2, 10), LW, L);
    // Marca de penálti (22 cm) e marca central (30 cm): discos cheios.
    for (const [x, y, r] of [[11, 34, 0.11], [94, 34, 0.11], [52.5, 34, 0.15]]) this.disco(x, y, r, L);
  }

  /** Faixa pintada no chão ao longo de uma polilinha (largura w em metros); `fechada`: liga o fim ao início. */
  private faixa(pts: number[][], w: number, cor: string, fechada = false) {
    const n = pts.length, h = w / 2, esq: P3[] = [], dir: P3[] = [];
    const norm = (i: number) => {
      const a = pts[fechada ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[fechada ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    };
    const k0 = this.pr(this.cam.fx, this.cam.fy, 0)[3];
    for (let i = 0; i < n; i++) {
      // Nos cantos de um rectângulo a normal média encurta: corrige-se pela meia-largura ao longo da bissectriz.
      let [nx, ny] = norm(i);
      if (fechada || (i > 0 && i < n - 1)) {
        const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
        const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1;
        const n1 = [-u[1] / lu, u[0] / lu], n2 = [-v[1] / lv, v[0] / lv], m = [n1[0] + n2[0], n1[1] + n2[1]], lm = Math.hypot(m[0], m[1]) || 1;
        const c2 = (m[0] * n1[0] + m[1] * n1[1]) / lm;
        nx = m[0] / lm / Math.max(0.3, c2); ny = m[1] / lm / Math.max(0.3, c2);
      }
      // De longe a faixa nunca fica abaixo de ~1 px (a largura cresce o suficiente nesse ponto).
      const q = this.prof(pts[i][0], pts[i][1], 0) > PERTO ? this.pr(pts[i][0], pts[i][1], 0) : null;
      const hh = Math.max(h, q ? 0.55 / Math.max(1e-3, q[3]) : 0, k0 < 6 ? 0.6 / k0 : 0);
      esq.push([pts[i][0] + nx * hh, pts[i][1] + ny * hh, 0]); dir.push([pts[i][0] - nx * hh, pts[i][1] - ny * hh, 0]);
    }
    // Um quadrilátero por segmento, cortado pelo plano perto (cor opaca: as juntas não se notam).
    const m = fechada ? n : n - 1;
    for (let i = 0; i < m; i++) { const j = (i + 1) % n; this.poly3([esq[i], esq[j], dir[j], dir[i]], cor); }
  }
  /** Disco pintado no chão (marcas de penálti e central); de longe pelo menos ~1,5 px. */
  private disco(x: number, y: number, r: number, cor: string) {
    if (this.prof(x, y, 0) < PERTO) return;
    const q = this.pr(x, y, 0), rr = Math.max(r, 0.9 / Math.max(1e-3, q[3]));
    this.poly3(this.arco(x, y, rr, 0, TAU, 20), cor);
  }
  private desenharRede(gx: number) {
    const g = this.g, s = gx > PW / 2 ? 1 : -1, y0 = 34 - GH, y1 = 34 + GH, xb = gx + s * GD, r = this.rede;
    // Sombra da baliza no relvado (luz alta, um pouco de lado): assenta a baliza no chão.
    this.poly3([[gx, y0 - 0.1, 0], [xb + s * 0.4, y0 + 0.5, 0], [xb + s * 0.4, y1 + 0.5, 0], [gx, y1 + 0.1, 0]], 'rgba(0,0,0,.16)');
    // Armação da rede no chão (barra de trás e laterais) e apoios de trás, como numa baliza real.
    this.path3([[gx, y0, 0], [xb, y0, 0], [xb, y1, 0], [gx, y1, 0]], 'rgba(235,240,235,.75)', Math.max(1, 0.05 * this.pr(xb, 34, 0)[3]));
    for (const y of [y0, y1]) this.path3([[xb, y, 0], [xb, y, GBAR * 0.85], [gx, y, GBAR]], 'rgba(235,240,235,.6)', Math.max(1, 0.04 * this.pr(xb, y, 1)[3]));
    g.strokeStyle = 'rgba(235,240,235,.38)'; g.lineWidth = 1; g.beginPath();
    const barriga = (y: number, z: number) => (r.gx === gx ? s * r.amt * Math.exp(-((y - r.y) ** 2 + (z - r.z) ** 2) / 1.6) : 0);
    // Segmentos cortados pelo plano perto (a câmara pode estar perto da baliza).
    let ult: P3 = [0, 0, 0];
    const mv = (x: number, y: number, z: number) => { ult = [x, y, z]; };
    const ln = (x: number, y: number, z: number) => {
      let a = ult, b: P3 = [x, y, z]; ult = b;
      const da = this.prof(...a) - PERTO, db = this.prof(...b) - PERTO;
      if (da < 0 && db < 0) return;
      if (da < 0) { const t = da / (da - db); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      else if (db < 0) { const t = da / (da - db); b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
      const p = this.pr(...a), q = this.pr(...b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
    };
    for (let z = 0; z <= GBAR + 0.01; z += 0.4) { mv(xb + barriga(y0, z), y0, z); for (let y = y0; y <= y1 + 0.01; y += 0.5) ln(xb + barriga(y, z), y, z); }
    for (let y = y0; y <= y1 + 0.01; y += 0.5) { mv(xb + barriga(y, 0), y, 0); for (let z = 0; z <= GBAR + 0.01; z += 0.4) ln(xb + barriga(y, z), y, z); }
    for (let x = 0; x <= GD + 0.01; x += 0.55) { mv(gx + s * x, y0, GBAR); ln(gx + s * x, y1, GBAR); mv(gx + s * x, y0, 0); ln(gx + s * x, y0, GBAR); mv(gx + s * x, y1, 0); ln(gx + s * x, y1, GBAR); }
    mv(gx, y0, GBAR); ln(xb, y0, GBAR); ln(xb, y1, GBAR); ln(gx, y1, GBAR); g.stroke();
  }
  /** Postes e barra (12 cm, em perspectiva: cada poste com a largura da sua distância), com sombreado de cilindro, a
   *  base assente no relvado (pequena sombra de contacto). */
  private desenharPostes(gx: number) {
    const g = this.g, s = gx > PW / 2 ? 1 : -1;
    g.lineCap = 'butt';
    for (const y of [34 - GH, 34 + GH]) {
      const k = this.pr(gx, y, 1.2)[3], w = Math.max(1.6, 0.12 * k);
      const b = this.pr(gx, y, 0); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(b[0], b[1], w * 1.1, w * 0.45, 0, 0, TAU); g.fill();
      this.path3([[gx, y, 0], [gx, y, GBAR + 0.06]], '#c9ccc4', w); this.path3([[gx, y, 0], [gx, y, GBAR + 0.06]], '#f6f8f2', w * 0.6);
    }
    const kb = this.pr(gx, 34, GBAR)[3], wb = Math.max(1.6, 0.12 * kb);
    this.path3([[gx, 34 - GH - 0.06, GBAR], [gx, 34 + GH + 0.06, GBAR]], '#c9ccc4', wb);
    this.path3([[gx, 34 - GH - 0.06, GBAR + 0.02], [gx, 34 + GH + 0.06, GBAR + 0.02]], '#f6f8f2', wb * 0.55);
    void s;
  }

  // ---------------------------------------------------------------- jogadores e bola
  /** Bolinha 3D (cilindro baixo) na cor do clube, número no topo e seta de orientação; cresce com o zoom (C1). */
  private desenharJogador(x: number, y: number, fx: number, fy: number, numero: number, cor: string, escuro: string) {
    const k0 = this.pr(x, y, 0)[3], S = clamp(ESCALA_LONGE / k0, 1, 3), R = 0.5 * S, h = 1.05 * Math.sqrt(S), n = 14, g = this.g;
    this.poly(this.arco(x, y, R * 1.2, 0, TAU, n).map((q) => this.pr(q[0], q[1], 0)), 'rgba(0,0,0,.3)');
    const cx = this.C.px - x, cy = this.C.py - y;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
      if (Math.cos(am) * cx + Math.sin(am) * cy <= 0) continue;
      this.poly([this.pr(x + R * Math.cos(a0), y + R * Math.sin(a0), 0), this.pr(x + R * Math.cos(a1), y + R * Math.sin(a1), 0), this.pr(x + R * Math.cos(a1), y + R * Math.sin(a1), h), this.pr(x + R * Math.cos(a0), y + R * Math.sin(a0), h)], escuro);
    }
    g.lineWidth = 1; this.poly(this.arco(x, y, R, 0, TAU, n).map((q) => this.pr(q[0], q[1], h)), cor, 'rgba(255,255,255,.85)');
    const u = S, k = this.pr(x, y, h)[3];
    const ponta: [number, number] = [x + fx * 1.0 * u, y + fy * 1.0 * u], e: [number, number] = [x + (fx * 0.42 - fy * 0.3) * u, y + (fy * 0.42 + fx * 0.3) * u], d: [number, number] = [x + (fx * 0.42 + fy * 0.3) * u, y + (fy * 0.42 - fx * 0.3) * u];
    this.poly([this.pr(ponta[0], ponta[1], h), this.pr(e[0], e[1], h), this.pr(d[0], d[1], h)], '#fff', 'rgba(0,0,0,.6)');
    const c = this.pr(x, y, h);
    g.font = `700 ${Math.max(7, 0.62 * k * S)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.fillText(String(numero), c[0] - fx * 0.05 * k * S, c[1]);
  }
  /**
   * Jogador articulado na pose da animação (19 articulações no referencial do jogador: x = esquerda, y = cima, z = frente);
   * cresce com o zoom como as bolinhas (C1). Tronco com forma (ombros e cintura) e sombreado de cilindro, mangas,
   * calções, meias com barra, chuteiras, cabeça oval com orelhas e o cabelo do rosto do jogador pelo tipo (careca, rapado,
   * curto, volumoso, rastas, comprido, moicano). De costas para a câmara o cabelo cobre mais a cabeça.
   */
  private desenharBoneco(x: number, y: number, fx: number, fy: number, pose: Float32Array, numero: number, cor: string, escuro: string, calcao: string, ap?: { pele: string; cabelo: string | null; tipoCabelo?: string }, salto = 0) {
    const g = this.g, S = clamp(ESCALA_LONGE / this.pr(x, y, 0)[3], 1, 3) * 0.95;
    const W3 = (i: number): P3 => { const X = pose[3 * i], Y = pose[3 * i + 1], Z = pose[3 * i + 2]; return [x + (fx * Z - fy * X) * S, y + (fy * Z + fx * X) * S, Y * S + salto * S]; };
    const w3 = Array.from({ length: 19 }, (_, i) => W3(i));
    const p = w3.map((q) => this.pr(q[0], q[1], q[2]));
    const lerpP = (a: Proj, b: Proj, t: number): Proj => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    const kpx = (q: Proj) => q[3] * S; // píxeis por metro (do boneco) nesse ponto
    // Sombra no chão, debaixo da anca.
    const sh = this.pr(w3[J.anca][0], w3[J.anca][1], 0);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(sh[0], sh[1], 0.45 * S * sh[3], 0.2 * S * sh[3], 0, 0, TAU); g.fill();
    const PELE = ap?.pele ?? '#c8956e', BOTA = '#161616', MEIA = escuro;
    // De frente ou de costas para a câmara (para o cabelo e para a ordem dos braços).
    const deCostas = (this.C.px - x) * fx + (this.C.py - y) * fy < 0;
    // Cápsula com contorno, cor e um brilho do lado da luz (em cima, à esquerda).
    const capsula = (a: Proj, b: Proj, r: number, c: string) => {
      const w = Math.max(1.3, 2.4 * r * (kpx(a) + kpx(b)) / 2);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = w + 1.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + 0.01, b[1]); g.stroke();
      g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0] + 0.01, b[1]); g.stroke();
      if (w > 3 && !this.simples) { const o = w * 0.22; g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(a[0] - o, a[1] - o); g.lineTo(b[0] - o + 0.01, b[1] - o); g.stroke(); }
    };
    // Membro cónico (raio ra na ponta a, rb na ponta b, em metros): contorno, cor, pontas redondas e brilho do lado da luz.
    const membro = (a: Proj, b: Proj, ra: number, rb: number, c: string) => {
      const pa = Math.max(0.7, 1.1 * ra * kpx(a)), pb = Math.max(0.6, 1.1 * rb * kpx(b));
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; // eslint-disable-line prefer-const
      let nx = -dy, ny = dx; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; } // normal para cima (luz)
      // Trapézio entre as duas pontas e um círculo em cada ponta (articulações arredondadas).
      const forma = (e: number) => {
        g.beginPath();
        g.moveTo(a[0] + nx * (pa + e), a[1] + ny * (pa + e)); g.lineTo(b[0] + nx * (pb + e), b[1] + ny * (pb + e));
        g.lineTo(b[0] - nx * (pb + e), b[1] - ny * (pb + e)); g.lineTo(a[0] - nx * (pa + e), a[1] - ny * (pa + e)); g.closePath();
        g.moveTo(a[0] + pa + e, a[1]); g.arc(a[0], a[1], pa + e, 0, TAU);
        g.moveTo(b[0] + pb + e, b[1]); g.arc(b[0], b[1], pb + e, 0, TAU);
      };
      g.fillStyle = 'rgba(0,0,0,.5)'; forma(0.8); g.fill();
      g.fillStyle = c; forma(0); g.fill();
      if (!this.simples && pa > 1.6) {
        g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineCap = 'round'; g.lineWidth = Math.max(0.6, (pa + pb) * 0.28);
        g.beginPath(); g.moveTo(a[0] + nx * pa * 0.45, a[1] + ny * pa * 0.45); g.lineTo(b[0] + nx * pb * 0.45, b[1] + ny * pb * 0.45); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.moveTo(a[0] - nx * pa * 0.55, a[1] - ny * pa * 0.55); g.lineTo(b[0] - nx * pb * 0.55, b[1] - ny * pb * 0.55); g.stroke();
      }
    };
    // Polígono cheio com contorno arredondado (tronco, calções), com sombreado de cilindro entre dois pontos.
    const corpo = (pts: Proj[], c: string, esq: Proj, dir: Proj, grossura: number) => {
      g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
      g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = grossura + 1.4; g.stroke();
      let gr: string | CanvasGradient = c;
      if (!this.simples) { gr = g.createLinearGradient(esq[0], esq[1], dir[0], dir[1]); gr.addColorStop(0, sombrear(c, -0.28)); gr.addColorStop(0.42, sombrear(c, 0.12)); gr.addColorStop(1, sombrear(c, -0.32)); }
      g.fillStyle = gr; g.strokeStyle = gr; g.lineWidth = grossura; g.stroke(); g.fill();
    };
    // Partes do corpo, cada uma com a sua profundidade (desenha-se do mais longe para o mais perto).
    const partes: { z: number; f: () => void }[] = [];
    const parte = (z: number, f: () => void) => partes.push({ z, f });
    // Corpo por volumes (DECISIONS 246): cada segmento é um tubo com o perfil de um jogador (raios em m ao longo do
    // segmento: coxa e gémeo com músculo, calções folgados, tronco com largura e profundidade), sombreado de cilindro.
    // Visto de lado, o tronco mostra a profundidade (não fica de papel).
    const vx = x - this.C.px, vy = y - this.C.py, vl = Math.hypot(vx, vy) || 1;
    const lat = Math.abs((-fy * vx + fx * vy) / vl); // 1 = de frente/costas (vê-se a largura), 0 = de lado
    const visivel = (rLat: number, rProf: number) => Math.sqrt((rLat * lat) ** 2 + (rProf * (1 - lat * lat) ** 0.5) ** 2);
    let modoTubo = 0; // 0: contorno e enchimento; 1: só contorno; 2: só enchimento (ver `grupo`)
    // `pontas`: true/false ou 'inicio'/'fim' (só essa ponta arredondada).
    const tubo = (pts: Proj[], raios: number[], c: string, contorno = true, pontas: boolean | 'inicio' | 'fim' = true) => {
      const n = pts.length, esq: [number, number][] = [], dir: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const a0 = pts[Math.max(0, i - 1)], a1 = pts[Math.min(n - 1, i + 1)];
        let dx = a1[0] - a0[0], dy = a1[1] - a0[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const r = Math.max(0.6, raios[i] * kpx(pts[i]));
        esq.push([pts[i][0] - dy * r, pts[i][1] + dx * r]); dir.push([pts[i][0] + dy * r, pts[i][1] - dx * r]);
      }
      const r0 = Math.max(0.6, raios[0] * kpx(pts[0])), r1 = Math.max(0.6, raios[n - 1] * kpx(pts[n - 1]));
      // O corpo do tubo e as pontas redondas são caminhos separados (juntos, os sentidos opostos abriam buracos).
      const ini = pontas === true || pontas === 'inicio', fim = pontas === true || pontas === 'fim';
      const pintar = (op: () => void) => {
        g.beginPath(); g.moveTo(esq[0][0], esq[0][1]);
        for (let i = 1; i < n; i++) g.lineTo(esq[i][0], esq[i][1]);
        for (let i = n - 1; i >= 0; i--) g.lineTo(dir[i][0], dir[i][1]);
        g.closePath(); op();
        if (ini) { g.beginPath(); g.arc(pts[0][0], pts[0][1], r0, 0, TAU); op(); }
        if (fim) { g.beginPath(); g.arc(pts[n - 1][0], pts[n - 1][1], r1, 0, TAU); op(); }
      };
      if (contorno && modoTubo !== 2) { g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1.4; g.lineJoin = 'round'; pintar(() => g.stroke()); }
      if (modoTubo === 1) return;
      // Sombreado de cilindro: escuro nos bordos, claro do lado da luz (em cima, à esquerda).
      let f: string | CanvasGradient = c;
      const m = Math.floor(n / 2), rm = Math.max(0.6, raios[m] * kpx(pts[m]));
      if (!this.simples && rm > 2.5) {
        const [ex, ey] = esq[m], [dx2, dy2] = dir[m], luzEsq = ex + ey < dx2 + dy2;
        f = g.createLinearGradient(ex, ey, dx2, dy2);
        f.addColorStop(0, sombrear(c, luzEsq ? 0.1 : -0.3)); f.addColorStop(0.35, sombrear(c, luzEsq ? 0.16 : 0.02));
        f.addColorStop(0.7, sombrear(c, luzEsq ? -0.06 : 0.12)); f.addColorStop(1, sombrear(c, luzEsq ? -0.32 : 0.06));
      }
      g.fillStyle = f; pintar(() => g.fill());
    };
    const ao = (a: Proj, b: Proj, n: number) => Array.from({ length: n }, (_, i) => lerpP(a, b, i / (n - 1)));
    // Um membro com vários segmentos: primeiro todos os contornos, depois os enchimentos (sem riscos por dentro).
    const grupo = (f: () => void) => { modoTubo = 1; f(); modoTubo = 2; f(); modoTubo = 0; };
    // Pernas: coxa com músculo (por baixo dos calções), joelho, gémeo saliente dentro da meia, tornozelo, chuteira.
    for (const [an, jo, pe, de, lado] of [[J.ancaE, J.joelhoE, J.peE, J.dedoE, -1], [J.ancaD, J.joelhoD, J.peD, J.dedoD, 1]] as const) {
      parte((p[jo][2] + p[pe][2]) / 2, () => {
        const topoMeia = lerpP(p[jo], p[pe], 0.14);
        grupo(() => {
          // A coxa começa por baixo dos calções (a ponta redonda da anca saía de lado, por cima deles).
          tubo(ao(lerpP(p[an], p[jo], 0.3), p[jo], 5), [0.088, 0.084, 0.075, 0.063, 0.054], PELE, true, 'fim');
          tubo([p[jo], topoMeia], [0.054, 0.056], PELE);
          tubo(ao(topoMeia, p[pe], 6), [0.058, 0.064, 0.062, 0.05, 0.039, 0.034], MEIA, true, 'fim');
        });
        // Barra da meia.
        const kb = kpx(topoMeia), bx = p[pe][0] - p[jo][0], by = p[pe][1] - p[jo][1], bl = Math.hypot(bx, by) || 1;
        g.strokeStyle = sombrear(MEIA, -0.4); g.lineWidth = Math.max(0.8, 0.022 * kb); g.lineCap = 'butt';
        const lx = (-by / bl) * 0.066 * kb, ly = (bx / bl) * 0.066 * kb, b0 = lerpP(topoMeia, p[pe], 0.1);
        g.beginPath(); g.moveTo(b0[0] - lx, b0[1] - ly); g.lineTo(b0[0] + lx, b0[1] + ly); g.stroke();
        // Chuteira: do calcanhar (um pouco atrás do tornozelo) à ponta, com sola.
        const calc = lerpP(p[pe], p[de], -0.25);
        grupo(() => tubo([calc, lerpP(p[pe], p[de], 0.15), lerpP(p[pe], p[de], 0.6), p[de]], [0.036, 0.042, 0.04, 0.028], BOTA));
        const ks = kpx(p[pe]); g.strokeStyle = '#3a3a3a'; g.lineWidth = Math.max(0.8, 0.012 * ks); g.lineCap = 'round';
        g.beginPath(); g.moveTo(calc[0], calc[1] + 0.03 * ks); g.lineTo(p[de][0], p[de][1] + 0.025 * ks); g.stroke();
        void lado;
      });
    }
    // Calções: pélvis e duas pernas folgadas até meio da coxa (sobre a perna, com a profundidade certa).
    const anca = lerpP(p[J.ancaE], p[J.ancaD], 0.5);
    parte(anca[2] - 0.06, () => {
      const cint = lerpP(anca, p[J.peito], 0.2);
      grupo(() => {
        for (const [an, jo] of [[J.ancaE, J.joelhoE], [J.ancaD, J.joelhoD]] as const) tubo(ao(lerpP(p[an], p[jo], -0.08), lerpP(p[an], p[jo], 0.45), 4), [0.1, 0.104, 0.102, 0.099], calcao, true, false);
        tubo([lerpP(anca, cint, -0.3), anca, cint], [visivel(0.15, 0.11), visivel(0.158, 0.115), visivel(0.15, 0.108)], calcao, true, false);
      });
    });
    // Tronco: cintura → peito → ombros, com largura e profundidade; ombros arredondados (deltóides com a manga); número.
    const oE = p[J.ombroE], oD = p[J.ombroD], pesc = p[J.pescoco];
    parte(p[J.peito][2] - 0.02, () => {
      const cint = lerpP(anca, p[J.peito], 0.2), topo = lerpP(p[J.peito], pesc, 0.55);
      // Até à base do pescoço, com os trapézios (o pescoço não fica comprido e fino).
      tubo([cint, lerpP(cint, p[J.peito], 0.5), p[J.peito], topo, lerpP(p[J.peito], pesc, 0.85), pesc], [visivel(0.15, 0.11), visivel(0.152, 0.112), visivel(0.178, 0.12), visivel(0.188, 0.115), visivel(0.16, 0.1), visivel(0.1, 0.08)], cor, true, false);
      // Ombros: do topo do tronco aos ombros, com o deltóide.
      for (const o of [oE, oD]) tubo([topo, lerpP(topo, o, 0.85)], [visivel(0.09, 0.08), 0.068], cor, false);
      const k = kpx(p[J.peito]);
      if (k > 5) {
        // Gola em V e número (de frente no peito; de costas nas costas).
        g.strokeStyle = sombrear(cor, -0.45); g.lineWidth = Math.max(1, 0.022 * k);
        const gola = lerpP(pesc, p[J.peito], 0.4);
        g.beginPath(); g.moveTo(lerpP(pesc, oE, 0.28)[0], lerpP(pesc, oE, 0.28)[1]); g.lineTo(gola[0], gola[1]); g.lineTo(lerpP(pesc, oD, 0.28)[0], lerpP(pesc, oD, 0.28)[1]); g.stroke();
        if (lat > 0.45) {
          const c = lerpP(p[J.peito], cint, 0.3);
          g.font = `800 ${Math.max(6, 0.24 * k * lat)}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = Math.max(1, 0.03 * k); g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(String(numero), c[0], c[1]);
          g.fillStyle = '#fff'; g.fillText(String(numero), c[0], c[1]);
        }
      }
    });
    // Braços: manga (até meio do braço), braço e antebraço com músculo, mão.
    for (const [om, co, ma] of [[J.ombroE, J.cotoveloE, J.maoE], [J.ombroD, J.cotoveloD, J.maoD]] as const) {
      parte((p[om][2] + p[ma][2]) / 2 + (deCostas ? 0.03 : -0.03), () => {
        const manga = lerpP(p[om], p[co], 0.5), mao = lerpP(p[co], p[ma], 1.1);
        grupo(() => {
          tubo(ao(lerpP(p[om], p[co], 0.4), p[co], 3), [0.05, 0.047, 0.042], PELE);
          tubo(ao(p[co], p[ma], 4), [0.043, 0.045, 0.038, 0.031], PELE);
          // Mão: pequena, alongada ao seguimento do antebraço.
          tubo([p[ma], mao], [0.03, 0.026], sombrear(PELE, -0.05));
        });
        tubo(ao(p[om], manga, 3), [0.068, 0.064, 0.058], cor, true, false);
      });
    }
    // Pescoço, cabeça e cabelo.
    const cab = lerpP(p[J.cabeca], p[J.topo], 0.38);
    parte(cab[2] - 0.04, () => {
      tubo([lerpP(pesc, p[J.peito], 0.05), pesc, p[J.cabeca]], [0.058, 0.056, 0.054], sombrear(PELE, -0.1), true, 'fim');
      this.desenharCabeca(cab, p[J.cabeca], p[J.topo], kpx(cab), PELE, ap?.cabelo ?? null, ap?.tipoCabelo ?? 'curto', deCostas);
    });
    partes.sort((a, b) => b.z - a.z);
    for (const q of partes) q.f();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }

  /** Cabeça oval com orelhas e luz, e o cabelo pelo tipo. `k`: píxeis por metro na cabeça. */
  private desenharCabeca(c: Proj, base: Proj, topo: Proj, k: number, pele: string, cabelo: string | null, tipo: string, deCostas: boolean) {
    const g = this.g, r = Math.max(1.6, 0.115 * k);
    const ang = Math.atan2(topo[1] - base[1], topo[0] - base[0]); // "para cima" da cabeça no ecrã
    const rot = ang + Math.PI / 2;
    const hc = cabelo ?? pele, hEsc = sombrear(hc, -0.35), hClaro = sombrear(hc, 0.3);
    // Cabelo atrás da cabeça (comprido e rastas): cai até aos ombros.
    if (cabelo && (tipo === 'comprido' || tipo === 'rastas')) {
      const dx = -Math.cos(ang), dy = -Math.sin(ang); // para baixo
      const comp = (tipo === 'comprido' ? 2.6 : 2.3) * r, larg = (tipo === 'comprido' ? 1.05 : 1.1) * r;
      // De costas vê-se a massa toda a cair pelas costas; de frente só as madeixas dos lados da cara (senão parecia barba).
      if (tipo === 'comprido' && deCostas) {
        g.fillStyle = hEsc; g.beginPath();
        g.ellipse(c[0] + dx * comp * 0.45, c[1] + dy * comp * 0.45, larg, comp * 0.62, rot, 0, TAU); g.fill();
      } else if (tipo === 'comprido') {
        g.fillStyle = hEsc;
        for (const s of [-1, 1]) {
          const ox = Math.cos(rot) * s * r * 0.95, oy = Math.sin(rot) * s * r * 0.95;
          g.beginPath(); g.ellipse(c[0] + ox + dx * comp * 0.32, c[1] + oy + dy * comp * 0.32, r * 0.34, comp * 0.42, rot, 0, TAU); g.fill();
        }
      } else {
        g.strokeStyle = hc; g.lineCap = 'round'; g.lineWidth = Math.max(1, r * 0.22);
        for (let i = -4; i <= 4; i++) {
          if (!deCostas && Math.abs(i) < 3) continue; // de frente: só as rastas dos lados
          const ox = Math.cos(rot) * i * larg * 0.24, oy = Math.sin(rot) * i * larg * 0.24, l = comp * (0.75 + 0.25 * Math.cos(i));
          g.beginPath(); g.moveTo(c[0] + ox, c[1] + oy); g.lineTo(c[0] + ox * 1.25 + dx * l, c[1] + oy * 1.25 + dy * l); g.stroke();
        }
      }
    }
    // Orelhas (de lado), cabeça oval com luz em cima, à esquerda.
    g.fillStyle = sombrear(pele, -0.1);
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(c[0] + Math.cos(rot) * s * r * 0.98, c[1] + Math.sin(rot) * s * r * 0.98, r * 0.22, r * 0.3, rot, 0, TAU); g.fill(); }
    let rg: string | CanvasGradient = pele;
    if (!this.simples) { rg = g.createRadialGradient(c[0] - r * 0.35, c[1] - r * 0.4, r * 0.1, c[0], c[1], r * 1.15); rg.addColorStop(0, sombrear(pele, 0.22)); rg.addColorStop(1, sombrear(pele, -0.22)); }
    g.fillStyle = rg; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(c[0], c[1], r * 0.92, r * 1.08, rot, 0, TAU); g.fill(); g.stroke();
    if (!cabelo || tipo === 'careca') {
      g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(c[0] - r * 0.3, c[1] - r * 0.45, r * 0.3, r * 0.18, rot, 0, TAU); g.fill();
      return;
    }
    // Calote: de frente cobre o alto da cabeça; de costas cobre quase tudo (vê-se a nuca).
    const meia = deCostas ? Math.PI * 0.88 : Math.PI * 0.55;
    const calote = (raio: number, cor2: string | CanvasGradient, abertura = meia) => {
      g.fillStyle = cor2; g.beginPath();
      g.ellipse(c[0], c[1], raio * 0.94, raio * 1.1, rot, -Math.PI / 2 - abertura, -Math.PI / 2 + abertura); g.closePath(); g.fill();
    };
    const rg2 = (raio: number): string | CanvasGradient => { if (this.simples) return hc; const q = g.createRadialGradient(c[0] - raio * 0.3, c[1] - raio * 0.5, raio * 0.1, c[0], c[1], raio * 1.2); q.addColorStop(0, hClaro); q.addColorStop(0.55, hc); q.addColorStop(1, hEsc); return q; };
    // ellipse com rotação `rot`: o ângulo −π/2 no referencial da elipse é o "cima" da cabeça.
    if (tipo === 'rapado') {
      g.globalAlpha = 0.6; calote(r * 1.01, hc); g.globalAlpha = 1;
    } else if (tipo === 'volumoso') {
      // Nuvem de caracóis: um volume maior em cima, contorno com bolhas e textura de pontos.
      const up = { x: Math.cos(ang), y: Math.sin(ang) };
      const cx = c[0] + up.x * r * 0.32, cy = c[1] + up.y * r * 0.32, R = r * 1.32;
      g.fillStyle = rg2(R); g.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = rot - Math.PI - (deCostas ? 0.35 : -0.05) + (i / 14) * (Math.PI + (deCostas ? 0.7 : -0.1));
        const rr = R * (0.92 + 0.1 * Math.cos(i * 2.7));
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        g.arc(px, py, R * 0.26, 0, TAU);
      }
      g.fill();
      g.beginPath(); g.ellipse(cx, cy, R * 0.9, R * 0.75, rot, Math.PI, TAU); g.fill();
      g.fillStyle = hClaro;
      for (let i = 0; i < 9; i++) { const a = rot - Math.PI * (0.15 + 0.08 * i), d = R * (0.35 + 0.08 * (i % 4)); g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(0.6, R * 0.07), 0, TAU); g.fill(); }
    } else if (tipo === 'moicano') {
      g.globalAlpha = 0.5; calote(r * 1.0, hc); g.globalAlpha = 1;
      // Crista: faixa estreita e alta ao longo do meio da cabeça.
      g.fillStyle = rg2(r); g.beginPath();
      g.ellipse(c[0] + Math.cos(ang) * r * 0.55, c[1] + Math.sin(ang) * r * 0.55, r * 0.26, r * 0.75, rot, 0, TAU); g.fill();
    } else if (tipo === 'rastas') {
      calote(r * 1.06, rg2(r));
      // Raízes das rastas: riscas da testa para trás.
      g.strokeStyle = hEsc; g.lineWidth = Math.max(0.6, r * 0.08);
      for (let i = -3; i <= 3; i++) { const a = -Math.PI / 2 + i * 0.22; g.beginPath(); g.moveTo(c[0] + Math.cos(rot + a) * r * 0.2, c[1] + Math.sin(rot + a) * r * 0.2); g.lineTo(c[0] + Math.cos(rot + a) * r * 1.0, c[1] + Math.sin(rot + a) * r * 1.0); g.stroke(); }
    } else {
      // Curto e comprido: calote com um pouco de volume e franja.
      const vol = tipo === 'comprido' ? 1.12 : 1.08;
      calote(r * vol, rg2(r));
      if (!deCostas) {
        g.fillStyle = hc;
        for (let i = -2; i <= 2; i++) { const a = rot - Math.PI / 2 + i * 0.32; g.beginPath(); g.arc(c[0] + Math.cos(a) * r * 0.78, c[1] + Math.sin(a) * r * 0.78, r * 0.2, 0, TAU); g.fill(); }
      }
    }
  }

  /**
   * Gesto da finta sobre a pose (referencial do jogador: X para o lado, Y para cima, Z para a frente), com u = 0…1 ao
   * longo do gesto (o pacote de animações não tem fintas): pedalada (um pé e
   * depois o outro passam por cima da bola), vírgula (o pé leva a bola para fora e volta para dentro), puxeta (a sola puxa
   * a bola para trás), roleta (o corpo dá uma volta inteira).
   */
  private aplicarFinta(id: string, pose: Float32Array, t: number) {
    const f = this.fintas.get(id);
    if (!f) return;
    const DUR: Record<string, number> = { PUXETA: 0.45, PEDALADA: 0.7, VIRGULA: 0.45, ROLETA: 0.65 };
    const d = DUR[f.tipo];
    const u = (t - f.t0) / (d ?? 0.5);
    if (!d || u < 0 || u > 1) { if (u > 1 || u < -1 || !d) this.fintas.delete(id); return; }
    const add = (j: number, x: number, y: number, z: number) => { pose[3 * j] += x; pose[3 * j + 1] += y; pose[3 * j + 2] += z; };
    const s = Math.sin(Math.PI * u), L = f.lado;
    const tronco = [J.peito, J.pescoco, J.cabeca, J.topo, J.ombroE, J.cotoveloE, J.maoE, J.ombroD, J.cotoveloD, J.maoD];
    // Leva o pé (joelho a meio) a uma posição do referencial do jogador, com peso w (0 = pose natural, 1 = alvo).
    const peEm = (lado: number, X: number, Y: number, Z: number, w: number) => {
      const [jo, p, de] = lado > 0 ? [J.joelhoD, J.peD, J.dedoD] : [J.joelhoE, J.peE, J.dedoE];
      const dx = (X - pose[3 * de]) * w, dy = (Y - pose[3 * de + 1]) * w, dz = (Z - pose[3 * de + 2]) * w;
      add(de, dx, dy, dz); add(p, dx, dy, dz * 0.9); add(jo, dx * 0.5, dy * 0.4 + 0.05 * w, dz * 0.5);
    };
    if (f.tipo === 'PEDALADA') {
      // O pé passa por cima da bola (0,42 m à frente) de dentro para fora; o tronco acompanha; no fim apoia ao lado.
      const a = Math.PI * Math.min(1, u / 0.8);
      peEm(L, L * (0.38 - 0.5 * Math.cos(a) * 0.5 - 0.12), 0.05 + 0.2 * Math.sin(a), 0.42, Math.sin(Math.min(1, u / 0.8) * Math.PI * 0.5 + 0.2) * (u < 0.85 ? 1 : (1 - u) / 0.15));
      for (const j of tronco) add(j, L * 0.16 * Math.sin(a), 0, 0);
    } else if (f.tipo === 'VIRGULA') {
      // A parte de fora do pé leva a bola para fora e a parte de dentro trá-la de volta, sem largar.
      const out = u < 0.45 ? Math.sin((Math.PI / 2) * (u / 0.45)) : Math.cos((Math.PI / 2) * ((u - 0.45) / 0.55)) * 1.4 - 0.4;
      peEm(L, L * 0.4 * out, 0.04, 0.38, Math.min(1, s * 2.5));
    } else if (f.tipo === 'PUXETA') {
      // A sola em cima da bola arrasta-a para trás.
      peEm(L, L * 0.08, 0.1, 0.45 - 0.45 * Math.min(1, u / 0.6), Math.min(1, s * 2.5));
    }
    else if (f.tipo === 'ROLETA') {
      const a = TAU * (u * u * (3 - 2 * u)), c = Math.cos(a), sn = Math.sin(a);
      for (let j = 0; j < 19; j++) { const x = pose[3 * j], z = pose[3 * j + 2]; pose[3 * j] = x * c - z * sn; pose[3 * j + 2] = x * sn + z * c; }
    }
  }

  /**
   * Inclinação natural do corpo (DECISIONS 246), pela aceleração real (suavizada 0,25 s): para a frente ao arrancar e
   * para trás ao travar; para dentro da curva a correr (como quem vira em velocidade). Roda a pose à volta dos pés.
   */
  private inclinar(id: string, pose: Float32Array, vx: number, vy: number, fx: number, fy: number, dt: number, gr: boolean) {
    const e = this.inercia.get(id) ?? { vx, vy, ax: 0, ay: 0 };
    const k = 1 - Math.exp(-dt / 0.25), ax = (vx - e.vx) / Math.max(dt, 1e-3), ay = (vy - e.vy) / Math.max(dt, 1e-3);
    e.ax += (Math.max(-12, Math.min(12, ax)) - e.ax) * k; e.ay += (Math.max(-12, Math.min(12, ay)) - e.ay) * k; e.vx = vx; e.vy = vy;
    this.inercia.set(id, e);
    if (gr) return;
    const af = e.ax * fx + e.ay * fy, al = e.ax * -fy + e.ay * fx, vel = Math.hypot(vx, vy);
    const frente = Math.max(-0.18, Math.min(0.22, (af / 9.81) * 0.8));
    const lado = vel > 3 ? Math.max(-0.28, Math.min(0.28, al / 9.81)) : 0;
    if (Math.abs(frente) < 0.01 && Math.abs(lado) < 0.01) return;
    const sf = Math.sin(frente), cf = Math.cos(frente), sl = Math.sin(lado), cl = Math.cos(lado);
    for (let j = 0; j < 19; j++) {
      let X = pose[3 * j], Y = pose[3 * j + 1], Z = pose[3 * j + 2];
      [Z, Y] = [Z * cf + Y * sf, Y * cf - Z * sf]; // para a frente: o que está alto avança
      [X, Y] = [X * cl + Y * sl, Y * cl - X * sl]; // para o lado da curva
      pose[3 * j] = X; pose[3 * j + 1] = Y; pose[3 * j + 2] = Z;
    }
  }

  /**
   * Bola na finta (DECISIONS 247), no referencial do portador: [lado, frente, velocidade relativa à saída] ou null fora
   * do gesto. Vírgula, puxeta e roleta: a bola vai colada ao pé do gesto. Pedalada: a bola fica parada à
   * frente enquanto o pé passa por cima e no fim o outro pé empurra-a para o lado contrário.
   */
  private bolaFinta(id: string, t: number, pe: { le: [number, number]; ld: [number, number] }): [number, number, number] | null {
    const f = this.fintas.get(id);
    if (!f) return null;
    const DUR: Record<string, number> = { PUXETA: 0.45, PEDALADA: 0.7, VIRGULA: 0.45, ROLETA: 0.65 };
    const d = DUR[f.tipo];
    if (!d) return null;
    const u = (t - f.t0) / d;
    if (u < 0 || u > 1) return null;
    const L = f.lado, peL = L > 0 ? pe.ld : pe.le, peO = L > 0 ? pe.le : pe.ld;
    const colada = (p: [number, number], extra = 0.1): [number, number, number] => [p[0], Math.max(0.15, p[1] + extra), 0];
    switch (f.tipo) {
      case 'VIRGULA': return u < 0.88 ? colada(peL) : [peL[0], peL[1] + 0.12, 1.6];
      case 'PUXETA': return u < 0.6 ? colada(peL, 0.02) : [peL[0] * 0.5, 0.3, 0.5];
      case 'ROLETA': return colada(u < 0.5 ? peL : peO, 0.04);
      case 'PEDALADA': return u < 0.82 ? [0, 0.42, 0] : [-L * 0.55 * ((u - 0.82) / 0.18), 0.42 + 0.3 * ((u - 0.82) / 0.18), 1.8];
    }
    return null;
  }

  /** Roda a bola pelo deslocamento: a rolar, ângulo = distância ÷ raio, à volta do eixo (cima × direcção); no ar roda
   *  com a rotação do motor (`giro`: efeito para a frente ou para trás). Ressaltos levantam tufos de relva. */
  private rodarBola(x: number, y: number, z: number, dt: number, giro?: number) {
    const a = this.bolaAnt;
    this.bolaAnt = [x, y, z];
    if (!a || dt <= 0) return;
    const dx = x - a[0], dy = y - a[1], d = hyp(dx, dy);
    if (d > 4) { this.bolaW = 0; return; } // corte ou replay: salto, não rotação
    // Ressalto: vinha a descer e chegou ao chão.
    if (a[2] > BR + 0.25 && z <= BR + 0.05 && !this.simples) {
      for (let i = 0; i < 7; i++) { const ang = (i / 7) * TAU + d; this.tufos.push({ p: [x, y, 0.02], v: [Math.cos(ang) * 0.8 + dx / dt * 0.15, Math.sin(ang) * 0.8 + dy / dt * 0.15, 1.2 + (i % 3) * 0.4], t: 0.45 }); }
    }
    let eixo: P3, ang: number;
    if (z <= BR + 0.08 && d > 1e-4) { eixo = [-dy / d, dx / d, 0]; ang = d / R_BOLA; this.bolaEixo = eixo; this.bolaW = ang / dt; }
    else if (giro !== undefined && d > 1e-4) { eixo = [-dy / d, dx / d, 0]; this.bolaEixo = eixo; this.bolaW = giro; ang = giro * dt; }
    else { eixo = this.bolaEixo; this.bolaW *= Math.exp(-dt * 0.3); ang = this.bolaW * dt; }
    if (ang < 1e-5) return;
    // Rodrigues: R ← Rot(eixo, ang) · R.
    const [ex, ey, ez] = eixo, c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    const Q = [t * ex * ex + c, t * ex * ey - s * ez, t * ex * ez + s * ey, t * ex * ey + s * ez, t * ey * ey + c, t * ey * ez - s * ex, t * ex * ez - s * ey, t * ey * ez + s * ex, t * ez * ez + c];
    const R = this.bolaRot, N = new Array(9);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) N[r * 3 + k] = Q[r * 3] * R[k] + Q[r * 3 + 1] * R[3 + k] + Q[r * 3 + 2] * R[6 + k];
    this.bolaRot = N;
  }

  /** Bola: sombra que encolhe e esbate com a altura, esfera com luz e as 12 manchas a rodar, rasto rápido e tufos. */
  private desenharBola(x: number, y: number, z: number, soSombra = false) {
    // A bola cresce com o zoom como os jogadores (de perto, tamanho real; de longe, até 3×, para se ver).
    const g = this.g, s = this.pr(x, y, 0), q = this.pr(x, y, z), r = Math.max(2.6, R_BOLA * q[3] * clamp(ESCALA_LONGE / s[3], 1, 3) * 1.15);
    // O rasto ajuda a seguir a bola ao longe; de perto (bola grande no ecrã) não se desenha (eram círculos enormes).
    if (r < 9) this.rasto.forEach((t, i) => { if (this.prof(t[0], t[1], t[2]) < PERTO) return; const p = this.pr(t[0], t[1], t[2]); g.fillStyle = `rgba(255,255,255,${(((i + 1) / this.rasto.length) * 0.35).toFixed(3)})`; g.beginPath(); g.arc(p[0], p[1], r * 0.7, 0, TAU); g.fill(); });
    const alt = Math.max(0, z - BR), es = 1 / (1 + alt * 0.35);
    g.fillStyle = `rgba(0,0,0,${(0.38 * es).toFixed(3)})`; g.beginPath(); g.ellipse(s[0], s[1], r * 1.05 * es + r * 0.15, (r * 1.05 * es + r * 0.15) * 0.5, 0, 0, TAU); g.fill();
    if (soSombra) return; // a esfera desenha-se na camada WebGL
    let corpo: string | CanvasGradient = '#f4f4f4';
    if (!this.simples) { const rg = g.createRadialGradient(q[0] - r * 0.35, q[1] - r * 0.4, r * 0.1, q[0], q[1], r); rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.7, '#e9eaec'); rg.addColorStop(1, '#a9adb3'); corpo = rg; }
    g.fillStyle = corpo; g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.fill();
    // Manchas: direcção no mundo = R · n; vê-se se aponta para a câmara; projecta-se no disco com o encurtamento.
    const C = this.C, R = this.bolaRot;
    g.save(); g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.clip();
    for (const n of MANCHAS) {
      const wx = R[0] * n[0] + R[1] * n[1] + R[2] * n[2], wy = R[3] * n[0] + R[4] * n[1] + R[5] * n[2], wz = R[6] * n[0] + R[7] * n[1] + R[8] * n[2];
      const vis = -(wx * C.fx + wy * C.fy + wz * C.fz);
      if (vis <= -0.15) continue;
      const ox = (wx * C.rx + wy * C.ry) * r, oy = -(wx * C.ux + wy * C.uy + wz * C.uz) * r;
      const rad = Math.atan2(oy, ox), a = r * 0.3, b = r * 0.3 * Math.max(0.12, vis);
      g.fillStyle = vis > 0 ? '#1c1e22' : 'rgba(28,30,34,.5)';
      g.beginPath(); g.ellipse(q[0] + ox * 0.96, q[1] + oy * 0.96, b, a, rad, 0, TAU); g.fill();
    }
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1; g.beginPath(); g.arc(q[0], q[1], r, 0, TAU); g.stroke();
  }

  /** Tufos de relva levantados pelos ressaltos (sobem, caem e somem em ~0,45 s). */
  private desenharTufos(dt: number) {
    if (!this.tufos.length) return;
    const g = this.g; g.lineCap = 'round';
    for (const t of this.tufos) {
      t.t -= dt; t.v[2] -= 9.8 * dt; t.p = [t.p[0] + t.v[0] * dt, t.p[1] + t.v[1] * dt, Math.max(0, t.p[2] + t.v[2] * dt)];
      const p = this.pr(t.p[0], t.p[1], t.p[2]), l = Math.max(1, 0.05 * p[3]);
      g.strokeStyle = `rgba(70,140,50,${Math.max(0, t.t / 0.45).toFixed(2)})`; g.lineWidth = Math.max(1, 0.015 * p[3]);
      g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + l * 0.4, p[1] - l); g.stroke();
    }
    this.tufos = this.tufos.filter((t) => t.t > 0);
    g.lineCap = 'butt';
  }


  /**
   * Desenha um instante, interpolado entre duas fotografias do motor. `dt` (s reais) suaviza a câmara; `dono` é o id
   * do portador da bola (nome a dourado). Devolve nada: o resto do ecrã (cartões, etiquetas) desenha-se por cima.
   */
  desenhar(ant: Foto, act: Foto, alfa: number, dt: number) {
    const t0 = performance.now();
    this.desenharQuadro(ant, act, alfa, dt);
    // Os primeiros quadros são lentos (o navegador ainda está a optimizar o código): não contam.
    const ms = performance.now() - t0, n = ++this.nQuadros;
    if (n > 40) this.msMedio = n === 41 ? ms : this.msMedio * 0.95 + ms * 0.05;
    if (this.autoSimples && !this.simples && n > 100 && this.msMedio > 12) this.simples = true;
  }

  private desenharQuadro(ant: Foto, act: Foto, alfa: number, dt: number) {
    const W = this.cv.width, H = this.cv.height; this.W = W; this.H = H;
    let bx = lerp(ant.bola.x, act.bola.x, alfa), by = lerp(ant.bola.y, act.bola.y, alfa), bz = Math.max(BR, lerp(ant.z ?? 0, act.z ?? 0, alfa) + BR);
    // Golo: a bancada abana e a rede faz "barriga" onde a bola entrou (C2). Durante APOS_GOLO_S a bola fica no fundo da
    // rede e a câmara não muda de baliza (no motor, a posse passa logo a quem sofreu e a bola volta à saída).
    const golos = act.golos[0] + act.golos[1];
    if (this.golosVistos >= 0 && golos > this.golosVistos) { this.abanar = 3.2; this.aposGolo = { t: APOS_GOLO_S, gx: act.golos[0] > (ant.golos?.[0] ?? act.golos[0]) || act.bola.x > PW / 2 ? PW : 0, y: Math.max(34 - GH + 0.3, Math.min(34 + GH - 0.3, by)) }; }
    else if (golos < this.golosVistos) this.aposGolo.t = 0; // replay: volta atrás no tempo
    this.golosVistos = golos;
    this.aposGolo.t = Math.max(0, this.aposGolo.t - dt);
    const ag = this.aposGolo.t > 0 ? this.aposGolo : null;
    if (ag) { bx = ag.gx + (ag.gx > 0 ? 1 : -1) * (GD - 0.5); by = ag.y; bz = BR; }
    // Condução com toques: o motor mantém a bola colada à frente do pé; no desenho, o portador empurra-a com toques
    // (a bola afasta-se e ele apanha-a), mais longos quanto mais depressa corre. Ao passar/rematar o desvio desaparece.
    const passo = Math.max(1, act.tick - ant.tick) * TICK_S;
    const dono = act.dono ? act.jogadores.find((j) => j.id === act.dono) : undefined, donoA = dono ? ant.jogadores.find((j) => j.id === dono.id) : undefined;
    let alvoDx = 0, alvoDy = 0, colada = false;
    const tJ = (ant.tick + (act.tick - ant.tick) * alfa) * TICK_S;
    // Condução (DECISIONS 247): cada toque é dado pela ponta do pé que avança na passada — a bola sai do pé com uma
    // velocidade relativa (toque mais longo a sprintar) e abranda na relva até o pé seguinte lá chegar. Nas fintas a bola
    // segue o pé do gesto. Tudo no referencial do portador.
    if (dono && donoA && !ag && bz < 0.4) {
      const vx = (dono.x - donoA.x) / passo, vy = (dono.y - donoA.y) / passo, v = hyp(vx, vy), pe = this.pes.get(dono.id);
      // A direcção e a posição são as do boneco desenhado (com a mesma suavização), não as do motor.
      const jx = lerp(donoA.x, dono.x, alfa), jy = lerp(donoA.y, dono.y, alfa);
      let fx = pe?.fx ?? 1, fy = pe?.fy ?? 0;
      if (!pe) { let dc = dono.corpo - donoA.corpo; while (dc > Math.PI) dc -= TAU; while (dc < -Math.PI) dc += TAU; const a = donoA.corpo + dc * alfa; fx = Math.cos(a); fy = Math.sin(a); }
      if (pe && hyp(bx - jx, by - jy) < 1.8) {
        let c = this.cond;
        if (!c || c.id !== dono.id) {
          // Começa onde a bola está agora (no pé, depois da recepção) e o toque de recepção amortece-a para a frente.
          const rx = bx + this.desvio.x - jx, ry = by + this.desvio.y - jy, lz0 = rx * fx + ry * fy, lx0 = -rx * fy + ry * fx;
          c = this.cond = { id: dono.id, lx: Math.abs(lx0) < 0.8 ? lx0 : 0.05, lz: lz0 > 0.1 && lz0 < 1.2 ? lz0 : 0.4, vz: 0.6, ze: pe.le[1], zd: pe.ld[1] };
        }
        const fin = this.bolaFinta(dono.id, tJ, pe), arm = this.armar?.id === dono.id && tJ <= this.armar.t1 + 0.05 ? this.armar : null;
        if (arm) {
          // A armar o passe/remate: a bola vai para onde o pé lhe vai tocar e espera lá (o pé chega no fim da preparação).
          const Sb = clamp(ESCALA_LONGE / this.pr(jx, jy, 0)[3], 1, 3) * 0.95, k = Math.min(1, dt * 8);
          c.lx += (arm.lx * Sb - c.lx) * k; c.lz += (arm.lz * Sb - c.lz) * k; c.vz = 0;
        } else if (fin) { c.lx = fin[0]; c.lz = fin[1]; c.vz = fin[2] ?? 0; }
        else if (v > 1.2) {
          c.lz += c.vz * dt; c.vz -= 1.5 * dt;
          for (const [lx, lz, z0] of [[pe.le[0], pe.le[1], c.ze], [pe.ld[0], pe.ld[1], c.zd]]) {
            // Toque: o pé avança e chega à bola (ou a bola ficou para trás do pé).
            if (lz > z0 && lz >= c.lz - 0.05 && c.lz < 1.8) { c.lz = lz + 0.11; c.lx = lx * 0.7; c.vz = 0.8 + 0.28 * v; break; }
          }
          if (c.lz < 0.2) { c.lz = 0.2; c.vz = Math.max(c.vz, 0); }
        } else { c.lz += (0.38 - c.lz) * Math.min(1, dt * 4); c.lx *= 1 - Math.min(1, dt * 4); c.vz = 0; }
        c.ze = pe.le[1]; c.zd = pe.ld[1];
        const tx = jx + fx * c.lz - fy * c.lx, ty = jy + fy * c.lz + fx * c.lx;
        alvoDx = tx - bx; alvoDy = ty - by; colada = true;
      }
    } else this.cond = null;
    // Contacto num passe, remate ou recepção: no tick do evento a bola está no pé de quem lhe toca.
    if (act.tick !== this.contactoTick) {
      this.contactoTick = act.tick;
      for (const e of act.ev ?? []) {
        if (!e.jogador || (e.tipo !== 'passe' && e.tipo !== 'cruzamento' && e.tipo !== 'alivio' && e.tipo !== 'recepcao' && !(e.tipo === 'remate' && e.subtipo !== 'CABECA'))) continue;
        const pe = this.pes.get(e.jogador);
        if (!pe) continue;
        const ref = e.tipo === 'recepcao' ? act : ant, rb = ref.bola;
        const toe = hyp(pe.e[0] - rb.x, pe.e[1] - rb.y) < hyp(pe.d[0] - rb.x, pe.d[1] - rb.y) ? pe.e : pe.d;
        // Recepção: neste tick a bola vem da posição em voo até ao pé (não salta para a frente dele).
        if (e.tipo === 'recepcao') this.chegada = { tAnt: ant.tick * TICK_S, tAct: act.tick * TICK_S, de: [ant.bola.x, ant.bola.y], pe: [toe[0], toe[1]] };
        if (hyp(toe[0] - rb.x, toe[1] - rb.y) < 2.5) this.contacto = { t0: ref.tick * TICK_S, ox: toe[0] - rb.x, oy: toe[1] - rb.y, oz: Math.max(0, toe[2]) , dur: e.tipo === 'recepcao' ? 0.25 : 0.18 };
      }
    }
    // A chegar ao pé (recepção): durante o tick do contacto a bola percorre o resto do caminho até ao pé.
    if (this.chegada && tJ >= this.chegada.tAnt && tJ < this.chegada.tAct) {
      const u = (tJ - this.chegada.tAnt) / Math.max(1e-3, this.chegada.tAct - this.chegada.tAnt);
      bx = this.chegada.de[0] + (this.chegada.pe[0] - this.chegada.de[0]) * u; by = this.chegada.de[1] + (this.chegada.pe[1] - this.chegada.de[1]) * u;
      alvoDx = 0; alvoDy = 0; colada = true; this.desvio.x = 0; this.desvio.y = 0;
    } else if (this.chegada && tJ >= this.chegada.tAct) this.chegada = null;
    if (this.contacto && !colada) {
      const u = (tJ - this.contacto.t0) / this.contacto.dur;
      if (u >= 0 && u < 1) { const w = (1 - u) ** 2; bx += this.contacto.ox * w; by += this.contacto.oy * w; bz = Math.max(bz, BR + this.contacto.oz * w); }
      else if (u >= 1 || u < -1) this.contacto = null;
    }
    const aD = 1 - Math.exp(-dt / (colada ? 0.035 : alvoDx || alvoDy ? 0.05 : 0.15));
    this.desvio.x += (alvoDx - this.desvio.x) * aD; this.desvio.y += (alvoDy - this.desvio.y) * aD;
    bx += this.desvio.x; by += this.desvio.y;
    this.rodarBola(bx, by, bz, dt, (act as { giro?: number }).giro);
    // Baliza atacada: a de quem tem a posse (a equipa 0 ataca sempre para x = 105); depois de um golo, a do golo.
    const gx = ag ? ag.gx : act.posse === 1 ? 0 : PW;
    this.seguir(dt, bx, by, gx);
    this.montarCamara();
    this.abanar = Math.max(0, this.abanar - dt);
    const dentro = (bx < 0 || bx > PW) && Math.abs(by - 34) < GH && bz < GBAR;
    if (dentro) { this.rede.gx = bx < 0 ? 0 : PW; this.rede.amt = Math.min(1.1, this.rede.amt + dt * 3); this.rede.y = by; this.rede.z = bz; }
    else this.rede.amt = Math.max(0, this.rede.amt - dt * 1.5);
    // Rasto a partir de 9 m/s (velocidade entre as duas fotografias).
    const v = hyp(act.bola.x - ant.bola.x, act.bola.y - ant.bola.y) / TICK_S, tk = act.tick;
    if (tk !== this.ultimoRastoT) {
      if (v > RASTO_V) { this.rasto.push([bx, by, bz]); if (this.rasto.length > 9) this.rasto.shift(); } else if (this.rasto.length) this.rasto.shift();
      this.ultimoRastoT = tk;
    }

    this.relvado(); this.desenharRede(0); this.desenharRede(PW);
    const antes = new Map(ant.jogadores.map((j) => [j.id, j]));
    const itens: [number, () => void][] = [];
    const jogs = act.jogadores.map((j) => {
      const a = antes.get(j.id) ?? j, x = lerp(a.x, j.x, alfa), y = lerp(a.y, j.y, alfa);
      const salto = lerp((a as { salto?: number }).salto ?? 0, (j as { salto?: number }).salto ?? 0, alfa);
      let dc = j.corpo - a.corpo; while (dc > Math.PI) dc -= TAU; while (dc < -Math.PI) dc += TAU;
      const ang = a.corpo + dc * alfa;
      return { j, x, y, salto, fx: Math.cos(ang), fy: Math.sin(ang) };
    });
    // Animações: o tempo de jogo deste quadro (um salto para trás ou grande = corte ou replay → recomeça).
    const an = this.anim, tJogo = (ant.tick + (act.tick - ant.tick) * alfa) * TICK_S;
    let dtJogo = 0;
    if (an) {
      if (this.tJogoAnt < 0 || tJogo < this.tJogoAnt - 0.05 || tJogo > this.tJogoAnt + 1) { an.reiniciar(); this.angSuave.clear(); } else dtJogo = Math.max(0, tJogo - this.tJogoAnt);
      const aAng = 1 - Math.exp(-dtJogo / 0.12);
      for (const p of jogs) {
        const alvo = Math.atan2(p.fy, p.fx), ant = this.angSuave.get(p.j.id);
        const ang = ant === undefined ? alvo : ant + Math.atan2(Math.sin(alvo - ant), Math.cos(alvo - ant)) * aAng;
        this.angSuave.set(p.j.id, ang); p.fx = Math.cos(ang); p.fy = Math.sin(ang);
      }
      this.tJogoAnt = tJogo;
      const passo = Math.max(1, act.tick - ant.tick) * TICK_S;
      const vel = new Map(jogs.map((p) => { const a = antes.get(p.j.id) ?? p.j; return [p.j.id, { vx: (p.j.x - a.x) / passo, vy: (p.j.y - a.y) / passo }]; }));
      const grs = new Set(act.jogadores.filter((j) => j.gr).map((j) => j.id));
      const posJ = new Map(act.jogadores.map((j) => [j.id, j]));
      an.eventos(act.tick, act.ev ?? [], grs, ant.reposicao, (id) => { const v = vel.get(id); return v ? hyp(v.vx, v.vy) : 0; },
        (id) => { const j = posJ.get(id); return !!j && hyp(j.x - act.bola.x, j.y - act.bola.y) > 1.2; },
        // Defesa alta (E1.7): a bola acima da cabeça do guarda-redes.
        () => (act.z ?? 0) > 2.0);
      if (act.tick !== this.fintasTick) {
        this.fintasTick = act.tick;
        for (const e of act.ev ?? []) {
          if (e.tipo !== 'finta' || !e.jogador) continue;
          // O corpo (e a bola, na vírgula) vai primeiro para o lado contrário àquele por onde o portador sai.
          const j = act.jogadores.find((o) => o.id === e.jogador), al = (e as { alvo?: { x: number; y: number } }).alvo;
          const saida = j && al ? Math.sign((al.x - j.x) * -Math.sin(j.corpo) + (al.y - j.y) * Math.cos(j.corpo)) || 1 : 1;
          this.fintas.set(e.jogador, { tipo: e.subtipo ?? 'PUXETA', t0: act.tick * TICK_S, lado: -saida });
        }
      }
      // A armar: a bola espera onde o pé do gesto lhe vai tocar (pontas no instante de contacto do clip em curso).
      for (const e of act.ev ?? []) {
        if (e.tipo !== 'preparacao' || !e.jogador) continue;
        const ac = an.accao(e.jogador), c = ac ? CONTACTO[ac.clip] : undefined, t = Number((e.subtipo ?? '').split(':')[1] ?? 0.1);
        const pts = ac && c !== undefined ? an.pontasNoClip(ac.clip, c) : null;
        if (pts) { const p = pts[0][1] > pts[1][1] ? pts[0] : pts[1]; this.armar = { id: e.jogador, t1: act.tick * TICK_S + t, lx: p[0], lz: Math.max(0.25, p[1]) }; }
      }
      // Recepção antecipada: o passe chega daqui a t s ao receptor — o gesto de receber começa para o pé a encontrar.
      if (act.passe && !act.dono && (act.z ?? 0) < 1.2) {
        const r = posJ.get(act.passe.para), bv = hyp(act.bola.x - ant.bola.x, act.bola.y - ant.bola.y) / passo;
        if (r && bv > 1) { const tA = Math.max(0, hyp(r.x - act.bola.x, r.y - act.bola.y) - 0.7) / bv; if (tA < 0.4) an.receber(r.id, tA); }
      }
      for (const p of jogs) {
        const v = vel.get(p.j.id)!, k = this.kit[p.j.equipa], gr = p.j.gr;
        const pose = an.pose(p.j.id, dtJogo, v.vx * p.fx + v.vy * p.fy, -v.vx * p.fy + v.vy * p.fx, gr, p.j.id === act.dono).slice();
        this.aplicarFinta(p.j.id, pose, tJogo);
        if (dtJogo > 0) this.inclinar(p.j.id, pose, v.vx, v.vy, p.fx, p.fy, dtJogo, gr);
        // Pontas dos pés (como em desenharBoneco), para a bola tocar no pé.
        const Sb = clamp(ESCALA_LONGE / this.pr(p.x, p.y, 0)[3], 1, 3) * 0.95;
        const ponta = (i: number): P3 => [p.x + (p.fx * pose[3 * i + 2] - p.fy * pose[3 * i]) * Sb, p.y + (p.fy * pose[3 * i + 2] + p.fx * pose[3 * i]) * Sb, pose[3 * i + 1] * Sb];
        this.pes.set(p.j.id, { e: ponta(J.dedoE), d: ponta(J.dedoD), le: [pose[3 * J.dedoE] * Sb, pose[3 * J.dedoE + 2] * Sb], ld: [pose[3 * J.dedoD] * Sb, pose[3 * J.dedoD + 2] * Sb], x: p.x, y: p.y, fx: p.fx, fy: p.fy });
        if (this.gl) {
          const kp = this.pr(p.x, p.y, 0)[3], S = clamp(ESCALA_LONGE / kp, 1, 3) * 0.95, ap = p.j.aparencia;
          const fis = ap?.altura ? { altura: ap.altura, constituicao: ap.constituicao ?? 1 } : fisicoJogador(p.j.id, gr ? 'GR' : 'MC');
          this.gl.jogador(p.j.id, { x: p.x, y: p.y, fx: p.fx, fy: p.fy, salto: p.salto, S, pose, camisola: gr ? k.gr : k.cor, calcoes: gr ? k.grEscuro : k.calcao, meias: gr ? k.grEscuro : k.escuro,
            gr, numero: p.j.numero, pele: ap?.pele, cabelo: ap?.cabelo, tipoCabelo: ap?.tipoCabelo, ...fis }, kp);
        } else itens.push([this.pr(p.x, p.y, 0)[2], () => this.desenharBoneco(p.x, p.y, p.fx, p.fy, pose, p.j.numero, gr ? k.gr : k.cor, gr ? k.grEscuro : k.escuro, gr ? k.grEscuro : k.calcao, p.j.aparencia, p.salto)]);
      }
    } else for (const p of jogs) {
      const k = this.kit[p.j.equipa], gr = p.j.gr;
      itens.push([this.pr(p.x, p.y, 0)[2], () => this.desenharJogador(p.x, p.y, p.fx, p.fy, p.j.numero, gr ? k.gr : k.cor, gr ? k.grEscuro : k.escuro)]);
    }
    const gl = this.anim ? this.gl : null;
    itens.push([this.pr(bx, by, 0)[2], () => { this.desenharBola(bx, by, bz, !!gl); this.desenharTufos(dt); }]);
    if (!gl) for (const g of [0, PW]) itens.push([this.pr(g, 34, 1)[2], () => this.desenharPostes(g)]);
    itens.sort((a, b) => b[0] - a[0]);
    for (const it of itens) it[1]();
    if (gl) {
      // Camada WebGL: jogadores, bola e postes com profundidade entre si, por cima do relvado e da rede.
      const s = this.pr(bx, by, 0), q = this.pr(bx, by, bz), rb = Math.max(2.6 / q[3], R_BOLA * clamp(ESCALA_LONGE / s[3], 1, 3) * 1.15);
      gl.bolaEm(bx, by, Math.max(rb, bz - BR + rb), rb, this.bolaRot);
      gl.tamanho(W, H); gl.camara(this.C, H);
      this.g.drawImage(gl.render(), 0, 0);
    }
    this.paineis(false);
    if (this.nomes) this.desenharNomes(jogs, act.dono);
  }

  /** Apelido por cima de cada bolinha (branco com contorno; o portador a dourado, sem contorno), 7,5–12 px (C1). */
  private desenharNomes(jogs: { j: Foto['jogadores'][number]; x: number; y: number }[], dono: string | null) {
    const g = this.g, escala = this.W / 984;
    for (const p of jogs) {
      const S = clamp(ESCALA_LONGE / this.pr(p.x, p.y, 0)[3], 1, 3), q = this.pr(p.x, p.y, this.anim ? 2.05 * S : 1.5 + 0.5 * S);
      if (q[2] < 1) continue;
      const fs = clamp(0.42 * q[3] * Math.min(S, 1.8), 7.5 * escala, 12 * escala);
      g.font = `600 ${fs}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const t = p.j.nome.split(' ').pop() ?? p.j.nome;
      if (p.j.id === dono) { g.fillStyle = '#f2c94c'; g.fillText(t, q[0], q[1]); }
      else { g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, fs * 0.2); g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(t, q[0], q[1]); g.fillStyle = '#fff'; g.fillText(t, q[0], q[1]); }
    }
  }
}

/** Equipamento a partir da cor do clube: tom escuro para a "parede" da bolinha; guarda-redes com cor própria. */
export function equipamento(cor: string, grCor: string, calcao?: string): Equipamento {
  return { cor, escuro: escurecer(cor, 0.62), calcao: calcao ?? escurecer(cor, 0.62), gr: grCor, grEscuro: escurecer(grCor, 0.6) };
}
/** Clareia (f > 0) ou escurece (f < 0) uma cor hex. */
function sombrear(hex: string, f: number) {
  const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const c = (sft: number) => { const v = (n >> sft) & 255, w = f >= 0 ? v + (255 - v) * f : v * (1 + f); return Math.round(Math.max(0, Math.min(255, w))).toString(16).padStart(2, '0'); };
  return `#${c(16)}${c(8)}${c(0)}`;
}
function escurecer(hex: string, f: number) {
  const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const c = (s: number) => Math.round(((n >> s) & 255) * f).toString(16).padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
}
