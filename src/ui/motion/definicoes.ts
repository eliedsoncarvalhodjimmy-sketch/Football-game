// Prompt 18, Bloco 4: definição "Animações de negociação" (Sempre / Só negócios importantes / Nunca), em localStorage e
// nunca no save (como as cutscenes, `src/cutscene/persistencia.ts`). Armazenamento injectável para testar sem DOM.
import { MOTION, MODOS_MOTION, type ModoMotion } from '../../config/motion.ts';

export interface Armazenamento { getItem(chave: string): string | null; setItem(chave: string, valor: string): void }

export const ROTULO_MODO: Record<ModoMotion, string> = { sempre: 'Sempre', importantes: 'Só negócios importantes', nunca: 'Nunca' };

export function lerModoMotion(arm: Armazenamento | undefined = globalThis.localStorage): ModoMotion {
  try {
    const v = arm?.getItem(MOTION.chave_definicoes);
    return (MODOS_MOTION as readonly string[]).includes(v ?? '') ? (v as ModoMotion) : MOTION.modo_defeito;
  } catch {
    return MOTION.modo_defeito;
  }
}

export function gravarModoMotion(m: ModoMotion, arm: Armazenamento | undefined = globalThis.localStorage) {
  try { arm?.setItem(MOTION.chave_definicoes, m); } catch { /* sem armazenamento: dura só esta sessão */ }
}

/** Mostra a animação? A renegociação de dívidas conta sempre como importante (decisão do utilizador). */
export function deveMostrarMotion(modo: ModoMotion, importante: boolean, divida = false): boolean {
  if (modo === 'nunca') return false;
  if (modo === 'sempre') return true;
  return importante || divida;
}

export function htmlDefinicoesMotion(): string {
  const actual = lerModoMotion();
  return `<div class="grelha">
    <section class="c s12"><h2>Animações de negociação</h2>
      <div class="seg" role="radiogroup" aria-label="Quando mostrar as animações de negociação">
        ${MODOS_MOTION.map((m) => `<button data-motion-modo="${m}" class="${m === actual ? 'on' : ''}" aria-pressed="${m === actual}">${ROTULO_MODO[m]}</button>`).join('')}
      </div>
      <div class="rot" style="margin-top:14px">Mesa de negociação, contraproposta, leilão, assinatura e apresentação (1 a 3 s; até 6 s nas grandes contratações). A renegociação de dívidas conta sempre como importante. Toca para saltar. Fica só neste dispositivo.</div>
    </section>
  </div>`;
}

export function ligarDefinicoesMotion(el: HTMLElement, redesenhar: () => void) {
  el.querySelectorAll<HTMLButtonElement>('[data-motion-modo]').forEach((b) => b.addEventListener('click', () => { gravarModoMotion(b.dataset.motionModo as ModoMotion); redesenhar(); }));
}
