// Corpo dos jogadores (Anexo E1): o ficheiro (níveis de detalhe, esqueleto, proporções E1.4) e o solucionador que
// orienta os ossos a partir das 19 articulações das animações.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Solucionador, LIGACAO_XBOT, OSSOS, assentarPes, baseDoPe, type Osso } from '../src/ui/corpo3d.ts';
import { J } from '../src/ui/animacoes.ts';

interface No { name: string; matrix?: number[]; children?: number[]; mesh?: number }
const glb = readFileSync('public/corpo/jogador.glb');
const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as {
  nodes: No[]; meshes: { name: string; primitives: { indices: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[]; skins: { joints: number[] }[];
};

describe('corpo dos jogadores — ficheiro (E1.3, E1.4)', () => {
  it('três níveis de detalhe dentro do orçamento: 8000, 2500 e 700 triângulos', () => {
    const tri = gltf.meshes.map((m) => gltf.accessors[m.primitives[0].indices].count / 3);
    expect(tri).toHaveLength(3);
    expect(tri[0]).toBeLessThanOrEqual(8000); expect(tri[1]).toBeLessThanOrEqual(2500); expect(tri[2]).toBeLessThanOrEqual(700);
    expect(tri[2]).toBeGreaterThan(300); // ainda é um corpo
  });
  it('esqueleto Mixamo com os 22 ossos que o desenho põe', () => {
    const nomes = gltf.skins[0].joints.map((i) => gltf.nodes[i].name);
    expect(nomes).toEqual([...OSSOS]);
  });
  it('proporções da tabela E1.4 (H = 1,80 m) dentro de ±3%', () => {
    // Posições no mundo: as matrizes locais só têm translação (ossos sem rotação na pose de ligação).
    const pai = new Map<number, number>(); gltf.nodes.forEach((n, i) => n.children?.forEach((c) => pai.set(c, i)));
    const mundo = (i: number): number[] => { const m = gltf.nodes[i].matrix ?? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; const p = pai.get(i); const b = p === undefined ? [0, 0, 0] : mundo(p); return [b[0] + m[12], b[1] + m[13], b[2] + m[14]]; };
    const pos = (n: string) => mundo(gltf.nodes.findIndex((x) => x.name === n));
    const d = (a: string, b: string) => Math.hypot(...pos(a).map((v, k) => v - pos(b)[k]));
    const perto = (v: number, alvo: number) => expect(Math.abs(v / alvo - 1)).toBeLessThan(0.03);
    perto(d('LeftUpLeg', 'LeftLeg'), 0.44);      // coxa
    perto(d('LeftLeg', 'LeftFoot'), 0.44);       // canela
    perto(d('LeftArm', 'LeftForeArm'), 0.31);    // braço
    perto(d('LeftForeArm', 'LeftHand'), 0.26);   // antebraço
    // Altura (topo da cabeça) e comprimento do pé (vértices do pé esquerdo junto ao chão), pela malha.
    const ac = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION] as { count: number; max?: number[]; bufferView: number };
    perto(ac.max![1], 1.80);
    const bv = (gltf as unknown as { bufferViews: { byteOffset: number }[] }).bufferViews[ac.bufferView];
    const bin = 20 + glb.readUInt32LE(12) + 8, P = new Float32Array(glb.buffer.slice(glb.byteOffset + bin + bv.byteOffset, glb.byteOffset + bin + bv.byteOffset + ac.count * 12));
    let z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < ac.count; i++) if (P[3 * i + 1] < 0.05 && P[3 * i] > 0) { z0 = Math.min(z0, P[3 * i + 2]); z1 = Math.max(z1, P[3 * i + 2]); }
    perto(z1 - z0, 0.27);
  });
});

describe('corpo dos jogadores — ossos a partir das articulações', () => {
  const sol = new Solucionador(LIGACAO_XBOT);
  const resolver = (p: Float32Array) => { const m = new Map<Osso, THREE.Quaternion>(); sol.resolver(p, m); return m; };
  const ang = (q: THREE.Quaternion, r: THREE.Quaternion) => q.angleTo(r);

  it('na pose de referência todos os ossos ficam sem rotação', () => {
    const m = resolver(LIGACAO_XBOT.slice());
    for (const n of OSSOS) expect(ang(m.get(n)!, new THREE.Quaternion())).toBeLessThan(1e-3);
  });
  it('a pose inteira rodada: todos os ossos rodam o mesmo', () => {
    const r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.1), p = LIGACAO_XBOT.slice(), v = new THREE.Vector3();
    for (let i = 0; i < 19; i++) { v.fromArray(p, 3 * i).applyQuaternion(r); v.toArray(p, 3 * i); }
    const m = resolver(p);
    for (const n of OSSOS) expect(ang(m.get(n)!, r)).toBeLessThan(1e-3);
  });
  it('cotovelo dobrado e joelho dobrado: o antebraço e a canela apontam para onde estão as articulações', () => {
    const p = LIGACAO_XBOT.slice();
    // Antebraço esquerdo para a frente (cotovelo a 90°) e canela esquerda para trás (joelho dobrado).
    p[3 * J.maoE] = p[3 * J.cotoveloE]; p[3 * J.maoE + 2] = p[3 * J.cotoveloE + 2] + 0.283;
    const j = new THREE.Vector3().fromArray(p, 3 * J.joelhoE), canela = new THREE.Vector3(0, -0.3, -0.3).normalize();
    for (const i of [J.peE, J.dedoE]) { const o = new THREE.Vector3().fromArray(p, 3 * i).sub(new THREE.Vector3().fromArray(LIGACAO_XBOT, 3 * J.joelhoE)); const r = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), canela); o.applyQuaternion(r).add(j); o.toArray(p, 3 * i); }
    const m = resolver(p);
    const dir = (n: Osso, ligDir: THREE.Vector3) => ligDir.clone().applyQuaternion(m.get(n)!);
    expect(dir('LeftForeArm', new THREE.Vector3(1, 0, 0)).distanceTo(new THREE.Vector3(0, 0, 1))).toBeLessThan(0.02);
    expect(dir('LeftArm', new THREE.Vector3(1, 0, 0)).distanceTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(0.02);
    const ligCanela = new THREE.Vector3().fromArray(LIGACAO_XBOT, 3 * J.peE).sub(new THREE.Vector3().fromArray(LIGACAO_XBOT, 3 * J.joelhoE)).normalize();
    expect(dir('LeftLeg', ligCanela).distanceTo(ligCanela.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), canela)))).toBeLessThan(0.02);
    // O outro lado não mexe.
    expect(ang(m.get('RightForeArm')!, new THREE.Quaternion())).toBeLessThan(1e-3);
  });
});

describe('pés no chão (E4)', () => {
  const banco = (() => {
    const d = JSON.parse(readFileSync('public/anim/anims.json', 'utf8')) as { clips: Record<string, { n: number; dados: string }> };
    return Object.entries(d.clips).map(([nome, c]) => { const b = Buffer.from(c.dados, 'base64'), i16 = new Int16Array(b.buffer, b.byteOffset, b.length / 2); return { nome, n: c.n, f: Float32Array.from(i16, (v) => v / 1000) }; });
  })();
  const dist = (p: Float32Array, a: number, b: number) => Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2]);
  it('nenhum pé fica enterrado, o pé apoiado assenta no chão e a perna mantém o comprimento', () => {
    const out = new Float32Array(57); let antes = 0, depois = 0, n = 0; const piores: [string, number, number][] = [];
    for (const c of banco) for (let i = 0; i < c.n; i++) {
      const p = c.f.subarray(57 * i, 57 * i + 57); assentarPes(p, out);
      for (const [a, k, pe, dd] of [[J.ancaE, J.joelhoE, J.peE, J.dedoE], [J.ancaD, J.joelhoD, J.peD, J.dedoD]]) {
        const b = baseDoPe(out, pe, dd);
        if (b < -0.005) piores.push([c.nome, i, b]);
        expect(Math.abs(dist(out, a, k) - dist(p, a, k))).toBeLessThan(1e-4);
        expect(Math.abs(dist(out, k, pe) - dist(p, k, pe))).toBeLessThan(1e-4);
        expect(Math.abs(dist(out, pe, dd) - dist(p, pe, dd))).toBeLessThan(1e-4);
        if (p[3 * dd + 1] < 0.03 && p[3 * pe + 1] < 0.12) { antes = Math.max(antes, Math.abs(baseDoPe(p, pe, dd))); depois = Math.max(depois, Math.abs(b)); n++; }
      }
    }
    expect(piores).toEqual([]);
    expect(n).toBeGreaterThan(500);
    expect(antes).toBeGreaterThan(0.02);   // havia pés a flutuar ou enterrados
    expect(depois).toBeLessThan(0.005);    // agora ficam no chão (±5 mm)
  });
  it('no salto os pés não são puxados para baixo', () => {
    const p = LIGACAO_XBOT.slice(); for (const i of [J.peE, J.dedoE]) p[3 * i + 1] += 0.03;
    const out = assentarPes(p, new Float32Array(57), true);
    expect(out[3 * J.peE + 1]).toBeCloseTo(p[3 * J.peE + 1], 5);
  });
});
