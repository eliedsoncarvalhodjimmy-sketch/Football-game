// Altura e constituição de um jogador (Anexo E1.4: altura 1,65–2,00 m; constituição 0,90–1,10 da largura).
// O plantel não guarda a altura: deriva-se de forma determinística do id (sempre a mesma para o mesmo jogador),
// da posição (guarda-redes e centrais mais altos), do jogo aéreo (cabeceamento / jogo aéreo do GR) e da agilidade.
// A constituição segue a força. Só serve o desenho; não entra no motor.
import { hashSeed } from './faceParts/shared.ts';

export interface Fisico { altura: number; constituicao: number }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function fisicoJogador(id: string, pos: string, attrs: Partial<Record<string, number>> = {}): Fisico {
  const h = hashSeed(`fisico:${id}`);
  // Aproximação a uma normal: média de três uniformes (−1..1).
  const u = (k: number) => ((h >>> (k * 8)) & 0xff) / 127.5 - 1;
  const z = (u(0) + u(1) + u(2)) / 1.0;
  const base = pos === 'GR' ? 1.89 : pos === 'DC' ? 1.86 : /^(MC|MDC|PL|AC)$/.test(pos) ? 1.81 : 1.78;
  const at = (k: string) => ((attrs[k] ?? 10) - 10) / 10;
  const aereo = pos === 'GR' ? at('jae') : at('cab');
  const altura = clamp(base + 0.045 * z + 0.035 * aereo - 0.02 * at('agi'), pos === 'GR' ? 1.78 : 1.65, 2.0);
  const v = ((h >>> 24) & 0xff) / 255 - 0.5;
  const constituicao = clamp(1 + 0.07 * at('for') + 0.04 * v + 0.15 * (altura - 1.8), 0.9, 1.1);
  return { altura: +altura.toFixed(3), constituicao: +constituicao.toFixed(3) };
}
