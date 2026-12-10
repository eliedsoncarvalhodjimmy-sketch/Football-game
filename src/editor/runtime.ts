// Estado das edições que vive no worker (não entra nos arrays do mundo): altura e peso editados e fotos da galeria.
// Reconstrói-se a partir do registo (camada + comandos) ao carregar. Sem dependências, para o gerador de corpos o poder ler.
export const fisicoEditado = new Map<string, { altura?: number; peso?: number }>();
export const fotosGaleria = new Map<string, string>();

export function limparRuntime() { fisicoEditado.clear(); fotosGaleria.clear(); }
