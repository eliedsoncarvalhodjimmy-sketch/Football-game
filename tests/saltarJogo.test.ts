// «Saltar para o fim» (19/12/2026): o jogo 2D por blocos dá o mesmo resultado; saltar acaba logo e fica coerente.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { prepararLados } from '../src/match/rapido.ts';
import { configJogo2D, jogarCompleto, iniciarJogoCompleto, type PedacoFilme } from '../src/match/jogo2d.ts';
import { Rng } from '../src/core/rng.ts';
import { diaInicioMundo } from '../src/engine/world.ts';

describe('saltar para o fim', () => {
  it('por blocos = de seguida; saltar acaba em menos de 1 s com golos coerentes', async () => {
    const s = new Sessao(fontePacotes()); await s.novoMundo(2026);
    const w = s.w!, dia = diaInicioMundo() + 40, liga = w.ligaPorId('POR1');
    const [casa, fora] = prepararLados(w, liga.clubes[0], liga.clubes[7], dia, Rng.de(1, 'cj', 0));
    const cfg = configJogo2D(w, casa, fora, false, dia, 'saltar0');
    const inteiro = jogarCompleto(cfg);
    const jg = iniciarJogoCompleto(cfg);
    while (!jg.acabou) jg.avancar(900);
    expect(JSON.stringify(jg.resumo())).toBe(JSON.stringify(inteiro));

    const pedacos: PedacoFilme[] = [];
    const j2 = iniciarJogoCompleto(cfg, { cabecalho: () => {}, pedaco: (p) => pedacos.push(p) });
    j2.avancar(600 * 30);
    const t0 = performance.now();
    j2.terminarRapido();
    const r = j2.resumo();
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(j2.acabou).toBe(true);
    expect(pedacos[pedacos.length - 1].fim).toBe(true);
    for (const e of [0, 1]) {
      expect(r.marcadores[e].length).toBe(r.golos[e]);
      expect(r.remates[e]).toBeGreaterThanOrEqual(r.golos[e]);
    }
    const golosFilme = pedacos.flatMap((p) => p.eventos).filter((x) => x[1] === 'golo').length;
    expect(golosFilme).toBe(r.golos[0] + r.golos[1]);
    // Todos os jogadores com nota e minutos até ao fim.
    expect((r.notas?.[0].length ?? 0) + (r.notas?.[1].length ?? 0)).toBeGreaterThanOrEqual(22);
  }, 300000);

  it('na sessão: o jogo preparado antes do dia é o que conta', async () => {
    const a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[4].id, { nome: 'Teste', perfilDono: 'dono-banca' });
    let feitos = 0, saltou = false;
    const motor = a.w!.motor!, sugestao = { formacao: '4-3-3' };
    for (let k = 0; k < 120 && feitos < 2; k++) {
      let blocos = 0;
      // Com uma sugestão ao treinador (30/12/2026): o jogo prepara-se na mesma e a sugestão só se gasta no próprio jogo.
      if (feitos === 1 && !motor.sugestao) motor.sugestao = sugestao;
      const rel = motor.relacao, foto = JSON.stringify(rel), dec = motor.ultimaDecisao;
      await a.prepararJogo2D(async () => { if (++blocos === 5 && feitos === 1) { a.saltarJogo = true; saltou = true; } });
      const pre = a.pre2d;
      if (feitos === 1) { expect(motor.sugestao).toBe(sugestao); expect(motor.relacao).toBe(rel); expect(JSON.stringify(rel)).toBe(foto); expect(motor.ultimaDecisao).toBe(dec); }
      // O resto do dia pode mexer na condição de alguém (30/12/2026): o jogo visto continua a ser o que conta, sem se jogar outra vez.
      if (pre) { const st = a.w!.jogadores!; for (const j of a.w!.plantel[a.clube]) st.condicao[j] = Math.max(40, st.condicao[j] - (j % 2 ? 45 : 5)); }
      a.avancarDia();
      if (!pre) continue;
      expect(a.registo!.jogos2d![pre.chave]).toBe(pre.resumo);
      expect(a.ultimoJogo2D!.config).toBe(pre.config);
      if (feitos === 1) { expect(motor.sugestao).toBeNull(); expect(motor.ultimaDecisao).not.toBe(dec); }
      // Quem jogou no ecrã é quem fica com o jogo na ficha.
      for (const e of [0, 1] as const) for (const [j] of pre.resumo.minutos[e]) if (a.w!.jogadores!.clube[j] === a.clube) expect(a.w!.jogadores!.ultimoJogo[j]).toBe(a.ultimoJogo2D!.dia);
      feitos++;
    }
    expect(feitos).toBe(2);
    expect(saltou).toBe(true);
  }, 600000);
});
