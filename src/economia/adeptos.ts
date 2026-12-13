// Adeptos activos (Prompt 13, Bloco 4): função monótona da base de adeptos, usada nas receitas e na assistência.
// A base (milhares) é o número mostrado ao jogador; ver ADEPTOS_ACTIVOS em src/config/economia.ts.
import { ADEPTOS_ACTIVOS as AA } from '../config/economia.ts';

/** Adeptos activos (milhares) de uma base de adeptos (milhares): igual até à referência, côncava acima. */
export function adeptosActivos(base: number): number {
  const b = Math.max(0, base);
  return b <= AA.referencia ? b : AA.referencia * Math.pow(b / AA.referencia, AA.expoente);
}

/** Termo da ocupação do estádio pela procura (adeptos activos por lugar), limitado a ±peso. */
export function termoProcura(base: number, lugares: number): number {
  const procura = (adeptosActivos(base) * 1000) / Math.max(1, lugares);
  const x = Math.log10(Math.max(1e-6, procura) / AA.procura_referencia);
  return AA.assistencia_peso * Math.max(-1, Math.min(1, x));
}

/** Receita comercial anual dos adeptos activos (€), para os clubes cujo patrocínio é só o contrato principal das folhas. */
export function receitaAdeptos(base: number, indiceRiqueza: number): number {
  return AA.euros_por_adepto * adeptosActivos(base) * 1000 * Math.pow(Math.max(0, indiceRiqueza) / 100, AA.expoente_riqueza);
}
