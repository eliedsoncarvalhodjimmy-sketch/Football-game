// Avatares v3: os rostos ilustrados dos pacotes do utilizador (src/players/rostosIlustrados.ts).
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { generatePlayerFace, rostoDoJogador, aparenciaJogador, gerarTracos, FACE_VERSAO_ATUAL, type Player } from '../src/players/faceGenerator.ts';
import { N_ROSTOS, ficheiroRosto, coresRosto, TIPOS_CABELO } from '../src/players/rostosIlustrados.ts';
import dados from '../src/players/rostosIlustrados.json';

const jog = (i: number, nac: string, idade = 25): Player => ({ id: `j${i}`, nome: `Nome ${i}`, nacionalidade: nac, idade, posicao: 'MC', clubeId: 'c1' });
const R = dados.rostos as [number, string, string, number, number, number][];

describe('rostos ilustrados (v3)', () => {
  it('804 rostos, todos com imagem em public/rostos/', () => {
    expect(FACE_VERSAO_ATUAL).toBe('v3');
    expect(N_ROSTOS).toBe(804);
    for (let i = 0; i < N_ROSTOS; i++) expect(existsSync(new URL(`../public/${ficheiroRosto(i)}`, import.meta.url)), ficheiroRosto(i)).toBe(true);
  });

  it('o mesmo jogador tem sempre o mesmo rosto; o nome não conta; muitos rostos diferentes', () => {
    expect(generatePlayerFace(jog(1, 'PT'))).toBe(generatePlayerFace(jog(1, 'PT')));
    expect(rostoDoJogador({ ...jog(1, 'PT'), nome: 'Outro' })).toBe(rostoDoJogador(jog(1, 'PT')));
    expect(generatePlayerFace(jog(1, 'PT'))).toContain(`${ficheiroRosto(rostoDoJogador(jog(1, 'PT')))}`);
    const usados = new Set(Array.from({ length: 2000 }, (_, i) => rostoDoJogador(jog(i, ['PT', 'BR', 'NG', 'SE', 'ES', 'SN', 'JP', 'MA'][i % 8], 17 + (i % 18)))));
    expect(usados.size).toBeGreaterThan(400);
  });

  it('o tom de pele do rosto é o dos traços da nacionalidade (ou o vizinho mais perto)', () => {
    for (let i = 0; i < 600; i++) {
      const p = jog(i, ['AO', 'SE', 'BR', 'PT', 'NG', 'NO'][i % 6]);
      expect(Math.abs(R[rostoDoJogador(p)][0] - gerarTracos(p).pele)).toBeLessThanOrEqual(1);
    }
  });

  it('rostos de veterano só a partir dos 33 anos', () => {
    for (let i = 0; i < 1500; i++) {
      const idade = 17 + (i % 15); // 17–31
      expect(R[rostoDoJogador(jog(i, ['PT', 'NG', 'SE', 'MA', 'BR'][i % 5], idade))][3]).toBe(0);
    }
  });

  it('aparência para o campo: a cor da pele e do cabelo do rosto', () => {
    const a = aparenciaJogador(jog(7, 'NG'));
    expect(a.pele).toMatch(/^#[0-9a-f]{6}$/);
    expect(a.cabelo === null || /^#[0-9a-f]{6}$/.test(a.cabelo)).toBe(true);
  });

  it('tipo de cabelo (marcado à vista): os 7 tipos existem; os carecas não têm cor de cabelo e os outros têm', () => {
    const cont = new Map<string, number>();
    for (let i = 0; i < N_ROSTOS; i++) {
      const a = coresRosto(i);
      cont.set(a.tipoCabelo, (cont.get(a.tipoCabelo) ?? 0) + 1);
      expect(a.tipoCabelo === 'careca' ? a.cabelo === null : a.cabelo !== null, `rosto ${i}`).toBe(true);
    }
    for (const t of TIPOS_CABELO) expect(cont.get(t) ?? 0, t).toBeGreaterThan(0);
  });
});
