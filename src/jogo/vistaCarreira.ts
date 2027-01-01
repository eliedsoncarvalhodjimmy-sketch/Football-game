// Carreira de um treinador no perfil (31/12/2026): por passagem (clube ou selecção), jogos, vitórias, empates, derrotas, golos e
// títulos com o ano de cada um. Só leitura.
import { ganhouNaEtapa, R, titulosDaTemporada } from '../coaches/registo.ts';
import type { ContasTreinador, Treinador } from '../coaches/store.ts';
import { carreiraReal, desdeReal, normNome } from '../engine/arranqueReal.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import { diaInicioMundo, type World } from '../engine/world.ts';
import { coberto, nomeDoTitulo, nomeNoJogo, titulosReaisDesde } from '../historico/palmares.ts';

export interface NumerosTreinador { j: number; v: number; e: number; d: number; gm: number; gs: number }
export interface LinhaCarreira extends NumerosTreinador {
  nome: string;
  /** Id do clube (para abrir a ficha); ausente numa selecção. */
  clube?: string;
  selecao?: true;
  /** Ano de chegada (null = já lá estava antes do jogo e a data não se conhece) e de saída (null = ainda lá está). */
  desde: number | null; ate: number | null;
  titulos: { comp: string; anos: number[] }[];
  /** A fonte não dá os golos desta passagem (os de antes do jogo). */
  semGolos?: true;
  /** A fonte só dá o clube e os anos (01/01/2027): os números são só os do jogo, se os houver. */
  semJogos?: true;
}
export interface CarreiraTreinador { linhas: LinhaCarreira[]; total: NumerosTreinador & { titulos: number };
  /** Alguma passagem começou antes do jogo: os jogos contam só a partir deste mês. */
  contaDesde: string | null;
  /** Equipas de que não se conhecem os títulos de antes do jogo. */
  semDados: string[] }

const ano = (d: number) => new Date(d * 864e5).getUTCFullYear();
const numeros = (x: ContasTreinador): NumerosTreinador => { const r = x.r; return { j: r?.[R.j] ?? 0, v: r?.[R.v] ?? 0, e: r?.[R.e] ?? 0, d: r?.[R.d] ?? 0, gm: r?.[R.gm] ?? 0, gs: r?.[R.gs] ?? 0 }; };
function agrupar(L: { comp: string; ano: number }[]): LinhaCarreira['titulos'] {
  const m = new Map<string, number[]>();
  for (const x of L) { const l = m.get(x.comp); if (l) l.push(x.ano); else m.set(x.comp, [x.ano]); }
  return [...m].map(([comp, anos]) => ({ comp, anos: anos.sort((a, b) => a - b) })).sort((a, b) => b.anos.length - a.anos.length || a.comp.localeCompare(b.comp, 'pt'));
}

export function vistaCarreiraTreinador(w: World, t: Treinador, temporada?: Temporada | null): CarreiraTreinador {
  const inicio = diaInicioMundo(), anoInicio = ano(inicio), real = t.origem === 'real' ? desdeReal(t.nome) : undefined, agora = titulosDaTemporada(temporada);
  const semDados: string[] = [];
  const linhas: (LinhaCarreira & { ordem: number; /** Títulos ganhos no jogo. */ noJogo?: { comp: string; ano: number }[] })[] = [];
  for (const e of t.carreira ?? []) {
    const c = w.clubes[e.clube];
    if (!c) continue;
    // Os títulos de antes do jogo só entram quando a data de chegada é a verdadeira.
    const antes = real !== undefined && e.desde === real && real < inicio ? titulosReaisDesde(w, e.clube, real).map((x) => ({ comp: nomeNoJogo(w, x.id) ?? x.comp, ano: x.ano })) : [];
    if (e.desde < inicio && (real === undefined || e.desde !== real || !coberto(w, e.clube))) semDados.push(c.nome);
    const jogo = [...(e.tit ?? []), ...agora.filter((g) => ganhouNaEtapa(e, g)).map((g) => [g.id, g.ano, g.grupo] as [string, number, string])].map(([id, ep, g]) => nomeDoTitulo(w, id, ep, g));
    linhas.push({ nome: c.nome, clube: c.id, desde: ano(e.desde), ate: e.ate !== undefined ? ano(e.ate) : null, ...numeros(e), titulos: agrupar([...antes, ...jogo]), noJogo: jogo, ordem: e.desde });
  }
  for (const e of t.selecoes ?? []) { const noJogo = (e.tit ?? []).map(([comp, a]) => ({ comp: comp.replace(/ \d{4}([/–-]\d{2,4})?$/, ''), ano: a })); if (e.desde === undefined || e.desde < inicio) semDados.push(w.selecoes?.nomes.get(e.selecao) ?? e.selecao); linhas.push({ nome: w.selecoes?.nomes.get(e.selecao) ?? e.selecao, selecao: true, desde: e.desde !== undefined ? ano(e.desde) : null, ate: e.ate !== undefined ? ano(e.ate) : null,
    ...numeros(e), titulos: agrupar(noJogo), noJogo, ordem: e.desde ?? inicio - 1 }); }
  // Carreira real de antes do jogo (31/12/2026, ficheiro privado): a passagem que continua soma-se à do jogo; as outras são linhas próprias.
  const reais = t.origem === 'real' ? carreiraReal(t.nome) : undefined, sabidas = new Set<unknown>();
  reais?.forEach((x, k) => {
    const igual = (n: string) => normNome(n) === normNome(x.equipa), titulos = (x.titulos ?? []).map(([comp, anos]) => ({ comp, anos: [...anos] })), semGolos = x.gm === null || x.gs === null ? { semGolos: true as const, ...(x.j === null ? { semJogos: true as const } : {}) } : {};
    const n = { j: x.j ?? 0, v: x.v ?? 0, e: x.e ?? 0, d: x.d ?? 0, gm: x.gm ?? 0, gs: x.gs ?? 0 };
    const viva = x.ate === null ? linhas.find((l) => !l.selecao === !x.selecao && l.ordem < inicio && igual(l.nome)) : undefined;
    if (viva) {
      Object.assign(viva, { desde: x.desde, j: viva.j + n.j, v: viva.v + n.v, e: viva.e + n.e, d: viva.d + n.d, gm: viva.gm + n.gm, gs: viva.gs + n.gs, ...semGolos,
        titulos: agrupar([...titulos.flatMap((y) => y.anos.map((a) => ({ comp: y.comp, ano: a }))), ...(viva.noJogo ?? [])]) });
      sabidas.add(viva);
      return;
    }
    const c = x.selecao ? undefined : w.clubes.find((y) => igual(y.nome));
    const nova = { nome: x.equipa, ...(c ? { clube: c.id } : {}), ...(x.selecao ? { selecao: true as const } : {}), desde: x.desde, ate: x.ate ?? anoInicio, ...n, titulos, ...semGolos, ordem: inicio - 1e5 + k };
    linhas.push(nova); sabidas.add(nova);
  });
  // A equipa com que começa o jogo e que a carreira real não traz é a mudança deste Verão: chegou depois da última passagem conhecida.
  if (reais?.length) {
    const ult = Math.max(...reais.map((x) => x.ate ?? anoInicio));
    for (const l of linhas) if (l.ordem < inicio && !sabidas.has(l)) { l.desde = Math.max(l.desde ?? 0, ult); sabidas.add(l); }
  }
  linhas.sort((a, b) => b.ordem - a.ordem);
  const total = { j: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, titulos: 0 };
  for (const l of linhas) { for (const k of ['j', 'v', 'e', 'd', 'gm', 'gs'] as const) total[k] += l[k]; total.titulos += l.titulos.reduce((s, x) => s + x.anos.length, 0); }
  return { linhas: linhas.map(({ ordem: _, noJogo: _n, ...l }) => l), total,
    contaDesde: linhas.some((l) => l.ordem < inicio && !sabidas.has(l)) ? new Date(inicio * 864e5).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/^./, (x) => x.toUpperCase()) : null, semDados: semDados.filter((n) => ![...sabidas].some((l) => (l as LinhaCarreira).nome === n)) };
}
