// Vista das selecções nacionais (DECISIONS 282; mundo das selecções a 15/12/2026). Só leitura.
import type { World } from '../engine/world.ts';
import { POSICOES } from '../config/papeis.ts';
import { construirSelecoes, treinadoresDisponiveis, type SelecaoNacional, type TreinadorLivreFm27 } from '../players/selecoesNacionais.ts';
import { CONVOCATORIA } from '../config/selecoesNacionais.ts';
import { CONFEDERACAO } from '../config/competicoesSelecoes.ts';
import type { JogoSel, CompSel } from '../selecoes/mundoSelecoes.ts';

export interface LinhaConvocado { id: string; fm_uid: number | null; nome: string; pos: string; idade: number; ovr: number; clube: string; meu: boolean; internacionalizacoes: number; golos: number; /** Totais com um número inicial estimado (18/12/2026). */ estimado: boolean }
export interface JogoSelVista { dia: number; data: string; comp: string; fase: string; casa: string; fora: string; casaNome: string; foraNome: string; res: string | null; pen: string | null }
/** Seleccionador vivo (mundo das selecções). */
export interface SeleccionadorVista { id: string; nome: string; idade: number; reputacao: number; fim: number; origem: string; indice: number }
export interface VistaSelecao extends Omit<SelecaoNacional, 'convocados'> { convocados: LinhaConvocado[]; ovrMedio: number; confederacao: string; treinador: SeleccionadorVista | null; jogos: JogoSelVista[]; forca: number }
export interface LinhaTabelaVista { eq: string; nome: string; j: number; v: number; e: number; d: number; gm: number; gs: number; pts: number; apurado: boolean }
export interface CompVista {
  id: string; nome: string; estado: 'por começar' | 'a decorrer' | 'terminada'; vencedor: string | null;
  grupos: { nome: string; linhas: LinhaTabelaVista[] }[];
  ko: { ronda: string; jogos: JogoSelVista[] }[];
  marcadores: { id: string; nome: string; eq: string; golos: number }[];
  proximos: JogoSelVista[]; ultimos: JogoSelVista[];
}
export interface VistaSelecoes {
  selecoes: VistaSelecao[]; tamanho: number; treinadoresLivres: TreinadorLivreFm27[]; fonte: 'gerado' | 'fm27';
  /** Convocatória mostrada (a última das janelas/torneios; antes da 1.ª, a do início do mundo). */
  convocatoria: string;
  comps: { id: string; nome: string; estado: CompVista['estado'] }[];
  comp: CompVista | null;
  noticias: { data: string; texto: string }[];
  /** Prompt 24: Mundo > Classes juvenis (por país) e os jovens que o nosso clube abordou e escolheram outro clube. */
  classes: ClassePaisVista[];
  perdidos: { ano: number; lista: { id: string; nome: string; pais: string; percebido: number; clube: string }[] } | null;
}
export interface ClassePaisVista { pais: string; nome: string; conf: string; ano: number; n: number; media: number; rotulo: string; semInfo: boolean; top: { id: string; nome: string; pa: [number, number]; clube: string }[] }

const data = (d: number) => new Date(d * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function vistaSelecoes(w: World, dia: number, c = -1, compId?: string): VistaSelecoes {
  const st = w.jogadores!, ms = w.selecoes;
  const nome = (e: string) => ms?.nomes.get(e) ?? e;
  const jv = (j: JogoSel): JogoSelVista => ({ dia: j.dia, data: data(j.dia), comp: ms?.comp(j.comp)?.nome ?? j.comp, fase: j.fase, casa: j.casa, fora: j.fora, casaNome: nome(j.casa), foraNome: nome(j.fora), res: j.gc === undefined ? null : `${j.gc}–${j.gf}`, pen: j.pen ? nome(j.pen) : null });
  const todosJogos = (x: CompSel) => [...x.grupos.flatMap((g) => g.jogos), ...x.ko.flatMap((r) => r.jogos), ...x.soltos];
  // Jogos de cada selecção (os 6 últimos e os 4 seguintes), das provas desta época e da anterior.
  const recentes = ms ? ms.comps.filter((x) => x.fim >= dia - 400) : [];
  const porEq = new Map<string, JogoSel[]>();
  for (const x of recentes) for (const j of todosJogos(x)) for (const e of [j.casa, j.fora]) { const a = porEq.get(e) ?? []; a.push(j); porEq.set(e, a); }
  const cv = ms?.ultimaConvocatoria();
  const selecoes = construirSelecoes(w, dia).map((s) => {
    const js = ms ? (cv?.porSelecao.get(s.codigo) ?? ms.convocados.get(s.codigo) ?? []) : s.convocados.map((x) => x.j);
    const convocados = js.filter((j) => j < st.n).map((j) => ({ id: st.ids[j], fm_uid: /^fm\d+$/.test(st.ids[j]) ? Number(st.ids[j].slice(2)) : null, nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j),
      clube: st.clube[j] >= 0 ? w.clubes[st.clube[j]].nome : 'Livre', meu: c >= 0 && st.clube[j] === c, internacionalizacoes: st.internacionalizacoes[j], golos: st.selGolos[j], estimado: st.intEstimada[j] === 1 }));
    const onze = convocados.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 11);
    const t = ms?.treinadores.get(s.codigo);
    const jogos = (porEq.get(s.codigo) ?? []).sort((a, b) => a.dia - b.dia);
    const feitos = jogos.filter((j) => j.gc !== undefined).slice(-6), seguintes = jogos.filter((j) => j.gc === undefined).slice(0, 4);
    return {
      ...s, convocados, ovrMedio: onze.length ? Math.round(onze.reduce((tt, x) => tt + x.ovr, 0) / onze.length) : 0,
      confederacao: CONFEDERACAO[s.codigo] ?? '', forca: Math.round((ms?.forcaDe(s.codigo) ?? 0) * 10) / 10,
      treinador: t ? { id: t.id, nome: t.nome, idade: t.idade ?? 50, reputacao: Math.round(t.reputacao ?? 50), fim: new Date((t.contratoFim ?? dia) * 864e5).getUTCFullYear(), origem: t.origem, indice: Math.round(ms!.indice(s.codigo) * 100) / 100 } : null,
      jogos: [...feitos, ...seguintes].map(jv),
    };
  });
  const estado = (x: CompSel): CompVista['estado'] => (x.terminada ? 'terminada' : x.inicio > dia ? 'por começar' : 'a decorrer');
  const oficiais = (ms?.comps ?? []).filter((x) => x.tipo !== 'AMIG' && x.fim >= dia - 500).sort((a, b) => b.inicio - a.inicio);
  const escolhida = oficiais.find((x) => x.id === compId) ?? oficiais.find((x) => estado(x) === 'a decorrer') ?? oficiais[0];
  let comp: CompVista | null = null;
  if (escolhida && ms) {
    const ap = new Set(escolhida.apurados ?? []);
    const js = todosJogos(escolhida).sort((a, b) => a.dia - b.dia);
    comp = {
      id: escolhida.id, nome: escolhida.nome, estado: estado(escolhida), vencedor: escolhida.vencedor ? nome(escolhida.vencedor) : null,
      grupos: escolhida.grupos.map((g) => ({ nome: g.nome, linhas: ms.tabela(g).map((l) => ({ ...l, nome: nome(l.eq), apurado: ap.has(l.eq) })) })),
      ko: escolhida.ko.map((r) => ({ ronda: r.ronda, jogos: r.jogos.map(jv) })),
      marcadores: [...escolhida.marcadores.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 10).map(([j, g]) => ({ id: st.ids[j], nome: st.nomes[j], eq: nome(st.paises[st.pais[j]]), golos: g })),
      proximos: js.filter((j) => j.gc === undefined).slice(0, 12).map(jv), ultimos: js.filter((j) => j.gc !== undefined).slice(-12).reverse().map(jv),
    };
  }
  return {
    selecoes, tamanho: CONVOCATORIA.tamanho, treinadoresLivres: treinadoresDisponiveis(), fonte: w.fonte,
    convocatoria: cv ? `${cv.nome} (${data(cv.dia)})` : 'Convocatória provável (ainda sem janela FIFA)',
    comps: oficiais.map((x) => ({ id: x.id, nome: x.nome, estado: estado(x) })), comp,
    noticias: (ms?.noticias ?? []).slice(-15).reverse().map((n) => ({ data: data(n.dia), texto: n.texto })),
    ...classesJuvenis(w, dia, c),
  };
}

/** Prompt 24 §5: classes juvenis de cada país (último ano), com o top 5 pelo nosso scouting ("sem informação" fora da cobertura). */
function classesJuvenis(w: World, dia: number, c: number): Pick<VistaSelecoes, 'classes' | 'perdidos'> {
  const juv = w.academia?.juventude, st = w.jogadores!;
  if (!juv) return { classes: [], perdidos: null };
  const classes = juv.painel(c, dia).map((x) => ({ ...x, top: x.top.map((t) => ({ id: st.ids[t.jogador], nome: t.nome, pa: t.pa, clube: t.clube })) }));
  const p = c >= 0 ? juv.perdidos.get(c) : undefined;
  return {
    classes,
    perdidos: p ? { ano: p.ano, lista: p.lista.filter((x) => x.jogador < st.n).sort((a, b) => b.percebido - a.percebido).map((x) => ({ id: st.ids[x.jogador], nome: st.nomes[x.jogador], pais: juv.tabela().get(x.pais)?.nome ?? x.pais, percebido: x.percebido, clube: w.clubes[x.escolheu]?.nome ?? '?' })) } : null,
  };
}
