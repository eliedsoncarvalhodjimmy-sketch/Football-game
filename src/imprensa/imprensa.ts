// Imprensa no jogo (Prompt 16, Bloco C; DECISIONS 271). Feed de notícias e rumores, relatório semanal e destaques da
// jornada, todos a partir do que o motor guardou: resultados (com marcadores e expulsos), tabelas, registo de
// transferências, negócios em curso (rumores, marcados como tal), lesões, eventos dos clubes e da direcção.
// Não inventa factos. O tom sobre o clube do utilizador depende da forma, da posição e do objectivo (Prompt 5, secção 3).
// Corre uma vez por semana, só com clube do utilizador; o custo é proporcional aos jogos da semana.
import { MARCOS_PALMARES } from '../config/titulos.ts';
import { marcosPalmares, type MarcoTitulo } from '../historico/palmares.ts';
import type { RegistoEpoca } from '../engine/history.ts';
import { MARCOS_CARREIRA } from '../config/carreira.ts';
import { IMPRENSA_FEED as K, IMPRENSA_AMBITOS as IA, POSICAO_OBJECTIVO } from '../config/imprensaFeed.ts';
import { janelaDe, topJanela } from './janelas.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { saoRivais } from '../match/rapido.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { frase } from './frases.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';

export type Ligacao =
  | { ecra: 'jogador'; id: string } | { ecra: 'clube'; id: string } | { ecra: 'classificacao'; comp: string }
  | { ecra: 'mercado' } | { ecra: 'resultados'; comp: string; ronda: number };
export type CatItem = 'equipa' | 'jogador' | 'surpresa' | 'titulo' | 'descida' | 'europa' | 'crise' | 'presidente' | 'mercado' | 'lesao' | 'meu_clube' | 'finais'
  | 'goleada' | 'hat_trick' | 'expulsao' | 'derbi' | 'despedido' | 'decisivo' | 'recorde' | 'rumor' | 'treinador' | 'selecoes' | 'continental' | 'liga_estrangeira';
/** Âmbito da notícia (24/12/2026): nacional, internacional ou mercado. Sem âmbito (gravações antigas): pela categoria. */
export type Ambito = 'nac' | 'int' | 'merc';
export interface ItemImprensa { id: number; dia: number; tipo: 'noticia' | 'rumor' | 'destaque'; cat: CatItem; titulo: string; texto: string; ligacao: Ligacao | null; ambito?: Ambito; /** Prompt 28: importância nas finais UEFA (filtro de frequência). */ fin?: number }
export const ambitoDe = (x: Pick<ItemImprensa, 'cat' | 'ambito'>): Ambito => x.ambito ?? (x.cat === 'mercado' || x.cat === 'rumor' ? 'merc' : 'nac');
export type Tom = 'elogio' | 'neutro' | 'critica' | 'pressao';
export interface Relatorio { id: number; segunda: number; foraEpoca: boolean; /** Semana sem jornada a meio da época (paragem). */ pausa: boolean; tom: Tom; itens: Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>[] }

const placar = (w: World, j: JogoR) => `${w.clubes[j.casa].nome} ${j.r!.gc}–${j.r!.gf}${j.r!.pen ? ` (${j.r!.pen[0]}–${j.r!.pen[1]} g.p.)` : ''} ${w.clubes[j.fora].nome}`;
/** Vencedor e vencido (−1 no empate sem penáltis). */
function vencedor(j: JogoR): [number, number] {
  const r = j.r!;
  if (r.gc !== r.gf) return r.gc > r.gf ? [j.casa, j.fora] : [j.fora, j.casa];
  if (r.pen) return r.pen[0] > r.pen[1] ? [j.casa, j.fora] : [j.fora, j.casa];
  return [-1, -1];
}

/** Destaques de um conjunto de jogos (uma jornada ou uma semana): só o que aconteceu. `anteriores` = jogos já jogados da mesma competição (recordes). */
export function destaquesJogos(w: World, jogos: JogoR[], compNome: string, anteriores: JogoR[] = [], dias?: [number, number], clubes?: Set<number>): Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>[] {
  const st = w.jogadores, out: Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>[] = [];
  const jog = (j: number) => ({ ecra: 'jogador' as const, id: st!.ids[j] });
  const maxAnt = anteriores.reduce((m, j) => (j.r ? Math.max(m, Math.abs(j.r.gc - j.r.gf)) : m), 0);
  // Variedade: a forma da frase roda com a semana do jogo e com quantas da mesma categoria já saíram.
  const vezes = new Map<string, number>();
  let per = 0;
  const f = (cat: string, p: Record<string, string | number>) => { const i = vezes.get(cat) ?? 0; vezes.set(cat, i + 1); return frase(cat, per, p, i); };
  for (const j of jogos) {
    if (!j.r) continue;
    per = Math.floor((j.diaAbs ?? 0) / 7);
    const pc = placar(w, j);
    const margem = Math.abs(j.r.gc - j.r.gf), [v, p] = vencedor(j);
    if (margem >= K.goleada_margem) out.push({ cat: 'goleada', titulo: 'Goleada', texto: f('goleada', { placar: pc, comp: compNome, margem }), ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (margem >= K.goleada_margem && anteriores.length && margem > maxAnt) out.push({ cat: 'recorde', titulo: 'Recorde da época', texto: f('recorde', { placar: pc, comp: compNome, margem }), ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (st && j.ev) for (const k of [0, 1] as const) {
      const conta = new Map<number, number>();
      for (const x of j.ev.m[k]) conta.set(x, (conta.get(x) ?? 0) + 1);
      for (const [x, n] of conta) if (n >= K.hat_trick) out.push({ cat: 'hat_trick', titulo: n >= 4 ? `${n} golos` : 'Hat-trick', texto: f('hat_trick', { nome: st.nomes[x], n, placar: pc }), ligacao: jog(x) });
      for (const x of j.ev.v[k]) out.push({ cat: 'expulsao', titulo: 'Expulsão', texto: f('expulsao', { nome: st.nomes[x], clube: w.clubes[k ? j.fora : j.casa].nome, placar: pc }), ligacao: jog(x) });
    }
    if (saoRivais(w, j.casa, j.fora)) out.push({ cat: 'derbi', titulo: 'Derbi', texto: f('derbi', { placar: pc, vence: v >= 0 ? w.clubes[v].nome : '' }), ligacao: { ecra: 'clube', id: w.clubes[j.casa].id } });
    if (v >= 0 && w.reputacao[p] - w.reputacao[v] >= K.surpresa_reputacao) out.push({ cat: 'surpresa', titulo: 'Surpresa', texto: f('surpresa', { vence: w.clubes[v].nome, perde: w.clubes[p].nome, placar: pc }), ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (st && j.decisivo && v >= 0 && j.ev && !j.r.pen && margem === 1) {
      const k = v === j.casa ? 0 : 1, ms = j.ev.m[k];
      if (ms.length) out.push({ cat: 'decisivo', titulo: 'Golo decisivo', texto: f('decisivo', { nome: st.nomes[ms[ms.length - 1]], placar: pc, vence: w.clubes[v].nome }), ligacao: jog(ms[ms.length - 1]) });
    }
  }
  // Treinadores despedidos nos dias destes jogos (clubes da competição).
  if (dias && clubes) for (const e of w.economia?.eventos ?? []) if (e.tipo === 'treinador_despedido' && e.dia >= dias[0] && e.dia <= dias[1] && clubes.has(e.clube))
    out.push({ cat: 'despedido', titulo: 'Treinador despedido', texto: frase('despedido', Math.floor(e.dia / 7), { clube: w.clubes[e.clube].nome, texto: e.texto.split(':')[0] }), ligacao: { ecra: 'clube', id: w.clubes[e.clube].id } });
  return out;
}

export class Imprensa {
  itens: ItemImprensa[] = [];
  relatorios: Relatorio[] = [];
  private seq = 0;
  private lesoes = new Set<number>();
  private rumores = new Set<number>();
  /** Líder de cada liga estrangeira do top 7 e campeões já noticiados (24/12/2026; gravações antigas criam-nos aqui). */
  private lideres?: Map<string, number>;
  private campeoes?: Set<string>;

  constructor(public w: World) {}

  /** Temporada e competição da liga do clube. */
  ligaDe(c: number, temporadas: Iterable<Temporada>): { t: Temporada; comp: CompLiga } | null {
    const li = this.w.liga[c];
    if (li < 0) return null;
    const id = this.w.ligas[li].regras.id;
    for (const t of temporadas) { const comp = t.comps.find((x) => x.id === id); if (comp instanceof CompLiga) return { t, comp }; }
    return null;
  }

  /** Tom da imprensa sobre o clube: forma (últimos 5 da liga) e posição face à esperada pelo objectivo. */
  tom(c: number, comp: CompLiga, periodo = 0): { tom: Tom; pontos: number; texto: string } {
    const w = this.w, tab = comp.classificacaoActual(), pos = tab.findIndex((x) => x.clube === c), n = tab.length;
    const jogos = comp.jogos.filter((j) => j.r && (j.casa === c || j.fora === c)).slice(-5);
    let pts = 0, v = 0, e = 0, d = 0;
    for (const j of jogos) { const [g] = vencedor(j); if (g === c) { pts += 3; v++; } else if (g < 0) { pts++; e++; } else d++; }
    const obj = w.economia?.objectivos[c] ?? '';
    const esperada = Math.round((POSICAO_OBJECTIVO[obj] ?? 0.5) * (n - 1));
    const s = jogos.length ? pts - K.forma_neutra * (jogos.length / 5) + K.peso_posicao * (esperada - pos) : 0;
    const tom: Tom = !jogos.length ? 'neutro' : s >= K.elogio ? 'elogio' : s <= K.pressao ? 'pressao' : s <= K.critica ? 'critica' : 'neutro';
    const forma = jogos.length ? `${v}V ${e}E ${d}D nos últimos ${jogos.length}` : 'sem jogos ainda';
    const lugar = jogos.length ? `${pos + 1}.º lugar${obj ? ` (objectivo: ${obj})` : ''}` : `objectivo: ${obj || '—'}`;
    const nome = w.clubes[c].nome, tr = w.motor?.treinadores[c]?.nome;
    const texto = !jogos.length ? `A época do ${nome} ainda não começou (${lugar}).` : frase(`tom_${tom}`, periodo, { nome, forma, lugar, tr: tr ? ` e sobre ${tr}` : '' });
    return { tom, pontos: Math.round(s * 10) / 10, texto };
  }

  private add(dia: number, tipo: ItemImprensa['tipo'], x: Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>) {
    this.itens.push({ id: ++this.seq, dia, tipo, ...x, ambito: ambitoDe(x) });
  }

  /** Notícia de outro módulo (Prompt 24: gerações de ouro, escolhas de clube e de selecção dos maiores talentos). */
  noticiaExterna(dia: number, cat: CatItem, titulo: string, texto: string, ligacao: Ligacao | null, extra?: { ambito?: Ambito; fin?: number }) {
    // Âmbito (24/12/2026): nacional se o jogador/clube é do país do utilizador, senão internacional.
    const w = this.w, u = w.motor?.clubeUtilizador ?? -1, st = w.jogadores;
    const k = ligacao?.ecra === 'jogador' && st ? st.clube[st.idx(ligacao.id) ?? -1] ?? -1 : ligacao?.ecra === 'clube' ? w.clubes.findIndex((x) => x.id === ligacao.id) : -1;
    const ambito: Ambito = extra?.ambito ?? (u >= 0 && k >= 0 && w.clubes[k].pais === w.clubes[u].pais ? 'nac' : 'int');
    this.add(dia, 'noticia', { cat, titulo, texto, ligacao, ambito, ...(extra?.fin !== undefined ? { fin: extra.fin } : {}) });
  }

  /** Fim da semana: relatório, notícias, destaques da liga do utilizador e rumores. */
  semana(segunda: number, jogados: JogoR[], temporadasIt: Iterable<Temporada>, registos: RegistoEpoca[] = []) {
    const w = this.w, c = w.motor?.clubeUtilizador ?? -1, st = w.jogadores, temporadas = [...temporadasIt];
    // Marcos da carreira (18/12/2026): tiram-se todas as semanas (os que não interessam perdem-se).
    const marcos = w.carreiras?.marcos.splice(0) ?? [];
    if (c < 0 || !st) return;
    const L = this.ligaDe(c, temporadas);
    if (!L) return;
    const { comp } = L, clubes = new Set(comp.clubes), dia = segunda + 6, dias: [number, number] = [segunda, dia];
    const daLiga = jogados.filter((j) => j.comp === comp.id && j.r);
    const comecou = comp.jogos.some((j) => j.r), pausa = !daLiga.length && comecou && !comp.terminada();
    const foraEpoca = !daLiga.length && !pausa;
    const crises: { d: number; k: number; tr: string }[] = [];
    const itens: Relatorio['itens'] = [];
    const clubeL = (k: number) => ({ ecra: 'clube' as const, id: w.clubes[k].id });
    const sem = Math.floor(segunda / 7), vezes = new Map<string, number>();
    const f = (cat: string, p: Record<string, string | number>) => { const i = vezes.get(cat) ?? 0; vezes.set(cat, i + 1); return frase(cat, sem, p, i); };
    if (!foraEpoca) {
      // Equipa da semana: a maior vitória (com bónus por ganhar a quem tem mais reputação).
      let best: JogoR | null = null, bs = -Infinity;
      for (const j of daLiga) { const [v, p] = vencedor(j); if (v < 0) continue; const s = Math.abs(j.r!.gc - j.r!.gf) + Math.max(0, w.reputacao[p] - w.reputacao[v]) / 10; if (s > bs) { bs = s; best = j; } }
      if (best) { const [v] = vencedor(best); itens.push({ cat: 'equipa', titulo: 'Equipa da semana', texto: f('equipa', { clube: w.clubes[v].nome, placar: placar(w, best) }), ligacao: clubeL(v) }); }
      // Jogador da semana: mais golos na jornada (pelo menos 2).
      const golos = new Map<number, number>();
      for (const j of daLiga) if (j.ev) for (const x of [...j.ev.m[0], ...j.ev.m[1]]) golos.set(x, (golos.get(x) ?? 0) + 1);
      const top = [...golos].sort((a, b) => b[1] - a[1] || w.reputacao[st.clube[a[0]]] - w.reputacao[st.clube[b[0]]] || a[0] - b[0])[0];
      if (top && top[1] >= 2) itens.push({ cat: 'jogador', titulo: 'Jogador da semana', texto: f('jogador', { nome: st.nomes[top[0]], clube: w.clubes[st.clube[top[0]]]?.nome ?? '—', n: top[1] }), ligacao: { ecra: 'jogador', id: st.ids[top[0]] } });
      for (const x of destaquesJogos(w, daLiga, comp.nome).filter((x) => x.cat === 'surpresa').slice(0, 1)) itens.push(x);
      // Luta pelo título, Europa e descida.
      const tab = comp.classificacaoActual();
      if (tab.length >= 2 && tab[0].pj >= 3) {
        const d = tab[0].pts - tab[1].pts;
        itens.push({ cat: 'titulo', titulo: 'Luta pelo título', texto: f(d === 0 ? 'titulo_empate' : d <= K.titulo_diferenca ? 'titulo_perto' : 'titulo_longe', { a: w.clubes[tab[0].clube].nome, b: w.clubes[tab[1].clube].nome, d }), ligacao: { ecra: 'classificacao', comp: comp.id } });
        const desc = w.ligas[w.liga[c]].regras.descidas?.directas ?? 0;
        if (desc > 0 && tab.length > desc) {
          const ult = tab[tab.length - desc], salvo = tab[tab.length - desc - 1];
          itens.push({ cat: 'descida', titulo: 'Manutenção', texto: f('descida', { ult: w.clubes[ult.clube].nome, salvo: w.clubes[salvo.clube].nome, d: salvo.pts - ult.pts }), ligacao: { ecra: 'classificacao', comp: comp.id } });
        }
      }
      // Crises: treinador em risco (derrotas recentes).
      for (const k of comp.clubes) {
        const js = comp.jogos.filter((j) => j.r && (j.casa === k || j.fora === k)).slice(-5);
        const derrotas = js.filter((j) => { const [v] = vencedor(j); return v >= 0 && v !== k; }).length;
        if (js.length >= 5 && derrotas >= K.risco_derrotas && daLiga.some((j) => (j.casa === k || j.fora === k) && vencedor(j)[1] === k)) {
          const tr = w.motor?.treinadores[k]?.nome;
          crises.push({ d: derrotas, k, tr: tr ?? 'o treinador' });
        }
      }
    }
    crises.sort((a, b) => b.d - a.d || a.k - b.k);
    for (const x of crises.slice(0, K.crises_max)) itens.push({ cat: 'crise', titulo: 'Treinador em risco', texto: f('crise', { derrotas: x.d, tr: x.tr, clube: w.clubes[x.k].nome }), ligacao: clubeL(x.k) });
    // Presidente e direcção (eventos da semana nos clubes da liga).
    for (const k of clubes) for (const r of w.economia?.direccao.historico.get(k) ?? []) if (r.dia >= segunda && r.dia <= dia)
      itens.push({ cat: 'presidente', titulo: 'Direcção', texto: f('presidente', { clube: w.clubes[k].nome, texto: r.texto }), ligacao: clubeL(k) });
    // Prompt 18: decisões fora do habitual (desvios ao arquétipo) dos clubes da liga, com o motivo.
    for (const r of (w.economia?.ia.mente.registos ?? []).filter((x) => x.dia >= segunda && x.dia <= dia && clubes.has(x.clube) && x.clube !== c).slice(-K.desvios_max))
      itens.push({ cat: 'presidente', titulo: 'Decisão inesperada', texto: `${w.clubes[r.clube].nome}: ${r.texto.replace(/^[^:]+: /, '')}.`, ligacao: clubeL(r.clube) });
    // Prompt 22: adeptos e comercial (recorde de sócios, camisolas esgotadas, boicote, renovação de patrocínios) na liga.
    for (const e of (w.economia?.eventos ?? []).filter((x) => (x.tipo === 'adeptos' || x.tipo === 'comercial') && x.dia >= segunda && x.dia <= dia && clubes.has(x.clube)).slice(-K.economia22_max))
      itens.push({ cat: 'presidente', titulo: e.tipo === 'adeptos' ? 'Adeptos' : 'Comercial', texto: e.texto.endsWith('.') ? e.texto : `${e.texto}.`, ligacao: clubeL(e.clube) });
    // Mercado: transferências da semana na liga, ou grandes no mundo.
    const regs = (w.mercado?.registo ?? []).filter((r) => r.dia >= segunda && r.dia <= dia && (clubes.has(r.para) || clubes.has(r.de) || r.fee >= K.transferencia_minima)).sort((a, b) => b.fee - a.fee).slice(0, 3);
    const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : x > 0 ? `${Math.round(x / 1e3)} mil €` : 'a custo zero');
    for (const r of regs) itens.push({ cat: 'mercado', titulo: 'Mercado', texto: f('mercado', { nome: st.nomes[r.jogador], de: r.de >= 0 ? w.clubes[r.de].nome : 'estatuto de livre', para: w.clubes[r.para].nome, fee: M(r.fee) }), ligacao: { ecra: 'jogador', id: st.ids[r.jogador] } });
    // Lesões graves (novas) nos clubes da liga: as mais importantes.
    for (const j of this.lesoes) if (st.lesaoDias[j] === 0) this.lesoes.delete(j);
    const novas: number[] = [];
    for (const k of clubes) for (const j of w.plantel[k] ?? []) if (st.clube[j] === k && st.lesaoDias[j] >= K.lesao_grave_dias && !this.lesoes.has(j)) { this.lesoes.add(j); novas.push(j); }
    novas.sort((a, b) => (st.clube[b] === c ? 1 : 0) - (st.clube[a] === c ? 1 : 0) || st.ovrNat(b) - st.ovrNat(a) || a - b);
    for (const j of novas.slice(0, 2)) itens.push({ cat: 'lesao', titulo: 'Lesão grave', texto: f('lesao', { nome: st.nomes[j], clube: w.clubes[st.clube[j]].nome, sem: Math.round(st.lesaoDias[j] / 7) }), ligacao: { ecra: 'jogador', id: st.ids[j] } });
    // Como a imprensa avalia o meu clube.
    const tm = this.tom(c, comp, sem);
    itens.push({ cat: 'meu_clube', titulo: 'O teu clube na imprensa', texto: tm.texto, ligacao: clubeL(c) });
    const final = foraEpoca || pausa ? [...itens.filter((x) => x.cat !== 'meu_clube').slice(0, K.fora_epoca_itens - 1), itens[itens.length - 1]] : itens;
    this.relatorios.push({ id: ++this.seq, segunda, foraEpoca, pausa, tom: tm.tom, itens: final });
    if (this.relatorios.length > K.guardar_relatorios) this.relatorios.shift();
    // Feed: notícias (o relatório, sem o resumo da tabela) e destaques da jornada da minha liga.
    for (const x of final) if (x.cat !== 'titulo' && x.cat !== 'descida') this.add(dia, 'noticia', x);
    if (!foraEpoca) {
      const anteriores = comp.jogos.filter((j) => j.r && !daLiga.includes(j));
      for (const x of destaquesJogos(w, daLiga, comp.nome, anteriores, dias, clubes)) if (x.cat !== 'surpresa') this.add(dia, 'destaque', x);
    }
    // Rumores: negócios em curso (ainda não fechados) que tocam a minha liga ou o meu plantel. Marcados como rumores.
    const emCurso = (w.mercado?.negocios ?? []).filter((n) => !this.rumores.has(n.id) && n.estado !== 'concluido' && n.estado !== 'falhou' && n.tipo !== 'pre_contrato'
      && (clubes.has(n.comprador) || (n.vendedor >= 0 && clubes.has(n.vendedor))) && n.comprador !== c)
      .sort((a, b) => st.ovrNat(b.jogador) - st.ovrNat(a.jogador) || a.id - b.id).slice(0, K.rumores_semana);
    for (const n of emCurso) {
      this.rumores.add(n.id);
      const meu = st.clube[n.jogador] === c;
      this.add(dia, 'rumor', { cat: 'rumor', titulo: meu ? 'Rumor: interesse num jogador teu' : 'Rumor', texto: f('rumor', { para: w.clubes[n.comprador].nome, nome: st.nomes[n.jogador], de: n.vendedor >= 0 ? w.clubes[n.vendedor].nome : '' }), ligacao: { ecra: 'jogador', id: st.ids[n.jogador] } });
    }
    // Marcos redondos e recordes: jogadores do meu clube e da minha liga e recordes de qualquer selecção (no máximo 3).
    const prio = { recorde_selecao: 0, internacionalizacoes: 1, golos_selecao: 2, golos_carreira: 3 };
    const sel = marcos.filter((m) => m.tipo === 'recorde_selecao' || clubes.has(st.clube[m.j])).sort((a, b) => prio[a.tipo] - prio[b.tipo] || b.n - a.n || a.j - b.j).slice(0, MARCOS_CARREIRA.por_semana);
    for (const m of sel) {
      const nome = st.nomes[m.j], cl = st.clube[m.j] >= 0 ? w.clubes[st.clube[m.j]].nome : '', pais = st.paises[st.pais[m.j]];
      const t = m.tipo === 'recorde_selecao' ? { titulo: 'Recorde', texto: `${nome} é o melhor marcador de sempre da selecção (${m.eq ?? pais}): ${m.n} golos.` }
        : m.tipo === 'internacionalizacoes' ? { titulo: 'Marco', texto: `${nome}${cl ? ` (${cl})` : ''} chega aos ${m.n} jogos pela selecção (${pais}).` }
        : m.tipo === 'golos_selecao' ? { titulo: 'Marco', texto: `${nome} marca o ${m.n}.º golo pela selecção (${pais}).` }
        : { titulo: 'Marco', texto: `${nome}${cl ? ` (${cl})` : ''} marca o ${m.n}.º golo da carreira.` };
      this.add(m.dia, 'noticia', { cat: 'recorde', ...t, ligacao: { ecra: 'jogador', id: st.ids[m.j] } });
    }
    this.palmares(segunda, dia, temporadas, registos, c);
    this.ambitos(segunda, dia, jogados, temporadas, c, clubes);
    if (this.itens.length > K.guardar_itens) this.itens.splice(0, this.itens.length - K.guardar_itens);
  }

  /** Marcos do palmarés (Prompt 29): 1.º título, fim de jejum e recordes, do meu país, do top 7 e das provas continentais. */
  private palmares(segunda: number, dia: number, temporadas: Temporada[], registos: RegistoEpoca[], c: number) {
    const w = this.w, pais = w.clubes[c].pais;
    const interessa = (m: MarcoTitulo) => {
      const l = w.ligas.find((x) => x.regras.id === m.id), k = w.clubes[m.clube].pais;
      if (m.clube === c || k === pais) return true;
      return l ? l.regras.nivel === 1 && IA.top7.includes(k) : IA.top7.includes(k) || !!w.continental?.competicoes.some((x) => x.id === m.id);
    };
    const peso = (m: MarcoTitulo) => m.peso + (m.clube === c ? 10 : w.clubes[m.clube].pais === pais ? 2 : 0);
    const L = temporadas.flatMap((t) => marcosPalmares(w, segunda, dia, registos, t)).filter(interessa)
      .sort((a, b) => peso(b) - peso(a) || w.reputacao[b.clube] - w.reputacao[a.clube] || a.clube - b.clube).slice(0, MARCOS_PALMARES.por_semana);
    for (const m of L) this.add(m.dia, 'noticia', { cat: 'titulo', titulo: m.titulo, texto: m.texto, ligacao: { ecra: 'clube', id: w.clubes[m.clube].id }, ambito: w.clubes[m.clube].pais === pais ? 'nac' : 'int' });
  }

  /**
   * Notícias nacionais (taças do país, treinadores contratados), internacionais (continentais, top 7, selecções) e de
   * mercado (top 7 e top 50 mundial) da semana (24/12/2026). Só factos guardados pelo motor.
   */
  private ambitos(segunda: number, dia: number, jogados: JogoR[], temporadas: Temporada[], c: number, clubes: Set<number>) {
    const w = this.w, st = w.jogadores!, pais = w.clubes[c].pais, rep = (k: number) => w.reputacao[k] ?? 0;
    const cat = (j: JogoR) => { for (const t of temporadas) { const k = t.catComp(j.comp); if (k >= 0) return k; } return -1; };
    const nomeComp = (id: string) => { for (const t of temporadas) { const cp = t.comps.find((x) => x.id === id); if (cp) return cp.nome; } return w.continental?.competicoes.find((x) => x.id === id.replace(/_(ko|pe)$/, ''))?.nome ?? id; };
    const res = (j: JogoR) => `${w.clubes[j.casa].nome} ${j.r!.gc}–${j.r!.gf}${j.r!.pen ? ` (${j.r!.pen[0]}–${j.r!.pen[1]} g.p.)` : ''} ${w.clubes[j.fora].nome}`;
    const top7 = (k: number) => { const l = k >= 0 ? w.liga[k] : -1; return l >= 0 && w.ligas[l].regras.nivel === 1 && IA.top7.includes(w.ligas[l].regras.pais ?? ''); };
    const feitos = jogados.filter((j) => j.r);
    // --- Nacionais: taças do país (destaques) e treinadores contratados na minha liga.
    const tacas = feitos.filter((j) => cat(j) === 1 && w.clubes[j.casa].pais === pais);
    const porTaca = new Map<string, JogoR[]>();
    for (const j of tacas) porTaca.set(j.comp, [...(porTaca.get(j.comp) ?? []), j]);
    let nt = 0;
    for (const [id, js] of porTaca) for (const x of destaquesJogos(w, js, nomeComp(id))) if (nt < IA.taca_destaques && x.cat !== 'expulsao' && x.cat !== 'recorde') { nt++; this.add(dia, 'destaque', { ...x, ambito: 'nac' }); }
    for (const e of w.economia?.eventos ?? []) if (e.tipo === 'treinador_contratado' && e.dia >= segunda && e.dia <= dia && clubes.has(e.clube))
      this.add(dia, 'noticia', { cat: 'treinador', titulo: 'Novo treinador', texto: `${w.clubes[e.clube].nome} ${e.texto.split(' (')[0]}.`, ligacao: { ecra: 'clube', id: w.clubes[e.clube].id }, ambito: 'nac' });
    // --- Internacionais: competições continentais (resumo e destaques), ligas do top 7 e selecções.
    const cont = new Map<string, JogoR[]>();
    for (const j of feitos) if (cat(j) === 3) { const b = j.comp.replace(/_(ko|pe)$/, ''); cont.set(b, [...(cont.get(b) ?? []), j]); }
    const contOrd = [...cont.entries()].sort((a, b) => Math.max(...b[1].map((j) => rep(j.casa) + rep(j.fora))) - Math.max(...a[1].map((j) => rep(j.casa) + rep(j.fora)))).slice(0, IA.continentais_max);
    for (const [id, js] of contOrd) {
      const nome = nomeComp(id), ord = [...js].sort((a, b) => rep(b.casa) + rep(b.fora) - rep(a.casa) - rep(a.fora) || a.casa - b.casa);
      this.add(dia, 'noticia', { cat: 'continental', titulo: `${nome}: resultados`, texto: ord.slice(0, IA.resultados_por_resumo).map(res).join(' · ') + (ord.length > IA.resultados_por_resumo ? ` (e mais ${ord.length - IA.resultados_por_resumo})` : '') + '.', ligacao: { ecra: 'resultados', comp: ord[0].comp, ronda: ord[0].ronda }, ambito: 'int' });
      let n = 0;
      for (const x of destaquesJogos(w, js, nome)) if (n < IA.destaques_continentais && (x.cat === 'hat_trick' || x.cat === 'surpresa' || x.cat === 'goleada' || x.cat === 'decisivo')) { n++; this.add(dia, 'destaque', { ...x, ambito: 'int' }); }
    }
    this.lideres ??= new Map(); this.campeoes ??= new Set();
    const minhaLiga = w.liga[c];
    const surpresas: Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>[] = [];
    for (let li = 0; li < w.ligas.length; li++) {
      const R = w.ligas[li].regras;
      if (li === minhaLiga || R.nivel !== 1 || !IA.top7.includes(R.pais ?? '')) continue;
      let comp: CompLiga | null = null;
      for (const t of temporadas) { const x = t.comps.find((y) => y.id === R.id); if (x instanceof CompLiga) { comp = x; break; } }
      if (!comp || !comp.jogos.some((j) => j.r)) continue;
      const tab = comp.classificacaoActual(), lider = tab[0].clube, ant = this.lideres.get(R.id), chave = `${R.id}@${comp.jogos[0]?.diaAbs ?? 0}`;
      const jornadas = Math.max(0, ...comp.jogos.filter((j) => j.r).map((j) => j.ronda));
      if (comp.terminada() && !this.campeoes.has(chave)) {
        this.campeoes.add(chave);
        this.add(dia, 'noticia', { cat: 'liga_estrangeira', titulo: `Campeão: ${R.nome}`, texto: `${w.clubes[lider].nome} é campeão da ${R.nome} (${tab[0].pts} pontos, ${tab[0].pts - (tab[1]?.pts ?? 0)} de vantagem).`, ligacao: { ecra: 'classificacao', comp: R.id }, ambito: 'int' });
      } else if (!comp.terminada() && ant !== undefined && ant !== lider && jornadas >= IA.lideranca_jornada) {
        this.add(dia, 'noticia', { cat: 'liga_estrangeira', titulo: `Novo líder: ${R.nome}`, texto: `${w.clubes[lider].nome} passa para o 1.º lugar da ${R.nome} (${tab[0].pts} pontos, à frente do ${w.clubes[tab[1]?.clube ?? lider].nome} com ${tab[1]?.pts ?? 0}) à ${jornadas}.ª jornada.`, ligacao: { ecra: 'classificacao', comp: R.id }, ambito: 'int' });
      }
      this.lideres.set(R.id, lider);
      const daSemana = feitos.filter((j) => j.comp === R.id);
      if (daSemana.length) for (const x of destaquesJogos(w, daSemana, R.nome)) if (x.cat === 'surpresa' || x.cat === 'hat_trick') surpresas.push(x);
    }
    for (const x of surpresas.slice(0, IA.surpresas_top7)) this.add(dia, 'destaque', { ...x, ambito: 'int' });
    const S = w.selecoes;
    if (S) {
      const jogos = S.comps.flatMap((cp) => [...cp.grupos.flatMap((g) => g.jogos), ...cp.ko.flatMap((k) => k.jogos), ...cp.soltos].map((j) => ({ j, cp })))
        .filter(({ j }) => j.gc !== undefined && j.dia >= segunda && j.dia <= dia);
      if (jogos.length) {
        const f = (e: string) => S.forca.get(e) ?? 0, nm = (e: string) => S.nomes.get(e) ?? e;
        jogos.sort((a, b) => f(b.j.casa) + f(b.j.fora) - f(a.j.casa) - f(a.j.fora) || a.j.dia - b.j.dia);
        const txt = jogos.slice(0, IA.selecoes_resultados).map(({ j, cp }) => `${nm(j.casa)} ${j.gc}–${j.gf} ${nm(j.fora)}${j.pen ? ` (${nm(j.pen)} nos penáltis)` : ''} [${cp.nome}]`).join(' · ');
        this.add(dia, 'noticia', { cat: 'selecoes', titulo: 'Jogos das selecções', texto: `${txt}${jogos.length > IA.selecoes_resultados ? ` (e mais ${jogos.length - IA.selecoes_resultados})` : ''}.`, ligacao: null, ambito: 'int' });
      }
      const ns = S.noticias.filter((n) => n.dia >= segunda && n.dia <= dia).sort((a, b) => (S.forca.get(b.codigo) ?? 0) - (S.forca.get(a.codigo) ?? 0) || a.dia - b.dia).slice(0, IA.selecoes_noticias);
      for (const n of ns) this.add(dia, 'noticia', { cat: 'selecoes', titulo: `Selecções: ${S.nomes.get(n.codigo) ?? n.codigo}`, texto: n.texto, ligacao: null, ambito: 'int' });
    }
    // --- Mercado: transferências do top 7 (fora da minha liga, já no relatório) e posição no top 50 mundial da janela.
    const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
    const regs = (w.mercado?.registo ?? []).filter((r) => r.dia >= segunda && r.dia <= dia && r.tipo !== 'pre_contrato' && r.tipo !== 'emprestimo' && r.fee >= IA.mercado_fee_min
      && !clubes.has(r.para) && !(r.de >= 0 && clubes.has(r.de)) && (top7(r.para) || top7(r.de))).sort((a, b) => b.fee - a.fee).slice(0, IA.mercado_max);
    const tops = new Map<string, ReturnType<typeof topJanela>['top']>();
    for (const r of regs) {
      const jan = janelaDe(r.dia)?.chave, top = jan ? (tops.get(jan) ?? (tops.set(jan, topJanela(w, jan).top), tops.get(jan)!)) : [];
      const pos = top.indexOf(r) + 1;
      this.add(dia, 'noticia', { cat: 'mercado', titulo: 'Mercado internacional', texto: `${st.nomes[r.jogador]}: ${r.de >= 0 ? w.clubes[r.de].nome : 'livre'} → ${w.clubes[r.para].nome}, ${M(r.fee)}${pos ? ` (n.º ${pos} do top 50 mundial da janela)` : ''}.`, ligacao: { ecra: 'jogador', id: st.ids[r.jogador] }, ambito: 'merc' });
    }
    const emCurso = (w.mercado?.negocios ?? []).filter((n) => !this.rumores.has(n.id) && n.estado !== 'concluido' && n.estado !== 'falhou' && n.tipo !== 'pre_contrato'
      && top7(n.comprador) && !clubes.has(n.comprador) && st.ovrNat(n.jogador) >= IA.rumor_ovr).sort((a, b) => st.ovrNat(b.jogador) - st.ovrNat(a.jogador) || a.id - b.id).slice(0, IA.rumores_internacionais);
    for (const n of emCurso) {
      this.rumores.add(n.id);
      this.add(dia, 'rumor', { cat: 'rumor', titulo: 'Rumor internacional', texto: `O ${w.clubes[n.comprador].nome} estará interessado em ${st.nomes[n.jogador]}${n.vendedor >= 0 ? ` (${w.clubes[n.vendedor].nome})` : ''}. Nada confirmado.`, ligacao: { ecra: 'jogador', id: st.ids[n.jogador] }, ambito: 'merc' });
    }
  }

  ultimoId(): number { return this.seq; }
}
