// Duas fontes em camadas (Prompt 13): os ficheiros da camada de cima (packs-fm27/, gerados pelo importador do FM27)
// substituem os de baixo (packs/) com o mesmo caminho; o resto lê-se de baixo.
import type { DataSource } from './DataSource.ts';

export class CamadaSource implements DataSource {
  constructor(private base: DataSource, private cima: DataSource) {}

  async listarPacotes(): Promise<string[]> {
    return [...new Set([...(await this.base.listarPacotes()), ...(await this.cima.listarPacotes())])].sort();
  }

  async lerTexto(pacote: string, caminho: string): Promise<string | null> {
    return (await this.cima.lerTexto(pacote, caminho)) ?? this.base.lerTexto(pacote, caminho);
  }

  async listarFicheiros(pacote: string, subpasta: string): Promise<string[]> {
    return [...new Set([...(await this.base.listarFicheiros(pacote, subpasta)), ...(await this.cima.listarFicheiros(pacote, subpasta))])].sort();
  }
}
