// Anexo E6.2: as 3 poses de campo e as 3 do guarda-redes (E1.6, E1.7) dentro de ±10° por articulação, nos clips
// corrigidos (src/ui/posesAlvo.ts); a condução em corrida baixa (pose 3) aplica-se a quem leva a bola.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { angulosPose, type AngulosPose } from '../src/ui/angulosPose.ts';
import { J } from '../src/ui/animacoes.ts';
import { aplicarPosesAlvo, POSES_ALVO, poseConducao } from '../src/ui/posesAlvo.ts';

const d = JSON.parse(readFileSync('public/anim/anims.json', 'utf8')) as { fps: number; clips: Record<string, { n: number; dados: string }> };
const ler = () => new Map(Object.entries(d.clips).map(([nome, c]) => { const b = Buffer.from(c.dados, 'base64'), i16 = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return [nome, { n: c.n, dados: Float32Array.from(i16, (v) => v / 1000) }]; }));
const originais = ler(), clips = ler();
aplicarPosesAlvo(clips, d.fps);
const quadro = (m: typeof clips, clip: string, i: number) => m.get(clip)!.dados.subarray(57 * i, 57 * i + 57);
const CAMPOS = ['tronco', 'troncoLado', 'rolamento', 'torcao', 'joelhoE', 'joelhoD', 'ancaE', 'ancaD', 'tornozeloE', 'tornozeloD', 'cotoveloE', 'cotoveloD', 'ombroE', 'ombroD'] as const;
const erros = (a: AngulosPose, alvoP: object) => { const alvo = alvoP as Partial<Record<string, number>>; return CAMPOS.filter((k) => alvo[k] !== undefined).map((k) => [k, a[k] - alvo[k]!] as const); };

describe('poses-alvo (E1.6, E1.7, E6.2)', () => {
  for (const pa of POSES_ALVO) {
    it(`${pa.nome}: ±10° por articulação`, () => {
      const c = clips.get(pa.clip)!, idx = pa.toda ? [0, Math.floor(c.n / 3), Math.floor((2 * c.n) / 3), c.n - 1] : [Math.round(pa.t * d.fps)];
      let antes = 0;
      for (const i of idx) {
        const e = erros(angulosPose(quadro(clips, pa.clip, i)), pa.alvo);
        for (const [k, v] of e) expect(Math.abs(v), `${pa.clip}[${i}] ${k}`).toBeLessThanOrEqual(10);
        // Mãos nas ancas: abdução 35 e cotovelo 100 da tabela (com a mão posta na anca).
        if (pa.alvo.maosNasAncas) { const a = angulosPose(quadro(clips, pa.clip, i)); for (const k of ['abducaoE', 'abducaoD'] as const) expect(Math.abs(a[k] - 35), k).toBeLessThanOrEqual(10); for (const k of ['cotoveloE', 'cotoveloD'] as const) expect(Math.abs(a[k] - 100), k).toBeLessThanOrEqual(10); }
        antes = Math.max(antes, ...erros(angulosPose(quadro(originais, pa.clip, i)), pa.alvo).map(([, v]) => Math.abs(v)));
      }
      expect(antes).toBeGreaterThan(10); // o clip original estava fora
    });
  }
  it('os pés de apoio ficam onde estavam (o joelho dobra-se baixando o corpo)', () => {
    const i = 0, o = quadro(originais, 'goalkeeper_idle', i), n = quadro(clips, 'goalkeeper_idle', i);
    for (const k of [J.peE, J.peD, J.dedoE, J.dedoD].flatMap((j) => [3 * j, 3 * j + 1, 3 * j + 2])) expect(Math.abs(n[k] - o[k])).toBeLessThan(1e-3);
  });
  it('condução em corrida baixa (pose 3): tronco 20, cotovelos 90, perna da frente 60/80 e de trás −15/50', () => {
    const c = originais.get('jog_forward')!;
    // Quadro com a coxa esquerda mais à frente.
    let best = 0, iBest = 0;
    for (let i = 0; i < c.n; i++) { const a = angulosPose(quadro(originais, 'jog_forward', i)).ancaE; if (a > best) { best = a; iBest = i; } }
    const p = quadro(originais, 'jog_forward', iBest).slice(); poseConducao(p, 1);
    const a = angulosPose(p);
    for (const [k, v] of [['tronco', 20], ['cotoveloE', 90], ['cotoveloD', 90], ['ancaE', 60], ['joelhoE', 80]] as const) expect(Math.abs(a[k] - v), k).toBeLessThanOrEqual(10);
    // Perna de trás: no quadro em que a direita está mais atrás.
    let pior = 0, iT = 0;
    for (let i = 0; i < c.n; i++) { const x = angulosPose(quadro(originais, 'jog_forward', i)).ancaD; if (x < pior) { pior = x; iT = i; } }
    const q = quadro(originais, 'jog_forward', iT).slice(); poseConducao(q, 1);
    const b = angulosPose(q);
    expect(Math.abs(b.ancaD + 15)).toBeLessThanOrEqual(10); expect(Math.abs(b.joelhoD - 50)).toBeLessThanOrEqual(10);
  });
});
