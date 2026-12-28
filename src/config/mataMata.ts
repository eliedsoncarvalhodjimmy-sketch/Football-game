// Fases a eliminar nas Competições (28/12/2026): tema visual por competição e nº de eliminatórias de cada fase das europeias.

export type TemaKO = 'ucl' | 'uel' | 'uecl' | 'copa';

/** Tema pelo início do id (UCL, UCL_PO, UCL_ko…); as taças, supertaças, play-offs e outras continentais usam o das copas. */
export const TEMA_KO: [string, TemaKO][] = [['UCL', 'ucl'], ['UEL', 'uel'], ['UECL', 'uecl']];
export const temaKO = (id: string): TemaKO => TEMA_KO.find(([p]) => id === p || id.startsWith(`${p}_`))?.[1] ?? 'copa';

/** Eliminatórias por fase das europeias: antes do sorteio mostram-se os lugares «A definir». */
export const LUGARES_FASE: Record<string, number> = { 'Play-off': 8, 'Oitavos-de-final': 8, 'Quartos-de-final': 4, 'Meias-finais': 2, Final: 1 };

/** Até este nº de eliminatórias a fase aparece em cartões grandes; acima, em faixas. */
export const CARTOES_ATE = 4;
