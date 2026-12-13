// Corpo dos jogadores (Anexo E1): malha com esqueleto Mixamo → public/corpo/jogador.glb.
//  1. python3 -I scripts/corpo/esculpir.py /tmp/corpo.json 0.005 <pasta-com-scikit-image>   (corpo próprio, caminho B)
//     (ou extrair.py, que lê o X Bot.fbx do pacote — FBX 6.1 —, mas o X Bot é um manequim de segmentos rígidos)
//  2. numa pasta com `npm i meshoptimizer@0.22.0`:  node <repo>/scripts/corpo/converter-corpo.mjs /tmp/xbot.json <repo>/public/corpo/jogador.glb
// O que faz:
//  - esqueleto reduzido aos 22 ossos que o desenho põe (dedos → mão, pontas → osso de cima);
//  - as zonas do equipamento (camisola, calções, meias, cabelo, cara) não vão no ficheiro: o shader do jogo
//    calcula-as pela posição de ligação de cada ponto (src/ui/corpo3d.ts), com fronteiras nítidas em qualquer LOD;
//  - três níveis de detalhe (E1.3): LOD0 ≤ 8000, LOD1 ≤ 2500, LOD2 ≤ 700 triângulos.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/`);
const { MeshoptSimplifier } = require('meshoptimizer');
await MeshoptSimplifier.ready;

const [origem, destino] = process.argv.slice(2);
const d = JSON.parse(readFileSync(origem, 'utf8'));
const OSSOS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const info = new Map(d.ossos.map((o) => [o.nome, o]));
const idx = new Map(OSSOS.map((n, i) => [n, i]));
const reduzir = (n) => { let x = n; while (x && !idx.has(x)) x = info.get(x)?.pai; return idx.get(x) ?? 0; };
// Matrizes do mundo na pose de ligação (cm → m).
const mundo = OSSOS.map((n) => { const m = info.get(n).m.slice(); m[12] /= 100; m[13] /= 100; m[14] /= 100; return m; });

function inv(m) {
  const a = m, o = new Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5];
  const b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6], b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12];
  const b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det;
  o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det;
  o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det;
  o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det;
  o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
  return o;
}
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; }

// Junta as malhas, com pesos reduzidos aos 22 ossos (os 4 maiores, normalizados).
const V = []; // { p, n, uv, j[4], w[4] }
const T = [];
for (const m of d.malhas) {
  const base = V.length;
  for (let i = 0; i < m.pos.length / 3; i++) {
    const acc = new Map();
    for (const [o, w] of m.pesos[i]) { const k = reduzir(o); acc.set(k, (acc.get(k) ?? 0) + w); }
    const ws = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), s = ws.reduce((a, x) => a + x[1], 0) || 1;
    while (ws.length < 4) ws.push([0, 0]);
    V.push({ p: m.pos.slice(3 * i, 3 * i + 3), n: m.nor.slice(3 * i, 3 * i + 3), uv: m.uv.slice(2 * i, 2 * i + 2), j: ws.map((x) => x[0]), w: ws.map((x) => x[1] / s) });
  }
  for (const t of m.tri) T.push(base + t);
}
const novos = V, tri = T;
console.log('vértices', novos.length, 'triângulos', tri.length / 3);
const pos = new Float32Array(novos.flatMap((v) => v.p)), ind = new Uint32Array(tri);
const lods = [];
for (const alvo of [8000, 2500, 700]) {
  let erro = 0.002, r;
  for (;;) {
    [r] = MeshoptSimplifier.simplify(ind, pos, 3, alvo * 3, erro, []);
    if (r.length / 3 <= alvo || erro > 0.5) break;
    erro *= 1.6;
  }
  console.log('LOD', alvo, '→', r.length / 3, 'triângulos (erro', erro.toFixed(3), ')');
  lods.push(r);
}

// ---------------------------------------------------------------- GLB
const partes = []; let off = 0; const bufferViews = [], accessors = [];
function junta(arr, alvo) {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4;
  bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(alvo ? { target: alvo } : {}) });
  partes.push(b, Buffer.alloc(pad)); off += b.length + pad; return bufferViews.length - 1;
}
function acc(arr, tipo, comp, n, extra = {}) { accessors.push({ bufferView: junta(arr, extra.target), componentType: comp, count: n, type: tipo, ...extra.a }); return accessors.length - 1; }
const meshes = [];
for (const [li, r] of lods.entries()) {
  // Só os vértices usados por este nível.
  const mapa = new Map(), usados = [];
  const idx2 = new Uint16Array(r.length);
  for (let i = 0; i < r.length; i++) { let k = mapa.get(r[i]); if (k === undefined) { k = usados.length; mapa.set(r[i], k); usados.push(novos[r[i]]); } idx2[i] = k; }
  const n = usados.length;
  const P3 = new Float32Array(usados.flatMap((v) => v.p)), N3 = new Float32Array(usados.flatMap((v) => { const l = Math.hypot(...v.n) || 1; return v.n.map((x) => x / l); }));
  const UV = new Float32Array(usados.flatMap((v) => v.uv)), J4 = new Uint8Array(usados.flatMap((v) => v.j)), W4 = new Float32Array(usados.flatMap((v) => v.w));
  const mn = [0, 1, 2].map((k) => Math.min(...usados.map((v) => v.p[k]))), mx = [0, 1, 2].map((k) => Math.max(...usados.map((v) => v.p[k])));
  const ARR = 34962, EL = 34963;
  const at = {
    POSITION: acc(P3, 'VEC3', 5126, n, { target: ARR, a: { min: mn, max: mx } }),
    NORMAL: acc(N3, 'VEC3', 5126, n, { target: ARR }),
    TEXCOORD_0: acc(UV, 'VEC2', 5126, n, { target: ARR }),
    JOINTS_0: acc(J4, 'VEC4', 5121, n, { target: ARR }),
    WEIGHTS_0: acc(W4, 'VEC4', 5126, n, { target: ARR }),
  };
  meshes.push({ name: `LOD${li}`, primitives: [{ attributes: at, indices: acc(idx2, 'SCALAR', 5123, idx2.length, { target: EL }), mode: 4 }] });
  console.log(`LOD${li}: ${n} vértices, ${idx2.length / 3} triângulos`);
}
const ibm = new Float32Array(mundo.flatMap((m) => inv(m)));
const ibmAcc = acc(ibm, 'MAT4', 5126, OSSOS.length);
// Nós: os 22 ossos (matriz local = inversa do pai × mundo) e um nó por LOD com a pele.
const nodes = OSSOS.map((n, i) => {
  const pai = info.get(n).pai, pi = idx.get(pai);
  const local = pi === undefined ? mundo[i] : mul(inv(mundo[pi]), mundo[i]);
  return { name: n, matrix: local.map((x) => +x.toFixed(6)), children: OSSOS.map((c, k) => (info.get(c).pai === n ? k : -1)).filter((k) => k >= 0) };
});
for (const nd of nodes) if (!nd.children.length) delete nd.children;
const raiz = nodes.length; nodes.push({ name: 'Jogador', children: [0] });
const skin = { joints: OSSOS.map((_, i) => i), inverseBindMatrices: ibmAcc, skeleton: 0 };
for (let li = 0; li < meshes.length; li++) { nodes.push({ name: `LOD${li}`, mesh: li, skin: 0 }); nodes[raiz].children.push(nodes.length - 1); }
const bin = Buffer.concat(partes);
const gltf = { asset: { version: '2.0', generator: 'FutCEO converter-corpo' }, scene: 0, scenes: [{ nodes: [raiz] }], nodes, meshes, skins: [skin], accessors, bufferViews, buffers: [{ byteLength: bin.length }] };
let js = Buffer.from(JSON.stringify(gltf)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const c0 = Buffer.alloc(8); c0.writeUInt32LE(js.length, 0); c0.writeUInt32LE(0x4e4f534a, 4);
const c1 = Buffer.alloc(8); c1.writeUInt32LE(bin.length, 0); c1.writeUInt32LE(0x004e4942, 4);
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, Buffer.concat([head, c0, js, c1, bin]));
console.log('ok', destino, ((12 + 16 + js.length + bin.length) / 1024).toFixed(0), 'KB');
