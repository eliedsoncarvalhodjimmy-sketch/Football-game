// 31/12/2026: contrato negociado ao exercer a opção ou a obrigação de compra; pré-contrato assinado cumpre-se sempre;
// cláusulas de rescisão do plantel à vista.
import { beforeAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { baseEmprestimo } from '../src/mercado/emprestados.ts';
import { negociosDoComprador } from '../src/mercado/indiceNegocios.ts';
import { htmlClausulas } from '../src/ui/ecras.ts';
import { acoesJogador } from '../src/ui/ecrasA3.ts';
import { vistaJogador, vistaPlantel } from '../src/jogo/vistas.ts';
import { ESC } from '../src/academia/academia.ts';
import type { PropostaJogador } from '../src/mercado/mercadoUtilizador.ts';
import type { Simulador } from '../src/engine/simulador.ts';
import type { World } from '../src/engine/world.ts';

let a: Sessao, w: World, c: number;
type Priv = { mover(j: number, de: number, para: number, dia: number): void };
const DIA = (s: string) => Date.parse(s) / 864e5;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  while (a.hoje < DIA('2026-07-13')) a.avancar();
  w = a.w!; c = a.clube;
}, 240000);

const emprestar = (dono: number, opcao: number, obrigacao: boolean, ate: number, ordem: number) => {
  const m = w.mercado!, st = w.jogadores!;
  const j = m.plantel(dono).filter((x) => !m.contratos.emprestimo.has(x) && st.idade(x, a.hoje) < 28).sort((x, y) => st.ovrNat(x) - st.ovrNat(y))[ordem];
  (m as unknown as Priv).mover(j, dono, c, a.hoje);
  m.contratos.emprestimo.set(j, { dono, ate, salarioReceptor: 1, opcao, obrigacao, minutos: 0, base: baseEmprestimo(w, j), ovr0: st.ovrNat(j) });
  if (st.fimContrato[j] < ate + 300) st.fimContrato[j] = ate + 300;
  return j;
};
const negociosAbertos = (x: number) => negociosDoComprador(w.mercado!, x);
const vendavel = (j: number) => !w.mercado!.contratos.emprestimo.has(j) && w.mercado!.vendivelEm(j) <= a.hoje && w.mercado!.contratos.listado[j] !== 3 && !w.mercado!.inscricaoEntrada(j, c, 'transferencia', true);
const boa = (id: number, extra: Partial<PropostaJogador> = {}): PropostaJogador => {
  const p = w.mercado!.util!.negs.find((n) => n.id === id)!.pede!;
  return { papel: p.papel, anos: 3, salario: p.salario * 1.2, premio: p.premio * 1.5, agente: p.agente * 1.2, clausula: 0, bonus: null, ...extra };
};

describe('opção e obrigação de compra', () => {
  it('a opção: primeiro o contrato com o jogador; com acordo paga-se o valor fixado e valem os termos acordados', () => {
    const m = w.mercado!, st = w.jogadores!, u = m.util!, dono = w.ligaPorId('POR1').clubes.find((x) => x !== c)!, valor = 1_500_000;
    const j = emprestar(dono, valor, false, a.hoje + 200, 3), id = st.ids[j];
    const v = vistaJogador(w, j, a.hoje, c);
    expect(v.mercado!.opcaoCompra).toBe(valor);
    expect(acoesJogador(v.mercado, id, true)).toContain(`data-negociar="${id}:opcao"`);
    const n = u.abrir(j, 'opcao', a.hoje);
    expect(n.fase).toBe('jogador');
    expect(m.contratos.emprestimo.has(j)).toBe(true); // ainda nada se pagou
    // Proposta fraca: recusa, e continua emprestado.
    u.propostaJogador(n.id, { ...boa(n.id), salario: Math.round(n.pede!.salario * 0.75), premio: 0 }, a.hoje);
    expect(n.fase).toBe('jogador'); expect(st.clube[j]).toBe(c);
    const p = boa(n.id, { clausula: 0 });
    const caixa = w.economia!.clubes.caixa[dono];
    u.propostaJogador(n.id, p, a.hoje);
    if (n.fase === 'jogador') u.propostaJogador(n.id, { ...boa(n.id), clausula: Math.round((n.pede!.exige?.clausula?.maximo ?? 0) * 0.9) }, a.hoje);
    expect(n.fase, n.fala).toBe('concluida');
    expect(m.contratos.emprestimo.has(j)).toBe(false);
    expect(st.clube[j]).toBe(c); expect(m.plantel(c)).toContain(j);
    expect(st.salario[j]).toBe(n.ultimaJogador!.salario);
    expect(new Date(st.fimContrato[j] * 864e5).getUTCFullYear()).toBe(2029);
    expect(w.economia!.clubes.caixa[dono]).toBeGreaterThan(caixa);
    expect(m.registo.filter((x) => x.jogador === j).at(-1)).toMatchObject({ de: dono, para: c, fee: valor });
  });

  it('sem exercer a opção o jogador volta ao dono; a mensagem chega antes do fim com o botão', () => {
    const m = w.mercado!, st = w.jogadores!, u = m.util!, dono = w.ligaPorId('POR1').clubes.filter((x) => x !== c)[1];
    const j = emprestar(dono, 900_000, false, a.hoje + 40, 4);
    u.semana(a.hoje);
    const msg = w.gabinete!.mensagens.filter((x) => x.tipo === 'opcao' && x.quem === j);
    expect(msg.length).toBe(1);
    u.semana(a.hoje); expect(w.gabinete!.mensagens.filter((x) => x.tipo === 'opcao' && x.quem === j).length).toBe(1);
    const n = u.abrir(j, 'opcao', a.hoje), em = m.contratos.emprestimo.get(j)!;
    (m as unknown as { acabarEmprestimo(j: number, c: number, em: unknown, d: number, l: number): void }).acabarEmprestimo(j, c, em, a.hoje, a.hoje + 45);
    expect(st.clube[j]).toBe(dono); expect(n.fase).toBe('falhou');
  });

  it('a obrigação: a compra faz-se sozinha e o contrato fica em aberto; o acordo substitui o provisório', () => {
    const m = w.mercado!, st = w.jogadores!, u = m.util!, dono = w.ligaPorId('POR1').clubes.filter((x) => x !== c)[2];
    const j = emprestar(dono, 700_000, true, a.hoje, 5);
    expect(() => u.abrir(j, 'opcao', a.hoje)).toThrow(/obrigatória/);
    (m as unknown as { acabarEmprestimo(j: number, c: number, em: unknown, d: number, l: number): void }).acabarEmprestimo(j, c, m.contratos.emprestimo.get(j)!, a.hoje, a.hoje);
    expect(st.clube[j]).toBe(c);
    let n = u.negs.at(-1)!;
    expect(n).toMatchObject({ tipo: 'novo_contrato', jogador: j, fase: 'jogador' });
    expect(new Date(st.fimContrato[j] * 864e5).getUTCFullYear()).toBe(2028);
    // Terminar as conversas não fecha a porta: a ficha volta a ter o botão.
    u.desistir(n.id, a.hoje);
    expect(vistaJogador(w, j, a.hoje, c).mercado!.contratoAberto).toBe(true);
    n = u.abrir(j, 'novo_contrato', a.hoje);
    u.propostaJogador(n.id, boa(n.id, { anos: 4 }), a.hoje);
    if (n.fase === 'jogador') u.propostaJogador(n.id, { ...boa(n.id, { anos: 4 }), clausula: Math.round((n.pede!.exige?.clausula?.maximo ?? 0) * 0.9) }, a.hoje);
    expect(n.fase, n.fala).toBe('concluida');
    expect(new Date(st.fimContrato[j] * 864e5).getUTCFullYear()).toBe(2030);
    expect(vistaJogador(w, j, a.hoje, c).mercado!.contratoAberto).toBeUndefined();
  });
});

describe('cláusulas de rescisão do plantel', () => {
  it('a lista mostra quem tem cláusula e o valor, e os emprestados ficam de fora', () => {
    const m = w.mercado!, st = w.jogadores!, [x, y] = m.plantel(c).filter((j) => !m.contratos.emprestimo.has(j));
    m.contratos.clausula[x] = 12_000_000; m.contratos.clausula[y] = 0;
    const v = vistaPlantel(w, c, a.hoje), h = htmlClausulas(v);
    expect(v.principal.find((p) => p.id === st.ids[x])!.clausula).toBe(12_000_000);
    expect(h).toContain(`data-jogador="${st.ids[x]}"`); expect(h).toContain('12');
    expect(h).not.toContain(`data-jogador="${st.ids[y]}"`);
  });
});

describe('vendedor no plantel mínimo', () => {
  it('recusa logo no início da conversa, em vez de deixar cair o negócio no registo (01/01/2027)', () => {
    const m = w.mercado!, st = w.jogadores!, x = w.ligas.flatMap((l) => l.clubes).find((y) => y !== c && w.clubes[y].pais === w.clubes[c].pais && m.plantel(y).length > 22 && m.plantel(y).some((j) => vendavel(j)))!;
    const j = m.plantel(x).find(vendavel)!, pl = w.plantel[x];
    w.plantel[x] = [j, ...m.plantel(x).filter((y) => y !== j)].slice(0, 22);
    try { const n = m.util!.abrir(j, 'transferencia', a.hoje); expect(n.fase).toBe('rompeu'); expect(n.fala).toMatch(/plantel no mínimo/); expect(st.clube[j]).toBe(x); } finally { w.plantel[x] = pl; }
  });
});

describe('pré-contratos', () => {
  it('um jovem ainda sem contrato profissional não assina pré-contrato por outro clube nem sai de graça (01/01/2027)', () => {
    const m = w.mercado!, st = w.jogadores!, k = m.contratos, semFim = (j: number) => !(st.fimContrato[j] > 0);
    expect(w.ligas.flatMap((l) => l.clubes).flatMap((x) => negociosAbertos(x)).filter((n) => n.tipo === 'pre_contrato' && semFim(n.jogador))).toEqual([]);
    // Uma gravação antiga já com a marca: fica no clube e a marca sai.
    const j = w.academia!.jovens(c).find(semFim)!, outro = w.ligas.flatMap((l) => l.clubes).find((x) => x !== c)!;
    k.preContrato[j] = outro; k.salarioPreContrato.set(j, 20000);
    expect(m.comprometido(j)).toBe(false);
    (m as unknown as { preContratosVencidos(d: number): void }).preContratosVencidos(a.hoje);
    expect(st.clube[j]).toBe(c); expect(k.preContrato[j]).toBe(-1);
  });
  it('ninguém com pré-contrato assinado renova, é vendido ou fica no clube antigo (principal, Sub-21, promovidos)', () => {
    const m = w.mercado!, st = w.jogadores!, ac = w.academia!, k = m.contratos;
    // A época inteira simulada (Janeiro a Julho) deu o mesmo resultado em 31/12/2026; aqui corre só a passagem de época.
    const fim = DIA('2027-06-30'), destino = w.ligas.flatMap((l) => l.clubes).filter((x) => x !== c && w.clubes[x].pais === w.clubes[c].pais);
    const postos: { j: number; de: number; para: number }[] = [];
    const por = (j: number, de: number) => {
      if (k.emprestimo.has(j) || k.preContrato[j] >= 0) return;
      const para = postos.length % 5 === 0 ? c : destino[postos.length % destino.length];
      if (para === de) return;
      st.fimContrato[j] = fim; if (!st.salario[j]) st.salario[j] = 20000;
      k.preContrato[j] = para; k.salarioPreContrato.set(j, st.salario[j]);
      postos.push({ j, de, para });
    };
    for (const l of w.ligas.filter((x) => ['por', 'esp', 'ing'].some((p) => x.regras.id.toLowerCase().startsWith(p)))) for (const x of l.clubes.slice(0, 12)) {
      if (x === c) continue;
      for (const j of m.plantel(x).slice(4, 7)) por(j, x);
      for (const j of (ac.sub21[x] ?? []).slice(0, 2)) por(j, x);
    }
    expect(postos.length).toBeGreaterThan(80);
    // Um dos jovens é promovido já com o pré-contrato assinado: não recebe contrato novo.
    const jovem = postos.find((p) => ac.escalao[p.j] === ESC.sub21)!;
    st.fimContrato[jovem.j] = a.hoje + 30; ac.promover(jovem.j, a.hoje);
    expect(st.fimContrato[jovem.j]).toBe(a.hoje + 30);
    expect(() => m.util!.abrir(postos.find((p) => p.para !== c)!.j, 'transferencia', a.hoje)).toThrow(/pré-contrato/);
    const t = (a as unknown as { sim: Simulador }).sim.temporadas.get('ago_mai')!, dia = DIA('2027-06-23');
    // Um negócio já aberto por outro clube cai; e a renovação mensal da IA não lhes toca.
    m.fimDeContratos(t, dia);
    for (const x of t.pacotes.flatMap((p) => p.ligas).flatMap((li) => w.ligas[li].clubes)) ac.fimDeEpoca(x, dia);
    // Os que deixaram o futebol (reforma) não contam.
    const vivos = postos.filter((p) => st.clube[p.j] >= 0 || st.clube[p.j] === -3);
    expect(vivos.length).toBeGreaterThan(postos.length * 0.95);
    const falhas = vivos.filter((p) => st.clube[p.j] !== p.para);
    expect(falhas.map((p) => `${st.nomes[p.j]}: ${p.de}→${p.para}, está em ${st.clube[p.j]}`)).toEqual([]);
  }, 120000);
});
