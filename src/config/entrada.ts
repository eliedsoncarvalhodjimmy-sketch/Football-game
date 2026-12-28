// Entrada em campo antes do jogo (28/12/2026, pedido do utilizador): abre ao tocar em «Jogar», com uma das fotografias dele e os
// logos dos dois clubes, enquanto o motor prepara os primeiros minutos. As fotografias ficam em assets/entrada-fonte/ (uso
// privado, fora do repositório); sem elas (modo gerado) o fundo é desenhado em código.
export const ENTRADA = {
  /** Duração em segundos: no mínimo `min_s`; fica até `max_s` se ainda não houver `minutos_prontos` do jogo. */
  min_s: 6, max_s: 10, minutos_prontos: 12,
  /** `foco`: ponto da imagem que nunca sai do ecrã. `europeia`: só em noites europeias. */
  fotos: [
    { f: 'escadas.jpg', foco: '45% 50%' }, { f: 'tunel.jpg', foco: '55% 60%' }, { f: 'corredor.jpg', foco: '45% 45%' }, { f: 'relvado.jpg', foco: '50% 45%' },
    { f: 'noite.jpg', foco: '50% 60%', europeia: true },
  ] as { f: string; foco: string; europeia?: boolean }[],
  /** Noites europeias: o id da prova sem a fase. */
  europeias: ['UCL', 'UEL', 'UECL', 'UESC'],
  chave_ultima: 'futceo-entrada',
};
