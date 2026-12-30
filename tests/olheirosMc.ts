// Prompt 36: simulação dos 10 relatórios de UM olheiro (secção 6) com as funções do jogo — classes geradas como no jogo,
// os por descobrir da secção 4 e a concorrência mensal dos clubes da IA do próprio mundo.
import type { World } from '../src/engine/world.ts';
import { CFG36 as S, amostrar, escolher, erroPercebido, observados, subirFamiliaridade, mesPais, organizacao, fraccaoLivre, type PedidoIA } from '../src/academia/olheirosJovens.ts';
import { universo, sortearPa, factorGeracao, type PaisJuv } from '../src/academia/classeNacional.ts';
import { poisson } from '../src/academia/juventude.ts';
import { PAISES_SCOUT } from '../src/config/scoutingJovem.ts';
import { Rng } from '../src/core/rng.ts';
import DADOS from '../src/config/juventude/dados.json';

export const FAIXAS = [70, 75, 80, 85, 90];
export interface Estrutura { nome: string; nivel: number; dep: number }
export const ESTRUTURAS: Estrutura[] = [{ nome: 'elite', nivel: 17, dep: 9 }, { nome: 'boa', nivel: 14, dep: 6.5 }, { nome: 'média', nivel: 11, dep: 4.5 }, { nome: 'fraca', nivel: 7.5, dep: 2.5 }];

export interface Ambiente { fortes: PaisJuv[]; fracos: PaisJuv[]; pedidos: Map<string, PedidoIA[]>; org: Map<string, number>; sobra: (pais: string, pa: number) => number; fasquia: (dep: number) => number }
/** Países que se podem visitar pelo índice juvenil (20 primeiros; metade de baixo), relatórios da IA e fasquia típica por departamento. */
export function ambiente(w: World, dia: number): Ambiente {
  const J = w.academia!.juventude, tab = J.tabela(), ind = new Map(DADOS.indice.map((r) => [r.pais, Number(r.indice_juvenil_0a100)]));
  const ps = Object.keys(PAISES_SCOUT).map((p) => tab.get(p)!).filter(Boolean).sort((a, b) => ind.get(b.nomeCsv)! - ind.get(a.nomeCsv)!), n = new Map<string, number>();
  w.clubes.forEach((c, k) => { if (w.liga[k] >= 0) n.set(c.pais, (n.get(c.pais) ?? 0) + 1); });
  const v = w.clubes.map((_, c) => c).filter((c) => w.liga[c] >= 0).map((c) => ({ d: w.economia!.nivel(c, 'recrutamento'), f: J.fasquia(c) }));
  // Sobras da captação de Junho (ninguém os leva): medidas em 6 classes do jogo, por tipo de país (sem clubes, poucos, muitos) e potencial.
  const tipo = (p: string) => { const k = n.get(p) ?? 0; return k === 0 ? 0 : k < 15 ? 1 : 2; }, fx = (v: number) => Math.min(5, Math.floor((v - 55) / 5)), so = Array.from({ length: 18 }, () => [0, 0]);
  for (let a = 1; a <= 6; a++) { const { cands, r } = J.draftAno(Math.floor(Date.UTC(w.epoca + a, 5, 15) / 864e5)); cands.forEach((y, i) => { const z = so[6 * tipo(y.pais) + fx(y.pa)]; z[0]++; if (r.clube[i] < 0) z[1]++; }); }
  return {
    sobra: (p, v) => { if (v < 55) return 0; const z = so[6 * tipo(p) + fx(v)]; return z[0] ? z[1] / z[0] : 0; },
    fortes: ps.slice(0, 20), fracos: ps.slice(ps.length >> 1), pedidos: J.pedidosIA(dia), org: new Map([...tab.values()].map((p) => [p.codigo, organizacao(p, n.get(p.codigo) ?? 0)])),
    fasquia: (dep) => { const x = v.filter((y) => Math.abs(y.d - dep) <= 1.5).map((y) => y.f).sort((a, b) => a - b); return x[x.length >> 1]; },
  };
}

export interface Opcoes { rep: number; semente: number; famInicial?: number; semIA?: boolean }
/** Percentagem de vezes em que 10 relatórios trouxeram pelo menos um jovem contratável de cada faixa de potencial REAL. */
export function dezRelatorios(amb: Ambiente, e: Estrutura, paises: PaisJuv[], o: Opcoes): { prob: number[]; nomes: number; vistos: number } {
  const rng = Rng.de(o.semente, 'mc36', paises.length), ok = FAIXAS.map(() => 0), fasq = amb.fasquia(e.dep);
  let nomes = 0, vistos = 0;
  for (let r = 0; r < o.rep; r++) {
    const p = paises[r % paises.length], org = amb.org.get(p.codigo)!, pa: number[] = [], sai: number[] = [], ped = amb.pedidos.get(p.codigo) ?? [], de = (i: number) => pa[i];
    let ids = new Int32Array(0), tam = 0, fam = o.famInicial ?? S.familiaridade.inicio, melhor = 0;
    // As três classes como no jogo: as duas mais velhas já passaram 24 e 12 meses à vista dos clubes da IA; quem faz 18 sai.
    const mesIA = (t: number) => {
      const assinam = o.semIA ? null : mesPais(ids, tam, de, ped, rng).assinam;
      let q = 0; for (let k = 0; k < tam; k++) if (!assinam?.has(ids[k]) && sai[ids[k]] > t) ids[q++] = ids[k]; tam = q;
    };
    for (let a = 0; a < 3; a++) {
      const novos: number[] = [];
      for (let q = poisson(rng, universo(p, factorGeracao(rng.normal()))); q > 0; q--) { const v = sortearPa(p, rng); const f = fraccaoLivre(v, org); if (rng.chance(f + (1 - f) * amb.sobra(p.codigo, v))) { novos.push(pa.length); pa.push(v); sai.push(12 * a + 24 + 12 * rng.next()); } }
      ids = Int32Array.from([...ids.subarray(0, tam), ...novos]); tam = ids.length;
      if (a < 2) for (let t = 0; t < 12; t++) mesIA(12 * a + t);
    }
    const visto = new Uint8Array(pa.length);
    for (let m = 0; m < 10; m++) {
      mesIA(24 + m);
      const est = { nivel: e.nivel, fam, dep: e.dep, cob: Math.min(1, 0.3 + 0.07 * e.dep) }, novos: number[] = [];
      for (let k = 0; k < tam; k++) if (!visto[ids[k]]) novos.push(ids[k]);
      const k = amostrar(novos, novos.length, observados(est), rng), esc = escolher(novos, k, de, S.erro.sigma_por_ruido * erroPercebido(est), fasq, S.relatorio.livres_max, rng);
      for (let z = 0; z < k; z++) visto[novos[z]] = 1;
      for (const x of esc) melhor = Math.max(melhor, pa[x.i]);
      nomes += esc.length; vistos += k; fam = subirFamiliaridade(fam, 12);
    }
    FAIXAS.forEach((b, k) => { if (melhor >= b) ok[k]++; });
  }
  return { prob: ok.map((x) => (100 * x) / o.rep), nomes: nomes / o.rep / 10, vistos: vistos / o.rep / 10 };
}
