// Prompt 16, Bloco A: DD fraco contra DD forte em N épocas, no mesmo mundo (clubes alternados por reputação: metade com os
// atributos do DD a 4, metade a 18; os DD que entram depois por despedimento/reforma são gerados normalmente).
// Uso: npx tsx scripts/direccao-fraco-forte.ts [semente] [épocas] [nível fraco] [nível forte]  → JSON
import { fontePacotes } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { ATRIBUTOS_DD } from '../src/config/direccao.ts';
import { valorMercado } from '../src/mercado/valor.ts';

const semente = Number(process.argv[2] ?? 2026), N = Number(process.argv[3] ?? 5);
const NF = Number(process.argv[4] ?? 4), NFO = Number(process.argv[5] ?? 18);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const dr = w.economia!.direccao;
const DIA0 = Math.floor(Date.UTC(2026, 6, 1) / 864e5);
dr.garantir(DIA0);
const cs = [...Array(w.clubes.length).keys()].filter((c) => w.liga[c] >= 0).sort((x, y) => w.reputacao[y] - w.reputacao[x] || x - y);
const grupo = new Map<number, 'fraco' | 'forte'>();
const repIni = new Map<number, number>();
cs.forEach((c, i) => {
  grupo.set(c, i % 2 ? 'fraco' : 'forte');
  repIni.set(c, w.reputacao[c]);
  for (const a of ATRIBUTOS_DD) dr.dd(c)!.atributos[a] = i % 2 ? NF : NFO;
});
const ddIni = new Map(cs.map((c) => [c, dr.dd(c)!.id]));

const vazio = () => ({ clubes: 0, compras: 0, pago: 0, vCompras: 0, vendas: 0, recebido: 0, vVendas: 0, saldo: 0, dRep: 0, posMedia: 0, posN: 0, ddMantidos: 0 });
const r = { fraco: vazio(), forte: vazio() };
const sim = new Simulador(w);
const vistos = new Set<number>();
const t0 = performance.now();
for (let e = 0; e < N; e++) {
  // Semana a semana: a lista de concluídos é aparada quando cresce, e assim nenhum negócio se perde.
  const nEp = sim.historico.length;
  const conta = () => { for (const n of w.mercado!.concluidos) {
    if (vistos.has(n.id) || n.tipo !== 'transferencia' || n.vendedor < 0 || n.comprador < 0 || !(n.oferta > 0)) continue;
    vistos.add(n.id);
    const val = valorMercado(w, n.jogador, n.dia, w.economia!.inflacao);
    const gc = grupo.get(n.comprador), gv = grupo.get(n.vendedor);
    if (gc) { r[gc].compras++; r[gc].pago += n.oferta; r[gc].vCompras += val; r[gc].saldo -= n.oferta; }
    if (gv) { r[gv].vendas++; r[gv].recebido += n.oferta; r[gv].vVendas += val; r[gv].saldo += n.oferta; }
  } };
  while (!sim.historico.slice(nEp).some((x) => x.grupo === 'ago_mai')) { sim.simularSemana(); conta(); }
  const reg = sim.historico.slice(nEp).find((x) => x.grupo === 'ago_mai')!;
  // Posição relativa na liga (0 = 1.º, 1 = último) no fim da época.
  for (const tab of Object.values(reg.tabelas)) {
    tab.forEach((l, i) => { const g = grupo.get(l.clube); if (g) { r[g].posMedia += i / Math.max(1, tab.length - 1); r[g].posN++; } });
  }
}
for (const c of cs) {
  const g = r[grupo.get(c)!];
  g.clubes++;
  g.dRep += w.reputacao[c] - repIni.get(c)!;
  if (dr.dd(c)?.id === ddIni.get(c)) g.ddMantidos++;
}
const fim = (x: ReturnType<typeof vazio>) => ({
  clubes: x.clubes, compras: x.compras, vendas: x.vendas,
  pagoSobreValor: +(x.pago / x.vCompras).toFixed(3), recebidoSobreValor: +(x.recebido / x.vVendas).toFixed(3),
  saldoMedioPorClube: Math.round(x.saldo / x.clubes), dReputacaoMedia: +(x.dRep / x.clubes).toFixed(2),
  posicaoRelativaMedia: +(x.posMedia / Math.max(1, x.posN)).toFixed(3), ddOriginalAindaNoClube: x.ddMantidos,
});
console.log(JSON.stringify({ semente, epocas: N, niveis: [NF, NFO], segundos: Math.round((performance.now() - t0) / 1000), fraco: fim(r.fraco), forte: fim(r.forte) }));
