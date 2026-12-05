// Prompt 14: logos dos clubes e das competições (pasta local logos/, só no modo fm27) e escudo genérico com iniciais.
import { describe, expect, it, beforeAll } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { mundo, COM_FM27 } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import type { Cores } from '../src/data/types.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { iniciaisClube } from '../src/data/escudos.ts';
import { lerMapaLogos, iniciarLogos, definirMapaLogos, urlLogoClube, urlLogoCompeticao } from '../src/ui/logos.ts';
import { escudo, logoCompeticao } from '../src/ui/icones.ts';

const RAIZ = new URL('../', import.meta.url).pathname;
const MAPA = `${RAIZ}logos/logos_mapa.csv`;
const CSV = '﻿tipo,id,nome,ficheiro,estado\nclube,AAA1-01,Clube A,clubes/AAA1-01.webp,auto\nclube,AAA1-02,Clube B,clubes/AAA1-02.webp,provisorio_64px\ncompeticao,AAA1,Liga A,competicoes/AAA1.webp,auto\nclube,,sem id,clubes/x.webp,auto\n';

let w: World;
beforeAll(async () => { w = await mundo(); }, 120000);

describe('logos (Prompt 14)', () => {
  it('lê o mapa (BOM, colunas pelo nome); linhas sem id ficam de fora', () => {
    const m = lerMapaLogos(CSV);
    expect(m.clubes.size).toBe(2);
    expect(m.clubes.get('AAA1-02')).toBe('clubes/AAA1-02.webp');
    expect(m.competicoes.get('AAA1')).toBe('competicoes/AAA1.webp');
    expect(lerMapaLogos('').clubes.size).toBe(0);
    expect(lerMapaLogos('a,b\n1,2').clubes.size).toBe(0);
  });

  it('iniciais: palavras com significado (até 3); uma palavra dá as 3 primeiras letras', () => {
    expect(iniciaisClube('Birmingham City')).toBe('BC');
    expect(iniciaisClube('Real Madrid CF')).toBe('RM');
    expect(iniciaisClube('Arsenal')).toBe('ARS');
    expect(iniciaisClube('Clube de Futebol Os Belenenses')).toBe('FOB');
    expect(iniciaisClube('1. FC Köln')).toBe('KÖL');
  });

  it('todos os clubes do mundo têm iniciais nas cores; o escudo genérico mostra-as nas cores do clube', () => {
    for (const c of w.clubes) expect((c.cores as Cores).iniciais, c.id).toBeTruthy();
    definirMapaLogos({ clubes: new Map(), competicoes: new Map() });
    const k = w.clubes[0].cores;
    const h = escudo(k, 34);
    expect(h).toMatch(/^<svg class="escudo"/);
    expect(h).toContain(`fill="${k[0]}"`);
    expect(h).toContain(`>${(k as Cores).iniciais}</text>`);
    expect(escudo(k, 12)).not.toContain('<text');
  });

  it('modo gerado (publicável): nenhum logo — sem id de logo nos clubes, sem pedidos à rede, sempre o genérico', async () => {
    if (DATA_SOURCE !== 'gerado') return;
    for (const c of w.clubes) expect((c.cores as Cores).logo).toBeUndefined();
    let pedidos = 0;
    await iniciarLogos('./', async () => { pedidos++; return CSV; });
    expect(pedidos).toBe(0);
    definirMapaLogos(lerMapaLogos(CSV));
    expect(urlLogoClube('AAA1-01')).toBeNull();
    expect(urlLogoCompeticao('AAA1')).toBeNull();
    const k = Object.assign(['#111111', '#eeeeee'], { iniciais: 'CA', logo: 'AAA1-01' }) as Cores;
    expect(escudo(k)).not.toContain('<img');
    expect(logoCompeticao('AAA1', 'Liga A')).toBe('<span class="logo-comp-txt">Liga A</span>');
  });

  it('modo fm27: o logo vem do mapa pelo id das folhas; sem logo, o genérico; sem a pasta, nada falha', async () => {
    if (!COM_FM27) return;
    const comFolhas = w.clubes.filter((c) => c.folhas_id);
    expect(comFolhas.length).toBeGreaterThan(0);
    for (const c of comFolhas) expect((c.cores as Cores).logo).toBe(c.folhas_id);
    // Sem pasta (ou sem mapa): mapa vazio, sem erro, genérico em todo o lado.
    const vazio = await iniciarLogos('./', async () => null);
    expect(vazio.clubes.size).toBe(0);
    expect(escudo(comFolhas[0].cores)).toMatch(/^<svg/);
    await expect(iniciarLogos('./', async () => { throw new Error('rede'); })).resolves.toBeTruthy();
    // Com o mapa: logo preguiçoso (lazy) com o genérico guardado para o caso de a imagem falhar.
    const texto = existsSync(MAPA) ? readFileSync(MAPA, 'utf8') : CSV;
    const m = await iniciarLogos('./', async () => texto);
    const com = comFolhas.find((c) => m.clubes.has(c.folhas_id!)), sem = w.clubes.find((c) => !c.folhas_id || !m.clubes.has(c.folhas_id));
    if (com) {
      const h = escudo(com.cores, 24);
      expect(h).toContain(`src="./logos/${m.clubes.get(com.folhas_id!)}"`);
      expect(h).toContain('loading="lazy"');
      expect(h).toContain('data-generico="<svg class=&quot;escudo');
    }
    if (sem) expect(escudo(sem.cores)).toMatch(/^<svg/);
    const liga = [...m.competicoes.keys()][0];
    if (liga) expect(logoCompeticao(liga, 'x')).toContain('<img class="logo-comp"');
    expect(logoCompeticao('UEFA-X', 'Liga dos Campeões')).toBe('<span class="logo-comp-txt">Liga dos Campeões</span>');
    definirMapaLogos({ clubes: new Map(), competicoes: new Map() });
  });
});
