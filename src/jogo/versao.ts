// Aviso de versão do motor nas gravações (leve: a interface usa-o sem carregar a sessão).
import { VERSAO_MOTOR } from '../config/interface.ts';

/**
 * Gravação de outra versão do motor (Prompt 13, Bloco 3: acções e atributos novos): abre na mesma, mas com aviso —
 * o jogo é reconstruído com o motor actual a partir dos comandos, e os resultados podem diferir dos que se viram.
 * Os dados reais (fm27) só entram em jogos novos: uma gravação "gerado" continua "gerado" (avisoOrigem).
 */
export function avisoVersao(r: { versaoMotor?: string }): string | null {
  if (r.versaoMotor === VERSAO_MOTOR) return null;
  return `Esta gravação foi feita com outra versão do motor (${r.versaoMotor || 'antiga'}; a actual é ${VERSAO_MOTOR}). O jogo é reconstruído com o motor actual: os resultados, os atributos e as finanças podem não ser os que viste. Os dados reais só entram em jogos novos.`;
}
