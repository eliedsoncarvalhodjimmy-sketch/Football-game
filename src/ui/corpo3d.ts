// Corpos dos jogadores em WebGL (Anexo E1): malha com pele e esqueleto Mixamo (public/corpo/jogador.glb, feita por
// scripts/corpo/esculpir.py + converter-corpo.mjs), três níveis de detalhe (E1.3), e o equipamento pintado no shader
// pela posição de ligação de cada ponto (camisola com gola em V e número nas costas, calções, meias com riscas,
// chuteiras; manga comprida e luvas no GR; cabelo pelo tipo; olhos, sobrancelhas e boca — rosto realista simplificado
// no campo, E1.8). Os ossos orientam-se a partir das 19 articulações que o Campo3D já calcula (animações, fintas,
// inclinação), por isso o resto do desenho (contacto pé–bola, fintas) continua a valer.
//
// Só desenha os jogadores, a bola e os postes, num canvas WebGL fora do ecrã que o Campo3D copia para o seu canvas 2D
// no ponto certo da ordem de desenho (o relvado, as bancadas e a rede continuam em 2D; os nomes ficam por cima).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonarEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { J } from './animacoes.ts';

const PW = 105, GH = 3.66, GBAR = 2.44;
export interface ModeloCorpo { cena: THREE.Object3D }

/** Lê o corpo (GLB). Sem ficheiro, sem WebGL ou com erro: null (fica o boneco em Canvas 2D). */
export async function carregarCorpo(baseUrl = ''): Promise<ModeloCorpo | null> {
  try {
    const g = await new GLTFLoader().loadAsync(`${baseUrl}corpo/jogador.glb`);
    return { cena: g.scene };
  } catch { return null; }
}

/** Câmara do Campo3D: posição, eixos (direita, cima, frente) e distância focal em píxeis. */
export interface CamaraCampo { px: number; py: number; pz: number; fx: number; fy: number; fz: number; ux: number; uy: number; uz: number; F: number }
export interface DadosJogador3D {
  x: number; y: number; fx: number; fy: number; salto: number; S: number;
  /** 19 articulações (x esquerda, y cima, z frente; m), como em animacoes.ts. */
  pose: Float32Array;
  camisola: string; calcoes: string; meias: string; gr: boolean; numero: number;
  pele?: string; cabelo?: string | null; tipoCabelo?: string;
}

// ---------------------------------------------------------------- shader do equipamento
const TIPOS = ['careca', 'rapado', 'curto', 'volumoso', 'rastas', 'comprido', 'moicano'];
const GLSL_ZONAS = /* glsl */ `
uniform vec3 uCam, uCamEsc, uCal, uMeia, uPele, uCab, uDet, uLuva, uNumCor;
uniform float uGR, uTipo, uNum;
uniform sampler2D uDigitos;
varying vec3 vB;
// 1 onde há cabelo (posição de ligação: cabeça a partir de 1,57 m; de frente para +z).
float cabelo(vec3 p) {
  if (uTipo < 0.5 || p.y < 1.50) return 0.0;
  float ax = abs(p.x), t = clamp((0.055 - p.z) / 0.13, 0.0, 1.0);
  float nuca = uTipo > 4.5 && uTipo < 5.5 ? 1.50 : uTipo > 3.5 && uTipo < 4.5 ? 1.53 : 1.625;
  float hl = mix(1.722, nuca, t) - 0.03 * smoothstep(0.045, 0.075, ax) * (1.0 - 0.6 * t);
  if (ax > 0.066 && p.y < 1.70 && abs(p.z + 0.004) < 0.032 && uTipo < 4.5) return 0.0; // orelha
  if (uTipo > 5.5 && ax > 0.024) return p.y > hl ? 0.35 : 0.0;                         // moicano: lados rapados
  return p.y > hl ? 1.0 : 0.0;
}
float digito(float d, vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture2D(uDigitos, vec2((d + uv.x) / 10.0, 1.0 - uv.y)).a;
}
vec3 corZona(vec3 p) {
  float ax = abs(p.x), y = p.y;
  // cabeça e pescoço
  if (y > 1.43 && ax < 0.14) {
    // Gola à volta do pescoço (em V à frente): a camisola cobre os ombros e o trapézio.
    // A linha da gola sobe do pescoço para os ombros (cobre o trapézio) e faz um V à frente.
    float rad = length(vec2(p.x, p.z + 0.03));
    float gola = 1.445 + 0.13 * smoothstep(0.07, 0.10, rad) - (p.z > 0.0 ? 0.05 * max(0.0, 1.0 - ax / 0.055) : 0.0);
    if (y < gola) return uCam;
    if (y < gola + 0.012) return uDet;
    float c = cabelo(p);
    if (c > 0.5 && !(uTipo > 0.5 && uTipo < 1.5)) return uCab * (uTipo > 3.5 && uTipo < 4.5 ? 0.85 + 0.25 * step(0.5, fract(p.x * 90.0)) : 1.0);
    if (c > 0.0) return mix(uPele, uCab, 0.55);
    vec3 pele = uPele;
    if (p.z > 0.05 && y > 1.59 && y < 1.71 && ax < 0.06) {
      float e = length(vec2((ax - 0.030) / 0.011, (y - 1.675) / 0.0048));
      if (e < 1.0) return mix(vec3(0.75, 0.72, 0.68), vec3(0.08, 0.05, 0.04), step(e, 0.72));
      if (y > 1.687 && y < 1.695 - (ax - 0.03) * 0.1 && ax > 0.013 && ax < 0.05) return uTipo > 0.5 ? uCab * 0.8 : pele * 0.55;
      if (abs(y - 1.614) < 0.0045 && ax < 0.021) return pele * vec3(0.78, 0.55, 0.52);
    }
    return pele;
  }
  // braços (pose em T: |x| > 0,2 acima do peito)
  if (ax > 0.2 && y > 1.34) {
    if (ax < 0.315) return uCam;
    if (ax < 0.33) return uGR > 0.5 ? uCam : uDet;
    if (ax < 0.722) return uGR > 0.5 ? uCam : uPele;
    return uGR > 0.5 ? uLuva : uPele;
  }
  // tronco: camisola com número nas costas
  if (y > 0.995) {
    if (p.z < -0.03 && ax < 0.12 && y > 1.15 && y < 1.37 && uNum > 0.0) {
      float n = uNum, a = floor(n / 10.0), b = mod(n, 10.0);
      vec2 uv = vec2(0.0, (y - 1.16) / 0.2);
      float m = 0.0;
      if (a > 0.0) { m = max(digito(a, vec2((0.098 - p.x) / 0.09, uv.y)), digito(b, vec2((0.0 - p.x) / 0.09, uv.y))); }
      else m = digito(b, vec2((0.045 - p.x) / 0.09, uv.y));
      if (m > 0.5) return uNumCor;
    }
    return uCam;
  }
  if (y > 0.615) return y > 0.975 ? uCal * 0.85 : uCal;   // calções (cós mais escuro)
  if (y > 0.468) return uPele;                              // joelho
  if (y > 0.098 + 0.03 * clamp(-p.z / 0.06, 0.0, 1.0)) {   // meias com duas riscas
    if ((y > 0.435 && y < 0.447) || (y > 0.418 && y < 0.426)) return uDet;
    return uGR > 0.5 ? uCamEsc : uMeia;
  }
  return vec3(0.05);                                        // chuteiras
}`;

function materialJogador() {
  const U = {
    uCam: { value: new THREE.Color() }, uCamEsc: { value: new THREE.Color() }, uCal: { value: new THREE.Color() }, uMeia: { value: new THREE.Color() },
    uPele: { value: new THREE.Color() }, uCab: { value: new THREE.Color() }, uDet: { value: new THREE.Color() }, uLuva: { value: new THREE.Color('#f2f2ea') },
    uNumCor: { value: new THREE.Color('#fff') }, uGR: { value: 0 }, uTipo: { value: 2 }, uNum: { value: 0 }, uVol: { value: 0.006 },
    uDigitos: { value: texturaDigitos() },
  };
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vB;\nuniform float uVol, uTipo;\n' + GLSL_CABELO_V)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;\ntransformed += normal * uVol * cabeloV(position);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL_ZONAS)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( corZona(vB), opacity );');
  };
  m.customProgramCacheKey = () => 'jogador-futceo';
  return { m, U };
}
const GLSL_CABELO_V = /* glsl */ `
float cabeloV(vec3 p) {
  if (uTipo < 1.5 || p.y < 1.50) return 0.0;
  float ax = abs(p.x), t = clamp((0.055 - p.z) / 0.13, 0.0, 1.0);
  float nuca = uTipo > 4.5 && uTipo < 5.5 ? 1.50 : uTipo > 3.5 && uTipo < 4.5 ? 1.53 : 1.625;
  float hl = mix(1.722, nuca, t) - 0.03 * smoothstep(0.045, 0.075, ax) * (1.0 - 0.6 * t);
  if (uTipo > 5.5 && ax > 0.024) return 0.0;
  return smoothstep(hl - 0.004, hl + 0.012, p.y) * (0.6 + 0.4 * smoothstep(1.66, 1.78, p.y));
}`;

let digitos: THREE.Texture | null = null;
/** Algarismos 0–9 numa linha (para o número nas costas). */
function texturaDigitos() {
  if (digitos) return digitos;
  const c = document.createElement('canvas'); c.width = 640; c.height = 96;
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.font = '800 88px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 10; i++) g.fillText(String(i), i * 64 + 32, 50);
  digitos = new THREE.CanvasTexture(c); digitos.flipY = false;
  return digitos;
}

// ---------------------------------------------------------------- pose: 19 articulações → rotações dos ossos
const v3 = () => new THREE.Vector3();
const _x = v3(), _y = v3(), _z = v3(), _a = v3(), _b = v3(), _m = new THREE.Matrix4();
/** Rotação do referencial com x ao longo de `x` e z o mais perto possível de `zDica`. */
function referencial(x: THREE.Vector3, zDica: THREE.Vector3, out: THREE.Quaternion) {
  _x.copy(x).normalize(); _y.crossVectors(zDica, _x);
  if (_y.lengthSq() < 1e-8) _y.set(0, 1, 0).cross(_x);
  _y.normalize(); _z.crossVectors(_x, _y);
  _m.makeBasis(_x, _y, _z); return out.setFromRotationMatrix(_m);
}
/** Componente de v perpendicular a d (d unitário). */
function perp(v: THREE.Vector3, d: THREE.Vector3, out: THREE.Vector3) { return out.copy(v).addScaledVector(d, -v.dot(d)); }

type Lado = 'Left' | 'Right';
/** Referência das rotações: as 19 articulações do X Bot em T (o esqueleto onde as animações foram gravadas). Com a
 *  referência do próprio corpo, as pequenas diferenças de direcção (cabeça, pés) somavam-se à pose da animação. */
export const LIGACAO_XBOT = (() => {
  const lig = new Float32Array(19 * 3), set = (i: number, x: number, y: number, z: number) => lig.set([x, y, z], 3 * i);
  set(J.anca, 0, 1.043, 0.016); set(J.peito, 0, 1.336, -0.012); set(J.pescoco, 0, 1.503, -0.032); set(J.cabeca, 0, 1.599, -0.015); set(J.topo, 0, 1.82, 0.06);
  for (const s of [1, -1]) {
    const E = s > 0;
    set(E ? J.ombroE : J.ombroD, 0.152 * s, 1.441, -0.055); set(E ? J.cotoveloE : J.cotoveloD, 0.43 * s, 1.441, -0.055); set(E ? J.maoE : J.maoD, 0.713 * s, 1.441, -0.055);
    set(E ? J.ancaE : J.ancaD, 0.082 * s, 0.975, 0); set(E ? J.joelhoE : J.joelhoD, 0.082 * s, 0.532, 0.003); set(E ? J.peE : J.peD, 0.082 * s, 0.087, -0.027); set(E ? J.dedoE : J.dedoD, 0.082 * s, 0, 0.08);
  }
  return lig;
})();
export const OSSOS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'] as const;
export type Osso = (typeof OSSOS)[number];

/** Rotações (no referencial do jogador) de cada osso para uma pose de 19 articulações. Os ossos estão com rotação
 *  nula na pose de ligação, por isso a rotação no mundo é a do referencial alvo vezes a inversa do de ligação. */
export class Solucionador {
  private lig = new Map<Osso, THREE.Quaternion>();
  constructor(ligacao: Float32Array) { this.resolver(ligacao, this.lig, true); }
  resolver(p: Float32Array, out: Map<Osso, THREE.Quaternion>, ligacao = false) {
    const P = (i: number, o: THREE.Vector3) => o.set(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
    const q = (n: Osso) => { let r = out.get(n); if (!r) { r = new THREE.Quaternion(); out.set(n, r); } return r; };
    const A = v3(), B = v3(), C = v3(), D = v3(), fwdBacia = v3(), fwdPeito = v3();
    // Bacia: eixo das ancas e direcção da coluna.
    P(J.ancaE, A).sub(P(J.ancaD, B)); P(J.peito, C).sub(P(J.anca, D));
    const qB = q('Hips'); referencial(A, _a.crossVectors(A, C), qB);
    fwdBacia.set(0, 0, 1).applyQuaternion(qB);
    // Peito: eixo dos ombros e direcção do pescoço.
    P(J.ombroE, A).sub(P(J.ombroD, B)); P(J.pescoco, C).sub(P(J.peito, D));
    const qP = q('Spine2'); referencial(A, _a.crossVectors(A, C), qP);
    fwdPeito.set(0, 0, 1).applyQuaternion(qP);
    q('Spine').copy(qB).slerp(qP, 1 / 3); q('Spine1').copy(qB).slerp(qP, 2 / 3);
    // Pescoço e cabeça: x do osso = esquerda do peito; o "comprimento" (y de ligação) segue a articulação.
    const esqP = v3().set(1, 0, 0).applyQuaternion(qP);
    for (const [n, a, b] of [['Neck', J.pescoco, J.cabeca], ['Head', J.cabeca, J.topo]] as [Osso, number, number][]) {
      P(b, C).sub(P(a, D)).normalize();
      perp(esqP, C, A); referencial(A, _b.crossVectors(A, C), q(n));
    }
    for (const s of ['Left', 'Right'] as Lado[]) {
      const E = s === 'Left';
      q(`${s}Shoulder` as Osso).copy(qP);
      // Braço: x ao longo do braço (para fora), z para onde o cotovelo dobra (antebraço), com um pouco da frente do peito.
      const [o, c, m] = E ? [J.ombroE, J.cotoveloE, J.maoE] : [J.ombroD, J.cotoveloD, J.maoD];
      const braco = P(c, A).sub(P(o, B)).normalize(), ante = P(m, C).sub(P(c, D)).normalize();
      if (!E) braco.negate(), ante.negate();
      const zb = perp(ante, braco, v3()).addScaledVector(perp(fwdPeito, braco, _a), 0.3);
      const qBr = q(`${s}Arm` as Osso); referencial(braco, zb, qBr);
      const yBr = v3().set(0, 1, 0).applyQuaternion(qBr);
      const qAb = q(`${s}ForeArm` as Osso); referencial(ante, _b.crossVectors(ante, yBr), qAb);
      q(`${s}Hand` as Osso).copy(qAb);
      // Perna: x para baixo ao longo da coxa, z para a frente do joelho (contrário à canela dobrada).
      const [a, j, pe, de] = E ? [J.ancaE, J.joelhoE, J.peE, J.dedoE] : [J.ancaD, J.joelhoD, J.peD, J.dedoD];
      const coxa = P(j, A).sub(P(a, B)).normalize(), canela = P(pe, C).sub(P(j, D)).normalize();
      const zc = perp(canela, coxa, v3()).negate().addScaledVector(perp(fwdBacia, coxa, _a), 0.3);
      const qCx = q(`${s}UpLeg` as Osso); referencial(coxa, zc, qCx);
      const yCx = v3().set(0, 1, 0).applyQuaternion(qCx);
      const qCn = q(`${s}Leg` as Osso); referencial(canela, _b.crossVectors(canela, yCx), qCn);
      const yCn = v3().set(0, 1, 0).applyQuaternion(qCn);
      const pd = P(de, A).sub(P(pe, B)).normalize();
      const qPe = q(`${s}Foot` as Osso); referencial(pd, _b.crossVectors(pd, yCn), qPe);
      q(`${s}ToeBase` as Osso).copy(qPe);
    }
    if (!ligacao) {
      for (const [n, r] of out) r.multiply(this.inv(n));
      // Clavícula: acompanha 30% do braço (sem isto a pele dobrava no topo do ombro ao baixar o braço da pose em T).
      for (const s of ['Left', 'Right'] as Lado[]) q(`${s}Shoulder` as Osso).slerp(q(`${s}Arm` as Osso), 0.3);
    }
  }
  private invs = new Map<Osso, THREE.Quaternion>();
  private inv(n: Osso) { let r = this.invs.get(n); if (!r) { r = this.lig.get(n)!.clone().invert(); this.invs.set(n, r); } return r; }
}

// ---------------------------------------------------------------- camada WebGL
interface Instancia { raiz: THREE.Group; ossos: Map<Osso, THREE.Bone>; lods: THREE.SkinnedMesh[]; U: ReturnType<typeof materialJogador>['U']; sombra: THREE.Mesh; usado: boolean; chave: string }

export class CamadaGL {
  readonly canvas: HTMLCanvasElement;
  private r: THREE.WebGLRenderer;
  private cena = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
  private jog = new Map<string, Instancia>();
  private sol: Solucionador;
  private ligacao: Float32Array;
  private quats = new Map<Osso, THREE.Quaternion>();
  private bola: THREE.Mesh;
  private sombraTex: THREE.Texture;
  /** Altura da anca na pose de ligação (o boneco é posto com a anca na altura da animação). */
  constructor(private modelo: ModeloCorpo) {
    this.canvas = document.createElement('canvas');
    this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: false });
    this.r.setClearColor(0x000000, 0);
    this.cam.up.set(0, 0, 1);
    this.cena.add(new THREE.HemisphereLight('#ffffff', '#4a6a3a', 1.5));
    const sol = new THREE.DirectionalLight('#fff6e8', 1.9); sol.position.set(30, -20, 60); this.cena.add(sol);
    const lig = LIGACAO_XBOT;
    this.ligacao = lig; this.sol = new Solucionador(lig);
    // Bola: esfera com as 12 manchas (cores por vértice).
    const gb = new THREE.SphereGeometry(1, 28, 20), cores: number[] = [], pos = gb.getAttribute('position');
    const f = (1 + Math.sqrt(5)) / 2, ic: THREE.Vector3[] = [];
    for (const a of [-1, 1]) for (const b of [-f, f]) ic.push(v3().set(0, a, b).normalize(), v3().set(a, b, 0).normalize(), v3().set(b, 0, a).normalize());
    for (let i = 0; i < pos.count; i++) { _a.fromBufferAttribute(pos, i); const m = Math.max(...ic.map((c) => c.dot(_a))); const k = m > 0.935 ? 0.1 : 0.95; cores.push(k, k, k); }
    gb.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    this.bola = new THREE.Mesh(gb, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.bola.matrixAutoUpdate = false; this.cena.add(this.bola);
    // Sombra de contacto (mancha escura suave) para os jogadores.
    const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sg = sc.getContext('2d')!;
    const rg = sg.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(0,0,0,.42)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 64, 64);
    this.sombraTex = new THREE.CanvasTexture(sc);
    // Postes e barras (12 cm).
    const mp = new THREE.MeshLambertMaterial({ color: '#f4f6f0' });
    for (const gx of [0, PW]) {
      for (const y of [34 - GH, 34 + GH]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, GBAR + 0.06, 12), mp); c.rotation.x = Math.PI / 2; c.position.set(gx, y, (GBAR + 0.06) / 2); this.cena.add(c); }
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2 * GH + 0.12, 12), mp); b.position.set(gx, 34, GBAR); this.cena.add(b);
    }
  }

  tamanho(W: number, H: number) {
    if (this.canvas.width !== W || this.canvas.height !== H) { this.r.setSize(W, H, false); this.cam.aspect = W / H; }
  }
  camara(C: CamaraCampo, H: number) {
    this.cam.position.set(C.px, C.py, C.pz);
    this.cam.up.set(C.ux, C.uy, C.uz);
    this.cam.lookAt(C.px + C.fx, C.py + C.fy, C.pz + C.fz);
    this.cam.fov = (2 * Math.atan(H / 2 / C.F) * 180) / Math.PI;
    this.cam.updateProjectionMatrix();
  }

  private instancia(id: string): Instancia {
    let it = this.jog.get(id);
    if (it) return it;
    const raiz = clonarEsqueleto(this.modelo.cena) as THREE.Group;
    const { m, U } = materialJogador();
    const ossos = new Map<Osso, THREE.Bone>(), lods: THREE.SkinnedMesh[] = [];
    raiz.traverse((o) => {
      if ((o as THREE.Bone).isBone && (OSSOS as readonly string[]).includes(o.name)) ossos.set(o.name as Osso, o as THREE.Bone);
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) { const s = o as THREE.SkinnedMesh; s.material = m; s.frustumCulled = false; lods[Number(s.name.replace(/\D/g, ''))] = s; }
    });
    raiz.matrixAutoUpdate = false;
    const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.sombraTex, transparent: true, depthWrite: false }));
    sombra.matrixAutoUpdate = false; sombra.renderOrder = -1;
    this.cena.add(raiz, sombra);
    it = { raiz, ossos, lods, U, sombra, usado: true, chave: '' };
    this.jog.set(id, it);
    return it;
  }

  /** Põe um jogador na pose do quadro. `pxPorM`: píxeis por metro no sítio dele (para o nível de detalhe). */
  jogador(id: string, d: DadosJogador3D, pxPorM: number) {
    const it = this.instancia(id); it.usado = true; it.raiz.visible = true; it.sombra.visible = true;
    // Equipamento (só quando muda).
    const chave = `${d.camisola}|${d.calcoes}|${d.meias}|${d.gr}|${d.numero}|${d.pele}|${d.cabelo}|${d.tipoCabelo}`;
    if (chave !== it.chave) {
      it.chave = chave; const U = it.U;
      U.uCam.value.set(d.camisola); U.uCamEsc.value.set(d.meias); U.uCal.value.set(d.calcoes); U.uMeia.value.set(d.camisola);
      U.uPele.value.set(d.pele ?? '#c8956e'); U.uCab.value.set(d.cabelo ?? '#2a1d14');
      // Bordos (gola, mangas, riscas das meias): a cor dos calções, ou branco se for igual à camisola.
      U.uDet.value.set(d.calcoes.toLowerCase() === d.camisola.toLowerCase() ? '#ffffff' : d.calcoes);
      const l = U.uCam.value.getHSL({ h: 0, s: 0, l: 0 }).l; U.uNumCor.value.set(l > 0.6 ? '#151515' : '#ffffff');
      U.uGR.value = d.gr ? 1 : 0; U.uNum.value = d.numero;
      // Sem aparência: cabelo curto escuro; cabelo null: careca.
      const t = d.cabelo === null ? 0 : Math.max(0, TIPOS.indexOf(d.tipoCabelo ?? 'curto'));
      U.uTipo.value = t; U.uVol.value = [0, 0, 0.006, 0.026, 0.02, 0.012, 0.02][t] ?? 0.006;
    }
    // Pose.
    this.sol.resolver(d.pose, this.quats);
    const qPai = new Map<string, THREE.Quaternion>();
    for (const n of OSSOS) {
      const b = it.ossos.get(n); if (!b) continue;
      const qm = this.quats.get(n)!, pai = b.parent && qPai.get(b.parent.name);
      b.quaternion.copy(pai ? _q.copy(pai).invert().multiply(qm) : qm);
      qPai.set(n, qm);
    }
    const h = it.ossos.get('Hips')!; h.position.set(d.pose[3 * J.anca], d.pose[3 * J.anca + 1], d.pose[3 * J.anca + 2]);
    // Referencial do jogador no campo: x do modelo = esquerda (−fy, fx), y = cima, z = frente (fx, fy); escala S.
    const S = d.S;
    it.raiz.matrix.set(-d.fy * S, 0, d.fx * S, d.x, d.fx * S, 0, d.fy * S, d.y, 0, S, 0, d.salto * S, 0, 0, 0, 1);
    it.raiz.matrixWorldNeedsUpdate = true;
    // Nível de detalhe pela altura no ecrã (E1.3).
    const alt = 1.8 * S * pxPorM, lod = alt > 140 ? 0 : alt > 45 ? 1 : 2;
    it.lods.forEach((m, i) => { m.visible = i === lod; });
    const ax = d.x + (d.fx * d.pose[3 * J.anca + 2] - d.fy * d.pose[3 * J.anca]) * S, ay = d.y + (d.fy * d.pose[3 * J.anca + 2] + d.fx * d.pose[3 * J.anca]) * S;
    const es = 1 / (1 + d.salto * 0.6), r = 1.1 * S * es;
    it.sombra.matrix.makeScale(r, r * 0.8, 1).setPosition(ax, ay, 0.01);
  }

  /** Bola: centro, raio desenhado e orientação (matriz 3×3 por linhas, no referencial do campo). */
  bolaEm(x: number, y: number, z: number, r: number, R: number[]) {
    this.bola.matrix.set(R[0] * r, R[1] * r, R[2] * r, x, R[3] * r, R[4] * r, R[5] * r, y, R[6] * r, R[7] * r, R[8] * r, z, 0, 0, 0, 1);
    this.bola.matrixWorldNeedsUpdate = true;
  }

  /** Desenha e devolve o canvas (os jogadores que não apareceram neste quadro ficam escondidos). */
  render(): HTMLCanvasElement {
    for (const it of this.jog.values()) { if (!it.usado) { it.raiz.visible = false; it.sombra.visible = false; } it.usado = false; }
    this.r.render(this.cena, this.cam);
    return this.canvas;
  }

  /** Posição de um osso no campo (para os testes e para o contacto com a bola). */
  osso(id: string, n: Osso) { const it = this.jog.get(id); if (!it) return null; it.raiz.updateMatrixWorld(true); return it.ossos.get(n)?.getWorldPosition(v3()) ?? null; }
  get poseLigacao() { return this.ligacao; }
}
const _q = new THREE.Quaternion();

/** Carrega o corpo e cria a camada WebGL; null se faltar o ficheiro ou o WebGL (fica o desenho em Canvas 2D). */
export async function criarCamada(baseUrl = ''): Promise<CamadaGL | null> {
  const m = await carregarCorpo(baseUrl);
  if (!m) return null;
  try { return new CamadaGL(m); } catch { return null; }
}
