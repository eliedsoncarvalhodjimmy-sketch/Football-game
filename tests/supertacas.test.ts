// Supertaças (18/12/2026): formato a dois e a quatro, participantes pela época anterior, calendário, histórico,
// prémios e a vista das Competições (taças e supertaças por ronda).
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Rng } from '../src/core/rng.ts';
import { Supertaca } from '../src/engine/competitions/supertaca.ts';
import { vencedor } from '../src/engine/competitions/base.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { participantesSupertaca } from '../src/engine/season/supertacas.ts';
import { SUPERTACAS, cfgSupertaca } from '../src/config/supertacas.ts';
import { verificarCalendarioEpoca } from '../src/engine/verificacoes.ts';
import { vistaCompeticoes } from '../src/jogo/vistasA4.ts';

describe('Supertaça: competição', () => {
  it('a quatro: meias 1.º × 4.º e 2.º × 3.º, final marcada depois das meias; a dois: jogo único', () => {
    const s = new Supertaca('X', 'X', [10, 11, 12, 13], [{ semana: 27, dias: [2] }, { semana: 28, dias: [2] }], true, Rng.de(1, 'x'));
    const m = s.jogosDaSemana(27);
    expect(m.map((j) => [j.casa, j.fora])).toEqual([[10, 13], [11, 12]]);
    expect(s.rondasFuturas(10)).toEqual([{ semana: 28, dias: [2], ronda: 2, final: true }]);
    m[0].r = { gc: 0, gf: 1 }; s.registar(m[0]);
    m[1].r = { gc: 2, gf: 2, pen: [4, 3] }; s.registar(m[1]);
    const f = s.jogosDaSemana(28);
    expect(f.length).toBe(1);
    expect([f[0].casa, f[0].fora]).toEqual([11, 13]);
    expect(f[0].neutro).toBe(true);
    f[0].r = { gc: 1, gf: 0 }; s.registar(f[0]);
    expect(s.terminada()).toBe(true);
    expect([s.vencedorFinal, s.finalista]).toEqual([11, 13]);
    const d = new Supertaca('Y', 'Y', [5, 6], [{ semana: 4, dias: [5] }], false, Rng.de(1, 'y'));
    const j = d.jogosPrevistos(4)[0];
    expect([j.casa, j.fora, j.neutro, j.ranhura]).toEqual([5, 6, false, 'fds']);
    j.r = { gc: 0, gf: 2 }; d.registar(j);
    expect(d.vencedorFinal).toBe(vencedor(j));
  });
});

describe('Supertaças no mundo', async () => {
  const w = await mundo(2026);
  const sim = new Simulador(w);
  const t = sim.temporada;
  const ids = [...t.supertacas.keys()];
  const antes = new Map([...t.supertacas].map(([id, s]) => [id, [...s.participantes]]));
  const premiosAntes = new Map<number, number>();
  for (const s of t.supertacas.values()) for (const c of s.participantes) premiosAntes.set(c, w.economia!.clubes.conta(c, 'premios'));
  // Prémio da Supertaça Europeia (semana 6), medido logo a seguir (as contas zeram na passagem de época).
  while (sim.temporada.semana <= 6) sim.simularSemana();
  const ganhoUESC = (antes.get('UESC') ?? []).map((c) => w.economia!.clubes.conta(c, 'premios') - premiosAntes.get(c)!);
  const reg = sim.simularEpoca();
  const t2 = sim.temporada;

  it('há a Supertaça Europeia e as nacionais dos países com supertaça; Espanha a quatro, Portugal a dois', () => {
    expect(ids).toContain('UESC');
    for (const id of ['POR-SUP', 'ENG-SUP', 'ESP-SUP', 'ITA-SUP', 'GER-SUP', 'FRA-SUP']) expect(ids).toContain(id);
    expect(antes.get('ESP-SUP')!.length).toBe(4);
    expect(antes.get('POR-SUP')!.length).toBe(2);
    expect(antes.get('UESC')!.length).toBe(2);
    for (const p of antes.values()) expect(new Set(p).size).toBe(p.length);
  });

  it('jogam-se nas datas do config (Portugal: sábado antes da 1.ª jornada; Espanha: Janeiro) e o calendário continua válido', () => {
    const jogos = t.jogos.filter((j) => j.comp === 'POR-SUP');
    expect(jogos.length).toBe(1);
    expect(jogos[0].semana).toBe(4);
    const esp = t.jogos.filter((j) => j.comp === 'ESP-SUP');
    expect(esp.map((j) => j.semana).sort()).toEqual([27, 27, 28]);
    const ids = new Set(ids0());
    const problemas = verificarCalendarioEpoca(t).filter((p) => [...ids].some((c) => p.msg.includes(`clube ${c} `)));
    expect(problemas).toEqual([]);
    function ids0() { return [...t.supertacas.values()].flatMap((s) => s.participantes); }
  });

  it('o vencedor fica no registo da época e no histórico; os prémios pagam-se aos participantes', () => {
    for (const id of ids) expect(reg.supertacas?.[id]?.vencedor).toBeGreaterThanOrEqual(0);
    const h = w.historico!.competicao('ESP-SUP', sim.historico);
    expect(h.at(-1)?.fonte).toBe('jogo');
    const cfg = cfgSupertaca('UESC')!;
    expect(ganhoUESC.length).toBe(2);
    for (const g of ganhoUESC) expect(g).toBeGreaterThanOrEqual(cfg.premios.rondas_eur[0]);
    expect(Math.max(...ganhoUESC)).toBeGreaterThanOrEqual(cfg.premios.rondas_eur[0] + cfg.premios.campeao_extra_eur);
  });

  it('época seguinte: campeão da liga contra o vencedor da taça (ou o vice, se for o mesmo clube)', () => {
    const cfg = SUPERTACAS.nacionais.find((s) => s.id === 'POR-SUP')!;
    const camp = reg.campeoes.POR1, taca = reg.tacas['POR-TDP'].vencedor;
    const esperado = camp !== taca ? [camp, taca] : [camp, reg.tabelas.POR1.map((l) => l.clube).find((c) => c !== camp)];
    expect(participantesSupertaca(w, cfg)).toEqual(esperado);
    expect(t2.supertacas.get('POR-SUP')!.participantes).toEqual(esperado);
  });

  it('Competições: a taça e a supertaça aparecem com as eliminatórias por ronda', () => {
    const c = antes.get('ESP-SUP')![0];
    const v = vistaCompeticoes(w, c, t, sim.historico, 'ESP-SUP');
    expect(v.tipoSel).toBe('supertaca');
    expect(v.fases.map((f) => f.nome)).toEqual(['Meias-finais', 'Final']);
    expect(v.comps.find((x) => x.id === 'ESP-SUP')).toMatchObject({ grupo: w.pacotes.find((p) => p.manifest.pais === 'ESP')!.manifest.nome, minha: true });
    const vt = vistaCompeticoes(w, c, t, sim.historico, 'ESP-CDR');
    expect(vt.tipoSel).toBe('taca');
    expect(vt.fases.at(-1)?.nome).toBe('Final');
    expect(vt.fases.at(-1)?.eliminatorias.length).toBe(1);
  });
});
