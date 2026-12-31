// Carreira de um treinador no perfil (31/12/2026): por passagem (clube ou selecção), jogos, vitórias, empates, derrotas, golos e
// títulos com o ano de cada um. Só leitura.
import { ganhouNaEtapa, R, titulosDaTemporada } from '../coaches/registo.ts';
import type { ContasTreinador, Treinador } from '../coaches/store.ts';
import { desdeReal } from '../engine/arranqueReal.ts';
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
  const inicio = diaInicioMundo(), real = t.origem === 'real' ? desdeReal(t.nome) : undefined, agora = titulosDaTemporada(temporada);
  const semDados: string[] = [];
  const linhas: (LinhaCarreira & { ordem: number })[] = [];
  for (const e of t.carreira ?? []) {
    const c = w.clubes[e.clube];
    if (!c) continue;
    // Os títulos de antes do jogo só entram quando a data de chegada é a verdadeira.
    const antes = real !== undefined && e.desde === real && real < inicio ? titulosReaisDesde(w, e.clube, real).map((x) => ({ comp: nomeNoJogo(w, x.id) ?? x.comp, ano: x.ano })) : [];
    if (e.desde < inicio && (real === undefined || e.desde !== real || !coberto(w, e.clube))) semDados.push(c.nome);
    const jogo = [...(e.tit ?? []), ...agora.filter((g) => ganhouNaEtapa(e, g)).map((g) => [g.id, g.ano, g.grupo] as [string, number, string])].map(([id, ep, g]) => nomeDoTitulo(w, id, ep, g));
    linhas.push({ nome: c.nome, clube: c.id, desde: ano(e.desde), ate: e.ate !== undefined ? ano(e.ate) : null, ...numeros(e), titulos: agrupar([...antes, ...jogo]), ordem: e.desde });
  }
  for (const e of t.selecoes ?? []) { if (e.desde === undefined || e.desde < inicio) semDados.push(w.selecoes?.nomes.get(e.selecao) ?? e.selecao); linhas.push({ nome: w.selecoes?.nomes.get(e.selecao) ?? e.selecao, selecao: true, desde: e.desde !== undefined ? ano(e.desde) : null, ate: e.ate !== undefined ? ano(e.ate) : null,
    ...numeros(e), titulos: agrupar((e.tit ?? []).map(([comp, a]) => ({ comp: comp.replace(/ \d{4}([/–-]\d{2,4})?$/, ''), ano: a }))), ordem: e.desde ?? inicio - 1 }); }
  linhas.sort((a, b) => b.ordem - a.ordem);
  const total = { j: 0, v: 0, e: 0, d: 0, gm: 0, gs: 0, titulos: 0 };
  for (const l of linhas) { for (const k of ['j', 'v', 'e', 'd', 'gm', 'gs'] as const) total[k] += l[k]; total.titulos += l.titulos.reduce((s, x) => s + x.anos.length, 0); }
  return { linhas: linhas.map(({ ordem: _, ...l }) => l), total,
    contaDesde: linhas.some((l) => l.ordem < inicio) ? new Date(inicio * 864e5).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/^./, (x) => x.toUpperCase()) : null, semDados };
}
