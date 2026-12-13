// Dados reais importados no aparelho (DECISIONS 290). Sem importações: é lido por config/fm27.ts antes de tudo o resto.
// O arranque (main.ts na interface, sim.worker.ts no motor) lê o IndexedDB e marca aqui, ANTES de carregar o resto
// do jogo, que há dados reais: a fonte passa a fm27 e, no motor, os ficheiros importados sobrepõem-se aos de packs/.
// O pacote publicado não traz nenhum dado real: tudo isto vem do zip que o utilizador escolheu no seu aparelho.

interface Global { __futceoDadosReais?: { activo: boolean; ficheiros: Record<string, string> | null } }
const g = globalThis as Global;

/** Marca a importação feita no aparelho (ficheiros: camada packs-fm27, só no motor; na interface basta o aviso). */
export function definirDadosReais(ficheiros: Record<string, string> | null): void {
  g.__futceoDadosReais = { activo: true, ficheiros };
}
/** Há dados reais importados no aparelho? */
export function dadosReaisActivos(): boolean {
  return g.__futceoDadosReais?.activo === true;
}
/** Ficheiros da camada importada (caminhos `/packs-fm27/...`), ou null. */
export function ficheirosDadosReais(): Record<string, string> | null {
  return g.__futceoDadosReais?.ficheiros ?? null;
}
