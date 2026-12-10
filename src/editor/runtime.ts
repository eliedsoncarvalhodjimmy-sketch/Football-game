// Estado das edições que vive no worker (não entra nos arrays do mundo): altura e peso editados e fotos da galeria.
// Reconstrói-se a partir do registo (camada + comandos) ao carregar. Sem dependências, para o gerador de corpos o poder ler.
export const fisicoEditado = new Map<string, { altura?: number; peso?: number }>();
export const fotosGaleria = new Map<string, string>();

/** Originais dos campos editados (Paragem 3): `${alvo}:${id}` → campo → valor antes da primeira edição. */
export const originais = new Map<string, Record<string, string | number>>();

export function limparRuntime() { fisicoEditado.clear(); fotosGaleria.clear(); originais.clear(); }
