// Importação dos dados reais no aparelho (DECISIONS 290): leitura do zip, staff ligado pelo mapa, erros e camada em runtime.
// Só dados sintéticos: os ficheiros reais nunca entram no repositório.
import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { lerZipDadosReais, importarDadosReais, STAFF_SAVE } from '../src/dadosReais/importarZip.ts';
import { ligarStaffAoMapa, converterStaffFm, CAB_STAFF } from '../src/fm27/staff.ts';
import { FICHEIROS_FM27 as F } from '../src/config/fm27.ts';
import { definirDadosReais, dadosReaisActivos, ficheirosDadosReais } from '../src/dadosReais/runtime.ts';

describe('dados reais no aparelho', () => {
  it('lê do zip só os ficheiros aceites, em qualquer pasta, sem BOM e sem o lixo do macOS', () => {
    const zip = zipSync({
      'data/fm27/futceo_jogadores_fm27.csv': strToU8('﻿nome,clube\nA,B\n'),
      'fm27_mapa_clubes.csv': strToU8('liga,id_clube_folhas\n'),
      '__MACOSX/data/fm27/._clubes_reais_folhas.csv': strToU8('lixo'),
      'data/fm27/.oculto.csv': strToU8('x'),
      'outra/futceo_staff_fm27.csv': strToU8('nome,clube\n'),
      'logos/x.png': new Uint8Array([1, 2, 3]),
    });
    const c = lerZipDadosReais(zip);
    expect(Object.keys(c.textos).sort()).toEqual([F.mapa_clubes, F.jogadores, STAFF_SAVE].sort());
    expect(c.textos[F.jogadores].startsWith('nome,')).toBe(true);
    // Fase 2: a pasta logos/ (em qualquer nível) e o edicoes.json também entram.
    expect([...c.logos.keys()]).toEqual(['x.png']);
    expect(c.edicoes).toBeNull();
  });

  it('logos: a pasta é onde está o logos_mapa.csv (na raiz do zip ou dentro de outra pasta)', () => {
    const mapa = strToU8('tipo,id,nome,ficheiro\nclube,POR1-04,SL Benfica,clubes/POR1-04.webp\n');
    const raiz = lerZipDadosReais(zipSync({ 'logos_mapa.csv': mapa, 'clubes/POR1-04.webp': new Uint8Array([1]), 'competicoes/POR1.webp': new Uint8Array([2]), 'clubes/notas.txt': strToU8('x') }));
    expect([...raiz.logos.keys()].sort()).toEqual(['clubes/POR1-04.webp', 'competicoes/POR1.webp', 'logos_mapa.csv']);
    const fundo = lerZipDadosReais(zipSync({ 'pack/logos_fm27/logos_mapa.csv': mapa, 'pack/logos_fm27/clubes/POR1-04.webp': new Uint8Array([1]), 'data/fm27/fm27_mapa_clubes.csv': strToU8('liga\n') }));
    expect([...fundo.logos.keys()].sort()).toEqual(['clubes/POR1-04.webp', 'logos_mapa.csv']);
    expect(Object.keys(fundo.textos)).toEqual(['fm27_mapa_clubes.csv']);
  });

  it('sem os três ficheiros obrigatórios a importação pára com a lista do que falta', () => {
    expect(() => importarDadosReais({ textos: { [F.jogadores]: 'x' }, edicoes: null, logos: new Map() }, [], '2026-07-01')).toThrow(/fm27_mapa_clubes\.csv, clubes_reais_folhas\.csv/);
    // Só edições/logos, sem dados no aparelho: pede os CSV primeiro.
    expect(() => importarDadosReais({ textos: {}, edicoes: '{}', logos: new Map() }, [], '2026-07-01')).toThrow(/importa primeiro os dados/);
  });

  it('staff do save sem id_clube é ligado pelo mapa (liga + clube; pelo nome só se for único); o já ligado passa igual', () => {
    const mapa = 'liga,id_clube_folhas,nome_no_jogo,clube_fm27,estado\nPOR1,POR1-01,Clube A,FC A,ok\nESP1,ESP1-03,Clube B,FC B,ok\nITA1,ITA1-02,Clube B2,FC B,ok\n';
    const staff = 'nome,clube,liga_futceo,funcao\nP1,FC A,POR1,treinador principal\nP2,FC B,ITA1,adjunto\nP3,FC B,XXX,olheiro\nP4,FC Z,POR1,olheiro\n';
    const l = ligarStaffAoMapa(staff, mapa);
    expect(l.ligados).toBe(2);
    expect(l.semClube).toBe(2);
    expect(l.txt.split('\n')[0]).toBe('nome,clube,liga_futceo,funcao,id_clube');
    expect(l.txt).toContain('P1,FC A,POR1,treinador principal,POR1-01');
    expect(l.txt).toContain('P2,FC B,ITA1,adjunto,ITA1-02');
    const ja = 'nome,id_clube\nP1,POR1-01\n';
    expect(ligarStaffAoMapa(ja, mapa).txt).toBe(ja);
  });

  it('staff do save: os atributos em inglês chegam ao staff do jogo (não ficam todos em 1)', () => {
    const mapa = 'liga,id_clube_folhas,nome_no_jogo,clube_fm27,estado\nPOR1,POR1-01,Clube A,FC A,ok\n';
    const cab = 'nome,clube,liga_futceo,funcao,equipa,CA,idade,fm_uid,tactical_knowledge,working_with_youngsters,people_management,motivating,adaptability,attacking,defending,fitness,possession,technical,tactical,determination,authority';
    const staff = `${cab}\nAdj,FC A,POR1,treinador adjunto,principal,120,40,77,15,12,14,16,13,11,12,10,13,14,15,17,18\n`;
    const l = ligarStaffAoMapa(staff, mapa);
    expect(l.txt.split('\n')[0]).toContain('conhecimento_tatico');
    const r = converterStaffFm(l.txt, new Map([['POR1-01', 'por_001']]), new Map([['por_001', 'por']]));
    const linha = r.staff.get('por')![0];
    const c = Object.fromEntries(CAB_STAFF.map((k, i) => [k, linha[i]]));
    expect(c.funcao).toBe('treinador_assistente');
    expect(c.conhecimento_tactico).toBe('15');
    expect(c.motivacao).toBe('16');
    expect(Number(c.nivel)).toBeGreaterThan(10);
  });

  it('Fase 2: edicoes.json e logos/ sobre os dados já importados (fotos guardadas como imagens, edições juntas, logos substituídos)', () => {
    const camada: Record<string, string> = {
      '/packs-fm27/POR1/players.csv': 'fm_uid,nome\n123,Jogador A\n',
      '/packs-fm27/POR1/clubes.csv': 'id,liga,pais,nome,nome_curto,fm27\nc1,POR1,POR,Clube A,CA,FC A\n',
      '/packs-fm27/_fm27/assinatura.json': '{"assinatura":"abc"}',
      '/packs-fm27/_fm27/edicoes.json': JSON.stringify({ versao: 1, jogador: { '777': { foto: 'edicoes/j/777.webp' } }, staff: {}, clube: {}, staffPorNome: {}, novos: {}, importado: [] }),
    };
    const imagens = { 'edicoes/j/777.webp': new Uint8Array([9]), 'logos/velho.png': new Uint8Array([8]), 'logos/logos_mapa.csv': new Uint8Array([7]) };
    const edicoes = JSON.stringify({
      tipo: 'futceo_edicoes', gerado: '2026-12-01',
      edicoes: { jogador: { '123': { foto: 'data:image/webp;base64,AAEC', nome: 'Novo Nome' }, '999': { nome: 'Sem dono' } } },
      staff_por_nome: { 'José Mourinho': { foto: 'data:image/png;base64,AQID' } },
    });
    const logos = new Map([['logos_mapa.csv', strToU8('tipo,id,nome,ficheiro\nclube,POR1-01,Clube A,clubes/POR1-01.png\n')], ['clubes/POR1-01.png', new Uint8Array([5, 5])]]);
    const r = importarDadosReais({ textos: {}, edicoes, logos }, [], '2026-07-01', { camada, imagens });
    expect(r.relatorio).toBeNull();
    expect(r.ficheiros['/packs-fm27/POR1/players.csv']).toBe(camada['/packs-fm27/POR1/players.csv']);
    const ind = JSON.parse(r.ficheiros['/packs-fm27/_fm27/edicoes.json']);
    expect(ind.jogador['123']).toEqual({ foto: 'edicoes/j/123.webp', nome: 'Novo Nome' });
    expect(ind.jogador['777'].foto).toBe('edicoes/j/777.webp');
    expect(ind.staffPorNome['jose mourinho'].foto).toBe('edicoes/n/jose-mourinho.png');
    expect([...r.imagens['edicoes/j/123.webp']]).toEqual([0, 1, 2]);
    expect([...r.imagens['edicoes/n/jose-mourinho.png']]).toEqual([1, 2, 3]);
    expect(r.imagens['edicoes/j/777.webp']).toBeDefined();
    expect(r.imagens['logos/velho.png']).toBeUndefined();
    expect(Object.keys(r.imagens).filter((k) => k.startsWith('logos/')).sort()).toEqual(['logos/clubes/POR1-01.png', 'logos/logos_mapa.csv']);
    expect(r.resumo).toMatchObject({ assinatura: 'abc', jogadores: 1, clubes: 1, logos: 1, edicoes: { jogadores: 3, staffPorNome: 1, fotos: 3 } });
    expect(r.resumo.avisos.join(' ')).toContain('jogador 999');
    // Logos sem o mapa: ficam os anteriores, com aviso.
    const sem = importarDadosReais({ textos: {}, edicoes: null, logos: new Map([['a.png', new Uint8Array([1])]]) }, [], '2026-07-01', { camada, imagens });
    expect(sem.imagens['logos/velho.png']).toBeDefined();
    expect(sem.resumo.avisos.join(' ')).toContain('logos_mapa.csv');
    expect(sem.ficheiros['/packs-fm27/_fm27/edicoes.json']).toBe(camada['/packs-fm27/_fm27/edicoes.json']);
  });

  it('a marca de runtime liga a fonte real e guarda a camada', () => {
    expect(dadosReaisActivos()).toBe(false);
    definirDadosReais({ '/packs-fm27/_fm27/assinatura.json': '{}' });
    expect(dadosReaisActivos()).toBe(true);
    expect(Object.keys(ficheirosDadosReais()!)).toEqual(['/packs-fm27/_fm27/assinatura.json']);
    delete (globalThis as { __futceoDadosReais?: unknown }).__futceoDadosReais;
  });
});
