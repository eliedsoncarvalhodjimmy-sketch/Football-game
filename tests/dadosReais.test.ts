// Importação dos dados reais no aparelho (DECISIONS 290): leitura do zip, staff ligado pelo mapa, erros e camada em runtime.
// Só dados sintéticos: os ficheiros reais nunca entram no repositório.
import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { lerZipDadosReais, importarDadosReais, STAFF_SAVE } from '../src/dadosReais/importarZip.ts';
import { ligarStaffAoMapa } from '../src/fm27/staff.ts';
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
    const t = lerZipDadosReais(zip);
    expect(Object.keys(t).sort()).toEqual([F.mapa_clubes, F.jogadores, STAFF_SAVE].sort());
    expect(t[F.jogadores].startsWith('nome,')).toBe(true);
  });

  it('sem os três ficheiros obrigatórios a importação pára com a lista do que falta', () => {
    expect(() => importarDadosReais({ [F.jogadores]: 'x' }, [], '2026-07-01')).toThrow(/fm27_mapa_clubes\.csv, clubes_reais_folhas\.csv/);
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

  it('a marca de runtime liga a fonte real e guarda a camada', () => {
    expect(dadosReaisActivos()).toBe(false);
    definirDadosReais({ '/packs-fm27/_fm27/assinatura.json': '{}' });
    expect(dadosReaisActivos()).toBe(true);
    expect(Object.keys(ficheirosDadosReais()!)).toEqual(['/packs-fm27/_fm27/assinatura.json']);
    delete (globalThis as { __futceoDadosReais?: unknown }).__futceoDadosReais;
  });
});
