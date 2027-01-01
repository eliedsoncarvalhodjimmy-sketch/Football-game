// 01/01/2027 (utilizador): o chefe de desenvolvimento juvenil sobe jovens ao Sub-21 e renova contratos quando se justifica, e avisa
// antes de outro clube abordar um jovem nosso (contrato profissional ou saída com compensação).
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ESC } from '../src/academia/academia.ts';
import { avisarAbordagem, chefeJuvenil, decidirAbordagem, diaAbordagens, mesChefeJuvenil, promocoes, renovacoes, sondagens } from '../src/academia/chefeJuvenil.ts';
import { vistaAcademia } from '../src/jogo/vistasA3.ts';
import { vistaReunioes } from '../src/jogo/vistaGabinete.ts';
import { N_ATR } from '../src/config/atributos.ts';
import { Rng } from '../src/core/rng.ts';
import { CHEFE_JUVENIL as C, ESCALOES, LIMITES_JUVENIS as LJ } from '../src/config/academia.ts';

const RNG = () => Rng.de(1, 'teste');

describe('chefe de desenvolvimento juvenil', () => {
  let a: Sessao, c: number;
  const w = () => a.w!, st = () => w().jogadores!, ac = () => w().academia!;
  /** Clube da IA muito maior e com dinheiro. */
  const grande = () => w().clubes.map((_, i) => i).filter((i) => i !== c && w().liga[i] >= 0 && w().economia!.clubes.caixa[i] > 2e7).sort((x, y) => w().reputacao[y] - w().reputacao[x])[0];
  const jovem = (esc: number, idade: number) => {
    const j = (esc === ESC.sub18 ? ac().sub18 : ac().sub21)[c].find((x) => Math.floor(st().idade(x, a.hoje)) >= idade && !ac().abordagens.some((q) => q.jogador === x) && !(st().salario[x] > 0 && esc === ESC.sub18) && w().mercado!.contratos.preContrato[x] < 0)!;
    st().salario[j] = 0; st().fimContrato[j] = 0;
    return j;
  };
  const livre = () => { ac().ultimaAbordagem = -1000; };

  beforeAll(async () => {
    a = new Sessao(fontePacotes());
    const paises = await a.novoMundo(2026);
    a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[8].id, { nome: 'T', perfilDono: 'dono-banca' });
    c = a.clube;
  }, 300000);

  it('sobe quem tem nível, com motivo, dentro dos limites, e respeita quem o presidente desceu', () => {
    expect(chefeJuvenil(w(), c)).toBeTruthy();
    // Folga no Sub-21 e um jovem claramente acima do escalão.
    while (ac().sub21[c].length > ESCALOES.sub21.maximo - 4) ac().libertar(ac().sub21[c].at(-1)!, a.hoje);
    const j = ac().sub18[c].find((x) => st().idade(x, a.hoje) >= 17)!;
    for (let k = 0; k < 40 && ac().conselho(j, a.hoje) !== 'promover_sub21' && ac().conselho(j, a.hoje) !== 'promover_principal'; k++) { const b = j * N_ATR; for (let i = 0; i < N_ATR; i++) st().atr[b + i] = Math.min(20, st().atr[b + i] + 1); st().recalcular(j); st().pot[j] = Math.max(st().pot[j], st().ovrNat(j) + 8); }
    ac().desceu = [{ jogador: j, dia: a.hoje - 10 }];
    expect(promocoes(w(), c, a.hoje).some((x) => x.jogador === j)).toBe(false);
    ac().desceu = [];
    const antes = ac().sub18[c].length, f = promocoes(w(), c, a.hoje);
    expect(f.some((x) => x.jogador === j && x.texto.length > 10)).toBe(true);
    expect(ac().escalao[j]).toBe(ESC.sub21);
    expect(f.length).toBeLessThanOrEqual(C.promover.maximo);
    expect(ac().sub18[c].length).toBe(antes - f.length);
    expect(ac().sub18[c].length).toBeGreaterThanOrEqual(LJ.minimo_sub18);
    expect(ac().sub21[c].length).toBeLessThanOrEqual(ESCALOES.sub21.maximo);
  });

  it('renova só quem tem futuro e acaba contrato, sem passar da folga salarial; desligado não faz nada', () => {
    const e = w().economia!.clubes, js = ac().sub21[c].filter((x) => st().clube[x] === c && w().mercado!.contratos.preContrato[x] < 0 && !w().mercado!.contratos.emprestimo.has(x)).slice(0, 2), [bom, fraco] = js;
    for (const j of js) { st().salario[j] ||= 30000; st().fimContrato[j] = a.hoje + 200; }
    st().pot[bom] = Math.round(ac().potencialEsperado(c, a.hoje)) + 6; st().pot[fraco] = st().ovrNat(fraco);
    const orc = e.orcSalarios[c];
    e.orcSalarios[c] = 0;
    const sal = st().salario[bom], ren0 = renovacoes(w(), c, a.hoje);
    for (const x of ren0) expect(st().salario[x.jogador]).toBeGreaterThan(0);
    if (!ren0.some((x) => x.jogador === bom)) expect(st().salario[bom]).toBe(sal);
    e.orcSalarios[c] = e.folha[c] + 5e6;
    st().fimContrato[bom] = a.hoje + 200;
    const q = w().mercado!.querSair(bom, c, a.hoje), r = renovacoes(w(), c, a.hoje);
    e.orcSalarios[c] = orc;
    expect(r.some((x) => x.jogador === bom)).toBe(!q);
    expect(r.some((x) => x.jogador === fraco)).toBe(false);
    for (const x of r) expect(st().fimContrato[x.jogador]).toBeGreaterThan(a.hoje + 200);
    a.comando({ tipo: 'chefeJuvenil', promover: false, renovar: false });
    expect(mesChefeJuvenil(w(), c, a.hoje)).toEqual([]);
    expect(vistaAcademia(w(), c, a.hoje).chefe).toMatchObject({ promover: false, renovar: false });
    a.comando({ tipo: 'chefeJuvenil', promover: true, renovar: true });
  });

  it('a proposta a um jovem sem contrato não avança: chega o aviso, e a mensagem traz a decisão', () => {
    livre();
    const j = jovem(ESC.sub18, 16), g = grande(), m = w().mercado!;
    expect(m.abrir('transferencia', j, g, a.hoje, 1e6, 0, RNG())).toBeNull();
    const ab = ac().abordagens.find((x) => x.jogador === j)!;
    expect(ab).toMatchObject({ clube: g, motivo: 'sem_contrato', prazo: a.hoje + C.abordagem.prazo_dias });
    expect(st().clube[j]).toBe(c);
    const msg = vistaReunioes(w(), c, a.hoje, 0).mensagens.find((x) => x.abord?.id === ab.id)!;
    expect(msg.titulo).toContain(st().nomes[j]);
    expect(vistaAcademia(w(), c, a.hoje).abordagens.length).toBe(1);
    // Contrato aceite: fica connosco com salário e prazo; a mensagem passa a dizer o que aconteceu.
    ab.p = 1;
    a.comando({ tipo: 'jovemAbordagem', id: ab.id, decisao: 'contrato' });
    expect(st().clube[j]).toBe(c);
    expect(st().salario[j]).toBe(ab.salario);
    expect(st().fimContrato[j]).toBe(ab.fim);
    const depois = vistaReunioes(w(), c, a.hoje, 0).mensagens.find((x) => x.id === msg.id)!;
    expect(depois.abord).toBeNull();
    expect(depois.abordRes).toContain('assinou connosco');
    expect(() => a.comando({ tipo: 'jovemAbordagem', id: ab.id, decisao: 'deixar' })).toThrow(/já foi resolvida/);
  });

  it('deixar ir, ou recusa do contrato: sai e o clube recebe a compensação', () => {
    for (const d of ['deixar', 'contrato'] as const) {
      livre();
      const j = jovem(ESC.sub18, 16), g = grande(), x = avisarAbordagem(w(), j, g, a.hoje, 'sem_contrato')!;
      x.p = 0;
      const caixa = w().economia!.clubes.caixa[c];
      const t = decidirAbordagem(w(), c, x.id, d, a.hoje);
      expect(st().clube[j]).toBe(g);
      expect(w().economia!.clubes.caixa[c] - caixa).toBeCloseTo(x.compensacao, 0);
      expect(t).toContain('compensação');
    }
  });

  it('com contrato a acabar, sai só no fim do contrato; sem resposta, o chefe cumpre o que aconselhou', () => {
    livre();
    const g = grande(), j = ac().sub21[c].find((x) => st().clube[x] === c && w().mercado!.contratos.preContrato[x] < 0 && !w().mercado!.contratos.emprestimo.has(x))!;
    st().salario[j] ||= 30000; st().fimContrato[j] = a.hoje + 150;
    const x = avisarAbordagem(w(), j, g, a.hoje, 'fim_contrato')!;
    expect(avisarAbordagem(w(), j, g, a.hoje, 'fim_contrato')).toBeNull(); // não se repete
    x.conselho = 'deixar';
    diaAbordagens(w(), c, x.prazo - 1);
    expect(ac().abordagens).toContain(x);
    diaAbordagens(w(), c, x.prazo);
    expect(ac().abordagens).not.toContain(x);
    expect(st().clube[j]).toBe(c);
    expect(w().mercado!.contratos.preContrato[j]).toBe(g);
  });

  it('menores de 16 anos sem contrato não são abordados', () => {
    livre();
    const j = jovem(ESC.sub18, 15);
    st().nasc[j] = a.hoje - 15.5 * 365.25;
    expect(w().mercado!.abrir('transferencia', j, grande(), a.hoje, 1e6, 0, RNG())).toBeNull();
    expect(ac().abordagens.length).toBe(0);
  });

  it('sondagens: no dia certo, algum clube maior ou parecido acaba por aparecer; nos outros dias não', () => {
    let n = 0;
    for (let k = 0; k < 24; k++) {
      livre(); ac().abordagens = [];
      const d = Math.floor(Date.UTC(2026, 6 + k, C.sondagem.dia) / 864e5);
      expect(sondagens(w(), c, d + 1)).toBeNull();
      const x = sondagens(w(), c, d);
      if (!x) continue;
      n++;
      expect(w().reputacao[x.clube]).toBeGreaterThanOrEqual(w().reputacao[c] - C.sondagem.margem_reputacao);
      if (st().idade(x.jogador, d) < 18) expect(w().clubes[x.clube].pais).toBe(w().clubes[c].pais);
      expect(x.p).toBeGreaterThanOrEqual(C.abordagem.minimo);
      expect(x.fim).toBeGreaterThan(d + 300);
    }
    ac().abordagens = [];
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(16);
  });
});
