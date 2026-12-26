// Escritório (pedido do utilizador, 21/12/2026): histórico de transferências do clube por época e selo «Jovem da Academia».
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { historicoTransferencias } from '../src/jogo/vistasA4.ts';
import { linhaJogador, vistaJogador } from '../src/jogo/vistas.ts';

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

  it('selo «Jovem da Academia»: só para jogadores do clube do utilizador formados nele', () => {
    const m = w.mercado!, st = w.jogadores!, c = w.ligaPorId('POR1').clubes[0];
    const [j, k] = m.plantel(c);
    const fc = m.contratos.formadoClube, g = [fc[j], fc[k]];
    fc[j] = c; fc[k] = c === 0 ? 1 : 0;
    const dia = D(2026, 7, 10), u = w.motor!.clubeUtilizador, outro = w.ligaPorId('ESP1').clubes[0];
    w.motor!.clubeUtilizador = c;
    expect(linhaJogador(w, j, dia).academia).toBe(true);
    expect(linhaJogador(w, k, dia).academia).toBeUndefined();
    // Formado no clube onde está, mas o clube não é o do utilizador: sem selo na linha e na ficha.
    w.motor!.clubeUtilizador = outro;
    expect(linhaJogador(w, j, dia).academia).toBeUndefined();
    expect(vistaJogador(w, j, dia, outro).linha.academia).toBeUndefined();
    w.motor!.clubeUtilizador = u;
    [fc[j], fc[k]] = g;
    expect(st.clube[j]).toBe(c);
  });
});
