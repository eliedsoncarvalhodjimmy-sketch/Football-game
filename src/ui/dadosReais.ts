// Ecrã inicial: "Importar dados reais" (DECISIONS 290). O utilizador escolhe um zip no aparelho (Ficheiros, Drive, iCloud);
// a conversão corre num worker em segundo plano, com barra de progresso, e fica guardada no IndexedDB deste aparelho.
// Nada sai do aparelho: não há envio para o site nem para o repositório. Sem importação o jogo corre com os dados gerados.
import { lerMetaDadosReais, apagarDadosReais, pedirPersistencia, espacoAparelho, type MetaDadosReais } from '../dadosReais/armazem.ts';
import type { MsgImportar } from '../worker/importar.worker.ts';
import { DATA_SOURCE } from '../config/fm27.ts';

const mb = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',')} MB`);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const data = (iso: string) => new Date(iso).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function estado(meta: MetaDadosReais | null, espaco: { usado: number; quota: number } | null): string {
  const esp = espaco ? ` · aparelho: ${mb(espaco.usado)} usados de ${mb(espaco.quota)} disponíveis para o jogo` : '';
  // Sem importação neste aparelho: dados reais só se esta construção já os trouxer (construção privada, DECISIONS 267/290).
  if (!meta) return DATA_SOURCE === 'fm27'
    ? `<div class="rot"><b>Dados reais</b> incluídos nesta versão do jogo${esp}. Importar um zip substitui-os neste aparelho.</div>`
    : `<div class="rot">Dados gerados (os da versão publicada)${esp}.</div>`;
  return `<div class="rot dr-estado"><b>Dados reais</b> importados em ${data(meta.importadoEm)}: ${meta.jogadores.toLocaleString('pt-PT')} jogadores, ${meta.clubes} clubes, ${meta.staff.toLocaleString('pt-PT')} staff · ${mb(meta.bytes)}${esp}.<br>
    ${meta.edicoes || meta.logos ? `${[meta.edicoes ? `Edições: ${meta.edicoes.fotos} fotos escolhidas à mão (${meta.edicoes.jogadores} jogadores, ${meta.edicoes.staff + meta.edicoes.staffPorNome} staff, ${meta.edicoes.clubes} clubes${meta.edicoes.novos ? `, ${meta.edicoes.novos} jogadores novos` : ''})` : '', meta.logos ? `${meta.logos.toLocaleString('pt-PT')} logos` : ''].filter(Boolean).join(' · ')} · imagens ${mb(meta.imagensBytes ?? 0)}.<br>` : ''}
    ${meta.persistente ? 'Armazenamento persistente: o browser não os apaga sozinho.' : 'Armazenamento não persistente: o browser pode apagá-los se faltar espaço (instala a app no ecrã principal para o evitar).'}</div>`;
}

/** Monta o bloco no contentor dado (ecrã de entrada). */
export async function montarDadosReais(caixa: HTMLElement): Promise<void> {
  const [meta, espaco] = await Promise.all([lerMetaDadosReais(), espacoAparelho()]);
  caixa.innerHTML = `<div class="dr">
    ${estado(meta, espaco)}
    <div class="dr-botoes"><button class="btn" id="dr-importar">${meta ? 'Importar de novo' : 'Importar dados reais'}</button>${meta ? '<button class="btn" id="dr-apagar">Apagar dados reais</button>' : ''}</div>
    <input type="file" id="dr-ficheiro" accept=".zip,application/zip,application/x-zip-compressed" hidden>
    <div class="dr-prog" hidden><div class="dr-texto rot"></div><div class="in-barra dr-barra"><i></i></div></div>
    <div class="dr-erro en-erro" role="alert" hidden></div>
    <div class="rot dr-nota">Zip escolhido neste aparelho (Ficheiros, Drive, iCloud) com os CSV, o edicoes.json e a pasta logos/. Depois da primeira importação, um zip só com o edicoes.json e/ou os logos actualiza essa parte. Fica só aqui: não vai para o site nem para o repositório.</div>
  </div>`;
  const input = caixa.querySelector<HTMLInputElement>('#dr-ficheiro')!;
  caixa.querySelector('#dr-importar')!.addEventListener('click', () => input.click());
  caixa.querySelector('#dr-apagar')?.addEventListener('click', async () => {
    if (!confirm('Apagar os dados reais deste aparelho? O jogo volta aos dados gerados. As carreiras gravadas com dados reais deixam de carregar até voltares a importar o mesmo zip.')) return;
    await apagarDadosReais();
    location.reload();
  });
  input.addEventListener('change', async () => {
    const f = input.files?.[0];
    if (!f) return;
    const prog = caixa.querySelector<HTMLElement>('.dr-prog')!, texto = caixa.querySelector<HTMLElement>('.dr-texto')!;
    const barra = caixa.querySelector<HTMLElement>('.dr-barra i')!, erro = caixa.querySelector<HTMLElement>('.dr-erro')!;
    const botoes = caixa.querySelectorAll<HTMLButtonElement>('.dr-botoes button');
    const mostrar = (fr: number, t: string) => { prog.hidden = false; texto.textContent = t; barra.style.width = `${Math.round(fr * 100)}%`; };
    erro.hidden = true;
    botoes.forEach((b) => (b.disabled = true));
    mostrar(0.01, `A ler ${f.name} (${mb(f.size)})…`);
    const persistente = await pedirPersistencia();
    const zip = await f.arrayBuffer();
    const w = new Worker(new URL('../worker/importar.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (ev: MessageEvent<MsgImportar>) => {
      const m = ev.data;
      if (m.tipo === 'progresso') { mostrar(m.fraccao, m.texto); return; }
      w.terminate();
      if (m.tipo === 'erro') {
        prog.hidden = true;
        botoes.forEach((b) => (b.disabled = false));
        erro.hidden = false;
        erro.textContent = `A importação falhou: ${m.msg}`;
        input.value = '';
        return;
      }
      mostrar(1, `Importados ${m.meta.jogadores.toLocaleString('pt-PT')} jogadores e ${m.meta.clubes} clubes${m.meta.edicoes ? `, ${m.meta.edicoes.fotos} fotos das edições` : ''}${m.meta.logos ? `, ${m.meta.logos} logos` : ''}. A recarregar o jogo com os dados reais…`);
      if (m.meta.avisos.length) texto.insertAdjacentHTML('beforeend', `<details><summary>${m.meta.avisos.length} avisos</summary>${m.meta.avisos.map((a) => `<div>${esc(a)}</div>`).join('')}</details>`);
      setTimeout(() => location.reload(), m.meta.avisos.length ? 2500 : 1200);
    };
    w.onerror = (ev) => { erro.hidden = false; erro.textContent = `A importação falhou: ${ev.message}`; botoes.forEach((b) => (b.disabled = false)); };
    w.postMessage({ zip, persistente }, [zip]);
  });
}
