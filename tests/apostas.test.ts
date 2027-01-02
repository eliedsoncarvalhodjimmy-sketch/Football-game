// 30/12/2026: o treinador que aceita «Utilizar mais» ou «Apostar nos jovens da academia» cumpre: titularidades, banco e entradas.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { ORIENTACOES } from '../src/config/balneario.ts';
import { doGrupo, quotaTitular } from '../src/balneario/apostas.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { prepararLados } from '../src/match/rapido.ts';
import { configJogo2D, jogarCompleto } from '../src/match/jogo2d.ts';
import { Rng } from '../src/core/rng.ts';

const A = ORIENTACOES.aposta;
describe('Apostas do treinador', () => {
  it('quota: mais titularidades a quem está perto do nível; em parte vale metade; recusado, nada', () => {
    expect(quotaTitular(0, 'aceita')).toBe(0.8); expect(quotaTitular(14, 'aceita')).toBe(0.4); expect(quotaTitular(40, 'aceita')).toBe(0.25);
    expect(quotaTitular(14, 'parcial')).toBeCloseTo(0.2); expect(quotaTitular(0, 'ignora')).toBe(0);
  });

  it('um Sub-21 pedido pelo nome e os jovens da academia jogam mesmo; retirar o pedido acaba com isso', async () => {
    const antes = JOGO_2D.activo; (JOGO_2D as { activo: boolean }).activo = false;
    try {
      const s = new Sessao(fontePacotes()), ps = await s.novoMundo(2026);
      s.comecar(ps.find((p) => p.id === 'por')!.ligas[0].clubes[4].id, { nome: 'T', perfilDono: 'dono-banca' });
      const ate = (m: number, d: number) => { while (s.hoje < Date.UTC(2026, m, d) / 864e5) s.avancarDia(); };
      ate(8, 1);
      const w = s.w!, c = s.clube, st = w.jogadores!, m = w.motor!, ac = w.academia!, base = { dia: s.hoje, treinador: m.treinadores[c].id };
      const livre = (j: number) => st.clube[j] === c && st.idade(j, s.hoje) >= 17 && POSICOES[st.posNat[j]] !== 'GR' && st.indisponivelAte[j] <= s.hoje && st.suspensao[j] === 0;
      const alvo = ac.sub21[c].filter(livre).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0], t0 = st.eTitular[alvo], j0 = st.eJogos[alvo];
      // Aparece na lista de quem se pode pedir, e o comando aceita-o.
      const v = s.vista({ ecra: 'tactica' }); if (v.ecra !== 'tactica') throw new Error();
      expect(v.dados.juniores.some((x) => x.id === st.ids[alvo] && x.escalao === 'Sub-21')).toBe(true);
      s.comando({ tipo: 'orientar', orientacao: 'jogador', activa: true, jogador: st.ids[alvo] });
      const o = m.orientacoes.find((x) => x.tipo === 'jogador')!;
      if (o.decisao !== 'aceita') { expect(o.motivo).toBeTruthy(); delete o.motivo; }
      o.decisao = 'aceita';
      ate(9, 20);
      expect(o.jogos!).toBeGreaterThanOrEqual(4);
      // Usado em todos os jogos em que podia jogar, e de início pelo menos na parte prometida menos um jogo.
      expect(o.usados).toBe(o.jogos); expect(st.eJogos[alvo] - j0).toBe(o.usados); expect(st.eTitular[alvo] - t0).toBe(o.tit);
      expect(o.tit!).toBeGreaterThanOrEqual(Math.floor(A.jogador.quota[A.jogador.quota.length - 1][1] * o.jogos!));
      const v2 = s.vista({ ecra: 'tactica' }); if (v2.ecra !== 'tactica') throw new Error();
      expect(v2.dados.orientacoes[0].promessa).toContain('10 jogos'); expect(v2.dados.orientacoes[0].conta).toContain('minutos');

      // Grupo: jovens da academia no onze e a entrar em cada jogo.
      s.comando({ tipo: 'orientar', orientacao: 'jogador', activa: false, jogador: st.ids[alvo] });
      expect(m.orientacoes.length).toBe(0);
      const g: (typeof m.orientacoes)[number] = { ...base, tipo: 'academia', decisao: 'aceita' };
      m.orientacoes.push(g); ate(10, 25);
      expect(g.jogos!).toBeGreaterThanOrEqual(3); expect(g.tit!).toBeGreaterThanOrEqual(g.jogos!); expect(g.usados!).toBeGreaterThanOrEqual(2 * g.jogos!);

      // Motor 2D: os prometidos do banco entram mesmo, a tempo de jogar.
      const adv = w.ligaPorId('POR1').clubes.find((x) => x !== c)!, dia = s.hoje + 1, [casa, fora] = prepararLados(w, c, adv, dia, Rng.de(1, 'ap', 0));
      const cfg = configJogo2D(w, casa, fora, false, dia, 'aposta'), r = jogarCompleto(cfg);
      expect(cfg.entram![0].length).toBeGreaterThan(0); expect(cfg.entram![1].length).toBe(0);
      for (const id of cfg.entram![0]) { const e = r.entradas![0].find(([j]) => `j${j}` === id); expect(e, id).toBeTruthy(); expect(90 - e![2]).toBeLessThanOrEqual(A.minuto + 3); }
      // E em qualquer jogo, mesmo sem paragens à hora da troca (01/01/2027).
      for (const q of [3, 11, 21]) {
        const g2 = configJogo2D(w, casa, fora, false, dia, `aposta${q}`), r2 = jogarCompleto(g2);
        for (const id of g2.entram![0]) { const e = r2.entradas![0].find(([j]) => `j${j}` === id); expect(e, `${q} ${id}`).toBeTruthy(); expect(90 - e![2], `${q} ${id}`).toBeLessThanOrEqual(A.minuto + 3); }
      }
      // Nem quando o guarda-redes tem os minutos limitados: a troca dele não gasta a do jovem (02/01/2027).
      for (const q of [22, 40, 51]) {
        const g3 = configJogo2D(w, casa, fora, false, dia, `aposta${q}`), gr = g3.equipas[0].jogadores.find((p) => p.pos === 'GR')!;
        g3.saida = { ...g3.saida, [gr.id]: [1, 1, 45] };
        const r3 = jogarCompleto(g3);
        for (const id of g3.entram![0]) { const e = r3.entradas![0].find(([j]) => `j${j}` === id); expect(e, `${q} ${id}`).toBeTruthy(); expect(90 - e![2], `${q} ${id}`).toBeLessThanOrEqual(A.minuto + 3); }
      }
      expect(casa.escolha.onze.jogadores.some((j) => doGrupo(w, c, dia, 'academia', j))).toBe(true);
      // Sem pedidos, nada muda na escolha.
      m.orientacoes = [];
      const [semPedido] = prepararLados(w, c, adv, dia, Rng.de(1, 'ap', 0));
      expect(semPedido.escolha.entram).toBeUndefined(); expect(semPedido.orient?.apostar).toBeUndefined();
    } finally { (JOGO_2D as { activo: boolean }).activo = antes; }
  }, 600000);
});
