// Eliminatórias com cabeças-de-série (play-offs, barragens, fases a eliminar
// das continentais). Em cada ronda o melhor cabeça-de-série defronta o pior
// ainda em prova; na 1.ª ronda os melhores ficam isentos até a ronda seguinte
// ter uma potência de 2. Jogo único em casa do melhor (ou neutro na final);
// a duas mãos, a 2.ª mão é em casa do melhor.
import { SORTEIOS, type Ranhura } from '../../config/calendario.ts';
import { hash32, type Rng } from '../../core/rng.ts';
import { vencedor, type Competicao, type JogoR, type RondaFutura } from './base.ts';

export interface Slot {
  semana: number;
  ranhura: Ranhura;
  dias: number[];
}

export interface RondaCfg {
  maos: 1 | 2;
  /** 1 slot (jogo único) ou 2 slots (ida e volta). */
  slots: Slot[];
  neutra?: boolean;
  /** Prompt 28: na final em campo neutro, o lado "casa" sai de um sorteio determinístico (sem gastar o gerador). */
  sorteio?: boolean;
}

export class MataMata implements Competicao {
  /** Ronda em que cada clube foi eliminado (0-based); o vencedor fica com o nº de rondas. */
  fase = new Map<number, number>();
  vencedorFinal: number | null = null;
  finalista: number | null = null;
  jogoFinal: JogoR | null = null;
  participantes: number[] | null = null;
  private rondas: RondaCfg[] = [];
  private emProva: number[] = [];
  private ronda = 0;
  private abertos: JogoR[] = [];
  private criados = new Set<string>();
  private semente: number[] = [];

  constructor(
    public id: string,
    public nome: string,
    public tipo: 'playoff' | 'barragem' | 'continental',
    /** Participantes por ordem de cabeça-de-série (melhor primeiro), ou null se ainda não se sabem. */
    private obter: () => number[] | null,
    /** Configuração das rondas, dado o nº de rondas necessário. */
    private planear: (nRondas: number) => RondaCfg[],
    private rng: Rng,
  ) {}

  /** Volta a ligar as funções (estado gravado, 18/12/2026: as funções não se gravam; o dono religa-as ao restaurar). */
  ligar(obter: () => number[] | null, planear: (nRondas: number) => RondaCfg[]) { this.obter = obter; this.planear = planear; }

  private iniciar(): boolean {
    if (this.participantes) return true;
    const p = this.obter();
    if (!p) return false;
    this.participantes = p;
    this.semente = p;
    this.emProva = [...p];
    const n = Math.max(1, Math.ceil(Math.log2(p.length)));
    this.rondas = p.length < 2 ? [] : this.planear(n);
    if (p.length === 1) this.vencedorFinal = p[0];
    return true;
  }

  private seed(c: number): number {
    return this.semente.indexOf(c);
  }

  jogosDaSemana(s: number): JogoR[] {
    if (!this.iniciar() || this.vencedorFinal !== null) return [];
    const out: JogoR[] = [];
    const cfg = this.rondas[this.ronda];
    if (!cfg) return out;
    const chave = `${this.ronda}`;
    // Continentais: sorteio logo que se conhecem os apurados (SORTEIOS); as outras, na semana da 1.ª mão.
    const sorteia = this.tipo === 'continental' && SORTEIOS.continentais_antecipados ? cfg.slots[0].semana >= s : cfg.slots[0].semana === s;
    if (sorteia && !this.criados.has(chave)) {
      this.criados.add(chave);
      this.criarRonda(cfg);
    }
    for (const j of this.abertos) if (j.semana === s && !j.r) out.push(j);
    return out;
  }

  jogosPrevistos(s: number): JogoR[] { return this.abertos.filter((j) => j.semana === s && !j.r); }
  previstosDo(s: number, c: number, out: JogoR[], ate = s) { for (const j of this.abertos) if ((j.casa === c || j.fora === c) && j.semana >= s && j.semana <= ate && !j.r) out.push(j); }

  rondasFuturas(c: number): RondaFutura[] {
    if (!this.participantes || this.vencedorFinal !== null || this.fase.has(c) || !this.participantes.includes(c)) return [];
    const de = this.criados.has(`${this.ronda}`) ? this.ronda + 1 : this.ronda, out: RondaFutura[] = [];
    for (let r = de; r < this.rondas.length; r++) for (const s of this.rondas[r].slots) out.push({ semana: s.semana, dias: s.dias, ronda: r, final: r === this.rondas.length - 1 });
    return out;
  }

  private criarRonda(cfg: RondaCfg) {
    const ordem = [...this.emProva].sort((a, b) => this.seed(a) - this.seed(b));
    // Na 1.ª ronda: depois dela devem ficar 2^(rondas-1) clubes (ou metade, numa eliminatória de ronda única).
    const n = ordem.length;
    const alvo = Math.max(Math.ceil(n / 2), 1 << (this.rondas.length - 1));
    const isentos = this.ronda === 0 ? n - 2 * (n - alvo) : 0;
    const jogam = ordem.slice(isentos);
    this.abertos = [];
    for (let i = 0; i < jogam.length / 2; i++) {
      const melhor = jogam[i];
      const pior = jogam[jogam.length - 1 - i];
      if (cfg.maos === 1) {
        const s = cfg.slots[0];
        const troca = cfg.neutra && cfg.sorteio && (hash32(this.id, melhor, pior, s.semana) & 1) === 1;
        this.abertos.push({ comp: this.id, ronda: this.ronda + 1, semana: s.semana, ranhura: s.ranhura, dia: this.rng.pick(s.dias), casa: troca ? pior : melhor, fora: troca ? melhor : pior, decisivo: true, neutro: !!cfg.neutra });
      } else {
        const [s1, s2] = cfg.slots;
        const ida: JogoR = { comp: this.id, ronda: this.ronda + 1, semana: s1.semana, ranhura: s1.ranhura, dia: this.rng.pick(s1.dias), casa: pior, fora: melhor };
        const volta: JogoR = { comp: this.id, ronda: this.ronda + 1, semana: s2.semana, ranhura: s2.ranhura, dia: this.rng.pick(s2.dias), casa: melhor, fora: pior, decisivo: true, ida };
        this.abertos.push(ida, volta);
      }
    }
    // Isentos passam directamente.
    this.isentos = ordem.slice(0, isentos);
  }
  private isentos: number[] = [];

  registar(j: JogoR) {
    if (!j.decisivo) return;
    const v = vencedor(j);
    const p = v === j.casa ? j.fora : j.casa;
    this.fase.set(p, this.ronda);
    if (this.abertos.every((x) => x.r)) {
      const vencedores = this.abertos.filter((x) => x.decisivo).map((x) => vencedor(x));
      this.emProva = [...this.isentos, ...vencedores];
      this.isentos = [];
      if (this.ronda === this.rondas.length - 1) {
        this.vencedorFinal = v;
        this.finalista = p;
        this.jogoFinal = j;
        this.fase.set(v, this.rondas.length);
      }
      this.ronda++;
    }
  }

  /** Prompt 28: ronda em curso (0 = primeira), número de rondas e clubes ainda em prova. */
  estadoRondas(): { ronda: number; nRondas: number; emProva: number[] } {
    return { ronda: this.ronda, nRondas: this.rondas.length, emProva: [...this.emProva] };
  }

  /** Clubes ainda em prova (no fim: os vencedores da última ronda). */
  sobreviventes(): number[] {
    return [...this.emProva];
  }

  /** Nº de rondas (0 antes do sorteio). */
  get nRondas(): number { return this.rondas.length; }

  terminada(): boolean {
    return this.vencedorFinal !== null || (this.participantes !== null && this.participantes.length === 0);
  }
}
