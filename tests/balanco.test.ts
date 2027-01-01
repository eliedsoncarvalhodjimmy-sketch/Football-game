import { describe, it, expect } from 'vitest';
import { balanco, balancoAnual, textoClassificacao } from '../src/economia/balanco.ts';
import type { Transaccao } from '../src/club/store.ts';

const t = (seq: number, dia: number, cat: Transaccao['cat'], valor: number, texto = ''): Transaccao => ({ seq, dia, cat, valor, texto });

describe('Balanço (semana anterior, época, fecho a 10 de Junho)', () => {
  const livro = [
    t(1, 90, 'tv', 999), // antes do início da época: fora
    t(2, 100, 'tv', 1000), t(3, 101, 'bilheteira', 500), t(4, 101, 'premios', 300, 'Liga'), t(5, 108, 'premios', 200, 'Taça'),
    t(6, 108, 'salarios', -700), t(7, 109, 'viagens', -50), t(8, 110, 'impostos', -100), t(9, 110, 'emprestimos', 5000),
  ];
  const b = balanco(livro, 1, 107, 114);
  it('totais da época e da semana batem com o livro (financiamento fora)', () => {
    expect(b.totalReceitas).toEqual([200, 2000]);
    expect(b.totalDespesas).toEqual([750, 750]);
    expect(b.subtotal).toEqual([-550, 1250]);
    expect(b.impostos).toEqual([100, 100]);
    expect(b.total).toEqual([-650, 1150]);
  });
  it('prémios por competição como sub-linhas que somam ao total', () => {
    const subs = b.receitas.filter((x) => x.sub);
    expect(subs.map((x) => x.nome)).toEqual(['Liga', 'Taça']);
    expect(subs.reduce((a, x) => a + x.epoca, 0)).toBe(b.receitas.find((x) => x.id === 'premios')!.epoca);
  });
  it('a parte da TV paga pela classificação final aparece nos prémios, com a liga e o lugar', () => {
    const x = balanco([...livro, t(10, 110, 'tv', 400, textoClassificacao('Liga', 3))], 1, 107, 114), v = (id: string) => x.receitas.find((y) => y.id === id)?.epoca;
    expect([v('tv'), v('premios'), v('premios:Liga (3.º lugar)'), x.totalReceitas[1]]).toEqual([1000, 900, 400, 2400]);
  });
  it('o balanço anual guarda só as linhas com valor e o selo da época', () => {
    const a = balancoAnual(b, '2026/27', 110);
    expect(a.epoca).toBe('2026/27');
    expect(a.total).toBe(1150);
    expect(a.linhas.every((x) => x.valor || x.id === 'premios')).toBe(true);
  });
});
