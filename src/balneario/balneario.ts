// Balneário do clube do utilizador (18/12/2026): queixas por falta de utilização (pedem minutos, empréstimo ou venda),
// o capitão (visível no plantel e nos jogos; pede folga e bónus) e a folga dada pelo treinador. As respostas do
// presidente são comandos (entram na gravação); sem resposta no prazo, o pedido conta como ignorado. Tudo pode gerar
// conflito: descontentamento e moral dos jogadores, satisfação do capitão, conflito com o treinador.
import { QUEIXAS as Q, CAPITAO as K, FOLGA as F, BONUS as B, satisfacaoBonus } from '../config/balneario.ts';
import { ESTATUTOS } from '../config/contratosJogador.ts';
import { IDX, N_ATR } from '../config/atributos.ts';
import { Rng } from '../core/rng.ts';
import { RECUPERACAO } from '../config/cargaFisica.ts';
import { fadigaActual, condicaoActual, consolidar, fraccaoRecuperacao } from '../match/carga.ts';
import { vencedor, type JogoR } from '../engine/competitions/base.ts';
import { minutosEsperados } from '../mercado/decisaoJogador.ts';
import { orientar } from './orientacoes.ts';
import { conversa, quedaMoral, subidaDescontente } from '../staff/balneario.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';

export type TipoPedido = 'minutos' | 'emprestimo' | 'venda' | 'folga' | 'bonus';
export type EstadoPedido = 'aberto' | 'respondido' | 'expirado';

export interface JogoBonus { casa: number; fora: number; comp: string; ronda: number; dia: number; nome: string }

export interface PedidoBalneario {
  id: number;
  dia: number;
  tipo: TipoPedido;
  /** Jogador que pede (o capitão na folga e no bónus). */
  j: number;
  estado: EstadoPedido;
  /** Resposta dada (ou 'ignorar' ao expirar) e a mensagem do gabinete. */
  resposta?: string;
  msg?: number;
  prazo: number;
  /** Bónus: o jogo, as expectativas por titular e reserva, o máximo total, o nº de reservas e a proposta. */
  jogo?: JogoBonus;
  ex?: number; ey?: number; maximo?: number; reservas?: number;
  x?: number; y?: number; satisfacao?: number; pago?: boolean;
}

/** Opções de resposta de cada tipo de pedido. */
export const OPCOES: Record<TipoPedido, { id: string; rotulo: string }[]> = {
  minutos: [{ id: 'prometer', rotulo: 'Prometer mais minutos' }, { id: 'paciencia', rotulo: 'Pedir paciência' }, { id: 'ignorar', rotulo: 'Ignorar' }],
  emprestimo: [{ id: 'aceitar', rotulo: 'Aceitar: procurar empréstimo' }, { id: 'recusar', rotulo: 'Recusar' }],
  venda: [{ id: 'aceitar', rotulo: 'Aceitar: pôr à venda' }, { id: 'recusar', rotulo: 'Recusar' }],
  folga: [{ id: 'conceder', rotulo: 'Dar folga' }, { id: 'recusar', rotulo: 'Recusar' }],
  bonus: [{ id: 'propor', rotulo: 'Propor bónus' }, { id: 'recusar', rotulo: 'Recusar' }],
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const fmt = (v: number) => `${Math.round(v).toLocaleString('pt-PT')} €`;

/** Ordem de capitães de um clube pelo treinador (liderança, anos no clube, idade e nível): o 1.º é o capitão
 *  automático; os seguintes levam a braçadeira quando os anteriores não estão em campo. */
export function ordemCapitaes(w: World, c: number, dia: number): number[] {
  const st = w.jogadores!, ch = w.mercado?.contratos.chegada, P = K.pontos;
  const v = (j: number) => P.lideranca * st.atr[j * N_ATR + IDX.lid] + P.anos_clube * Math.min(10, ch && ch[j] > 0 ? Math.max(0, (dia - ch[j]) / 365) : 0)
    + P.idade * Math.min(P.idade_max, st.idade(j, dia)) + P.ovr * st.ovrNat(j);
  return (w.plantel[c] ?? []).filter((j) => st.clube[j] === c && !w.mercado?.contratos.emprestimo.has(j)).map((j) => [j, v(j)] as const)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]).map((x) => x[0]);
}

/** Capitão automático de um clube (o treinador escolhe). */
export function capitaoAuto(w: World, c: number, dia: number): number {
  return ordemCapitaes(w, c, dia)[0] ?? -1;
}

/** Ordem da braçadeira num jogo: o capitão do clube (o do presidente, no clube do utilizador) e os seguintes. */
export function bracadeira(w: World, c: number, dia: number): number[] {
  const o = ordemCapitaes(w, c, dia), b = w.balneario && w.balneario.c === c ? w.balneario.capitaoActual(dia) : -1;
  return b >= 0 ? [b, ...o.filter((j) => j !== b)] : o;
}

export class Balneario {
  pedidos: PedidoBalneario[] = [];
  private seq = 0;
  /** Capitão escolhido pelo presidente (−1 = o treinador escolhe). */
  capitao = -1;
  /** Satisfação do capitão com o presidente (0–100). */
  satisfacao: number = K.satisfacao_inicial;
  ultimaQueixa = new Map<number, number>();
  /** Promessas de minutos: jogador → dia da promessa. */
  promessas = new Map<number, number>();
  ultimaFolga = 0;
  ultimoBonus = 0;
  ultimaCrise = 0;
  vitoriasSeguidas = 0;

  constructor(public w: World, public c: number) {}

  capitaoActual(dia: number): number {
    const st = this.w.jogadores!;
    return this.capitao >= 0 && st.clube[this.capitao] === this.c ? this.capitao : capitaoAuto(this.w, this.c, dia);
  }

  private plantel(): number[] {
    const st = this.w.jogadores!;
    return (this.w.plantel[this.c] ?? []).filter((j) => st.clube[j] === this.c && !this.w.mercado?.contratos.emprestimo.has(j));
  }

  /** Moral e descontentamento; as descidas passam pela gestão de pessoas do treinador (Prompt 31). */
  private mexer(j: number, desc: number, moral: number, d = 0) {
    const st = this.w.jogadores!, k = this.w.mercado?.contratos, f = desc > 0 ? conversa(this.w, this.c, j, d) : 1;
    desc = subidaDescontente(this.w, this.c, desc * f);
    if (moral < 0) moral = -quedaMoral(this.w, this.c, j, -moral, d);
    if (k) k.descontentamento[j] = clamp(k.descontentamento[j] + desc, 0, 100);
    st.moral[j] = clamp(st.moral[j] + moral, 1, 20);
  }

  private moralPlantel(x: number, d: number) { const st = this.w.jogadores!; for (const j of this.plantel()) st.moral[j] = clamp(st.moral[j] + (x < 0 ? -quedaMoral(this.w, this.c, j, -x, d) : x), 1, 20); }

  private abrir(p: Omit<PedidoBalneario, 'id' | 'estado'>, titulo: string, linhas: string[]): PedidoBalneario {
    const x: PedidoBalneario = { ...p, id: ++this.seq, estado: 'aberto' };
    x.msg = this.w.gabinete?.pôr({ dia: p.dia, autor: 'jogador', tipo: 'balneario', titulo, linhas, pedido: x.id, quem: p.j });
    this.pedidos.push(x);
    if (this.pedidos.length > 60) this.pedidos.splice(0, this.pedidos.length - 60);
    return x;
  }

  private avisar(dia: number, titulo: string, linhas: string[], quem?: number, autor: 'jogador' | 'treinador' = 'jogador') {
    this.w.gabinete?.pôr({ dia, autor, tipo: 'balneario', titulo, linhas, ...(quem !== undefined ? { quem } : {}) });
  }

  /** Um dia: prazos, queixas (dia 10), promessas, folga, bónus e o pagamento dos bónus. */
  dia(d: number, jogos: JogoR[], t: Temporada | undefined) {
    const w = this.w, st = w.jogadores;
    if (!st || !w.motor) return;
    for (const p of this.pedidos) if (p.estado === 'aberto' && d > p.prazo) { this.efeito(p, 'ignorar', d); p.estado = 'expirado'; p.resposta = 'ignorar'; }
    for (const j of jogos) if (j.r && (j.casa === this.c || j.fora === this.c)) this.depoisDoJogo(j, d);
    const data = new Date(d * 864e5);
    if (data.getUTCDate() === 10) { this.promessasMes(d); this.queixas(d); }
    if (data.getUTCDay() === 1) this.semana(d);
    this.folga(d, t);
    this.pedirBonus(d, t);
  }

  private semana(d: number) {
    this.satisfacao = clamp(this.satisfacao + (K.satisfacao_inicial - this.satisfacao) * K.regresso_semana, 0, 100);
    if (this.satisfacao < K.crise && d - this.ultimaCrise >= 30) {
      this.ultimaCrise = d;
      this.moralPlantel(-1, d);
      const cap = this.capitaoActual(d);
      if (cap >= 0) this.avisar(d, `${this.w.jogadores!.nomes[cap]} leva o descontentamento ao balneário`, ['O capitão sente que o presidente não ouve o grupo. A moral do plantel desce.'], cap);
    }
  }

  // ------------------------------------------------------------------ queixas
  private queixas(d: number) {
    const w = this.w, st = w.jogadores!, m = w.mercado;
    if (!m) return;
    const k = m.contratos;
    const cand = this.plantel().filter((j) => k.descontentamento[j] >= Q.minimo && !this.promessas.has(j) && d - (this.ultimaQueixa.get(j) ?? -1e9) >= Q.intervalo_dias
      && !this.pedidos.some((p) => p.j === j && p.estado === 'aberto'))
      .sort((a, b) => k.descontentamento[b] - k.descontentamento[a] || a - b).slice(0, Q.por_mes);
    for (const j of cand) {
      this.ultimaQueixa.set(j, d);
      const est = ESTATUTOS[k.estatuto[j]] ?? 'suplente', idade = st.idade(j, d), desc = k.descontentamento[j];
      const tipo: TipoPedido = desc >= Q.venda ? (idade <= Q.emprestimo_idade || est === 'promessa' ? 'emprestimo' : 'venda') : 'minutos';
      const nome = st.nomes[j], prom = Math.round(minutosEsperados(w, m, j) * 100);
      const estTxt = est === 'titular' ? 'titular' : est === 'rotacao' ? 'jogador de rotação' : est === 'promessa' ? 'jovem promessa' : 'suplente';
      const linhas = [`Fui contratado como ${estTxt} e esperava jogar ${prom}% dos minutos. Não está a acontecer.`];
      if (tipo === 'minutos') linhas.push('Quero jogar mais. Peço-lhe que fale com o treinador.');
      else if (tipo === 'emprestimo') linhas.push('Preciso de jogar para crescer: peço para ser emprestado a um clube onde tenha minutos.');
      else linhas.push('Assim não posso continuar: peço para ser vendido.');
      this.abrir({ dia: d, tipo, j, prazo: d + Q.prazo_dias }, tipo === 'minutos' ? `${nome} queixa-se da falta de minutos` : tipo === 'emprestimo' ? `${nome} pede para ser emprestado` : `${nome} pede para ser vendido`, linhas);
    }
  }

  private promessasMes(d: number) {
    const k = this.w.mercado?.contratos, st = this.w.jogadores!;
    if (!k) return;
    for (const [j, dp] of [...this.promessas]) {
      if (st.clube[j] !== this.c) { this.promessas.delete(j); continue; }
      if (d - dp < Q.promessa_meses * 30) continue;
      this.promessas.delete(j);
      if (k.descontentamento[j] >= Q.minimo) {
        this.mexer(j, Q.promessa_falhada.desc, Q.promessa_falhada.moral, d);
        this.avisar(d, `${st.nomes[j]}: promessa de minutos não cumprida`, ['O presidente prometeu-me minutos e continuo de fora. Sinto-me enganado.'], j);
      }
    }
  }

  // ------------------------------------------------------------------ folga
  private cargaMedia(d: number): { c: number; f: number } {
    const st = this.w.jogadores!, m = (f: (j: number) => number, v: number) => (pl.length ? pl.reduce((s, j) => s + f(j), 0) / pl.length : v);
    const pl = this.plantel().filter((j) => st.ultimoJogo[j] > 0).sort((a, b) => st.ultimoJogo[b] - st.ultimoJogo[a] || a - b).slice(0, 16);
    return { c: m((j) => condicaoActual(st, j, d), 100), f: m((j) => fadigaActual(st, j, d), 0) };
  }

  private folga(d: number, t: Temporada | undefined) {
    const g = this.w.gabinete;
    if (!g || d - this.ultimaFolga < F.intervalo_dias || this.pedidos.some((p) => p.tipo === 'folga' && p.estado === 'aberto')) return;
    const prox = g.proximoJogo(d + 1, t);
    if (prox && prox.dia - d <= F.sem_jogo_dias) return;
    const { c: media, f: fad } = this.cargaMedia(d), cap = this.capitaoActual(d), estado = `condição média ${Math.round(media)}, fadiga acumulada ${Math.round(fad)}`, cansado = media < F.cansado || fad > F.fadiga.capitao;
    if (media < F.treinador || fad > F.fadiga.treinador) {
      this.aplicarFolga(d);
      this.avisar(d, 'O treinador deu folga ao plantel', [`O grupo está cansado (${estado}). Um dia de descanso para recuperar.`], undefined, 'treinador');
      return;
    }
    if (cap < 0 || (!cansado && this.vitoriasSeguidas < F.vitorias)) return;
    this.ultimaFolga = d; // um pedido de cada vez (conta para o intervalo mesmo se recusado)
    const motivo = cansado ? `O grupo está cansado (${estado}).` : `Somamos ${this.vitoriasSeguidas} vitórias seguidas: o grupo merece.`;
    this.abrir({ dia: d, tipo: 'folga', j: cap, prazo: d + F.prazo_dias }, `O capitão ${this.w.jogadores!.nomes[cap]} pede folga para o plantel`, [motivo, 'Peço um dia de folga para todos.']);
  }

  private aplicarFolga(d: number) {
    const st = this.w.jogadores!, rng = Rng.de(this.w.semente, 'folga', d);
    this.ultimaFolga = d;
    for (const j of this.plantel()) {
      // Um dia de folga em vez de treino (Prompt 32): a diferença entre os dois na recuperação desse dia.
      consolidar(st, j, d);
      if (st.diaCarga[j] > 0) { const c = st.condicao[j]; st.condicao[j] = c + (100 - c) * fraccaoRecuperacao(st.atr[j * N_ATR + IDX.ffn], st.idade(j, d), st.fadiga[j]) * (RECUPERACAO.dia.folga - RECUPERACAO.dia.normal); }
      if (rng.chance(F.moral_prob)) st.moral[j] = Math.min(20, st.moral[j] + 1);
    }
  }

  // ------------------------------------------------------------------ bónus
  /** Importância de um jogo para o clube (pontos) e as razões. */
  importancia(j: JogoR, t: Temporada): { pontos: number; razoes: string[] } {
    const w = this.w, c = this.c, adv = j.casa === c ? j.fora : j.casa, cp = t.comps.find((x) => x.id === j.comp);
    const razoes: string[] = [];
    let p = 0;
    if ((w.economia?.intensidadeRival(c, adv) ?? 0) >= B.rivalidade) { p++; razoes.push('dérbi'); }
    if (cp?.tipo === 'continental') { p++; razoes.push('jogo europeu'); if (j.decisivo || j.ida) { p++; razoes.push('eliminatória'); } }
    else if (cp && cp.tipo !== 'liga') {
      p++;
      const nR = (cp as unknown as { nRondas?: number }).nRondas;
      if (cp.tipo === 'supertaca' || (nR && j.ronda >= nR)) { p += 2; razoes.push('final'); } else razoes.push('eliminatória da taça');
    } else if (cp) {
      const tab = (cp as unknown as { classificacaoActual?: () => { clube: number }[] }).classificacaoActual?.() ?? [];
      const pa = tab.findIndex((l) => l.clube === c), pb = tab.findIndex((l) => l.clube === adv);
      if (j.ronda > 5 && pa >= 0 && pb >= 0 && pa < B.topo && pb < B.topo) { p++; razoes.push('jogo de topo'); }
    }
    const st = w.jogadores!, media = (k: number) => { const x = (w.plantel[k] ?? []).filter((q) => st.clube[q] === k).map((q) => st.ovrNat(q)).sort((a, b) => b - a).slice(0, 11); return x.reduce((s, v) => s + v, 0) / Math.max(1, x.length); };
    if (media(adv) - media(c) >= B.forte) { p++; razoes.push('adversário muito mais forte'); }
    return { pontos: p, razoes };
  }

  private pedirBonus(d: number, t: Temporada | undefined) {
    const w = this.w, g = w.gabinete, st = w.jogadores!, e = w.economia;
    if (!g || !t || !e || d - this.ultimoBonus < B.intervalo_dias) return;
    const prox = g.proximoJogo(d + 1, t);
    if (!prox || prox.dia - d > 3 || prox.dia - d < 1) return;
    const j = prox.j, c = this.c;
    if (this.pedidos.some((p) => p.tipo === 'bonus' && p.jogo && p.jogo.casa === j.casa && p.jogo.fora === j.fora && p.jogo.comp === j.comp && p.jogo.ronda === j.ronda)) return;
    const imp = this.importancia(j, t), cap = this.capitaoActual(d);
    if (imp.pontos < B.minimo || cap < 0) return;
    this.ultimoBonus = d;
    const pl = this.plantel();
    const sal = pl.map((x) => st.salario[x]).sort((a, b) => b - a).slice(0, 16);
    const semanal = sal.reduce((s, v) => s + v, 0) / Math.max(1, sal.length) / 52;
    const ex = Math.max(500, Math.round((semanal * (B.por_importancia[Math.min(4, imp.pontos)] ?? 0.5)) / 100) * 100), ey = Math.round((ex * B.reservas) / 100) * 100;
    const maximo = Math.max(B.minimo_total, Math.round(Math.max(0, e.clubes.paraPagar(c)) * B.caixa));
    const adv = j.casa === c ? j.fora : j.casa;
    const nome = `${w.clubes[j.casa].nome} – ${w.clubes[j.fora].nome}`;
    this.abrir({ dia: d, tipo: 'bonus', j: cap, prazo: prox.dia - 1, jogo: { casa: j.casa, fora: j.fora, comp: j.comp, ronda: j.ronda, dia: prox.dia, nome }, ex, ey, maximo, reservas: Math.max(0, pl.length - 11) },
      `O capitão ${st.nomes[cap]} pede um bónus para o jogo com o ${w.clubes[adv].nome}`,
      [`É um jogo grande (${imp.razoes.join(', ')}). O grupo pede um prémio de vitória.`, `O grupo espera cerca de ${fmt(ex)} por titular e ${fmt(ey)} por reserva. Pago só se ganharmos.`]);
  }

  private depoisDoJogo(j: JogoR, d: number) {
    const c = this.c, ganhou = (j.decisivo ? vencedor(j) : j.r!.gc > j.r!.gf ? j.casa : j.r!.gf > j.r!.gc ? j.fora : -1) === c;
    this.vitoriasSeguidas = ganhou ? this.vitoriasSeguidas + 1 : 0;
    const p = this.pedidos.find((x) => x.tipo === 'bonus' && x.resposta === 'propor' && !x.pago && x.jogo && x.jogo.casa === j.casa && x.jogo.fora === j.fora && x.jogo.comp === j.comp && x.jogo.ronda === j.ronda);
    if (!p || (p.satisfacao ?? 0) < B.aceita) return;
    p.pago = true;
    if (!ganhou) return;
    const st = this.w.jogadores!, pl = this.plantel(), jog = pl.filter((x) => st.ultimoJogo[x] === d);
    const total = jog.length * (p.x ?? 0) + (pl.length - jog.length) * (p.y ?? 0);
    if (total > 0) this.w.economia?.clubes.lancar(c, 'salarios', total);
    const cap = this.capitaoActual(d);
    this.avisar(d, `Bónus pago: ${fmt(total)}`, [`Vitória no ${p.jogo!.nome}: ${jog.length} jogadores que jogaram × ${fmt(p.x ?? 0)} e ${pl.length - jog.length} reservas × ${fmt(p.y ?? 0)}.`], cap >= 0 ? cap : undefined);
  }

  // ------------------------------------------------------------------ respostas
  /** Resposta do presidente a um pedido (comando). Bónus: `x` por titular e `y` por reserva (€). */
  responder(id: number, accao: string, d: number, x?: number, y?: number) {
    const p = this.pedidos.find((q) => q.id === id);
    if (!p) throw new Error('Pedido desconhecido.');
    if (p.estado !== 'aberto') throw new Error('Este pedido já teve resposta.');
    if (!OPCOES[p.tipo].some((o) => o.id === accao)) throw new Error('Resposta inválida.');
    if (p.tipo === 'bonus' && accao === 'propor') {
      if (!(x! >= 0 && y! >= 0)) throw new Error('Indica os valores do bónus.');
      if (11 * x! + (p.reservas ?? 0) * y! > (p.maximo ?? 0)) throw new Error(`O clube só pode gastar até ${fmt(p.maximo ?? 0)} neste bónus.`);
      p.x = Math.round(x!); p.y = Math.round(y!); p.satisfacao = satisfacaoBonus(p.x, p.y, p.ex!, p.ey!);
    }
    this.efeito(p, accao, d);
    p.estado = 'respondido'; p.resposta = accao;
  }

  private efeito(p: PedidoBalneario, accao: string, d: number) {
    const st = this.w.jogadores!, k = this.w.mercado?.contratos, E = Q.efeitos, w = this.w;
    const influente = (j: number) => (k ? ESTATUTOS[k.estatuto[j]] === 'titular' : false) || st.atr[j * N_ATR + IDX.lid] >= Q.lideranca_influente;
    switch (p.tipo) {
      case 'minutos':
        if (accao === 'prometer') {
          this.mexer(p.j, E.prometer.desc, E.prometer.moral, d); this.promessas.set(p.j, d);
          try { orientar(w, this.c, d, 'jogador', true, p.j); } catch { /* já há 3 orientações de jogadores: fica a promessa */ }
        } else if (accao === 'paciencia') this.mexer(p.j, E.paciencia.desc, E.paciencia.moral, d);
        else { this.mexer(p.j, E.ignorar.desc, E.ignorar.moral, d); if (influente(p.j)) this.satisfacao = clamp(this.satisfacao + Q.capitao_recusa, 0, 100); }
        break;
      case 'emprestimo': case 'venda':
        if (accao === 'aceitar') {
          this.mexer(p.j, E.aceitar_saida.desc, E.aceitar_saida.moral, d);
          if (p.tipo === 'emprestimo') w.mercado?.util?.emprestar(p.j, true); else if (k) k.listado[p.j] = 1;
        } else {
          this.mexer(p.j, E.recusar_saida.desc, E.recusar_saida.moral, d);
          if (influente(p.j)) this.satisfacao = clamp(this.satisfacao + Q.capitao_recusa, 0, 100);
        }
        break;
      case 'folga':
        if (accao === 'conceder') {
          this.aplicarFolga(d);
          this.satisfacao = clamp(this.satisfacao + F.conceder.satisfacao, 0, 100);
          const t = w.motor!.treinadores[this.c], r = w.motor!.relacao;
          if (r && t.atributos.disciplina >= F.disciplina_conflito) {
            r.conflito = clamp(r.conflito + F.conflito, 0, 100);
            this.avisar(d, 'O treinador não gostou da folga', ['Dar folga por cima de mim tira-me autoridade no balneário.'], undefined, 'treinador');
          }
        } else { this.satisfacao = clamp(this.satisfacao + F.recusar.satisfacao, 0, 100); this.moralPlantel(F.recusar.moral, d); }
        break;
      case 'bonus': {
        const s = accao === 'propor' ? p.satisfacao ?? 0 : -1;
        if (s >= B.aceita) {
          this.moralPlantel(B.moral_aceite + (s >= B.entusiasmo ? 1 : 0), d);
          this.satisfacao = clamp(this.satisfacao + B.satisfacao_aceite, 0, 100);
        } else {
          this.moralPlantel(B.moral_recusa, d);
          this.satisfacao = clamp(this.satisfacao + (s >= 0 ? -(B.aceita - s) / 5 : B.satisfacao_recusa), 0, 100);
        }
        break;
      }
    }
  }

  /** Troca de capitão (null = o treinador escolhe). O antigo perde moral; a satisfação recomeça. */
  mudarCapitao(j: number | null, d: number) {
    const st = this.w.jogadores!;
    if (j !== null && st.clube[j] !== this.c) throw new Error('O jogador não é do teu clube.');
    const antes = this.capitaoActual(d);
    this.capitao = j ?? -1;
    const depois = this.capitaoActual(d);
    if (antes >= 0 && antes !== depois) { st.moral[antes] = clamp(st.moral[antes] + K.troca_moral, 1, 20); this.satisfacao = K.satisfacao_inicial; }
  }
}
