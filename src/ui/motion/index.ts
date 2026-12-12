// Prompt 18, Bloco 4: motion graphics das negociações (DECISIONS 286). Ponto de entrada para a interface:
// decide os momentos, aplica a definição do utilizador e toca as cenas. O motor não importa nada daqui.
import type { DadosMotionNeg } from '../../jogo/motionNeg.ts';
import { detectarMomentos, instantaneo, type Instantaneo } from './momentos.ts';
import { cenaNegociacao, cenaDivida, type DadosMotionDivida } from './cenas.ts';
import { lerModoMotion, deveMostrarMotion } from './definicoes.ts';
import { tocarMotion } from './leitor.ts';

export { htmlDefinicoesMotion, ligarDefinicoesMotion } from './definicoes.ts';
export type { DadosMotionDivida } from './cenas.ts';

/** Última vista de cada negociação (por id), para saber o que mudou. Só nesta sessão da interface. */
const vistas = new Map<number, Instantaneo>();

/** Chamar sempre que a vista de uma negociação é desenhada; toca o momento novo, se o houver e a definição deixar. */
export function motionNegociacao(d: DadosMotionNeg): Promise<void> {
  const antes = vistas.get(d.id);
  vistas.set(d.id, instantaneo(d));
  const ms = detectarMomentos(antes, d);
  if (!ms.length || !deveMostrarMotion(lerModoMotion(), d.importante)) return Promise.resolve();
  return tocarMotion(ms.map((m) => cenaNegociacao(m, d)), d.meu.cores);
}

/** Proposta de renegociação enviada ao credor, com o Director Financeiro. */
export function motionDivida(d: DadosMotionDivida): Promise<void> {
  if (!deveMostrarMotion(lerModoMotion(), true, true)) return Promise.resolve();
  return tocarMotion([cenaDivida(d)], d.meu.cores);
}
