// Pré-temporada do clube do utilizador: no início de Julho o treinador propõe os amigáveis (adversários, datas, casa,
// fora ou digressão, cada um com a razão); o utilizador ajusta e aprova (comando `planoPretemporada`). Sem aprovação, o
// plano do treinador é adoptado quando chega o 1.º amigável. Os amigáveis dão minutos, entrosamento, receitas e uma
// parcela de condição no início da época; no fim, o treinador avalia os jovens e os reforços. Determinístico (semente).
import { PRETEMPORADA as P } from '../config/pretemporada.ts';
import { modelo } from '../engine/calendar/scheduler.ts';
import { Rng } from '../core/rng.ts';
import { prepararLado, golosRapido } from '../match/rapido.ts';
import { factorAdaptabilidade } from '../match/efeitos.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';

export type LocalAmigavel = 'casa' | 'fora' | 'neutro';
export interface Amigavel {
  /** Índice do adversário. */
  adv: number;
  dia: number;
  local: LocalAmigavel;
  /** Razão do treinador (vazia nos jogos acrescentados pelo utilizador). */
  razao: string;
  resultado?: { gm: number; gs: number };
}
export interface Avaliacao { j: number; nota: number; jogos: number; tipo: 'jovem' | 'reforco' | 'plantel'; conselho: 'promover' | 'emprestar' | 'manter' | null }
export interface PlanoPre {
  ano: number;
  /** Dia em que a reunião abriu. */
  aberto: number;
  estado: 'proposta' | 'aprovado' | 'automatico';
  amigaveis: Amigavel[];
  /** A proposta original do treinador (para "repor"). */
  proposta: Amigavel[];
  /** Plantel quando a reunião abriu (quem chega depois é reforço). */
  plantelInicial: number[];
  /** Soma das notas e jogos de cada participante. */
  notas: Map<number, { s: number; n: number }>;
  receitas: number;
  relatorio: Avaliacao[] | null;
}
export interface PedidoAmigavel { adversario: string; dia: number; local: LocalAmigavel }

export class PreTemporada {
  planos = new Map<number, PlanoPre>();

  constructor(public w: World, public c: number) {}

  /** Jovens dos Sub-21/Sub-18 chamados à pré-temporada (18/12/2026): os de maior potencial, 10 a 12. */
  convocados(dia: number): number[] {
    const st = this.w.jogadores!, J = P.jovens;
    const n = Math.max(J.minimo, Math.min(J.maximo, J.alvo_plantel - this.plantel().length));
    return (this.w.academia?.jovens(this.c) ?? []).filter((j) => st.clube[j] === this.c && st.indisponivelAte[j] <= dia).sort((x, y) => st.pot[y] - st.pot[x] || x - y).slice(0, n);
  }

  plantel(): number[] {
    const st = this.w.jogadores!;
    return (this.w.plantel[this.c] ?? []).filter((j) => st.clube[j] === this.c);
  }

  /** Semana local (0 = semana de 1 de Julho) da 1.ª jornada; os amigáveis jogam-se antes dela. */
  static semanaInicio(): number { return modelo('ago_mai').primeira_semana; }

  /** Dias em que o clube joga oficialmente nesta época (até à 1.ª jornada). */
  private diasOficiais(t: Temporada): number[] {
    const out: number[] = [];
    for (let s = 0; s <= PreTemporada.semanaInicio(); s++) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) {
      if (j.casa === this.c || j.fora === this.c) out.push(j.diaAbs ?? t.base + j.semana * 7 + j.dia);
    }
    return out;
  }

  /** Datas possíveis para amigáveis (quartas e sábados das semanas de pré-temporada, longe de jogos oficiais). */
  datas(t: Temporada, desde = -Infinity): number[] {
    const of = this.diasOficiais(t), out: number[] = [];
    for (let s = P.primeira_semana_amigaveis; s < PreTemporada.semanaInicio(); s++) for (const d of P.dias_semana) {
      const dia = t.base + 7 * s + d;
      if (dia >= desde && !of.some((x) => Math.abs(x - dia) < P.folga_oficial)) out.push(dia);
    }
    return out;
  }

  /** Adversários sugeridos (por grupo), para a proposta e para o utilizador trocar. */
  candidatos(): { casa: number[]; medida: number[]; forte: number[]; digressao: number[] } {
    const w = this.w, c = this.c, rep = w.reputacao[c], pais = w.clubes[c].pais;
    const ok = (k: number) => k !== c && (w.plantel[k]?.length ?? 0) >= 14 && !!w.motor?.treinadores[k];
    const todos = w.clubes.map((_, k) => k).filter(ok);
    const A = P.adversarios;
    const rng = Rng.de(w.semente, 'pretemporada-adv', w.clubes[c].id, this.anoActual);
    const escolher = (l: number[], n = A.candidatos) => rng.shuffle([...l]).slice(0, n).sort((a, b) => w.reputacao[b] - w.reputacao[a]);
    const casa = escolher(todos.filter((k) => w.clubes[k].pais === pais && w.reputacao[k] >= rep * A.casa[0] && w.reputacao[k] <= rep * A.casa[1]));
    const medida = escolher(todos.filter((k) => Math.abs(w.reputacao[k] - rep) <= A.medida && w.clubes[k].pais !== pais));
    const forte = escolher(todos.filter((k) => w.reputacao[k] - rep >= A.forte[0] && w.reputacao[k] - rep <= A.forte[1]));
    const digressao = rep >= P.digressao.reputacao_minima ? escolher(todos.filter((k) => w.clubes[k].pais !== pais && w.reputacao[k] >= rep - A.medida)) : [];
    return { casa, medida, forte: forte.length ? forte : escolher([...todos].sort((a, b) => w.reputacao[b] - w.reputacao[a]).slice(0, 12)), digressao };
  }
  private anoActual = 0;

  /** Abre a reunião da época `t` (uma vez por época): a proposta do treinador. */
  abrir(t: Temporada, dia: number) {
    if (this.planos.has(t.ano) || !this.w.motor || !this.w.jogadores) return;
    this.anoActual = t.ano;
    const w = this.w, rep = w.reputacao[this.c];
    const cand = this.candidatos();
    const n = P.proposta.base + P.proposta.reputacao_mais_um.filter((r) => rep >= r).length;
    const nome = (k: number) => w.clubes[k].nome;
    const jogos: Omit<Amigavel, 'dia'>[] = [];
    const usados = new Set<number>();
    const tirar = (l: number[]) => { const k = l.find((x) => !usados.has(x)); if (k !== undefined) usados.add(k); return k; };
    const tour = cand.digressao.length >= P.digressao.jogos;
    // Ordem de dificuldade: da casa (rodar o plantel e os jovens), à medida, digressão (se a reputação der), forte (teste final).
    for (let i = 0; i < 2; i++) { const k = tirar(cand.casa); if (k !== undefined) jogos.push({ adv: k, local: 'casa', razao: i === 0 ? `Começar devagar, em casa, com o ${nome(k)}: dá minutos a todos e aos jovens da academia.` : `Outro jogo em casa com o ${nome(k)}: os sócios vêem o plantel e a bilheteira ajuda.` }); }
    const nMedida = n - jogos.length - (tour ? P.digressao.jogos : 0) - 1;
    for (let i = 0; i < nMedida; i++) { const k = tirar(cand.medida) ?? tirar(cand.casa); if (k !== undefined) jogos.push({ adv: k, local: i % 2 ? 'casa' : 'fora', razao: `O ${nome(k)} é do nosso nível: bom teste para as rotinas tácticas.` }); }
    if (tour) for (let i = 0; i < P.digressao.jogos; i++) { const k = tirar(cand.digressao); if (k !== undefined) jogos.push({ adv: k, local: 'neutro', razao: `Digressão com o ${nome(k)}: cachet alto e montra para a marca, mas viagens que cansam.` }); }
    { const k = tirar(cand.forte) ?? tirar(cand.medida); if (k !== undefined) jogos.push({ adv: k, local: rep >= 60 ? 'casa' : 'fora', razao: `Fechar com o ${nome(k)}, mais forte do que nós: o teste final antes da 1.ª jornada.` }); }
    const datas = this.datas(t);
    const m = Math.min(jogos.length, datas.length);
    const am: Amigavel[] = [];
    for (let i = 0; i < m; i++) am.push({ ...jogos[i], dia: datas[m === 1 ? datas.length - 1 : Math.round((i * (datas.length - 1)) / (m - 1))] });
    this.planos.set(t.ano, { ano: t.ano, aberto: dia, estado: 'proposta', amigaveis: am.map((a) => ({ ...a })), proposta: am, plantelInicial: this.plantel(), notas: new Map(), receitas: 0, relatorio: null });
  }

  plano(ano: number): PlanoPre | undefined { return this.planos.get(ano); }

  /** Comando do utilizador: substitui os amigáveis ainda por jogar. Lança erro se não for válido. */
  aprovar(t: Temporada, pedidos: PedidoAmigavel[], hoje: number) {
    const p = this.planos.get(t.ano);
    if (!p) throw new Error('A reunião de pré-temporada ainda não abriu.');
    const jogados = p.amigaveis.filter((a) => a.resultado);
    if (jogados.length + pedidos.length > P.maximo) throw new Error(`No máximo ${P.maximo} amigáveis.`);
    const livres = new Set(this.datas(t, hoje));
    const novos: Amigavel[] = [];
    const usados = new Set(jogados.map((a) => a.dia));
    for (const q of pedidos) {
      const adv = this.w.idx(q.adversario);
      if (adv === undefined || adv < 0 || adv === this.c) throw new Error('Adversário inválido.');
      if (!livres.has(q.dia) || usados.has(q.dia)) throw new Error('Data inválida para um amigável.');
      if (!['casa', 'fora', 'neutro'].includes(q.local)) throw new Error('Local inválido.');
      usados.add(q.dia);
      const prop = p.proposta.find((a) => a.adv === adv);
      novos.push({ adv, dia: q.dia, local: q.local, razao: prop?.razao ?? '' });
    }
    p.amigaveis = [...jogados, ...novos.sort((a, b) => a.dia - b.dia)];
    p.estado = 'aprovado';
  }

  /** Joga os amigáveis desta semana que ainda faltem (chamado pelo simulador no fecho da semana, antes da economia). */
  semana(segunda: number, t: Temporada | undefined) { this.jogarAte(segunda, segunda + 6, t); }

  /** Joga os amigáveis por jogar de `desde` a `ate` (o simulador chama-o no fim de cada dia: o amigável joga-se no seu dia
   *  e aparece no calendário com o resultado; 15/12/2026). */
  jogarAte(desde: number, ate: number, t: Temporada | undefined) {
    if (!t) return;
    const p = this.planos.get(t.ano);
    if (!p) return;
    const desta = p.amigaveis.filter((a) => !a.resultado && a.dia >= desde && a.dia <= ate);
    if (!desta.length) return;
    if (p.estado === 'proposta') { p.estado = 'automatico'; this.w.gabinete?.publicar({ dia: desde, autor: 'treinador', tipo: 'pretemporada', titulo: 'Pré-temporada: segui o meu plano', linhas: ['Presidente, como não houve resposta, a pré-temporada segue o plano que propus.'] }); }
    for (const a of desta) this.jogar(p, a);
    if (p.amigaveis.every((a) => a.resultado)) { p.relatorio = this.avaliar(p, desde); this.w.gabinete?.publicar({ dia: desde, autor: 'treinador', tipo: 'pretemporada', titulo: 'Balanço da pré-temporada', linhas: ['Já tenho a avaliação dos amigáveis: está na reunião de pré-temporada.'] }); }
  }

  private jogar(p: PlanoPre, a: Amigavel) {
    const w = this.w, st = w.jogadores!, c = this.c, e = w.economia;
    const rng = Rng.de(w.semente, 'amigavel', w.clubes[c].id, a.dia, w.clubes[a.adv].id);
    const pl = this.plantel();
    const nosso = prepararLado(w, c, a.dia, rng, pl, false), deles = prepararLado(w, a.adv, a.dia, rng);
    const emCasa = a.local !== 'fora';
    const g = emCasa ? golosRapido(w, nosso, deles, a.local === 'neutro', rng) : golosRapido(w, deles, nosso, false, rng);
    const gm = emCasa ? g.gc : g.gf, gs = emCasa ? g.gf : g.gc;
    a.resultado = { gm, gs };
    // Participantes (18/12/2026): o onze na 1.ª parte; na 2.ª, quem jogou menos até aqui entre o resto do plantel e os
    // jovens chamados, para o treinador testar todos.
    const onze = nosso.escolha.onze.jogadores;
    const disp = (j: number) => st.indisponivelAte[j] <= a.dia;
    const jogos = (j: number) => p.notas.get(j)?.n ?? 0;
    const resto = [...pl, ...this.convocados(a.dia)].filter((j) => disp(j) && !onze.includes(j));
    const segunda = resto.sort((x, y) => jogos(x) - jogos(y) || st.ovrNat(y) - st.ovrNat(x) || x - y).slice(0, 11);
    const res = Math.sign(gm - gs);
    // Nota relativa à equipa de cada parte: o jovem da 2.ª parte compara-se com quem jogou com ele.
    const mediaDe = (l: number[]) => (l.length ? l.reduce((s, j) => s + st.ovrNat(j), 0) / l.length : 0);
    const m1 = mediaDe(onze), m2 = mediaDe(segunda);
    for (const j of [...onze, ...segunda]) {
      const media = onze.includes(j) ? m1 : m2;
      st.minMes[j] += P.minutos;
      st.entrosamento[j] = Math.min(100, st.entrosamento[j] + Math.round(P.entrosamento_por_jogo * factorAdaptabilidade(st.oculto(j, 'adp'))));
      const nota = Math.max(4, Math.min(9.5, 6.6 + 0.3 * res + (st.ovrNat(j) - media) / 12 + rng.normal(0, 0.45)));
      const x = p.notas.get(j) ?? { s: 0, n: 0 };
      x.s += nota; x.n++;
      p.notas.set(j, x);
    }
    // Receitas: bilheteira em casa (uma fracção da de um jogo de liga); fora e em digressão, cachet pela reputação.
    if (e) {
      const R = P.receitas;
      const rot = `Amigável: ${w.clubes[c].nome} – ${w.clubes[a.adv].nome}`;
      if (a.local === 'casa') { const v = Math.round(e.receitaJogo(c, a.adv, 'liga') * R.bilheteira_casa); e.clubes.lancar(c, 'bilheteira', v, rot); p.receitas += v; }
      else { const v = Math.round((R.cachet_base + R.cachet_por_ponto * Math.max(0, w.reputacao[c] - 20)) * (a.local === 'neutro' ? R.mult_digressao : 1)); e.clubes.lancar(c, 'outras', v, rot); p.receitas += v; }
    }
  }

  private avaliar(p: PlanoPre, dia: number): Avaliacao[] {
    const st = this.w.jogadores!, A = P.avaliacao, ac = this.w.academia;
    const ini = new Set(p.plantelInicial);
    const out: Avaliacao[] = [];
    for (const [j, x] of p.notas) {
      if (st.clube[j] !== this.c) continue;
      const nota = Math.round((x.s / x.n) * 10) / 10;
      const naAcademia = !!ac && ac.escalao[j] !== 0;
      const jovem = naAcademia || st.idade(j, dia) <= A.idade_jovem;
      const tipo: Avaliacao['tipo'] = jovem ? 'jovem' : ini.has(j) ? 'plantel' : 'reforco';
      const conselho: Avaliacao['conselho'] = tipo !== 'jovem' ? null : nota >= A.promover && naAcademia ? 'promover' : nota < A.emprestar ? 'emprestar' : 'manter';
      out.push({ j, nota, jogos: x.n, tipo, conselho });
    }
    return out.sort((a, b) => b.nota - a.nota || a.j - b.j);
  }

  /** Época em curso (ligada pelo simulador em cada semana). */
  t: Temporada | undefined;

  /** Chamado pelo simulador depois de cada semana (e ao começar a carreira): liga a época e abre a reunião da nova. */
  preparar(segunda: number, t: Temporada | undefined) {
    this.t = t;
    if (t && segunda <= t.base) this.abrir(t, segunda);
  }

  /** Parcela de condição/rotinas no início da época (fracção da força), só para o clube do utilizador. */
  parcela(c: number, dia: number): number {
    const t = this.t;
    if (c !== this.c || !t) return 0;
    const p = this.planos.get(t.ano);
    if (!p) return 0;
    const E = P.efeito;
    const jogados = p.amigaveis.filter((a) => a.resultado);
    const n = jogados.length;
    const inicio = t.base + 7 * PreTemporada.semanaInicio();
    const f = dia < inicio ? 0 : Math.max(0, 1 - (dia - inicio) / (7 * E.semanas_efeito));
    if (!f) return 0;
    const v = (n - E.referencia) * E.por_jogo - Math.max(0, n - E.sem_fadiga) * E.fadiga_por_jogo - (jogados.some((a) => a.local === 'neutro') ? E.fadiga_digressao : 0);
    return Math.max(-E.limite, Math.min(E.limite, v)) * f;
  }
}
