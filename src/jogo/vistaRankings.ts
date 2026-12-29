// Rankings da carreira (18/12/2026): melhores marcadores de sempre, mais internacionalizações e melhores marcadores pelas
// selecções, na carreira ou nesta época; filtro pela liga escolhida (clubes dela), pelo país dela (nacionalidade) ou o mundo.
import { RANKINGS_CARREIRA as R } from '../config/carreira.ts';
import { POSICOES } from '../config/papeis.ts';
import type { World } from '../engine/world.ts';

export type AmbitoRanking = 'liga' | 'pais' | 'mundo';
export type PeriodoRanking = 'carreira' | 'epoca';
export interface LinhaRanking { id: string; nome: string; clube: string; cores: [string, string] | null; pais: string; pos: string; v: number; estimado: boolean; meu: boolean }
export interface VistaRankings {
  ambito: AmbitoRanking; periodo: PeriodoRanking; pais: string; liga: string;
  tabelas: { id: 'golos' | 'internacionalizacoes' | 'golos_selecao'; titulo: string; linhas: LinhaRanking[] }[];
}

/** Os `n` maiores de um array (índices), sem ordenar o mundo inteiro. */
function topo(js: Iterable<number>, v: (j: number) => number, n: number): number[] {
  const out: number[] = [];
  for (const j of js) {
    const x = v(j);
    if (x <= 0 || (out.length === n && x <= v(out[n - 1]))) continue;
    let k = out.length === n ? n - 1 : out.length;
    if (out.length < n) out.push(j);
    while (k > 0 && v(out[k - 1]) < x) { out[k] = out[k - 1]; k--; }
    out[k] = j;
  }
  return out;
}

export function vistaRankings(w: World, clubeUtil: number, compId: string, ambito: AmbitoRanking, periodo: PeriodoRanking): VistaRankings {
  const st = w.jogadores!;
  const li = w.ligas.findIndex((l) => l.regras.id === compId);
  const liga = li >= 0 ? w.ligas[li].regras.nome : '';
  const pais = li >= 0 ? (w.pacotes.find((p) => p.ligas.includes(li))?.manifest.nome ?? '') : '';
  const amb: AmbitoRanking = (ambito === 'liga' && li < 0) || (ambito === 'pais' && !pais) ? 'mundo' : ambito;
  const codPais = st.paises.indexOf(pais);
  const js: number[] = [];
  for (let j = 0; j < st.n; j++) {
    const c = st.clube[j];
    if (amb === 'liga' ? c < 0 || w.liga[c] !== li : amb === 'pais' ? st.pais[j] !== codPais : false) continue;
    js.push(j);
  }
  const ep = periodo === 'epoca';
  // Na liga contam só os golos pelos clubes dela (29/12/2026: quem chegou a meio da época não traz os da outra liga).
  const daLiga = new Set(li >= 0 ? w.ligas[li].clubes : []);
  const golosEpoca = (j: number) => (amb === 'liga' ? (w.passagens?.de(j) ?? []).reduce((s, x) => s + (daLiga.has(x.clube) ? x.golos : 0), 0) : st.eGolos[j]);
  const linha = (j: number, v: number, estimado: boolean): LinhaRanking => {
    const c = st.clube[j];
    return { id: st.ids[j], nome: st.nomes[j], clube: c >= 0 ? w.clubes[c].nome : 'Sem clube', cores: c >= 0 ? w.clubes[c].cores : null, pais: st.paises[st.pais[j]], pos: POSICOES[st.posNat[j]], v, estimado, meu: c === clubeUtil && c >= 0 };
  };
  const tabela = (id: VistaRankings['tabelas'][number]['id'], titulo: string, v: (j: number) => number, est: (j: number) => boolean) =>
    ({ id, titulo, linhas: topo(js, v, R.linhas).map((j) => linha(j, v(j), !ep && est(j))) });
  return {
    ambito: amb, periodo, pais, liga,
    tabelas: [
      tabela('golos', ep ? 'Melhores marcadores da época (clubes)' : 'Melhores marcadores de sempre (clubes)', ep ? golosEpoca : (j) => st.cGolos[j], () => false),
      tabela('internacionalizacoes', ep ? 'Mais internacionalizações na época' : 'Mais internacionalizações', ep ? (j) => st.eSelJogos[j] : (j) => st.internacionalizacoes[j], (j) => st.intEstimada[j] === 1),
      tabela('golos_selecao', ep ? 'Melhores marcadores das selecções na época' : 'Melhores marcadores das selecções', ep ? (j) => st.eSelGolos[j] : (j) => st.selGolos[j], () => false),
    ],
  };
}
