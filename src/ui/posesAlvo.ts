// Poses-alvo do Anexo E1.6/E1.7: as animações do pacote são corrigidas, nos instantes que as imagens de referência
// mostram, para os ângulos das tabelas (±10°). Cada correcção é feita sobre as 19 articulações:
//  - rodar um segmento (e o que vem depois dele) à volta da articulação (tronco, ombro, cotovelo, anca, joelho e
//    tornozelo de uma perna livre, torção dos ombros, rolamento do corpo no mergulho);
//  - dobrar a perna de apoio baixando o corpo com o pé fixo no chão (IK de dois ossos), em vez de levantar o pé.
// Os ângulos medem-se com angulosPose (mesmas convenções). As correcções dos clips fazem-se uma vez, ao carregar,
// com um peso que sobe e desce à volta do instante da pose (o resto do gesto fica como estava).
import { J } from './animacoes.ts';
import { angulosPose, type AngulosPose } from './angulosPose.ts';

type P3 = [number, number, number];
const pt = (p: ArrayLike<number>, i: number): P3 => [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Roda as articulações `idx` de `ang` graus à volta do eixo `e` (unitário) que passa por `c` (Rodrigues). */
function rodar(p: Float32Array, idx: readonly number[], c: P3, e: P3, ang: number) {
  const t = (ang * Math.PI) / 180, co = Math.cos(t), si = Math.sin(t);
  for (const i of idx) {
    const v = sub(pt(p, i), c), k = dot(e, v), x = cross(e, v);
    for (let a = 0; a < 3; a++) p[3 * i + a] = c[a] + v[a] * co + x[a] * si + e[a] * k * (1 - co);
  }
}
/** Eixos do corpo: x = esquerda (bacia), y = tronco, z = frente. */
function eixos(p: Float32Array) {
  const y = norm(sub(pt(p, J.peito), pt(p, J.anca))), xh = norm(sub(pt(p, J.ancaE), pt(p, J.ancaD)));
  const z = norm(cross(xh, y)); return { x: cross(y, z), y, z };
}
/** Leva a medida ao alvo com rotações (método da secante: o sinal e a escala da rotação não precisam de se saber). */
function ajustar(p: Float32Array, medir: (a: AngulosPose) => number, alvo: number, aplicar: (ang: number) => void) {
  let m = medir(angulosPose(p)), d = alvo - m;
  if (Math.abs(d) < 0.5) return;
  let passo = d;
  for (let it = 0; it < 6; it++) {
    aplicar(passo);
    const m2 = medir(angulosPose(p)), d2 = alvo - m2;
    if (Math.abs(d2) < 0.5) return;
    const k = (m2 - m) / passo;
    if (!isFinite(k) || Math.abs(k) < 0.05) { aplicar(-passo); return; }
    m = m2; d = d2; passo = Math.max(-60, Math.min(60, d / k));
  }
}

// Listas de articulações (calculadas ao usar: animacoes.ts importa este módulo e define J).
const tronco = () => [J.peito, J.pescoco, J.cabeca, J.topo, J.ombroE, J.ombroD, J.cotoveloE, J.cotoveloD, J.maoE, J.maoD];
const perna = (s: 'E' | 'D') => [J[`joelho${s}`], J[`pe${s}`], J[`dedo${s}`]];
const braco = (s: 'E' | 'D') => [J[`cotovelo${s}`], J[`mao${s}`]];
type Lado = 'E' | 'D';

/** Alvos de uma pose (graus, convenções de angulosPose). `apoio`: pernas no chão (o joelho dobra-se baixando o corpo).
 *  `cabecaBaixa`: a cabeça inclina para a bola. */
export interface Alvo extends Partial<Omit<AngulosPose, 'pesOmbros' | 'abducaoE' | 'abducaoD'>> { apoio?: Lado[]; cabecaBaixa?: number;
  /** Mãos nas ancas (IK do braço: a mão na crista da anca, o cotovelo para fora e para trás). */ maosNasAncas?: boolean }

/** Leva a pose (in place) para os alvos. */
export function ajustarPose(p: Float32Array, a: Alvo) {
  const ap = new Set(a.apoio ?? []);
  // 1. Pernas de apoio: o corpo desce (ou sobe) com os pés fixos até o joelho médio chegar ao alvo.
  const apoios = (['E', 'D'] as const).filter((s) => ap.has(s) && a[`joelho${s}`] !== undefined);
  if (apoios.length) agachar(p, apoios, apoios.reduce((s, l) => s + a[`joelho${l}`]!, 0) / apoios.length);
  // 2. Tronco: flexão, inclinação lateral, rolamento (todo o corpo à volta do eixo longo) e torção dos ombros.
  if (a.rolamento !== undefined) {
    const todos = Array.from({ length: 19 }, (_, i) => i).filter((i) => i !== J.anca);
    ajustar(p, (m) => m.rolamento, a.rolamento, (g) => rodar(p, todos, pt(p, J.anca), eixos(p).y, g));
  }
  if (a.tronco !== undefined) ajustar(p, (m) => m.tronco, a.tronco, (g) => rodar(p, tronco(), pt(p, J.anca), eixos(p).x, g));
  if (a.troncoLado !== undefined) ajustar(p, (m) => m.troncoLado, a.troncoLado, (g) => rodar(p, tronco(), pt(p, J.anca), eixos(p).z, g));
  if (a.torcao !== undefined) ajustar(p, (m) => m.torcao, a.torcao, (g) => rodar(p, [J.ombroE, J.ombroD, J.cotoveloE, J.cotoveloD, J.maoE, J.maoD], pt(p, J.peito), eixos(p).y, g));
  if (a.cabecaBaixa) { const e = eixos(p); rodar(p, [J.cabeca, J.topo], pt(p, J.pescoco), e.x, a.cabecaBaixa); }
  if (a.maosNasAncas) for (const s of ['E', 'D'] as const) maoNaAnca(p, s);
  // 3. Braços: elevação do ombro e flexão do cotovelo.
  for (const s of ['E', 'D'] as const) {
    const O = J[`ombro${s}`], C = J[`cotovelo${s}`], M = J[`mao${s}`];
    const alvoO = a[`ombro${s}`], alvoC = a[`cotovelo${s}`];
    if (alvoO !== undefined) ajustar(p, (m) => m[`ombro${s}`], alvoO, (g) => {
      const e = eixos(p), bd = norm(sub(pt(p, C), pt(p, O)));
      let ax = cross([-e.y[0], -e.y[1], -e.y[2]], bd);
      if (Math.hypot(...ax) < 0.1) ax = s === 'E' ? [-e.z[0], -e.z[1], -e.z[2]] : e.z; // braço ao longo do corpo: abre para o lado
      rodar(p, braco(s), pt(p, O), norm(ax), g);
    });
    if (alvoC !== undefined) ajustar(p, (m) => m[`cotovelo${s}`], alvoC, (g) => {
      const e = eixos(p), bd = sub(pt(p, C), pt(p, O)), ante = sub(pt(p, M), pt(p, C));
      let ax = cross(bd, ante); if (Math.hypot(...ax) < 1e-3) ax = cross(bd, e.z);
      rodar(p, [M], pt(p, C), norm(ax), g);
    });
  }
  // 4. Pernas livres: anca, joelho e tornozelo.
  for (const s of ['E', 'D'] as const) {
    if (ap.has(s)) continue;
    const A = J[`anca${s}`], K = J[`joelho${s}`], P = J[`pe${s}`], D = J[`dedo${s}`];
    const alvoA = a[`anca${s}`], alvoK = a[`joelho${s}`], alvoT = a[`tornozelo${s}`];
    if (alvoA !== undefined) ajustar(p, (m) => m[`anca${s}`], alvoA, (g) => rodar(p, perna(s), pt(p, A), eixos(p).x, g));
    if (alvoK !== undefined) ajustar(p, (m) => m[`joelho${s}`], alvoK, (g) => {
      let ax = cross(sub(pt(p, K), pt(p, A)), sub(pt(p, P), pt(p, K))); if (Math.hypot(...ax) < 1e-3) ax = eixos(p).x;
      rodar(p, [P, D], pt(p, K), norm(ax), g);
    });
    if (alvoT !== undefined) ajustar(p, (m) => m[`tornozelo${s}`], alvoT, (g) => {
      let ax = cross(sub(pt(p, P), pt(p, K)), sub(pt(p, D), pt(p, P))); if (Math.hypot(...ax) < 1e-3) ax = eixos(p).x;
      rodar(p, [D], pt(p, P), norm(ax), g);
    });
  }
}

/** Põe a mão na crista da anca (7 cm para fora e 9 cm acima da articulação da anca), com o cotovelo para fora e um
 *  pouco para trás (IK de dois ossos, comprimentos do braço mantidos). */
function maoNaAnca(p: Float32Array, s: Lado) {
  const e = eixos(p), sx = s === 'E' ? 1 : -1, O = pt(p, J[`ombro${s}`]), C0 = pt(p, J[`cotovelo${s}`]), M0 = pt(p, J[`mao${s}`]);
  const L1 = Math.hypot(...sub(C0, O)), L2 = Math.hypot(...sub(M0, C0)), A = pt(p, J[`anca${s}`]);
  const T: P3 = [0, 1, 2].map((k) => A[k] + e.x[k] * sx * 0.07 + e.y[k] * 0.09 - e.z[k] * 0.01) as P3;
  const n0 = sub(T, O), d = Math.min(Math.hypot(...n0), (L1 + L2) * 0.999), n = norm(n0);
  const fora: P3 = [0, 1, 2].map((k) => e.x[k] * sx * 0.55 - e.z[k]) as P3;
  let b = sub(fora, n.map((v) => v * dot(fora, n)) as P3); b = norm(b);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  for (let k = 0; k < 3; k++) { p[3 * J[`cotovelo${s}`] + k] = O[k] + n[k] * a + b[k] * h; p[3 * J[`mao${s}`] + k] = O[k] + n[k] * d; }
}

/** Baixa (ou sobe) o corpo com os pés de apoio fixos até o joelho médio das pernas de apoio ser `alvo` graus. */
function agachar(p: Float32Array, apoios: readonly Lado[], alvo: number) {
  const orig = p.slice(), fixos = new Set<number>(apoios.flatMap((s) => [J[`pe${s}`], J[`dedo${s}`]]));
  const tentar = (dy: number) => {
    p.set(orig);
    for (let i = 0; i < 19; i++) if (!fixos.has(i)) p[3 * i + 1] -= dy;
    for (const s of apoios) {
      const A = pt(p, J[`anca${s}`]), Ko = pt(orig, J[`joelho${s}`]), Ao = pt(orig, J[`anca${s}`]), T = pt(p, J[`pe${s}`]);
      const L1 = Math.hypot(...sub(Ko, Ao)), L2 = Math.hypot(...sub(pt(orig, J[`pe${s}`]), Ko));
      const n0 = sub(T, A), d = Math.min(Math.hypot(...n0), (L1 + L2) * 0.9999), n = norm(n0);
      // Dobra para a frente do corpo (o joelho vai para a frente, como na pose original).
      const kk = sub(Ko, Ao); let b = sub(kk, n.map((v) => v * dot(kk, n)) as P3);
      if (Math.hypot(...b) < 1e-4) b = eixos(p).z;
      b = norm(b);
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      for (let k = 0; k < 3; k++) p[3 * J[`joelho${s}`] + k] = A[k] + n[k] * a + b[k] * h;
    }
    const m = angulosPose(p);
    return apoios.reduce((s, l) => s + m[`joelho${l}`], 0) / apoios.length;
  };
  // Bissecção em dy (m): o joelho dobra-se mais quanto mais o corpo desce.
  let lo = -0.2, hi = 0.45;
  for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; if (tentar(mid) < alvo) lo = mid; else hi = mid; }
  tentar((lo + hi) / 2);
}

// ---------------------------------------------------------------- alvos das poses de referência
/** Uma pose-alvo num clip: instante (s), meia-largura da janela (s) e os alvos. `toda`: o clip inteiro (pose de espera). */
export interface PoseClip { nome: string; clip: string; t: number; janela: number; toda?: boolean; alvo: Alvo }

/**
 * E1.6 e E1.7. Convenção do cotovelo: flexão (0 = esticado); "cotovelo 160 (quase esticado)" da tabela do remate é o
 * ângulo interno, flexão 20. A perna que remata é a direita nos clips do pacote; a que fica sobre a bola, a esquerda.
 */
export const POSES_ALVO: PoseClip[] = [
  // Pose 1 — pé sobre a bola, mãos nas ancas (stall_soccerball: a sola fica em cima da bola de 0,4 s a 2,6 s).
  { nome: 'pé sobre a bola', clip: 'stall_soccerball', t: 1.5, janela: 1.2, alvo: {
    tronco: 3, joelhoD: 8, apoio: ['D'], ancaE: 50, joelhoE: 70, tornozeloE: 20, maosNasAncas: true } },
  // Pose 2 — remate, no balanço (o pé direito no ponto mais atrás).
  { nome: 'remate (balanço)', clip: 'strike_foward_jog', t: 0.3, janela: 0.14, alvo: {
    tronco: 10, torcao: 20, joelhoE: 30, apoio: ['E'], ancaD: -20, joelhoD: 100, tornozeloD: 30, ombroE: 80, cotoveloE: 20, cotoveloD: 60, cabecaBaixa: 12 } },
  { nome: 'remate parado (balanço)', clip: 'kick_soccerball_2', t: 0.05, janela: 0.1, alvo: {
    tronco: 10, torcao: 20, joelhoE: 30, apoio: ['E'], ancaD: -20, joelhoD: 100, tornozeloD: 30, ombroE: 80, cotoveloE: 20, cotoveloD: 60, cabecaBaixa: 12 } },
  // GR — posição de espera (o clip todo).
  { nome: 'GR em espera', clip: 'goalkeeper_idle', t: 0, janela: 0, toda: true, alvo: {
    tronco: 25, joelhoE: 65, joelhoD: 65, apoio: ['E', 'D'], ombroE: 40, ombroD: 40, cotoveloE: 90, cotoveloD: 90 } },
  // GR — mergulho horizontal, no ponto mais alto do voo.
  { nome: 'GR mergulho', clip: 'goalkeeper_diving_save', t: 1.0, janela: 0.3, alvo: {
    rolamento: 78, ombroE: 170, ombroD: 170, cotoveloE: 10, cotoveloD: 10, joelhoE: 25, joelhoD: 25 } },
  // GR — defesa alta com uma mão (salto com a perna esquerda esticada e a direita dobrada).
  { nome: 'GR defesa alta', clip: 'goalkeeper_catch_3', t: 1.4, janela: 0.35, alvo: {
    ombroD: 175, cotoveloD: 5, ombroE: 100, troncoLado: -30, joelhoE: 5, joelhoD: 95 } },
];

/** Corrige os clips para as poses-alvo (uma vez, ao carregar). `fps`: imagens por segundo; `dados`: 19×3 por imagem. */
export function aplicarPosesAlvo(clips: Map<string, { n: number; dados: Float32Array }>, fps: number) {
  const q = new Float32Array(57);
  for (const pa of POSES_ALVO) {
    const c = clips.get(pa.clip); if (!c) continue;
    for (let i = 0; i < c.n; i++) {
      const t = i / fps, u = pa.toda ? 0 : Math.abs(t - pa.t) / pa.janela;
      if (u >= 1) continue;
      const w = pa.toda ? 1 : Math.cos((u * Math.PI) / 2) ** 2;
      const f = c.dados.subarray(57 * i, 57 * i + 57);
      q.set(f); ajustarPose(q, pa.alvo);
      for (let k = 0; k < 57; k++) f[k] += (q[k] - f[k]) * w;
    }
  }
}

/** Condução em corrida baixa (E1.6, pose 3), aplicada em tempo real a quem leva a bola: tronco 20 à frente, cotovelos
 *  90; a perna da frente sobe para anca 60 e joelho 80 e a de trás empurra (anca −15, joelho 50), com um peso que
 *  segue a fase da passada. `w`: intensidade (0–1). */
export function poseConducao(p: Float32Array, w: number) {
  if (w <= 0) return;
  const o = p.slice(), m = angulosPose(p), alvo: Alvo = { tronco: 20, cotoveloE: 90, cotoveloD: 90 };
  for (const s of ['E', 'D'] as const) {
    const a = m[`anca${s}`];
    if (a > 25) { const k = Math.min(1, (a - 25) / 20); alvo[`anca${s}`] = a + (60 - a) * k; alvo[`joelho${s}`] = m[`joelho${s}`] + (80 - m[`joelho${s}`]) * k; }
    else if (a < 0) { const k = Math.min(1, -a / 10); alvo[`anca${s}`] = a + (-15 - a) * k; alvo[`joelho${s}`] = m[`joelho${s}`] + (50 - m[`joelho${s}`]) * k; }
  }
  ajustarPose(p, alvo);
  for (let k = 0; k < 57; k++) p[k] = o[k] + (p[k] - o[k]) * w;
}
