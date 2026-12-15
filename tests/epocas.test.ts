// Testes obrigatórios da secção 11, sobre 10 épocas completas do mundo fictício.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { DESEMPENHO } from '../src/config/desempenho.ts';
import { NXGN } from '../src/config/nxgn.ts';
import { grupoPos } from '../src/mercado/valor.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { verificarIntegridade, verificarVagas, verificarCalendarioEpoca, verificarCalendarioMundo, impressaoDigital } from '../src/engine/verificacoes.ts';
import type { Temporada } from '../src/engine/season/temporada.ts';
import { atribuirVagas } from '../src/engine/season/qualify.ts';
import { serializarHistorico, desserializarHistorico } from '../src/storage/serializar.ts';
import { metricasRealismo, type DadosRelatorio } from '../src/cli/relatorioEpocas.ts';
import { rankingCoeficientes } from '../src/engine/season/coeficiente.ts';

/** Sementes extra (além da 2026) para as bandas de calibração e de pontos. */
const SEMENTES_BANDAS = [7, 11, 42, 99, 123];

describe('10 épocas do mundo fictício', async () => {
  const w = await mundo(2026);
  const sim = new Simulador(w);
  const integridade: string[] = [];
  const vagas: string[] = [...verificarVagas(w)];
  const calendario: string[] = [];
  const tamanhos = new Map<string, number>(w.ligas.map((l) => [l.regras.id, l.clubes.length]));
  let tamanhosOk = true;
  const fechadas: Temporada[] = [];
  sim.aoFechar = (t) => {
    fechadas.push(t);
    calendario.push(...verificarCalendarioEpoca(t).map((p) => p.msg));
    integridade.push(...verificarIntegridade(w));
    vagas.push(...verificarVagas(w));
    for (const l of w.ligas) if (l.clubes.length !== tamanhos.get(l.regras.id)) tamanhosOk = false;
  };
  sim.simularEpocas(10);
  calendario.push(...verificarCalendarioMundo(fechadas).map((p) => `entre calendários: ${p.msg}`));
  const favoritos: DadosRelatorio['favoritos'] = sim.inicios;
  const H = sim.historico;
  // Bandas de calibração e de pontos (Prompt 6, decisão do utilizador): medidas na soma de 6 sementes (2026, 7, 11, 42, 99, 123; Prompt 8, Bloco C: eram 3), não
  // só na 2026. Com uma semente as faixas ficavam dentro do ruído dos limites, e qualquer mudança no mercado as fazia
  // passar ou falhar ao acaso. A integridade, o determinismo e as outras métricas estruturais continuam na 2026.
  const HS = [H], ppgCamp: number[] = [], ppgUlt: number[] = [];
  { const r = metricasRealismo(w, H, favoritos); ppgCamp.push(...r.ppgCamp); ppgUlt.push(...r.ppgUlt); }
  for (const semente of SEMENTES_BANDAS) {
    const wx = await mundo(semente), sx = new Simulador(wx);
    sx.simularEpocas(10);
    HS.push(sx.historico);
    const r = metricasRealismo(wx, sx.historico, sx.inicios);
    ppgCamp.push(...r.ppgCamp); ppgUlt.push(...r.ppgUlt);
  }

  it('integridade: cada clube numa só divisão; nº de clubes por divisão constante', () => {
    expect(integridade).toEqual([]);
    expect(tamanhosOk).toBe(true);
  });

  it('vagas continentais preenchidas, sem duplicados e só de países com direito', () => {
    expect(vagas).toEqual([]);
  });

  it('calendário único: um só grupo (ago_mai), 10 épocas seguidas; a Libertadores joga lá com as outras (DECISIONS 210)', () => {
    expect(new Set(H.map((r) => r.grupo))).toEqual(new Set(['ago_mai']));
    expect(H.map((r) => r.epoca)).toEqual([2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035]);
    for (const r of H) {
      expect(r.tabelas.BRA1).toBeDefined();
      expect(r.tabelas.ENG1).toBeDefined();
      expect(r.continentais.CLI).toBeDefined();
      expect(r.continentais.UCL).toBeDefined();
    }
  });

  it('calendários sem conflitos (todas as competições)', () => {
    expect(calendario).toEqual([]);
  });

  it('calibração em 10 épocas de jogos de liga (6 sementes)', () => {
    const e = HS.flat().reduce((s, r) => ({ j: s.j + r.estatLiga.jogos, g: s.g + r.estatLiga.golos, c: s.c + r.estatLiga.casa, d: s.d + r.estatLiga.empates, z: s.z + r.estatLiga.zero, c5: s.c5 + r.estatLiga.cincoMais, c7: s.c7 + r.estatLiga.seteMais }), { j: 0, g: 0, c: 0, d: 0, z: 0, c5: 0, c7: 0 });
    expect(e.g / e.j).toBeGreaterThan(2.5);
    expect(e.g / e.j).toBeLessThan(2.7);
    expect(e.c / e.j).toBeGreaterThan(0.43);
    expect(e.c / e.j).toBeLessThan(0.47);
    expect(e.d / e.j).toBeGreaterThan(0.24);
    expect(e.d / e.j).toBeLessThan(0.28);
    expect(e.z / e.j).toBeGreaterThan(0.065);
    expect(e.z / e.j).toBeLessThan(0.087); // 0–0: era < 8,5 %; com a economia do Prompt 12 ~8,5 % (DECISIONS 256)
    expect(e.c5 / e.j).toBeGreaterThan(0.095);
    expect(e.c5 / e.j).toBeLessThan(0.125);
    expect(e.c7 / e.j).toBeLessThan(0.015);
  });

  it('realismo estrutural: pontos, campeões diferentes, favoritos, mobilidade', () => {
    const m = metricasRealismo(w, H, favoritos);
    const dentro = (xs: number[], a: number, b: number) => xs.filter((x) => x >= a && x <= b).length / xs.length;
    // Pontos dos campeões e dos últimos: nas 6 sementes.
    expect(dentro(ppgCamp, 1.9, 2.85)).toBeGreaterThanOrEqual(0.9);
    // Últimos: ≥ 88% (decisão do utilizador no fecho do Prompt 6; era 90%). Há épocas reais de últimos com 10–15 pontos;
    // a faixa continua a apanhar um mercado que destrua os clubes pequenos.
    expect(dentro(ppgUlt, 0.25, 1.15)).toBeGreaterThanOrEqual(0.88);
    const media = m.distintos.reduce((a, b) => a + b, 0) / m.distintos.length;
    expect(media).toBeGreaterThanOrEqual(2.5);
    expect(media).toBeLessThanOrEqual(7);
    expect(m.distintos.filter((x) => x === 1).length).toBeLessThanOrEqual(m.distintos.length * 0.1);
    expect(m.distintos.filter((x) => x === 10).length).toBeLessThanOrEqual(m.distintos.length * 0.15);
    expect(m.fav1 / m.nFav).toBeGreaterThan(0.2);
    expect(m.fav1 / m.nFav).toBeLessThan(0.7);
    expect(m.fav3 / m.nFav).toBeGreaterThan(0.5);
    expect(m.subidas).toBe(m.descidas);
    expect(m.saidas).toBe(m.entradas);
    expect(m.ioio).toBeGreaterThan(0);
    expect(m.duplaSubida).toBeGreaterThan(0);
  });

  it('NXGN 50 (Prompt 16): 10 listas seguidas, uma por Agosto, com mistura realista de países e posições', () => {
    const nx = w.nxgn!, st = w.jogadores!;
    expect(nx.listas).toHaveLength(10);
    for (const l of nx.listas) {
      expect(l.entradas).toHaveLength(50);
      const paises = new Map<string, number>(), grupos = new Map<string, number>();
      for (const e of l.entradas) {
        const p = st.paises[st.pais[e.j]]; paises.set(p, (paises.get(p) ?? 0) + 1);
        const g = grupoPos(st.posNat[e.j]); grupos.set(g, (grupos.get(g) ?? 0) + 1);
      }
      expect(paises.size, `países em ${l.ano}`).toBeGreaterThanOrEqual(8);
      expect(Math.max(...paises.values()), `maior país em ${l.ano}`).toBeLessThanOrEqual(NXGN.max_por_pais);
      for (const g of ['DEF', 'MED', 'AVA']) expect(grupos.get(g) ?? 0, `${g} em ${l.ano}`).toBeGreaterThanOrEqual(4);
    }
    // Entre listas há quem fique (movimento) e quem entre.
    const l2 = nx.listas[1];
    expect(l2.entradas.some((e) => nx.movimento(l2.ano, e.j) !== 'novo')).toBe(true);
    expect(l2.entradas.some((e) => nx.movimento(l2.ano, e.j) === 'novo')).toBe(true);
  });

  it('determinismo: a mesma semente dá exactamente os mesmos resultados', async () => {
    const w2 = await mundo(2026);
    const s2 = new Simulador(w2);
    for (let e = 0; e < 3; e++) s2.simularEpoca();
    expect(impressaoDigital(s2.historico)).toBe(impressaoDigital(H.slice(0, s2.historico.length)));
    const w3 = await mundo(2027);
    const s3 = new Simulador(w3);
    s3.simularEpoca();
    expect(impressaoDigital(s3.historico)).not.toBe(impressaoDigital(H.slice(0, 1)));
  }, DESEMPENHO.epocas_determinismo_ms);

  it('vagas: a vaga da taça e a do campeão em título descem em cascata na liga', () => {
    const ordemEng = [...w.ligaPorId('ENG1').clubes];
    const entradas = new Map(w.pacotes.map((p) => {
      const l1 = w.ligas[p.ligas[0]];
      const ordem = [...l1.clubes];
      return [l1.regras.id, { liga: l1.regras.id, ordem, pos: new Map(ordem.map((x, i) => [x, i + 1])), campeao: ordem[0],
        vencedoresTaca: new Map(l1.regras.id === 'ENG1' ? [['UEL', ordem[0]]] : []) }];
    }));
    // O campeão inglês é também campeão em título da UCL e vencedor da taça.
    const v = atribuirVagas(w, entradas, { detentores: new Map([['UCL', ordemEng[0]]]), bonus: [] });
    const eng = [...v.values()].flat().filter((q) => q.liga === 'ENG1').map((q) => q.clube);
    // Campeão em título + 4 UCL + 2 UEL (taça desce) + 1 UECL = 8 clubes ingleses, os 8 primeiros.
    expect([...eng].sort((a, b) => a - b)).toEqual(ordemEng.slice(0, 8).sort((a, b) => a - b));
    expect(v.get('UCL')!.find((q) => q.clube === ordemEng[0])!.via).toContain('campeão em título');
    expect(v.get('UEL')!.some((q) => q.liga === 'ENG1' && q.via.includes('vaga da taça'))).toBe(true);
    // Totais: UCL 28+1 (detentor) + 0 bónus; o detentor da UEL não existe aqui.
    expect(v.get('UCL')!.length).toBe(29);
  });

  it('play-offs de acesso: vencedores e perdedores entram na competição certa', () => {
    const r = H[H.length - 1];
    for (const [id, a] of Object.entries(r.acesso)) {
      expect(a.vencedores.length * 2).toBe(a.participantes.length);
      const destinoVenc = id.replace('_PO', '');
      const destinoPerd = id === 'UCL_PO' ? 'UEL' : 'UECL';
      for (const x of a.vencedores) expect(r.continentais[destinoVenc].fases[x]).toBeDefined();
      for (const x of a.participantes.filter((y) => !a.vencedores.includes(y))) expect(r.continentais[destinoPerd].fases[x]).toBeDefined();
    }
  });

  it('coeficiente UEFA e bónus do ranking para as 2 melhores associações', () => {
    for (const r of H.filter((h) => h.grupo === 'ago_mai')) {
      // A EUR1 (Resto da Europa) não é uma associação: fica fora do bónus (pedido do utilizador, 16/12/2026).
      const melhores = Object.entries(r.coeficientes).filter(([l]) => l !== 'EUR1').sort((a, b) => b[1] - a[1]).slice(0, 2).map(([l]) => l);
      expect(rankingCoeficientes(r.coeficientes).at(-1)?.[0] === 'EUR1' || !('EUR1' in r.coeficientes)).toBe(true);
      expect(r.bonusProxima).toEqual(melhores);
      expect(Object.keys(r.detentoresProxima).sort()).toEqual(['UCL', 'UECL', 'UEL']);
    }
  });

  it('a gravação de uma época faz ida e volta', () => {
    const r = H[H.length - 1];
    const [d] = desserializarHistorico(serializarHistorico([r]));
    expect(d.campeoes).toEqual(r.campeoes);
    expect(Array.from(d.jogos!.dados)).toEqual(Array.from(r.jogos!.dados));
  });
});
