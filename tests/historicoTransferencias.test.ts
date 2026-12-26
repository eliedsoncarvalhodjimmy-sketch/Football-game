// Escritório (pedido do utilizador, 21/12/2026): histórico de transferências do clube por época e selo «Jovem da Academia».
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { historicoTransferencias } from '../src/jogo/vistasA4.ts';
import { linhaJogador, vistaJogador } from '../src/jogo/vistas.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { migrarNossaAcademia } from '../src/academia/nossaAcademia.ts';
import { ESC } from '../src/academia/academia.ts';
import { Rng } from '../src/core/rng.ts';

let w: World;
const D = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);
beforeAll(async () => { w = await mundo(); }, 60000);

describe('histórico de transferências', () => {
  it('agrupa por época (Julho–Junho), separa contratações, vendas e empréstimos e ignora acordos de pré-contrato', () => {
    const m = w.mercado!, st = w.jogadores!, c = w.ligaPorId('ENG1').clubes[0], o = w.ligaPorId('ESP1').clubes[0];
    const [a, b, x, y, z] = m.plantel(o).slice(0, 5);
    const guard = m.registo; m.registo = [];
    const r = (dia: number, tipo: 'transferencia' | 'emprestimo' | 'livre' | 'pre_contrato', j: number, de: number, para: number, fee: number) => m.registo.push({ dia, tipo, jogador: j, de, para, fee, valor: fee, idade: 25, ovr: 70 });
    r(D(2026, 8, 10), 'transferencia', a, o, c, 30e6);
    r(D(2027, 1, 20), 'emprestimo', b, o, c, 0);
    r(D(2027, 6, 30), 'transferencia', x, c, o, 12e6);
    r(D(2027, 7, 2), 'emprestimo', y, c, o, 0);
    r(D(2027, 7, 3), 'pre_contrato', z, o, c, 0);
    r(D(2027, 7, 4), 'transferencia', z, o, w.ligaPorId('ESP1').clubes[1], 5e6); // não é do clube
    const h = historicoTransferencias(w, c);
    m.registo = guard;
    expect(h.map((e) => e.epoca)).toEqual(['2027–28', '2026–27']);
    expect(h[1].linhas.map((l) => l.tipo)).toEqual(['contratacao', 'emp_chegada', 'venda']);
    expect(h[0].linhas.map((l) => l.tipo)).toEqual(['emp_saida']);
    expect(h[1].linhas[0]).toMatchObject({ nome: st.nomes[a], outro: w.clubes[o].nome, valor: 30e6 });
    expect(h[1].linhas[2]).toMatchObject({ nome: st.nomes[x], outro: w.clubes[o].nome, valor: 12e6 });
  });

  it('selo «Jovem da Academia»: Sub-21/Sub-18 iniciais do clube do utilizador e quem a academia recebe depois; fica até à reforma', async () => {
    const s = new Sessao(fontePacotes()), paises = await s.novoMundo(2026);
    s.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = s.w!, st = w.jogadores!, ac = w.academia!, k = w.mercado!.contratos, c = s.clube, dia = s.hoje, o = w.ligaPorId('ESP1').clubes[0];
    const selo = (j: number) => linhaJogador(w, j, dia).academia === true && vistaJogador(w, j, dia, c).linha.academia === true;
    const jovens = [...ac.sub21[c], ...ac.sub18[c]];
    expect(jovens.length).toBeGreaterThan(20);
    expect(jovens.every(selo)).toBe(true);
    // Equipa principal: ninguém, nem os que o início do mundo sorteia como formados no clube.
    const principal = w.mercado!.plantel(c);
    expect(principal.some((j) => k.formadoClube[j] === c)).toBe(true);
    expect(principal.some(selo)).toBe(false);
    // Academias dos outros clubes: nunca.
    expect([...ac.sub21[o], ...ac.sub18[o]].some(selo)).toBe(false);
    // Nova geração: só a nossa.
    const rng = Rng.de(1, 'teste-selo'), novo = (x: number) => ac.criarJovem(x, 16, { pot: 70, ovr18: 50 }, dia, rng, ESC.sub18, w.clubes[x].pais);
    const nosso = novo(c), deles = novo(o);
    expect(selo(nosso)).toBe(true);
    expect(selo(deles)).toBe(false);
    // Trazidos pelos olheiros de jovens (da academia de outro clube ou sem clube): com selo.
    const doOutro = ac.sub18[o][1], semClube = novo(o);
    ac.sair(semClube); st.clube[semClube] = -2; ac.missoes.externos.set(semClube, { ate: dia + 100 } as never);
    ac.missoes.missoes.push({ clube: c, nomes: [{ jogador: doOutro }, { jogador: semClube }] } as never);
    for (const j of [doOutro, semClube]) { expect(selo(j)).toBe(false); expect(typeof ac.missoes.contratar(c, j, dia)).toBe('number'); expect(selo(j)).toBe(true); }
    // Comprado no mercado para a nossa academia: sem selo. Vendido por nós: mantém-no.
    const comprado = ac.sub18[o][0], vendido = ac.sub18[c][0];
    w.mercado!.registo.push({ dia, tipo: 'transferencia', jogador: comprado, de: o, para: c, fee: 1e6, valor: 1e6, idade: 17, ovr: 50 });
    ac.entrarEscalao(comprado, c, ESC.sub18, dia); ac.transferirJovem(vendido, o, dia);
    expect(selo(comprado)).toBe(false);
    expect(selo(vendido)).toBe(true);
    // Gravação antiga (sem a marca): recupera os mesmos.
    const certos = [...k.nossaAcademia].sort((a, b) => a - b);
    k.nossaAcademia.clear(); migrarNossaAcademia(w, c);
    expect([...k.nossaAcademia].sort((a, b) => a - b)).toEqual(certos);
    // Retirado: perde-o.
    st.clube[vendido] = -2;
    expect(linhaJogador(w, vendido, dia).academia).toBeUndefined();
  }, 120000);
});
