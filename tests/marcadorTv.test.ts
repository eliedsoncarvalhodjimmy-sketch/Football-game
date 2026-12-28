// Marcador por competição e entrada em campo (28/12/2026).
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ENTRADA } from '../src/config/entrada.ts';
import { MARCADORES, MARCADOR_PADRAO, MARCADOR_TACA, SIGLAS_TV, siglaTv, temaMarcador } from '../src/config/marcadores.ts';
import { corLegivel, htmlMarcador, luz, relogioTv, type DadosMarcador } from '../src/ui/marcadorTv.ts';
import { escolherFoto, htmlEntrada, podeFechar } from '../src/ui/entrada.ts';

const dados = (comp: string, primeiraMao?: [number, number]): DadosMarcador => ({ comp, competicao: 'Prova', nomes: ['Alfa', 'Beta'], siglas: ['ALF', 'BET'], cores: [['#ffffff', '#101014'], ['#e30613', '#ffffff']], faixas: ['#ffffff', '#e30613'], primeiraMao });

describe('Marcador no desenho de cada competição', () => {
  it('cada grande prova tem o seu desenho e as fases usam o da prova', () => {
    expect(['ESP1', 'ITA1', 'GER1', 'FRA1', 'ENG1', 'ESP-CDR', 'UCL'].map((c) => temaMarcador(c).desenho)).toEqual(['laliga', 'seriea', 'bundesliga', 'ligue1', 'premier', 'copa', 'uefa']);
    expect(temaMarcador('UCL_ko')).toBe(MARCADORES.UCL);
    expect(temaMarcador('ENG2_pos')).toBe(MARCADORES.ENG2);
    expect(temaMarcador('CRO-CRC')).toBe(MARCADOR_TACA);
    expect(temaMarcador('')).toBe(MARCADOR_PADRAO);
  });
  it('a letra lê-se sobre o fundo em todos os blocos', () => {
    for (const [id, t] of [...Object.entries(MARCADORES), ['taça', MARCADOR_TACA], ['padrão', MARCADOR_PADRAO]] as const) {
      for (const k of ['painel', 'golos', 'relogio', 'extra'] as const) expect(Math.abs(luz(t[k][0]) - luz(t[k][1])), `${id} ${k}`).toBeGreaterThan(0.3);
    }
  });
  it('todos os desenhos mostram as siglas, os golos e o relógio; o agregado só na 2.ª mão', () => {
    for (const c of ['ESP1', 'ITA1', 'GER1', 'FRA1', 'ENG1', 'ESP-CDR', 'UCL', 'POR1']) {
      const h = htmlMarcador(dados(c)), h2 = htmlMarcador(dados(c, [2, 1]));
      for (const x of ['ALF', 'BET', 'data-tv="g0"', 'data-tv="g1"', 'data-tv="tempo"', 'data-tv="extra"']) expect(h, `${c} ${x}`).toContain(x);
      expect(h).not.toContain('data-tv="a0"');
      expect(h2.match(/data-tv="a0"/g), c).toHaveLength(1);
    }
  });
  it('num painel claro usa uma cor escura do clube; o relógio tem dois algarismos', () => {
    expect(corLegivel(['#ffffff', '#101014'], '#38003d')).toBe('#101014');
    expect(corLegivel(['#ffffff', '#ffff00'], '#38003d')).toBe('#38003d');
    expect([relogioTv(0), relogioTv(2890), relogioTv(54000)]).toEqual(['00:00', '04:49', '90:00']);
  });
  it('a sigla da televisão só troca a automática: a editada à mão fica', () => {
    const [nome, [auto, tv]] = Object.entries(SIGLAS_TV)[0];
    expect(siglaTv(nome, auto)).toBe(tv);
    expect(siglaTv(nome, 'XPT')).toBe('XPT');
    expect(siglaTv('Clube Inventado', 'CIN')).toBe('CIN');
  });
});

describe('Entrada em campo', () => {
  it('dura entre 5 e 10 segundos e só fecha antes do máximo com o jogo adiantado', () => {
    expect(ENTRADA.min_s).toBeGreaterThanOrEqual(5);
    expect(ENTRADA.max_s).toBeLessThanOrEqual(10);
    expect([podeFechar(ENTRADA.min_s - 0.1, true), podeFechar(ENTRADA.min_s, true), podeFechar(ENTRADA.max_s - 0.1, false), podeFechar(ENTRADA.max_s, false)]).toEqual([false, true, false, true]);
  });
  it('varia as cinco fotografias sem repetir a última, e a da noite só nas provas europeias', () => {
    const vistas = (comp: string) => { const s = new Set<string>(); let u: string | null = null; for (let k = 0; k < 400; k++) { const f: string = escolherFoto(comp, u, ((k * 37) % 100) / 100).f; expect(f).not.toBe(u); s.add(f); u = f; } return s; };
    expect(ENTRADA.fotos).toHaveLength(5);
    expect(vistas('POR1').has('noite.jpg')).toBe(false);
    expect(vistas('POR1').size).toBe(4);
    for (const c of ['UCL', 'UEL_ko', 'UECL']) expect(vistas(c).size).toBe(5);
  });
  it('mostra os dois clubes, a prova e o botão Saltar; sem fotografia fica o fundo desenhado', () => {
    const h = htmlEntrada({ comp: 'POR1', competicao: 'Liga <1>', fase: '3.ª jornada', local: 'Estádio', casa: 'Alfa', fora: 'Beta', coresCasa: ['#0b3f8f', '#ffffff'], coresFora: ['#e30613', '#ffffff'] }, null);
    for (const x of ['Alfa', 'Beta', 'Liga &lt;1&gt;', '3.ª jornada', 'Estádio', 'ent-saltar', 'ent-fundo']) expect(h).toContain(x);
    expect(h).not.toContain('ent-foto');
  });
  it('as fotografias são privadas: fora do repositório e com lugar no pacote da app', () => {
    expect(readFileSync('.gitignore', 'utf8')).toContain('assets/entrada-fonte/');
    expect(execSync('git ls-files assets/entrada-fonte').toString()).toBe('');
    expect(readFileSync('src/ui/pacoteImagens.ts', 'utf8')).toContain('pacote-entrada.json');
    expect(existsSync('public/entrada')).toBe(false);
  });
});
