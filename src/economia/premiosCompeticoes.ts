// Prompt 20, Blocos 3 e 4: prémios das taças por ronda, ciclos UEFA (+3% por ciclo de 5 anos), pilar "valor" da UCL
// (coeficiente de 10 anos, normalizado a 35% do pote). Funções puras; números em src/config/*.json.
import TACAS_JSON from '../config/premios_tacas.json';
import CONT_JSON from '../config/premios_continentais.json';
import COEF_JSON from '../config/coeficiente_uefa.json';

export interface TabelaTaca { rondas_eur: number[]; campeao_extra_eur: number; confianca: string; fonte: string }
export const PREMIOS_TACAS = TACAS_JSON as unknown as { escala: { base_fraccao_pote: number; campeao_fraccao_pote: number }; tacas: Record<string, TabelaTaca> };
export const PREMIOS_CONTINENTAIS = CONT_JSON as unknown as {
  pote_ucl_eur: number; pilar_valor_ucl: { fraccao_pote: number };
  ciclo_uefa: { competicoes: string[]; ano_inicio_ciclo: number; duracao_anos: number; crescimento: number };
  peso_competicao: Record<string, number>; referencia: Record<string, Record<string, number>>;
};
export const COEFICIENTE_UEFA = COEF_JSON as unknown as {
  janela_anos: number; pontos: Record<string, number>; peso_competicao: Record<string, number>; escaloes: { ate: number; peso: number }[];
  inicial: { max_pontos_epoca: number; expoente_reputacao: number }; ligas_uefa?: string[];
};

const arred = (x: number) => Math.round(x / 1000) * 1000;

/**
 * Prémios de uma taça com R rondas: valor por ronda jogada (índice r − 1) e o extra do campeão. Tabela própria alinhada
 * pelo fim (a última ronda é a final); sem tabela, o método de escala base × 2^k sobre o pote de TV da 1.ª divisão.
 */
export function premiosTaca(id: string, R: number, poteLiga1: number, mult = 1): { porRonda: number[]; campeaoExtra: number; estimado: boolean } {
  const t = PREMIOS_TACAS.tacas[id];
  if (t) {
    const k = t.rondas_eur.length;
    const porRonda: number[] = [];
    for (let r = 1; r <= R; r++) {
      const i = k - 1 - (R - r);
      porRonda.push(arred(mult * (i >= 0 ? t.rondas_eur[i] : t.rondas_eur[0] / 2 ** (-i))));
    }
    return { porRonda, campeaoExtra: arred(mult * t.campeao_extra_eur), estimado: false };
  }
  const E = PREMIOS_TACAS.escala;
  const base = E.base_fraccao_pote * poteLiga1 * mult;
  const porRonda = Array.from({ length: R }, (_, k) => arred(base * 2 ** k));
  const campeao = E.campeao_fraccao_pote * poteLiga1 * mult;
  return { porRonda, campeaoExtra: arred(Math.max(0, campeao - porRonda.reduce((a, b) => a + b, 0))), estimado: true };
}

/** Multiplicador dos valores UEFA na época que começa no ano dado: ×1,03 por ciclo de 5 anos a partir de 2027/28. */
export function multiplicadorCicloUEFA(ano: number): number {
  const C = PREMIOS_CONTINENTAIS.ciclo_uefa;
  if (ano < C.ano_inicio_ciclo) return 1;
  return (1 + C.crescimento) ** (Math.floor((ano - C.ano_inicio_ciclo) / C.duracao_anos) + 1);
}

export function ehCompeticaoUEFA(id: string): boolean {
  return PREMIOS_CONTINENTAIS.ciclo_uefa.competicoes.includes(id);
}

/** Peso do escalão (top-5 60, 6–15 40, 16–30 25, 31–60 12, resto 0) pela ordem no ranking de 10 anos. */
export function pesoEscalao(ordem: number): number {
  for (const e of COEFICIENTE_UEFA.escaloes) if (ordem <= e.ate) return e.peso;
  return 0;
}

/** Pilar "valor" (Bloco 4.1-B): bónus = peso / soma dos pesos dos participantes × 35% do pote. Soma sempre = 35% do pote. */
export function bonusValorUCL(participantes: number[], ordem: (c: number) => number, poteUCL: number): Map<number, number> {
  const total = PREMIOS_CONTINENTAIS.pilar_valor_ucl.fraccao_pote * poteUCL;
  const pesos = participantes.map((c) => pesoEscalao(ordem(c)));
  const s = pesos.reduce((a, b) => a + b, 0);
  return new Map(participantes.map((c, i) => [c, s > 0 ? (total * pesos[i]) / s : total / participantes.length]));
}

/** Pontos de coeficiente de um clube numa época europeia. */
export function pontosCoeficiente(comp: string, vitorias: number, empates: number, fase: number, ucl: boolean): number {
  const P = COEFICIENTE_UEFA.pontos;
  // fase: 0 liga/grupos, 1 play-off, 2 oitavos, 3 quartos, 4 meias, 5 final, 6 vencedor
  let p = vitorias * P.vitoria + empates * P.empate + P.fase_liga;
  p += Math.max(0, Math.min(fase, 5) - 1) * P.ronda_eliminatoria;
  if (fase >= 2) p += P.oitavos;
  if (fase >= 5) p += P.finalista;
  if (ucl) p += P.bonus_ucl;
  return p * (COEFICIENTE_UEFA.peso_competicao[comp] ?? 1);
}

/** Peso da competição na atractividade (Prompt 18): UCL 1, UEL 0,55, UECL 0,35, Libertadores 0,45, ACL Elite 0,3. */
export function pesoCompeticao(id: string): number {
  return PREMIOS_CONTINENTAIS.peso_competicao[id.replace('_PO', '')] ?? 0;
}
