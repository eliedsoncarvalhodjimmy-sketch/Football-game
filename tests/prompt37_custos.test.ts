// Prompt 37: custos realistas, encargos sociais e calendário de pagamentos.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { encargo } from '../src/economia/encargos.ts';
import { comLimites, custoDiaDeJogo, fixarCustos, pctFuncionamento } from '../src/economia/custos37.ts';
import { pagamentosDia, patrociniosAno, abrirTV } from '../src/economia/calendario37.ts';
import { avisoCaixa, preverItens, proximosPagamentos } from '../src/economia/previsao37.ts';
import { projectar } from '../src/economia/projeccao.ts';
import { N37, P } from '../src/economia/p37.ts';
import { abrirLivro, N_RUB, RUBRICAS } from '../src/club/store.ts';
import { balanco, balancoAnual } from '../src/economia/balanco.ts';
import { F, N_F } from '../src/economia/adeptos22.ts';
import type { World } from '../src/engine/world.ts';

const DIA = 864e5, dia = (a: number, m: number, d: number) => Date.UTC(a, m - 1, d) / DIA;
const clube = (w: World, liga: string, k = 0) => [...w.ligaPorId(liga).clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])[k];

describe('prompt 37: regras puras', () => {
  it('encargos de um salário de 2 M€ por país', () => {
    const v: [string, number][] = [['ENG', 300000], ['FRA', 560000], ['POR', 89200], ['ESP', 38972], ['ITA', 48060], ['GER', 18900]];
    for (const [p, x] of v) expect(Math.round(encargo(p, 2e6)), p).toBe(x);
    // Equipa técnica em Portugal: a taxa normal, sobre tudo. Brasil e Argentina pagam sobre a receita.
    expect(Math.round(encargo('POR', 1e6, 'tecnico'))).toBe(237500);
    expect(encargo('BRA', 2e6) + encargo('ARG', 2e6)).toBe(0);
  });
  it('dia de jogo: cheio custa mais do que meio; porta fechada só paga os lugares; só conta o multiplicador maior', () => {
    const j = { lugares: 40000, hospitalidade: 0, riqueza: 1, uefa: false, derbi: false, primeira: true };
    const cheio = custoDiaDeJogo({ ...j, total: 40000 }), meio = custoDiaDeJogo({ ...j, total: 20000 });
    expect(cheio).toBe(460000); expect(cheio).toBeGreaterThan(meio);
    expect(custoDiaDeJogo({ ...j, total: 0 })).toBe(60000);
    expect(custoDiaDeJogo({ ...j, total: 40000, uefa: true, derbi: true })).toBeCloseTo(598000, 3);
    expect(custoDiaDeJogo({ ...j, total: 40000, primeira: false })).toBeCloseTo(322000, 3);
  });
  it('funcionamento por pontos e limites de uma época para a outra (despromoção: −35%)', () => {
    const T = [[10e6, 30e6], [200e6, 200e6], [400e6, 400e6], [900e6, 700e6]].map(([a, b]) => [pctFuncionamento(a), pctFuncionamento(b)]);
    for (const [a, b] of T) expect(a).toBe(b);
    expect(comLimites(200, 100, false)).toBeCloseTo(115, 9); expect(comLimites(10, 100, false)).toBe(90); expect(comLimites(10, 100, true)).toBe(65);
  });
});

describe('prompt 37: motor', () => {
  it('um prémio de 50 M€ não mexe em nenhum custo operacional nem salário administrativo', async () => {
    const w = await mundo(5), e = w.economia!, s = e.clubes, c = clube(w, 'POR1'), antes = Array.from(s.contas.slice(c * N_RUB, (c + 1) * N_RUB));
    (e as unknown as { receber(c: number, r: string, v: number): void }).receber(c, 'premios', 50e6);
    const depois = Array.from(s.contas.slice(c * N_RUB, (c + 1) * N_RUB));
    RUBRICAS.forEach((r, k) => expect(depois[k] - antes[k], r).toBe(r === 'premios' ? 50e6 : 0));
  });

  it('despromoção a sério: o funcionamento não desce mais de 35%', async () => {
    const w = await mundo(5), e = w.economia!, s = e.clubes, c = clube(w, 'ENG1', 10), o = c * N37, antes = s.p37[o + P.FUNC], out = s.p37[o + P.OUT];
    w.liga[c] = w.ligas.indexOf(w.ligaPorId('ENG2')); s.receitaPrevista[c] *= 0.3; fixarCustos(e, c);
    expect(s.p37[o + P.FUNC] / antes).toBeCloseTo(0.65, 6); expect(s.p37[o + P.OUT] / out).toBeCloseTo(0.65, 6);
  });

  it('exemplo do dinheiro: 10 M€ no início, 4 em Novembro e Maio, 22 em Julho e Janeiro, 10 no fim', async () => {
    const w = await mundo(5), e = w.economia!, s = e.clubes, c = clube(w, 'POR1'), x22 = c * N_F;
    for (let k = 0; k < s.n; k++) if (k !== c) w.liga[k] = -1;
    s.patrocinio[c] = 40e6; s.p22[x22 + F.SEC] = s.p22[x22 + F.KIT] = s.p22[x22 + F.OUTROS] = 0;
    e.tvFixa[c] = 52e6; s.p37.fill(0); abrirTV(e, c); s.caixa[c] = 10e6;
    expect(patrociniosAno(e, c)).toBeCloseTo(40e6, -6);
    const fim: number[] = []; let sem = 0;
    for (let d = dia(2026, 7, 1); d <= dia(2027, 6, 30); d++) {
      if (new Date(d * DIA).getUTCDay() === 0 && sem < 52) { sem++; s.lancarAdiado(c, 'tv', 1e6, P.TV_SALDO); s.lancarAdiado(c, 'comercial', 40e6 / 52, P.PAT_SALDO); s.lancarAdiado(c, 'salarios', 100e6 / 52, P.AP_JOG); s.lancar(c, 'outras', 8e6 / 52); }
      pagamentosDia(e, d);
      if (new Date((d + 1) * DIA).getUTCDate() === 1) fim.push(s.caixaReal(c) / 1e6);
    }
    // Julho … Junho.
    for (const k of [0, 6]) expect(Math.abs(fim[k] - 22)).toBeLessThan(2.1);
    for (const k of [4, 10]) expect(Math.abs(fim[k] - 4)).toBeLessThan(2.1);
    expect(Math.min(...fim)).toBeGreaterThan(2); expect(Math.max(...fim)).toBeLessThan(25);
    expect(fim[11]).toBeCloseTo(10, 1); expect(s.caixa[c] / 1e6).toBeCloseTo(10, 6);
  }, 60000);

  it('caixa real negativa com a ajustada positiva: sem crise, juros, atrasos nem vendas forçadas', async () => {
    const w = await mundo(5), sim = new Simulador(w), e = w.economia!, s = e.clubes, c = clube(w, 'ENG1', 8);
    for (let k = 0; k < 10; k++) sim.simularSemana();
    const juros = s.conta(c, 'juros');
    s.caixa[c] = 0.4 * s.receitaPrevista[c]; s.p37[c * N37 + P.PAT_SALDO] -= 3 * s.receitaPrevista[c]; s.dividaBanco[c] = 0;
    expect(s.caixaReal(c)).toBeLessThan(0); expect(s.emFaltaCaixa(c)).toBe(false);
    for (let k = 0; k < 9; k++) { sim.simularSemana(); expect(s.emFaltaCaixa(c)).toBe(false); expect(s.administracaoAte[c]).toBe(0); }
    expect(s.caixaReal(c)).toBeLessThan(0); expect(e.calcularSaude(c)).toBeLessThan(2);
    expect(s.conta(c, 'juros') - juros).toBeLessThan(0.02 * s.receitaPrevista[c]);
  }, 200000);

  it('próximos pagamentos e projecção: datas certas, e a previsão não mexe no mundo', async () => {
    const w = await mundo(5), sim = new Simulador(w), e = w.economia!, s = e.clubes, c = clube(w, 'FRA1', 6);
    for (let k = 0; k < 12; k++) sim.simularSemana();
    const h = e.hoje37, foto = [s.caixa, s.p37, s.contas, s.p22].map((x) => Array.from(x).join()), p = proximosPagamentos(e, c, h), q = projectar(e, c, h);
    expect([s.caixa, s.p37, s.contas, s.p22].map((x) => Array.from(x).join())).toEqual(foto);
    const tv = p.linhas.filter((x) => x.tipo === 'tv' && x.texto.startsWith('Parte')).map((x) => new Date(x.dia * DIA).toISOString().slice(5, 10));
    expect(tv.every((x) => ['09-05', '12-05', '03-05', '06-05'].includes(x))).toBe(true); expect(tv.length).toBe(1);
    expect(p.linhas.filter((x) => x.tipo === 'salarios').every((x) => new Date((x.dia + 1) * DIA).getUTCDate() === 1)).toBe(true);
    expect(p.linhas.every((x) => x.dia > h && x.dia <= h + 90)).toBe(true); expect(q.meses.length).toBe(12); expect(q.epocas.length).toBe(3);
    // Um ano previsto traz a TV fixa e os patrocínios por inteiro.
    const ano = preverItens(e, c, h, h + 365), soma = (f: (t: string) => boolean) => ano.filter((x) => f(x.texto)).reduce((t, x) => t + x.valor, 0);
    expect(soma((t) => t.startsWith('Patrocínios')) / patrociniosAno(e, c)).toBeCloseTo(1, 6);
    expect(soma((t) => t.startsWith('Parte da TV')) / e.tvFixa[c]).toBeCloseTo(1, 1);
  }, 200000);

  it('aviso do director: calado com folga; sem perigo diz que não é preciso vender; com perigo diz quanto falta e duas soluções', async () => {
    const w = await mundo(5), sim = new Simulador(w), e = w.economia!, s = e.clubes, c = clube(w, 'POR1', 4);
    for (let k = 0; k < 16; k++) sim.simularSemana();
    const h = e.hoje37, caixa = s.caixa[c];
    s.caixa[c] = 10 * s.receitaPrevista[c]; expect(avisoCaixa(e, c, h, () => 1, () => [])).toBeNull();
    s.caixa[c] = caixa; s.caixa[c] -= proximosPagamentos(e, c, h).min; // o ponto mais baixo fica em zero
    const a = avisoCaixa(e, c, h, () => 1, () => []);
    expect(a?.perigo).toBe(false); expect(a?.texto).toMatch(/^Em \S+ a caixa desce para .*O próximo pagamento da TV é em \S+\. Não precisas de vender ninguém/);
    const b = avisoCaixa(e, c, h, () => -4e6, () => ['uma.', 'outra.']);
    expect(b?.perigo).toBe(true); expect(b?.texto).toMatch(/faltam 4,0 M€.*1\) uma\. 2\) outra\./);
  }, 200000);

  it('balanço: sub-linhas dos custos operacionais, linha dos encargos, e os balanços antigos abrem', async () => {
    const w = await mundo(5), sim = new Simulador(w), e = w.economia!, s = e.clubes, c = clube(w, 'ENG1', 3);
    abrirLivro(s, c);
    for (let k = 0; k < 12; k++) sim.simularSemana();
    const b = balanco(s.livro, -1, 0, Infinity), op = b.despesas.find((x) => x.id === 'operacionais')!, sub = b.despesas.filter((x) => x.id.startsWith('operacionais:'));
    expect(sub.map((x) => x.nome).sort()).toEqual(['Comercial e marketing', 'Dia de jogo', 'Funcionamento']);
    expect(Math.abs(sub.reduce((t, x) => t + x.epoca, 0) - op.epoca)).toBeLessThanOrEqual(2);
    expect(b.despesas.find((x) => x.id === 'encargos')!.epoca).toBeGreaterThan(0);
    expect(balancoAnual(b, '2026/27', 0).linhas.filter((x) => x.sub && x.tipo === 'despesa').length).toBe(3);
    // O livro soma a caixa ajustada; com as linhas do calendário, a real.
    const t = (f: (x: (typeof s.livro)[number]) => boolean) => s.livro.filter(f).reduce((a, x) => a + x.valor, 0);
    expect(Math.abs(t((x) => x.cat === 'calendario') - t((x) => x.d === 1) - 0 - s.diferido(c))).toBeLessThan(1);
    // Um livro de antes (sem textos) não ganha sub-linhas.
    expect(balanco([{ seq: 1, dia: 1, cat: 'operacionais', valor: -5, texto: '' }], 0, 0, 9).despesas.filter((x) => x.sub)).toEqual([]);
  }, 200000);
});
