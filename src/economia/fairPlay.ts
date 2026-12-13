// Prompt 20, Bloco 6: fair play financeiro (decisão do utilizador: Squad Cost Ratio 80% para todos). Puro.
// O fair play nunca impede uma contratação: só gera sanções (multa, lista UEFA reduzida, restrição de mercado, pontos).
import FP_JSON from '../config/fair_play.json';

export const FAIR_PLAY_CFG = FP_JSON as unknown as {
  modo_realista: boolean;
  GLOBAL: { squad_cost_max: number; sancao: string; solvencia: boolean; datas: string[] };
  REFERENCIA_REAL: Record<string, number | string>;
  sancoes: { janela_anos: number; multa_por_ponto_receita: number; escala_infraccao: number[]; lista_uefa_reduzida: number; restricao_mercado_a_partir_de: number; restricao_mercado_excesso_min: number; deducao_pontos_eng: number; deducao_pontos_eng_ratio: number; anos_amortizacao: number; aviso_antes_dias: number; lucro_fraccao_vendas: number; multa_solvencia_receita: number };
};

/** Limite do Squad Cost Ratio de um clube. Com modo_realista (desligado por defeito) usaria as referências reais. */
export function limiteSquadCost(pais: string, naEuropa: boolean): number {
  const C = FAIR_PLAY_CFG;
  if (!C.modo_realista) return C.GLOBAL.squad_cost_max;
  if (naEuropa && typeof C.REFERENCIA_REAL.UEFA === 'number') return C.REFERENCIA_REAL.UEFA;
  const r = C.REFERENCIA_REAL[pais];
  return typeof r === 'number' ? r : C.GLOBAL.squad_cost_max;
}

/** (salários + amortizações + agentes) ÷ (receita + lucro líquido de jogadores). */
export function squadCostRatio(x: { salarios: number; amortizacoes: number; agentes: number; receita: number; lucroJogadores: number }): number {
  const den = Math.max(1, x.receita + Math.max(0, x.lucroJogadores));
  return (x.salarios + x.amortizacoes + x.agentes) / den;
}

export interface Sancao { infraccao: number; multa: number; listaUEFA: number | null; restricaoMercado: boolean; pontos: number; texto: string }

/**
 * Sanção por exceder o limite: multa proporcional ao excesso (pontos percentuais) e ao tamanho do clube (receita),
 * escalada pela infracção (1.ª/2.ª/3.ª nas últimas 4 épocas); lista UEFA reduzida; restrição de mercado na reincidência
 * grave; dedução de pontos (até 6) em Inglaterra acima do limiar vermelho. Sem excesso: null.
 */
export function sancaoFairPlay(ratio: number, limite: number, receita: number, infraccoesAnteriores: number, pais: string): Sancao | null {
  if (ratio <= limite) return null;
  const S = FAIR_PLAY_CFG.sancoes;
  const inf = infraccoesAnteriores + 1;
  const esc = S.escala_infraccao[Math.min(inf, S.escala_infraccao.length) - 1];
  const pp = 100 * (ratio - limite);
  const multa = Math.round(pp * S.multa_por_ponto_receita * receita * esc);
  const restricaoMercado = inf >= S.restricao_mercado_a_partir_de && ratio - limite >= S.restricao_mercado_excesso_min;
  const pontos = pais === 'ENG' && inf >= S.restricao_mercado_a_partir_de && ratio > S.deducao_pontos_eng_ratio ? S.deducao_pontos_eng : 0;
  const partes = [`multa de ${(multa / 1e6).toFixed(1).replace('.', ',')} M€`];
  if (inf >= 2) partes.push(`lista UEFA reduzida a ${S.lista_uefa_reduzida}`);
  if (restricaoMercado) partes.push('restrição de mercado (só gasta o que vender)');
  if (pontos) partes.push(`${pontos} pontos deduzidos`);
  return { infraccao: inf, multa, listaUEFA: inf >= 2 ? S.lista_uefa_reduzida : null, restricaoMercado, pontos, texto: `${inf}.ª infracção do fair play (custo do plantel ${Math.round(100 * ratio)}% da receita, limite ${Math.round(100 * limite)}%): ${partes.join(', ')}` };
}

/** As datas de verificação da solvência (15/7, 15/10, 15/1) como [mês 0–11, dia]. */
export function datasSolvencia(): [number, number][] {
  return FAIR_PLAY_CFG.GLOBAL.datas.map((d) => { const [dd, mm] = d.split('-').map(Number); return [mm - 1, dd]; });
}
