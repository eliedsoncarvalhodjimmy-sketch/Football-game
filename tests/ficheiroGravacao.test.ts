// Gravações entre aparelhos (DECISIONS 290, Fase 3): ficheiro exportado, validação e avisos no aparelho que importa.
import { describe, it, expect } from 'vitest';
import { criarFicheiroGravacao, lerFicheiroGravacao, nomeFicheiroGravacao, avisoGravacaoNoAparelho } from '../src/storage/ficheiroGravacao.ts';
import type { Gravacao } from '../src/storage/saves.ts';

const g: Gravacao = {
  conta: 'aleixo', ranhura: 3, clube: 'SL Benfica', cores: ['#e00', '#fff'], liga: 'Liga Portugal', data: '8 ago 2026', epoca: '2026–27',
  semanas: 6, gravadoEm: 1, automatica: true,
  registo: { versaoMotor: 'v9', fonte: 'fm27', assinaturaFm27: 'abc', semente: 42, clube: 'POR1-04', perfil: { nome: 'X', perfilDono: 'p' }, semanas: 6, comandos: [] } as unknown as Gravacao['registo'],
};

describe('ficheiro de gravação', () => {
  it('ida e volta sem a conta e a ranhura, com o perfil', () => {
    const perfil = { nome: 'Teste', nascimento: '1990-01-01', nacionalidade: 'Portugal', perfilDono: 'p', foto: null };
    const f = lerFicheiroGravacao(criarFicheiroGravacao(g, perfil, new Date('2026-12-13T10:00:00Z')));
    expect(f.exportadoEm).toBe('2026-12-13T10:00:00.000Z');
    expect(f.gravacao).not.toHaveProperty('conta');
    expect(f.gravacao).not.toHaveProperty('ranhura');
    expect(f.gravacao.registo.semente).toBe(42);
    expect(f.perfil).toEqual(perfil);
  });
  it('recusa o que não é uma gravação', () => {
    expect(() => lerFicheiroGravacao('olá')).toThrow(/não é JSON/);
    expect(() => lerFicheiroGravacao('{"tipo":"futceo_edicoes"}')).toThrow(/não é uma gravação/);
    expect(() => lerFicheiroGravacao('{"tipo":"futceo_gravacao","versao":1,"gravacao":{"clube":"x","registo":{}}}')).toThrow(/incompleta/);
  });
  it('nome do ficheiro sem acentos nem espaços', () => {
    expect(nomeFicheiroGravacao(g)).toBe('futceo_sl-benfica_2026-27_8-ago-2026.json');
  });
  it('avisos: outra origem dos dados, outros ficheiros reais, outra versão do motor', () => {
    expect(avisoGravacaoNoAparelho(g.registo, 'fm27', 'abc', 'v9')).toBeNull();
    expect(avisoGravacaoNoAparelho(g.registo, 'gerado', '', 'v9')).toMatch(/dados reais, que não estão neste aparelho/);
    expect(avisoGravacaoNoAparelho(g.registo, 'fm27', 'outra', 'v9')).toMatch(/outra versão dos ficheiros reais/);
    expect(avisoGravacaoNoAparelho({ ...g.registo, fonte: 'gerado' }, 'fm27', 'abc', 'v8')).toMatch(/dados gerados.*; e foi gravada noutra versão do motor \(v9; esta é v8\)/);
  });
});
