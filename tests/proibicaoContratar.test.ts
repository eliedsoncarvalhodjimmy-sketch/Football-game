// 18/12/2026 (regras do utilizador): proibição de contratar só com insolvência ou dívida a clubes e atletas acima de 1,5× a
// receita, e acaba logo que regulariza; vale para a IA e para o utilizador (vender e emprestar continuam); restrição do fair
// play também para o utilizador; compras a Sub-21/Sub-18 de outros clubes entram no escalão, fora das regras de inscrição
// da equipa principal; despromoções com queda da moral.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { proibicaoContratar, dividaClubesAtletas, restricoesMercado } from '../src/club/proibicao.ts';
import { novoContrato } from '../src/economia/dividas.ts';
import { PROIBICAO_CONTRATAR } from '../src/config/divida.ts';
import { DESPROMOCAO, ESCALOES, LIMITES_JUVENIS } from '../src/config/academia.ts';
import { ESC } from '../src/academia/academia.ts';
import { vistaMercado } from '../src/jogo/vistasA3.ts';
import type { Negocio } from '../src/mercado/mercado.ts';
import { ateJulho } from './helpers.ts';

async function sessao() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  ateJulho(a); // Julho: janela aberta
  return a;
}

describe('proibição de contratar e escalões jovens (18/12/2026)', () => {
  it('dívida a clubes e atletas > 1,5× proíbe (IA e utilizador) e acaba ao regularizar; a dívida ao banco não proíbe', async () => {
    const a = await sessao();
    const w = a.w!, e = w.economia!, s = e.clubes, m = w.mercado!, u = m.util!, c = a.clube, st = w.jogadores!;
    const dia = a.sim!.segunda;
    const r = s.receitaPrevista[c];
    // Dívida ao banco muito alta: não proíbe.
    s.dividaBanco[c] = 2 * r;
    expect(proibicaoContratar(e, c)).toBeNull();
    // Dívida a clubes e atletas acima do limite: proíbe.
    const k = novoContrato(`d${c}-proib`, 'clubes', (PROIBICAO_CONTRATAR.divida_clubes_atletas + 0.2) * r - dividaClubesAtletas(e, c), 0.005, 24, dia, 'manual');
    e.dividas.porClube[c] = [...e.dividas.de(c), k];
    expect(proibicaoContratar(e, c)?.motivo).toBe('divida_clubes');
    const alvo = m.plantel(w.ligaPorId('ESP1').clubes[5]).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[5];
    expect(() => u.abrir(alvo, 'transferencia', dia)).toThrow(/Proibição de contratar/);
    expect(m.abrir('transferencia', alvo, c, dia, 1e6, 2e6, Rng.de(1, 't'))).toBeNull();
    expect(vistaMercado(w, c, dia).restricoes[0]).toMatch(/Proibição de contratar/);
    // Vender continua possível.
    expect(() => u.listar(m.plantel(c)[0], true)).not.toThrow();
    // Paga: a proibição acaba logo.
    k.capital = 0;
    expect(proibicaoContratar(e, c)).toBeNull();
    expect(restricoesMercado(w, c)).toEqual([]);
  }, 120000);

  it('restrição do fair play vale para o utilizador: só gasta o que vender na janela', async () => {
    const a = await sessao();
    const w = a.w!, e = w.economia!, m = w.mercado!, u = m.util!, c = a.clube;
    e.restricaoMercado.set(c, w.epoca);
    expect(m.margemRestricaoFfp(c)).toBe(0);
    expect(() => u.verificarFfp(1e6)).toThrow(/fair play/);
    expect(restricoesMercado(w, c).some((t) => t.includes('fair play'))).toBe(true);
  }, 120000);

  it('compra a um Sub-21 de outro clube: entra no Sub-21 mesmo com a equipa principal cheia', async () => {
    const a = await sessao();
    const w = a.w!, m = w.mercado!, ac = w.academia!, c = a.clube, st = w.jogadores!;
    const dia = a.sim!.segunda;
    const vend = w.ligaPorId('ESP1').clubes[3];
    const j = ac.sub21[vend].find((x) => st.clube[x] === vend)!;
    expect(j).toBeDefined();
    // Equipa principal cheia: as regras de inscrição travariam um jogador da equipa principal.
    const max = w.ligas[w.liga[c]].regras.plantel?.max ?? 35;
    const outros = w.ligaPorId('ENG1').clubes.flatMap((x) => m.plantel(x)).slice(0, Math.max(0, max - m.plantel(c).length));
    for (const x of outros) { w.plantel[st.clube[x]] = w.plantel[st.clube[x]].filter((y) => y !== x); st.clube[x] = c; w.plantel[c].push(x); }
    expect(m.podeInscrever(j, c)).toMatch(/plantel cheio/);
    while ((ac.sub21[c]?.length ?? 0) >= ESCALOES.sub21.maximo) ac.libertar(ac.sub21[c][0], dia);
    expect(m.escalaoJovemEntrada(j, c, 'transferencia')).toBe(ESC.sub21);
    expect(m.inscricaoEntrada(j, c, 'transferencia', true)).toBeNull();
    // Empréstimo não conta como contratação para o escalão: regras da equipa principal.
    expect(m.escalaoJovemEntrada(j, c, 'emprestimo')).toBe(0);
    const n: Negocio = { id: 9e6, tipo: 'transferencia', jogador: j, vendedor: vend, comprador: c, estado: 'registo', oferta: 1e5, pedido: 1e5, maximo: 1e5, salario: st.salario[j], estatuto: 'promessa', dia, inicio: dia, rondas: [] };
    m.concluir(n, Rng.de(1, 'teste-sub21'));
    expect(st.clube[j]).toBe(c);
    expect(ac.escalao[j]).toBe(ESC.sub21);
    expect(ac.sub21[c]).toContain(j);
    expect(w.plantel[c]).not.toContain(j);
  }, 120000);

  it('despromover: equipa principal → Sub-21 (até 21 anos e 3 mais velhos) e Sub-21 → Sub-18 (até 18), com queda da moral', async () => {
    const a = await sessao();
    const w = a.w!, ac = w.academia!, c = a.clube, st = w.jogadores!;
    const dia = a.sim!.segunda;
    while ((ac.sub21[c]?.length ?? 0) >= ESCALOES.sub21.maximo) ac.libertar(ac.sub21[c][0], dia);
    const pl = w.plantel[c].filter((x) => st.clube[x] === c);
    const velho = pl.find((x) => st.idade(x, dia) >= 23)!;
    // 31/12/2026: o Sub-21 aceita até 3 com mais de 21 anos; cheio, recusa.
    const m21 = ac.velhosSub21(c, dia), d = ac.despromocao(velho, dia);
    expect(m21 >= LIMITES_JUVENIS.velhos_maximo ? 'motivo' in d : 'para' in d).toBe(true);
    const novo = pl.filter((x) => st.idade(x, dia) < 22).sort((x, y) => st.ovrNat(x) - st.ovrNat(y))[0];
    if (novo === undefined) return;
    // Garante plantel acima do mínimo.
    if (pl.length <= DESPROMOCAO.plantel_minimo) return;
    st.moral[novo] = 15;
    a.comando({ tipo: 'despromover', jogador: st.ids[novo] });
    expect(ac.escalao[novo]).toBe(ESC.sub21);
    expect(w.plantel[c]).not.toContain(novo);
    expect(st.moral[novo]).toBeLessThanOrEqual(15 - DESPROMOCAO.moral_principal);
    expect(st.clube[novo]).toBe(c);
    const sub = ac.sub21[c].find((x) => st.idade(x, dia) < 19);
    if (sub !== undefined) {
      while ((ac.sub18[c]?.length ?? 0) >= ESCALOES.sub18.maximo) ac.libertar(ac.sub18[c][0], dia);
      ac.despromover(sub, dia);
      expect(ac.escalao[sub]).toBe(ESC.sub18);
    }
  }, 120000);
});
