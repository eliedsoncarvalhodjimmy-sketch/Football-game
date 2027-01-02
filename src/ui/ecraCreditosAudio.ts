// Prompt 10, Bloco 4: ecrã "Créditos de áudio" nas Definições. Lista estática (mesma tabela de
// docs/audio_creditos.md) — as músicas e as intros da UEFA são comerciais/oficiais, "sem licença — uso privado";
// avisa que têm de ser substituídas antes de qualquer publicação do jogo.
interface CreditoAudio { ficheiro: string; fonte: string; licenca: string }

const CREDITOS: CreditoAudio[] = [
  { ficheiro: 'amb_estadio_cheio.mp3', fonte: 'Fornecido pelo utilizador', licenca: 'sem licença — uso privado' },
  { ficheiro: 'amb_imprensa.mp3', fonte: 'Fornecido pelo utilizador', licenca: 'sem licença — uso privado' },
  { ficheiro: 'cut_champions.mp3', fonte: 'Intro oficial da UEFA Champions League', licenca: 'sem licença — uso privado (oficial/comercial)' },
  { ficheiro: 'cut_europa.mp3', fonte: 'Intro oficial da UEFA Europa League', licenca: 'sem licença — uso privado (oficial/comercial)' },
  { ficheiro: 'mus_menu.mp3', fonte: 'Música comercial', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_1.mp3', fonte: 'Música comercial', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_2.mp3', fonte: 'Música comercial', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_3.mp3', fonte: 'Música comercial', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_4.mp3', fonte: 'Música comercial', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_5.mp3', fonte: 'Anselmo Ralph — Fanatismo', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_6.mp3', fonte: 'Studio Bros — Trust feat. Tayra', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_7.mp3', fonte: 'LSD — Genius', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_8.mp3', fonte: "Jay-Z & Beyoncé — '03 Bonnie & Clyde", licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_9.mp3', fonte: 'Tems — Higher (ao vivo)', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_10.mp3', fonte: 'Tems — Me & U', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_11.mp3', fonte: 'Anselmo Ralph — Estás no Ponto', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_12.mp3', fonte: 'Anselmo Ralph — Única Mulher', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_13.mp3', fonte: 'Força Suprema — Deixa o Clima Rolar feat. Deezy', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_14.mp3', fonte: 'Deezy — D1Luv feat. Monsta', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_15.mp3', fonte: 'Deezy — Single', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_16.mp3', fonte: 'NGA x T-Rex x Van Sophie — Duas no Cubico', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_17.mp3', fonte: 'NGA — Quando o Kumbu Cair', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_18.mp3', fonte: 'NGA — Really feat. Força Suprema', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_19.mp3', fonte: 'Omah Lay — Holy Ghost', licenca: 'sem licença — uso privado' },
  { ficheiro: 'mus_gestao_20.mp3', fonte: 'Fábio Brazza e Péricles — Só Uma Noite', licenca: 'sem licença — uso privado' },
  { ficheiro: 'cut_champions.mp4 (som do vídeo)', fonte: 'UEFA Champions League 2026/27 Short Intro', licenca: 'sem licença — uso privado (oficial/comercial)' },
];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function htmlCreditosAudio(): string {
  return `<div class="grelha">
    <section class="c s12"><h2>Créditos de áudio</h2>
      <div class="rot" style="margin-bottom:10px">As músicas e as intros da UEFA fornecidas são comerciais/oficiais — têm de ser substituídas por conteúdo livre de direitos (ou licenciado) antes de qualquer publicação do jogo.</div>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr><th style="text-align:left;padding:4px 8px;white-space:normal;overflow-wrap:anywhere">Ficheiro</th><th style="text-align:left;padding:4px 8px;white-space:normal;overflow-wrap:anywhere">Fonte</th><th style="text-align:left;padding:4px 8px;white-space:normal;overflow-wrap:anywhere">Licença</th></tr></thead>
        <tbody>${CREDITOS.map((c) => `<tr><td style="padding:4px 8px;white-space:normal;overflow-wrap:anywhere">${esc(c.ficheiro)}</td><td style="padding:4px 8px;white-space:normal;overflow-wrap:anywhere">${esc(c.fonte)}</td><td style="padding:4px 8px;white-space:normal;overflow-wrap:anywhere">${esc(c.licenca)}</td></tr>`).join('')}</tbody>
      </table>
    </section>
  </div>`;
}
