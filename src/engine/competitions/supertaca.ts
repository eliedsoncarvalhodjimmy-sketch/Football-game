// Supertaça (18/12/2026): jogo único entre dois clubes, ou meias-finais e final entre quatro (formato de Espanha e
// Itália). Os participantes conhecem-se no início da época (época anterior), por isso os jogos da 1.ª ronda ficam
// marcados logo na criação (o calendário e os amigáveis da pré-temporada vêem-nos); a final do formato a quatro é
// marcada quando acabam as meias. Ordem dos participantes: [campeão, vencedor da taça, vice, finalista da taça] —
// meias 1.º × 4.º e 2.º × 3.º; joga em casa do melhor quando não é em campo neutro.
import type { Rng } from '../../core/rng.ts';
import { vencedor, type Competicao, type JogoR, type RondaFutura } from './base.ts';

export interface RondaSupertaca { semana: number; dias: number[] }

export class Supertaca implements Competicao {
  tipo = 'supertaca' as const;
  vencedorFinal: number | null = null;
  finalista: number | null = null;
  jogoFinal: JogoR | null = null;
  /** Ronda (1..) em que cada clube saiu; o vencedor fica com o nº de rondas + 1. */
  fase = new Map<number, number>();
  jogos: JogoR[] = [];

  constructor(public id: string, public nome: string, public participantes: number[], readonly rondas: RondaSupertaca[], private neutra: boolean, private rng: Rng) {
    const p = participantes;
    if (p.length === 4) this.jogos.push(this.jogo(1, p[0], p[3]), this.jogo(1, p[1], p[2]));
    else if (p.length === 2) this.jogos.push(this.jogo(this.nRondas, p[0], p[1]));
  }

  get nRondas() { return this.participantes.length === 4 ? 2 : 1; }

  private jogo(ronda: number, casa: number, fora: number): JogoR {
    const r = this.rondas[ronda - 1];
    return { comp: this.id, ronda, semana: r.semana, ranhura: r.dias.some((d) => d >= 5) ? 'fds' : 'meio', dia: this.rng.pick(r.dias), casa, fora, decisivo: true, neutro: this.neutra };
  }

  jogosDaSemana(s: number): JogoR[] { return this.jogos.filter((j) => j.semana === s && !j.r); }
  jogosPrevistos(s: number): JogoR[] { return this.jogosDaSemana(s); }

  rondasFuturas(c: number): RondaFutura[] {
    if (this.nRondas < 2 || this.jogos.length > 2 || !this.participantes.includes(c) || this.fase.has(c)) return [];
    const r = this.rondas[1];
    return [{ semana: r.semana, dias: r.dias, ronda: 2, final: true }];
  }

  registar(j: JogoR) {
    const v = vencedor(j), p = v === j.casa ? j.fora : j.casa;
    this.fase.set(p, j.ronda);
    if (j.ronda === this.nRondas) {
      this.vencedorFinal = v; this.finalista = p; this.jogoFinal = j; this.fase.set(v, this.nRondas + 1);
      return;
    }
    const meias = this.jogos.filter((x) => x.ronda === 1);
    if (meias.every((x) => x.r)) {
      const [a, b] = meias.map((x) => vencedor(x)).sort((x, y) => this.participantes.indexOf(x) - this.participantes.indexOf(y));
      this.jogos.push(this.jogo(2, a, b));
    }
  }

  terminada(): boolean { return this.vencedorFinal !== null || this.participantes.length < 2; }
}
