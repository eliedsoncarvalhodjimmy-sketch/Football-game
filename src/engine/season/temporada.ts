// Uma época do mundo inteiro, semana a semana. Todas as ligas usam o mesmo
// modo de simulação; os jogos são independentes da ordem (RNG por jogo).
import { contarApostas } from '../../balneario/apostas.ts';
import { contarOrdem } from '../../balneario/ordens.ts';
import { ambientePublico, publicoDoJogo } from '../../economia/publicoJogo.ts';
import { frasesCarga, registoCarga } from '../../match/registoCarga.ts';
import { estrelasForaDoOnze, reagir } from '../../match/reaccoes.ts';
import { frasesStaff } from '../../match/staffJogo.ts';
import { fecharJogoClube } from '../../players/carreira.ts';
import { ehProvaEuropeia, plantelEuropeu } from '../../regras/listaEuropeia.ts';
import { importanciaJogo, proximosJogos } from './gestaoPlantel.ts';
import { paisDoJogo, viagemDoClube } from '../../viagens/clubes.ts';
import { plantelLiga } from '../../regras/listaLiga.ts';
import { ajustarDescanso } from '../calendar/descanso.ts';
import { Rng } from '../../core/rng.ts';
import { CALENDARIO, SORTEIOS } from '../../config/calendario.ts';
import type { World, Qualificado, PacoteInfo } from '../world.ts';
import { baseDias } from '../calendar/datas.ts';
import { jogoDosTreinadores } from '../../coaches/registo.ts';
import { planearTacas } from './tacas.ts';
import type { Competicao, JogoR } from '../competitions/base.ts';
import { CompLiga } from '../competitions/liga.ts';
import { MataMata, type RondaCfg, type Slot } from '../competitions/matamata.ts';
import { diasJanelaNaSemana } from '../../config/competicoesSelecoes.ts';
import { Taca } from '../competitions/taca.ts';
import { Supertaca, type RondaSupertaca } from '../competitions/supertaca.ts';
import { adiarSupertacas, supertacasDaEpoca } from './supertacas.ts';
import { FaseLigaUEFA, type Equipa } from '../competitions/leaguePhase.ts';
import { GruposEliminatorias } from '../competitions/groups.ts';
import { modelo, semanasMeioLiga } from '../calendar/scheduler.ts';
import { jogoRapido, prolongamento, penaltis } from '../match/quickSim.ts';
import { MOTOR } from '../../config/motor.ts';
import { SIMULACAO_ONZE } from '../../config/simulacao.ts';
import { prepararLados, golosRapido, registarLado, desempatePenaltis, saoRivais, type ContextoJogo, type CtxJanela, type Lado } from '../../match/rapido.ts';
import { ESTATISTICAS_JANELA } from '../../config/premios.ts';

export interface Estatisticas {
  jogos: number;
  golos: number;
  casa: number;
  empates: number;
  fora: number;
  zero: number;
  cincoMais: number;
  seteMais: number;
}

export function novasEstatisticas(): Estatisticas {
  return { jogos: 0, golos: 0, casa: 0, empates: 0, fora: 0, zero: 0, cincoMais: 0, seteMais: 0 };
}

/** Provas de cada época que não são ligas (derivado de `comps`; fora da gravação). */
const OUTRAS = new WeakMap<Temporada, { n: number; l: Competicao[] }>();

export class Temporada {
  ligas = new Map<string, CompLiga>();
  playoffsSubida = new Map<string, MataMata>();
  playoffsCampeao = new Map<string, MataMata>();
  /** Barragem indexada pela liga de cima. */
  barragens = new Map<string, MataMata>();
  tacas = new Map<string, Taca>();
  /** Supertaças da época (18/12/2026): as nacionais e a europeia. */
  supertacas = new Map<string, Supertaca>();
  continentais = new Map<string, FaseLigaUEFA | GruposEliminatorias>();
  /** Play-offs de acesso UEFA (UCL_PO, UEL_PO). */
  acesso = new Map<string, MataMata>();
  /** Participantes finais de cada competição continental (depois dos play-offs de acesso). */
  participantes = new Map<string, Qualificado[]>();
  private fasesUEFACriadas = false;
  comps: Competicao[] = [];
  jogos: JogoR[] = [];
  /** Estatísticas dos jogos de liga (90 minutos), para a calibração. */
  estatLiga = novasEstatisticas();
  semana = 0;

  /** Pacotes deste calendário. */
  pacotes: PacoteInfo[];
  /** Dia absoluto da segunda-feira da semana 0. */
  base: number;

  /**
   * @param grupo modelo de calendário (calendário único: "ago_mai"): só entram as ligas, taças e
   *              continentais desse calendário.
   * @param ano   ano de início da época (2026 = 2026/27 em ago_mai).
   */
  constructor(public w: World, public grupo = 'ago_mai', public ano = w.epoca) {
    const ep = ano;
    const m = modelo(grupo);
    this.base = baseDias(ano, grupo);
    const fds = (s: number) => ({ semana: s, ranhura: 'fds' as const, dias: CALENDARIO.dias.fds });
    this.pacotes = w.pacotes.filter((p) => w.ligas[p.ligas[0]].regras.epoca.calendario === grupo);
    // Supertaças: participantes da época anterior; as semanas a meio da semana em que jogam ficam fora das taças do país.
    const comUEFA = (w.continental?.competicoes ?? []).some((c) => c.tipo === 'fase_liga' && (c.calendario ?? 'ago_mai') === grupo);
    const sups = supertacasDaEpoca(w, new Set(this.pacotes.map((p) => w.ligas[p.ligas[0]].regras.id)), comUEFA).map((x) => ({ ...x, rondas: x.cfg.rondas as RondaSupertaca[] }));
    const semanasSup = (p: PacoteInfo) => {
      const clubes = new Set(p.ligas.flatMap((li) => w.ligas[li].clubes));
      return sups.filter((x) => x.participantes.some((c) => clubes.has(c))).flatMap((x) => x.rondas.filter((r) => r.dias.every((d) => d < 5)).map((r) => r.semana));
    };
    const ligasDe = new Map<PacoteInfo, CompLiga[]>();
    for (const p of this.pacotes) {
      // Fins-de-semana das finais continentais do outro calendário em que o pacote tem vagas (ex.: final da
      // Liga dos Campeões Asiática num sábado de Junho, com a K League a decorrer): sem jornadas de liga.
      const finaisOutro = this.semanasDeOutroCalendario(p, true);
      const ligas = p.ligas.map((li) => {
        const l = w.ligas[li];
        const c = new CompLiga(l.regras, [...l.clubes], Rng.de(w.semente, 'calendario', l.regras.id, ep), `${w.semente}|${ep}|${l.regras.id}`, finaisOutro);
        this.ligas.set(l.regras.id, c);
        return c;
      });
      ligasDe.set(p, ligas);
    }
    // Quem vem de uma divisão com jornadas a meio da semana (ex.: vencedor da taça da 2.ª divisão) joga a supertaça noutra semana.
    adiarSupertacas(sups, [...this.ligas.values()].flatMap((c) => c.jogos.filter((j) => j.ranhura === 'meio')), semanasMeioLiga(m));
    for (const p of this.pacotes) {
      const ligas = ligasDe.get(p)!;
      ligas.forEach((c, i) => {
        const r = c.regras;
        const rng = Rng.de(w.semente, 'playoffs', r.id, ep);
        if (r.formato.playoff_campeao) this.playoffsCampeao.set(r.id, new MataMata(`${r.id}_poc`, `${r.nome} (play-off de campeão)`, 'playoff', () => null, () => [], rng));
        if (r.subidas.playoff) this.playoffsSubida.set(r.id, new MataMata(`${r.id}_pos`, `${r.nome} (play-off de subida)`, 'playoff', () => null, () => [], rng));
        const baixo = ligas[i + 1];
        if (r.descidas.barragem && baixo) {
          this.abaixo.set(r.id, baixo.regras.id);
          this.barragens.set(r.id, new MataMata(`${r.id}_bar`, `Barragem ${r.nome} / ${baixo.regras.nome}`, 'barragem', () => null, () => [], rng));
        }
      });
      if (p.tacas.length) {
        const porLiga = new Map(ligas.map((c) => [c.regras.id, c.clubes]));
        ligas.forEach((c) => c.clubes.forEach((x) => this.nivelTaca.set(x, c.regras.nivel)));
        const meioLiga = new Set(ligas.flatMap((c) => c.jogos.filter((j) => j.ranhura === 'meio').map((j) => j.semana)));
        for (const s of this.semanasDeOutroCalendario(p)) meioLiga.add(s);
        for (const s of semanasSup(p)) meioLiga.add(s);
        const slots = planearTacas(p.tacas, porLiga, meioLiga, m);
        for (const t of p.tacas) {
          this.tacas.set(t.id, new Taca(t, porLiga, () => 0, slots.get(t.id)!, Rng.de(w.semente, 'taca', t.id, ep)));
        }
      }
    }
    // Continentais com grupos (fora da UEFA): criadas já.
    const doGrupo = (w.continental?.competicoes ?? []).filter((c) => (c.calendario ?? 'ago_mai') === grupo);
    for (const cfg of doGrupo) {
      if (cfg.tipo !== 'grupos') continue;
      const q = w.qualificados.get(cfg.id) ?? [];
      if (q.length !== cfg.equipas) continue;
      this.participantes.set(cfg.id, q);
      const eq: Equipa[] = q.map((x) => ({ clube: x.clube, pais: x.pais, forca: w.reputacao[x.clube] }));
      this.continentais.set(cfg.id, new GruposEliminatorias(cfg, eq, m, Rng.de(w.semente, 'continental', cfg.id, ep)));
    }
    // Play-offs de acesso UEFA (Agosto, ida e volta); as fases de liga são sorteadas depois.
    for (const cfg of doGrupo) {
      if (cfg.tipo !== 'fase_liga') continue;
      const q = w.qualificados.get(`${cfg.id}_PO`) ?? [];
      if (!q.length) continue;
      this.ordemAcesso.set(`${cfg.id}_PO`, q.map((x) => x.clube).sort((a, b) => this.forcaContinental(b) - this.forcaContinental(a)));
      this.acesso.set(`${cfg.id}_PO`, new MataMata(`${cfg.id}_PO`, `${cfg.nome} (play-off de acesso)`, 'continental', () => null, () => [], Rng.de(w.semente, 'acesso', cfg.id, ep)));
    }
    for (const { cfg, participantes, rondas } of sups) this.supertacas.set(cfg.id, new Supertaca(cfg.id, cfg.nome, participantes, rondas, cfg.neutra, Rng.de(w.semente, 'supertaca', cfg.id, ep)));
    this.religar();
    this.comps = [...this.ligas.values(), ...this.playoffsCampeao.values(), ...this.playoffsSubida.values(), ...this.barragens.values(), ...this.tacas.values(), ...this.supertacas.values(), ...this.acesso.values(), ...this.continentais.values()];
  }

  /** Liga de baixo de cada liga com barragem, nível de cada clube (isenções das taças) e ordem dos play-offs de acesso. */
  private abaixo = new Map<string, string>();
  private nivelTaca = new Map<number, number>();
  private ordemAcesso = new Map<string, number[]>();

  /** Liga as funções dos play-offs, barragens, taças e acessos (no construtor e ao restaurar um estado gravado,
   *  18/12/2026: as funções não se gravam). */
  religar() {
    const m = modelo(this.grupo), w = this.w;
    const fds = (s: number) => ({ semana: s, ranhura: 'fds' as const, dias: CALENDARIO.dias.fds });
    const rondasPO = (id: string) => (n: number): RondaCfg[] => {
      if (n > m.playoffs.length) throw new Error(`${id}: play-off com ${n} rondas não cabe no calendário`);
      return Array.from({ length: n }, (_, k) => ({ maos: 1, slots: [fds(m.playoffs[k])], neutra: k === n - 1 }));
    };
    // Play-off de campeão (primeira divisão, 21/12/2026): nunca no fim-de-semana de uma janela FIFA (a de Junho) nem no
    // das finais continentais (24/12/2026: os play-offs acabam a 20/6 e há clubes nas duas); se faltarem fins-de-semana,
    // juntam-se quartas-feiras fora das janelas (das mais tardias para as mais cedo), por ordem do calendário.
    const rondasCampeao = (id: string) => (n: number): RondaCfg[] => {
      const fdsLivre = (s: number) => s !== m.continentais.final && !diasJanelaNaSemana(s).some((d) => (CALENDARIO.dias.fds as readonly number[]).includes(d));
      const slots: Slot[] = m.playoffs.filter(fdsLivre).map(fds);
      for (const s of [...m.playoffs].reverse()) {
        if (slots.length >= n) break;
        const dias = [2].filter((d) => !diasJanelaNaSemana(s).includes(d));
        if (dias.length) slots.push({ semana: s, ranhura: 'meio', dias });
      }
      if (n > slots.length) throw new Error(`${id}: play-off com ${n} rondas não cabe no calendário`);
      slots.sort((a, b) => a.semana - b.semana || (a.ranhura === 'meio' ? -1 : 1) - (b.ranhura === 'meio' ? -1 : 1));
      return Array.from({ length: n }, (_, k) => ({ maos: 1, slots: [slots[slots.length - n + k]], neutra: k === n - 1 }));
    };
    for (const [id, mm] of this.playoffsCampeao) {
      const c = this.ligas.get(id)!, pc = c.regras.formato.playoff_campeao!;
      mm.ligar(() => (c.terminada() ? c.classificacao().slice(0, pc.equipas).map((x) => x.clube) : null), rondasCampeao(id));
    }
    for (const [id, mm] of this.playoffsSubida) {
      const c = this.ligas.get(id)!, po = c.regras.subidas.playoff!;
      mm.ligar(() => (c.terminada() ? c.classificacao().slice(po.de - 1, po.ate).map((x) => x.clube) : null), rondasPO(id));
    }
    for (const [id, mm] of this.barragens) {
      const c = this.ligas.get(id)!, baixo = this.ligas.get(this.abaixo.get(id)!)!, b = c.regras.descidas.barragem!;
      const ultima = m.playoffs[m.playoffs.length - 1];
      mm.ligar(() => {
        if (!c.terminada() || !baixo.terminada()) return null;
        let rival: number;
        if (b.adversario === 'playoff') {
          const p = this.playoffsSubida.get(baixo.regras.id)!;
          if (!p.terminada()) return null;
          rival = p.vencedorFinal!;
        } else rival = baixo.posicao(b.adversario);
        return [c.posicao(b.posicao), rival];
      }, () => [{ maos: b.maos, slots: b.maos === 2 ? [{ semana: ultima, ranhura: 'meio', dias: [2] }, { semana: ultima, ranhura: 'fds', dias: [6] }] : [{ semana: ultima, ranhura: 'fds', dias: [6] }] }]);
    }
    for (const t of this.tacas.values()) t.ligarForca((x) => this.nivelTaca.get(x)! * 1000 - w.reputacao[x]);
    for (const [id, mm] of this.acesso) {
      const ordem = this.ordemAcesso.get(id)!, dias = CALENDARIO.dias.continental[id] ?? [2];
      const [s1, s2] = m.continentais.acesso;
      mm.ligar(() => ordem, () => [{ maos: 2, slots: [{ semana: s1, ranhura: 'meio', dias }, { semana: s2, ranhura: 'meio', dias }] }]);
    }
  }

  /**
   * Semanas locais (meio da semana) ocupadas por competições continentais de OUTRO calendário em que este
   * pacote tem vagas (ex.: Noruega, de ano civil, nas competições UEFA). As taças do pacote evitam-nas.
   */
  private semanasDeOutroCalendario(p: PacoteInfo, soFinais = false): number[] {
    const w = this.w;
    const vagas = w.continental?.vagas.vagas[w.ligas[p.ligas[0]].regras.id] ?? {};
    const out = new Set<number>();
    for (const comp of Object.keys(vagas)) {
      const cfg = w.continental!.competicoes.find((c) => c.id === comp.replace(/_PO$/, ''));
      const outro = cfg?.calendario ?? 'ago_mai';
      if (!cfg || outro === this.grupo) continue;
      const mo = modelo(outro);
      const c = mo.continentais;
      const semanas = soFinais ? [c.final] : cfg.tipo === 'grupos' ? [...c.grupos, ...c.quartos_grupos, ...c.meias_grupos, c.final] : [...c.acesso, ...c.fase_liga, ...c.playoff, ...c.oitavos, ...c.quartos, ...c.meias, c.final];
      for (const ano of [this.ano - 1, this.ano, this.ano + 1]) {
        const b = baseDias(ano, outro);
        for (const s of semanas) {
          const local = Math.round((b + s * 7 - this.base) / 7);
          if (local >= 0 && local < CALENDARIO.semanas_por_epoca) out.add(local);
        }
      }
    }
    return [...out];
  }

  /** Força usada nos potes e cabeças-de-série continentais. */
  private forcaContinental(x: number): number {
    return (this.w.ataque[x] + this.w.defesa[x]) / 2;
  }

  /** Antes do sorteio (Agosto): jornadas da fase de liga UEFA de um clube já apurado directamente, com o adversário por sortear. */
  faseLigaPorSortear(c: number): { id: string; nome: string; semanas: number[]; dia: number }[] {
    if (this.fasesUEFACriadas) return [];
    const m = modelo(this.grupo);
    const out: { id: string; nome: string; semanas: number[]; dia: number }[] = [];
    for (const cfg of this.w.continental?.competicoes ?? []) {
      if (cfg.tipo !== 'fase_liga' || (cfg.calendario ?? 'ago_mai') !== this.grupo) continue;
      if (!(this.w.qualificados.get(cfg.id) ?? []).some((x) => x.clube === c)) continue;
      const n = Math.min(Number(cfg.jogos_por_equipa) || m.continentais.fase_liga.length, m.continentais.fase_liga.length);
      out.push({ id: cfg.id, nome: cfg.nome, semanas: m.continentais.fase_liga.slice(0, n), dia: (CALENDARIO.dias.continental[cfg.id] ?? [2])[0] });
    }
    return out;
  }

  /** Depois dos play-offs de acesso: sorteia as fases de liga da UEFA. */
  private criarFasesUEFA() {
    const w = this.w;
    const m = modelo(this.grupo);
    const esp = w.continental?.vagas.especiais;
    const marcar = (q: Qualificado[], ids: number[], via: string) => q.filter((x) => ids.includes(x.clube)).map((x) => ({ ...x, via: `${x.via}; ${via}` }));
    for (const cfg of w.continental?.competicoes ?? []) {
      if (cfg.tipo !== 'fase_liga' || (cfg.calendario ?? 'ago_mai') !== this.grupo) continue;
      let lista = [...(w.qualificados.get(cfg.id) ?? [])];
      const po = this.acesso.get(`${cfg.id}_PO`);
      if (po) lista.push(...marcar(w.qualificados.get(`${cfg.id}_PO`) ?? [], po.sobreviventes(), 'venceu o play-off de acesso'));
      for (const pp of esp?.perdedores_po ?? []) {
        if (pp.para !== cfg.id) continue;
        const outro = this.acesso.get(pp.de);
        if (!outro) continue;
        const venc = new Set(outro.sobreviventes());
        lista.push(...marcar(w.qualificados.get(pp.de) ?? [], (outro.participantes ?? []).filter((x) => !venc.has(x)), `perdeu o play-off de acesso à ${pp.de.replace('_PO', '')}`));
      }
      if (lista.length !== cfg.equipas) throw new Error(`${cfg.id}: ${lista.length} participantes para ${cfg.equipas} vagas`);
      this.participantes.set(cfg.id, lista);
      const eq: Equipa[] = lista.map((x) => ({ clube: x.clube, pais: x.pais, forca: this.forcaContinental(x.clube) }));
      const c = new FaseLigaUEFA(cfg, eq, m, Rng.de(w.semente, 'continental', cfg.id, this.ano));
      this.continentais.set(cfg.id, c);
      this.comps.push(c);
    }
    this.fasesUEFACriadas = true;
  }

  private simular(j: JogoR) {
    // Prompt 35: o público decide-se antes do jogo (alimenta o ambiente e a receita).
    if (this.w.economia && !j.pub) { const p = publicoDoJogo(this.w, this, j, this.base + j.semana * 7 + j.dia); if (p) j.pub = [p.total, p.lotacao]; }
    if (MOTOR.modo_forca === 'onze' && this.w.jogadores && this.w.motor) return this.simularOnze(j);
    const w = this.w;
    const rng = Rng.de(w.semente, 'jogo', this.ano, j.comp, j.ronda, j.casa, j.fora, j.ida ? 2 : 1);
    const [gc, gf] = jogoRapido(w.ataque[j.casa], w.defesa[j.casa], w.ataque[j.fora], w.defesa[j.fora], !!j.neutro, rng);
    j.r = { gc, gf };
    if (j.decisivo) {
      let c = gc, f = gf;
      if (j.ida) { c += j.ida.r!.gf; f += j.ida.r!.gc; }
      if (c === f) {
        const [a, b] = prolongamento(w.ataque[j.casa], w.defesa[j.casa], w.ataque[j.fora], w.defesa[j.fora], !!j.neutro, rng);
        j.r.gc += a; j.r.gf += b; j.r.prol = true;
        if (a === b) j.r.pen = penaltis(w.reputacao[j.casa], w.reputacao[j.fora], rng);
      }
    }
  }

  /** Modo rápido com jogadores (Fase 2): onzes, ratings e modificadores → golos; depois estatísticas e estado. */
  /** Os lados de um jogo, como o modo «onze» os prepara (rng do próprio jogo). Também para o jogo 2D preparado antes do
   *  dia (19/12/2026: o «Saltar para o fim» precisa de o jogar por blocos). */
  ladosJogo(j: JogoR): { casa: Lado; fora: Lado; dia: number; rng: Rng; chave: string } {
    const w = this.w;
    const dia = this.base + j.semana * 7 + j.dia;
    const rng = Rng.de(w.semente, 'jogo', this.ano, j.comp, j.ronda, j.casa, j.fora, j.ida ? 2 : 1);
    // Prompt 20, Bloco 5: nos jogos UEFA só joga a lista europeia; na liga e nas taças nacionais, a lista da liga.
    const nacional = this.ligas.has(j.comp) || this.playoffsCampeao.has(j.comp) || this.tacas.has(j.comp) || (this.supertacas.has(j.comp) && j.comp !== 'UESC');
    const pl: [number[], number[]] | undefined = ehProvaEuropeia(j.comp) ? [plantelEuropeu(w, j.casa, this.ano, dia), plantelEuropeu(w, j.fora, this.ano, dia)]
      : nacional ? [plantelLiga(w, j.casa, dia), plantelLiga(w, j.fora, dia)] : undefined;
    const [casa, fora] = prepararLados(w, j.casa, j.fora, dia, rng, pl, [this.contexto(j, j.casa, dia), this.contexto(j, j.fora, dia)]);
    if (w.economia) { const p = publicoDoJogo(w, this, j, dia); if (p) casa.ambiente = ambientePublico(w, j.casa, p); }
    return { casa, fora, dia, rng, chave: `${this.ano}|${j.comp}|${j.ronda}|${j.casa}|${j.fora}|${j.ida ? 2 : 1}` };
  }

  /** Prompt 32: importância do jogo, jogos que se seguem e viagem distante para o clube `c` (só leitura: serve também às previsões). */
  contexto(j: JogoR, c: number, dia: number): ContextoJogo {
    const importancia = importanciaJogo(this, j, c, dia);
    return { importancia, proximos: proximosJogos(this, c, dia), taca: this.tacas.has(j.comp), viagem: viagemDoClube(this.w, c, paisDoJogo(this.w, j, this.ano, dia), dia, importancia, dia - (this.ultimoJogo.get(c) ?? -99)) };
  }

  /** Jogos marcados do clube `c` da semana `s` à semana `ate` (a liga dele e as provas a eliminar ou continentais). */
  previstosDe(s: number, c: number, ate = s): JogoR[] {
    const out: JogoR[] = [], l = this.w.liga[c], minha = l >= 0 ? this.w.ligas[l].regras.id : '';
    // A liga do clube (as ligas estão à frente em `comps`) e depois todas as outras provas.
    for (let k = s, l = this.ligas.get(minha); l && k <= ate; k++) for (const j of l.jogosPrevistos(k)) if (j.casa === c || j.fora === c) out.push(j);
    let o = OUTRAS.get(this);
    if (!o || o.n !== this.comps.length) OUTRAS.set(this, (o = { n: this.comps.length, l: this.comps.filter((x) => !(x instanceof CompLiga)) }));
    for (const x of o.l) {
      if (x.previstosDo) x.previstosDo(s, c, out, ate);
      else for (let k = s; k <= ate; k++) for (const j of x.jogosPrevistos?.(k) ?? []) if (j.casa === c || j.fora === c) out.push(j);
    }
    return out;
  }

  /** Tipo da competição para as estatísticas por competição (`CAT_COMP`): liga, taça, supertaça, continental; −1 = outra. */
  catComp(comp: string): number {
    if (this.ligas.has(comp) || this.playoffsCampeao.has(comp)) return 0;
    if (this.tacas.has(comp)) return 1;
    if (this.supertacas.has(comp)) return comp === 'UESC' ? 3 : 2;
    return this.continentais.has(comp) || this.acesso.has(comp) || ehProvaEuropeia(comp) || this.continentais.has(comp.replace(/_(pe|ko)$/, '')) ? 3 : -1;
  }

  private simularOnze(j: JogoR) {
    const w = this.w;
    const { casa, fora, dia, rng, chave } = this.ladosJogo(j);
    // Fase 6 do motor 2D: o jogo do clube do utilizador corre no motor 2D (modo detalhado); os outros no modo rápido.
    const u = w.motor!.clubeUtilizador;
    const d2 = w.motor!.jogo2d && (j.casa === u || j.fora === u)
      ? w.motor!.jogo2d(casa, fora, !!j.neutro, dia, chave) : null;
    const { gc, gf, xg } = d2 ? { gc: d2.golos[0], gf: d2.golos[1], xg: d2.xg } : golosRapido(w, casa, fora, !!j.neutro, rng);
    j.r = { gc, gf };
    if (casa.viagem || fora.viagem) j.viagens = [casa, fora].map((l) => (l.viagem ? { para: l.viagem.para, km: l.viagem.km, fusos: l.viagem.fusos, nivel: l.viagem.nivel } : null)) as JogoR['viagens'];
    let duracao = 90;
    const xgTot: [number, number] = [xg[0], xg[1]];
    const infoPen: { tentativas: number; serie?: [0 | 1, number, 0 | 1][] } = { tentativas: 0, serie: d2 ? [] : undefined };
    let prol: [number, number] = [0, 0];
    if (j.decisivo) {
      let c = gc, f = gf;
      if (j.ida) { c += j.ida.r!.gf; f += j.ida.r!.gc; }
      if (c === f) {
        const a = rng.poisson(xg[0] * SIMULACAO_ONZE.prolongamento);
        const b = rng.poisson(xg[1] * SIMULACAO_ONZE.prolongamento);
        xgTot[0] += xg[0] * SIMULACAO_ONZE.prolongamento; xgTot[1] += xg[1] * SIMULACAO_ONZE.prolongamento;
        j.r.gc += a; j.r.gf += b; j.r.prol = true; duracao = 120; prol = [a, b];
        if (a === b) { j.r.pen = desempatePenaltis(w, casa, fora, rng, infoPen); }
      }
    }
    const rival = saoRivais(w, j.casa, j.fora);
    // Janela dos prémios (Prompt 8): categoria da competição, jogo grande, jogos por clube e penáltis defendidos.
    const jp = w.janelaPremios;
    let ctxC: CtxJanela | undefined, ctxF: CtxJanela | undefined;
    if (jp && jp.inicio >= 0) {
      const tipo = this.ligas.has(j.comp) || this.playoffsCampeao.has(j.comp) ? 'liga' : this.tacas.has(j.comp) ? 'taca' : this.supertacas.has(j.comp) ? 'supertaca' : this.continentais.has(j.comp) ? 'continental' : 'outra';
      const cat = jp.categoria(j.comp, tipo), grande = jp.grande(j.comp, tipo, j.casa, j.fora, !!j.decisivo);
      jp.contarJogo(cat, j.casa); jp.contarJogo(cat, j.fora);
      const def = (falhados: number) => Math.round(falhados * ESTATISTICAS_JANELA.penaltis_defendidos_fraccao);
      const pen = j.r.pen;
      ctxC = { cat, grande, xgContra: xgTot[1], penaltisDefendidos: pen ? def(Math.max(0, infoPen.tentativas - pen[1])) : 0, repAdv: w.reputacao[j.fora] };
      ctxF = { cat, grande, xgContra: xgTot[0], penaltisDefendidos: pen ? def(Math.max(0, infoPen.tentativas - pen[0])) : 0, repAdv: w.reputacao[j.casa] };
    }
    // Prompt 32: porque mudou o onze (antes de registar o jogo) e quem ficou de fora.
    const reg = registoCarga(w), ehLiga = this.catComp(j.comp) === 0;
    const mud = [casa, fora].map((l, k) => reg.antes(w, l, dia, { comp: j.comp, adv: k ? j.casa : j.fora, casa: !k, liga: ehLiga }, l.clube === u)), estr = [estrelasForaDoOnze(w, casa, dia), estrelasForaDoOnze(w, fora, dia)];
    const det = (k: 0 | 1) => d2 ? { marcadores: d2.marcadores[k], assistencias: d2.assistencias[k], rematesPor: d2.rematesPor[k], amarelos: d2.amarelos[k], vermelhos: d2.vermelhos[k], minutos: d2.minutos[k],
      entradas: d2.entradas?.[k], lesoes: d2.lesoes?.[k], notas: d2.notas?.[k] } : undefined;
    const cc = this.catComp(j.comp), fcarga = casa.clube === u ? frasesCarga(w, casa, fora, dia, [j.r.gc, j.r.gf]) : fora.clube === u ? frasesCarga(w, fora, casa, dia, [j.r.gf, j.r.gc]) : null;
    const meu = casa.clube === u ? casa : fora.clube === u ? fora : null, contas = meu ? contarApostas(w, u, dia, meu.convocaveis ?? [], meu.escolha.onze.jogadores) : null, ordem = meu ? contarOrdem(w, u, dia, meu.convocaveis ?? [], meu.escolha.onze.jogadores) : null;
    const rc = registarLado(w, casa, j.r.gc, j.r.gf, xgTot[0], duracao, dia, rng, rival, det(0), ctxC, prol[0], cc, j.comp);
    const rf = registarLado(w, fora, j.r.gf, j.r.gc, xgTot[1], duracao, dia, rng, rival, det(1), ctxF, prol[1], cc, j.comp);
    contas?.(); ordem?.();
    const saldo = Math.sign(j.r.gc - j.r.gf);
    for (const [l, r, k] of [[casa, rc, 0], [fora, rf, 1]] as const) reagir(w, l, estr[k].filter((x) => !r.participantes?.includes(x)), (r.participantes ?? []).slice(11), k ? -saldo : saldo, mud[k], dia);
    if (casa.clube === u || fora.clube === u) { const eu = casa.clube === u ? 0 : 1, g: [number, number] = eu ? [j.r.gf, j.r.gc] : [j.r.gc, j.r.gf]; reg.depois(g, fcarga!); }
    if (d2 && j.r.prol) {
      // Autores e minutos do prolongamento (sorteio próprio dos minutos) e a série de penáltis, para o ecrã do jogo.
      const rm = Rng.de(w.semente, 'prolongamento', chave), g: [0 | 1, number, number][] = [];
      ([[rc, 0, d2.marcadores[0].length], [rf, 1, d2.marcadores[1].length]] as const).forEach(([r, lado, n0]) => {
        const extra = r.marcadores.slice(n0);
        for (let k = 0; k < prol[lado]; k++) g.push([lado, extra[k] ?? -1, rm.int(91, 120)]);
      });
      j.r.extra = { g: g.sort((x, y) => x[2] - y[2]), p: infoPen.serie ?? [] };
    }
    // Carreira (18/12/2026): o fecho do jogo, uma vez por jogo.
    fecharJogoClube(w, j, dia, [{ participantes: rc.participantes ?? [], marcadores: rc.marcadores, assistencias: rc.assistencias }, { participantes: rf.participantes ?? [], marcadores: rf.marcadores, assistencias: rf.assistencias }]);
    j.ev = { m: [rc.marcadores, rf.marcadores], v: [rc.vermelhos, rf.vermelhos], a: [rc.assistencias, rf.assistencias] };
    j.est = { xg: [Math.round(xgTot[0] * 100) / 100, Math.round(xgTot[1] * 100) / 100], remates: [rc.remates, rf.remates] };
    if (d2) j.detalhado = true;
    // Prompt 31: o que o staff fez neste jogo (só o clube do utilizador; do registo do próprio jogo).
    if (j.casa === u || j.fora === u) {
      const eu = j.casa === u ? 0 : 1;
      w.motor!.staffUltimoJogo = { chave, dia, adv: eu ? j.casa : j.fora, casa: !eu, frases: frasesStaff(w, eu ? fora : casa, eu, [j.r.gc, j.r.gf], d2?.lances, d2?.defendidos) };
    }
  }

  /** Simula a semana actual de todas as competições. Devolve os jogos jogados. */
  simularSemana(): JogoR[] {
    const g = this.passosSemana();
    for (;;) { const r = g.next(); if (r.done) return r.value; }
  }

  /** A semana por passos (simulação dia a dia, 14/12/2026): antes de cada jogo devolve o dia dele na semana (0–6), para
   *  quem conduz parar entre dias; a ordem dos jogos é a mesma de `simularSemana`. No fim devolve os jogos jogados. */
  /** Jogos do lote em curso da semana (com o dia já decidido); os por jogar não têm resultado. */
  pendentes: JogoR[] = [];

  *passosSemana(): Generator<number, JogoR[], void> {
    const s = this.semana;
    const acesso = modelo(this.grupo).continentais.acesso;
    if (!this.fasesUEFACriadas && acesso.length && s > Math.max(...acesso)) this.criarFasesUEFA();
    const jogados: JogoR[] = [];
    // Uma competição pode abrir a ronda seguinte quando a anterior termina na mesma semana
    // (ex.: ida e volta da barragem); repete até não haver jogos novos.
    for (;;) {
      // Fase de liga sorteada logo a seguir ao fim dos play-offs de acesso (SORTEIOS), ainda na semana deles.
      if (!this.fasesUEFACriadas && SORTEIOS.continentais_antecipados && this.acesso.size && [...this.acesso.values()].every((a) => a.terminada())) this.criarFasesUEFA();
      const lote: { c: Competicao; j: JogoR }[] = [];
      for (const c of this.comps) for (const j of c.jogosDaSemana(s)) if (!j.r && (!j.ida || j.ida.r)) lote.push({ c, j });
      if (!lote.length) break;
      // Descanso mínimo entre jogos (DECISIONS 268): o dia de cada jogo escolhe-se agora, dentro da sua ranhura.
      ajustarDescanso(lote.map((x) => x.j), s, this.base, this.ultimoJogo, this.jogosSeguintes(s), this.idsContinentais());
      lote.sort((a, b) => a.j.dia - b.j.dia);
      this.pendentes = lote.map((x) => x.j);
      for (const { c, j } of lote) {
        yield Math.max(0, Math.min(6, j.dia));
        this.simular(j);
        j.diaAbs = this.base + j.semana * 7 + j.dia;
        this.ultimoJogo.set(j.casa, j.diaAbs); this.ultimoJogo.set(j.fora, j.diaAbs);
        jogoDosTreinadores(this.w, j, j.diaAbs);
        c.registar(j);
        jogados.push(j);
        this.jogos.push(j);
        if (c instanceof CompLiga) this.contar(j);
      }
    }
    this.pendentes = [];
    this.semana++;
    // Os jogos já marcados da semana seguinte ficam logo com o dia certo (o que a interface mostra como próximo jogo).
    if (this.semana < CALENDARIO.semanas_por_epoca) {
      const prox = this.comps.flatMap((c) => c.jogosPrevistos?.(this.semana) ?? []).filter((j) => !j.r);
      ajustarDescanso(prox, this.semana, this.base, this.ultimoJogo, this.jogosSeguintes(this.semana), this.idsContinentais());
    }
    return jogados;
  }

  /** Último dia absoluto jogado por clube nesta época (descanso entre jogos). */
  private ultimoJogo = new Map<number, number>();
  private contIds: Set<string> | null = null;

  /** Ids das competições continentais (com as fases a eliminar e os play-offs de acesso). */
  private idsContinentais(): Set<string> {
    if (this.contIds && this.fasesUEFACriadas) return this.contIds;
    const cont = new Set<string>();
    for (const id of this.continentais.keys()) cont.add(id).add(`${id}_pe`).add(`${id}_ko`);
    for (const id of this.acesso.keys()) cont.add(id);
    this.contIds = cont;
    return cont;
  }

  /** Jogos já marcados nas duas semanas a seguir a `s` (sem sortear nada). */
  private jogosSeguintes(s: number): JogoR[] {
    const out: JogoR[] = [];
    for (let k = s + 1; k <= s + 2 && k < CALENDARIO.semanas_por_epoca; k++) for (const c of this.comps) for (const j of c.jogosPrevistos?.(k) ?? []) if (!j.r) out.push(j);
    return out;
  }

  private contar(j: JogoR) {
    const e = this.estatLiga;
    const { gc, gf } = j.r!;
    e.jogos++;
    e.golos += gc + gf;
    if (gc > gf) e.casa++; else if (gc === gf) e.empates++; else e.fora++;
    if (gc + gf === 0) e.zero++;
    if (gc + gf >= 5) e.cincoMais++;
    if (gc + gf >= 7) e.seteMais++;
  }

  simularTudo() {
    while (this.semana < CALENDARIO.semanas_por_epoca) this.simularSemana();
    const abertas = this.comps.filter((c) => !c.terminada());
    if (abertas.length) throw new Error(`competições por terminar: ${abertas.map((c) => c.id).join(', ')}`);
  }
}
