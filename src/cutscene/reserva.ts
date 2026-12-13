// Prompt 11B: a cadeia de reservas da cutscene — tenta cada forma por ordem (Champions: vídeo → animada) e fica com a
// primeira que abrir; nenhuma abre (ou todas lançam) → `aoFechar` corre já e o dia segue. Puro: cada passo é uma
// função que devolve `true` se abriu (e então chama ela própria `aoFechar` no fim) ou `false` se não abriu nada.
export type PassoCutscene = (aoFechar: () => void) => Promise<boolean>;

export async function abrirComReserva(passos: readonly PassoCutscene[], aoFechar: () => void): Promise<number> {
  let fechou = false;
  const umaVez = () => { if (fechou) return; fechou = true; aoFechar(); };
  for (let i = 0; i < passos.length; i++) {
    try { if (await passos[i](umaVez)) return i; } catch (e) { console.warn('Cutscene: passo falhou, a tentar a reserva:', e); }
  }
  umaVez();
  return -1;
}
