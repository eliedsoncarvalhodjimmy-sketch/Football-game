// Reunião de objectivos (19/12/2026): a 1 de Julho, com os quatro; tudo ligado; decide o presidente ou ficam as recomendações.
import { describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { OBJECTIVOS_EPOCA } from '../src/config/objectivos.ts';
import { recomendar, pareceres } from '../src/gabinete/objectivosCalc.ts';
import { vistaReunioes } from '../src/jogo/vistaGabinete.ts';
import { prepararReuniao, validar, anoEpoca, naJanela } from '../src/gabinete/objectivos.ts';

async function ateReuniao(clube: number) {
  const a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[clube].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  for (let k = 0; k < 60 && !a.w!.gabinete!.reuniaoObj; k++) a.avancarDia();
  return a;
}

describe('reunião de objectivos', () => {
  it('abre no arranque da carreira (Julho), tudo ligado, o presidente decide e sai o plano de recrutamento', async () => {
    const a = await ateReuniao(3);
    const w = a.w!, g = w.gabinete!, r = g.reuniaoObj!, c = a.clube;
    expect(r).toBeTruthy();
    expect(r.dia).toBeGreaterThanOrEqual(Math.round(Date.UTC(2026, 5, 28) / 864e5)); // 28 de Junho ou o arranque da carreira
    expect(g.mensagens.some((m) => m.tipo === 'objectivos')).toBe(true);
    // Ainda sem o plano de recrutamento da época (espera pela reunião).
    expect(g.mensagens.some((m) => m.tipo === 'plano' && m.dia >= r.dia - 14)).toBe(false);
    expect(r.liga.map((o) => o.id)).toContain('titulo');
    expect(r.liga.map((o) => o.id)).toContain('manutencao');
    expect(r.liga.find((o) => o.id === r.recLiga)!.realismo).not.toBe('irrealista');
    // Mais ambição → mais facturação prevista, mais orçamento pedido.
    const baixo = recomendar(r.base, 'manutencao', r.taca?.rec ?? null, r.cont?.rec ?? null), alto = recomendar(r.base, 'titulo', r.taca?.rec ?? null, r.cont?.rec ?? null);
    expect(alto.faturacao).toBeGreaterThanOrEqual(baixo.faturacao);
    expect(alto.transferenciasChefe).toBeGreaterThanOrEqual(baixo.transferenciasChefe);
    expect(alto.socios).toBeGreaterThanOrEqual(baixo.socios);
    // Pareceres: o treinador recusa um título irrealista; aceita a proposta.
    expect(pareceres(r.base, r.proposta, { liga: 'realista', taca: null, cont: null }).find((p) => p.quem === 'treinador')!.aprova).toBe(true);
    expect(pareceres(r.base, { ...r.proposta, liga: 'titulo' }, { liga: 'irrealista', taca: null, cont: null }).find((p) => p.quem === 'treinador')!.aprova).toBe(false);
    // Limites: acima do máximo da caixa não passa.
    expect(() => a.comando({ tipo: 'objectivos', escolha: { ...r.proposta, transferencias: r.rec.transferenciasMax * 2 + 1e6 } })).toThrow();
    // Decisão do presidente: objectivo ambicioso e orçamentos.
    const amb = r.liga.filter((o) => o.alvo < r.esperada).sort((x, y) => y.alvo - x.alvo)[0] ?? r.liga[0];
    const rec = recomendar(r.base, amb.id, r.proposta.taca, r.proposta.continental);
    const escolha = { ...r.proposta, liga: amb.id, salarios: rec.salarios, transferencias: rec.transferencias };
    a.comando({ tipo: 'objectivos', escolha });
    const s = w.economia!.clubes;
    expect(Math.round(s.orcTransferencias[c])).toBe(rec.transferencias);
    expect(Math.round(s.orcSalarios[c])).toBe(rec.salarios);
    expect(g.objectivos.get(r.ano)!.modo).toBe('presidente');
    expect(w.economia!.objectivos[c]).toBeTruthy();
    expect(g.mensagens.some((m) => m.tipo === 'plano' && m.titulo.startsWith('Reunião de contratações'))).toBe(true);
    expect(w.mercado!.recrutamento.porClube.get(c)!.orcamento).toBe(rec.transferencias);
    if (r.esperada - amb.alvo >= 2) expect(w.mercado!.recrutamento.porClube.get(c)!.perfil).toBe('rendimento');
    expect(() => a.comando({ tipo: 'objectivos', escolha })).toThrow();
    // Vista: o andamento dos objectivos.
    for (let k = 0; k < 30; k++) a.avancarDia();
    const v = vistaReunioes(w, c, a.sim!.segunda + a.sim!.diaSemana, 0, a.sim!.temporadas.get('ago_mai'));
    expect(v.objectivos?.decididos?.linhas.length).toBeGreaterThanOrEqual(6);
    expect(v.objectivos!.decididos!.linhas.every((l) => ['cumprido', 'em curso', 'falhado'].includes(l.estado))).toBe(true);
  }, 600000);

  it('a recomendação continental é sempre uma das opções (entrada directa ou pré-eliminatória), para todos os apurados', async () => {
    const a = await ateReuniao(3);
    const w = a.w!, dia = a.hoje;
    let n = 0;
    for (const [, q] of w.qualificados) for (const { clube } of q) {
      const r = prepararReuniao(w, clube, dia, undefined);
      if (!r?.cont) continue;
      n++;
      expect(r.cont.opcoes.map((o) => o.id)).toContain(r.cont.rec);
      expect(() => validar(r, r.proposta)).not.toThrow();
    }
    expect(n).toBeGreaterThan(20);
  }, 600000);

  it('sem decisão no prazo, ficam as recomendações', async () => {
    const a = await ateReuniao(8);
    const g = a.w!.gabinete!, r = g.reuniaoObj!;
    for (let k = 0; k <= OBJECTIVOS_EPOCA.prazo_dias; k++) a.avancarDia();
    const o = g.objectivos.get(r.ano)!;
    expect(o.modo).toBe('automatico');
    expect(o.liga).toBe(r.proposta.liga);
    expect(Math.round(a.w!.economia!.clubes.orcTransferencias[a.clube])).toBeGreaterThanOrEqual(0);
  }, 600000);
});

describe('datas (24/12/2026): época de gestão desde 21 de Junho, reunião a 28', () => {
  const d = (m: number, x: number) => Math.round(Date.UTC(2027, m, x) / 864e5);
  it('20 de Junho ainda é da época que acaba; 21 já é da seguinte; reunião de 28 de Junho a 31 de Agosto', () => {
    expect(anoEpoca(d(5, 20))).toBe(2026);
    expect(anoEpoca(d(5, 21))).toBe(2027);
    expect(anoEpoca(d(0, 15))).toBe(2026);
    expect(naJanela(d(5, 27))).toBe(false);
    expect(naJanela(d(5, 28))).toBe(true);
    expect(naJanela(d(7, 31))).toBe(true);
    expect(naJanela(d(8, 1))).toBe(false);
    expect(OBJECTIVOS_EPOCA.prazo_dias).toBe(7);
  });
});
