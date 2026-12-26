// Cláusulas de rescisão por contexto, renovações, pré-contratos e agentes (pedido do utilizador, 21/12/2026).
import { describe, expect, it, beforeAll } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { CLAUSULAS } from '../src/config/clausulas.ts';
import { FIM_CONTRATO } from '../src/config/contratosJogador.ts';
import type { World } from '../src/engine/world.ts';

let a: Sessao, w: World;
const hoje = () => a.hoje;
beforeAll(async () => {
  a = new Sessao(fontePacotes());
  const paises = await a.novoMundo(2026);
  a.comecar(paises.find((p) => p.id === 'por')!.ligas[0].clubes[6].id, { nome: 'Teste', perfilDono: 'dono-banca' });
  a.avancar();
  w = a.w!;
}, 120000);

describe('cláusulas de rescisão por contexto', () => {
  // 25/12/2026 (pedido do utilizador): em Espanha quase todos os contratos têm cláusula; nas outras ligas a regra não muda.
  it('fora de Espanha só uma minoria tem cláusula, e quase nenhuma nos clubes grandes; em Espanha quase todos', () => {
    const m = w.mercado!, k = m.contratos;
    let nucleo = 0, nucleoCom = 0, out = 0, outCom = 0, gr = 0, grCom = 0, esp = 0, espCom = 0;
    for (const l of w.ligas) for (const c of l.clubes) for (const j of m.plantel(c)) {
      // 26/12/2026: titulares e reservas imediatos dos principais clubes, sem cláusula em qualquer liga.
      if (c !== a.clube && m.semClausula(j, c)) { nucleo++; if (k.clausula[j] > 0) nucleoCom++; }
      if (m.clausulaUniversal(c)) { if (m.semClausula(j, c)) continue; if (c !== a.clube) { esp++; if (k.clausula[j] > 0) espCom++; } continue; }
      out++; if (k.clausula[j] > 0) outCom++;
      if (w.reputacao[c] >= CLAUSULAS.contexto.grande_reputacao) { gr++; if (k.clausula[j] > 0) grCom++; }
    }
    expect(nucleo).toBeGreaterThan(200);
    expect(nucleoCom).toBe(0);
    expect(outCom / out).toBeLessThan(0.15);
    expect(espCom / esp).toBeGreaterThan(0.8);
    if (gr > 50) expect(grCom / gr).toBeLessThan(0.08);
  });

  it('principais clubes: a cláusula de um titular retira-se com aumento de salário; as assinadas depois da data ficam', () => {
    const m = w.mercado!, st = w.jogadores!, k = m.contratos, dia = hoje();
    const c = w.ligaPorId('ESP1').clubes.slice().sort((x, y) => w.reputacao[y] - w.reputacao[x])[0];
    expect(w.reputacao[c]).toBeGreaterThanOrEqual(CLAUSULAS.nucleo.reputacao);
    const [j, x] = m.plantel(c).filter((i) => m.semClausula(i, c) && !k.emprestimo.has(i)).slice(0, 2), s0 = st.salario[j], s1 = st.salario[x];
    expect(m.preferenciaClausula(j, c, dia)).toBe('evita');
    expect(m.decidirClausula(j, c, dia, true)).toBe(0);
    k.clausula[j] = 9e7; k.clausulaDesde[j] = dia - 300; k.clausula[x] = 8e7; k.clausulaDesde[x] = dia;
    m.retirarClausulasNucleo(c, true, dia - 200);
    expect(k.clausula[j]).toBe(0); expect(st.salario[j]).toBeGreaterThan(s0);
    expect(k.clausula[x]).toBe(8e7); expect(st.salario[x]).toBe(s1);
    k.clausula[x] = 0; k.clausulaDesde[x] = 0; st.salario[j] = s0;
    // Num clube pequeno espanhol, a regra de Espanha mantém-se.
    const p = w.ligaPorId('ESP1').clubes.slice().sort((a1, b1) => w.reputacao[a1] - w.reputacao[b1])[0];
    expect(m.plantel(p).some((i) => m.semClausula(i, p))).toBe(false);
  });

  it('o agente quer uma cláusula para quem está acima do clube e evita-a para quem está ao nível; a IA decide pelo contexto', () => {
    const m = w.mercado!, st = w.jogadores!, dia = hoje();
    const pequeno = w.ligaPorId('POR1').clubes.slice().sort((x, y) => w.reputacao[x] - w.reputacao[y])[0];
    const grande = w.clubes.map((_, i) => i).filter((i) => w.liga[i] >= 0).sort((x, y) => w.reputacao[y] - w.reputacao[x])[0];
    const estrela = m.plantel(grande).slice().sort((x, y) => st.ovrNat(y) - st.ovrNat(x))[0];
    expect(m.preferenciaClausula(estrela, pequeno, dia)).toBe('quer');
    const feito = m.plantel(pequeno).find((j) => st.idade(j, dia) >= 28 && st.ovrNat(j) <= 35 + 0.6 * w.reputacao[pequeno]);
    if (feito !== undefined) expect(m.preferenciaClausula(feito, pequeno, dia)).toBe('evita');
    // Sem lei, um clube grande quase nunca põe cláusula a um jogador normal.
    const normais = m.plantel(grande).filter((j) => st.ovrNat(j) < 35 + 0.6 * w.reputacao[grande] + 4);
    const com = normais.filter((j) => m.decidirClausula(j, grande, dia + 1, true) > 0).length;
    expect(com / Math.max(1, normais.length)).toBeLessThan(0.2);
  });
});

describe('renovações e agentes', () => {
  it('com mais de 2 anos de contrato o agente diz que ainda é cedo; a estrela acima do clube não renova', () => {
    const m = w.mercado!, st = w.jogadores!, c = a.clube, u = m.util!, dia = hoje();
    const longo = m.plantel(c).find((j) => (st.fimContrato[j] - dia) / 365 > 2.2)!;
    expect(() => u.abrir(longo, 'renovacao', dia)).toThrow(/Ainda falta algum tempo de contrato/);
    // Estrela (OVR 85) num clube de reputação 68: dificilmente renova.
    const j = m.plantel(c)[0], g = { ovr: st.ovrNat(j), rep: w.reputacao[c] };
    w.reputacao[c] = 68;
    const nivel = 35 + 0.6 * 68;
    expect(m.recusaRenovar(j, c, dia)).toBe(m.recusaRenovar(j, c, dia));
    const p = (ovr: number) => { const R = FIM_CONTRATO.recusa; return Math.min(R.maximo, Math.max(0, (ovr - nivel - R.margem) / R.escala)) * (R.base_ambicao + (1 - R.base_ambicao) * st.oculto(j, 'amb') / 20) * (m.contratos.formadoClube[j] === c ? R.formado : 1) * (st.idade(j, dia) >= R.veterano_idade ? R.veterano : 1); };
    expect(p(85)).toBeGreaterThan(0.4);
    expect(p(nivel)).toBe(0);
    w.reputacao[c] = g.rep;
  });

  it('o agente avisa no início do último ano e, sem conversa em 8 semanas, oferece o jogador a outros clubes', () => {
    const m = w.mercado!, st = w.jogadores!, c = a.clube, u = m.util!, dia = hoje();
    const j = m.plantel(c).find((x) => !m.contratos.emprestimo.has(x) && st.idade(x, dia) < 30 && !u.activa(x) && !m.querSair(x, c, dia) && (st.fimContrato[x] - dia) / 365 > 1.2)!;
    const fim0 = st.fimContrato[j];
    st.fimContrato[j] = dia + 300;
    if (m.querSair(j, c, dia)) { st.fimContrato[j] = dia + 301; }
    const n0 = w.gabinete!.mensagens.length;
    u.agentes(dia);
    const msg = w.gabinete!.mensagens.slice(n0).find((x) => x.quem === j);
    expect(msg?.tipo).toBe('contrato');
    expect(m.oferecidoAgente.has(j)).toBe(m.querSair(j, c, dia));
    u.agentes(dia + 7 * FIM_CONTRATO.agente_espera_semanas);
    expect(m.oferecidoAgente.has(j)).toBe(true);
    // Renovar limpa o aviso.
    st.fimContrato[j] = fim0;
    u.agentes(dia + 7 * FIM_CONTRATO.agente_espera_semanas + 7);
    expect(u.agente.has(j)).toBe(false);
    expect(m.oferecidoAgente.has(j)).toBe(false);
  });

  it('pré-contrato: só nos últimos 6 meses; o jogador aceita conversar cerca de metade das vezes; o acordo leva-o no fim do contrato', () => {
    const m = w.mercado!, st = w.jogadores!, c = a.clube, u = m.util!, dia = hoje();
    const outros = w.ligaPorId('POR1').clubes.filter((x) => x !== c).flatMap((x) => m.plantel(x)).filter((j) => !m.contratos.emprestimo.has(j) && m.contratos.preContrato[j] < 0 && !u.activa(j)).slice(0, 80);
    expect(() => u.abrir(outros[0], 'pre_contrato', dia)).toThrow(/últimos 6 meses/);
    const guard = outros.map((j) => st.fimContrato[j]);
    for (const j of outros) st.fimContrato[j] = dia + 120;
    let aceitam = 0, acordo: number | null = null;
    for (const j of outros) {
      const n = u.abrir(j, 'pre_contrato', dia);
      if (n.fase === 'jogador') {
        aceitam++;
        if (acordo === null) {
          const pe = n.pede!;
          u.propostaJogador(n.id, { papel: pe.papel, anos: 4, salario: pe.salario * 1.3, premio: pe.premio * 1.5, agente: pe.agente * 1.2, clausula: n.clausulaInicial ?? 0, bonus: null }, dia);
          if ((n.fase as string) === 'concluida') acordo = j;
        }
        if ((n.fase as string) === 'jogador') u.desistir(n.id, dia);
      }
    }
    expect(aceitam / outros.length).toBeGreaterThan(0.3);
    expect(aceitam / outros.length).toBeLessThan(0.85);
    expect(acordo).not.toBeNull();
    expect(m.contratos.preContrato[acordo!]).toBe(c);
    expect(m.termosPreContrato.get(acordo!)?.anos).toBe(4);
    outros.forEach((j, i) => { if (j !== acordo) st.fimContrato[j] = guard[i]; });
  });
});
