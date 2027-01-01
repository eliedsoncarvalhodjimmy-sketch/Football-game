// Empréstimos do utilizador (16/12/2026): botão Emprestar (os clubes pedem os jogadores dele) e pedido de empréstimo
// que o clube dono pode recusar quando não lhe convém (titulares, jogadores feitos com que conta).
import { eJoia } from '../src/mercado/bomSenso.ts';
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { NEG_EMPRESTIMO } from '../src/config/negociacaoUtilizador.ts';

const dia1Ago = (ano: number) => Math.floor(Date.UTC(ano, 7, 1) / 864e5);
let w: World, sim: Simulador, cUtil: number;
const pedidosRecebidos = new Set<number>();
let postos: number[] = [];

beforeAll(async () => {
  w = await mundo();
  cUtil = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(cUtil);
  sim = new Simulador(w);
  const m = w.mercado!, st = w.jogadores!;
  m.util = new MercadoUtilizador(w, m, cUtil);
  while (sim.segunda < dia1Ago(2026) + 21) {
    if (!postos.length && m.janelaAberta(cUtil, sim.segunda + 3)) {
      // Os 4 jovens mais fracos do plantel ficam para empréstimo.
      postos = m.plantel(cUtil).filter((j) => st.idade(j, sim.segunda) <= 23).sort((a, b) => st.ovrNat(a) - st.ovrNat(b)).slice(0, 4);
      for (const j of postos) m.util.emprestar(j, true);
    }
    for (const n of m.negocios) if (n.tipo === 'emprestimo' && n.vendedor === cUtil) pedidosRecebidos.add(n.jogador);
    sim.simularSemana();
  }
}, 600000);

describe('empréstimos do utilizador', () => {
  it('o clube dono recusa emprestar um titular, mas empresta um jovem sem lugar', () => {
    const m = w.mercado!, st = w.jogadores!, u = m.util!, dia = sim.segunda;
    const outro = w.ligaPorId('POR1').clubes.find((c) => c !== cUtil && m.plantel(c).length > 18)!;
    const ord = m.plantel(outro).filter((j) => !m.contratos.emprestimo.has(j) && st.fimContrato[j] > dia + 400).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
    const estrela = ord[0];
    expect(u.recusaEmprestimo(estrela, dia)).toBe('é titular');
    const n = u.abrir(estrela, 'emprestimo', dia);
    expect(n.fase).toBe('rompeu');
    expect(n.fala).toMatch(/Não emprestamos/);
    // Um jogador feito, fora do onze, também fica (só os jovens ou os que o clube quer emprestar saem).
    const feito = ord.slice(11).find((j) => st.idade(j, dia) > NEG_EMPRESTIMO.recusa_idade_maxima && !m.contratos.listado[j] && !m.planos.excedente(outro, j) && !m.planos.porClube.get(outro)?.lugar.get(j)?.titular && !m.planos.porClube.get(outro)?.emprestar.includes(j));
    if (feito !== undefined) expect(u.recusaEmprestimo(feito, dia)).toBe('conta com ele no plantel');
    // Um jovem fora do onze (por OVR) e sem lugar de titular no plano, em qualquer clube da liga.
    let jovem: number | undefined;
    for (const c of w.ligaPorId('POR1').clubes) {
      if (c === cUtil || jovem !== undefined) continue;
      const todos = [...m.plantel(c)].sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
      jovem = todos.slice(11).find((j) => st.idade(j, dia) <= NEG_EMPRESTIMO.recusa_idade_maxima && !m.planos.porClube.get(c)?.lugar.get(j)?.titular && !m.contratos.emprestimo.has(j) && !eJoia(w, m, j, dia)); // (01/01/2027: uma jóia nem sempre se empresta)
    }
    expect(jovem).toBeDefined();
    expect(u.recusaEmprestimo(jovem!, dia)).toBeNull();
  });

  it('os jogadores postos para empréstimo recebem pedidos de outros clubes', () => {
    expect(postos.length).toBe(4);
    console.log(`pedidos de empréstimo recebidos: ${pedidosRecebidos.size} de ${postos.length}`);
    expect([...pedidosRecebidos].some((j) => postos.includes(j))).toBe(true);
  });
});
