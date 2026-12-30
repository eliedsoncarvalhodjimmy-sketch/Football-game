// 30/12/2026: os botões dos pedidos ao treinador estavam no ecrã sem ninguém os ouvir. Todos os botões com data-* têm de estar num
// selector dos eventos, ser procurados por um selector próprio, ou viver num ecrã com os seus eventos.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (d: string): [string, string][] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? ler(`${d}/${f.name}`) : f.name.endsWith('.ts') ? [[`${d}/${f.name}`, readFileSync(`${d}/${f.name}`, 'utf8')] as [string, string]] : []));

describe('Botões', () => {
  it('nenhum botão com acção fica sem quem o ouça', () => {
    const fs = [...ler('src/ui'), ...ler('src/cutscene')], tudo = fs.map(([, s]) => s).join('\n'), vivos = new Set<string>();
    for (const m of tudo.matchAll(/SELECTOR\w* = \[([\s\S]*?)\]\s*\.map/g)) for (const x of m[1].matchAll(/'([\w-]+)'/g)) vivos.add(x[1]);
    expect(vivos.size).toBeGreaterThan(100);
    const mortos: string[] = [];
    let n = 0;
    for (const [f, s] of fs) for (const m of s.matchAll(/<button\b(?:[^>`]|\$\{[^}]*\}|`[^`]*`)*>?/g)) {
      const at = [...m[0].matchAll(/\bdata-([a-z][\w-]*)/g)].map((x) => x[1]);
      if (!at.length) continue;
      n++;
      if (!at.some((a) => vivos.has(a) || new RegExp(`\\[data-${a}[\\]=]`).test(tudo)) && !s.includes('addEventListener')) mortos.push(`${f}: ${at.join(', ')}`);
    }
    expect(n).toBeGreaterThan(100);
    expect(mortos).toEqual([]);
    for (const a of ['ori-add', 'ori-tirar', 'treino']) expect(vivos.has(a), a).toBe(true);
  });
});
