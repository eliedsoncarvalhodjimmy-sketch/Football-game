// Poupança de energia: menos quadros por segundo no jogo 2D, sem antialiasing nos corpos 3D e mais pausa entre dias na
// simulação. Em localStorage (só este aparelho), como as outras definições de ecrã.
import { ENERGIA } from '../config/energia.ts';
import type { Armazenamento } from './motion/definicoes.ts';

export function poupancaLigada(arm: Armazenamento | undefined = globalThis.localStorage): boolean {
  try {
    const v = arm?.getItem(ENERGIA.chave_definicoes);
    return v === null || v === undefined ? ENERGIA.ligada_defeito : v === '1';
  } catch { return ENERGIA.ligada_defeito; }
}

export function gravarPoupanca(ligada: boolean, arm: Armazenamento | undefined = globalThis.localStorage) {
  try { arm?.setItem(ENERGIA.chave_definicoes, ligada ? '1' : '0'); } catch { /* sem armazenamento: dura só esta sessão */ }
}

export function htmlDefinicoesEnergia(): string {
  const on = poupancaLigada();
  return `<div class="grelha">
    <section class="c s12"><h2>Poupança de energia</h2>
      <div class="seg" role="radiogroup" aria-label="Poupança de energia">
        <button data-energia="1" class="${on ? 'on' : ''}" aria-pressed="${on}">Ligada</button><button data-energia="0" class="${on ? '' : 'on'}" aria-pressed="${!on}">Desligada</button>
      </div>
      <div class="rot" style="margin-top:14px">Menos bateria e menos aquecimento: o jogo 2D a ${ENERGIA.fps_jogo} imagens por segundo e com contornos mais simples nos jogadores, e uma pausa de ${ENERGIA.simulacao_dia_ms / 1000} s entre dias na simulação (cada dia leva 3 a 5 s). Com a app em segundo plano, a simulação pára sempre. Fica só neste dispositivo.</div>
    </section>
  </div>`;
}

export function ligarDefinicoesEnergia(el: HTMLElement, redesenhar: () => void) {
  el.querySelectorAll<HTMLButtonElement>('[data-energia]').forEach((b) => b.addEventListener('click', () => { gravarPoupanca(b.dataset.energia === '1'); redesenhar(); }));
}
