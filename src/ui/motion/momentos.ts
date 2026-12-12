// Prompt 18, Bloco 4: que momento(s) animar quando a negociação muda. Puro (sem DOM), para testar em Node.
import type { DadosMotionNeg } from '../../jogo/motionNeg.ts';

export type Momento = 'mesa' | 'contraproposta' | 'leilao' | 'assinatura' | 'fechado' | 'apresentacao' | 'divida';

/** O que a interface guarda da última vez que viu a negociação. */
export interface Instantaneo { fase: DadosMotionNeg['fase']; ronda: number; rivais: number }

export const instantaneo = (d: DadosMotionNeg): Instantaneo => ({ fase: d.fase, ronda: d.ronda, rivais: d.rivais.length });

const aberta = (f: DadosMotionNeg['fase']) => f === 'clube' || f === 'jogador';
const fechada = (f: DadosMotionNeg['fase']) => f === 'registo' || f === 'concluida';

/**
 * - abrir a conversa (primeira vista, ou passar do clube para o jogador) → mesa (e leilão se já há rivais);
 * - nova ronda na mesma fase (o outro lado respondeu com termos novos) → contraproposta;
 * - entrou um rival real → leilão;
 * - acordo fechado → assinatura e negócio fechado; numa grande contratação, apresentação.
 */
export function detectarMomentos(antes: Instantaneo | undefined, d: DadosMotionNeg): Momento[] {
  const out: Momento[] = [];
  if (!antes) {
    if (aberta(d.fase)) { out.push('mesa'); if (d.rivais.length) out.push('leilao'); }
    return out;
  }
  if (aberta(antes.fase) && fechada(d.fase)) {
    out.push('assinatura', 'fechado');
    if (d.grande && d.tipo !== 'renovacao') out.push('apresentacao');
    return out;
  }
  if (antes.fase === 'clube' && d.fase === 'jogador') out.push('mesa');
  else if (aberta(d.fase) && d.fase === antes.fase && d.ronda > antes.ronda) out.push('contraproposta');
  if (aberta(d.fase) && d.rivais.length > antes.rivais) out.push('leilao');
  return out;
}
