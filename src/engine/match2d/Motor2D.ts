// Motor 2D táctico (docs/tactics/MOTOR_2D.md).
// Fase 1: formações e bloco. Fase 2: bola com física e passes curtos. Fase 3: decisão completa do portador, todas as
// acções sem bola, fases e transições, pressão, desarmes, faltas, linha defensiva, fora de jogo, bola no ar,
// cabeceamentos, remates e guarda-redes (estes dois numa versão de base, a afinar na Fase 5).
// Camadas: 1 fase, 2 bloco, 3 âncoras, 4 acções sem bola, 5 portador, 6 movimento, 7 bola e resolução.
// Com `porBola` a bola passa a ser um ponto movido por fora (modo da Fase 1: arrastada ou num caminho).
// Determinístico (sementes fixas), sem DOM; um tick = 0,1 s de jogo.
import { TICK_S, CAMPO_2D, FISICA, CANSACO } from '../../config/match2d/fisica.ts';
import { BLOCO, FASES } from '../../config/match2d/bloco.ts';
import { ESTILOS_2D } from '../../config/match2d/estilos.ts';
import { TRANSICAO_FORMA_S } from '../../config/match2d/formacoes.ts';
import { BOLA, RECEPCAO, COMPROMISSO_2D, REPOSICAO, CONTACTO } from '../../config/match2d/bola.ts';
import { PORTADOR, DUELO, AEREO, GR, REMATE, LINHA, ESTADO_JOGO, MARCAS, TRANSICAO as TRANSICAO_JOGO, GESTO, FINTAS, FINTA } from '../../config/match2d/fase3.ts';
import { lugaresApp } from './equipas.ts';
import { alvoBloco, ancora, filtrarBloco, forma, medidasForma, linhaForaDeJogo } from './bloco.ts';
import { planear, cartao, naGrandeArea, especialistaLancamento } from './bolaParada.ts';
import { avaliarJogadas } from './jogadas.ts';
const naPropriaAreaAbs = naGrandeArea;
/** Só os passes contam para a precisão (não os alívios nem os desvios de cabeça). */
const contaPasse = (tipo?: string) => tipo !== 'ALIVIAR' && tipo !== 'CABECA';
import { BOLA_PARADA, PENALTI, CARTOES, CANTOS, BALIZA } from '../../config/match2d/fase5.ts';
import { moverJogador, intensidadePara, limitesFisicos, gastar, reaccaoCansaco, actualizarQuebra } from './fisica.ts';
import { avancarBola3D, preverTrajectoria, pontoIntercepcao, tempoChegada, TICKS_SEM_RETOQUE, velocidadePasse } from './bola.ts';
import { tempoDecisao, normal, folgaPasse } from './passe.ts';
import { avaliarPortador, escolher, executarBola, executarRemate, xgEstimado, pDefensorGanha, forcaDefesa, forcaDrible, distSeg, type Escolha } from './portador.ts';
import { contextoEquipa, candidatas, alvoPressao, alvoCobertura, alvoMarcacao, type ContextoEquipa } from './semBola.ts';
import { aleatorio } from '../decision/rng.ts';
import type { Staff2D } from '../../match/staffJogo.ts';
import { multStaff } from './staff2d.ts';
import { aplicarCt, aplicarAtributos, deficeCt, desvioPosicao } from './ct.ts';
import { erroPosicionamento, reorganizarLinha } from './linhas.ts';
import { escolherFinta, bonusFinta, folgaFinta, qualidadeFinta } from './fintas.ts';
import { gestoConducao, pConducao, ritmoConducao, pGesto, sucessoGesto, advMaisPerto } from './gestos.ts';
import { CONDUCAO, RECEPCAO_GESTO, MOD_GESTO, PRIMEIRA, type IdGesto } from '../../config/match2d/gestos.ts';
import { atributosJogada, jogadasBolaParada } from './jogadas.ts';
import { CT } from '../../config/match2d/ct.ts';
import { TREINADOR_2D } from '../../config/match2d/fase6.ts';
import { paraAbsoluto, paraEquipa, dist, anguloAbsoluto, hyp } from './referencial.ts';
import type { Estilo2D } from '../../config/match2d/estilos.ts';
import type { Equipa, Estado2D, EstadoEquipa, Fase, Jogador2D, JogadorBase2D, V2, Evento2D, Intensidade, Reposicao2D, PlanoBolaParada, Posse2D, MarcadoresBP } from './tipos.ts';

/** `ct`: Conhecimento Táctico do treinador por fase (sem ele, a equipa aplica o estilo por inteiro). */
export interface ConfigEquipa2D { nome: string; formacao: string; estilo: Estilo2D; jogadores: JogadorBase2D[]; ct?: Partial<Record<Fase, number>>;
  /** Prompt 13: marcadores escolhidos (ids); sem eles, o melhor em campo pela acção. */ marcadores?: MarcadoresBP;
  /** Prompt 31: o staff neste jogo (preparação por fase, palestra, bolas paradas, GR, desgaste…). */ staff?: Staff2D;
  /** Factor dos golos (AJUSTE_GOLOS, 29/12/2026; 1 ou ausente = o motor como é). */ golos?: number }
export interface Config2D { equipas: [ConfigEquipa2D, ConfigEquipa2D]; posse?: Equipa; bola?: V2; semente?: string }

const C = CAMPO_2D;
const RECUPERAR_SAI = 4;
/** Quem pressiona pelo lado fica a esta distância do portador (não em cima do colega que fecha a baliza). */
const SB_LADO_M = 2.8;
const TICKS_BLOCO = Math.round(BLOCO.periodo_s / TICK_S);
/** Intervalo aos 45 minutos de jogo. */
const TICKS_INTERVALO = Math.round(45 * 60 / TICK_S);
const TICKS_ACCAO = Math.round(COMPROMISSO_2D.acao_min_s / TICK_S);
const outra = (e: Equipa): Equipa => (e === 0 ? 1 : 0);
/** Probabilidade de o guarda-redes defender com o factor dos golos de quem remata. */
const comGolos = (p: number, m?: number) => (m === undefined ? p : Math.max(0.05, 1 - Math.min(0.95, (1 - p) * m ** AJUSTE_GOLOS.defesa)));
/** xG mostrado: com o factor dos golos de quem remata. */
const xgCom = (xg: number, m?: number) => (m === undefined ? xg : Math.min(0.95, xg * m ** AJUSTE_GOLOS.xg));
import { accao, oculto2D } from './accoes2d.ts';
import { AJUSTE_GOLOS } from '../../config/match2d/fase6.ts';
import { factorFaltas, probSocar, factorExcentricidade, factorComunicacao, factorDeterminacao } from '../../match/efeitos.ts';
const at = (j: Jogador2D, k: string) => (j.attrs as Record<string, number | undefined>)[k] ?? 10;
/** Altura do salto (m) e até onde chega a cabeça a saltar (DECISIONS 243). */
const alturaSalto = (j: Jogador2D) => AEREO.salto_base + AEREO.salto_imp * at(j, 'imp');
const zCabeca = (j: Jogador2D) => AEREO.cabeca_em_pe + alturaSalto(j);
/** Altura do salto agora (m; 0 se não está a saltar). */
const alturaAgora = (j: Jogador2D, tick: number) => {
  if (!j.salto) return 0;
  const t = (tick - j.salto.desde) * TICK_S, v0 = Math.sqrt(2 * BOLA.g * j.salto.h);
  return Math.max(0, v0 * t - 0.5 * BOLA.g * t * t);
};
/** Dentro da própria grande área (absoluto)? */
const naPropriaArea = (j: Jogador2D, p = j.p) => { const q = paraEquipa(j.equipa, p); return q.x < 16.5 && Math.abs(q.y - C.largura / 2) < 20.15; };
/** Faltas longe da baliza (o atacante antes de x do seu referencial) escalam por CARTOES.escala_faltas; perto dela não (bolas paradas). */
const naAreaAdversaria = (j: Jogador2D, p = j.p) => { const q = paraEquipa(j.equipa, p); return q.x > C.comprimento - 16.5 && Math.abs(q.y - C.largura / 2) < 20.15; };
/** Tempo (s de jogo) até recomeçar cada bola parada: os tempos reais (a bola está fora de jogo ~35 dos 95 minutos);
 *  no ecrã passam em avanço rápido (modelo FM). */
const ESPERA_REPOSICAO: Record<Reposicao2D['tipo'], number> = { lancamento: 10, baliza: 20, canto: 25, livre: 20, saida: 40, penalti: Math.round(PENALTI.espera_s / TICK_S) };

export class Motor2D {
  estado: Estado2D;
  semente: string;
  private papeis: [string[], string[]];
  /** Prompt 13: comunicação do GR (multiplicador dos erros de posição) e determinação média do onze, por equipa. */
  private comGr: [number, number] = [1, 1];
  private determinacao: [number, number] = [0, 0];
  /** Tick em que o portador recebeu a bola (decide ao fim do tempo de decisão). */
  private recebeu = 0;
  private posseInicial: Equipa = 0;
  /** Registo completo dos eventos e das posses (o `estado.eventos` só guarda os últimos 400). */
  readonly registo: Evento2D[] = [];
  readonly posses: Posse2D[] = [];
  private gatilhosAntes: [Set<string>, Set<string>] = [new Set(), new Set()];
  /** Muda sempre que a bola muda de trajectória sem ser pela física (passe, toque, reposição). */
  private versaoBola = 0;
  /** Remate armado em que já se decidiu se havia amago (um por preparação). */
  private fakeFeito = '';
  /** Gestos técnicos do Anexo E (fase 2): tentativas e sucessos por gesto (para os testes e a validação). */
  readonly gestos: Record<string, { n: number; ok: number }> = {};
  /** Passe de primeira (R3) disponível para este jogador neste tick (recepção sob pressão). */
  private primeira: { id: string; tick: number; recebeu: number } | null = null;
  private registarGesto(g: IdGesto, j: Jogador2D, ok: boolean, outro?: Jogador2D | null) {
    const c = (this.gestos[g] ??= { n: 0, ok: 0 }); c.n++; if (ok) c.ok++;
    this.ev('gesto', j.equipa, j, outro ?? null, undefined, `${g}:${ok ? 'OK' : 'FALHA'}`);
  }
  /** Versão da bola para a qual já se deu a rotação inicial (cada toque novo recebe a sua). */
  private versaoGiro = -1;
  private versaoCalc = -1;
  /** Gatilhos de pressão recentes: passe para trás e mau toque (equipa e tick). */
  private passeAtras = { equipa: 0 as Equipa, tick: -99 };
  private mauToque = { equipa: 0 as Equipa, tick: -99 };

  constructor(cfg: Config2D) {
    const posse = cfg.posse ?? 0;
    this.posseInicial = posse;
    this.semente = cfg.semente ?? 'motor2d';
    const eq = (e: Equipa): EstadoEquipa => {
      const c = cfg.equipas[e], b = { linhaDefX: 30, comprimento: 30, largura: 40, centroY: 34 };
      const fase: Fase = posse === e ? 'ATQ_CONSTRUCAO' : 'DEF_ORGANIZADA';
      const q: EstadoEquipa = { nome: c.nome, estilo: c.estilo, formacao: c.formacao, fase, faseDesde: 0, bloco: b, alvo: b, mistura: posse === e ? 1 : 0, subirAte: 0, mentalidade: 0, xRecuperacao: 0,
        ct: c.ct, marcadores: c.marcadores, staff: c.staff, golos: c.golos, sofreuAos: -1, defice: 0, param: ESTILOS_2D[c.estilo], faseAlvo: null, faseAlvoDesde: 0 };
      aplicarCt(q);
      return q;
    };
    const centro = { x: C.comprimento / 2, y: C.largura / 2 };
    const par = (): [number, number] => [0, 0];
    this.estado = {
      tick: 0, posse, equipas: [eq(0), eq(1)], jogadores: [], conducao: null,
      bola: { p: { ...(cfg.bola ?? centro) }, z: 0, v: { x: 0, y: 0 }, vz: 0, dono: null, ultimo: null, equipaUltima: posse, tickUltimo: -99, passe: null, remate: null },
      bolaExterna: false, reposicao: null, eventos: [],
      estat: { passes: par(), certos: par(), intercepcoes: par(), mausToques: par(), posse: par(), sequencias: [], golos: par(), remates: par(), aBaliza: par(), xg: par(),
        desarmes: par(), faltas: par(), forasDeJogo: par(), cruzamentos: par(), passesLongos: par(), dribles: par(), recuperacoesAltas: par(),
        cantos: par(), distancia: par(), sprints: par(), amarelos: par(), vermelhos: par(), penaltis: par(), penaltisGolo: par(), livresDirectos: par() },
      passesSeguidos: 0, posseDesde: 0,
    };
    for (const e of [0, 1] as Equipa[]) {
      const f = forma(cfg.equipas[e].formacao);
      cfg.equipas[e].jogadores.slice(0, 11).forEach((b, k) => {
        this.estado.jogadores.push({ ...b, equipa: e, lugar: k, chave: f.lugares[k].chave, p: { x: 0, y: 0 }, v: { x: 0, y: 0 }, corpo: anguloAbsoluto(e, 0),
          accao: 'MANTER_POSICAO', accaoDesde: 0, intensidade: 'andar', ancora: { x: 0, y: 0 }, ancoraAntes: { x: 0, y: 0 },
          alvoAccao: null, pontuacao: 0, proxDecisao: (k * 3) % 5, tarefaBola: null, alvoBola: null, ultrapassadoAte: 0, proxDesarme: 0, marcado: null, condicao: b.condicao ?? 1, limCansado: null });
      });
    }
    this.papeis = [this.papeisDe(0), this.papeisDe(1)];
    for (const e of [0, 1] as Equipa[]) {
      const js = this.estado.jogadores.filter((j) => j.equipa === e), gr = js.find((j) => j.chave === 'GR');
      this.comGr[e] = gr ? factorComunicacao(at(gr, 'com')) : 1;
      this.determinacao[e] = factorDeterminacao(js.reduce((x, j) => x + at(j, 'det'), 0) / Math.max(1, js.length));
    }
    for (const e of [0, 1] as Equipa[]) this.actualizarAtributos(e);
    for (const e of [0, 1] as Equipa[]) { const q = this.estado.equipas[e]; q.alvo = alvoBloco(this.estado, e, this.papeis[e]); q.bloco = { ...q.alvo }; }
    for (const j of this.estado.jogadores) { j.ancora = paraAbsoluto(j.equipa, ancora(this.estado, j, this.papeis[j.equipa])); j.ancoraAntes = { ...j.ancora }; j.p = { ...j.ancora }; }
    // Sem bola dada: começa com o central da equipa com a posse (saída de bola pela defesa).
    if (!cfg.bola) {
      const dc = this.estado.jogadores.find((j) => j.equipa === posse && j.chave.startsWith('DC'))!;
      this.darBola(dc, false);
      this.estado.bola.p = { ...dc.p };
    }
    this.atribuirMarcacoes(outra(posse));
  }

  private papeisDe(e: Equipa) { return this.estado.jogadores.filter((j) => j.equipa === e).sort((a, b) => a.lugar - b.lugar).map((j) => j.papel); }
  private jog(id: string | null | undefined) { return id ? this.estado.jogadores.find((j) => j.id === id) ?? null : null; }
  private r(k: string) { return aleatorio(`${this.semente}|${this.estado.tick}|${k}`); }
  private ev(tipo: Evento2D['tipo'], equipa: Equipa, j?: Jogador2D | null, outro?: Jogador2D | null, alvo?: V2, subtipo?: string, previsto?: number) {
    const s = this.estado;
    const x: Evento2D = { tick: s.tick, tipo, equipa, jogador: j?.id, outro: outro?.id, x: s.bola.p.x, y: s.bola.p.y, ...(alvo ? { alvo: { ...alvo } } : {}), ...(subtipo ? { subtipo } : {}), ...(previsto !== undefined ? { previsto } : {}) };
    s.eventos.push(x);
    this.registo.push(x);
    if (s.eventos.length > 400) s.eventos.splice(0, s.eventos.length - 400);
  }

  /** Fase 1: move a bola por fora (arrastada ou num caminho); a velocidade é estimada pelo deslocamento. */
  porBola(p: V2, dt = TICK_S) {
    const s = this.estado, b = s.bola;
    s.bolaExterna = true; b.dono = null; b.passe = null; b.remate = null; s.reposicao = null; s.conducao = null; b.z = 0; b.vz = 0;
    for (const j of s.jogadores) { j.tarefaBola = null; j.alvoBola = null; }
    b.v = { x: (p.x - b.p.x) / dt, y: (p.y - b.p.y) / dt };
    b.p = { x: Math.max(0, Math.min(C.comprimento, p.x)), y: Math.max(0, Math.min(C.largura, p.y)) };
  }

  /** Volta à bola real: a bola fica com o jogador da equipa com a posse mais perto dela. */
  bolaReal() {
    const s = this.estado;
    if (!s.bolaExterna) return;
    s.bolaExterna = false;
    const j = s.jogadores.filter((o) => o.equipa === s.posse).sort((a, b) => dist(a.p, s.bola.p) - dist(b.p, s.bola.p))[0];
    s.bola.v = { x: 0, y: 0 };
    this.darBola(j, false);
  }

  /** Troca a posse (botão do ecrã de teste): com bola real, a bola passa ao jogador da outra equipa mais perto dela. */
  trocarPosse() {
    const s = this.estado, nova = outra(s.posse);
    if (!s.bolaExterna) {
      const j = s.jogadores.filter((o) => o.equipa === nova).sort((a, b) => dist(a.p, s.bola.p) - dist(b.p, s.bola.p))[0];
      s.bola.v = { x: 0, y: 0 }; s.bola.passe = null; s.bola.remate = null; s.reposicao = null;
      this.darBola(j, false);
      return;
    }
    this.ganharPosse(nova);
  }

  /** Fecha a posse em curso e abre outra (para a selecção de lances: secção 2.2). */
  private novaPosse(e: Equipa, recuperacao: boolean) {
    const s = this.estado, p = this.posses[this.posses.length - 1];
    if (p) { p.fim = s.tick; p.passes = s.passesSeguidos; }
    this.posses.push({ equipa: e, inicio: s.tick, fim: s.tick, passes: 0, xInicio: paraEquipa(e, s.bola.p).x, xMax: paraEquipa(e, s.bola.p).x, recuperacao });
  }

  private ganharPosse(e: Equipa) {
    const s = this.estado;
    if (s.posse === e) return;
    this.novaPosse(e, true);
    s.estat.sequencias.push(s.passesSeguidos);
    s.posse = e; s.passesSeguidos = 0; s.posseDesde = s.tick;
    s.equipas[e].xRecuperacao = paraEquipa(e, s.bola.p).x;
    this.mudarFase(e, 'TRANS_DEF_ATQ');
    this.mudarFase(outra(e), 'TRANS_ATQ_DEF');
    this.atribuirMarcacoes(outra(e));
  }

  /** Marcação individual (Catenaccio): no início da fase defensiva, cada defensor fica com o atacante mais perto da sua
   *  zona; um central fica livre (líbero). */
  private atribuirMarcacoes(e: Equipa) {
    const s = this.estado;
    for (const j of s.jogadores) if (j.equipa === e) j.marcado = null;
    if (s.equipas[e].param.marcacao !== 'individual') return;
    // Só a linha defensiva marca ao homem, e só os atacantes mais adiantados; o meio-campo defende à zona (sem buracos
    // no bloco quando um marcador é arrastado para fora).
    const livres = s.jogadores.filter((o) => o.equipa !== e && o.chave !== 'GR' && paraEquipa(e, o.p).x < MARCAS.individual_x);
    const meus = s.jogadores.filter((o) => o.equipa === e && o.chave !== 'GR').sort((a, b) => paraEquipa(e, a.ancora).x - paraEquipa(e, b.ancora).x).slice(0, MARCAS.individual_n);
    const libero = meus.find((o) => o.chave === 'DC') ?? meus.find((o) => o.chave.startsWith('DC'));
    for (const j of meus) {
      if (j === libero || !livres.length) continue;
      livres.sort((a, b) => dist(a.p, j.ancora) - dist(b.p, j.ancora));
      if (dist(livres[0].p, j.ancora) < 25) j.marcado = livres.shift()!.id;
    }
  }

  /** A bola fica aos pés de j (recepção controlada). */
  private darBola(j: Jogador2D, dePasse: boolean, qualidade?: number, chegada?: { vel: number; alta: boolean }) {
    const s = this.estado, b = s.bola;
    const equipaAntes = s.posse;
    this.versaoBola++;
    b.dono = j.id; b.v = { x: 0, y: 0 }; b.z = 0; b.vz = 0; b.ultimo = j.id; b.equipaUltima = j.equipa; b.tickUltimo = s.tick;
    if (b.passe && dePasse && j.equipa === equipaAntes) s.passesSeguidos++;
    b.passe = null; b.remate = null; s.conducao = null; s.preparacao = null;
    this.recebeu = s.tick;
    // Recepção orientada (DECISIONS 243): com bom primeiro toque, o toque já o vira para a baliza adversária; o que falta
    // virar leva tempo antes de poder decidir (de costas e mal recebido, até ~0,6 s).
    if (qualidade !== undefined && j.chave !== 'GR') {
      const gx = j.equipa === 0 ? C.comprimento : 0, dir = Math.atan2(C.largura / 2 - j.p.y, gx - j.p.x);
      let dAng = Math.atan2(Math.sin(dir - j.corpo), Math.cos(dir - j.corpo));
      let f = Math.max(0, Math.min(1, (qualidade - GESTO.orientada_q0) / (GESTO.orientada_q1 - GESTO.orientada_q0)));
      // Controlo orientado (D3, Anexo E3.1): sob pressão, o primeiro toque é um gesto da tabela E5 — limpo, orienta-o
      // e anula a pressão; falhado, a bola fica mal colocada e perde 0,4–0,8 s.
      const dPressao = advMaisPerto(s, j);
      let perdaD3 = 0;
      if (dPressao < RECEPCAO_GESTO.d3_pressao_m) {
        const mod = (chegada && (chegada.alta || chegada.vel > MOD_GESTO.d3_rapida_ms) ? MOD_GESTO.d3_alta_rapida : 0) + (dPressao < MOD_GESTO.pressao_m ? MOD_GESTO.d3_pressao : 0);
        const ok = sucessoGesto(pGesto('D3', j, mod), `${this.semente}|${s.tick}|${j.id}|d3`);
        this.registarGesto('D3', j, ok);
        if (ok) f = Math.max(f, 0.8);
        else { f = 0; const [a0, a1] = RECEPCAO_GESTO.d3_perda_s; perdaD3 = a0 + (a1 - a0) * this.r(`d3perda|${j.id}`); }
      }
      j.corpo += dAng * f; dAng *= 1 - f;
      // Só custa tempo com um adversário perto: sem pressão vira-se com a bola sem perder nada.
      const dAdv = Math.min(...s.jogadores.filter((o) => o.equipa !== j.equipa).map((o) => dist(o.p, j.p)));
      const pressao = Math.max(0, Math.min(1, (GESTO.pressao_m - dAdv) / (GESTO.pressao_m - GESTO.pressao_cheia_m)));
      const extra = pressao * Math.min(GESTO.virar_max_s, (Math.abs(dAng) / limitesFisicos(j).viragem0) * GESTO.virar_k);
      this.recebeu = s.tick + Math.round((extra + perdaD3) / TICK_S);
      // Passe de primeira (R3): sob pressão, pode decidir já (só se a escolha for um passe com a linha limpa).
      if (dePasse && dPressao < PRIMEIRA.pressao_m && !perdaD3) { this.primeira = { id: j.id, tick: s.tick, recebeu: this.recebeu }; this.recebeu = s.tick - Math.round(tempoDecisao(s, j) / TICK_S) - 1; }
      // Recepção que tira o adversário (DECISIONS 245): com um adversário colado e um primeiro toque de qualidade, o
      // toque leva a bola para o lado de lá dele e ele fica batido.
      const d = s.jogadores.filter((o) => o.equipa !== j.equipa && o.chave !== 'GR' && dist(o.p, j.p) < FINTA.rec_m).sort((a, b) => dist(a.p, j.p) - dist(b.p, j.p))[0];
      if (d && f > 0.4) {
        const pGanha = 1 - pDefensorGanha(forcaDefesa(d, j), forcaDrible(j));
        if (this.r(`rec|${j.id}`) < FINTA.rec_p * f * pGanha * 2) {
          d.ultrapassadoAte = s.tick + Math.round(0.8 / TICK_S);
          const ax = j.p.x - d.p.x, ay = j.p.y - d.p.y, l = hyp(ax, ay) || 1, avanco = gx > j.p.x ? 1 : -1;
          s.conducao = { tipo: 'CONDUZIR', alvo: { x: Math.max(0.5, Math.min(C.comprimento - 0.5, j.p.x + (ax / l) * 3 + avanco * 2)), y: Math.max(0.5, Math.min(C.largura - 0.5, j.p.y + (ay / l) * 3)) }, desde: s.tick, defensor: null };
          j.corpo = Math.atan2(s.conducao.alvo.y - j.p.y, s.conducao.alvo.x - j.p.x);
          s.estat.dribles[j.equipa]++;
          this.ev('drible', j.equipa, j, d, undefined, 'RECEPCAO');
        }
      }
    }
    for (const o of s.jogadores) { o.tarefaBola = null; o.alvoBola = null; }
    if (j.equipa !== equipaAntes && paraEquipa(j.equipa, j.p).x > C.comprimento * 2 / 3) s.estat.recuperacoesAltas[j.equipa]++;
    this.ganharPosse(j.equipa);
  }

  mudarFormacao(e: Equipa, formacao: string, papeis?: string[]) {
    const eq = this.estado.equipas[e], f = forma(formacao);
    eq.formacao = formacao;
    this.estado.jogadores.filter((j) => j.equipa === e).forEach((j) => { j.chave = f.lugares[j.lugar].chave; if (papeis?.[j.lugar]) j.papel = papeis[j.lugar]; });
    this.papeis[e] = this.papeisDe(e);
  }
  /** Mudança táctica a meio do jogo (18/12/2026): outra formação, com cada jogador em campo no lugar mais perto do seu
   *  (de trás para a frente: com 10, fica vazio o lugar mais adiantado). Devolve os ids por lugar ('' = vazio). */
  reorganizar(e: Equipa, formacao: string): string[] {
    const eq = this.estado.equipas[e], antes = forma(eq.formacao), f = forma(formacao), app = lugaresApp(formacao);
    const js = this.estado.jogadores.filter((j) => j.equipa === e);
    const onde = new Map(js.map((j) => [j, antes.lugares[j.lugar]?.semBola ?? [0.5, 0.5]]));
    const ordem = f.lugares.map((_, k) => k).sort((a, b) => (f.lugares[a].chave === 'GR' ? -1 : f.lugares[b].chave === 'GR' ? 1 : f.lugares[a].semBola[0] - f.lugares[b].semBola[0]));
    const livres = new Set(js), ids = new Array<string>(11).fill('');
    for (const k of ordem) {
      const alvo = f.lugares[k].semBola, gr = f.lugares[k].chave === 'GR';
      let melhor: Jogador2D | null = null, d = Infinity;
      for (const j of livres) {
        if ((j.pos === 'GR') !== gr) continue;
        const p = onde.get(j)!, dd = (p[0] - alvo[0]) ** 2 + (p[1] - alvo[1]) ** 2;
        if (dd < d) { d = dd; melhor = j; }
      }
      if (!melhor) continue;
      livres.delete(melhor);
      melhor.lugar = k; melhor.chave = f.lugares[k].chave; melhor.papel = app[k].papel; ids[k] = melhor.id;
    }
    eq.formacao = formacao;
    this.papeis[e] = this.papeisDe(e);
    return ids;
  }
  mudarEstilo(e: Equipa, estilo: Estilo2D) { const eq = this.estado.equipas[e]; eq.estilo = estilo; aplicarCt(eq); this.actualizarAtributos(e); }

  private mudarFase(e: Equipa, f: Fase) {
    const s = this.estado, eq = s.equipas[e];
    // Uma fase à espera de ser reconhecida não é substituída por outra do mesmo lado (com/sem bola): a transição atrasa-se,
    // não se salta (senão, com CT baixo, a equipa nunca chegava a fazer a recuperação ou a perda da bola).
    const comBola = (x: Fase) => x.startsWith('ATQ') || x === 'TRANS_DEF_ATQ';
    if (eq.faseAlvo && f !== 'BOLA_PARADA' && comBola(eq.faseAlvo) === comBola(f)) f = eq.faseAlvo;
    if (eq.fase === f) { eq.faseAlvo = null; return; }
    // CT abaixo do mínimo da nova fase: a equipa demora a reconhecê-la (as bolas paradas são sempre imediatas).
    if (f !== 'BOLA_PARADA' && eq.fase !== 'BOLA_PARADA') {
      const atraso = deficeCt(eq.estilo, eq.ct, f) * CT.atraso_s;
      if (atraso > 0) {
        if (eq.faseAlvo !== f) { eq.faseAlvo = f; eq.faseAlvoDesde = s.tick; }
        if ((s.tick - eq.faseAlvoDesde) * TICK_S < atraso) return;
      }
    }
    eq.fase = f; eq.faseDesde = s.tick; eq.faseAlvo = null;
    aplicarCt(eq);
  }

  /** Atributos efectivos da equipa: défice de CT da fase e eficácia da jogada ensaiada activa (só quando mudam). */
  private chaveAtr: [string, string] = ['', ''];
  private actualizarAtributos(e: Equipa) {
    const s = this.estado, eq = s.equipas[e], jg = atributosJogada(s, e);
    const mult = multStaff(s, e), chave = `${eq.defice}|${mult}|${jg ? `${eq.jogada!.id}${jg.delta}` : ''}`;
    if (chave === this.chaveAtr[e]) return;
    this.chaveAtr[e] = chave;
    aplicarAtributos(s.jogadores.filter((j) => j.equipa === e), eq.defice, jg, mult);
  }

  /** Camada 1: fase da equipa (por evento, pela zona da bola e pela posse estabilizada). */
  private actualizarFase(e: Equipa) {
    const s = this.estado, eq = s.equipas[e], P = eq.param;
    if (s.reposicao) { this.mudarFase(e, 'BOLA_PARADA'); return; }
    const t = (s.tick - eq.faseDesde) * TICK_S;
    const b = paraEquipa(e, s.bola.p);
    if (s.posse === e) {
      // Transição defesa→ataque até ao tempo do estilo ou até a posse estabilizar (2 passes seguidos).
      // Se o ataque rápido não avançou 10 m em 2 s, segura e reorganiza (secção 8.2, Contra-ataque).
      const parado = t >= TRANSICAO_JOGO.sem_avanco_s && b.x - eq.xRecuperacao < TRANSICAO_JOGO.avanco_m;
      if (eq.fase === 'TRANS_DEF_ATQ' && t < P.transDefAtqS && s.passesSeguidos < 2 && !parado) return;
      const naArea = b.x > C.comprimento - 16.5 && Math.abs(b.y - C.largura / 2) < 20.15;
      const cruz = !!s.bola.passe && s.bola.passe.tipo === 'CRUZAMENTO';
      const fin = naArea || cruz || (b.x >= FASES.finalizacao_desde && Math.abs(b.y - C.largura / 2) < FASES.finalizacao_corredor);
      this.mudarFase(e, fin ? 'ATQ_FINALIZACAO' : b.x >= FASES.criacao_desde ? 'ATQ_CRIACAO' : 'ATQ_CONSTRUCAO');
    } else {
      if (eq.fase !== 'TRANS_ATQ_DEF') { this.mudarFase(e, 'DEF_ORGANIZADA'); return; }
      const formado = t > 1.5 && s.jogadores.every((j) => j.equipa !== e || dist(j.p, j.ancora) < FASES.bloco_formado_m);
      if (t >= P.transAtqDefS || formado) this.mudarFase(e, 'DEF_ORGANIZADA');
    }
  }

  /** Um tick (0,1 s de jogo). */
  passo() {
    const s = this.estado, dt = TICK_S;
    if (!this.posses.length) this.novaPosse(s.posse, false);
    s.tick++;
    if (s.tick === TICKS_INTERVALO) this.intervalo();
    // Jogadas-padrão (secção 11): a cada 0,5 s.
    if (s.tick % 5 === 0 && !s.reposicao) {
      const noAr = !!s.bola.passe?.aereo && s.bola.passe.tipo === 'PASSE_LONGO';
      for (const e of [0, 1] as Equipa[]) {
        const pa = !!this.passeAtras && this.passeAtras.equipa !== e && s.tick - this.passeAtras.tick < 15;
        const nova = avaliarJogadas(s, e, { passeAtrasAdv: pa, bolaLongaNoAr: noAr }, this.semente, this.gatilhosAntes[e]);
        if (nova) this.ev('jogada', e, null, null, undefined, nova.id);
      }
    }
    for (const e of [0, 1] as Equipa[]) this.actualizarAtributos(e);
    // Estado do jogo: a mentalidade de cada equipa pelo resultado e pelo tempo (a cada minuto).
    if (s.tick % Math.round(ESTADO_JOGO.periodo_s / TICK_S) === 0) this.actualizarMentalidade();
    // Camadas 1 e 2: fase, forma (mistura gradual) e bloco.
    for (const e of [0, 1] as Equipa[]) {
      const eq = s.equipas[e];
      this.actualizarFase(e);
      const alvoM = eq.fase === 'BOLA_PARADA' ? (s.posse === e ? 1 : 0) : eq.fase.startsWith('ATQ') || eq.fase === 'TRANS_DEF_ATQ' ? 1 : 0;
      eq.mistura += Math.max(-dt / TRANSICAO_FORMA_S, Math.min(dt / TRANSICAO_FORMA_S, alvoM - eq.mistura));
      if ((s.tick + e) % TICKS_BLOCO === 0) eq.alvo = alvoBloco(s, e, this.papeis[e]);
      eq.bloco = filtrarBloco(eq.bloco, eq.alvo, dt);
    }
    // Futebol Total: reatribuição das posições (as âncoras são lugares a ocupar, não de cada jogador).
    for (const e of [0, 1] as Equipa[]) if (!s.reposicao) this.reatribuir(e);
    // Camada 3: âncoras.
    const med = [0, 1].map((e) => medidasForma(s.equipas[e].formacao, this.papeis[e], s.equipas[e].mistura));
    const fj = [linhaForaDeJogo(s, 0), linhaForaDeJogo(s, 1)];
    const posBP = s.reposicao?.plano?.posicoes;
    for (const j of s.jogadores) {
      j.ancoraAntes = j.ancora;
      if (posBP?.[j.id]) { j.ancora = posBP[j.id]; continue; }
      const a = paraAbsoluto(j.equipa, ancora(s, j, this.papeis[j.equipa], med[j.equipa], fj[j.equipa]));
      // Falta de CT na fase: o jogador fica fora do sítio (a linha perde sincronia).
      const dv = desvioPosicao(this.semente, s.tick, j, s.equipas[j.equipa].defice);
      // Posicionamento do jogador: quão certinho está no sítio.
      const ep = erroPosicionamento(this.semente, s.tick, j, this.comGr[j.equipa]);
      j.ancora = { x: Math.max(1.5, Math.min(C.comprimento - 1.5, a.x + dv.x + ep.x)), y: Math.max(1.5, Math.min(C.largura - 1.5, a.y + dv.y + ep.y)) };
    }
    // Linhas vivas: quem sai da linha deixa um espaço que os colegas fecham.
    if (!posBP) for (const e of [0, 1] as Equipa[]) reorganizarLinha(s, e);
    const portador = this.jog(s.bola.dono);
    if (portador) s.estat.posse[portador.equipa]++;
    const pa = this.posses[this.posses.length - 1];
    if (pa) { const x = paraEquipa(pa.equipa, s.bola.p).x; if (x > pa.xMax) pa.xMax = x; pa.fim = s.tick; pa.passes = s.posse === pa.equipa ? s.passesSeguidos : pa.passes; }
    // Remate armado: quando acaba a preparação e ainda tem a bola, a bola parte.
    const prep = s.preparacao;
    if (prep && (!portador || portador.id !== prep.id || s.reposicao)) s.preparacao = null;
    else if (prep && portador && this.amagoRemate(portador)) { /* simulou o remate: volta a decidir */ }
    else if (prep && portador && s.tick >= prep.ate) {
      s.preparacao = null;
      const o = prep.escolha as Escolha;
      // No toque (DECISIONS 248): o passe vai para onde o receptor está agora (mexeu-se durante a preparação); se a linha
      // de um passe rasteiro ficou entretanto claramente fechada, o portador aborta e volta a decidir.
      let fechada = false;
      if (o.tipo !== 'REMATAR' && o.receptor && o.destino && o.tipo !== 'CRUZAMENTO' && dist(o.destino, o.receptor.p) < 4 && o.receptor.accao !== 'ATACAR_PROFUNDIDADE') {
        o.destino = { ...o.receptor.p };
        if (!o.aereo) { const d = dist(portador.p, o.destino); fechada = d > 2 && folgaPasse(s, portador.p, o.destino, velocidadePasse(d), portador.equipa) < GESTO.passe_aborta_folga; }
      }
      if (fechada) this.recebeu = s.tick - Math.round(tempoDecisao(s, portador) / TICK_S) + 2;
      else this.executarEscolha(portador, o);
    }
    if (!s.bolaExterna && portador && !s.reposicao && !s.preparacao && s.bola.dono === portador.id) {
      // Camada 5: o portador decide ao fim do tempo de decisão; a conduzir/driblar/proteger, revê a cada 0,5 s.
      const cd = s.conducao;
      // A preparação curta do gesto (DECISIONS 248) sobrepõe-se ao tempo de decisão: o corpo já se orienta enquanto decide.
      const rever = cd ? (s.tick - cd.desde) * dt >= PORTADOR.revisao_s || (cd.tipo !== 'PROTEGER' && dist(portador.p, cd.alvo) < 1.2) : (s.tick - this.recebeu) * dt >= Math.max(0, tempoDecisao(s, portador) - GESTO.passe_base);
      if (rever) this.decidirPortador(portador);
    }
    // Duelos: drible em curso e desarmes (também enquanto arma o remate ou um passe longo; num passe curto o pé já está a
    // chegar à bola e não há tempo para entrar — DECISIONS 248).
    const prepCurta = s.preparacao && !['REMATAR', 'PASSE_LONGO', 'MUDANCA_FLANCO', 'CRUZAMENTO', 'ALIVIAR'].includes((s.preparacao.escolha as Escolha).tipo);
    if (!s.bolaExterna && portador && !s.reposicao && s.bola.dono === portador.id && !prepCurta) this.duelos(portador);
    // Camada 7: quem vai à bola (receber, interceptar, bola solta, repor).
    if (!s.bolaExterna) this.tarefasBola();
    // Camada 4: acções sem bola.
    this.accoesSemBola();
    // Camada 6: movimento.
    this.mover();
    // Camada 7: bola e resolução.
    if (!s.bolaExterna) this.moverBola();
  }

  /**
   * Futebol Total (secção 8.2): a equipa reatribui os jogadores às posições (afectação: menor distância total, com
   * penalização para quem sai do seu sector). Quanto maior a liberdade posicional, mais se troca; com Decisões e
   * Posicionamento baixos, a reatribuição atrasa (e ficam buracos). Trocas por pares, a melhor primeiro.
   */
  private proxTroca: [number, number] = [0, 0];
  private reatribuir(e: Equipa) {
    const s = this.estado, eq = s.equipas[e], P = eq.param;
    if (P.liberdade < 0.5 || s.tick < this.proxTroca[e]) return;
    const meus = s.jogadores.filter((j) => j.equipa === e && j.chave !== 'GR');
    const media = meus.reduce((a, j) => a + (at(j, 'dec') + at(j, 'pos')) / 2, 0) / meus.length;
    this.proxTroca[e] = s.tick + Math.round((MARCAS.troca_base_s + (20 - media) / 10) / TICK_S);
    const sector = (pos: string) => (pos === 'GR' ? 0 : /^(DC|DD|DE|ALD|ALE)$/.test(pos) ? 1 : /^(MDC|MC|MO)$/.test(pos) ? 2 : 3);
    const lugarPos = (j: Jogador2D) => lugaresApp(eq.formacao)[j.lugar]?.pos ?? j.pos;
    const pen = (j: Jogador2D, lugarDe: Jogador2D) => Math.abs(sector(j.pos) - sector(lugarPos(lugarDe))) * MARCAS.troca_sector_m * (1 - P.liberdade);
    let melhor: { a: Jogador2D; b: Jogador2D; ganho: number } | null = null;
    for (let i = 0; i < meus.length; i++) for (let k = i + 1; k < meus.length; k++) {
      const a = meus[i], b = meus[k];
      const agora = dist(a.p, a.ancora) + dist(b.p, b.ancora) + pen(a, a) + pen(b, b);
      const trocado = dist(a.p, b.ancora) + dist(b.p, a.ancora) + pen(a, b) + pen(b, a);
      const ganho = agora - trocado;
      if (ganho > MARCAS.troca_ganho_m * (1.2 - P.liberdade) && (!melhor || ganho > melhor.ganho)) melhor = { a, b, ganho };
    }
    if (!melhor) return;
    const { a, b } = melhor;
    [a.lugar, b.lugar] = [b.lugar, a.lugar]; [a.chave, b.chave] = [b.chave, a.chave]; [a.papel, b.papel] = [b.papel, a.papel];
    [a.ancora, b.ancora] = [b.ancora, a.ancora]; [a.ancoraAntes, b.ancoraAntes] = [b.ancoraAntes, a.ancoraAntes];
    this.papeis[e] = this.papeisDe(e);
    this.ev('troca', e, a, b);
  }

  /** Mentalidade (−1 fechar … +1 arriscar) pela diferença no marcador e pelo minuto. */
  private actualizarMentalidade() {
    const s = this.estado, t = Math.min(1, (s.tick * TICK_S) / 5400), E = ESTADO_JOGO;
    for (const e of [0, 1] as Equipa[]) {
      const dif = s.estat.golos[e] - s.estat.golos[outra(e)];
      // Determinação (Prompt 13): a perder, a equipa determinada arrisca mais (até ±20% da reacção).
      const m = dif > 0 ? -Math.min(1, dif * (E.ganhar_base + E.ganhar_tempo * t)) : dif < 0 ? Math.min(1, -dif * (E.perder_base + E.perder_tempo * t) * (1 + 4 * this.determinacao[e])) : 0;
      const eq = s.equipas[e];
      if (Math.abs(m - eq.mentalidade) >= 0.25 || (m === 0 && eq.mentalidade !== 0)) this.ev('mentalidade', e, null, null, undefined, m < -0.5 ? 'FECHAR' : m < 0 ? 'SEGURAR' : m > 0.5 ? 'TUDO' : m > 0 ? 'ARRISCAR' : 'EQUILIBRIO');
      eq.mentalidade = m;
    }
  }

  /** Camada 5: avalia as opções, escolhe (softmax entre as 3 melhores) e executa. */
  private decidirPortador(j: Jogador2D) {
    const s = this.estado, b = s.bola, e = j.equipa;
    const op = avaliarPortador(s, j, this.semente);
    const o = escolher(op, `${this.semente}|${s.tick}|${j.id}|escolha`);
    if (!o) { this.recebeu = s.tick - Math.round(tempoDecisao(s, j) / TICK_S) + 5; return; }
    // Passe de primeira (R3): recebeu sob pressão; só se a escolha é um passe rasteiro com a linha limpa a bola sai já
    // no toque seguinte. Se não, volta ao tempo normal de recepção (não decide mais depressa por ter tentado).
    if (this.primeira?.id === j.id) {
      const pr = this.primeira; this.primeira = null;
      const longoP = o.tipo === 'PASSE_LONGO' || o.tipo === 'MUDANCA_FLANCO' || o.tipo === 'CRUZAMENTO' || o.tipo === 'ALIVIAR' || !!o.aereo;
      if (pr.tick >= s.tick - 1 && (o.tipo === 'PASSE_CURTO' || o.tipo === 'PASSE_PROGRESSIVO') && !longoP && !!o.receptor && o.sucesso >= PRIMEIRA.sucesso_min) o.primeira = true;
      else { this.recebeu = pr.recebeu; return; }
    }
    if (o.tipo === 'CONDUZIR' || o.tipo === 'DRIBLAR' || o.tipo === 'PROTEGER') {
      const ant = s.conducao;
      s.conducao = { tipo: o.tipo, alvo: o.destino ?? { ...j.p }, desde: s.tick, defensor: o.defensor?.id ?? null,
        finta: o.tipo === 'DRIBLAR' && o.defensor ? escolherFinta(j, o.defensor, `${this.semente}|${s.tick}|${j.id}|finta`) : null };
      if (o.tipo === 'PROTEGER') {
        // Protecção (D4): o tempo de protecção conta desde que começou (as revisões não o recomeçam).
        s.conducao.inicio = ant?.tipo === 'PROTEGER' ? ant.inicio ?? ant.desde : s.tick;
        if (ant?.tipo !== 'PROTEGER') this.ev('gesto', e, j, null, undefined, 'D4:INICIO');
        return;
      }
      // Condução (Anexo E3.1): D1 curta ou D2 em velocidade. Cada condução é um gesto (sorteado uma vez, com a tabela
      // E5); se continua do mesmo tipo, mantém o gesto, a cadência e o toque pesado que falta.
      const g = gestoConducao(s, j);
      if (ant && ant.tipo !== 'PROTEGER' && ant.gesto === g) {
        Object.assign(s.conducao, { gesto: g, periodo: ant.periodo, bola: ant.bola, falhaToque: ant.falhaToque, inicio: ant.inicio ?? ant.desde });
      } else {
        const r = ritmoConducao(j, g), ok = sucessoGesto(pConducao(s, j, g), `${this.semente}|${s.tick}|${j.id}|cond`);
        // O toque que sai pesado: um dos três seguintes.
        Object.assign(s.conducao, { gesto: g, periodo: r.periodo, bola: r.bola, inicio: s.tick, falhaToque: ok ? null : 1 + Math.floor(3 * this.r(`toquepesado|${j.id}`)) });
        this.registarGesto(g, j, ok);
      }
      return;
    }
    if (o.tipo === 'REMATAR') {
      // Armar o remate (DECISIONS 243): leva tempo — a Técnica e o ângulo entre o corpo e a baliza.
      const gx = e === 0 ? C.comprimento : 0, dir = Math.atan2(C.largura / 2 - j.p.y, gx - j.p.x);
      const ang = Math.abs(Math.atan2(Math.sin(dir - j.corpo), Math.cos(dir - j.corpo)));
      const t = GESTO.prep_base + GESTO.prep_tec * Math.max(0, 20 - at(j, 'tec')) + (GESTO.prep_angulo * ang) / Math.PI;
      const n = Math.max(1, Math.round(t / TICK_S));
      s.conducao = null;
      s.preparacao = { id: j.id, escolha: o, ate: s.tick + n };
      this.ev('preparacao', e, j, null, undefined, `REMATAR:${(n * TICK_S).toFixed(1)}`);
      return;
    }
    // Armar o passe (DECISIONS 248): a bola só sai quando o pé lhe chega — curto ~0,1 s, longo ~0,2–0,3 s; entretanto um
    // adversário colado pode desarmá-lo.
    const longo = o.tipo === 'PASSE_LONGO' || o.tipo === 'MUDANCA_FLANCO' || o.tipo === 'CRUZAMENTO' || o.tipo === 'ALIVIAR' || !!o.aereo;
    const attr = o.tipo === 'CRUZAMENTO' ? at(j, 'cru') : longo ? at(j, 'plo') : at(j, 'pas');
    const primeira = !!o.primeira;
    const t = primeira ? PRIMEIRA.prep_s : longo ? GESTO.passe_longo_base + GESTO.passe_longo_ponto * Math.max(0, 20 - attr) : GESTO.passe_base + GESTO.passe_pas * Math.max(0, 20 - attr);
    const n = Math.max(1, Math.round(t / TICK_S));
    s.conducao = null;
    s.preparacao = { id: j.id, escolha: o, ate: s.tick + n };
    this.ev('preparacao', e, j, null, o.destino ? { ...o.destino } : undefined, `${o.tipo}${o.aereo ? '_AR' : ''}:${(n * TICK_S).toFixed(1)}`);
  }

  /**
   * Amago de remate (DECISIONS 245): a armar o remate, com um defensor a fechar à frente, quem sabe simula — o defensor
   * pode comprar (atira-se ao bloqueio e fica batido) e o portador sai para o lado, para voltar a decidir.
   */
  private amagoRemate(c: Jogador2D): boolean {
    const s = this.estado, f = FINTAS.FAKE_REMATE;
    if ((s.preparacao?.escolha as Escolha | undefined)?.tipo !== 'REMATAR' || folgaFinta(c, f) < 0 || this.fakeFeito === `${c.id}|${s.preparacao?.ate}`) return false;
    const gx = c.equipa === 0 ? C.comprimento : 0, dir = Math.atan2(C.largura / 2 - c.p.y, gx - c.p.x);
    const d = s.jogadores.filter((o) => o.equipa !== c.equipa && o.chave !== 'GR' && s.tick >= o.ultrapassadoAte && dist(o.p, c.p) < FINTA.fake_m
      && Math.cos(Math.atan2(o.p.y - c.p.y, o.p.x - c.p.x) - dir) > 0.5).sort((a, b) => dist(a.p, c.p) - dist(b.p, c.p))[0];
    if (!d) return false;
    this.fakeFeito = `${c.id}|${s.preparacao?.ate}`;
    if (this.r(`fake|${c.id}`) > FINTA.fake_p * qualidadeFinta(c, f)) return false;
    s.preparacao = null;
    // Compra? O mesmo duelo do drible, com o bónus do amago.
    const pDef = pDefensorGanha(forcaDefesa(d, c), forcaDrible(c) + bonusFinta(c, d, 'FAKE_REMATE'));
    const ux = Math.cos(dir), uy = Math.sin(dir), lado = (d.p.x - c.p.x) * -uy + (d.p.y - c.p.y) * ux >= 0 ? -1 : 1;
    const alvo = { x: Math.max(0.5, Math.min(C.comprimento - 0.5, c.p.x + ux * 1.5 - uy * lado * f.lateral)), y: Math.max(0.5, Math.min(C.largura - 0.5, c.p.y + uy * 1.5 + ux * lado * f.lateral)) };
    this.ev('finta', c.equipa, c, d, { ...alvo }, 'FAKE_REMATE');
    if (this.r(`fakeok|${d.id}`) >= pDef) {
      d.ultrapassadoAte = s.tick + Math.round((FINTA.comprou_s + 0.4) / TICK_S); // trava no movimento, com a travagem possível
      s.estat.dribles[c.equipa]++;
      this.ev('drible', c.equipa, c, d, undefined, 'FAKE_REMATE:COMPROU');
    }
    s.conducao = { tipo: 'CONDUZIR', alvo, desde: s.tick, defensor: null };
    this.recebeu = s.tick;
    return true;
  }

  /** Executa a escolha do portador (remate ou passe de qualquer tipo). */
  private executarEscolha(j: Jogador2D, o: Escolha) {
    const s = this.estado, b = s.bola, e = j.equipa;
    s.conducao = null;
    this.versaoBola++;
    b.dono = null; b.ultimo = j.id; b.equipaUltima = e; b.tickUltimo = s.tick;
    if (o.tipo === 'REMATAR') {
      // O xG é o do momento em que a bola parte (depois da preparação, a posição e a pressão já são outras).
      const xg = xgEstimado(s, j);
      const r = executarRemate(s, j, this.semente);
      b.v = r.v; b.vz = r.vz; b.z = 0.2; b.passe = null;
      b.remate = { de: j.id, xg, tick: s.tick };
      s.estat.remates[e]++; s.estat.xg[e] += xgCom(xg, s.equipas[e].golos);
      j.corpo = Math.atan2(b.v.y, b.v.x);
      if (r.gesto) this.registarGesto(r.gesto.id, j, r.gesto.limpo);
      this.ev('remate', e, j, null, undefined, r.gesto?.id, xgCom(xg, s.equipas[e].golos));
      return;
    }
    const r = executarBola(s, j, o, this.semente);
    b.v = r.v; b.vz = r.vz; b.z = r.vz > 0 ? 0.1 : 0; b.remate = null;
    if (r.gesto) this.registarGesto(r.gesto.id, j, r.gesto.limpo, o.receptor ?? null);
    b.passe = { de: j.id, para: o.receptor?.id ?? '', destino: o.destino!, tick: s.tick, tipo: o.tipo, aereo: !!o.aereo, foraDeJogo: !!o.foraDeJogo };
    // Um alívio não conta como passe (como nas estatísticas reais).
    const ePasse = o.tipo !== 'ALIVIAR';
    if (ePasse) s.estat.passes[e]++;
    if (ePasse && (o.aereo || dist(j.p, o.destino!) > 30)) s.estat.passesLongos[e]++;
    if (o.tipo === 'CRUZAMENTO') s.estat.cruzamentos[e]++;
    j.corpo = Math.atan2(b.v.y, b.v.x);
    // Passe para trás: gatilho de pressão e a linha adversária sobe (secção 9.1).
    if (paraEquipa(e, o.destino!).x < paraEquipa(e, j.p).x - 5) {
      this.passeAtras = { equipa: e, tick: s.tick };
      s.equipas[outra(e)].subirAte = s.tick + Math.round(LINHA.passe_atras_s / TICK_S);
    }
    this.ev(o.tipo === 'CRUZAMENTO' ? 'cruzamento' : o.tipo === 'ALIVIAR' ? 'alivio' : 'passe', e, j, o.receptor ?? null, o.destino, o.tipo + (o.aereo ? '_AR' : ''), o.sucesso);
  }

  /**
   * Toque pesado (condução falhada, Anexo E3.1): na D1 a bola foge 0,9 m+ e só conta com um adversário perto (sem
   * ninguém, o portador apanha-a sem perder nada); na D2 fica longa e solta, e o portador perde 10–20 % da velocidade.
   */
  private toquePesado(c: Jogador2D): boolean {
    const s = this.estado, b = s.bola, cd = s.conducao!;
    cd.falhaToque = null;
    const d1 = cd.gesto !== 'D2';
    if (d1 && advMaisPerto(s, c) > CONDUCAO.d1_adv_m) return false;
    const v = hyp(c.v.x, c.v.y) + (d1 ? CONDUCAO.d1_pesado_ms : CONDUCAO.d2_pesado_ms), a = c.corpo + 0.25 * normal(`${this.semente}|${s.tick}|${c.id}|pesado`);
    b.dono = null; b.v = { x: Math.cos(a) * v, y: Math.sin(a) * v }; b.z = 0; b.vz = 0;
    b.ultimo = c.id; b.equipaUltima = c.equipa; b.tickUltimo = s.tick; b.passe = null; b.remate = null;
    s.conducao = null; this.versaoBola++;
    if (!d1) { const [p0, p1] = CONDUCAO.d2_perda, f = 1 - (p0 + (p1 - p0) * this.r(`d2perda|${c.id}`)); c.v = { x: c.v.x * f, y: c.v.y * f }; }
    this.ev('gesto', c.equipa, c, null, undefined, `${d1 ? 'D1' : 'D2'}:PESADO`);
    return true;
  }

  /** Duelos com o portador: o drible em curso e as tentativas de desarme (secção 9.2). */
  private duelos(c: Jogador2D) {
    const s = this.estado, cd = s.conducao;
    // Drible: ao passar pelo defensor escolhido, resolve-se o duelo uma vez.
    if (cd?.tipo === 'DRIBLAR' && cd.defensor) {
      const d = this.jog(cd.defensor);
      // A finta começa um pouco antes do duelo: o gesto vê-se e o portador muda de lado (DECISIONS 245).
      if (d && cd.finta && !cd.fintaFeita && dist(d.p, c.p) < FINTA.inicio_m) {
        cd.fintaFeita = true;
        const f = FINTAS[cd.finta], ux = (d.p.x - c.p.x) / (dist(d.p, c.p) || 1), uy = (d.p.y - c.p.y) / (dist(d.p, c.p) || 1);
        const lado = (cd.alvo.x - c.p.x) * -uy + (cd.alvo.y - c.p.y) * ux >= 0 ? 1 : -1;
        cd.alvo = { x: Math.max(0.5, Math.min(C.comprimento - 0.5, cd.alvo.x - uy * lado * f.lateral)), y: Math.max(0.5, Math.min(C.largura - 0.5, cd.alvo.y + ux * lado * f.lateral)) };
        this.ev('finta', c.equipa, c, d, { ...cd.alvo }, cd.finta);
      }
      if (d && dist(d.p, c.p) < DUELO.desarme_m && s.tick >= d.ultrapassadoAte) {
        cd.defensor = null;
        d.proxDesarme = s.tick + 8;
        const f = cd.finta ? FINTAS[cd.finta] : null;
        const bonus = cd.finta ? bonusFinta(c, d, cd.finta) : 0;
        // Uma finta arriscada mal executada dá mais hipóteses ao defensor.
        const pDef = Math.min(DUELO.max, pDefensorGanha(forcaDefesa(d, c), forcaDrible(c) + bonus) + (f ? f.risco * 0.15 * (1 - qualidadeFinta(c, f)) : 0));
        const r = this.r(`drible|${c.id}`);
        if (r < pDef) { this.desarmeCerto(d, c); return; }
        d.ultrapassadoAte = s.tick + 8;
        // Comprou a finta: batido mais tempo e desequilibrado para o lado errado.
        let comprou = false;
        if (f && r - pDef > FINTA.comprou_margem) {
          comprou = true;
          d.ultrapassadoAte += Math.round(FINTA.comprou_s / TICK_S);
          const vx = cd.alvo.x - c.p.x, vy = cd.alvo.y - c.p.y, l = hyp(vx, vy) || 1;
          d.p = { x: d.p.x - (vy / l) * FINTA.comprou_m * (this.r(`lado|${d.id}`) < 0.5 ? 1 : -1), y: d.p.y + (vx / l) * FINTA.comprou_m * (this.r(`lado|${d.id}`) < 0.5 ? 1 : -1) };
        }
        s.estat.dribles[c.equipa]++;
        this.ev('drible', c.equipa, c, d, undefined, cd.finta ? `${cd.finta}${comprou ? ':COMPROU' : ''}` : undefined);
        // Batido pela finta, o defensor pode derrubá-lo (falta táctica ou por trás).
        if (f && this.r(`faltafinta|${d.id}`) < FINTA.falta_batido * factorFaltas(at(d, 'agr'), oculto2D(d, 'jsu'), at(d, 'des')) * this.escalaFalta(d, c)) { this.falta(d, c); return; }
      }
    }
    // Desarmes: quem está a menos de 1,5 m e pode (uma tentativa a cada 0,5 s, conforme a Agressividade).
    for (const d of s.jogadores) {
      // O guarda-redes só sai aos pés do portador dentro da sua área.
      const grSai = d.chave === 'GR' && naPropriaArea(d) && naPropriaArea(d, c.p);
      // Na condução em velocidade (D2) a bola vai longe do pé: quem chega à bola pode intercepá-la.
      const naBola = s.conducao?.gesto === 'D2' && dist(d.p, s.bola.p) < CONDUCAO.d2_intercepta_m && dist(d.p, s.bola.p) < dist(d.p, c.p);
      if (d.equipa === c.equipa || (d.chave === 'GR' && !grSai) || s.tick < d.ultrapassadoAte || s.tick < d.proxDesarme || (dist(d.p, c.p) > DUELO.desarme_m && !naBola)) continue;
      // Na própria área entra-se já (o perigo não espera): tenta mais e mais vezes.
      const naArea = naPropriaArea(d, c.p);
      d.proxDesarme = s.tick + Math.round((naArea ? DUELO.intervalo_area_s : DUELO.intervalo_s) / TICK_S);
      // Faltas (Prompt 13): agressividade, jogo sujo e desarme; o GR excêntrico sai mais aos pés.
      const tentar = (DUELO.tentar_base + DUELO.tentar_agr * (at(d, 'agr') - 10)) * (grSai ? factorExcentricidade(at(d, 'exc')) : 1) + (d.accao === 'PRESSIONAR' ? DUELO.tentar_pressao : 0) + (naArea ? DUELO.tentar_area : 0);
      if (this.r(`tentar|${d.id}`) > tentar) continue;
      // O portador defende-se com Drible, Técnica e Força; a proteger e de costas, melhor.
      const deCostas = Math.cos(c.corpo - Math.atan2(d.p.y - c.p.y, d.p.x - c.p.x)) < -0.3;
      const ata = 0.6 * accao(c, 'drible') + 0.4 * accao(c, 'choque') + (s.conducao?.tipo === 'PROTEGER' ? DUELO.proteger_bonus : 0) + (deCostas ? DUELO.costas_bonus : 0);
      const forcaDef = grSai ? accao(d, 'isolado', 'def') : forcaDefesa(d, c);
      let pDef = pDefensorGanha(forcaDef + (naBola ? DUELO.proteger_bonus : 0), ata);
      // Protecção (D4, Anexo E3.1): o duelo é o gesto da tabela E5 (Força, Equilíbrio, Técnica e o peso relativo); passado
      // o tempo máximo de protecção (2–4 s), o defensor ganha a posição.
      const d4 = s.conducao?.tipo === 'PROTEGER';
      if (d4) {
        const tMax = RECEPCAO_GESTO.d4_max_s[0] + (RECEPCAO_GESTO.d4_max_s[1] - RECEPCAO_GESTO.d4_max_s[0]) * Math.max(0, Math.min(1, (at(c, 'equ') + at(c, 'res') - 2) / 38));
        const gasto = (s.tick - (s.conducao!.inicio ?? s.conducao!.desde)) * TICK_S > tMax;
        pDef = 1 - pGesto('D4', c, MOD_GESTO.d4_peso * (at(c, 'for') - at(d, 'for')) / 10 - (gasto ? 0.25 : 0));
      }
      const ganhou = this.r(`desarme|${d.id}`) < pDef;
      if (d4) this.registarGesto('D4', c, !ganhou, d);
      // Protecção perdida: muitas vezes é falta (o defensor entra por trás).
      if (d4 && ganhou && this.r(`d4falta|${d.id}`) < RECEPCAO_GESTO.d4_falta * this.escalaFalta(d, c)) { this.falta(d, c); return; }
      if (ganhou) {
        // Mesmo um desarme certo pode ser falta (sobretudo de trás ou de lado, e com Agressividade alta).
        if (this.r(`faltaok|${d.id}`) < DUELO.falta_desarme_certo * (deCostas ? 2 : 1) * factorFaltas(at(d, 'agr'), oculto2D(d, 'jsu'), at(d, 'des')) * this.escalaFalta(d, c)) { this.falta(d, c); return; }
        this.desarmeCerto(d, c); return;
      }
      // Falhou: fica ultrapassado; pode ter feito falta.
      const [u0, u1] = DUELO.ultrapassado_s;
      d.ultrapassadoAte = s.tick + Math.round((u0 + (u1 - u0) * this.r(`ultra|${d.id}`)) / TICK_S);
      const pFalta = (DUELO.falta_base + DUELO.falta_falhou) * factorFaltas(at(d, 'agr'), oculto2D(d, 'jsu'), at(d, 'des'));
      if (this.r(`falta|${d.id}`) < pFalta * this.escalaFalta(d, c)) { this.falta(d, c); return; }
      return;
    }
  }

  private desarmeCerto(d: Jogador2D, c: Jogador2D) {
    const s = this.estado, b = s.bola;
    s.estat.desarmes[d.equipa]++;
    this.ev('desarme', d.equipa, d, c);
    if (this.r(`fica|${d.id}`) < DUELO.fica_com_bola) { this.darBola(d, false); return; }
    // A bola fica solta: sai do pé do portador para o lado, a 3–5 m/s.
    const ang = Math.atan2(c.p.y - d.p.y, c.p.x - d.p.x) + (this.r(`lado|${d.id}`) < 0.5 ? 1 : -1) * (0.6 + 0.8 * this.r(`ang|${d.id}`));
    const v = 3 + 2 * this.r(`v|${d.id}`);
    b.dono = null; b.v = { x: Math.cos(ang) * v, y: Math.sin(ang) * v }; b.z = 0; b.vz = 0; b.ultimo = d.id; b.equipaUltima = d.equipa; b.tickUltimo = s.tick;
    b.passe = null; b.remate = null; s.conducao = null;
    this.versaoBola++;
  }

  /** Quanto a zona, o amarelo e as faltas já feitas pela equipa mexem na probabilidade de falta de d sobre c. */
  private escalaFalta(d: Jogador2D, c: Jogador2D): number {
    const s = this.estado, K = CARTOES;
    const zona = naGrandeArea(d.equipa, c.p) ? K.falta_area : paraEquipa(c.equipa, c.p).x < K.zona_perigo_x ? K.escala_faltas : K.escala_perigo;
    // Uma equipa com faltas a mais para o tempo de jogo passa a conter-se (árbitro e treinador avisam).
    const excesso = s.estat.faltas[d.equipa] - (K.contencao_folga + (K.contencao_90 * s.tick) / 54000);
    return zona * (d.amarelos ? K.com_amarelo : 1) * (excesso > 0 ? Math.max(K.contencao_min, 1 - excesso * K.contencao_por_falta) : 1);
  }

  /** Falta: livre para a equipa do portador no sítio (as bolas paradas completas e os cartões são da Fase 5). */
  private falta(d: Jogador2D, c: Jogador2D) {
    const s = this.estado;
    s.estat.faltas[d.equipa]++;
    this.ev('falta', d.equipa, d, c);
    const penalti = naGrandeArea(d.equipa, c.p);
    // Cartões (secção 2.2: lances sempre mostrados incluem o vermelho).
    const k = cartao(s, d, c, `${this.semente}|${s.tick}|${d.id}`, penalti);
    if (k) {
      const segundo = k === 'AMARELO' && (d.amarelos ?? 0) >= 1;
      if (k === 'AMARELO') { d.amarelos = (d.amarelos ?? 0) + 1; s.estat.amarelos[d.equipa]++; }
      this.ev('cartao', d.equipa, d, null, undefined, segundo ? 'SEGUNDO_AMARELO' : k);
      if (k === 'VERMELHO' || segundo) this.expulsar(d);
    }
    if (penalti) {
      s.estat.penaltis[c.equipa]++;
      this.ev('penalti', c.equipa, c, d);
      this.iniciarReposicao('penalti', c.equipa, paraAbsoluto(c.equipa, { x: C.comprimento - 11, y: C.largura / 2 }), c);
      return;
    }
    this.iniciarReposicao('livre', c.equipa, { ...c.p }, c);
  }

  /**
   * Substituição (17/12/2026, centro de jogo): quem entra ocupa o lugar, a posição e o papel de quem sai, no mesmo sítio
   * do campo. Só com a bola parada (o chamador espera por uma reposição). Devolve false se quem sai já não está em campo.
   */
  substituir(saiId: string, b: JogadorBase2D): boolean {
    const s = this.estado, j = s.jogadores.find((o) => o.id === saiId);
    if (!j) return false;
    const e = j.equipa;
    Object.assign(j, { id: b.id, nome: b.nome, numero: b.numero, attrs: b.attrs, attrsBase: undefined, ocultos: b.ocultos, peFraco: b.peFraco, peForte: b.peForte,
      condicao: b.condicao ?? 1, limCansado: null, aparencia: b.aparencia, amarelos: 0, sprintTicks: 0, salto: null, ultrapassadoAte: 0, intencao: undefined });
    const bola = s.bola, troca = (x: string | null | undefined) => (x === saiId ? b.id : x);
    bola.dono = troca(bola.dono) ?? null; bola.ultimo = troca(bola.ultimo) ?? null;
    if (bola.passe) bola.passe.para = troca(bola.passe.para) as string;
    if (s.reposicao) s.reposicao.marcador = troca(s.reposicao.marcador) as string;
    if (s.preparacao?.id === saiId) s.preparacao = null;
    for (const o of s.jogadores) if (o.marcado === saiId) o.marcado = b.id;
    this.chaveAtr[e] = '';
    this.actualizarAtributos(e);
    const js = s.jogadores.filter((o) => o.equipa === e), gr = js.find((o) => o.chave === 'GR');
    this.comGr[e] = gr ? factorComunicacao(at(gr, 'com')) : 1;
    this.determinacao[e] = factorDeterminacao(js.reduce((x, o) => x + at(o, 'det'), 0) / Math.max(1, js.length));
    this.registo.push({ tick: s.tick, tipo: 'substituicao', equipa: e, jogador: b.id, outro: saiId, x: j.p.x, y: j.p.y });
    return true;
  }

  /** Lesão durante o jogo (decidida fora do motor): fica registada; quem continua a jogar lesionado perde condição. */
  lesao(id: string, continua: boolean) {
    const s = this.estado, j = s.jogadores.find((o) => o.id === id);
    if (!j) return;
    this.registo.push({ tick: s.tick, tipo: 'lesao', equipa: j.equipa, jogador: id, x: j.p.x, y: j.p.y });
    if (continua) { j.condicao *= TREINADOR_2D.lesao_continua_condicao; j.limCansado = null; }
  }

  /** Expulsão: o jogador sai do campo e a equipa joga com menos um (o lugar dele fica por ocupar). */
  private expulsar(j: Jogador2D) {
    const s = this.estado;
    s.estat.vermelhos[j.equipa]++;
    this.ev('expulsao', j.equipa, j);
    s.jogadores = s.jogadores.filter((o) => o !== j);
    for (const o of s.jogadores) if (o.marcado === j.id) o.marcado = null;
    if (s.bola.dono === j.id) s.bola.dono = null;
  }

  /** Bater a bola parada planeada: cruzamento à zona da variante, canto curto, livre directo ou penálti. */
  private baterBolaParada(m: Jogador2D, plano: PlanoBolaParada) {
    const s = this.estado, b = s.bola, e = m.equipa;
    const receptor = plano.receptor ? this.jog(plano.receptor) : null;
    if (plano.tipo === 'canto' || plano.tipo === 'livre_cruzado') {
      if (!plano.alvo || !receptor) return;
      const curto = plano.variante === 'curto' || plano.variante === 'entrada_area';
      const o: Escolha = { tipo: curto ? 'PASSE_CURTO' : 'CRUZAMENTO', pontuacao: 0, sucesso: 0.7, valor: 0, receptor, destino: { ...receptor.p }, aereo: !curto, altura: BOLA_PARADA.altura_cruzamento };
      this.executarEscolha(m, o);
      // Cruzamento de bola parada: o atacante ataca a bola em corrida (vantagem no duelo aéreo, ver moverBola).
      if (!curto && s.bola.passe) s.bola.passe.bolaParada = true;
      return;
    }
    // Remates de bola parada.
    this.versaoBola++;
    b.dono = null; b.ultimo = m.id; b.equipaUltima = e; b.tickUltimo = s.tick; b.passe = null; s.conducao = null;
    const golo = paraAbsoluto(e, { x: C.comprimento, y: C.largura / 2 });
    const q = (y: number) => paraAbsoluto(e, { x: C.comprimento, y: C.largura / 2 + y });
    let alvo: V2, v: number, zAlvo: number, efeito = 0;
    if (plano.tipo === 'penalti') {
      const lado = plano.lado ?? 1;
      alvo = plano.resultado === 'golo' ? q(lado * 2.6) : plano.resultado === 'fora' ? q(lado * 4.4) : q(lado * 0.9);
      v = plano.resultado === 'defesa' ? 19 : 24; zAlvo = plano.resultado === 'fora' ? 1.5 : 0.6;
      b.remate = { de: m.id, xg: 0.76, tick: s.tick, tipo: 'PENALTI', forcado: plano.resultado };
      s.estat.xg[e] += 0.76;
    } else {
      // Livre directo: ao canto mais longe do GR, por cima/ao lado da barreira; a barreira pode bloquear.
      const gr = s.jogadores.find((o) => o.equipa !== e && o.chave === 'GR');
      const grY = gr ? paraEquipa(e, gr.p).y - C.largura / 2 : 0;
      const attr = accao(m, 'livre'); // acção "livre directo" (livres, técnica, compostura)
      const sigma = BOLA_PARADA.livre_erro_base + BOLA_PARADA.livre_erro_ponto * Math.max(0, 20 - attr);
      const base = q((grY > 0 ? -1 : 1) * BOLA_PARADA.livre_y_canto);
      const ang = Math.atan2(base.y - b.p.y, base.x - b.p.x) + sigma * normal(`${this.semente}|${s.tick}|livre`);
      const dd = dist(b.p, base);
      alvo = { x: b.p.x + Math.cos(ang) * dd, y: b.p.y + Math.sin(ang) * dd };
      v = BOLA_PARADA.livre_v; zAlvo = BOLA_PARADA.livre_z_baliza + sigma * 8 * normal(`${this.semente}|${s.tick}|livre|z`);
      const bloqueia = this.r('barreira') < BOLA_PARADA.barreira_bloqueia;
      b.remate = { de: m.id, xg: 0.06, tick: s.tick, tipo: 'LIVRE', ignorar: bloqueia ? [] : plano.barreira };
      if (bloqueia && plano.barreira?.length) { const w = this.jog(plano.barreira[0]); if (w) { alvo = { ...w.p }; zAlvo = 0.8; } }
      else {
        // Efeito (Anexo C, C2/C4): a bola sai para o lado de fora da barreira e curva para o alvo.
        const bar = (plano.barreira ?? []).map((id) => this.jog(id)).filter((w): w is Jogador2D => !!w);
        const dx = alvo.x - b.p.x, dy = alvo.y - b.p.y, l = hyp(dx, dy) || 1;
        const lado = bar.length ? (bar.reduce((a, w) => a + (w.p.x - b.p.x) * (-dy / l) + (w.p.y - b.p.y) * (dx / l), 0) >= 0 ? 1 : -1) : (this.r('efeito') < 0.5 ? 1 : -1);
        efeito = lado * BOLA_PARADA.livre_efeito;
      }
      s.estat.livresDirectos[e]++; s.estat.xg[e] += 0.06;
    }
    void golo;
    // Velocidade e subida para chegar ao alvo à altura pretendida (o ar trava pouco a esta distância).
    const d = dist(b.p, alvo), t = d / v;
    b.v = { x: ((alvo.x - b.p.x) / d) * v, y: ((alvo.y - b.p.y) / d) * v };
    b.vz = (zAlvo + 0.5 * BOLA.g * t * t) / t; b.z = 0.1;
    if (efeito) {
      // Com efeito, a pontaria compensa a curva: simula a trajectória e corrige o ângulo até cruzar a linha no alvo.
      let ang = Math.atan2(b.v.y, b.v.x);
      for (let it = 0; it < 4; it++) {
        let st = { p: b.p, v: { x: Math.cos(ang) * v, y: Math.sin(ang) * v }, z: 0.1, vz: b.vz, efeito };
        for (let k = 0; k < 150 && (st.p.x - alvo.x) * (b.p.x - alvo.x) > 0; k++) st = { ...avancarBola3D(st, 0.02), efeito };
        const erro = st.p.y - alvo.y;
        if (Math.abs(erro) < 0.05) break;
        ang -= Math.max(-0.3, Math.min(0.3, erro / (d * Math.cos(ang))));
      }
      b.v = { x: Math.cos(ang) * v, y: Math.sin(ang) * v };
      b.efeito = efeito; b.efeitoTick = s.tick;
    }
    s.estat.remates[e]++;
    m.corpo = Math.atan2(b.v.y, b.v.x);
    this.ev('remate', e, m, null, undefined, b.remate.tipo, b.remate.xg);
  }

  /** Intervalo (45 min): os jogadores recuperam um pouco, voltam às posições e a outra equipa dá a saída. */
  private intervalo() {
    const s = this.estado, b = s.bola, sai = outra(this.posseInicial);
    for (const j of s.jogadores) { j.condicao = Math.min(1, j.condicao + CANSACO.intervalo); actualizarQuebra(j); j.v = { x: 0, y: 0 }; j.intencao = { x: 0, y: 0 }; j.tarefaBola = null; j.alvoBola = null; }
    b.p = { x: C.comprimento / 2, y: C.largura / 2 };
    const pl = s.jogadores.filter((j) => j.equipa === sai && j.chave !== 'GR').sort((x, y) => paraEquipa(sai, y.ancora).x - paraEquipa(sai, x.ancora).x)[0];
    this.ev('intervalo', sai, null);
    this.iniciarReposicao('saida', sai, { ...b.p }, pl);
    for (const j of s.jogadores) {
      // Cada um no seu meio-campo, perto da âncora.
      const q = paraEquipa(j.equipa, j.ancora);
      j.p = paraAbsoluto(j.equipa, { x: Math.min(q.x, C.comprimento / 2 - 1), y: q.y });
    }
    pl.p = { x: C.comprimento / 2 + (sai === 0 ? -0.5 : 0.5), y: C.largura / 2 };
  }

  private iniciarReposicao(tipo: Reposicao2D['tipo'], equipa: Equipa, local: V2, marcador: Jogador2D) {
    const s = this.estado, b = s.bola;
    b.dono = null; b.v = { x: 0, y: 0 }; b.z = 0; b.vz = 0; b.passe = null; b.remate = null; s.conducao = null;
    s.reposicao = { tipo, equipa, local, marcador: marcador.id, desde: s.tick };
    // Fase 5: cantos, livres perigosos e penáltis têm um plano (quem marca, variante, posições de todos).
    // Jogadas ensaiadas de bola parada (canto curto, cabeça ao 1.º poste, arremesso longo, bloco defensivo).
    const jbp = jogadasBolaParada(s, s.reposicao, this.semente);
    for (const x of jbp) this.ev('jogada', x.e, null, null, undefined, x.jg.id);
    const variante = jbp.find((x) => x.e === equipa)?.jg.variante;
    const plano = planear(s, s.reposicao, this.semente, variante);
    if (plano) { s.reposicao.plano = plano; s.reposicao.marcador = plano.executor; }
    this.versaoBola++;
    if (s.posse !== equipa) { this.novaPosse(equipa, false); s.estat.sequencias.push(s.passesSeguidos); s.posse = equipa; s.passesSeguidos = 0; s.posseDesde = s.tick; this.atribuirMarcacoes(outra(equipa)); }
  }

  /** Camada 7: para cada equipa, quem chega primeiro à bola vai lá; os outros seguem a sua acção. */
  private tarefasBola() {
    const s = this.estado, b = s.bola;
    if (!b.dono && !s.reposicao && s.tick % 2 === 1 && this.versaoCalc === this.versaoBola) return;
    this.versaoCalc = this.versaoBola;
    for (const j of s.jogadores) if (j.tarefaBola !== 'repor') { j.tarefaBola = null; j.alvoBola = null; }
    if (s.reposicao) { const m = this.jog(s.reposicao.marcador); if (m) { m.tarefaBola = 'repor'; m.alvoBola = s.reposicao.local; } return; }
    for (const j of s.jogadores) if (j.tarefaBola === 'repor') { j.tarefaBola = null; j.alvoBola = null; }
    if (b.dono) return;
    let traj = preverTrajectoria(b.p, b.v, b.z, b.vz, b.giro);
    if (!traj.length) traj = [{ t: TICK_S, p: b.p, z: b.z, s: 0 }];
    const fim = traj[traj.length - 1].p;
    // Bola pelo ar a subir: quem a recebe só a pode jogar depois do ponto mais alto (na descida ou depois de cair).
    let apice = 0;
    if (b.vz > 0) { apice = traj.findIndex((q, k) => k > 0 && q.z < traj[k - 1].z); if (apice < 0) apice = 0; }
    const trajDescida = apice > 0 ? traj.slice(apice) : traj;
    const bloqueado = (j: Jogador2D) => (j.id === b.ultimo && s.tick - b.tickUltimo < TICKS_SEM_RETOQUE) || s.tick < j.ultrapassadoAte;
    const emPasse = !!b.passe, emRemate = !!b.remate;
    for (const e of [0, 1] as Equipa[]) {
      // No remate, quem rematou e os colegas não vão à bola (só às sobras, quando ela já vem devagar).
      if (emRemate && e === b.equipaUltima && hyp(b.v.x, b.v.y) > 8) continue;
      let melhor: { j: Jogador2D; t: number; p: V2 } | null = null;
      for (const j of s.jogadores) {
        if (j.equipa !== e || bloqueado(j)) continue;
        const gr = j.chave === 'GR' && naPropriaArea(j);
        // Quem recebe um passe da sua equipa vai onde a bola já vem baixa (pé ou peito); o adversário disputa de cabeça.
        const pe = emPasse && e === b.equipaUltima, zMax = pe ? BOLA.z_pe : zCabeca(j);
        const q = gr ? pontoIntercepcao(j, traj, 0, GR.z_max, GR.alcance_base + GR.alcance_agi * at(j, 'agi')) : pontoIntercepcao(j, pe ? trajDescida : traj, 0, zMax);
        if (q && (!melhor || q.t < melhor.t)) melhor = { j, t: q.t, p: q.p };
      }
      if (melhor) {
        melhor.j.tarefaBola = emPasse && e === b.equipaUltima ? 'receber' : emPasse || emRemate ? 'interceptar' : 'bola_solta';
        melhor.j.alvoBola = melhor.p;
      } else if (!emRemate && (!emPasse || e === b.equipaUltima)) {
        const j = s.jogadores.filter((o) => o.equipa === e && !bloqueado(o) && o.chave !== 'GR').sort((x, y) => tempoChegada(x, fim) - tempoChegada(y, fim))[0];
        if (j) { j.tarefaBola = 'bola_solta'; j.alvoBola = fim; }
      }
    }
  }

  /** Camada 4: acções sem bola, com compromisso (decisão a cada 0,33–0,66 s, desfasada; mínimo 1 s por acção). */
  private accoesSemBola() {
    const s = this.estado;
    if (s.bolaExterna) { this.accoesFase1(); return; }
    // O contexto só se calcula para a equipa em que alguém decide neste tick (é puro: o mesmo resultado, menos trabalho).
    const decide = [false, false];
    if (!s.reposicao) for (const j of s.jogadores) if (j.id !== s.bola.dono && s.tick >= j.proxDecisao) decide[j.equipa] = true;
    const cx: (ContextoEquipa | null)[] = ([0, 1] as Equipa[]).map((e) => !decide[e] ? null : contextoEquipa(s, e, {
      passeAtras: this.passeAtras.equipa !== e && s.tick - this.passeAtras.tick < 20,
      mauToque: this.mauToque.equipa !== e && s.tick - this.mauToque.tick < 15,
    }));
    for (const j of s.jogadores) {
      if (j.id === s.bola.dono) continue;
      if (s.reposicao) { if (j.accao !== 'MANTER_POSICAO') { j.accao = 'MANTER_POSICAO'; j.accaoDesde = s.tick; j.alvoAccao = null; } continue; }
      const livre = s.tick - j.accaoDesde >= TICKS_ACCAO || j.accaoDesde < s.posseDesde;
      // Fim da recuperação (chegou à zona).
      if (j.accao === 'RECUPERAR' && dist(j.p, j.ancora) < RECUPERAR_SAI && livre) { j.accao = 'MANTER_POSICAO'; j.accaoDesde = s.tick; j.alvoAccao = null; }
      if (s.tick < j.proxDecisao) continue;
      const per = COMPROMISSO_2D.periodo_min_s + (COMPROMISSO_2D.periodo_max_s - COMPROMISSO_2D.periodo_min_s) * aleatorio(`${this.semente}|${j.id}|${s.tick}|per`);
      j.proxDecisao = s.tick + Math.max(1, Math.round(per / TICK_S));
      const outrosApoio = s.jogadores.filter((o) => o !== j && o.equipa === j.equipa && o.accao === 'OFERECER_APOIO' && o.alvoAccao).map((o) => o.alvoAccao!);
      const cands = candidatas(s, j, cx[j.equipa]!, outrosApoio);
      if (!cands.length) continue;
      const melhor = cands.reduce((a, c) => (c.u > a.u ? c : a));
      const actual = cands.find((c) => c.a === j.accao);
      const trocar = !actual || (livre && melhor.u >= actual.u * COMPROMISSO_2D.trocar_factor);
      if (trocar && melhor.a !== j.accao) {
        // A contagem da equipa actualiza-se logo (dois a decidir no mesmo tick não ultrapassam os limites).
        const ct = cx[j.equipa]!.contagem;
        ct[j.accao] = (ct[j.accao] ?? 1) - 1; ct[melhor.a] = (ct[melhor.a] ?? 0) + 1;
        j.accao = melhor.a; j.accaoDesde = s.tick; j.alvoAccao = melhor.alvo; j.pontuacao = melhor.u; j.marcado = melhor.marcado ?? j.marcado;
        continue;
      }
      // Mesma acção: o alvo só muda se mudar mais de 2 m.
      if (actual && actual.alvo && (!j.alvoAccao || dist(actual.alvo, j.alvoAccao) > COMPROMISSO_2D.alvo_m)) { j.alvoAccao = actual.alvo; j.pontuacao = actual.u; }
      if (actual?.marcado) j.marcado = actual.marcado;
    }
  }

  /** Modo da Fase 1 (bola externa): manter a posição e recuperar na transição. */
  private accoesFase1() {
    const s = this.estado;
    for (const j of s.jogadores) {
      const fase = s.equipas[j.equipa].fase, d = dist(j.p, j.ancora);
      const livre = s.tick - j.accaoDesde >= 8;
      const nova = j.accao === 'RECUPERAR' ? (d < RECUPERAR_SAI || fase !== 'TRANS_ATQ_DEF' ? 'MANTER_POSICAO' : 'RECUPERAR') : fase === 'TRANS_ATQ_DEF' && d > 10 ? 'RECUPERAR' : 'MANTER_POSICAO';
      if (nova !== j.accao && livre) { j.accao = nova; j.accaoDesde = s.tick; j.alvoAccao = null; }
    }
  }

  /** Camada 6: cada um vai para o seu alvo com a intensidade certa. */
  private mover() {
    const s = this.estado, dt = TICK_S, b = s.bola;
    const colegas = [s.jogadores.filter((o) => o.equipa === 0), s.jogadores.filter((o) => o.equipa === 1)];
    const portador = this.jog(b.dono);
    for (const j of s.jogadores) {
      // Salto (DECISIONS 243): a bola vai passar ao alcance à altura da cabeça daqui a tanto como a subida do salto.
      if (j.salto && (s.tick - j.salto.desde) * dt > 2 * Math.sqrt((2 * j.salto.h) / BOLA.g)) j.salto = null;
      if (!j.salto && j.chave !== 'GR' && !b.dono && b.z > 1.2 && (j.tarefaBola || dist(j.p, b.p) < 6)) {
        // Avança a bola e o jogador 0,5 s (passos de 0,05 s): o primeiro instante em que a bola fica ao alcance, à altura da
        // cabeça, e o tempo até lá é o da subida do salto.
        for (let t = 0.05; t <= 0.5; t += 0.05) {
          const zt = b.z + b.vz * t - 0.5 * BOLA.g * t * t;
          if (zt < BOLA.z_pe) break;
          const bx = b.p.x + b.v.x * t, by = b.p.y + b.v.y * t, px = j.p.x + j.v.x * t, py = j.p.y + j.v.y * t;
          if (hyp(bx - px, by - py) > AEREO.alcance + 0.5 || zt < BOLA.z_pe + 0.5 || zt > zCabeca(j) + 0.2) continue;
          // Mesmo à altura da cabeça salta-se um pouco (para atacar a bola por cima); mais alta, até ao salto máximo.
          const h = Math.max(0.2, Math.min(alturaSalto(j), zt - AEREO.cabeca_em_pe + 0.2));
          if (t <= Math.sqrt((2 * h) / BOLA.g) + 0.1) j.salto = { desde: s.tick, h };
          break;
        }
      }
      let alvo = j.ancora, vA = { x: (j.ancora.x - j.ancoraAntes.x) / dt, y: (j.ancora.y - j.ancoraAntes.y) / dt };
      let int: Intensidade, olhar = b.p, fraccao = 1;
      const d0 = () => dist(j.p, alvo);
      if (b.dono === j.id) {
        const cd = s.conducao;
        vA = { x: 0, y: 0 };
        if (s.preparacao?.id === j.id) {
          // A armar: no remate abranda (passada de ajuste) e vira-se para a baliza; no passe quase não abranda e olha para
          // onde vai passar.
          const esc = s.preparacao.escolha as Escolha, remate = esc.tipo === 'REMATAR', gx = j.equipa === 0 ? C.comprimento : 0;
          alvo = { x: j.p.x + j.v.x * 0.3, y: j.p.y + j.v.y * 0.3 }; int = remate ? 'trote' : 'corrida';
          fraccao = remate ? GESTO.prep_vel : GESTO.passe_vel; olhar = remate || !esc.destino ? { x: gx, y: C.largura / 2 } : esc.destino;
        } else if (cd?.tipo === 'CONDUZIR' || cd?.tipo === 'DRIBLAR') {
          alvo = cd.alvo; int = 'sprint'; fraccao = cd.tipo === 'CONDUZIR' ? FINTA.conduzir_base + FINTA.conduzir_dri * at(j, 'dri') : 0.85; olhar = cd.alvo;
        } else if (cd?.tipo === 'PROTEGER') {
          // Protege: fica, de costas para o adversário mais perto.
          const o = s.jogadores.filter((q) => q.equipa !== j.equipa).sort((a1, a2) => dist(a1.p, j.p) - dist(a2.p, j.p))[0];
          alvo = j.p; int = 'andar'; olhar = { x: j.p.x - (o.p.x - j.p.x), y: j.p.y - (o.p.y - j.p.y) };
        } else {
          int = 'andar'; alvo = { x: j.p.x + (j.ancora.x - j.p.x) * 0.2, y: j.p.y + (j.ancora.y - j.p.y) * 0.2 };
          olhar = paraAbsoluto(j.equipa, { x: paraEquipa(j.equipa, j.p).x + 20, y: C.largura / 2 });
        }
      } else if (s.tick < j.ultrapassadoAte) {
        // Ultrapassado: perde o passo (trava e só depois retoma).
        alvo = j.p; vA = { x: 0, y: 0 }; int = 'andar'; fraccao = 0.4;
      } else if (j.tarefaBola && j.alvoBola) {
        alvo = j.alvoBola; vA = { x: 0, y: 0 };
        const d = d0();
        int = j.tarefaBola === 'repor' ? (d > 15 ? 'corrida' : 'trote') : j.tarefaBola === 'receber' ? (d < 0.4 ? 'andar' : d < 6 ? 'corrida' : d < 14 ? 'corrida' : 'sprint') : d > 20 ? 'corrida' : 'sprint';
      } else {
        const a = j.accao;
        // Alvos que seguem a jogada a cada tick: pressão, cobertura, marcação.
        if (a === 'PRESSIONAR' && portador && portador.equipa !== j.equipa) {
          // O primeiro fecha o lado da baliza; o segundo e o terceiro fecham pelos lados (a ±90°), não no mesmo ponto.
          const press = s.jogadores.filter((o) => o.equipa === j.equipa && o.accao === 'PRESSIONAR').sort((x, y) => dist(x.p, portador.p) - dist(y.p, portador.p));
          const k = press.indexOf(j), base = alvoPressao(s, j, portador, portador.p, null);
          if (k <= 0) alvo = base;
          else {
            const ang = Math.atan2(base.y - portador.p.y, base.x - portador.p.x) + (k === 1 ? 1 : -1) * (Math.PI / 2);
            alvo = { x: portador.p.x + Math.cos(ang) * SB_LADO_M, y: portador.p.y + Math.sin(ang) * SB_LADO_M };
          }
          vA = { x: portador.v.x, y: portador.v.y };
        }
        else if (a === 'COBRIR') { const pr = s.jogadores.find((o) => o.equipa === j.equipa && o.accao === 'PRESSIONAR'); alvo = pr ? alvoCobertura(j, pr.p) : j.alvoAccao ?? j.ancora; vA = { x: 0, y: 0 }; }
        else if (a === 'MARCAR' && j.marcado) { const o = this.jog(j.marcado); alvo = o ? alvoMarcacao(j, o, b.p) : j.ancora; vA = o ? { x: o.v.x, y: o.v.y } : vA; }
        else if (a !== 'MANTER_POSICAO' && a !== 'RECUPERAR' && j.alvoAccao) { alvo = j.alvoAccao; vA = { x: 0, y: 0 }; }
        const d = d0();
        const primeiroPress = a === 'PRESSIONAR' && portador ? s.jogadores.filter((o) => o.equipa === j.equipa && o.accao === 'PRESSIONAR').every((o) => dist(o.p, portador.p) >= dist(j.p, portador.p)) : false;
        // Recuperar em sprint só quem ficou para lá da bola (apanhado fora de posição) e longe da âncora.
        const foraDePosicao = paraEquipa(j.equipa, j.p).x > paraEquipa(j.equipa, b.p).x;
        const poupa = j.condicao < CANSACO.poupar;
        const sprint = (a === 'RECUPERAR' && d > 15 && (foraDePosicao || s.equipas[j.equipa].fase === 'TRANS_ATQ_DEF')) || (!poupa && (a === 'SOBREPOSICAO' || (primeiroPress && d > 5) || (a === 'ATACAR_PROFUNDIDADE' && !!b.passe && b.passe.para === j.id)));
        int = sprint ? 'sprint' : a === 'MANTER_POSICAO' || a === 'EQUILIBRIO_DEFENSIVO' || a === 'DAR_LARGURA' ? intensidadePara(d, false)
          : d < 2.5 ? 'andar' : d < 9 ? 'trote' : 'corrida';
        // Quem defende em zona não fica em cima de um adversário (Fase 2).
        if (j.equipa !== s.posse && (a === 'MANTER_POSICAO' || a === 'FECHAR_LINHA_PASSE' || a === 'COBRIR' || a === 'EQUILIBRIO_DEFENSIVO')) {
          const sep = FISICA.separacao_adv_m, baliza = { x: j.equipa === 0 ? 0 : C.comprimento, y: C.largura / 2 };
          const o = colegas[outra(j.equipa)].find((q) => dist(q.p, alvo) < sep);
          if (o) {
            const l = dist(baliza, o.p) || 1, ux = (baliza.x - o.p.x) / l, uy = (baliza.y - o.p.y) / l;
            let melhor = alvo, nota = -Infinity;
            for (const [vx, vy, bonus] of [[ux, uy, 1], [-uy, ux, 0], [uy, -ux, 0]] as [number, number, number][]) {
              const q = { x: o.p.x + vx * sep, y: o.p.y + vy * sep };
              const n = Math.min(...colegas[j.equipa].filter((c2) => c2 !== j).map((c2) => dist(c2.p, q))) + bonus;
              if (n > nota) { nota = n; melhor = q; }
            }
            alvo = melhor; vA = { x: o.v.x, y: o.v.y };
          }
        }
      }
      // Sprint conta quando dura pelo menos 1 s (não cada oscilação entre correr e sprintar).

      j.intensidade = int;
      const antesP = j.p;
      const parado = !j.tarefaBola && b.dono !== j.id && b.passe?.para !== j.id && dist(j.p, b.p) > 8 && (j.accao === 'MANTER_POSICAO' || j.accao === 'EQUILIBRIO_DEFENSIVO' || j.accao === 'DAR_LARGURA');
      // Quem vai repor a bola não é afastado pelos colegas (um GR ao lado do sítio do livre deixava-o parado a 1,1 m da
      // bola e a reposição nunca acontecia).
      moverJogador(j, alvo, vA, int, j.tarefaBola === 'repor' ? [] : colegas[j.equipa], olhar, dt, fraccao, parado ? FISICA.zona_morta_posicao_m : FISICA.zona_morta_m);
      const passo = hyp(j.p.x - antesP.x, j.p.y - antesP.y);
      s.estat.distancia[j.equipa] += passo;
      gastar(j, passo, dt, s.equipas[j.equipa].staff?.desgaste);
      // Sprint (definição habitual): acima de 7 m/s durante pelo menos 1 s.
      if (hyp(j.v.x, j.v.y) > 7) { j.sprintTicks = (j.sprintTicks ?? 0) + 1; if (j.sprintTicks === 10) s.estat.sprints[j.equipa]++; } else j.sprintTicks = 0;
    }
  }

  /** Camada 7: a bola move-se (3D); contacto (recepção, intercepção, cabeceamento, defesa, bloqueio) e saídas. */
  private moverBola() {
    const s = this.estado, b = s.bola, dt = TICK_S;
    if (s.reposicao) {
      const r = s.reposicao, d = dist(b.p, r.local);
      if (d > 0.01) { const k = Math.min(1, (12 * dt) / d); b.p = { x: b.p.x + (r.local.x - b.p.x) * k, y: b.p.y + (r.local.y - b.p.y) * k }; }
      b.z = 0;
      const m = this.jog(r.marcador);
      // Numa bola parada planeada espera-se que todos cheguem às posições (até um máximo).
      const prontos = !r.plano || (s.tick - r.desde) * dt >= BOLA_PARADA.espera_posicoes_s
        || s.jogadores.every((j) => j.id === r.marcador || !r.plano!.posicoes[j.id] || dist(j.p, r.plano!.posicoes[j.id]) < BOLA_PARADA.posicao_ok_m);
      if (m && dist(m.p, r.local) < REPOSICAO.chegada_m && (s.tick - r.desde) * dt >= ESPERA_REPOSICAO[r.tipo] && d < 0.3 && prontos) {
        s.reposicao = null;
        b.p = { ...r.local };
        this.darBola(m, false);
        this.mudarFase(m.equipa, 'ATQ_CONSTRUCAO'); this.mudarFase(outra(m.equipa), 'DEF_ORGANIZADA');
        this.ev('reposicao', m.equipa, m, null, undefined, r.tipo);
        if (r.plano) this.baterBolaParada(m, r.plano);
      }
      return;
    }
    const dono = this.jog(b.dono);
    if (dono) {
      // Aos pés; a conduzir, a bola afasta-se 0,6–1,8 m e volta (toques visíveis); a proteger, do lado de lá.
      const cd = s.conducao;
      let off = BOLA.pe_m;
      if (cd && cd.tipo !== 'PROTEGER') {
        // Condução (Anexo E3.1): um toque a cada `periodo` s; a bola sai do pé e volta (D1 0,35–0,65 m, D2 0,9–1,6 m).
        const per = (cd.periodo ?? PORTADOR.toque_periodo_s) / TICK_S, k = (s.tick - (cd.inicio ?? cd.desde)) / per, n = Math.floor(k), fase = k - n;
        const [m0, m1] = cd.bola ?? [PORTADOR.toque_min, PORTADOR.toque_max];
        off = m0 + (m1 - m0) * (fase < 0.5 ? fase * 2 : 2 - fase * 2);
        // O toque que sai pesado (gesto falhado): a bola foge para a frente.
        if (cd.falhaToque != null && n >= cd.falhaToque && this.toquePesado(dono)) return;
      }
      const pe = { x: dono.p.x + Math.cos(dono.corpo) * off, y: dono.p.y + Math.sin(dono.corpo) * off };
      const d = dist(b.p, pe), k = d > 0 ? Math.min(1, (Math.max(BOLA.pe_desliza_ms, hyp(dono.v.x, dono.v.y) + 3) * dt) / d) : 1;
      b.p = { x: b.p.x + (pe.x - b.p.x) * k, y: b.p.y + (pe.y - b.p.y) * k }; b.z = 0;
      return;
    }
    const antes = b.p, zAntes = b.z;
    const efeito = b.efeito && b.efeitoTick === b.tickUltimo ? b.efeito : 0;
    if (this.versaoGiro !== this.versaoBola) { this.versaoGiro = this.versaoBola; b.giro = this.giroInicial(); }
    ({ p: b.p, v: b.v, z: b.z, vz: b.vz, giro: b.giro } = avancarBola3D({ p: b.p, v: b.v, z: b.z, vz: b.vz, efeito, giro: b.giro }, dt));
    if (this.bateNaBaliza(antes, zAntes)) return;
    const z = Math.min(zAntes, b.z), vel = hyp(b.v.x, b.v.y);
    // Candidatos ao contacto: ao alcance do percurso neste tick, à altura do pé, da cabeça ou das mãos do GR na área.
    const cands: { j: Jogador2D; d: number; tipo: 'pe' | 'cabeca' | 'maos' }[] = [];
    for (const j of s.jogadores) {
      if ((j.id === b.ultimo && s.tick - b.tickUltimo < TICKS_SEM_RETOQUE) || s.tick < j.ultrapassadoAte) continue;
      if (b.remate && j.equipa === b.equipaUltima && vel > 8) continue;
      if (b.remate?.ignorar?.includes(j.id)) continue;
      if (b.remate?.forcado && b.remate.forcado !== 'defesa' && j.chave === 'GR') continue;
      const d = distSeg(j.p, antes, b.p);
      if (j.chave === 'GR' && naPropriaArea(j)) {
        // O mergulho só se estende depois de reagir (Reflexos) e leva ~0,3 s a chegar ao alcance máximo; antes, só o corpo.
        const t = (s.tick - b.tickUltimo) * TICK_S, reac = GR.reaccao_base - GR.reaccao_ref * at(j, 'ref') + reaccaoCansaco(j);
        const max = GR.alcance_base + GR.alcance_agi * at(j, 'agi');
        const alcance = b.remate ? GR.corpo_m + (max - GR.corpo_m) * Math.max(0, Math.min(1, (t - reac) / GR.mergulho_s)) : max;
        if (d <= alcance && z <= GR.z_max) {
          // Num remate, defender é mais difícil longe do corpo e com a bola rápida (cerca de 70% dos remates enquadrados).
          if (b.remate && b.remate.forcado !== 'defesa') {
            // Prompt 13: a oposição do GR ao remate (finalização; remate de longe quando o xG é baixo, < 0,05).
            const p = GR.defesa_base - (0.75 * d) / max - (vel - 20) / 35 + (accao(j, (b.remate.xg < 0.05 ? 'remate_longe' : 'finalizacao'), 'def') - 10) / 40;
            // Prompt 31: treinador de GR (±1% das defesas) e bolas paradas trabalhadas (±10% dos golos de cantos e livres, a favor e contra).
            const pDef = comGolos(Math.max(0.05, Math.min(0.97, p)), s.equipas[outra(j.equipa)].golos) * (b.remate.bolaParada ? 1 - GR.cabeca_penal : 1) * (1 + (s.equipas[j.equipa].staff?.defesas ?? 0));
            const bpS = b.remate.bolaParada || b.remate.tipo === 'LIVRE' ? 1 + (s.equipas[outra(j.equipa)].staff?.bolasParadas ?? 0) - (s.equipas[j.equipa].staff?.bolasParadas ?? 0) : 1;
            if (this.r(`gr|${j.id}`) > (bpS === 1 ? pDef : 1 - (1 - Math.min(1, pDef)) * bpS)) continue;
          }
          cands.push({ j, d, tipo: 'maos' });
        }
        continue;
      }
      // Um adversário de quem passou/rematou: na linha (corpo) corta sempre; com a perna, só depois de reagir e com uma
      // probabilidade que desce com a distância à linha e com a velocidade da bola (decisão 190).
      // Quem está colado ao rematador (a menos de 2,5 m) lê o remate: bloqueia com a perna sem precisar de reagir.
      const leRemate = b.remate && j.equipa !== b.equipaUltima && this.jog(b.remate.de) && dist(j.p, this.jog(b.remate.de)!.p) < DUELO.bloqueio_perto_m;
      if (leRemate && z <= BOLA.z_pe && d <= BOLA.alcance) { cands.push({ j, d, tipo: 'pe' }); continue; }
      if (z <= BOLA.z_pe && d <= BOLA.alcance && (b.passe || b.remate) && j.equipa !== b.equipaUltima && d > RECEPCAO.corpo_m) {
        const reac = RECEPCAO.reaccao_base - RECEPCAO.reaccao_ant * at(j, 'ant') + reaccaoCansaco(j);
        if ((s.tick - b.tickUltimo) * TICK_S < reac) continue;
        const p = (1 - (d - RECEPCAO.corpo_m) / (BOLA.alcance - RECEPCAO.corpo_m)) * Math.max(0.3, Math.min(1, 1.2 - vel / 25));
        if (this.r(`perna|${j.id}`) > p) continue;
      }
      // À altura da cabeça, um cabeceamento de bola parada só é travado por quem tem o corpo na linha (a menos de
      // `corpo_m`): não há tempo para reagir de cabeça a uma bola cabeceada a 19 m/s; antes, os defesas voltavam a
      // cabeceá-la em mais de um terço dos casos e os cantos ficavam abaixo de 3% (Anexo C).
      if (b.remate?.bolaParada && z > BOLA.z_pe && z <= zCabeca(j) && j.equipa !== b.equipaUltima && d > RECEPCAO.corpo_m) continue;
      if (z <= BOLA.z_pe && d <= BOLA.alcance) cands.push({ j, d, tipo: 'pe' });
      // Ao cruzamento de bola parada, o atacante chega em corrida e salta mais longe (`alcance_ataque`).
      else if (z > BOLA.z_pe && z <= zCabeca(j) && d <= AEREO.alcance + (b.passe?.bolaParada && j.equipa === b.equipaUltima ? BOLA_PARADA.alcance_ataque : 0)) cands.push({ j, d, tipo: 'cabeca' });
    }
    if (cands.length) {
      // O GR com as mãos tem prioridade na sua área; no ar, disputa de cabeça entre as duas equipas.
      const gr = cands.find((c) => c.tipo === 'maos');
      if (gr) { this.defesaGR(gr.j, vel); return; }
      // Cabeceia-se quando há disputa (as duas equipas), quando um defensor afasta ou quando um atacante está na área
      // adversária; sem oposição, o receptor deixa a bola descer e domina-a com o pé ou o peito.
      const cab = cands.filter((c) => c.tipo === 'cabeca' && (b.vz <= 0 || c.j.equipa !== b.equipaUltima)).filter((c) => {
        const disputa = cands.some((o) => o.j.equipa !== c.j.equipa);
        return disputa || c.j.equipa !== b.equipaUltima || naAreaAdversaria(c.j);
      });
      if (cab.length && !cands.some((c) => c.tipo === 'pe')) {
        const bp = b.passe?.bolaParada ? b.equipaUltima : -1;
        // Duelo aéreo (Prompt 13): quem ataca a bola usa o lado de ataque; quem defende a sua área, o de defesa.
        const forca = (j: Jogador2D) => (naPropriaArea(j) ? accao(j, 'aereo', 'def') : accao(j, 'aereo')) + (j.equipa === bp ? BOLA_PARADA.duelo_ataque : 0) + (naPropriaArea(j) ? AEREO.defesa_area : 0) + AEREO.ruido_duelo * normal(`${this.semente}|${s.tick}|${j.id}|ar`);
        const w = cab.reduce((a, c) => (forca(c.j) > forca(a.j) ? c : a));
        this.cabeceamento(w.j);
        return;
      }
      const pe = cands.filter((c) => c.tipo === 'pe').sort((a, c) => a.d - c.d)[0];
      if (pe) { this.contacto(pe.j, vel); return; }
    }
    this.foraDoCampo();
  }

  /** Rotação com que a bola sai de um toque novo (DECISIONS 242): rasteira a rolar; passe pelo ar e cruzamento com
   *  efeito para trás; remate tenso com efeito para a frente, levantado para trás; cabeceamento sem; desvio pouco. */
  private giroInicial(): number {
    const b = this.estado.bola, vh = hyp(b.v.x, b.v.y), w = vh / BOLA.raio;
    if (b.z <= 0 && b.vz <= 0) return w;
    if (b.remate) return b.remate.tipo === 'CABECA' ? 0 : (b.vz > 4 ? BOLA.giro_remate_alto : BOLA.giro_remate) * w;
    if (b.passe?.aereo || b.passe?.tipo === 'CRUZAMENTO') return (b.passe.tipo === 'CRUZAMENTO' ? BOLA.giro_cruzamento : BOLA.giro_passe_ar) * w;
    return BOLA.giro_desvio * w * (this.r(`giro|${this.versaoBola}`) * 2 - 1);
  }

  /**
   * A bola bate no corpo de j (bloqueio, desvio): ressalta na normal do ponto de contacto (do centro do jogador para a
   * bola), com a restituição do corpo e algum ruído; rasteira, salta um pouco (DECISIONS 242).
   */
  private ressaltoCorpo(j: Jogador2D, factor = 1) {
    const s = this.estado, b = s.bola, C2 = CONTACTO;
    const vel = hyp(b.v.x, b.v.y) || 1e-6;
    let nx = b.p.x - j.p.x, ny = b.p.y - j.p.y, l = hyp(nx, ny);
    // Bola "dentro" do jogador (passou o centro neste tick): a normal é a de frente para a bola.
    if (l < 0.05 || nx * b.v.x + ny * b.v.y > 0) { nx = -b.v.x / vel; ny = -b.v.y / vel; l = 1; }
    nx /= l; ny /= l;
    const vn = b.v.x * nx + b.v.y * ny, tx = b.v.x - vn * nx, ty = b.v.y - vn * ny;
    let ox = -C2.e_corpo * vn * nx + C2.tangencial * tx, oy = -C2.e_corpo * vn * ny + C2.tangencial * ty;
    const ang = Math.atan2(oy, ox) + C2.ruido_rad * normal(`${this.semente}|${s.tick}|${j.id}|corpo`), v = hyp(ox, oy) * factor;
    b.v = { x: Math.cos(ang) * v, y: Math.sin(ang) * v };
    if (b.z <= BOLA.z_pe) { b.vz = C2.salto_vz[0] + (C2.salto_vz[1] - C2.salto_vz[0]) * this.r(`corpoz|${j.id}`); b.z = Math.max(b.z, 0.2); }
    else b.vz = Math.max(-1, b.vz * 0.3);
  }

  /**
   * Postes e barra (Anexo C, C2): se a bola cruza a linha de golo neste tick a menos de um raio de um poste (cilindro)
   * ou da barra, ressalta (coeficiente ~0,55, como no protótipo) em vez de entrar ou sair. A bola fica solta: acabou o
   * remate e quem estiver perto vai à recarga. Devolve se bateu.
   */
  private bateNaBaliza(antes: V2, zAntes: number): boolean {
    const s = this.estado, b = s.bola, F = BALIZA;
    for (const gx of [0, C.comprimento]) {
      if ((antes.x - gx) * (b.p.x - gx) > 0 || antes.x === b.p.x) continue; // não cruzou esta linha
      const f = (gx - antes.x) / (b.p.x - antes.x), yC = antes.y + (b.p.y - antes.y) * f, zC = zAntes + (b.z - zAntes) * f;
      const dentro = gx === 0 ? 1 : -1; // sentido do campo a partir desta linha
      const r = F.poste_r + F.bola_r;
      let n: [number, number, number] | null = null, tipo = '';
      for (const py of [C.largura / 2 - REMATE.meia_baliza, C.largura / 2 + REMATE.meia_baliza]) {
        if (Math.abs(yC - py) < r && zC < REMATE.barra + F.bola_r) { const dy = (yC - py) / r; n = [dentro * Math.sqrt(Math.max(0, 1 - dy * dy)), dy, 0]; tipo = 'POSTE'; }
      }
      if (!n && Math.abs(yC - C.largura / 2) < REMATE.meia_baliza && Math.abs(zC - REMATE.barra) < r) { const dz = (zC - REMATE.barra) / r; n = [dentro * Math.sqrt(Math.max(0, 1 - dz * dz)), 0, dz]; tipo = 'BARRA'; }
      if (!n) continue;
      const vn = b.v.x * n[0] + b.v.y * n[1] + b.vz * n[2];
      if (vn >= 0) continue;
      const k = (1 + F.ressalto) * vn;
      b.v = { x: b.v.x - k * n[0], y: b.v.y - k * n[1] }; b.vz -= k * n[2];
      b.p = { x: gx + dentro * 0.15, y: yC }; b.z = Math.max(0, zC);
      const autor = this.jog(b.remate?.de ?? b.ultimo);
      b.remate = null; b.passe = null; b.efeito = 0; this.versaoBola++;
      this.ev('poste', b.equipaUltima, autor, null, undefined, tipo);
      return true;
    }
    return false;
  }

  /** O guarda-redes chega à bola: agarra ou desvia (secção 9.3; afinação na Fase 5). */
  private defesaGR(g: Jogador2D, vel: number) {
    const s = this.estado, b = s.bola, remate = b.remate;
    // Prompt 13: agarrar depende da pega e, nos cruzamentos, da acção "cruzamento sobre o GR"; quem soca muito, soca mais.
    const q = (at(g, 'ref') + at(g, 'peg')) / 40 - (vel - 20) / 40 + (b.passe?.aereo ? (accao(g, 'cruzamento_gr', 'def') - 10) / 40 - (probSocar(at(g, 'soc'), at(g, 'peg')) - 0.3) : 0);
    if (remate) {
      // Conta como remate à baliza se a bola ia entrar (entre os postes e abaixo da barra).
      const gx = g.equipa === 0 ? 0 : C.comprimento, t = (gx - b.p.x) / (b.v.x || 1e-6);
      const yG = b.p.y + b.v.y * t, zG = b.z + b.vz * t - 4.9 * t * t;
      if (t > 0 && Math.abs(yG - C.largura / 2) < REMATE.meia_baliza && zG < REMATE.barra) s.estat.aBaliza[b.equipaUltima]++;
      this.ev('defesa', g.equipa, g, this.jog(remate.de));
    }
    if (this.r(`agarra|${g.id}`) < q + GR.agarrar_folga) { this.darBola(g, false); return; }
    // Desvia: muitas vezes para trás da linha de fundo (canto); senão para o lado, para longe da baliza.
    const linhaFundo = this.r(`canto|${g.id}`) < GR.desvio_canto;
    const fora = linhaFundo ? Math.atan2(b.p.y < C.largura / 2 ? -1 : 1, g.equipa === 0 ? -1.6 : 1.6) : Math.atan2(b.v.y, b.v.x) + (this.r(`desvio|${g.id}`) < 0.5 ? 1 : -1) * (1.1 + 0.6 * this.r(`desv2|${g.id}`));
    const v = Math.max(4, vel * 0.4);
    b.v = { x: Math.cos(fora) * v, y: Math.sin(fora) * v }; b.vz = 1.5; b.z = Math.max(b.z, 0.3);
    b.ultimo = g.id; b.equipaUltima = g.equipa; b.tickUltimo = s.tick; b.passe = null; b.remate = null;
    this.versaoBola++;
  }

  /** A bola sai pela linha de fundo ao lado da baliza de quem defende (dá canto): desvio de j. */
  private paraCanto(j: Jogador2D, v: number) {
    const s = this.estado, b = s.bola;
    const gx = j.equipa === 0 ? -1 : C.comprimento + 1, lado = b.p.y < C.largura / 2 ? -1 : 1;
    const alvo = { x: gx, y: C.largura / 2 + lado * (REMATE.meia_baliza + 3 + 12 * this.r(`cantoy|${j.id}`)) };
    const a = Math.atan2(alvo.y - b.p.y, alvo.x - b.p.x);
    b.v = { x: Math.cos(a) * v, y: Math.sin(a) * v }; b.vz = 1.2; b.z = Math.max(b.z, 0.3);
    b.ultimo = j.id; b.equipaUltima = j.equipa; b.tickUltimo = s.tick; b.remate = null; b.passe = null;
    this.versaoBola++;
  }

  /** Cabeceamento: na área adversária, remate; um defensor afasta; noutro sítio, amortece para um colega. */
  private cabeceamento(j: Jogador2D) {
    const s = this.estado, b = s.bola, e = j.equipa, vAntes = { ...b.v };
    // Logo a seguir a uma cabeçada do adversário (pingue-pongue na área), não há tempo para orientar o cabeceamento.
    const pingue = b.equipaUltima !== e && s.tick - b.tickUltimo <= 6 && !b.passe;
    // Um passe pelo ar que um colega ganha de cabeça chegou ao destino (passe certo).
    if (b.passe && e === b.equipaUltima && contaPasse(b.passe.tipo)) s.estat.certos[e]++;
    this.ev('cabeceamento', e, j);
    // Cabeceamento a um cruzamento de bola parada (canto, livre lateral): o atacante chega em corrida e marcado à zona.
    const deBolaParada = !!b.passe?.bolaParada && e === b.equipaUltima;
    b.ultimo = j.id; b.equipaUltima = e; b.tickUltimo = s.tick; b.passe = null; b.remate = null;
    this.versaoBola++;
    const [v0, v1] = AEREO.v, [z0, z1] = AEREO.vz;
    // Longe da baliza, com um colega melhor colocado perto, o avançado amortece de cabeça para ele (DECISIONS 247).
    const gxA = e === 0 ? C.comprimento : 0, dBal = hyp(gxA - j.p.x, C.largura / 2 - j.p.y);
    // Bola que vem do lado da baliza (a afastar-se dela: alívio, cabeçada do defesa): cabecear de volta à baliza é raro.
    const vIn = hyp(vAntes.x, vAntes.y) || 1, cosBal = (vAntes.x * (gxA - j.p.x) + vAntes.y * (C.largura / 2 - j.p.y)) / (vIn * (dBal || 1));
    const contraMao = naAreaAdversaria(j) && !deBolaParada && (cosBal < -0.3 || pingue) && this.r(`cabcontra|${j.id}`) > PORTADOR.cab_contra_p;
    const melhorColoc = naAreaAdversaria(j) && (dBal > PORTADOR.cab_remate_m || contraMao) && !deBolaParada
      ? s.jogadores.filter((o) => o.equipa === e && o !== j && o.chave !== 'GR' && dist(o.p, j.p) < PORTADOR.cab_amortece_m && hyp(gxA - o.p.x, C.largura / 2 - o.p.y) < dBal - 3).sort((a, c) => dist(a.p, j.p) - dist(c.p, j.p))[0]
      : undefined;
    if (naAreaAdversaria(j) && !melhorColoc && !contraMao) {
      const xg = xgEstimado(s, j, true), r = executarRemate(s, j, this.semente, true, deBolaParada);
      b.v = r.v; b.vz = r.vz; b.remate = { de: j.id, xg, tick: s.tick, tipo: 'CABECA', bolaParada: deBolaParada };
      s.estat.remates[e]++; s.estat.xg[e] += xgCom(xg, s.equipas[e].golos);
      this.ev('remate', e, j, null, undefined, 'CABECA', xgCom(xg, s.equipas[e].golos));
      return;
    }
    const q = paraEquipa(e, j.p);
    if (naPropriaAreaAbs(e, j.p) && this.r(`cabcanto|${j.id}`) < CANTOS.cabeca_defensiva) { this.paraCanto(j, 12); return; }
    if (q.x < 40) {
      // Afasta: para a frente e para fora.
      const alvo = paraAbsoluto(e, { x: q.x + 25, y: q.y < C.largura / 2 ? 6 : C.largura - 6 });
      const a = Math.atan2(alvo.y - j.p.y, alvo.x - j.p.x), v = v0 + (v1 - v0) * this.r(`cab|${j.id}`);
      b.v = { x: Math.cos(a) * v, y: Math.sin(a) * v }; b.vz = z0 + (z1 - z0) * this.r(`cabz|${j.id}`);
      return;
    }
    // Amortece para o colega mais perto (à frente, se houver).
    const col = melhorColoc ?? s.jogadores.filter((o) => o.equipa === e && o !== j && o.chave !== 'GR').sort((a, c) => dist(a.p, j.p) - dist(c.p, j.p))[0];
    const a = col ? Math.atan2(col.p.y - j.p.y, col.p.x - j.p.x) : j.corpo;
    b.v = { x: Math.cos(a) * 8, y: Math.sin(a) * 8 }; b.vz = 1;
    if (col) b.passe = { de: j.id, para: col.id, destino: { ...col.p }, tick: s.tick, tipo: 'CABECA' };
  }

  /** Primeiro toque (secção 7.3): controla, ou a bola afasta-se e fica solta; também bloqueios de remate e foras de jogo. */
  private contacto(j: Jogador2D, vel: number) {
    const s = this.estado, b = s.bola;
    const passe = b.passe, adversario = (passe || b.remate) && j.equipa !== b.equipaUltima;
    // Fora de jogo: o receptor estava para lá da linha quando a bola partiu.
    if (passe?.foraDeJogo && j.id === passe.para) {
      s.estat.forasDeJogo[j.equipa]++;
      this.ev('fora_de_jogo', j.equipa, j);
      const def = s.jogadores.filter((o) => o.equipa !== j.equipa && o.chave !== 'GR').sort((a, c) => dist(a.p, j.p) - dist(c.p, j.p))[0];
      this.iniciarReposicao('livre', outra(j.equipa), { ...j.p }, def);
      return;
    }
    // Bloqueio de um remate: a bola desvia.
    if (b.remate && adversario && vel > 10) {
      this.ev('bloqueio', j.equipa, j, this.jog(b.remate.de));
      if (this.r(`bloqcanto|${j.id}`) < CANTOS.bloqueio) { this.paraCanto(j, vel * 0.35); return; }
      this.ressaltoCorpo(j);
      b.ultimo = j.id; b.equipaUltima = j.equipa; b.tickUltimo = s.tick; b.remate = null; b.passe = null;
      this.versaoBola++;
      return;
    }
    const a = j.attrs as Record<string, number | undefined>;
    let q = (0.6 * (a.ptq ?? 10) + 0.4 * (a.tec ?? 10)) / 20 - (vel - 10) / 40;
    if (passe?.aereo || b.z > 0.3) q -= AEREO.ar_penalidade * Math.max(0, vel - 10) + 0.08;
    // Receber com um adversário encostado (a menos de 1,5 m) é mais difícil.
    q -= RECEPCAO.encostado * s.jogadores.filter((o) => o.equipa !== j.equipa && o.chave !== 'GR' && dist(o.p, j.p) < 1.5).length;
    if (passe && adversario) {
      s.estat.intercepcoes[j.equipa]++; this.ev('intercepcao', j.equipa, j, this.jog(passe.de));
      // Cruzamento cortado na própria área: muitas vezes vai para canto.
      if (naPropriaAreaAbs(j.equipa, j.p) && this.r(`cortecanto|${j.id}`) < (passe.tipo === 'CRUZAMENTO' || passe.aereo ? CANTOS.corte_cruzamento : CANTOS.corte_rasteiro)) { this.paraCanto(j, Math.max(8, vel * 0.5)); return; }
    }
    // Passe certo = chegou a um colega (como nas estatísticas reais), mesmo que o primeiro toque saia mal.
    if (passe && !adversario && contaPasse(passe.tipo)) s.estat.certos[j.equipa]++;
    if (aleatorio(`${this.semente}|${s.tick}|${j.id}|toque`) > q + RECEPCAO.toque_folga) {
      // A bola foge do pé (ou do peito) com uma fracção da velocidade com que chegou; pelo ar, levanta.
      const dir = vel > 0.1 ? Math.atan2(b.v.y, b.v.x) : j.corpo, CT2 = CONTACTO;
      const ang = dir + 0.8 * normal(`${this.semente}|${s.tick}|${j.id}|desvio`);
      const f = CT2.mau_toque_f[0] + (CT2.mau_toque_f[1] - CT2.mau_toque_f[0]) * aleatorio(`${this.semente}|${s.tick}|${j.id}|forca`);
      const v = Math.max(CT2.mau_toque_lim[0], Math.min(CT2.mau_toque_lim[1], CT2.mau_toque_base + f * vel));
      const noAr = b.z > 0.3 || !!passe?.aereo;
      b.v = { x: Math.cos(ang) * v, y: Math.sin(ang) * v };
      if (noAr) { b.vz = CT2.mau_toque_vz[0] + (CT2.mau_toque_vz[1] - CT2.mau_toque_vz[0]) * aleatorio(`${this.semente}|${s.tick}|${j.id}|mtz`); b.z = Math.max(0.3, b.z); } else { b.z = 0; b.vz = 0; }
      b.ultimo = j.id; b.equipaUltima = j.equipa; b.tickUltimo = s.tick; b.passe = null; b.remate = null;
      this.versaoBola++;
      s.estat.mausToques[j.equipa]++;
      this.mauToque = { equipa: j.equipa, tick: s.tick };
      this.ev('mau_toque', j.equipa, j);
      return;
    }
    if (passe && !adversario) this.ev('recepcao', j.equipa, j, this.jog(passe.de));
    this.darBola(j, !!passe && !adversario, passe && !adversario ? q : undefined, { vel, alta: !!passe?.aereo || b.z > 0.3 });
  }

  /** Um remate que entra depois de tocar no guarda-redes, no poste ou num defesa é golo de quem rematou, não autogolo. */
  private rematadorDesviado(marcou: Equipa): string | undefined {
    const s = this.estado;
    for (let i = this.registo.length - 1; i >= 0 && s.tick - this.registo[i].tick <= REMATE.desvio_ticks; i--) {
      const x = this.registo[i];
      if (x.tipo === 'remate' && x.equipa === marcou) return x.jogador;
      if (x.tipo !== 'defesa' && x.tipo !== 'poste' && x.tipo !== 'bloqueio' && x.tipo !== 'mau_toque') return undefined;
    }
    return undefined;
  }

  /** Bola fora: golo, lançamento, pontapé de baliza ou canto (reposição sem teletransporte: quem repõe vai lá). */
  private foraDoCampo() {
    const s = this.estado, b = s.bola;
    if (b.p.x >= 0 && b.p.x <= C.comprimento && b.p.y >= 0 && b.p.y <= C.largura) return;
    // Golo: passa a linha de golo entre os postes e abaixo da barra.
    if ((b.p.x < 0 || b.p.x > C.comprimento) && Math.abs(b.p.y - C.largura / 2) < REMATE.meia_baliza && b.z < REMATE.barra) {
      const marcou: Equipa = b.p.x > C.comprimento ? 0 : 1;
      s.estat.golos[marcou]++; s.equipas[outra(marcou)].sofreuAos = s.tick;
      if (b.remate) s.estat.aBaliza[marcou]++;
      const autor = this.jog(b.remate?.de ?? this.rematadorDesviado(marcou) ?? b.ultimo);
      this.ev('golo', marcou, autor);
      const sofreu = outra(marcou);
      const pl = s.jogadores.filter((j) => j.equipa === sofreu && j.chave !== 'GR').sort((x, y) => paraEquipa(sofreu, y.ancora).x - paraEquipa(sofreu, x.ancora).x)[0];
      b.p = { x: Math.max(-1, Math.min(C.comprimento + 1, b.p.x)), y: b.p.y };
      this.iniciarReposicao('saida', sofreu, { x: C.comprimento / 2, y: C.largura / 2 }, pl);
      return;
    }
    const repoe = outra(b.equipaUltima);
    let tipo: 'lancamento' | 'baliza' | 'canto', local: V2;
    if (b.p.y < 0 || b.p.y > C.largura) { tipo = 'lancamento'; local = { x: Math.max(1, Math.min(C.comprimento - 1, b.p.x)), y: b.p.y < 0 ? 0 : C.largura }; }
    else {
      const defende: Equipa = b.p.x < 0 ? 0 : 1;
      if (repoe === defende) { tipo = 'baliza'; local = { x: defende === 0 ? REPOSICAO.grande_area_x : C.comprimento - REPOSICAO.grande_area_x, y: C.largura / 2 }; }
      else { tipo = 'canto'; local = { x: b.p.x < 0 ? 0.5 : C.comprimento - 0.5, y: b.p.y < C.largura / 2 ? 0.5 : C.largura - 0.5 }; }
    }
    let cand = s.jogadores.filter((j) => j.equipa === repoe && (tipo === 'baliza' ? j.chave === 'GR' : j.chave !== 'GR'));
    // GR expulso (ou ninguém do tipo certo): repõe o mais perto da equipa.
    if (!cand.length) cand = s.jogadores.filter((j) => j.equipa === repoe);
    let m = cand.sort((x, y) => dist(x.p, local) - dist(y.p, local))[0];
    // Lançamento no terço final: vai o especialista de lançamentos longos, se houver (Prompt 13).
    if (tipo === 'lancamento' && paraEquipa(repoe, local).x > 70) m = especialistaLancamento(s, repoe) ?? m;
    b.p = { x: Math.max(-1, Math.min(C.comprimento + 1, b.p.x)), y: Math.max(-1, Math.min(C.largura + 1, b.p.y)) };
    this.ev('fora', repoe, m);
    if (tipo === 'canto') s.estat.cantos[repoe]++;
    this.iniciarReposicao(tipo, repoe, local, m);
  }

  /** Fotografia leve do estado (para a renderização interpolar entre ticks). */
  private eventosDoTick() {
    const s = this.estado, out: { tipo: Evento2D['tipo']; jogador?: string; outro?: string; subtipo?: string; alvo?: V2 }[] = [];
    for (let i = s.eventos.length - 1; i >= 0 && s.eventos[i].tick === s.tick; i--) { const e = s.eventos[i]; out.push({ tipo: e.tipo, jogador: e.jogador, outro: e.outro, subtipo: e.subtipo, ...(e.tipo === 'finta' && e.alvo ? { alvo: e.alvo } : {}) }); }
    return out.reverse();
  }

  fotografia() {
    const s = this.estado, b = s.bola;
    return { tick: s.tick, bola: { ...b.p }, z: b.z, giro: b.giro ?? 0, dono: b.dono, remate: !!b.remate, conducao: s.conducao?.tipo ?? null,
      passe: b.passe ? { de: b.passe.de, para: b.passe.para, destino: { ...b.passe.destino }, aereo: !!b.passe.aereo } : null, posse: s.posse, reposicao: s.reposicao ? s.reposicao.tipo : null,
      golos: [...s.estat.golos],
      // Eventos deste tick (para as animações dos jogadores no ecrã: remate, passe, cabeceamento, desarme, defesa…).
      ev: this.eventosDoTick(),
      jogadores: s.jogadores.map((j) => ({ id: j.id, equipa: j.equipa, numero: j.numero, nome: j.nome, gr: j.pos === 'GR', aparencia: j.aparencia, x: j.p.x, y: j.p.y, salto: alturaAgora(j, s.tick), corpo: j.corpo, ax: j.ancora.x, ay: j.ancora.y, accao: j.accao, tarefa: j.tarefaBola, intensidade: j.intensidade, alvo: j.alvoAccao ? { ...j.alvoAccao } : null, ultrapassado: s.tick < j.ultrapassadoAte })),
      equipas: s.equipas.map((e) => ({ fase: e.fase, faseDesde: e.faseDesde, bloco: { ...e.bloco }, alvo: { ...e.alvo }, mistura: e.mistura, estilo: e.estilo, formacao: e.formacao, nome: e.nome })) };
  }
}

void limitesFisicos;
