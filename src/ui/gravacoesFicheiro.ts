// Gravações entre aparelhos (DECISIONS 290, Fase 3): exportar uma carreira para um ficheiro e importá-la noutro aparelho.
// No telemóvel/tablet a exportação abre a folha de partilha (Guardar em Ficheiros, Drive, AirDrop…); sem ela, descarrega.
import { guardar, ranhuraLivre, type Gravacao } from '../storage/saves.ts';
import { criarFicheiroGravacao, nomeFicheiroGravacao, lerFicheiroGravacao, avisoGravacaoNoAparelho } from '../storage/ficheiroGravacao.ts';
import { lerPerfil, gravarPerfil } from './contas.ts';
import { lerMetaDadosReais } from '../dadosReais/armazem.ts';
import { DATA_SOURCE } from '../config/fm27.ts';
import { INTERFACE, VERSAO_MOTOR } from '../config/interface.ts';

/** Exporta a gravação (com o perfil da conta). Devolve o nome do ficheiro. */
export async function exportarGravacao(g: Gravacao): Promise<string> {
  const nome = nomeFicheiroGravacao(g);
  const blob = new Blob([criarFicheiroGravacao(g, lerPerfil(g.conta))], { type: 'application/json' });
  const f = new File([blob], nome, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [f] })) {
    try { await nav.share({ files: [f], title: `FutCEO: ${g.clube}` }); return nome; } catch (e) { if ((e as Error).name === 'AbortError') return nome; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return nome;
}

/**
 * Abre o selector de ficheiros (tem de ser chamado no toque do utilizador) e importa a gravação para a conta, na primeira
 * ranhura livre. `fim` recebe a mensagem para mostrar (ou null se o utilizador cancelar).
 */
export function escolherGravacaoParaImportar(conta: string, fim: (msg: string | null, ok: boolean) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const ficheiro = input.files?.[0];
    if (!ficheiro) { fim(null, false); return; }
    try {
      const f = lerFicheiroGravacao(await ficheiro.text());
      const r = await ranhuraLivre(conta, INTERFACE.ranhuras);
      if (r === null) { fim(`Não há ranhuras livres (${INTERFACE.ranhuras}). Apaga uma carreira e importa outra vez.`, false); return; }
      await guardar({ ...f.gravacao, conta, ranhura: r, automatica: false });
      if (f.perfil && !lerPerfil(conta)) gravarPerfil(conta, f.perfil);
      const ass = (await lerMetaDadosReais())?.assinatura ?? '';
      const aviso = avisoGravacaoNoAparelho(f.gravacao.registo, DATA_SOURCE, ass, VERSAO_MOTOR);
      fim(`Importada na ranhura ${r}: ${f.gravacao.clube} (${f.gravacao.epoca}, ${f.gravacao.data}).${aviso ? `\n\n${aviso}` : ''}`, true);
    } catch (e) {
      fim(`A importação falhou: ${(e as Error).message}`, false);
    }
  });
  input.click();
}
