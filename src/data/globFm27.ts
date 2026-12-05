// Ficheiros de packs-fm27/ (importação local do FM27, fora do repositório) para o browser. Só entra no pacote no modo fm27
// com a importação: nas construções do modo gerado (publicável) o Vite troca este módulo por globFm27Vazio.ts (vite.config.ts),
// para que nenhum dado do FM27 vá no pacote publicado.
export const ficheirosFm27 = import.meta.glob('/packs-fm27/**/*.{json,csv}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
