// Bom senso do mercado da IA (01/01/2027): estrelas, guarda-redes, jóias, rivais e veteranos.
import { beforeAll, describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { BOM_SENSO as B } from '../src/config/bomSenso.ts';
import { POSICOES } from '../src/config/papeis.ts';
import { eEstrela, eJoia, eUnicoGR, gosto, idadeRenovar, naoEmpresta, naoVende, precoMinimo } from '../src/mercado/bomSenso.ts';
import type { World } from '../src/engine/world.ts';
import type { Mercado } from '../src/mercado/mercado.ts';

let w: World, m: Mercado, dia = 0, grande = -1, longe = -1;
const ANO = 365;
/** Fracção das janelas em que o clube recusa vender. */
const recusa = (j: number, comprador: number, n = 200) => { let k = 0; for (let i = 0; i < n; i++) { const d = dia + i * 183; w.jogadores!.fimContrato[j] = d + 3 * ANO; if (naoVende(w, m, j, comprador, d)) k++; } w.jogadores!.fimContrato[j] = dia + 3 * ANO; return k / n; };

beforeAll(async () => {
  w = await mundo(); const sim = new Simulador(w); sim.simularSemana(); sim.simularSemana();
  m = w.mercado!; dia = sim.segunda;
  const o = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0).sort((x, y) => w.reputacao[y] - w.reputacao[x]);
  grande = o[0]; longe = o.find((c) => c !== grande && !w.clubes[grande].rivais.includes(w.clubes[c].id) && !w.clubes[c].rivais.includes(w.clubes[grande].id) && w.liga[c] !== w.liga[grande])!;
  w.reputacao[grande] = 92; w.economia!.clubes.saude[grande] = 0; m.planos.obter(grande, dia);
}, 120000);

describe('bom senso do mercado', () => {
  it('a figura da equipa quase nunca se vende; quando sai, é muito acima do valor', () => {
    const st = w.jogadores!, j = w.plantel[grande].filter((x) => st.clube[x] === grande && POSICOES[st.posNat[x]] !== 'GR' && st.idade(x, dia) >= 23 && st.idade(x, dia) < 30).sort((a, b) => st.ovrNat(b) - st.ovrNat(a))[0];
    m.contratos.listado[j] = 0;
    expect(eEstrela(w, m, j, dia)).toBe(true);
    const r = recusa(j, longe); expect(r).toBeGreaterThan(B.estrela.fica - 0.08); expect(r).toBeLessThan(1);
    expect(precoMinimo(w, m, j, dia, 50e6)).toBeGreaterThanOrEqual(50e6 * B.estrela.multiplo);
    m.contratos.listado[j] = 3; expect(naoVende(w, m, j, longe, dia)).toBeNull(); m.contratos.listado[j] = 0;
    w.economia!.clubes.saude[grande] = 2; expect(naoVende(w, m, j, longe, dia)).toBeNull(); w.economia!.clubes.saude[grande] = 0;
  });
  it('o guarda-redes titular só sai raramente quando não há outro à altura', () => {
    const st = w.jogadores!, plano = m.planos.porClube.get(grande)!, gr = w.plantel[grande].filter((x) => st.clube[x] === grande && POSICOES[st.posNat[x]] === 'GR'), t = gr.find((x) => plano.lugar.get(x)?.titular)!;
    const outros = gr.filter((x) => x !== t), antes = outros.map((x) => st.clube[x]);
    expect(t).toBeDefined();
    outros.forEach((x) => { st.clube[x] = longe; });
    expect(eUnicoGR(w, t)).toBe(true); expect(recusa(t, longe)).toBeGreaterThan(B.guarda_redes.fica - 0.1);
    outros.forEach((x, i) => { st.clube[x] = antes[i]; });
  });
  it('uma jóia não se vende, tem preço mínimo e não sai por empréstimo em criança nem quando já conta', () => {
    const st = w.jogadores!, plano = m.planos.porClube.get(grande)!, j = w.plantel[grande].filter((x) => st.clube[x] === grande && POSICOES[st.posNat[x]] !== 'GR' && st.idade(x, dia) < 21.9).sort((a, b) => st.ovrNat(a) - st.ovrNat(b))[0];
    const pot = st.pot[j], nivel = plano.nivel, idade = st.idade.bind(st); st.pot[j] = 95; plano.nivel = 85; m.contratos.listado[j] = 0;
    try {
      expect(eJoia(w, m, j, dia)).toBe(true);
      // A idade fica parada para se verem muitas janelas.
      st.idade = (x, d) => (x === j ? 19 : idade(x, d));
      expect(recusa(j, longe)).toBeGreaterThan(B.joia.fica - 0.08);
      expect(precoMinimo(w, m, j, dia, 10e6)).toBeGreaterThanOrEqual(B.joia.piso * w.economia!.inflacao - 1e4);
      plano.nivel = st.ovrNat(j) + 2; expect(naoEmpresta(w, m, j, dia)).toMatch(/já conta/);
      plano.nivel = 90; let sai = 0; for (let i = 0; i < 200; i++) if (!naoEmpresta(w, m, j, dia + i * 183)) sai++;
      expect(sai / 200).toBeGreaterThan(B.joia.emprestar - 0.12); expect(sai / 200).toBeLessThan(B.joia.emprestar + 0.12);
      st.idade = (x, d) => (x === j ? 17 : idade(x, d)); expect(naoEmpresta(w, m, j, dia)).toMatch(/novo demais/);
      st.pot[j] = 60; expect(naoEmpresta(w, m, j, dia)).toBeNull();
    } finally { st.pot[j] = pot; plano.nivel = nivel; delete (st as { idade?: unknown }).idade; }
  });
  it('não se vende a um rival quem tem lugar no plantel', () => {
    const st = w.jogadores!, plano = m.planos.porClube.get(grande)!, id = w.clubes[longe].id, j = [...plano.lugar.keys()].find((x) => st.clube[x] === grande && POSICOES[st.posNat[x]] !== 'GR' && !eJoia(w, m, x, dia) && !eEstrela(w, m, x, dia))!;
    m.contratos.listado[j] = 0;
    expect(recusa(j, longe)).toBe(0);
    w.clubes[grande].rivais.push(id);
    expect(recusa(j, longe)).toBeGreaterThan(B.rival.plano - 0.06);
    expect(naoVende(w, m, j, longe, dia) ?? 'rival').toMatch(/rival/);
    w.clubes[grande].rivais = w.clubes[grande].rivais.filter((x) => x !== id);
  });
  it('a resposta é estável dentro da janela e o gosto muda com a carreira', () => {
    const j = w.plantel[longe][0], s = w.semente;
    expect(gosto(w, grande, j, dia)).toBe(gosto(w, grande, j, dia + 7));
    const g = new Set<number | null>(); for (let k = 1; k <= 12; k++) { w.semente = k; g.add(gosto(w, grande, j, dia)); } w.semente = s;
    expect(g.size).toBeGreaterThan(6);
  });
  it('o titular veterano continua a renovar; o suplente não', () => {
    expect(idadeRenovar(true, true)).toBe(40); expect(idadeRenovar(false, true)).toBe(37); expect(idadeRenovar(true, false)).toBe(34);
  });
});
