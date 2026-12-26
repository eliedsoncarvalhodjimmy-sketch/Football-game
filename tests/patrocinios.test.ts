// Propostas de patrocínio do director comercial (pedido do utilizador, 21/12/2026).
import { describe, expect, it, beforeAll } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { F, N_F } from '../src/economia/adeptos22.ts';
import { prepararPropostas, bonusTermos } from '../src/economia/patrociniosUtil.ts';
import { PROPOSTAS_PATROCINIO as PP } from '../src/config/patrocinios.ts';
import type { World } from '../src/engine/world.ts';
import { ateJulho } from './helpers.ts';

let a: Sessao, w: World, c: number;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  ateJulho(a);
  w = a.w!;
  c = w.motor!.clubeUtilizador;
}, 120000);

describe('propostas de patrocínio do director comercial', () => {
  it('opções (renovar, fixo alto, por objectivos) com bónus; o nível do director mexe nos valores', () => {
    const x = w.economia!.clubes.p22, o = c * N_F, ano = w.epoca;
    x[o + F.PRINC_FIM] = ano; x[o + F.KIT_FIM] = ano + 3; x[o + F.SEC_FIM] = ano + 2;
    const ps = prepararPropostas(w, c, a.hoje);
    expect(ps.map((p) => p.tipo)).toEqual(['principal']);
    const p = ps[0];
    expect(p.opcoes.map((op) => op.id)).toEqual(PP.opcoes.map((op) => op.id));
    expect(p.opcoes.every((op) => op.valor > 0 && op.anos >= 3)).toBe(true);
    expect(p.opcoes[2].ucl).toBeGreaterThan(p.opcoes[0].ucl);
    expect(p.opcoes[1].valor).toBeGreaterThan(p.opcoes[2].valor);
    // Director melhor → valores maiores (na mesma proporção).
    const dc = w.economia!.staff.membros(c, 'diretor_comercial')[0];
    if (dc) {
      const antes = dc.atributos.negociacao;
      dc.atributos.negociacao = 20;
      const alto = prepararPropostas(w, c, a.hoje)[0];
      dc.atributos.negociacao = 1;
      const baixo = prepararPropostas(w, c, a.hoje)[0];
      dc.atributos.negociacao = antes;
      expect(alto.opcoes[0].valor).toBeGreaterThan(baixo.opcoes[0].valor * 1.15);
    }
  });

  it('bónus próprios: Champions ou Liga Europa (não os dois) e título', () => {
    const x = w.economia!.clubes.p22, o = c * N_F, ano = w.epoca;
    const t = [{ tipo: 'principal' as const, ate: ano + 2, ucl: 0.3, uel: 0.1, titulo: 0.2 }];
    const v = x[o + F.PRINC];
    expect(bonusTermos(w, c, ano, t, { ucl: true, uel: false, campeao: true })).toBeCloseTo(v * 0.5);
    expect(bonusTermos(w, c, ano, t, { ucl: false, uel: true, campeao: false })).toBeCloseTo(v * 0.1);
    expect(bonusTermos(w, c, ano + 3, t, { ucl: true, uel: false, campeao: true })).toBe(0);
  });

  it('mensagem nas Reuniões; o presidente escolhe e a escolha vale no fecho da época (com os bónus próprios a seguir)', () => {
    const e = w.economia!, x = e.clubes.p22, o = c * N_F, ano = w.epoca;
    x[o + F.PRINC_FIM] = ano;
    w.gabinete!.patrocinios(a.hoje);
    const m = w.gabinete!.mensagens.find((k) => k.tipo === 'patrocinio');
    expect(m?.patroc).toBe(ano);
    const v = a.vista({ ecra: 'reunioes' }) as { dados: { mensagens: { tipo: string; patroc: { tipo: string; opcoes: unknown[] }[] | null }[] } };
    expect(v.dados.mensagens.find((k) => k.tipo === 'patrocinio')?.patroc?.[0].opcoes.length).toBe(3);
    a.comando({ tipo: 'patrocinio', contrato: 'principal', opcao: 2 });
    const esc = e.patrocPropostas.find((p) => p.tipo === 'principal')!;
    expect(esc.escolha).toBe(2);
    const alvo = esc.opcoes[2];
    while (w.epoca === ano) a.avancar();
    const x2 = w.economia!.clubes.p22; // o vector pode ser realocado
    expect(x2[o + F.PRINC]).toBe(alvo.valor);
    expect(x2[o + F.PRINC_FIM]).toBe(ano + alvo.anos);
    expect(e.patrocTermos.find((t) => t.tipo === 'principal')?.ucl).toBe(alvo.ucl);
    expect(e.patrocPropostas.some((p) => p.ano === ano)).toBe(false);
  }, 900000);
});
