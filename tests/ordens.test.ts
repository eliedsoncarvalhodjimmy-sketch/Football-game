// 01/01/2027: as ordens do presidente cumprem-se sempre: equipa mais forte (OVR), rotação (5–6 alterações ao onze habitual) e minutos
// constantes aos principais jovens da academia; só para o próximo jogo ou até serem retiradas.
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { fontePacotes } from '../src/data/fonteNode.ts';
import { Sessao } from '../src/jogo/sessao.ts';
import { JOGO_2D } from '../src/config/match2d/fase6.ts';
import { ORIENTACOES } from '../src/config/balneario.ts';
import { onzeHabitual } from '../src/balneario/ordens.ts';
import { doGrupo } from '../src/balneario/apostas.ts';
import { FORMACAO_POR_ID } from '../src/config/tacticas.ts';
import { IDX_POS, N_POS, POSICOES } from '../src/config/papeis.ts';
import { TAB_FAM } from '../src/match/ratings.ts';
import { orientacaoCompleta, prepararLado } from '../src/match/rapido.ts';
import { jogosMarcados, preverCalendario } from '../src/match/previsao.ts';
import { disponivel, planoDe, preencher, type EscolhaOnze } from '../src/match/onze.ts';
import { limiteMinutos } from '../src/match/carga.ts';
import { htmlTactica } from '../src/ui/ecras.ts';
import { Rng } from '../src/core/rng.ts';

let s: Sessao;
const antes = JOGO_2D.activo, R = ORIENTACOES.ordem.rodar;
beforeAll(async () => {
  (JOGO_2D as { activo: boolean }).activo = false;
  s = new Sessao(fontePacotes());
  const ps = await s.novoMundo(2026);
  s.comecar(ps.find((p) => p.id === 'por')!.ligas[0].clubes[2].id, { nome: 'T', perfilDono: 'dono-banca' });
  while (s.hoje < Date.UTC(2026, 9, 1) / 864e5) s.avancarDia();
}, 600000);
afterAll(() => { (JOGO_2D as { activo: boolean }).activo = antes; });

const ctx = () => { const w = s.w!, c = s.clube, t = s.sim!.temporadas.values().next().value!, g = jogosMarcados(t, c, s.hoje, 30)[0]; return { w, c, st: w.jogadores!, m: w.motor!, t, g, dia: g.dia, k: t.contexto(g.j, c, g.dia) }; };
const lado = (q = 0) => { const { w, c, dia, k } = ctx(); return prepararLado(w, c, dia, Rng.de(1, 'ordem', q), undefined, true, k); };
const jogo = () => { const n = s.w!.carga!.jogos.length; while (s.w!.carga!.jogos.length === n) s.avancarDia(); return s.w!.carga!.jogos.at(-1)!; };

describe('Ordens ao treinador', () => {
  it('equipa mais forte: nunca é recusada, custa relação e joga o melhor onze por OVR, mesmo cansado', () => {
    const { w, c, st, m, dia } = ctx(), r = { ...m.relacao! };
    Object.assign(m.relacao!, { capital: 0, conflito: 60 });
    s.comando({ tipo: 'orientar', orientacao: 'mais_forte', activa: true, ordem: true, umJogo: true });
    const o = m.orientacoes.find((x) => x.tipo === 'mais_forte')!;
    expect(o).toMatchObject({ decisao: 'aceita', ordem: true, umJogo: true }); expect(m.relacao!.conflito).toBeGreaterThan(60);
    Object.assign(m.relacao!, r);
    const ovr = (e: EscolhaOnze) => e.onze.jogadores.reduce((a, j, k) => { const p = IDX_POS[e.onze.formacao.lugares[k].pos]; return a + st.ovrPos(j, p) * TAB_FAM[st.fam[j * N_POS + p]]; }, 0);
    // Cansar os melhores não os tira do onze.
    const onze0 = lado().escolha, cansado = onze0.onze.jogadores.filter((j) => st.posNat[j] !== IDX_POS.GR).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0], c0 = st.condicao[cansado];
    st.condicao[cansado] = 55;
    const l = lado(), e = l.escolha; st.condicao[cansado] = c0;
    expect(e.onze.jogadores).toContain(cansado);
    // Nenhum outro esquema do treinador, com os mesmos disponíveis, soma mais OVR.
    const cand = l.convocaveis!.filter((j) => disponivel(st, j, dia) && limiteMinutos(st, j) >= 90);
    for (const f of m.treinadores[c].formacoes) {
      const plano = planoDe(f), js = preencher(st, cand, plano, undefined, undefined, undefined, undefined, true).jogadores;
      expect(ovr(e)).toBeGreaterThanOrEqual(ovr({ onze: { formacao: FORMACAO_POR_ID[f], papeis: plano.papeis, jogadores: js, instrucoes: e.onze.instrucoes } } as EscolhaOnze) - 1);
    }
    // Não muda com o sorteio, não entra nos amigáveis e só conta para o próximo jogo.
    expect(lado(7).escolha.onze.jogadores).toEqual(lado(8).escolha.onze.jogadores);
    expect(orientacaoCompleta(w, c, dia, { jogo: 'amigavel' }).maisForte).toBeUndefined(); expect(orientacaoCompleta(w, c, dia, { jogo: 'seguinte' }).maisForte).toBeUndefined();
    const g = jogo();
    expect(g.onze.length).toBe(11); expect(m.orientacoes.some((x) => x.tipo === 'mais_forte')).toBe(false);
  }, 120000);

  it('rotação: 5 a 6 alterações ao onze habitual, com os principais a descansar; se continua, eles voltam', () => {
    const { w, c, st, m, dia, t } = ctx();
    s.comando({ tipo: 'orientar', orientacao: 'mais_forte', activa: true, ordem: true });
    s.comando({ tipo: 'orientar', orientacao: 'rodar', activa: true, ordem: true });
    expect(m.orientacoes.filter((x) => x.tipo === 'mais_forte' || x.tipo === 'rodar').map((x) => x.tipo)).toEqual(['rodar']);
    const l = lado(), e = l.escolha, hab = onzeHabitual(w, c, dia, l.convocaveis!), fora = hab.filter((j) => !e.onze.jogadores.includes(j));
    expect(hab.length).toBe(11); expect(hab.filter((j) => st.posNat[j] === IDX_POS.GR).length).toBe(1);
    expect(fora.length).toBeGreaterThanOrEqual(R.alteracoes.grande); expect(fora.length).toBeLessThanOrEqual(R.alteracoes.normal + 1);
    const desc = e.descansam!, med = (js: number[]) => js.reduce((a, j) => a + st.ovrNat(j), 0) / js.length, ficam = hab.filter((j) => !desc.includes(j) && st.posNat[j] !== IDX_POS.GR);
    // Um titular habitual que não pode jogar (lesão, castigo) já conta como alteração: descansam os que faltam.
    const semPoder = hab.filter((j) => !l.convocaveis!.includes(j) || !disponivel(st, j, dia)).length;
    expect(desc.length + semPoder).toBeGreaterThan(3); expect(med(desc)).toBeGreaterThan(med(ficam) - 1);
    // Cada um joga numa posição que conhece, e quem descansa não está no banco se há outros.
    e.onze.jogadores.forEach((j, k) => expect(st.fam[j * N_POS + IDX_POS[e.onze.formacao.lugares[k].pos]], `${POSICOES[st.posNat[j]]} a ${e.onze.formacao.lugares[k].pos}`).toBeGreaterThanOrEqual(8));
    expect(e.banco.filter((j) => desc.includes(j)).length).toBeLessThanOrEqual(3);
    // A previsão não mexe no mundo.
    const n = w.carga!.jogos.length; preverCalendario(w, t, c, s.hoje, 21); expect(w.carga!.jogos.length).toBe(n);
    const g1 = jogo(), o = m.orientacoes.find((x) => x.tipo === 'rodar')!;
    expect(o.jogos).toBe(1); expect(o.alteracoes!).toBeGreaterThanOrEqual(R.alteracoes.grande); expect(g1.mudancas.some((x) => x.motivo.includes('rotação ordenada'))).toBe(true);
    const desc1 = hab.filter((j) => !g1.onze.includes(j)), g2 = jogo();
    expect(desc1.filter((j) => g2.onze.includes(j)).length).toBeGreaterThanOrEqual(3);
    const v = s.vista({ ecra: 'tactica' }); if (v.ecra !== 'tactica') throw new Error();
    expect(v.dados.orientacoes.find((x) => x.tipo === 'rodar')!.conta).toContain('ao onze');
    const html = htmlTactica(v.dados, { estilo: null, formacao: v.dados.formacao, instrucoes: { ...v.dados.instrucoes }, onze: null, trocas: {} }, { principal: 1, sub21: 1, sub18: 1 });
    expect(html).toContain('Ordens ao treinador'); expect(html).toContain('data-ori-tirar="rodar"'); expect(html).toContain('data-ori-add="mais_forte"');
    s.comando({ tipo: 'orientar', orientacao: 'rodar', activa: false });
    expect(m.orientacoes.length).toBe(0);
  }, 240000);

  it('jovens da academia: os principais têm minutos em todos os jogos', () => {
    const { w, c, st, m } = ctx();
    s.comando({ tipo: 'orientar', orientacao: 'academia', activa: true, ordem: true });
    const o = m.orientacoes[0], G = ORIENTACOES.aposta.grupo; expect(o).toMatchObject({ tipo: 'academia', ordem: true, decisao: 'aceita' });
    const porJogo: number[] = [], minutos = new Map<number, number>();
    for (let k = 0; k < 5; k++) {
      const ids = [...new Set([...w.plantel[c], ...w.academia!.jovens(c)])].filter((j) => doGrupo(w, c, s.hoje, 'academia', j)), m0 = new Map(ids.map((j) => [j, st.eMinutos[j]]));
      jogo();
      const usados = ids.filter((j) => st.eMinutos[j] > m0.get(j)!); porJogo.push(usados.length);
      for (const j of usados) minutos.set(j, (minutos.get(j) ?? 0) + 1);
    }
    expect(Math.min(...porJogo)).toBeGreaterThanOrEqual(G.entram.ordem);
    // Constantes: pelo menos três jovens jogaram em quase todos os cinco jogos.
    expect([...minutos.values()].filter((x) => x >= 4).length).toBeGreaterThanOrEqual(3);
  }, 240000);
});
