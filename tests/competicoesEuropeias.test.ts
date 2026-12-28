// Competições: fase de liga das europeias com as zonas (oitavos e play-off) e o filtro das fases a eliminar.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { htmlCompeticoes } from '../src/ui/ecrasA4.ts';

describe('Competições europeias', () => {
  it('fase de liga com zonas, play-off e oitavos com eliminatórias e apurados', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    const ver = () => { const v = a.vista({ ecra: 'competicoes', comp: 'UCL' }); if (v.ecra !== 'competicoes') throw new Error(); return v.dados; };
    let v = ver();
    for (let k = 0; k < 60 && !v.fases.find((f) => f.nome === 'Oitavos-de-final')?.eliminatorias.every((e) => e.apurado); k++) { a.avancar(); v = ver(); }
    expect(v.sel).toBe('UCL');
    expect(v.faseLiga).toEqual({ directos: [1, 8], playoff: [9, 24] });
    expect(v.tabela!.length).toBe(36);
    expect(v.tabela!.slice(0, 8).every((x) => x.zona === 'oitavos')).toBe(true);
    expect(v.tabela!.slice(8, 24).every((x) => x.zona === 'po_ko')).toBe(true);
    expect(v.tabela!.slice(24).every((x) => x.zona === '')).toBe(true);
    const po = v.fases.find((f) => f.nome === 'Play-off')!;
    expect(po.eliminatorias.length).toBe(8);
    expect(po.eliminatorias.every((e) => e.jogos.length === 2 && e.apurado && e.agregado)).toBe(true);
    const oit = v.fases.find((f) => f.nome === 'Oitavos-de-final')!;
    expect(oit.eliminatorias.length).toBe(8);
    // Os 8 primeiros da fase de liga estão nos oitavos.
    const nosOitavos = new Set(oit.eliminatorias.flatMap((e) => [e.idA, e.idB]));
    expect(v.tabela!.slice(0, 8).every((x) => nosOitavos.has(x.id))).toBe(true);
    const ui = { comp: 'UCL', tab: 'Classificação', premio: '', pesq: '', aberto: false };
    // Abre na fase mais recente já sorteada (28/12/2026); a fase de liga fica a um toque.
    const aberta = htmlCompeticoes(v, ui);
    expect(aberta).toContain(`data-fasec="${v.fases.at(-1)!.nome}" class="on"`);
    expect(aberta).not.toContain('z-playoff');
    const h1 = htmlCompeticoes(v, { ...ui, fase: 'Fase de liga' });
    expect(h1).toContain('data-fasec="Play-off"');
    expect(h1).toContain('z-playoff');
    const h2 = htmlCompeticoes(v, { ...ui, fase: 'Oitavos-de-final' });
    // Cartaz da fase: decidida, com as 8 eliminatórias e o eliminado de cada uma esbatido.
    expect(h2).toContain('<span>Apurados</span>');
    expect(h2.match(/class="ko-esc fora"/g)).toHaveLength(8);
    if (process.env.FUTCEO_DUMP) writeFileSync(process.env.FUTCEO_DUMP, JSON.stringify({ h1, h2, h3: htmlCompeticoes(v, { ...ui, fase: 'Quartos-de-final' }) }));
  }, 1_800_000);
});
