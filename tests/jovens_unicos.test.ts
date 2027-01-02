// 02/01/2027: cada jovem da classe só nasce uma vez. No primeiro Junho a lista dos por descobrir refazia-se e quem já tinha assinado voltava a
// estar livre: o mesmo jovem aparecia em dois clubes com o mesmo identificador.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { LIVRE } from '../src/academia/juventude.ts';
import { PlayerStore } from '../src/players/store.ts';

const dia = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / 864e5;

describe('jovens sem repetidos', () => {
  it('a lista dos por descobrir não se refaz no primeiro Junho e quem assinou não volta a nascer', async () => {
    const w = await mundo(), jv = w.academia!.juventude, st = w.jogadores!;
    jv.garantirLivres(dia(2026, 7, 6));
    const pais = [...jv.livres.keys()].find((p) => jv.listaLivres(p, dia(2026, 9, 1)).n > 3)!;
    const l = jv.listaLivres(pais, dia(2026, 9, 1)), r = l.ref(l.ids[l.n - 1]), c = w.liga.findIndex((x) => x >= 0);
    const j = jv.assinar(r, c, dia(2026, 9, 1));
    expect(j).toBeGreaterThanOrEqual(0);
    jv.garantirLivres(dia(2027, 6, 14));
    expect(jv.paLivre(r, dia(2027, 6, 14))).toBe(0);
    // Gravação com a lista já refeita: mesmo marcado como livre, não nasce outra vez.
    jv.classeLivres(r)!.est[r.k] = LIVRE.livre;
    const n = st.n;
    expect(jv.assinar(r, c, dia(2027, 6, 14))).toBe(-1);
    expect(st.n).toBe(n);
  }, 60000);

  it('uma gravação com repetidos abre com um identificador para cada um, sem perder ninguém', () => {
    const st = new PlayerStore(8);
    const a = st.novo('p1', 'A', 'POR'), b = st.novo('p1', 'A', 'POR'), c = st.novo('p2', 'C', 'POR');
    expect(st.separarRepetidos()).toBe(1);
    expect(new Set(st.ids.slice(0, st.n)).size).toBe(3);
    for (const j of [a, b, c]) expect(st.idx(st.ids[j])).toBe(j);
    expect(st.separarRepetidos()).toBe(0);
  });
});
