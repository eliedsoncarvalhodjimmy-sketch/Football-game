// Worker da importação dos dados reais (DECISIONS 290): recebe o zip escolhido no aparelho, converte-o com o importador do
// FM27 e grava a camada no IndexedDB. Corre em segundo plano (a interface só mostra a barra de progresso).
import { GlobSource } from '../data/GlobSource.ts';
import { carregarDados } from '../data/load.ts';
import { MUNDO } from '../config/mundo.ts';
import { lerZipDadosReais, importarDadosReais } from '../dadosReais/importarZip.ts';
import { gravarDadosReais, lerCamadaDadosReais, lerImagensDadosReais, lerMetaDadosReais, type MetaDadosReais } from '../dadosReais/armazem.ts';

export type MsgImportar =
  | { tipo: 'progresso'; fraccao: number; texto: string }
  | { tipo: 'feito'; meta: MetaDadosReais }
  | { tipo: 'erro'; msg: string };

const enviar = (m: MsgImportar) => (self as unknown as Worker).postMessage(m);
const pausa = () => new Promise((r) => setTimeout(r, 0));

// `persistente`: pedido na interface (navigator.storage.persist só existe na janela, e quer o toque do utilizador).
self.onmessage = async (ev: MessageEvent<{ zip: ArrayBuffer; persistente: boolean }>) => {
  try {
    enviar({ tipo: 'progresso', fraccao: 0.05, texto: 'A descomprimir o zip…' });
    await pausa();
    const conteudo = lerZipDadosReais(new Uint8Array(ev.data.zip));
    // O que já está no aparelho: edições e logos que o zip não traga ficam; um zip só com eles actualiza essa parte.
    const anterior = { camada: await lerCamadaDadosReais(), imagens: await lerImagensDadosReais() };
    enviar({ tipo: 'progresso', fraccao: 0.2, texto: 'A ler os pacotes do jogo…' });
    await pausa();
    const base = await carregarDados(new GlobSource({ soBase: true }));
    enviar({ tipo: 'progresso', fraccao: 0.3, texto: `A converter ${Object.keys(conteudo.textos).length} ficheiros de dados${conteudo.edicoes ? ', edições' : ''}${conteudo.logos.size ? `, ${conteudo.logos.size} logos` : ''}…` });
    await pausa();
    const r = importarDadosReais(conteudo, base.pacotes, MUNDO.inicio, anterior);
    enviar({ tipo: 'progresso', fraccao: 0.85, texto: 'A gravar no aparelho…' });
    await pausa();
    // Zip só com edições/logos: os totais dos dados (jogadores, clubes, staff) são os da importação anterior.
    const antes = r.relatorio ? null : await lerMetaDadosReais();
    const totais = antes ? { jogadores: antes.jogadores, clubes: antes.clubes, staff: antes.staff, importadoEm: antes.importadoEm } : { importadoEm: new Date().toISOString() };
    const meta: MetaDadosReais = { ...r.resumo, ...totais, persistente: ev.data.persistente };
    await gravarDadosReais(r.ficheiros, meta, r.imagens);
    enviar({ tipo: 'progresso', fraccao: 1, texto: 'Feito.' });
    enviar({ tipo: 'feito', meta });
  } catch (e) {
    enviar({ tipo: 'erro', msg: (e as Error).message });
  }
};
