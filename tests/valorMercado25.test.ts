// Prompt 25, secção 7: valor de mercado recalibrado — estrutura e tecto, actualização trimestral (±8% / ±25% com gatilho,
// suavização, âncora limitada), factores de contexto (guarda, forma, lesão) sem dupla contagem, 12 trimestres de âncora
// sem deriva, caso Como/Paz (um grande que paga o pedido tem hipótese real), desempenho e determinismo. As 20 épocas
// (razão preço/valor das transferências, fluxo dos médios para os maiores, dinâmica do top 100) estão no fim.
// A calibração contra o Transfermarkt (dados privados) está em docs/relatorios/prompt25-calibracao.md.
import { describe, expect, it } from 'vitest';
import { mundo } from './helpers.ts';
import { VALOR_MERCADO as VM } from '../src/config/valorMercado.ts';
import { PRECO_PEDIDO } from '../src/config/precoPedido.ts';
import { PRECO } from '../src/config/valor.ts';
import { ValoresMercado, valorAlvo, fLesao, arredondarValor } from '../src/mercado/valores.ts';
import { valorModelo, valorModeloRapido, tabelaRanking, escalaoClube } from '../src/mercado/valorModelo.ts';
import { precoPedido, valorMercado } from '../src/mercado/valor.ts';
import { Simulador } from '../src/engine/simulador.ts';
import type { Negocio } from '../src/mercado/mercado.ts';
import type { World } from '../src/engine/world.ts';

const diaDe = (w: World, mes: number, d = 8) => Math.floor(Date.UTC(w.epoca, mes, d) / 864e5);
const passo = (v: number) => (VM.arredondamento.find(([ate]) => v < ate) ?? VM.arredondamento[VM.arredondamento.length - 1])[1];
const comClube = (w: World) => { const st = w.jogadores!, out: number[] = []; for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0) out.push(j); return out; };
const med = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; };

describe('Prompt 25 — valor de mercado', () => {
  it('estrutura: tecto de 300 M€, mínimo, nenhum guarda-redes no top 75, curva do topo plausível', async () => {
    const w = await mundo(), st = w.jogadores!, dia = diaDe(w, 7, 1);
    const vs = comClube(w).map((j) => [valorMercado(w, j, dia), j] as [number, number]).sort((a, b) => b[0] - a[0]);
    expect(vs[0][0]).toBeLessThanOrEqual(VM.tecto);
    expect(vs[vs.length - 1][0]).toBeGreaterThanOrEqual(VM.minimo * 0.999);
    for (const [v] of vs) expect(Number.isFinite(v)).toBe(true);
    expect(vs.slice(0, 75).filter(([, j]) => st.posNat[j] === 0).length).toBe(0);
    // Topo: o 1.º perto do tecto, o 100.º entre 30 e 90 M€, o 1000.º entre 4 e 20 M€ (ordens de grandeza do real).
    expect(vs[0][0]).toBeGreaterThanOrEqual(150e6);
    expect(vs[99][0]).toBeGreaterThan(30e6); expect(vs[99][0]).toBeLessThan(90e6);
    expect(vs[999][0]).toBeGreaterThan(4e6); expect(vs[999][0]).toBeLessThan(20e6);
  }, 120_000);

  it('factores de contexto: guarda (F_clube × F_vis × F_forma em [0,70; 1,35]), forma ±8%, lesão só nas longas; sem dupla contagem', async () => {
    const w = await mundo(), st = w.jogadores!, dia = diaDe(w, 7, 1), lr = tabelaRanking(w);
    const G = VM.guarda_contexto;
    let n = 0, maxDif = 0;
    for (const j of comClube(w)) {
      if (j % 13) continue;
      for (const m of [-1, 0, 1]) {
        const extra = Math.log(1 + VM.forma.maximo * m), f: Record<string, number> = {};
        const v = valorModelo(w, j, dia, lr, f, extra);
        const ctx = (f.clube ?? 1) * (f.clubeJovem ?? 1) * (f.caps ?? 1) * (f.forma ?? 1) * (f.guarda ?? 1);
        expect(ctx).toBeGreaterThanOrEqual(G[0] - 1e-9);
        expect(ctx).toBeLessThanOrEqual(G[1] + 1e-9);
        // O mesmo termo não entra duas vezes: a avaliação rápida (tabelas) dá o mesmo que a soma dos termos pelos nomes.
        maxDif = Math.max(maxDif, Math.abs(valorModeloRapido(w, j, dia, lr, extra) / v - 1));
        n++;
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(maxDif).toBeLessThan(1e-9);
    expect(Math.log(1 + VM.forma.maximo)).toBeLessThanOrEqual(Math.log(1.08) + 1e-12);
    expect(fLesao(0)).toBe(1); expect(fLesao(VM.lesao.a_partir - 1)).toBe(1);
    expect(fLesao(VM.lesao.a_partir)).toBeCloseTo(0.9, 6); expect(fLesao(400)).toBeCloseTo(0.75, 6);
    // Valor do jogador livre: a fracção do valor com clube.
    void st;
  }, 120_000);

  it('actualização trimestral: ±8% sem gatilho, ±25% com gatilho, âncora ≤ 15%; dia 8 de Set/Dez/Mar/Jun', async () => {
    const w = await mundo(), st = w.jogadores!, vm = w.mercado!.valores;
    expect(ValoresMercado.diaDeActualizacao(diaDe(w, 8))).toBe(true);
    expect(ValoresMercado.diaDeActualizacao(diaDe(w, 11))).toBe(true);
    expect(ValoresMercado.diaDeActualizacao(diaDe(w, 8, 9))).toBe(false);
    expect(ValoresMercado.diaDeActualizacao(diaDe(w, 9))).toBe(false);
    const d1 = diaDe(w, 8);
    // Alguns casos de gatilho: lesão longa, salto de OVR não (não mexemos nos atributos), transferência paga acima.
    const js = comClube(w);
    for (const j of js.slice(0, 40)) st.lesaoDias[j] = 150;
    for (const j of js.slice(40, 80)) vm.transferencia(j, vm.valor[j] * 1.4);
    const antes = Float64Array.from(vm.valor.subarray(0, st.n));
    const r = vm.actualizar(w, d1);
    let foraNormal = 0;
    for (const j of js) {
      const a = antes[j], b = vm.valor[j];
      if (!(a > 0)) continue;
      const tol = passo(b) / a; // arredondamento
      expect(b / a).toBeLessThanOrEqual((1 + VM.variacao_excepcao) * (1 + VM.ancora.maximo) + tol + 1e-9);
      expect(b / a).toBeGreaterThanOrEqual((1 - VM.variacao_excepcao) * (1 - VM.ancora.maximo) - tol - 1e-9);
      if (Math.abs(b / a - 1) > VM.variacao_normal + tol + 1e-9) foraNormal++;
    }
    expect(foraNormal).toBeLessThanOrEqual(r.gatilhos + r.ancoras);
    for (const j of js.slice(0, 40)) expect(vm.valor[j]).toBeLessThanOrEqual(antes[j] + passo(antes[j]));
    expect(r.ancoras).toBeGreaterThan(0);
    expect(r.porGatilho[0]).toBeGreaterThanOrEqual(40);
    expect(r.iguais + r.sobem + r.descem).toBe(100);
  }, 120_000);

  it('12 trimestres com transferências ao preço pedido: a âncora não faz derivar os valores', async () => {
    const w = await mundo(), st = w.jogadores!, m = w.mercado!, vm = m.valores;
    const js = comClube(w);
    const inicio = med(js.map((j) => valorMercado(w, j, diaDe(w, 7, 1)) / valorAlvo(w, j, diaDe(w, 7, 1))));
    const comp = [...w.clubes.keys()].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0];
    let dia = diaDe(w, 8);
    for (let q = 0; q < 12; q++) {
      // 3% dos jogadores (sempre outros) mudam de clube ao preço pedido: o preço puxa o valor na actualização seguinte.
      for (let k = q; k < js.length; k += 33) {
        const j = js[k];
        if (st.clube[j] === comp) continue;
        vm.transferencia(j, precoPedido(w, m, j, comp, dia, 1).preco);
      }
      vm.actualizar(w, dia);
      dia += q % 4 === 3 ? 92 : 91;
    }
    const fim = med(js.filter((j) => st.clube[j] >= 0).map((j) => valorMercado(w, j, dia - 91) / valorAlvo(w, j, dia - 91)));
    expect(Math.abs(fim - inicio)).toBeLessThan(0.1);
    // Nem o topo foge: contra o mesmo mundo sem transferências (que só envelhece), a mediana dos 1000 mais valiosos
    // não difere mais de 10% ao fim de 3 anos.
    const w2 = await mundo(), vm2 = w2.mercado!.valores;
    let d2 = diaDe(w2, 8);
    for (let q = 0; q < 12; q++) { vm2.actualizar(w2, d2); d2 += q % 4 === 3 ? 92 : 91; }
    const r = vm.resumos, r2 = vm2.resumos;
    expect(Math.abs(r[r.length - 1].medianaTop / r2[r2.length - 1].medianaTop - 1)).toBeLessThan(0.1);
  }, 300_000);

  it('preço pedido: m_contrato (< 12 meses: 0,5–0,9), cláusula manda, m_estatuto pela dimensão do clube, razão ≤ 2,5', async () => {
    const w = await mundo(), st = w.jogadores!, m = w.mercado!, dia = diaDe(w, 7, 1);
    const comp = [...w.clubes.keys()].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0];
    let n = 0;
    for (const j of comClube(w)) {
      if (j % 17 || st.clube[j] === comp) continue;
      const p = precoPedido(w, m, j, comp, dia, 1);
      n++;
      expect(p.preco / p.valor).toBeLessThanOrEqual((p.factores.talento ? PRECO.talento.razao_maxima : PRECO.razao[1]) + 0.01);
      if (p.factores.fim_contrato !== undefined) {
        expect(p.factores.fim_contrato).toBeGreaterThanOrEqual(PRECO_PEDIDO.contrato.minimo - 1e-9);
        expect(p.factores.fim_contrato).toBeLessThanOrEqual(PRECO_PEDIDO.contrato.maximo + 1e-9);
      }
      if (p.factores.importancia !== undefined && p.factores.importancia > PRECO_PEDIDO.estatuto.titular + 1e-9) {
        const faixa = w.reputacao[st.clube[j]] >= PRECO_PEDIDO.grande_reputacao ? PRECO_PEDIDO.estatuto.chave_grande : PRECO_PEDIDO.estatuto.chave_medio;
        expect(p.factores.importancia).toBeGreaterThanOrEqual(Math.min(faixa[0], PRECO_PEDIDO.estatuto.jovem_casa) - 1e-9);
        expect(p.factores.importancia).toBeLessThanOrEqual(faixa[1] + 1e-9);
      }
      if (p.factores.clausula !== undefined) expect(p.preco).toBe(m.contratos.clausula[j]);
    }
    expect(n).toBeGreaterThan(500);
  }, 120_000);

  it('caso Como/Paz: jovem-chave de um clube médio, um gigante oferece o pedido e tem hipótese real de o levar', async () => {
    const w = await mundo(), st = w.jogadores!, m = w.mercado!, dia = diaDe(w, 7, 5);
    // Clube médio de uma liga forte; o seu jovem (≤ 23) mais valioso entre os 3 melhores do plantel.
    const forte = [...w.ligas].sort((a, b) => b.regras.forca_desportiva - a.regras.forca_desportiva).slice(0, 5);
    let caso: { j: number; c: number } | null = null;
    for (const L of forte) for (const c of L.clubes) {
      if (escalaoClube(w.reputacao[c]) !== 'medio' || caso) continue;
      const pl = m.plantel(c).filter((j) => st.clube[j] === c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 3);
      const j = pl.filter((x) => st.idade(x, dia) < 24).sort((a, b) => valorMercado(w, b, dia) - valorMercado(w, a, dia))[0];
      if (j !== undefined) caso = { j, c };
    }
    expect(caso).not.toBeNull();
    const { j, c } = caso!;
    const comp = [...w.clubes.keys()].filter((x) => w.liga[x] >= 0 && w.liga[x] !== w.liga[c] && escalaoClube(w.reputacao[x]) === 'gigante')[0];
    const p = precoPedido(w, m, j, comp, dia, 1);
    expect(p.preco / p.valor).toBeGreaterThanOrEqual(1);
    expect(p.preco / p.valor).toBeLessThanOrEqual(PRECO.razao[1]);
    let aceita = 0;
    const N = 200;
    for (let k = 0; k < N; k++) {
      const n = { id: 900000 + k, tipo: 'transferencia', jogador: j, vendedor: c, comprador: comp, estado: 'oferta', oferta: p.preco, pedido: p.preco, maximo: p.preco, salario: 0, estatuto: 'titular', dia, inicio: dia, rondas: [], respostas: 0 } as unknown as Negocio;
      if (m.respostaIA(n) === 'aceitar') aceita++;
    }
    expect(aceita / N).toBeGreaterThanOrEqual(0.5);
  }, 120_000);

  it('desempenho e determinismo: actualização do mundo inteiro em < 100 ms; o mesmo mundo dá os mesmos valores', async () => {
    const a = await mundo(), b = await mundo(), d = diaDe(a, 8);
    a.mercado!.valores.actualizar(a, d); // aquece
    const ts: number[] = [];
    for (let k = 1; k <= 5; k++) { const t = performance.now(); a.mercado!.valores.actualizar(a, d + 91 * k); ts.push(performance.now() - t); }
    console.log(`actualização trimestral: mediana ${med(ts).toFixed(1)} ms (${a.jogadores!.n} jogadores)`);
    expect(med(ts)).toBeLessThan(100);
    b.mercado!.valores.actualizar(b, d);
    for (let k = 1; k <= 5; k++) b.mercado!.valores.actualizar(b, d + 91 * k);
    const n = a.jogadores!.n;
    expect(Array.from(a.mercado!.valores.valor.subarray(0, n))).toEqual(Array.from(b.mercado!.valores.valor.subarray(0, n)));
    expect(JSON.stringify(a.mercado!.valores.resumos)).toBe(JSON.stringify(b.mercado!.valores.resumos));
    expect(arredondarValor(123_456_789)).toBe(125_000_000);
  }, 180_000);

  it('20 épocas: razão preço/valor (mediana 1,0–1,2; 90% em 0,6–2,0), alto valor dos médios para os maiores, top 100 dinâmico, sem NaN nem tecto furado', async () => {
    const w = await mundo(), st = w.jogadores!, m = w.mercado!;
    const sim = new Simulador(w);
    const grupos = [...sim.temporadas.keys()];
    const razoes: number[] = [];
    let subir = 0, descer = 0, vistos = 0;
    for (let k = 1; k <= 20; k++) {
      while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < k)) sim.simularSemana();
      for (const t of m.registo.slice(vistos)) {
        if (t.tipo !== 'transferencia' || t.fee <= 0 || t.de < 0 || t.para < 0) continue;
        razoes.push(t.fee / Math.max(1, t.valor));
        if (escalaoClube(w.reputacao[t.de]) === 'medio' && t.valor >= PRECO_PEDIDO.fluxo_medios.valor_minimo * (w.economia?.inflacao ?? 1)) { if (w.reputacao[t.para] > w.reputacao[t.de]) subir++; else descer++; }
      }
      vistos = m.registo.length;
      let maxV = 0;
      for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0) { const v = valorMercado(w, j, sim.segunda); expect(Number.isFinite(v)).toBe(true); maxV = Math.max(maxV, v); }
      expect(maxV).toBeLessThanOrEqual(VM.tecto * (w.economia?.inflacao ?? 1) + 1);
    }
    const s = [...razoes].sort((a, b) => a - b);
    const q = (p: number) => s[Math.floor(p * (s.length - 1))];
    console.log(`20 épocas: ${s.length} transferências; razão preço/valor P5 ${q(0.05).toFixed(2)}, mediana ${q(0.5).toFixed(2)}, P95 ${q(0.95).toFixed(2)}; alto valor dos médios: ${subir} para maiores, ${descer} para menores`);
    expect(s.length).toBeGreaterThan(1000);
    expect(q(0.5)).toBeGreaterThanOrEqual(PRECO_PEDIDO.alvo_razao.mediana[0]);
    expect(q(0.5)).toBeLessThanOrEqual(PRECO_PEDIDO.alvo_razao.mediana[1]);
    expect(q(0.05)).toBeGreaterThanOrEqual(PRECO_PEDIDO.alvo_razao.faixa90[0]);
    expect(q(0.95)).toBeLessThanOrEqual(PRECO_PEDIDO.alvo_razao.faixa90[1]);
    const F = PRECO_PEDIDO.fluxo_medios.para_maiores;
    expect(subir + descer).toBeGreaterThan(20);
    expect(subir / (subir + descer)).toBeGreaterThanOrEqual(F[0]);
    expect(subir / (subir + descer)).toBeLessThanOrEqual(F[1]);
    // Dinâmica do top 100 (média das actualizações): a maioria fica, mais sobem do que descem não é obrigatório, mas
    // ficam todos dentro das faixas da configuração.
    const r = m.valores.resumos.slice(-20);
    const media = (k: 'iguais' | 'sobem' | 'descem') => r.reduce((a, x) => a + x[k], 0) / r.length / 100;
    const D = VM.dinamica_top100;
    console.log(`top 100 por actualização: iguais ${media('iguais').toFixed(2)}, sobem ${media('sobem').toFixed(2)}, descem ${media('descem').toFixed(2)}; avisos ${r.filter((x) => x.aviso).length}`);
    expect(media('iguais')).toBeGreaterThanOrEqual(D.iguais[0]); expect(media('iguais')).toBeLessThanOrEqual(D.iguais[1]);
    expect(media('sobem')).toBeGreaterThanOrEqual(D.sobem[0]); expect(media('sobem')).toBeLessThanOrEqual(D.sobem[1]);
    expect(media('descem')).toBeGreaterThanOrEqual(D.descem[0]); expect(media('descem')).toBeLessThanOrEqual(D.descem[1]);
  }, 3_600_000);
});
