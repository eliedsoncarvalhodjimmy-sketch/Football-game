// 01/01/2027: % de venda futura (aviso e rubrica própria) e resumo do exercício do director financeiro.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { ClubStore, N_RUB, RUBRICAS, type Transaccao } from '../src/club/store.ts';
import { balanco, balancoAnual, type BalancoAnual } from '../src/economia/balanco.ts';
import { resumoFinanceiro } from '../src/economia/resumoFinanceiro.ts';
import { htmlContas } from '../src/ui/ecraReunioes.ts';
import { Rng } from '../src/core/rng.ts';
import type { Negocio } from '../src/mercado/mercado.ts';

let seq = 0;
const t = (cat: Transaccao['cat'], v: number, texto = ''): Transaccao => ({ seq: ++seq, dia: 100, cat, valor: v * 1e6, texto });
const exercicio = (epoca: string, l: Transaccao[], caixa: number, divida: number): BalancoAnual => ({ ...balancoAnual(balanco(l, l[0].seq - 1, 100, 100), epoca, 100), caixa: caixa * 1e6, divida: divida * 1e6, capital: 0 });

describe('Resumo do exercício', () => {
  const antes = exercicio('2026/27', [t('tv', 40), t('bilheteira', 20), t('comercial', 30), t('salarios', -45), t('staff', -10)], 30, 10);
  it('exercício bom: pontos fortes, extraordinárias por jogador, impostos e saldo', () => {
    const r = resumoFinanceiro(exercicio('2027/28', [t('tv', 45), t('bilheteira', 25), t('comercial', 40), t('transferencias', 30), t('venda_futura', 4, 'Ana'), t('venda_futura', 1, 'Rui'), t('salarios', -50), t('aquisicoes', -15), t('impostos', -12)], 60, 5), antes);
    expect(r.extra).toEqual([{ nome: 'Venda de jogadores', valor: 30e6 }, { nome: '% Venda de Jogador: Ana', valor: 4e6 }, { nome: '% Venda de Jogador: Rui', valor: 1e6 }]);
    expect([r.extraTotal, r.antesImpostos, r.impostos, r.resultado]).toEqual([35e6, 80e6, 12e6, 68e6]);
    expect(r.fracos).toEqual([]); expect(r.fortes[0]).toContain('Lucro de 68,0 M€'); expect(r.fortes.join(' ')).toContain('sem vender jogadores');
    const h = htmlContas(r); for (const x of ['Pontos fortes', 'Pontos fracos', 'Receitas extraordinárias', 'Impostos pagos', 'Resultado final', 'data-ver-balanco="2027/28"']) expect(h).toContain(x);
  });
  it('exercício mau: prejuízo, salários, caixa, dívida e queda da receita, com um conselho', () => {
    const r = resumoFinanceiro(exercicio('2027/28', [t('tv', 30), t('bilheteira', 15), t('comercial', 20), t('salarios', -60), t('aquisicoes', -30)], 2, 90), antes), f = r.fracos.join(' ');
    expect(r.fracos[0]).toContain('Prejuízo de 25,0 M€'); expect(f).toContain('caixa'); expect(f).toContain('92%'); expect(r.fracos.length).toBeLessThanOrEqual(4); expect(r.conselho.length).toBeGreaterThan(20); expect(r.extra).toEqual([]);
  });
  it('época só salva pelas vendas: diz-o', () => {
    const r = resumoFinanceiro(exercicio('2027/28', [t('tv', 30), t('comercial', 20), t('transferencias', 20), t('salarios', -60)], 20, 0), antes);
    expect(r.fracos.join(' ')).toContain('Só há lucro por causa das vendas'); expect(r.resultado).toBe(10e6);
  });
});

describe('% Venda de Jogador', () => {
  // Prompt 37: a rubrica «encargos» é a 25.ª; as gravações de 24 (sem ela) e de 23 (sem ela e sem «% venda») continuam a abrir.
  it.each([[23, ['venda_futura', 'encargos']], [24, ['encargos']]] as const)('as contas das gravações com %i rubricas passam para as de hoje sem perder valores', (quantas, novas) => {
    const s = new ClubStore(); s.crescer(2); const nova = (r: string) => (novas as readonly string[]).includes(r);
    const nomes = RUBRICAS.filter((r) => !nova(r)), por = nomes.length, v = new Float64Array(s.n * por).map((_, i) => i + 1);
    expect(por).toBe(quantas); s.contas = v; s.migrarRubricas(); expect(s.contas.length).toBe(s.n * N_RUB);
    for (let c = 0; c < s.n; c++) for (const r of RUBRICAS) expect(s.conta(c, r), r).toBe(nova(r) ? 0 : c * por + nomes.indexOf(r) + 1);
  });
  it('à vista e em parcelas: o utilizador é avisado de cada valor e o balanço mostra a linha com o jogador', async () => {
    const a = new Sessao(fontePacotes()), ps = await a.novoMundo(2026);
    a.comecar(ps.find((p) => p.id === 'por')!.ligas[0].clubes[0].id, { nome: 'T', perfilDono: 'dono-banca' });
    const w = a.w!, m = w.mercado!, st = w.jogadores!, c = a.clube, k = w.economia!.clubes, cs = (l: string) => w.ligaPorId(l).clubes;
    const vende = (de: number, para: number, parcelas: 'vista' | 'parcelado', id: number) => {
      const j = m.plantel(de).filter((x) => st.idade(x, a.hoje) <= 22)[0]; m.direitos.criar(j, 'venda_futura', c, 0.2, a.hoje, 1e6, 5);
      const n = { id, tipo: 'transferencia', jogador: j, vendedor: de, comprador: para, estado: 'registo', oferta: 30e6, pedido: 30e6, maximo: 30e6, salario: st.salario[j], estatuto: 'rotacao', dia: a.hoje, inicio: a.hoje, rondas: [],
        util: { parcelas, vendaFutura: 0, troca: null, premio: 0, agente: 0, anos: 3, clausula: 0, bonus: null } } as unknown as Negocio;
      m.concluir(n, Rng.de(1, 'vf', id)); return st.nomes[j];
    };
    const msgs = () => w.gabinete!.mensagens.filter((x) => x.tipo === 'vendaFutura'), caixa0 = k.caixa[c];
    const n1 = vende(cs('NED1')[4], cs('ENG1')[3], 'vista', 9e6);
    expect(msgs().length).toBe(1); expect(msgs()[0].autor).toBe('financeiro'); expect(msgs()[0].titulo).toContain(n1); expect(msgs()[0].linhas[0]).toContain('20%');
    expect(k.caixa[c] - caixa0).toBeCloseTo(6e6, -2); expect(k.conta(c, 'venda_futura')).toBeCloseTo(6e6, -2);
    const n2 = vende(cs('NED1')[6], cs('ENG1')[5], 'parcelado', 9e6 + 1); expect(msgs().length).toBe(2);
    const p = m.parcelas.filter((x) => x.recebedor === c && x.vf); expect(p.length).toBe(3);
    // A parcela seguinte chega na semana dela e avisa outra vez.
    p[0].dia = a.hoje + 3; a.avancar(); a.avancar();
    const x = msgs(); expect(x.length).toBe(3); expect(x.some((y) => y.linhas[0].includes('parcela 1 de 3') && y.titulo.includes(n2))).toBe(true);
    const b = balanco(k.livro, k.inicioLivro, a.hoje - 7, a.hoje), l = b.receitas.find((y) => y.id === 'venda_futura')!;
    expect(l.nome).toBe('% Venda de Jogador'); expect(b.receitas.filter((y) => y.id.startsWith('venda_futura:')).map((y) => y.nome).sort()).toEqual([n1, n2].sort());
    expect(b.totalReceitas[1]).toBe(b.receitas.filter((y) => !y.sub).reduce((q, y) => q + y.epoca, 0));
    const v = a.vista({ ecra: 'reunioes' }); if (v.ecra !== 'reunioes') throw new Error();
    expect(v.dados.mensagens.filter((y) => y.tipo === 'vendaFutura').length).toBe(3);
  }, 300000);
});
