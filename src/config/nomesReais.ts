// Nomes reais com alternativa genérica (Prompt 16). No modo gerado (o único que pode ser publicado) usa-se sempre a alternativa.
import NOMES from './nomes_reais.json';

export type ChaveNome = 'nxgn' | 'jornalista';
export function nomeReal(chave: ChaveNome, fonte: string): string {
  const n = NOMES[chave];
  return fonte === 'fm27' ? n.real : n.generico;
}
export const DESCRICAO_JORNALISTA = (NOMES as { jornalista: { descricao: string } }).jornalista.descricao;
