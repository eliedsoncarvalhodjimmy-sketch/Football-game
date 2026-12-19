// Arranque da app (Prompt 5, Bloco A1).
// Fontes dentro do pacote (15/12/2026): sem internet (ou com rede presa) a folha do Google Fonts bloqueava o arranque.
// Só os alfabetos latinos (português incluído) e os pesos usados.
import '@fontsource/inter/latin-400.css'; import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css'; import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-600.css'; import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/barlow-condensed/latin-500.css'; import '@fontsource/barlow-condensed/latin-ext-500.css';
import '@fontsource/barlow-condensed/latin-600.css'; import '@fontsource/barlow-condensed/latin-ext-600.css';
import '@fontsource/barlow-condensed/latin-700.css'; import '@fontsource/barlow-condensed/latin-ext-700.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css'; import '@fontsource/cormorant-garamond/latin-ext-500-italic.css';
import '@fontsource/jetbrains-mono/latin-500.css'; import '@fontsource/jetbrains-mono/latin-ext-500.css';
import './estilo.css';
import { lerMetaDadosReais, lerImagensDadosReais } from '../dadosReais/armazem.ts';
import { definirDadosReais } from '../dadosReais/runtime.ts';
import { registarImagensLocais } from './pacoteImagens.ts';

declare const __FUTCEO_PACOTE_IMAGENS__: boolean;

// Dados reais importados neste aparelho (DECISIONS 290): marca-se a fonte antes de carregar a interface (config/fm27.ts
// decide-a ao carregar). A camada em si só é lida pelo motor, no worker.
void (async () => {
  if (await lerMetaDadosReais()) {
    definirDadosReais(null);
    // Logos e fotos das edições guardados no aparelho (os caminhos logos/ e edicoes/ das imagens passam a apontar para eles).
    const imagens = await lerImagensDadosReais();
    if (imagens) registarImagensLocais(imagens);
  }
  (await import('./app.ts')).arrancar();
})();
// O protótipo num link (DECISIONS 267) corre numa página que não aceita service workers: não se regista.
if ('serviceWorker' in navigator && import.meta.env.PROD && !__FUTCEO_PACOTE_IMAGENS__) navigator.serviceWorker.register('./sw.js').catch(() => undefined);
// APK e link (16/12/2026): sem service worker. Se ficou algum de uma versão antiga, sai com as suas caches, para não servir
// código velho depois de instalar uma versão nova por cima.
if ('serviceWorker' in navigator && __FUTCEO_PACOTE_IMAGENS__) {
  void navigator.serviceWorker.getRegistrations().then(async (rs) => {
    if (!rs.length) return;
    await Promise.all(rs.map((r) => r.unregister()));
    if ('caches' in self) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    location.reload();
  }).catch(() => undefined);
}
