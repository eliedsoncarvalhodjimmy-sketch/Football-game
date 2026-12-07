// Imprensa no jogo (Prompt 16, Bloco C; DECISIONS 271). Feed de notícias e rumores, relatório semanal e destaques da
// jornada, todos a partir do que o motor guardou: resultados (com marcadores e expulsos), tabelas, registo de
// transferências, negócios em curso (rumores, marcados como tal), lesões, eventos dos clubes e da direcção.
// Não inventa factos. O tom sobre o clube do utilizador depende da forma, da posição e do objectivo (Prompt 5, secção 3).
// Corre uma vez por semana, só com clube do utilizador; o custo é proporcional aos jogos da semana.
import { IMPRENSA_FEED as K, POSICAO_OBJECTIVO } from '../config/imprensaFeed.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { saoRivais } from '../match/rapido.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';

export type Ligacao =
  | { ecra: 'jogador'; id: string } | { ecra: 'clube'; id: string } | { ecra: 'classificacao'; comp: string }
  | { ecra: 'mercado' } | { ecra: 'resultados'; comp: string; ronda: number };
export type CatItem = 'equipa' | 'jogador' | 'surpresa' | 'titulo' | 'descida' | 'europa' | 'crise' | 'presidente' | 'mercado' | 'lesao' | 'meu_clube'
  | 'goleada' | 'hat_trick' | 'expulsao' | 'derbi' | 'despedido' | 'decisivo' | 'recorde' | 'rumor';
export interface ItemImprensa { id: number; dia: number; tipo: 'noticia' | 'rumor' | 'destaque'; cat: CatItem; titulo: string; texto: string; ligacao: Ligacao | null }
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
  for (const j of jogos) {
    if (!j.r) continue;
    const margem = Math.abs(j.r.gc - j.r.gf), [v, p] = vencedor(j);
    if (margem >= K.goleada_margem) out.push({ cat: 'goleada', titulo: 'Goleada', texto: `${placar(w, j)} (${compNome}).`, ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (margem >= K.goleada_margem && anteriores.length && margem > maxAnt) out.push({ cat: 'recorde', titulo: 'Recorde da época', texto: `${placar(w, j)} é a maior vitória da época na ${compNome} (${margem} golos de diferença).`, ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (st && j.ev) for (const k of [0, 1] as const) {
      const conta = new Map<number, number>();
      for (const x of j.ev.m[k]) conta.set(x, (conta.get(x) ?? 0) + 1);
      for (const [x, n] of conta) if (n >= K.hat_trick) out.push({ cat: 'hat_trick', titulo: n >= 4 ? `${n} golos` : 'Hat-trick', texto: `${st.nomes[x]} marca ${n} golos no ${placar(w, j)}.`, ligacao: jog(x) });
      for (const x of j.ev.v[k]) out.push({ cat: 'expulsao', titulo: 'Expulsão', texto: `${st.nomes[x]} (${w.clubes[k ? j.fora : j.casa].nome}) é expulso no ${placar(w, j)}.`, ligacao: jog(x) });
    }
    if (saoRivais(w, j.casa, j.fora)) out.push({ cat: 'derbi', titulo: 'Derbi', texto: `${placar(w, j)}${v >= 0 ? `: o ${w.clubes[v].nome} fica com o derbi.` : ': o derbi acaba empatado.'}`, ligacao: { ecra: 'clube', id: w.clubes[j.casa].id } });
    if (v >= 0 && w.reputacao[p] - w.reputacao[v] >= K.surpresa_reputacao) out.push({ cat: 'surpresa', titulo: 'Surpresa', texto: `O ${w.clubes[v].nome} vence o ${w.clubes[p].nome}: ${placar(w, j)}.`, ligacao: { ecra: 'clube', id: w.clubes[v].id } });
    if (st && j.decisivo && v >= 0 && j.ev && !j.r.pen && margem === 1) {
      const k = v === j.casa ? 0 : 1, ms = j.ev.m[k];
      if (ms.length) out.push({ cat: 'decisivo', titulo: 'Golo decisivo', texto: `${st.nomes[ms[ms.length - 1]]} marca no ${placar(w, j)} e põe o ${w.clubes[v].nome} na ronda seguinte.`, ligacao: jog(ms[ms.length - 1]) });
    }
  }
  // Treinadores despedidos nos dias destes jogos (clubes da competição).
  if (dias && clubes) for (const e of w.economia?.eventos ?? []) if (e.tipo === 'treinador_despedido' && e.dia >= dias[0] && e.dia <= dias[1] && clubes.has(e.clube))
    out.push({ cat: 'despedido', titulo: 'Treinador despedido', texto: `${w.clubes[e.clube].nome}: ${e.texto.split(':')[0]}.`, ligacao: { ecra: 'clube', id: w.clubes[e.clube].id } });
  return out;
}

export class Imprensa {
  itens: ItemImprensa[] = [];
  relatorios: Relatorio[] = [];
  private seq = 0;
  private lesoes = new Set<number>();
  private rumores = new Set<number>();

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
  tom(c: number, comp: CompLiga): { tom: Tom; pontos: number; texto: string } {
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
    const texto = tom === 'elogio' ? `A imprensa elogia o ${nome}: ${forma}, ${lugar}.`
      : tom === 'pressao' ? `Pressão sobre o ${nome}${tr ? ` e sobre ${tr}` : ''}: ${forma}, ${lugar}. Pede-se uma reacção já.`
        : tom === 'critica' ? `A imprensa critica o ${nome}: ${forma}, ${lugar}, abaixo do esperado.`
          : jogos.length ? `O ${nome} segue dentro do esperado: ${forma}, ${lugar}.` : `A época do ${nome} ainda não começou (${lugar}).`;
    return { tom, pontos: Math.round(s * 10) / 10, texto };
  }

  private add(dia: number, tipo: ItemImprensa['tipo'], x: Omit<ItemImprensa, 'id' | 'dia' | 'tipo'>) {
    this.itens.push({ id: ++this.seq, dia, tipo, ...x });
  }

  /** Fim da semana: relatório, notícias, destaques da liga do utilizador e rumores. */
  semana(segunda: number, jogados: JogoR[], temporadas: Iterable<Temporada>) {
    const w = this.w, c = w.motor?.clubeUtilizador ?? -1, st = w.jogadores;
    if (c < 0 || !st) return;
    const L = this.ligaDe(c, temporadas);
    if (!L) return;
    const { comp } = L, clubes = new Set(comp.clubes), dia = segunda + 6, dias: [number, number] = [segunda, dia];
    const daLiga = jogados.filter((j) => j.comp === comp.id && j.r);
    const comecou = comp.jogos.some((j) => j.r), pausa = !daLiga.length && comecou && !comp.terminada();
    const foraEpoca = !daLiga.length && !pausa;
    const crises: Relatorio['itens'] = [];
    const itens: Relatorio['itens'] = [];
    const clubeL = (k: number) => ({ ecra: 'clube' as const, id: w.clubes[k].id });
    if (!foraEpoca) {
      // Equipa da semana: a maior vitória (com bónus por ganhar a quem tem mais reputação).
      let best: JogoR | null = null, bs = -Infinity;
      for (const j of daLiga) { const [v, p] = vencedor(j); if (v < 0) continue; const s = Math.abs(j.r!.gc - j.r!.gf) + Math.max(0, w.reputacao[p] - w.reputacao[v]) / 10; if (s > bs) { bs = s; best = j; } }
      if (best) { const [v] = vencedor(best); itens.push({ cat: 'equipa', titulo: 'Equipa da semana', texto: `${w.clubes[v].nome}: ${placar(w, best)}.`, ligacao: clubeL(v) }); }
      // Jogador da semana: mais golos na jornada (pelo menos 2).
      const golos = new Map<number, number>();
      for (const j of daLiga) if (j.ev) for (const x of [...j.ev.m[0], ...j.ev.m[1]]) golos.set(x, (golos.get(x) ?? 0) + 1);
      const top = [...golos].sort((a, b) => b[1] - a[1] || w.reputacao[st.clube[a[0]]] - w.reputacao[st.clube[b[0]]] || a[0] - b[0])[0];
      if (top && top[1] >= 2) itens.push({ cat: 'jogador', titulo: 'Jogador da semana', texto: `${st.nomes[top[0]]} (${w.clubes[st.clube[top[0]]]?.nome ?? '—'}) marca ${top[1]} golos na jornada.`, ligacao: { ecra: 'jogador', id: st.ids[top[0]] } });
      for (const x of destaquesJogos(w, daLiga, comp.nome).filter((x) => x.cat === 'surpresa').slice(0, 1)) itens.push(x);
      // Luta pelo título, Europa e descida.
      const tab = comp.classificacaoActual();
      if (tab.length >= 2 && tab[0].pj >= 3) {
        const d = tab[0].pts - tab[1].pts;
        itens.push({ cat: 'titulo', titulo: 'Luta pelo título', texto: d === 0 ? `${w.clubes[tab[0].clube].nome} e ${w.clubes[tab[1].clube].nome} empatados em pontos no topo.` : d <= K.titulo_diferenca ? `${w.clubes[tab[0].clube].nome} e ${w.clubes[tab[1].clube].nome} separados por ${d} ponto${d === 1 ? '' : 's'}.` : `${w.clubes[tab[0].clube].nome} lidera com ${d} pontos de vantagem.`, ligacao: { ecra: 'classificacao', comp: comp.id } });
        const desc = w.ligas[w.liga[c]].regras.descidas?.directas ?? 0;
        if (desc > 0 && tab.length > desc) {
          const ult = tab[tab.length - desc], salvo = tab[tab.length - desc - 1];
          itens.push({ cat: 'descida', titulo: 'Manutenção', texto: `${w.clubes[ult.clube].nome} está na zona de descida, a ${salvo.pts - ult.pts} ponto${salvo.pts - ult.pts === 1 ? '' : 's'} do ${w.clubes[salvo.clube].nome}.`, ligacao: { ecra: 'classificacao', comp: comp.id } });
        }
      }
      // Crises: treinador em risco (derrotas recentes).
      for (const k of comp.clubes) {
        const js = comp.jogos.filter((j) => j.r && (j.casa === k || j.fora === k)).slice(-5);
        const derrotas = js.filter((j) => { const [v] = vencedor(j); return v >= 0 && v !== k; }).length;
        if (js.length >= 5 && derrotas >= K.risco_derrotas && daLiga.some((j) => (j.casa === k || j.fora === k) && vencedor(j)[1] === k)) {
          const tr = w.motor?.treinadores[k]?.nome;
          crises.push({ cat: 'crise', titulo: 'Treinador em risco', texto: `${derrotas} derrotas nos últimos 5 jogos: ${tr ? `${tr} está` : 'o treinador está'} em risco no ${w.clubes[k].nome}.`, ligacao: clubeL(k) });
        }
      }
    }
    crises.sort((a, b) => Number(b.texto[0]) - Number(a.texto[0]));
    itens.push(...crises.slice(0, K.crises_max));
    // Presidente e direcção (eventos da semana nos clubes da liga).
    for (const k of clubes) for (const r of w.economia?.direccao.historico.get(k) ?? []) if (r.dia >= segunda && r.dia <= dia)
      itens.push({ cat: 'presidente', titulo: 'Direcção', texto: `${w.clubes[k].nome}: ${r.texto}.`, ligacao: clubeL(k) });
    // Mercado: transferências da semana na liga, ou grandes no mundo.
    const regs = (w.mercado?.registo ?? []).filter((r) => r.dia >= segunda && r.dia <= dia && (clubes.has(r.para) || clubes.has(r.de) || r.fee >= K.transferencia_minima)).sort((a, b) => b.fee - a.fee).slice(0, 3);
    const M = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M€` : x > 0 ? `${Math.round(x / 1e3)} mil €` : 'a custo zero');
    for (const r of regs) itens.push({ cat: 'mercado', titulo: 'Mercado', texto: `${st.nomes[r.jogador]} troca o ${r.de >= 0 ? w.clubes[r.de].nome : 'estatuto de livre'} pelo ${w.clubes[r.para].nome} (${M(r.fee)}).`, ligacao: { ecra: 'jogador', id: st.ids[r.jogador] } });
    // Lesões graves (novas) nos clubes da liga: as mais importantes.
    for (const j of this.lesoes) if (st.lesaoDias[j] === 0) this.lesoes.delete(j);
    const novas: number[] = [];
    for (const k of clubes) for (const j of w.plantel[k] ?? []) if (st.clube[j] === k && st.lesaoDias[j] >= K.lesao_grave_dias && !this.lesoes.has(j)) { this.lesoes.add(j); novas.push(j); }
    novas.sort((a, b) => (st.clube[b] === c ? 1 : 0) - (st.clube[a] === c ? 1 : 0) || st.ovrNat(b) - st.ovrNat(a) || a - b);
    for (const j of novas.slice(0, 2)) itens.push({ cat: 'lesao', titulo: 'Lesão grave', texto: `${st.nomes[j]} (${w.clubes[st.clube[j]].nome}) fica de fora cerca de ${Math.round(st.lesaoDias[j] / 7)} semanas.`, ligacao: { ecra: 'jogador', id: st.ids[j] } });
    // Como a imprensa avalia o meu clube.
    const tm = this.tom(c, comp);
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
      this.add(dia, 'rumor', { cat: 'rumor', titulo: meu ? 'Rumor: interesse num jogador teu' : 'Rumor', texto: `Rumor: o ${w.clubes[n.comprador].nome} estará interessado em ${st.nomes[n.jogador]}${n.vendedor >= 0 ? ` (${w.clubes[n.vendedor].nome})` : ' (livre)'}. Nada confirmado.`, ligacao: { ecra: 'jogador', id: st.ids[n.jogador] } });
    }
    if (this.itens.length > K.guardar_itens) this.itens.splice(0, this.itens.length - K.guardar_itens);
  }

  ultimoId(): number { return this.seq; }
}
