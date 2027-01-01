// 01/01/2027 (utilizador): treinadores conhecidos sem foto levam um rosto parecido escolhido para eles; a foto do utilizador ganha
// sempre e o rosto fica reservado. Nomes inventados.
import { afterEach, describe, expect, it } from 'vitest';
import { chaveNome, definirFotosEditadas, fotoPorNome } from '../src/players/fotosEditadas.ts';
import { definirRostosTreinadores, reservadoTreinador } from '../src/players/rostosTreinadores.ts';
import { candidatosNovos, ROSTOS_NOVOS } from '../src/players/rostosPacote2.ts';
import { definirRostosFm27, escolherRostoFm27 } from '../src/players/rostosFm27.ts';
import { escolherRosto } from '../src/players/rostosIlustrados.ts';

const def = (nomes: Record<string, string> | null) => definirRostosTreinadores(nomes ? { versao: 1, nomes } : null, chaveNome);
afterEach(() => { def(null); definirFotosEditadas(null); definirRostosFm27(null); });

describe('rosto parecido dos treinadores conhecidos', () => {
  it('só para a pessoa real com esse nome; a foto do utilizador ganha; sem dados não há nada', () => {
    expect(fotoPorNome('Téo Marrão', 'real')).toBeNull();
    def({ 'Téo Marrão': 'cr_09_01', 'Rui Fictício': 'p0012', 'Ivo Falso': 'r310', 'Mau Ficheiro': '../segredo' });
    expect(fotoPorNome('Teo Marrao', 'real')).toBe('/rostos2/cr_09_01.webp');
    expect(fotoPorNome('Rui Fictício', 'real')).toBe('/rostos-fm27/p/0012.webp');
    expect(fotoPorNome('Ivo Falso', 'real')).toBe('/rostos/r310.webp');
    expect(fotoPorNome('Mau Ficheiro', 'real')).toBeNull();
    expect(fotoPorNome('Téo Marrão', 'gerado')).toBeNull();
    definirFotosEditadas({ staffPorNome: { x: { nome: 'Téo Marrão', foto: 'edicoes/n/teo.webp' } } } as never);
    expect(fotoPorNome('Téo Marrão', 'real')).toBe('/edicoes/n/teo.webp');
  });

  it('ninguém mais recebe um rosto reservado, e quem não o tinha fica com o mesmo', () => {
    const staff = ROSTOS_NOVOS.filter((r) => r.papel === 's' && !r.reservado), alvo = staff[0].id;
    const pedido = { semente: 's', conj: 's' as const, pele: 2, cabelo: 'grisalho' as const, pais: 'POR', idade: 0 };
    const antigo = (k: number) => escolherRosto(`x${k}`, 1, 'castanho_escuro', true), antes = Array.from({ length: 300 }, (_, k) => antigo(k));
    definirRostosFm27({ versao: 1, rostos: Array.from({ length: 40 }, () => [1, 'e', 's'] as [number, 'e', 's']) });
    const pack = (k: number) => escolherRostoFm27(`y${k}`, 's', 1, 'preto'), antesP = Array.from({ length: 200 }, (_, k) => pack(k));
    const r = antes[0], p = antesP[0], id = `r${String(r).padStart(3, '0')}`;
    def({ A: alvo, B: id, C: `p${String(p).padStart(4, '0')}` });
    expect(reservadoTreinador(alvo)).toBe(true);
    for (let pele = 0; pele < 8; pele++) expect(candidatosNovos({ ...pedido, pele }).some((x) => x.id === alvo)).toBe(false);
    antes.forEach((x, k) => { const y = antigo(k); expect(y).not.toBe(r); if (x !== r) expect(y).toBe(x); });
    antesP.forEach((x, k) => { const y = pack(k); expect(y).not.toBe(p); if (x !== p) expect(y).toBe(x); });
  });
});
