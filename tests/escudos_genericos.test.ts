// Prompt 15: escudos genéricos (6 modelos SVG com as cores e as iniciais do clube; modelo = md5(id) mod 6).
import { describe, expect, it, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import type { Cores } from '../src/data/types.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { ESCUDOS } from '../src/config/logos.ts';
import { parseCsv } from '../src/data/csv.ts';
import { md5, md5Mod } from '../src/core/md5.ts';
import { MODELOS_ESCUDO } from '../src/data/escudosModelos.ts';
import { gerarEscudo, coresDeTexto, modeloEscudo, corTextoSobre, escudoNeutro } from '../src/data/escudos.ts';
import { escudo, escudoGenerico } from '../src/ui/icones.ts';
import { definirMapaLogos } from '../src/ui/logos.ts';

const RAIZ = new URL('../', import.meta.url).pathname;
/** Mapa de referência (privado, tem nomes reais): só em máquinas com os dados do utilizador. */
const MAPA = `${RAIZ}data/fm27/genericos_mapa.csv`;

let w: World;
beforeAll(async () => { w = await mundo(); }, 120000);

describe('escudos genéricos (Prompt 15)', () => {
  it('md5 puro coincide com os vectores da RFC 1321; md5Mod usa os 128 bits', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(md5('The quick brown fox jumps over the lazy dog')).toBe('9e107d9d372bb6826bd81d3542a419d6');
    expect(md5Mod('abc', 6)).toBe(Number(BigInt('0x900150983cd24fb0d6963f7d28e17f72') % 6n));
  });

  it('os 6 modelos não têm texto fixo ("FCM") nem as cores de exemplo; só as marcas', () => {
    expect(MODELOS_ESCUDO.length).toBe(ESCUDOS.modelos);
    for (const m of MODELOS_ESCUDO) {
      expect(m).not.toContain('FCM');
      expect(m.toUpperCase()).not.toContain('#D01C1F');
      expect(m).toContain('{T}');
      expect(m).toContain('{P}');
    }
    for (let i = 0; i < 6; i++) {
      const s = gerarEscudo(Object.assign(['#D01C1F', '#FFFFFF'], { iniciais: 'XYZ', modelo: i }) as Cores, 40);
      expect(s).not.toContain('FCM');
      expect(s).not.toMatch(/\{[A-Z]+\}/);
      expect(s).toContain('>XYZ</text>');
    }
  });

  it('todos os clubes do mundo têm escudo (modelo 0–5, iniciais, SVG válido sem "FCM")', () => {
    definirMapaLogos({ clubes: new Map(), competicoes: new Map() });
    for (const c of w.clubes) {
      const k = c.cores as Cores;
      expect(k.modelo, c.id).toBe(modeloEscudo(c.folhas_id || c.id));
      expect(k.iniciais, c.id).toBeTruthy();
      const s = escudo(k, 34);
      expect(s, c.id).toMatch(/^<svg class="escudo" viewBox="0 0 100 120"/);
      if (k.iniciais !== 'FCM') expect(s).not.toContain('FCM'); // há clubes reais com estas iniciais
      expect(s).toContain(`>${k.iniciais!.replace(/&/g, '&amp;')}</text>`);
    }
  });

  it('cores: texto → hex; "(confirmar)" ou vazio → azul-escuro e branco; texto pelo contraste', () => {
    expect(coresDeTexto('Vermelho e branco').slice(0, 2)).toEqual(['#D01C1F', '#FFFFFF']);
    expect(coresDeTexto('(confirmar)').slice(0, 2)).toEqual(ESCUDOS.padrao);
    expect(coresDeTexto('').slice(0, 2)).toEqual(ESCUDOS.padrao);
    expect(coresDeTexto('Amarelo').slice(0, 2)).toEqual(['#F5D312', ESCUDOS.segunda_sobre_clara]);
    expect(coresDeTexto('Verde').slice(0, 2)).toEqual(['#1E8A3E', '#FFFFFF']);
    expect(corTextoSobre('#FFFFFF')).toBe(ESCUDOS.texto_escuro);
    expect(corTextoSobre('#14285A')).toBe(ESCUDOS.texto_claro);
  });

  it('sem cores: ícone neutro; abaixo do mínimo, sem texto; cada desenho tem um id de recorte próprio', () => {
    expect(escudoGenerico(undefined, 20)).toBe(escudoNeutro(20, 'escudo'));
    const k = Object.assign(['#1E8A3E', '#FFFFFF'], { iniciais: 'AB', modelo: 2 }) as Cores;
    expect(escudoGenerico(k, 12)).not.toContain('<text');
    const a = escudoGenerico(k, 30), b = escudoGenerico(k, 30);
    const ids = (s: string) => [...s.matchAll(/clipPath id="([^"]+)"/g)].map((x) => x[1]);
    if (ids(a).length) expect(ids(a)[0]).not.toBe(ids(b)[0]);
    expect(a.replace(/escudo-r\d+/g, '')).toBe(b.replace(/escudo-r\d+/g, ''));
  });

  it('clube criado com cores escolhidas (gerado/editor): o escudo usa essas cores', () => {
    const k = Object.assign(['#5B2A86', '#F5D312'], { iniciais: 'NOV', modelo: modeloEscudo('NOVO-1') }) as Cores;
    const s = escudo(k, 40);
    expect(s).toContain('#5B2A86');
    expect(s).toContain('#F5D312');
  });

  it('modo gerado: nenhum clube aponta para um logo oficial; o escudo é sempre o genérico', () => {
    if (DATA_SOURCE !== 'gerado') return;
    for (const c of w.clubes) {
      expect((c.cores as Cores).logo).toBeUndefined();
      expect(escudo(c.cores, 30)).not.toContain('<img');
    }
  });

  it('mapa de referência (privado): modelo e cores coincidem nos 257 clubes', () => {
    if (!existsSync(MAPA)) return;
    const ls = parseCsv(readFileSync(MAPA, 'utf8').replace(/^﻿/, ''));
    expect(ls.length).toBeGreaterThan(200);
    for (const r of ls) {
      expect(modeloEscudo(r.id), r.id).toBe(Number(r.modelo));
      const [p, s] = coresDeTexto(r.cores);
      expect([p.toUpperCase(), s.toUpperCase()], r.id).toEqual([r.primaria.toUpperCase(), r.secundaria.toUpperCase()]);
    }
  });
});
