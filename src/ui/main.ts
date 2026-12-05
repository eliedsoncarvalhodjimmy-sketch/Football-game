// Arranque da app (Prompt 5, Bloco A1).
import './estilo.css';
import { arrancar } from './app.ts';

declare const __FUTCEO_PACOTE_IMAGENS__: boolean;

arrancar();
// O protótipo num link (DECISIONS 267) corre numa página que não aceita service workers: não se regista.
if ('serviceWorker' in navigator && import.meta.env.PROD && !__FUTCEO_PACOTE_IMAGENS__) navigator.serviceWorker.register('./sw.js').catch(() => undefined);
