// Worker da importação dos dados reais (DECISIONS 290): recebe o zip escolhido no aparelho, converte-o com o importador do
// FM27 e grava a camada no IndexedDB. Corre em segundo plano (a interface só mostra a barra de progresso).
import { GlobSource } from '../data/GlobSource.ts';
import { carregarDados } from '../data/load.ts';
import { MUNDO } from '../config/mundo.ts';
import { lerZipDadosReais, importarDadosReais } from '../dadosReais/importarZip.ts';
import { gravarDadosReais, type MetaDadosReais } from '../dadosReais/armazem.ts';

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
    const textos = lerZipDadosReais(new Uint8Array(ev.data.zip));
    enviar({ tipo: 'progresso', fraccao: 0.2, texto: 'A ler os pacotes do jogo…' });
    await pausa();
    const base = await carregarDados(new GlobSource({ soBase: true }));
    enviar({ tipo: 'progresso', fraccao: 0.3, texto: `A converter ${Object.keys(textos).length} ficheiros (jogadores, clubes, staff)…` });
    await pausa();
    const r = importarDadosReais(textos, base.pacotes, MUNDO.inicio);
    enviar({ tipo: 'progresso', fraccao: 0.85, texto: 'A gravar no aparelho…' });
    await pausa();
    const meta: MetaDadosReais = { ...r.resumo, importadoEm: new Date().toISOString(), persistente: ev.data.persistente };
    await gravarDadosReais(r.ficheiros, meta);
    enviar({ tipo: 'progresso', fraccao: 1, texto: 'Feito.' });
    enviar({ tipo: 'feito', meta });
  } catch (e) {
    enviar({ tipo: 'erro', msg: (e as Error).message });
  }
};
