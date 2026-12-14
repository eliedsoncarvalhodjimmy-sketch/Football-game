// DECISIONS 290: a altura e o peso do edicoes.json (jogadores novos, editados e Wikidata) vencem os gerados; o editor do jogo
// vence ambos; sem peso conhecido, o peso gerado parte da altura final.
import { afterEach, describe, expect, it } from 'vitest';
import { definirFotosEditadas, fisicoEdicoes, escalaoEditado, type IndiceEdicoes } from '../src/players/fotosEditadas.ts';
import { corpoJogador } from '../src/academia/academia.ts';
import { fisicoEditado } from '../src/editor/runtime.ts';

const ind = (): IndiceEdicoes => ({
  versao: 1, jogador: { '111': { foto: 'edicoes/j/111.webp', altura_cm: 190 } }, staff: {}, clube: {}, staffPorNome: {}, importado: [],
  novos: { '9000000001': { pacote: 'por', escalao: 'sub18', linha: { id: 'fm9000000001' }, nome: 'Novo', altura_cm: 188, peso_kg: 72 } },
});

describe('altura e peso do edicoes.json', () => {
  afterEach(() => { definirFotosEditadas(null); fisicoEditado.clear(); });
  it('jogador novo: altura e peso do ficheiro; escalão sub-18', () => {
    definirFotosEditadas(ind());
    expect(corpoJogador('fm9000000001', 'PL', 16, 12)).toEqual({ altura: 188, peso: 72 });
    expect(escalaoEditado('fm9000000001')).toBe('sub18');
  });
  it('jogador editado só com altura (Wikidata): o peso gerado parte da altura real; sem camada volta tudo ao gerado', () => {
    const gerado = corpoJogador('fm111', 'DC', 25, 10);
    definirFotosEditadas(ind());
    expect(fisicoEdicoes('fm111')).toEqual({ altura: 190 });
    expect(corpoJogador('fm111', 'DC', 25, 10)).toEqual({ altura: 190, peso: gerado.peso + (190 - gerado.altura) });
    definirFotosEditadas(null);
    expect(corpoJogador('fm111', 'DC', 25, 10)).toEqual(gerado);
  });
  it('o editor do jogo vence o ficheiro', () => {
    definirFotosEditadas(ind());
    fisicoEditado.set('fm9000000001', { peso: 75 });
    expect(corpoJogador('fm9000000001', 'PL', 16, 12)).toEqual({ altura: 188, peso: 75 });
  });
});
