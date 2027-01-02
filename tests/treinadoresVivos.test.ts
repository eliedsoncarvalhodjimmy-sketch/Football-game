import { estatutoClube } from '../src/club/estatuto.ts';
import { fontePacotes } from '../src/data/fonteNode.ts';
// 01/01/2027: treinadores em destaque cobiçados, pedidos de saída e cláusulas com tecto; onze muito jovem sem líderes
// menos consistente; cláusula pedida pelo jogador negociável conforme o jogador.
import { beforeAll, describe, expect, it } from 'vitest';
import { Sessao } from '../src/jogo/sessao.ts';
import { ASSEDIO, CLAUSULA_TREINADOR, DESTAQUE_TREINADOR } from '../src/config/assedio.ts';
import { JUVENTUDE_ONZE as JO } from '../src/config/juventudeOnze.ts';
import { assedioAnual, assedioUtilizador, clausulaTreinador, decidirTreinador, destaque, diaTreinadores, pedirSaida, reverClausula } from '../src/coaches/assedio.ts';
import type { Treinador } from '../src/coaches/store.ts';
import { amparo, pesoJuventude } from '../src/match/juventude.ts';
import { prepararLado } from '../src/match/rapido.ts';
import { escolherOnze } from '../src/match/onze.ts';
import { IDX, N_ATR } from '../src/config/atributos.ts';
import { Rng } from '../src/core/rng.ts';
import { faltasJogador } from '../src/mercado/mercadoUtilizador.ts';
import { htmlTreinador } from '../src/ui/ecraReunioes.ts';
import { vistaReunioes } from '../src/jogo/vistaGabinete.ts';
import { ateJulho } from './helpers.ts';

async function sessao() {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  ateJulho(a);
  a.w!.economia!.clubes.caixa[a.clube] = 5e8;
  return a;
}
const tr = (x: Partial<Treinador>) => ({ idade: 40, ...x }) as Treinador;

describe('regras puras', () => {
  it('destaque: duas épocas seguidas acima do esperado; conta mais antes dos 45 anos', () => {
    expect(destaque(tr({ epocas: [6] }))).toBe(0);
    expect(destaque(tr({ epocas: [6, 0] }))).toBe(0);
    expect(destaque(tr({ epocas: [5, 5] }))).toBe(1);
    expect(destaque(tr({ epocas: [5, 5], idade: 52 }))).toBeCloseTo(DESTAQUE_TREINADOR.velho);
  });
  it('cláusula: sobe com o salário e os anos, nunca passa de 30 M€; as antigas descem', () => {
    expect(CLAUSULA_TREINADOR.tecto).toBe(30e6);
    expect(clausulaTreinador(tr({}), 1e6, 3)).toBeGreaterThan(1e6);
    expect(clausulaTreinador(tr({}), 1e6, 3)).toBeLessThan(3e6);
    expect(clausulaTreinador(tr({ epocas: [5, 5] }), 5e6, 3)).toBeGreaterThan(clausulaTreinador(tr({}), 5e6, 3));
    expect(clausulaTreinador(tr({ epocas: [5, 5] }), 30e6, 5)).toBeLessThanOrEqual(30e6);
    const t = tr({ salario: 20e6, contratoFim: 1460, clausula: 120e6 });
    reverClausula(t, 0);
    expect(t.clausula).toBeLessThanOrEqual(30e6);
  });
  it('a liderança ampara; a exigência da cláusula troca-se por salário quando o jogador negoceia', () => {
    expect(amparo(17)).toBe(1);
    expect(amparo(8)).toBeLessThan(amparo(13));
    const p = { papel: 'Importante' as const, anos: 3, salario: 1e6, premio: 0, agente: 0, clausula: 0, bonus: null };
    expect(faltasJogador({ clausula: { obrigatoria: true, maximo: 2e7 } }, p)).toHaveLength(1);
    expect(faltasJogador({ clausula: { obrigatoria: true, maximo: 2e7, sem: 1.1e6 } }, p)).toHaveLength(1);
    expect(faltasJogador({ clausula: { obrigatoria: true, maximo: 2e7, sem: 1.1e6 } }, { ...p, salario: 1.1e6 })).toHaveLength(0);
    expect(faltasJogador({ clausula: { obrigatoria: true, maximo: 2e7, sem: 1.1e6 } }, { ...p, clausula: 5e7, salario: 1.1e6 })).toHaveLength(0);
  });
});

describe('numa carreira', () => {
  let a: Awaited<ReturnType<typeof sessao>>;
  beforeAll(async () => { a = await sessao(); }, 120000);

  it('todas as cláusulas do mundo até 30 M€', () => {
    for (const t of a.w!.motor!.treinadores) if (t?.clausula) expect(t.clausula).toBeLessThanOrEqual(30e6);
  });

  it('onze muito jovem: mais irregular sem líderes do que com eles; um onze normal não muda', () => {
    const w = a.w!, st = w.jogadores!, c = a.clube, dia = a.hoje;
    const onze = escolherOnze(st, w.plantel[c], w.motor!.treinadores[c], dia, Rng.de(1, 'x')).onze.jogadores;
    const nasc = onze.map((j) => st.nasc[j]), lid = onze.map((j) => st.atr[j * N_ATR + IDX.lid]);
    const idades = (f: (i: number) => number, l: number) => onze.forEach((j, i) => { st.nasc[j] = dia - Math.round(f(i) * 365.25); st.atr[j * N_ATR + IDX.lid] = l; });
    try {
      idades(() => 25.5, 10);
      expect(pesoJuventude(st, onze, dia).peso).toBe(0);
      idades((i) => (i < 7 ? 20.2 : 24.5), 10);
      const sem = pesoJuventude(st, onze, dia);
      expect(sem.peso).toBe(1); expect(sem.jovens).toBe(7); expect(sem.lider).toBe(-1);
      const desvio = (n: number) => { const xs = Array.from({ length: n }, (_, k) => prepararLado(w, c, dia, Rng.de(k, 'juv'), onze, false).parcelas.consistencia); return Math.sqrt(xs.reduce((s, x) => s + x * x, 0) / n); };
      const dSem = desvio(150);
      expect(prepararLado(w, c, dia, Rng.de(1, 'juv'), onze, false).parcelas.juventude).toBeCloseTo(-JO.rendimento);
      idades((i) => (i < 7 ? 20.2 : 30), 17);
      const com = pesoJuventude(st, onze, dia);
      expect(com.peso).toBeCloseTo(1 - JO.protege);
      const dCom = desvio(150);
      expect(dSem).toBeGreaterThan(1.6 * dCom);
    } finally { onze.forEach((j, i) => { st.nasc[j] = nasc[i]; st.atr[j * N_ATR + IDX.lid] = lid[i]; }); }
  });

  it('jogadores diferentes reagem de maneira diferente a retirar a cláusula', () => {
    const u = a.w!.mercado!.util!, tipos: Record<string, number> = {};
    for (let j = 0; j < 600; j++) { const x = u.posturaClausula({ jogador: j, inicio: a.hoje } as never); tipos[x.tipo] = (tipos[x.tipo] ?? 0) + 1; }
    expect(Object.keys(tipos).sort()).toEqual(['cede', 'firme', 'negocia']);
    expect(tipos.firme / 600).toBeLessThan(0.4);
    expect(tipos.cede / 600).toBeGreaterThan(0.15);
  });

  it('o treinador do utilizador só sai com aviso; as três decisões funcionam', () => {
    const w = a.w!, c = a.clube, mt = w.economia!.mercadoT, t = w.motor!.treinadores[c];
    t.epocas = [6, 6, 6]; t.idade = 38; t.carreira!.at(-1)!.desde = a.hoje - 900; t.moral = 70; t.clausula = clausulaTreinador(t, t.salario!, 3);
    const d0 = Date.UTC(new Date(a.hoje * 864e5).getUTCFullYear(), 6, 1) / 864e5;
    let dia = d0;
    // O lugar fica em aberto em muitos clubes, com dinheiro para pagar.
    const conf = w.economia!.ia.confianca; w.clubes.forEach((_, k) => { if (k !== c) { conf[k] = 20; w.economia!.clubes.caixa[k] = Math.max(w.economia!.clubes.caixa[k], 1e8); } });
    w.motor!.treinadores.forEach((x, k) => { if (x && k !== c && x.carreira?.length) x.carreira.at(-1)!.desde = Math.min(x.carreira.at(-1)!.desde, a.hoje - 900); });
    for (let k = 0; k < 60 && !mt.abordagensT.length; k++) { mt.ultimaAbordagemT = -1000; assedioUtilizador(w, dia = d0 + (k % 28)); }
    expect(mt.abordagensT.length).toBe(1);
    const ab = mt.abordagensT[0];
    expect(w.reputacao[ab.clube]).toBeGreaterThan(w.reputacao[c]);
    expect(ab.clausula).toBeLessThanOrEqual(30e6);
    expect(w.motor!.treinadores[c]).toBe(t);
    const m = vistaReunioes(w, c, dia, 0).mensagens.find((x) => x.trein);
    expect(m?.trein?.nome).toBe(t.nome);
    expect(htmlTreinador(m!.trein!)).toContain('Melhorar o contrato');
    // Contrato melhor aceite: fica, com o salário e a cláusula novos.
    ab.p = 1;
    expect(decidirTreinador(w, ab.id, 'contrato', dia)).toContain('fica');
    expect(t.salario).toBe(ab.salario); expect(mt.abordagensT).toHaveLength(0);
    // Pede para sair e o presidente exige a cláusula: fica, contrariado.
    t.moral = 10; t.querSair = undefined;
    for (let k = 0; k < 200 && !mt.abordagensT.length; k++) pedirSaida(w, c, dia + k);
    expect(mt.abordagensT[0]?.clube).toBe(-1);
    decidirTreinador(w, mt.abordagensT[0].id, 'esperar', dia);
    expect(w.motor!.treinadores[c]).toBe(t); expect(t.querSair).toBeGreaterThan(0);
    // Outro clube volta; deixamo-lo sair: a cláusula entra na caixa e chega outro, que se pode trocar sem custos.
    t.epocas = [6, 6, 6];
    for (let k = 0; k < 60 && !mt.abordagensT.length; k++) { mt.ultimaAbordagemT = -1000; assedioUtilizador(w, dia = d0 + (k % 28)); }
    const b = mt.abordagensT[0], caixa = w.economia!.clubes.caixa[c];
    expect(b).toBeDefined();
    expect(decidirTreinador(w, b.id, 'deixar', dia)).toContain('cláusula');
    expect(w.economia!.clubes.caixa[c]).toBeCloseTo(caixa + b.clausula, -1);
    expect(w.motor!.treinadores[b.clube]).toBe(t);
    const novo = w.motor!.treinadores[c];
    expect(novo.clube).toBe(c); expect(novo.provisorioAte).toBe(dia + ASSEDIO.provisorio_dias);
    const antes = w.economia!.clubes.caixa[c];
    mt.despedir(c, dia + 1, 'resultados', Rng.de(1, 'y'));
    expect(w.economia!.clubes.caixa[c]).toBe(antes);
  });

  it('sem resposta no prazo decide o treinador; sem destaque ninguém aparece', () => {
    const w = a.w!, c = a.clube, mt = w.economia!.mercadoT, t = w.motor!.treinadores[c], dia = a.hoje;
    mt.ultimaAbordagemT = -1000; t.epocas = []; t.reputacao = Math.min(t.reputacao ?? 50, w.reputacao[c]); t.carreira!.at(-1)!.desde = dia - 900; delete t.querSair;
    for (let k = 0; k < 60; k++) assedioUtilizador(w, dia + k);
    expect(mt.abordagensT).toHaveLength(0);
    mt.abordagensT.push({ id: 99, treinador: t.id, nome: t.nome, clube: -1, dia, prazo: dia + 7, motivo: 'x', clausula: 1e6, vontade: 0.5, p: 0.5, salario: 1e6, anos: 3 });
    diaTreinadores(w, dia + 6); expect(mt.abordagensT).toHaveLength(1);
    diaTreinadores(w, dia + 7); expect(mt.abordagensT).toHaveLength(0);
    expect(mt.resolvidasT[0].id).toBe(99);
  });

  it('entre clubes da IA: os treinadores em destaque são levados por clubes maiores, que pagam a cláusula', () => {
    const w = a.w!, ts = w.motor!.treinadores, dia = a.hoje, alvos: Treinador[] = [], de = new Map<string, number>();
    ts.forEach((t, k) => { if (t && t.clube === k && k !== a.clube && w.liga[k] >= 0 && k % 12 === 0) { t.epocas = [6, 6, 6]; t.idade = 40; alvos.push(t); de.set(t.id, k); } });
    assedioAnual(w, dia);
    const levados = alvos.filter((t) => t.carreira!.some((x) => x.clube === de.get(t.id) && x.ate === dia && x.saida === 'saiu_para_outro'));
    expect(levados.length).toBeGreaterThan(0.1 * alvos.length);
    // Maior, contando com a liga (02/01/2027): um clube das cinco ligas principais pode ter menos nome e ser um passo acima.
    for (const t of levados) expect(estatutoClube(w, t.clube)).toBeGreaterThan(estatutoClube(w, de.get(t.id)!));
    ts.forEach((t, k) => { if (w.liga[k] >= 0) expect(t.clube).toBe(k); });
  });
});
