// Dados do jogo num ficheiro (APK, 30/12/2026): a fonte do ficheiro dá exactamente o mesmo que os ficheiros soltos.
import { afterAll, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { empacotarDados, LeitorDados } from '../src/data/pacoteDados.ts';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';

const fs: Record<string, string> = {};
const andar = (d: string) => { for (const n of readdirSync(d)) { const f = `${d}/${n}`; if (statSync(f).isDirectory()) andar(f); else if (/\.(json|csv)$/.test(n)) fs[`/${f}`] = readFileSync(f, 'utf8'); } };
andar('packs'); andar('data/geo');

describe('dados do jogo num ficheiro', () => {
  afterAll(() => { vi.unstubAllGlobals(); });
  it('empacotar e ler devolve cada texto igual (acentos e marca BOM incluídos)', () => {
    const extra = { ...fs, '/packs/x/a.csv': '\ufeffnome;país\nÉlio;Açores\n', '/packs/x/vazio.csv': '' };
    const l = new LeitorDados(empacotarDados(extra));
    expect(l.caminhos().length).toBe(Object.keys(extra).length);
    for (const [k, v] of Object.entries(extra)) expect(l.texto(k) === v, k).toBe(true);
    expect(l.texto('/packs/x/nada.csv')).toBeNull();
  });
  it('a fonte da APK lê os mesmos pacotes e ficheiros, e só pede o ficheiro uma vez enquanto lê', async () => {
    let pedidos = 0;
    vi.stubGlobal('__FUTCEO_DADOS__', 'dados-x.bin');
    vi.stubGlobal('fetch', async () => { pedidos++; return new Response(empacotarDados(fs) as Uint8Array<ArrayBuffer>); });
    const { GlobSource } = await import('../src/data/GlobSourceFicheiro.ts');
    const a = new GlobSource({ soBase: true }), b = new LocalFileSource('packs');
    const ps = await b.listarPacotes();
    expect(await a.listarPacotes()).toEqual(ps);
    for (const k of Object.keys(fs)) { const [, r, p, ...x] = k.split('/'); if (r === 'packs') expect((await a.lerTexto(p, x.join('/'))) === fs[k], k).toBe(true); }
    expect(await a.lerTexto(ps[0], 'nao-existe.csv')).toBeNull();
    expect(pedidos).toBe(1);
  });
});
