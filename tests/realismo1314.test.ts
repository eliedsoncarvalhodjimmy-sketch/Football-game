// Correcções do APK 1.3.14 (25/12/2026): alvos de mercado, cláusulas, insatisfação, critérios do treinador, orçamento salarial
// sustentável, números só com a janela aberta, camisolas e o Curso de Gestor.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MercadoUtilizador } from '../src/mercado/mercadoUtilizador.ts';
import { PLANO_PLANTEL } from '../src/config/negociacao.ts';
import { DECISAO } from '../src/config/decisaoJogador.ts';
import { BANCO, CHAMADA, CRITERIO_ONZE as K } from '../src/config/criterioTreinador.ts';
import { FINANCAS_INICIAIS as F } from '../src/config/economia.ts';
import { ControladorIA } from '../src/club/controlador.ts';
import { chamados, escolherBanco, pesoTreinador, situacao, troca, sector } from '../src/match/criterio.ts';
import { N_ATR, IDX } from '../src/config/atributos.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { numeroDe } from '../src/players/numeros.ts';
import { vistaCurso } from '../src/jogo/vistaCurso.ts';
import { vistaTactica } from '../src/jogo/vistas.ts';
import { prepararLado } from '../src/match/rapido.ts';
import { plantelLiga } from '../src/regras/listaLiga.ts';
import { Rng } from '../src/core/rng.ts';
import { htmlCurso, UI_CURSO } from '../src/ui/ecraCurso.ts';
import { ICON } from '../src/ui/icones.ts';
import { BILHETES } from '../src/config/bilhetesEpoca.ts';
import { existsSync } from 'node:fs';

let w: World, sim: Simulador, c: number, dia: number;
beforeAll(async () => {
  w = await mundo(5);
  c = w.ligaPorId('POR1').clubes[0];
  w.motor!.definirClubeUtilizador(c);
  sim = new Simulador(w);
  w.mercado!.util = new MercadoUtilizador(w, w.mercado!, c);
  sim.simularSemana();
  dia = sim.segunda;
}, 120000);

describe('mercado da IA', () => {
  it('o número de alvos varia de clube para clube e nunca passa do máximo', () => {
    const ns: number[] = [];
    for (const id of ['ENG1', 'ESP1', 'ITA1', 'GER1', 'FRA1', 'POR1']) for (const k of w.ligaPorId(id).clubes) if (k !== c) {
      const p = w.mercado!.planos.calcular(k, dia);
      ns.push(p.alvos!);
      expect(p.necessidades.filter((n) => n.motivo !== 'profundidade').length).toBeLessThanOrEqual(PLANO_PLANTEL.alvos.max_absoluto);
    }
    expect(Math.min(...ns)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...ns)).toBeGreaterThanOrEqual(5);
    expect(new Set(ns).size).toBeGreaterThan(3);
  });

  // 26/12/2026 (pedido do utilizador): excepto os titulares e reservas imediatos dos principais clubes.
  it('em Espanha quase todos os contratos novos têm cláusula, menos o núcleo dos principais clubes; em Inglaterra poucos', () => {
    const m = w.mercado!;
    const parte = (id: string) => { let n = 0, s = 0; for (const k of w.ligaPorId(id).clubes) for (const j of m.plantel(k)) { if (m.semClausula(j, k)) { expect(m.decidirClausula(j, k, dia)).toBe(0); continue; } n++; if (w.mercado!.decidirClausula(j, k, dia) > 0) s++; } return s / n; };
    expect(parte('ESP1')).toBeGreaterThan(0.85);
    expect(parte('ENG1')).toBeLessThan(0.3);
  });
});

describe('insatisfação', () => {
  const rever = (k: number, pl: number[]) => (w.mercado as unknown as { reverInsatisfacao(c: number, pl: number[], p: unknown, d: number, m: number, u: boolean): void }).reverInsatisfacao(k, pl, w.mercado!.planos.calcular(k, dia), dia, 10, false);
  it('o pedido de saída apaga-se quando o motivo desaparece e só um influente arrasta o balneário', () => {
    const st = w.jogadores!, k = w.mercado!.contratos, cl = w.ligaPorId('POR1').clubes[3], pl = [...w.mercado!.plantel(cl)].sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b);
    const lid = (j: number) => st.atr[j * N_ATR + IDX.lid];
    for (const j of pl) { k.descontentamento[j] = 0; k.listado[j] = 0; st.moral[j] = DECISAO.moral_referencia; w.mercado!.minutos.defice[j] = 0; }
    const j = pl[8]; k.listado[j] = 2; k.descontentamento[j] = DECISAO.moral_descontente + 5;
    expect(w.mercado!.motivoInsatisfacao(j, dia)).toMatch(/pede .*: /);
    k.descontentamento[j] = 0; rever(cl, pl);
    expect(k.listado[j]).toBe(0);
    expect(w.mercado!.motivoInsatisfacao(j, dia)).toBeNull();
    // Um suplente pouco influente não mexe na moral dos outros; uma estrela sim.
    const fraco = pl.slice(DECISAO.influente_top).reverse().find((x) => lid(x) < DECISAO.influente_lideranca)!;
    k.descontentamento[fraco] = 90; rever(cl, pl);
    expect(st.moral[pl[1]]).toBe(DECISAO.moral_referencia);
    k.descontentamento[fraco] = 0; k.descontentamento[pl[0]] = 90; rever(cl, pl);
    expect(st.moral[pl[1]]).toBe(DECISAO.moral_referencia - 1);
    k.descontentamento[pl[0]] = 0;
  });
});

describe('treinador', () => {
  it('a forma, a moral e o pedido de saída mexem na escolha', () => {
    const st = w.jogadores!, cl = w.ligaPorId('ITA1').clubes[2], j = w.mercado!.plantel(cl)[3], peso = pesoTreinador(w);
    const forma = Array.from(st.forma.slice(j * 5, j * 5 + 5)), moral = st.moral[j], li = w.mercado!.contratos.listado[j];
    for (let i = 0; i < 5; i++) st.forma[j * 5 + i] = 80;
    st.moral[j] = 18; w.mercado!.contratos.listado[j] = 0;
    const bem = peso(j);
    for (let i = 0; i < 5; i++) st.forma[j * 5 + i] = 55;
    st.moral[j] = 6; w.mercado!.contratos.listado[j] = 2;
    const mal = peso(j);
    for (let i = 0; i < 5; i++) st.forma[j * 5 + i] = forma[i];
    st.moral[j] = moral; w.mercado!.contratos.listado[j] = li;
    expect(bem - mal).toBeGreaterThan(K.forma.limite + K.quer_sair);
  });
  it('o banco tem sempre um guarda-redes e gente de todos os sectores', () => {
    const st = w.jogadores!;
    for (const cl of w.ligaPorId('ESP1').clubes) {
      const pl = [...w.mercado!.plantel(cl)].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)), gr = pl.filter((j) => POSICOES[st.posNat[j]] === 'GR');
      const onze = [gr[0], ...pl.filter((j) => !gr.includes(j)).slice(0, 10)], livres = pl.filter((j) => !onze.includes(j)), b = escolherBanco(st, livres, 60, dia);
      expect(b.length).toBeLessThanOrEqual(BANCO.lugares);
      expect(b.filter((j) => sector(POSICOES[st.posNat[j]]) === 'G').length).toBe(Math.min(1, gr.length - 1));
      for (const g of ['D', 'M', 'A']) expect(b.filter((j) => sector(POSICOES[st.posNat[j]]) === g).length).toBeGreaterThanOrEqual(Math.min(BANCO.minimos[g], livres.filter((j) => sector(POSICOES[st.posNat[j]]) === g).length));
    }
  });
  it('as substituições seguem o resultado', () => {
    expect(troca(situacao(-1, 70))).toEqual({ entra: 'A', sai: 'M' });
    expect(troca(situacao(1, 75))).toEqual({ entra: 'M', sai: 'A' });
    expect(situacao(3, 60)).toBe('decidido');
    expect(situacao(0, 80)).toBe('normal');
  });
});

describe('finanças', () => {
  it('o orçamento salarial deixa lugar aos outros custos correntes', () => {
    const e = w.economia!, s = e.clubes, k = w.ligaPorId('GER1').clubes[1], ia = new ControladorIA(), antes = s.balancos[k], orc = s.orcSalarios[k], ev = e.ia?.evento[k];
    s.orcSalarios[k] = 0;
    // Prompt 37: os custos operacionais, os outros salários e os encargos são os já fixados para esta época; os do último balanço são os restantes.
    const R = s.receitaPrevista[k];
    const com = (outros: number) => { s.balancos[k] = [{ epoca: 2026, liga: 'GER1', posicao: 5, receitas: { tv: R, transferencias: 0.5 * R }, despesas: { salarios: 0.5 * R, operacionais: 0.9 * R, manutencao: outros * R, aquisicoes: 0.4 * R }, receita: 1.5 * R, despesa: 0, resultado: 0, massaSalarial: 0, caixa: 0, divida: 0, reputacao: 70 }]; return ia.orcamentos(w, e, k, R).salarios / R; };
    const leve = com(0.02), pesado = com(0.12), enorme = com(0.9);
    s.balancos[k] = antes; s.orcSalarios[k] = orc; if (e.ia && ev !== undefined) e.ia.evento[k] = ev;
    expect(pesado).toBeLessThan(leve);
    expect(pesado).toBeLessThanOrEqual(1 - 0.12 - F.salarios_sustentaveis.margem + F.salarios_sustentaveis.risco + 1e-9);
    expect(enorme).toBeGreaterThanOrEqual(F.salarios_sustentaveis.minimo);
  });
});

describe('números das camisolas', () => {
  it('só mudam com a janela aberta e o número novo fica registado para as vendas', () => {
    const u = w.mercado!.util!, m = w.mercado!, j = m.plantel(c)[2];
    const usados = new Set(m.plantel(c).map((x) => numeroDe(w, x))), livre = [...Array(98).keys()].map((x) => x + 1).find((n) => !usados.has(n))!;
    let fechado = dia; while (m.janelaAberta(c, fechado)) fechado++;
    let aberto = dia; while (!m.janelaAberta(c, aberto)) aberto++;
    expect(() => u.mudarNumero(j, livre, fechado, true)).toThrow(/janela/);
    u.mudarNumero(j, livre, aberto, true);
    expect(numeroDe(w, j)).toBe(livre);
    expect(w.economia!.camisolas!.numeroMudou.has(j)).toBe(true);
  });
});

describe('Curso de Gestor', () => {
  it('mostra as datas da época por ordem e as lições, sem mexer no estado', () => {
    const v = vistaCurso(w, c, dia, sim.temporadas.get('ago_mai')!), t = v.datas.map((d) => d.titulo).join('|');
    for (const x of ['Começa: Liga Portugal', 'Última jornada: Liga Portugal', 'Começa: Premier League', 'Fecha a janela', 'Bola de Ouro', 'Balanço anual e imposto', 'Final: Liga dos Campeões', 'Reunião de objectivos', 'fair play', 'Janela das selecções']) expect(t).toContain(x);
    for (let i = 1; i < v.datas.length; i++) expect(v.datas[i].dia).toBeGreaterThanOrEqual(v.datas[i - 1].dia);
    const imposto = v.datas.find((d) => d.titulo.startsWith('Balanço'))!;
    expect(new Date(imposto.dia * 864e5).toISOString().slice(5, 10)).toBe('06-10');
    expect(v.licoes.length).toBeGreaterThanOrEqual(10);
    for (const l of v.licoes) for (const p of l.pontos) expect(p.d).not.toMatch(/undefined|NaN|Infinity/);
    UI_CURSO.tab = 'licoes';
    expect(htmlCurso(v)).toContain('De onde vem o dinheiro');
    UI_CURSO.tab = 'datas';
    expect(htmlCurso(v)).not.toMatch(/undefined|NaN/);
  });

  it('tem as regras novas (pagamentos, bilhetes, ordens, viagens, olheiros, staff) e cada lição abre completa', () => {
    const v = vistaCurso(w, c, dia, sim.temporadas.get('ago_mai')!), dia5 = (t: string) => v.datas.filter((d) => d.titulo === t).map((d) => new Date(d.dia * 864e5).toISOString().slice(5, 10)).sort();
    expect(dia5('Entram os patrocínios')).toEqual(['01-02', '07-01']);
    if (w.economia!.tvFixa[c] > 0) expect(dia5('Entram os direitos de TV')).toEqual(['03-05', '06-05', '09-05', '12-05']);
    expect(dia5('Resultado dos bilhetes de época')).toContain('07-15');
    expect(v.licoes.map((l) => l.id)).toEqual(expect.arrayContaining(['pagamentos', 'bilhetes', 'vendas', 'ordens', 'carga', 'olheiros', 'staff', 'filosofia']));
    expect(new Set(v.licoes.map((l) => l.id)).size).toBe(v.licoes.length);
    for (const l of v.licoes) {
      expect(ICON[l.icone], l.icone).toBeTruthy();
      UI_CURSO.tab = 'licoes'; UI_CURSO.licao = l.id;
      const h = htmlCurso(v);
      expect(h).toContain(l.titulo); expect(h).toContain('data-curso-voltar'); expect(h).not.toMatch(/undefined|NaN|Infinity/);
      for (const n of l.numeros ?? []) expect(`${n.v} ${n.t}`).not.toMatch(/undefined|NaN|Infinity/);
      for (const m of h.matchAll(/src="\.\/(img\/[^"]+)"/g)) expect(existsSync(`public/${m[1]}`), m[1]).toBe(true);
    }
    UI_CURSO.licao = '';
    expect(htmlCurso(v).match(/data-curso-licao=/g)!.length).toBe(v.licoes.length); // todas têm módulo
    UI_CURSO.tab = 'datas';
  });

  it('numa liga de ano civil os bilhetes contam-se para trás do arranque da época', () => {
    const regras = w.ligas[w.liga[c]].regras.epoca as { calendario: string }, antes = regras.calendario, t = sim.temporadas.get('ago_mai')!;
    regras.calendario = 'ano_civil';
    try {
      const v = vistaCurso(w, c, t.base, t);
      expect(v.datas.filter((d) => d.titulo === 'Resultado dos bilhetes de época').map((d) => d.dia)).toEqual([t.base + 364 - BILHETES.ano_civil.resultado]);
      expect(v.licoes.find((l) => l.id === 'bilhetes')!.numeros![0].v).toBe(`${BILHETES.ano_civil.pedido} dias`);
    } finally { regras.calendario = antes; }
  });
});

describe('jovens chamados por faltarem jogadores', () => {
  it('com a equipa completa ninguém sobe; com lesões e castigos os melhores juniores completam o onze e o banco só nesse jogo', () => {
    const st = w.jogadores!, ac = w.academia!;
    for (const k of [c, w.ligaPorId('ENG1').clubes[0]]) {
      const pl = plantelLiga(w, k, dia), antes = [...st.indisponivelAte], castigo = [...st.suspensao];
      for (const j of [...pl, ...ac.jovens(k)]) { st.indisponivelAte[j] = 0; st.suspensao[j] = 0; }
      const cheio = chamados(w, k, dia, pl);
      for (const j of cheio) expect(pl.filter((x) => sector(POSICOES[st.posNat[x]]) === sector(POSICOES[st.posNat[j]])).length).toBeLessThan(CHAMADA.minimos[sector(POSICOES[st.posNat[j]])]);
      // Fica com 9 disponíveis e sem guarda-redes: metade lesionados, metade castigados.
      const fora = [...pl].sort((a, b) => (st.posNat[a] === 0 ? 0 : 1) - (st.posNat[b] === 0 ? 0 : 1) || a - b).slice(0, pl.length - 9);
      fora.forEach((j, i) => { if (i % 2) st.suspensao[j] = 1; else st.indisponivelAte[j] = dia + 30; });
      const sub = [ac.sub21[k].length, ac.sub18[k].length], ch = chamados(w, k, dia, pl);
      expect(ch.length).toBeGreaterThanOrEqual(CHAMADA.total - 9);
      const e = prepararLado(w, k, dia, Rng.de(1), pl).escolha, todos = [...e.onze.jogadores, ...e.banco];
      expect(todos.length).toBe(CHAMADA.total);
      expect(new Set(todos).size).toBe(todos.length);
      expect(todos.some((j) => fora.includes(j))).toBe(false);
      expect(e.banco.some((j) => st.posNat[j] === 0)).toBe(true);
      expect(st.posNat[e.onze.jogadores[0]]).toBe(0);
      if (k === c) {
        const v = vistaTactica(w, k, dia);
        expect(v.chamados.length).toBe(chamados(w, k, dia, w.plantel[k]).length);
        expect(v.caixas.flatMap((x) => x.jogadores).filter((x) => x.jovem).length).toBe(v.chamados.length);
      }
      // Continuam no escalão deles.
      expect([ac.sub21[k].length, ac.sub18[k].length]).toEqual(sub);
      expect(ch.every((j) => !w.plantel[k].includes(j) && ac.escalao[j] > 0)).toBe(true);
      antes.forEach((v, j) => { st.indisponivelAte[j] = v; }); castigo.forEach((v, j) => { st.suspensao[j] = v; });
    }
  });
});
