// Fase 2, Bloco C: treinadores (geração, efeitos) e interferência do utilizador.
import { describe, expect, it, beforeAll } from 'vitest';
import { mundo } from './helpers.ts';
import type { World } from '../src/engine/world.ts';
import { diaInicioMundo } from '../src/engine/world.ts';
import { PERFIS, ATRIBUTOS_TREINADOR } from '../src/config/treinadores.ts';
import { N_ATR } from '../src/config/atributos.ts';
import { novaRelacao, probabilidades, sugerir, recuperarSemana, nivelConflito } from '../src/coaches/interferencia.ts';
import { escolherOnze, preencher, planoDe, disponivel } from '../src/match/onze.ts';
import { PAPEIS_DA_POSICAO, IDX_POS } from '../src/config/papeis.ts';
import { factorLugar } from '../src/match/ratings.ts';
import { prepararLado, prepararLados, registarLado } from '../src/match/rapido.ts';
import { staff2D } from '../src/match/staffJogo.ts';
import { Rng } from '../src/core/rng.ts';
import type { Treinador } from '../src/coaches/store.ts';

let w: World;
const dia = diaInicioMundo() + 40;
beforeAll(async () => { w = await mundo(); }, 60000);

const comAtributos = (t: Treinador, a: Partial<Treinador['atributos']>): Treinador => ({ ...t, atributos: { ...t.atributos, ...a } });

describe('treinadores gerados', () => {
  it('um por clube, 7 atributos 1–20, os 8 estilos presentes, determinísticos', async () => {
    const ts = w.motor!.treinadores;
    expect(ts.length).toBe(w.clubes.length);
    for (const t of ts) for (const a of ATRIBUTOS_TREINADOR) { expect(t.atributos[a]).toBeGreaterThanOrEqual(1); expect(t.atributos[a]).toBeLessThanOrEqual(20); }
    const perfis = new Set(ts.map((t) => t.perfil));
    for (const p of PERFIS) expect(perfis.has(p.id)).toBe(true);
    const w2 = await mundo();
    expect(w2.motor!.treinadores.map((t) => t.nome + t.perfil + t.atributos.tactica)).toEqual(ts.map((t) => t.nome + t.perfil + t.atributos.tactica));
  }, 60000);

  it('perfil e qualidade coerentes com a reputação do clube', () => {
    const ts = w.motor!.treinadores;
    const rep = (ids: string[]) => { const x = ts.filter((t) => ids.includes(t.perfil)); return x.reduce((s, t) => s + w.reputacao[t.clube], 0) / x.length; };
    expect(rep(['tiki_taka', 'gegenpressen'])).toBeGreaterThan(rep(['bloco_medio_baixo', 'contra_ataque']));
    const grandes = ts.filter((t) => w.reputacao[t.clube] >= 80), pequenos = ts.filter((t) => w.reputacao[t.clube] <= 40);
    const tac = (x: Treinador[]) => x.reduce((s, t) => s + t.atributos.tactica, 0) / x.length;
    expect(tac(grandes)).toBeGreaterThan(tac(pequenos) + 2);
  });

  // Prompt 31: a autoridade (atributo da ficha) mexe só nos cartões por protestos e indisciplina (±10% deles).
  it('autoridade baixa dá mais cartões', () => {
    const l = w.ligaPorId('ESP1').clubes, F = w.fichas, i = F.linha(w.motor!.treinadores[l[3]].id), orig = F.a(i, 'autoridade');
    const cartoes = (d: number) => { F.editar(i, { atr: { autoridade: d } }); return staff2D(prepararLados(w, l[2], l[3], dia, Rng.de(3, 'disc'))[1].staff, undefined)!.cartoes; };
    const alta = cartoes(20), baixa = cartoes(1);
    F.editar(i, { atr: { autoridade: orig } });
    expect(baixa).toBeGreaterThan(alta * 1.05); expect(baixa).toBeLessThanOrEqual(1.1); expect(alta).toBeGreaterThanOrEqual(0.9);
  });

  // Prompt 31: a gestão de pessoas abranda (ou acelera) as quedas de moral até 10%.
  it('gestão de pessoas alta segura a moral depois das derrotas', () => {
    const c = w.ligaPorId('ITA1').clubes[5], f = w.ligaPorId('ITA1').clubes[6], F = w.fichas, i = F.linha(w.motor!.treinadores[c].id), orig = F.a(i, 'gestao'), st = w.jogadores!;
    const moralDepois = (g: number) => {
      F.editar(i, { atr: { gestao: g } });
      let s = 0;
      for (let n = 0; n < 40; n++) {
        const lado = prepararLados(w, c, f, dia, Rng.de(1))[0];
        for (const j of lado.escolha.onze.jogadores) st.moral[j] = 13;
        lado.staff!.palestra.certa = true;
        for (let k = 0; k < 3; k++) registarLado(w, lado, 0, 3, 0.8, 90, dia + k * 7, Rng.de(2, n, k), false);
        s += lado.escolha.onze.jogadores.reduce((x, j) => x + st.moral[j], 0) / 11;
        for (const j of w.plantel[c]) { st.indisponivelAte[j] = 0; st.suspensao[j] = 0; }
      }
      return s / 40;
    };
    const fraca = moralDepois(2), forte = moralDepois(19);
    F.editar(i, { atr: { gestao: orig } });
    expect(forte).toBeGreaterThan(fraca + 0.05);
  });
});

describe('escolha do guarda-redes', () => {
  it('joga o melhor guarda-redes, mesmo quando o papel pedido não é o dele e mesmo cansado', () => {
    const st = w.jogadores!;
    const GR = IDX_POS.GR;
    const valor = (j: number) => Math.max(...PAPEIS_DA_POSICAO.GR.map((r) => st.adequacao(j, r) * factorLugar(st, j, GR, r)));
    for (const c of w.ligaPorId('ENG1').clubes) {
      const cand = w.plantel[c].filter((j) => disponivel(st, j, dia));
      const grs = cand.filter((j) => st.posNat[j] === GR);
      if (grs.length < 2) continue;
      const melhor = grs.reduce((a, b) => (valor(b) > valor(a) ? b : a));
      for (const papel of ['gr_cla', 'gr_lib']) {
        const plano = planoDe('4-3-3', { 0: papel });
        expect(preencher(st, cand, plano).jogadores[0]).toBe(melhor);
        // Cansado (peso baixo entre os jogadores de campo), continua a ser ele: os guarda-redes rodam por taça e estatuto.
        const pesos = new Float32Array(cand.length).fill(1);
        pesos[cand.indexOf(melhor)] = 0.5;
        expect(preencher(st, cand, plano, pesos).jogadores[0]).toBe(melhor);
      }
    }
  });
});

describe('interferência do utilizador (3.3)', () => {
  const clube = () => w.ligaPorId('ENG1').clubes[4];
  it('aceita mais com capital alto, treinador adaptável e pouca autoridade; ignora mais no caso contrário', () => {
    const t = w.motor!.treinadores[clube()];
    const aberto = comAtributos(t, { gestao: 4, adaptabilidade: 18 });
    const fechado = comAtributos(t, { gestao: 19, adaptabilidade: 3 });
    const pa = probabilidades(aberto, { ...novaRelacao(aberto), capital: 90 }, 2);
    const pf = probabilidades(fechado, { ...novaRelacao(fechado), capital: 20 }, 2);
    expect(pa.aceita).toBeGreaterThan(0.7);
    expect(pf.ignora).toBeGreaterThan(0.6);
    for (const p of [pa, pf]) { expect(p.parcial).toBeGreaterThanOrEqual(0); expect(p.aceita + p.parcial + p.ignora).toBeCloseTo(1, 9); }
    // Pedidos maiores são mais difíceis de aceitar.
    expect(probabilidades(t, novaRelacao(t), 6).aceita).toBeLessThan(probabilidades(t, novaRelacao(t), 1).aceita);
  });

  it('aceita: aplica a formação e o onze sugeridos, gasta capital e autoridade', () => {
    const c = clube();
    const st = w.jogadores!;
    const t = comAtributos(w.motor!.treinadores[c], { gestao: 2, adaptabilidade: 20 });
    const dele = escolherOnze(st, w.plantel[c], t, dia, Rng.de(1));
    const outra = dele.plano.formacao.id === '4-4-2' ? '4-3-3' : '4-4-2';
    const suplente = dele.banco.find((j) => st.posNat[j] !== 0)!;
    const onze = dele.onze.jogadores.map((j, s) => (s === 10 ? suplente : j));
    const r = { ...novaRelacao(t), capital: 100 };
    let res;
    for (let k = 0; ; k++) { res = sugerir(st, w.plantel[c], t, { ...r, historico: [] }, { formacao: outra, onze, instrucoes: { pressao: 1 } }, dia, Rng.de(5, k)); if (res.decisao === 'aceita') break; }
    expect(res.escolha.onze.formacao.id).toBe(outra);
    expect(res.escolha.onze.jogadores).toContain(suplente);
    expect(res.escolha.onze.instrucoes.pressao).toBe(1);
    expect(res.aplicadas).toBe(res.pedidas);
    const r2 = { ...r, historico: [] };
    for (let k = 0; ; k++) { const x = sugerir(st, w.plantel[c], t, r2, { formacao: outra }, dia, Rng.de(6, k)); if (x.decisao === 'aceita') break; Object.assign(r2, { ...r, historico: [] }); }
    expect(r2.capital).toBeLessThan(100);
    expect(r2.autoridade).toBeLessThan(novaRelacao(t).autoridade);
  });

  it('ignora: joga o onze dele; parcial: aplica só parte do pedido', () => {
    const c = clube();
    const st = w.jogadores!;
    const t = comAtributos(w.motor!.treinadores[c], { gestao: 12, adaptabilidade: 10 });
    const dele = escolherOnze(st, w.plantel[c], t, dia, Rng.de(1));
    const outra = dele.plano.formacao.id === '4-4-2' ? '4-3-3' : '4-4-2';
    const vistos = new Set<string>();
    for (let k = 0; k < 200 && vistos.size < 3; k++) {
      const res = sugerir(st, w.plantel[c], t, novaRelacao(t), { formacao: outra, instrucoes: { mentalidade: 2, ritmo: 1 } }, dia, Rng.de(7, k));
      vistos.add(res.decisao);
      if (res.decisao === 'ignora') { expect(res.escolha.onze.formacao.id).toBe(dele.plano.formacao.id); expect(res.aplicadas).toBe(0); }
      if (res.decisao === 'parcial') { expect(res.aplicadas).toBeGreaterThan(0); expect(res.aplicadas).toBeLessThan(res.pedidas); }
    }
    expect(vistos.size).toBe(3);
  });

  it('abuso faz crescer o conflito (mais depressa com pouca gestão); recupera com as semanas', () => {
    const c = clube();
    const st = w.jogadores!;
    const conflitoApos = (gestao: number) => {
      const t = comAtributos(w.motor!.treinadores[c], { gestao, adaptabilidade: 6 });
      const r = novaRelacao(t);
      for (let k = 0; k < 8; k++) sugerir(st, w.plantel[c], t, r, { formacao: '5-3-2', instrucoes: { mentalidade: -2, linha: -1 } }, dia, Rng.de(8, k));
      return { r, t };
    };
    const fraca = conflitoApos(3), forte = conflitoApos(18);
    expect(fraca.r.conflito).toBeGreaterThan(forte.r.conflito);
    expect(nivelConflito(fraca.r)).not.toBe('baixo');
    const antes = fraca.r.conflito;
    for (let k = 0; k < 10; k++) recuperarSemana(fraca.t, fraca.r);
    expect(fraca.r.conflito).toBeLessThan(antes);
    expect(fraca.r.recentes).toBeLessThan(1);
  });

  it('integração: a sugestão pendente é usada no jogo do clube do utilizador e consumida', () => {
    const c = clube();
    const m = w.motor!;
    m.definirClubeUtilizador(c);
    m.sugestao = { instrucoes: { largura: 1 } };
    const lado = prepararLado(w, c, dia, Rng.de(9));
    expect(m.sugestao).toBeNull();
    expect(m.ultimaDecisao).not.toBeNull();
    if (m.ultimaDecisao!.decisao !== 'ignora') expect(lado.escolha.onze.instrucoes.largura).toBe(1);
    m.clubeUtilizador = -1; m.relacao = null;
  });
});

describe('gravação dos jogadores', () => {
  it('exportar → importar devolve o mesmo estado (atributos, clube, estatísticas, OVR recalculado)', async () => {
    const { PlayerStore } = await import('../src/players/store.ts');
    const st = w.jogadores!;
    const b = PlayerStore.importar(st.exportar());
    expect(b.n).toBe(st.n);
    for (const i of [0, 1, 500, st.n - 1]) {
      expect(b.ids[i]).toBe(st.ids[i]);
      expect(b.nomes[i]).toBe(st.nomes[i]);
      expect(b.clube[i]).toBe(st.clube[i]);
      expect(b.ovrNat(i)).toBe(st.ovrNat(i));
      expect(Array.from(b.atr.subarray(i * N_ATR, i * N_ATR + N_ATR))).toEqual(Array.from(st.atr.subarray(i * N_ATR, i * N_ATR + N_ATR)));
      expect(b.idx(st.ids[i])).toBe(i);
    }
  });
});
