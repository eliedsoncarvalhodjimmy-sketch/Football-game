// O staff no motor 2D (Prompt 31, 3.3): quanto os atributos da equipa valem neste momento (fase, palestra, correcção ao
// intervalo, reacção depois de sofrer, determinação a perder no fim). Os duelos (bolas paradas, GR, penáltis, cartões e
// desgaste) lêem `EstadoEquipa.staff` directamente.
import { EM_JOGO as J, TECTOS } from '../../config/staffEfeitos.ts';
import { TICK_S } from '../../config/match2d/fisica.ts';
import type { Equipa, Estado2D } from './tipos.ts';

const MIN = 60 / TICK_S, INTERVALO = 45 * MIN;
const lim = (x: number, a: number) => (x < -a ? -a : x > a ? a : x);

export function multStaff(s: Estado2D, e: Equipa): number {
  const q = s.equipas[e], S = q.staff;
  if (!S) return 1;
  const perde = s.estat.golos[e] < s.estat.golos[1 - e], segunda = s.tick >= INTERVALO;
  let p = S.palestra * (perde && segunda ? 1 + S.aPerder : 1);
  if (segunda && q.fase === S.correccao.fase) p += S.correccao.mais;
  if (perde && s.tick >= J.determinacao_minuto * MIN) p += S.determinacao;
  // Depois de sofrer a equipa quebra uns minutos; um motivador encurta a quebra.
  if (q.sofreuAos !== undefined && q.sofreuAos >= 0 && s.tick - q.sofreuAos < S.reaccaoMin * MIN) p -= J.reaccao_quebra;
  return 1 + lim(p, TECTOS.jogo_principal) + lim(S.fase[q.fase] ?? 0, TECTOS.jogo_staff);
}
