// Interesse do jogador numa venda (19/12/2026, pedido do utilizador): o clube recusa vender quando o jogador não quer ir
// (destino pouco atractivo, sem espaço no plantel); quem quer sair pressiona o clube (preço mais baixo; recusar baixa a moral).
import { expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { Rng } from '../src/core/rng.ts';
import { DECISAO, INTERESSE_VENDA as IV } from '../src/config/decisaoJogador.ts';

it('o vendedor recusa quando o jogador não quer ir; quem quer sair pressiona (IA e utilizador)', async () => {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  const w = a.w!, m = w.mercado!, st = w.jogadores!, u = a.clube;
  for (let k = 0; k < 10 && !m.janelaAberta(u, a.hoje); k++) a.avancar();
  const dia = a.hoje;
  expect(m.janelaAberta(u, dia)).toBe(true);
  const emLiga = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0 && c !== u);
  const grande = emLiga.reduce((x, y) => (w.reputacao[y] > w.reputacao[x] ? y : x));
  const pequeno = emLiga.reduce((x, y) => (w.reputacao[y] < w.reputacao[x] ? y : x));
  const estrela = m.plantel(grande).reduce((x, y) => (st.ovrNat(y) > st.ovrNat(x) ? y : x));
  // Estrela de um gigante para o clube mais pequeno do mundo: não quer ir, o vendedor recusa logo.
  const it0 = m.interesseJogador(estrela, pequeno, dia, 'transferencia');
  expect(it0.quer).toBe(false);
  expect(it0.clube).toBeLessThan(-IV.margem_recusa - 1);
  const n = m.abrir('transferencia', estrela, pequeno, dia, 1e8, 2e8, Rng.de(1, 'a'))!;
  m.ronda(n, Rng.de(1, 'b'));
  expect(n.estado).toBe('falhou');
  expect(n.motivo).toMatch(/recusa vender/);
  // O mesmo pelo utilizador: o clube nem negocia.
  a.comando({ tipo: 'negociar', jogador: st.ids[estrela], negocio: 'transferencia' });
  const nu = m.util!.negs.at(-1)!;
  expect(nu.fase).toBe('rompeu');
  expect(nu.fala).toMatch(/Não vendemos/);

  // Quer sair (descontente): pressiona; o pedido desce face ao mesmo negócio sem pressão.
  const vend = emLiga.find((c) => c !== grande && c !== pequeno && w.reputacao[c] < w.reputacao[grande] - 20)!;
  const j = m.plantel(vend).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[3];
  const pedidoSem = (() => {
    const t = m.abrir('transferencia', j, grande, dia, 1e4, 1e4, Rng.de(2, 'a'))!;
    t.interesseVisto = true; m.ronda(t, Rng.de(2, 'b')); const p = t.pedido; m.negocios.splice(m.negocios.indexOf(t), 1); return p;
  })();
  m.contratos.descontentamento[j] = 90;
  expect(m.interesseJogador(j, grande, dia, 'transferencia').quer).toBe(true);
  const t = m.abrir('transferencia', j, grande, dia, 1e4, 1e4, Rng.de(2, 'a'))!;
  m.ronda(t, Rng.de(2, 'b'));
  expect(t.pressao).toBe(true);
  expect(t.rondas.some((r) => /pressiona/.test(r.texto))).toBe(true);
  expect(t.pedido).toBeLessThan(pedidoSem);

  // Jogador do utilizador que quer sair: a oferta mostra a pressão; recusar baixa a moral e sobe o descontentamento.
  const meu = m.plantel(u).sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[5];
  m.contratos.descontentamento[meu] = 50; m.contratos.listado[meu] = 2;
  const moral0 = st.moral[meu];
  const o = m.abrir('transferencia', meu, grande, dia, 1e6, 2e6, Rng.de(3, 'a'))!;
  m.ronda(o, Rng.de(3, 'b'));
  expect(o.aguardaUtilizador).toBe(true);
  expect(o.pressao).toBe(true);
  m.util!.responder(o.id, 'recusar');
  m.ronda(o, Rng.de(3, 'c'));
  expect(o.estado).toBe('falhou');
  expect(st.moral[meu]).toBeLessThan(moral0);
  expect(m.contratos.descontentamento[meu]).toBe(50 + IV.descontentamento_recusa);
}, 300000);
