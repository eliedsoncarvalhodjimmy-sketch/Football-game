// Ponto de entrada do motor. O mundo avança semana a semana por data real
// (segundas-feiras). Calendário único ("ago_mai"; decisão do utilizador, 27/11/2026); a estrutura suporta mais
// de um calendário em paralelo (cada um com a sua época a decorrer, em `temporadas`), caso volte a ser preciso.
import { filosofiaDia } from '../coaches/filosofia.ts';
import { fecharTitulosTreinadores } from '../coaches/registo.ts';
import { mesVagas } from '../players/vagas.ts';
import { diaBilhetes } from '../economia/bilhetes35Motor.ts';
import { pagamentosDia } from '../economia/calendario37.ts';
import { mensagemBilhetes } from '../gabinete/bilhetes.ts';
import { registoCarga } from '../match/registoCarga.ts';
import { semanaCoesao } from '../equipa/entrosamento.ts';
import { diaFinais } from '../competicoes/finaisUefa/motor.ts';
import { diaProjecoes } from '../competicoes/projecao.ts';
import { JOVEM_TITULAR, ANCORA_EVOLUCAO } from '../config/academia.ts';
import { NXGN } from '../config/nxgn.ts';
import { EVOLUCAO_STAFF_JOGADORES as EVJ } from '../config/staffEfeitos.ts';
import { eArea } from '../staff/efeitos.ts';
import type { World } from './world.ts';
import { Temporada } from './season/temporada.ts';
import { fecharEpoca } from './season/rollover.ts';
import { podar, type RegistoEpoca } from './history.ts';
import { baseDias } from './calendar/datas.ts';
import type { JogoR } from './competitions/base.ts';
import { evoluirMes, parteMinutosPorOrdem } from '../players/evolucao.ts';
import { MOTOR } from '../config/motor.ts';
import { CALENDARIO } from '../config/calendario.ts';
import { atribuirPremios, diaCerimonia, nomesCompeticoes } from '../premios/premios.ts';
import { CALENDARIO_PREMIOS } from '../config/premios.ts';
import { EVOLUCAO } from '../config/evolucao.ts';

export interface InicioEpoca {
  grupo: string;
  epoca: number;
  liga: string;
  /** Favoritos pela reputação no início da época. */
  top1: number;
  top3: number[];
}

/** Dia da semana dos jogos dos escalões (0 = segunda). */
const DIA_JUVENIS = 5;

export class Simulador {
  historico: RegistoEpoca[] = [];
  /** Época a decorrer em cada calendário. */
  temporadas = new Map<string, Temporada>();
  /** Avisos dos prémios (janela incompleta: não se atribui nada nesse ano). */
  avisosPremios: string[] = [];
  /** Segunda-feira actual (dia absoluto). */
  segunda: number;
  /** Favoritos registados no início de cada época (para as métricas de realismo). */
  inicios: InicioEpoca[] = [];
  /** Chamado ao fechar cada época (antes de abrir a seguinte). */
  aoFechar?: (t: Temporada, r: RegistoEpoca) => void;

  constructor(public w: World, private guardarJogos = true) {
    const grupos = [...new Set(w.ligas.map((l) => l.regras.epoca.calendario))];
    for (const g of grupos) this.abrir(g, w.epocaPorGrupo[g] ?? w.epoca);
    this.segunda = baseDias(w.epoca, 'ago_mai');
    w.registoTreinadores = 1;
    if (w.economia) w.economia.temporadas = this.temporadas;
    // Os jovens por descobrir (Prompt 36) nascem com o mundo, e não a meio da primeira semana.
    w.academia?.juventude.garantirLivres(this.segunda);
  }

  /** Carreira nova (26/12/2026): começa em `dia`, antes da semana 0 (transição de época, sem jogos oficiais). Só antes de
   *  simular o primeiro dia. */
  comecarEm(dia: number) {
    if (this.diaSemana || this.semanaPronta || dia >= this.segunda) return;
    const atraso = Math.ceil((this.segunda - dia) / 7);
    this.segunda -= 7 * atraso;
    this.diaSemana = dia - this.segunda;
  }

  /** Época do calendário de Agosto–Maio (compatibilidade com testes e relatórios). */
  get temporada(): Temporada {
    return this.temporadas.get('ago_mai')!;
  }

  private abrir(grupo: string, ano: number) {
    const t = new Temporada(this.w, grupo, ano);
    this.temporadas.set(grupo, t);
    this.w.economia?.abrirEpoca(t);
    for (const [id, c] of t.ligas) {
      const fav = [...c.clubes].sort((x, y) => this.w.reputacao[y] - this.w.reputacao[x]);
      this.inicios.push({ grupo, epoca: ano, liga: id, top1: fav[0], top3: fav.slice(0, 3) });
    }
  }

  /** Simula uma semana do mundo. Devolve os jogos jogados (de todos os calendários). Se a semana já ia a meio
   *  (simulação dia a dia), acaba-a. */
  simularSemana(): JogoR[] {
    const out: JogoR[] = [];
    do out.push(...this.simularDia()); while (this.diaSemana !== 0);
    return out;
  }

  /** Dias da semana actual já simulados (0 = a semana ainda não começou; volta a 0 quando a semana fecha). */
  diaSemana = 0;
  private semanaPassos: { g: string; t: Temporada; it: Generator<number, JogoR[], void> | null; dia: number; ini: number }[] = [];
  private semanaTAntes: Temporada | undefined;

  /** Simula um dia (simulação dia a dia, 14/12/2026). O 1.º dia faz o arranque da semana (evolução, selecções...);
   *  cada dia joga os jogos desse dia; o 7.º fecha a semana (épocas, prémios, economia, mercado, imprensa, gabinete).
   *  Simular os 7 dias seguidos é exactamente `simularSemana`. Devolve os jogos jogados nesse dia. */
  simularDia(): JogoR[] {
    this.prepararSemana();
    const d = this.diaSemana, out: JogoR[] = [];
    for (const p of this.semanaPassos) {
      const n0 = p.t.jogos.length;
      while (p.it && (p.dia <= d || d === 6)) {
        const r = p.it.next();
        if (r.done) p.it = null; else p.dia = r.value;
      }
      out.push(...p.t.jogos.slice(n0));
      if (d === 6 && p.t.semana >= CALENDARIO.semanas_por_epoca) this.fechar(p.g, p.t);
    }
    // Ligas juvenis (Prompt 32): ao sábado, depois dos jogos dos clubes desse dia.
    if (d === DIA_JUVENIS) this.w.academia?.ligas.semana(this.segunda);
    // Shortlist do utilizador: o conhecimento sobe todos os dias (14/12/2026), não só no fecho da semana.
    this.w.mercado?.util?.observarShortlist(this.segunda + d, 1);
    // Amigáveis da pré-temporada: jogam-se no seu dia (15/12/2026), não no fecho da semana.
    this.w.pretemporada?.jogarAte(this.segunda + d, this.segunda + d, this.temporadas.get('ago_mai'));
    // Treinos de mudança de posição (15/12/2026): a familiaridade sobe todos os dias.
    this.w.treinoPosicao?.dia(this.segunda + d);
    // Selecções (15/12/2026): convocatórias, sorteios e jogos internacionais no seu dia.
    this.w.selecoes?.dia(this.segunda + d);
    this.w.gabinete?.convocatoria(this.segunda + d);
    // Negócios do dia (o último dia fecha com o mercado semanal, depois da economia, como antes).
    if (d < 6) this.w.mercado?.dia(this.segunda, this.segunda + d);
    // Prompt 32: história diária da carga do plantel do utilizador.
    { const u = this.w.motor?.clubeUtilizador ?? -1; if (u >= 0 && this.w.jogadores) registoCarga(this.w).dia(this.w, u, this.segunda + d); }
    // Prompt 35: bilhetes de época e quotas (o dia que começa): preços a 15 de Junho, venda de todos os clubes a 15 de Julho.
    for (const q of diaBilhetes(this.w, this.segunda + d + 1, this.temporadas)) mensagemBilhetes(this.w, this.w.motor!.clubeUtilizador, this.segunda + d + 1, q);
    // Prompt 37: TV, patrocínios, salários e custos fixos nas datas marcadas (o dia que começa).
    if (this.w.economia) pagamentosDia(this.w.economia, this.segunda + d + 1);
    // Escalões jovens (31/12/2026): quem faz 19 anos sobe e os limites cumprem-se no próprio dia, em todos os clubes.
    this.w.academia?.acertarEscaloes(this.segunda + d);
    // Filosofia do clube (31/12/2026): quem aceitou a ordem do presidente acaba de mudar de ideias.
    filosofiaDia(this.w, this.segunda + d);
    // Gabinete (16/12/2026): análises, reuniões, alertas e antevisões no próprio dia.
    this.w.gabinete?.dia(this.segunda + d, out, this.temporadas.get('ago_mai'));
    // Balneário (18/12/2026): queixas, folga, bónus do capitão e prazos dos pedidos.
    this.w.balneario?.dia(this.segunda + d, out, this.temporadas.get('ago_mai'));
    // Prémios individuais (Prompt 27): calculados e publicados no fim da véspera da cerimónia; a janela seguinte abre a
    // seguir (1 de Agosto, ou depois da cerimónia se esta foi adiada).
    this.premiosDoDia(this.segunda + d);
    // Prompt 28: sedes das finais UEFA (concurso, retiradas, inspecção, semana da final, Caminho, balanço).
    diaFinais(this.w, this.segunda + d, this.temporadas.get('ago_mai'));
    // Projecção das classificações (24/12/2026): fotografia a 1 de Agosto (ligas) e a 1 de Setembro (Europa).
    diaProjecoes(this.w, this.segunda + d, this.temporadas.get('ago_mai'), this.historico);
    if (++this.diaSemana < 7) return out;
    // Fecho da semana com os jogos da semana toda, pela ordem das temporadas (como antes).
    const todos = this.semanaPassos.flatMap((p) => p.t.jogos.slice(p.ini));
    this.diaSemana = 0; this.semanaPassos = []; this.semanaPronta = false;
    this.fechoSemana(todos, this.semanaTAntes);
    return out;
  }

  /** Fim do dia `d`: se amanhã é a cerimónia, atribui os prémios do ano (com os jogos de hoje); se amanhã abre a janela
   *  (1 de Agosto, ou o dia da cerimónia quando esta passou para Agosto), abre-a. Gravações de antes (cálculo a 29 de
   *  Julho): se a cerimónia já passou sem prémios e a janela ainda é a do ano, calcula-os já. */
  private premiosDoDia(d: number) {
    const jp = this.w.janelaPremios, st = this.w.jogadores;
    if (!jp || !st) return;
    const am = d + 1, x = new Date(am * 864e5), ano = x.getUTCFullYear();
    const abreA = Math.floor(Date.UTC(ano, CALENDARIO_PREMIOS.inicio.mes - 1, CALENDARIO_PREMIOS.inicio.dia) / 864e5);
    const cer = diaCerimonia(this.w, ano);
    // No 1.º Verão do mundo ainda não houve janela (os prémios desse ano são os reais, do histórico): nada a calcular.
    const feito = this.w.historico?.premiosJogo.some((p) => p.ano === ano) ?? true;
    if (jp.inicio >= 0 && jp.inicio < abreA - 300 && !feito && am >= cer) {
      const t = this.temporadas.get('ago_mai');
      const aviso = atribuirPremios(this.w, this.historico.filter((r) => r.epoca === ano - 1), ano, { dia: am, nomes: nomesCompeticoes(this.w, t?.comps) });
      if (aviso) this.avisosPremios.push(aviso);
    }
    if (am === Math.max(abreA, cer)) jp.abrir(am);
  }

  /** O jogo de hoje do clube `c` ainda por jogar (o lote da semana já decidido), com a temporada dele. */
  jogoDeHoje(c: number): { t: Temporada; j: JogoR } | null {
    this.prepararSemana();
    const d = this.diaSemana;
    for (const p of this.semanaPassos) for (const j of p.t.pendentes)
      if (!j.r && (j.casa === c || j.fora === c) && Math.max(0, Math.min(6, j.dia)) === d) return { t: p.t, j };
    return null;
  }

  /** A semana já arrancou (evolução, selecções, dias dos jogos decididos)? */
  semanaPronta = false;

  /** Arranque da semana, se ainda não foi feito. A sessão chama-o logo no fim da semana anterior, para os dias dos
   *  jogos já estarem decididos antes de o utilizador mexer (a paragem antes do jogo é exacta). */
  prepararSemana() {
    if (this.semanaPronta) return;
    this.semanaPronta = true;
    this.arranqueSemana();
    // Cada calendário decide já o lote da semana (dias dos jogos) e fica parado antes do 1.º jogo.
    for (const p of this.semanaPassos) { const r = p.it!.next(); if (r.done) p.it = null; else p.dia = r.value; }
  }

  private arranqueSemana() {
    this.semanaTAntes = this.temporadas.get('ago_mai');
    // Condição (18/12/2026): intensidade do treino da semana e recuperação de cada clube.
    this.w.economia?.actualizarCondicao(this.segunda);
    // Evolução mensal dos jogadores no 1.º dia de cada mês (se calhar nesta semana).
    const st = this.w.jogadores;
    if (st) {
      for (let d = this.segunda; d < this.segunda + 7; d++) {
        // Juniores (Bloco C): evoluem a meio do mês, numa semana mais leve do que a do dia 1.
        const ac0 = this.w.academia;
        if (ac0 && new Date(d * 86400000).getUTCDate() === 15) {
          evoluirMes(this.w, st, d, { parteMinutos: (i) => ac0.minutos(i), desenvolvimentoTreinador: (c) => ac0.desenvolvimento(c) + (this.w.economia?.bonusTreino(c) ?? 0), multCrescimento: (i) => ac0.multEscalao(i, d) }, (i) => ac0.escalao[i] !== 0);
          ac0.aplicarTeto(d);
          ac0.ligas.zerarMinutos();
        }
        // Mercado mensal (renovações, listagens, índices) no dia 8: não se soma à evolução e à economia do dia 1.
        if (new Date(d * 86400000).getUTCDate() === 8) this.w.mercado?.mes(d);
        if (new Date(d * 86400000).getUTCDate() === 1) {
          const m = this.w.motor;
          const comMinutos = m && MOTOR.modo_forca === 'onze';
          const ac = this.w.academia;
          const pm = comMinutos ? (i: number) => Math.min(1, st.minMes[i] / EVOLUCAO.minutos_mes_referencia) : parteMinutosPorOrdem(this.w, st);
          // Prompt 31: ritmo pelas áreas de treino do staff e pelos campos (os guarda-redes pelo treino de GR).
          const e = this.w.economia, dev = (c: number, j?: number) => (e ? e.desenvolvimento(c, j !== undefined && st.posNat[j] === 0) : m?.treinadores[c]?.atributos.desenvolvimento ?? 10);
          // Bloco C: o jovem titular numa liga competitiva evolui mais depressa; a âncora da liga trava a deriva dos seniores.
          const w = this.w;
          const fdL = (c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.forca_desportiva : 30);
          evoluirMes(this.w, st, d, {
            // 18/12/2026: minutos pelo Sub-21 (ritmo) contam com peso menor; o bónus de jovem titular só pelos da equipa principal.
            parteMinutos: ac ? (i) => Math.min(1, pm(i) + ac.parteRitmo(i)) : pm, desenvolvimentoTreinador: dev,
            multCrescimento: (i) => { const p = pm(i); if (p < JOVEM_TITULAR.minutos_minimos || st.idade(i, d) > JOVEM_TITULAR.idade_maxima) return 1; return 1 + JOVEM_TITULAR.bonus * p * (fdL(st.clube[i]) / 100) * (0.8 + (0.4 * st.moral[i]) / 20) * (EVJ.jovem_titular_neutro + EVJ.jovem_titular * eArea(w, st.clube[i], 'jovens')); },
            ajuste: ac ? (i) => -ANCORA_EVOLUCAO.ganho * ac.derivaLiga(st.clube[i], d) : undefined,
          }, ac ? (i) => ac.escalao[i] === 0 : undefined);
          ac?.aplicarTeto(d);
          ac?.ligas.zerarRitmo();
          this.w.mercado?.minutos.fecharMes(); // o mercado lê-os no dia 8 (Prompt 18: o contador já estava a zero)
          st.minMes.fill(0);
          mesVagas(this.w, d);
          m?.cache.limpar();
          this.w.economia?.mes(d);
          this.w.academia?.mes(d);
        }
      }
    }
    this.w.motor?.semana();
    this.w.academia?.semana(this.segunda);
    // Mercado (16/12/2026): as abordagens da IA abrem no arranque e as rondas correm no seu dia.
    this.w.mercado?.inicioSemana(this.segunda);
    this.semanaPassos = [];
    for (const [g, t] of [...this.temporadas]) {
      const local = Math.round((this.segunda - t.base) / 7);
      if (local < 0) continue; // ainda não começou (ex.: ano civil antes de Janeiro de 2027)
      const N = CALENDARIO.semanas_por_epoca;
      while (t.semana < Math.min(local, N)) t.simularSemana(); // segurança: não salta semanas
      if (local < N && t.semana === local) this.semanaPassos.push({ g, t, it: t.passosSemana(), dia: -1, ini: t.jogos.length });
      else if (t.semana >= N) this.fechar(g, t);
    }
  }

  private fechoSemana(out: JogoR[], tAntes: Temporada | undefined) {
    const st = this.w.jogadores;
    // NXGN 50 (Prompt 16), uma vez por ano. Os prémios individuais e a abertura da janela correm no fim de cada dia
    // (premiosDoDia, Prompt 27).
    const jp = this.w.janelaPremios;
    if (jp && st) for (let d = this.segunda; d < this.segunda + 7; d++) {
      const x = new Date(d * 864e5), m = x.getUTCMonth() + 1, dd = x.getUTCDate();
      if (m === NXGN.mes && dd === NXGN.dia) this.w.nxgn?.publicar(d);
    }
    semanaCoesao(this.w, this.segunda, out);
    this.w.pretemporada?.semana(this.segunda, this.temporadas.get('ago_mai'));
    this.w.economia?.semana(this.segunda, out, this.temporadas.get('ago_mai'));
    this.w.gabinete?.exercicio(this.segunda + 6);
    this.w.mercado?.semana(this.segunda, out);
    this.w.imprensa?.semana(this.segunda, out, this.temporadas.values(), this.historico);
    this.segunda += 7;
    this.w.pretemporada?.preparar(this.segunda, this.temporadas.get('ago_mai'));
  }

  /** Simula até fechar a próxima época do calendário indicado (por defeito Agosto–Maio). */
  simularEpoca(grupo = 'ago_mai'): RegistoEpoca {
    const n = this.historico.filter((r) => r.grupo === grupo).length;
    while (this.historico.filter((r) => r.grupo === grupo).length === n) this.simularSemana();
    return [...this.historico].reverse().find((r) => r.grupo === grupo)!;
  }

  /** Simula até haver `n` épocas fechadas em todos os calendários. */
  simularEpocas(n: number) {
    const grupos = [...this.temporadas.keys()];
    while (grupos.some((g) => this.historico.filter((r) => r.grupo === g).length < n)) this.simularSemana();
  }

  private fechar(grupo: string, t: Temporada): RegistoEpoca {
    fecharTitulosTreinadores(this.w, t);
    const reg = fecharEpoca(this.w, t, this.guardarJogos, this.historico);
    this.historico.push(reg);
    podar(this.historico, this.w.epoca);
    this.w.economia?.fecharEpoca(t, reg);
    this.aoFechar?.(t, reg);
    this.abrir(grupo, t.ano + 1);
    return reg;
  }
}
