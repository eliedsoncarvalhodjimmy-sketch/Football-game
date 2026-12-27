// Reputação de treinadores e seleccionadores no fecho da época (26/12/2026). Os atributos e o OVR evoluem nas fichas do staff
// (Prompt 30: src/staff/fichas.ts e revisao.ts).
import { EVOLUCAO_PESSOAS as EV } from '../config/evolucaoPessoas.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const limitar = (s: number) => clamp(s, -EV.limite, EV.limite);

/** Reputação depois da época: a variação `d` já limitada; perto do topo sobe mais devagar. */
export function novaReputacao(rep: number, d: number): number {
  return clamp(Math.round(rep + (d > 0 ? d * Math.min(1, (100 - rep) / EV.reputacao_escala) : d)), 1, 100);
}
