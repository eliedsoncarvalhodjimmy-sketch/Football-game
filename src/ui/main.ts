// Arranque da app (Prompt 5, Bloco A1).
import './estilo.css';
import { lerMetaDadosReais } from '../dadosReais/armazem.ts';
import { definirDadosReais } from '../dadosReais/runtime.ts';

declare const __FUTCEO_PACOTE_IMAGENS__: boolean;

// Dados reais importados neste aparelho (DECISIONS 290): marca-se a fonte antes de carregar a interface (config/fm27.ts
// decide-a ao carregar). A camada em si só é lida pelo motor, no worker.
void (async () => {
  if (await lerMetaDadosReais()) definirDadosReais(null);
  (await import('./app.ts')).arrancar();
})();
// O protótipo num link (DECISIONS 267) corre numa página que não aceita service workers: não se regista.
if ('serviceWorker' in navigator && import.meta.env.PROD && !__FUTCEO_PACOTE_IMAGENS__) navigator.serviceWorker.register('./sw.js').catch(() => undefined);
