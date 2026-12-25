// Política de contratações do Athletic (25/12/2026): só bascos ou formados no País Basco. No mundo gerado dá-se o nome do
// clube real a um clube espanhol; com os dados reais, o próprio Athletic Club.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo, COM_FM27 } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { MARCA_FM } from '../src/players/store.ts';
import { basco, clubesComPolitica, conhecerElegiveis, elegivel, garantirMarcas, marcarJovem, recalcularPolitica, recusaPolitica, soPelaClausula } from '../src/mercado/politicaClube.ts';
import { precoPedido } from '../src/mercado/valor.ts';
import { restricoesMercado } from '../src/club/proibicao.ts';
import { POLITICA_BASCA } from '../src/config/politicaClube.ts';
import { Rng } from '../src/core/rng.ts';
import type { World } from '../src/engine/world.ts';

let w: World, sim: Simulador, c: number, dia: number;
beforeAll(async () => {
  w = await mundo(2026);
  if (!COM_FM27) {
    expect(clubesComPolitica(await mundo(2027)).size).toBe(0); // no mundo gerado não há política
    const esp = w.clubes.map((_, i) => i).filter((i) => w.liga[i] >= 0 && w.ligas[w.liga[i]].regras.id === 'ESP1');
    w.clubes[esp[3]].nome = 'Athletic Club'; w.clubes[esp[7]].nome = 'Real Sociedad'; recalcularPolitica(w);
    garantirMarcas(w); // os juniores que já existiam
    for (const j of w.plantel[esp[3]]) w.jogadores!.marcaFm[j] |= MARCA_FM.basco;
  }
  sim = new Simulador(w); c = [...clubesComPolitica(w)][0]; dia = sim.segunda;
}, 120000);

describe('política de contratações do Athletic', () => {
  it('só entra quem é basco ou formado no País Basco; os outros clubes contratam quem quiserem', () => {
    const st = w.jogadores!, m = w.mercado!;
    const fora = w.plantel.flatMap((p, d) => (d !== c && w.liga[d] >= 0 ? p : [])).filter((j) => st.clube[j] >= 0);
    const j = fora.find((x) => !basco(w, x))!, outro = w.liga.findIndex((l, i) => l >= 0 && i !== c && i !== st.clube[j]);
    expect(recusaPolitica(w, c, j)).toBe(POLITICA_BASCA.recusa); expect(m.podeInscrever(j, c)).toBe(POLITICA_BASCA.recusa);
    for (const t of ['transferencia', 'emprestimo', 'clausula', 'pre_contrato'] as const) expect(m.abrir(t, j, c, dia, 1e6, 1e7, new Rng(1))).toBeNull();
    expect(elegivel(w, outro, j)).toBe(true);
    st.marcaFm[j] |= MARCA_FM.basco;
    expect(recusaPolitica(w, c, j)).toBeNull();
    st.marcaFm[j] &= ~MARCA_FM.basco;
  });
  it('conhece todos os elegíveis e não vende quem conta: pede a cláusula, que é alta', () => {
    const st = w.jogadores!, m = w.mercado!;
    const x = w.plantel.flatMap((p, d) => (d !== c && w.liga[d] >= 0 ? p : [])).find((j) => st.clube[j] >= 0)!, antes = st.marcaFm[x];
    st.marcaFm[x] |= MARCA_FM.basco; conhecerElegiveis(w, dia);
    expect(m.scouting.nivel(c, x, dia)).toBeGreaterThanOrEqual(POLITICA_BASCA.conhecimento); st.marcaFm[x] = antes;
    const rico = w.reputacao.reduce((b, r, i) => (w.liga[i] >= 0 && i !== c && r > w.reputacao[b] ? i : b), c === 0 ? 1 : 0);
    const meus = m.plantel(c).filter((j) => soPelaClausula(w, m, j, dia));
    expect(meus.length).toBeGreaterThan(8);
    for (const j of meus) { expect(m.valorClausula(j, c, dia, new Rng(3))).toBeGreaterThan(0); m.contratos.clausula[j] = 9e8; expect(precoPedido(w, m, j, rico, dia).preco).toBeGreaterThanOrEqual(9e8); m.contratos.clausula[j] = 0; m.talvezClausula(j, c, dia); expect(m.contratos.clausula[j]).toBeGreaterThan(0); }
    expect(restricoesMercado(w, c).join()).toContain(POLITICA_BASCA.nome);
  });
  it('os jovens das academias bascas ficam elegíveis; gravações antigas são marcadas uma vez', () => {
    const st = w.jogadores!, j = w.academia!.criarJovem(c, 16, { pot: 70, ovr18: 50 }, dia, new Rng(9), 1, 'ESP');
    expect(basco(w, j)).toBe(true);
    const guarda = st.marcaFm.slice();
    for (let k = 0; k < st.n; k++) st.marcaFm[k] &= ~MARCA_FM.basco;
    garantirMarcas(w); expect(basco(w, j)).toBe(true);
    expect(w.jogadores!.nomes[j].length).toBeGreaterThan(3); marcarJovem(w, j, c, 'ESP', true);
    st.marcaFm.set(guarda);
  });
  it('ao fim de uma época o plantel continua inteiro e só com elegíveis', () => {
    const m = w.mercado!, n = sim.historico.length;
    while (sim.historico.length === n) sim.simularSemana();
    for (let s = 0; s < 10; s++) sim.simularSemana();
    const p = m.plantel(c);
    expect(p.length).toBeGreaterThanOrEqual(20);
    expect(p.filter((j) => !basco(w, j)).map((j) => w.jogadores!.ids[j])).toEqual([]);
  }, 300000);
});
