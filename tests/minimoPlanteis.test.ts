// 19/12/2026 (utilizador): nenhum plantel (principal, Sub-21, Sub-18) fica com menos de 18 por decisão do presidente.
import { expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { DESPROMOCAO } from '../src/config/academia.ts';
import { ESC } from '../src/academia/academia.ts';

it('mínimo de 18 em cada plantel ao despromover e promover', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
  const w = a.w!, ac = w.academia!, c = a.clube;
  expect(DESPROMOCAO.plantel_minimo).toBe(18);
  ac.garantir();
  const s21 = ac.sub21[c], s18 = ac.sub18[c];
  // Corta os escalões a 18 para testar o limite.
  while (s21.length > 18) ac.libertar(s21[s21.length - 1], a.hoje);
  while (s18.length > 18) ac.libertar(s18[s18.length - 1], a.hoje);
  expect(s21.length).toBe(18);
  {
    const r = ac.despromocao(s21[0], a.hoje);
    expect('motivo' in r && r.motivo).toMatch(/Sub-21|Sub-18/);
    expect(() => a.comando({ tipo: 'promover', jogador: w.jogadores!.ids[s21[0]] })).toThrow(/Sub-21 não pode ficar com menos de 18/);
  }
  if (s18.length === 18) expect(() => ac.subirAoSub21(s18[0])).toThrow(/Sub-18 não pode ficar com menos de 18/);
  expect(ac.escalao[s21[0]]).toBe(ESC.sub21);
}, 300000);
