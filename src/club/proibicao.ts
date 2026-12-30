// Proibição de contratar (18/12/2026, regra do utilizador; config/divida.ts PROIBICAO_CONTRATAR). Calcula-se na hora:
// dura enquanto a causa durar e acaba assim que o clube regulariza.
//   · insolvência: o clube está em administração;
//   · dívida a clubes e atletas (credor «Clubes e atletas» + parcelas de transferências por pagar) acima de 1,5× a receita.
// Trava todas as entradas (compras, cláusulas, empréstimos recebidos, livres, pré-contratos e jovens de outros clubes);
// vender e emprestar continuam.
import { PROIBICAO_CONTRATAR as P } from '../config/divida.ts';
import type { Economia } from '../economia/motorEconomico.ts';
import { POLITICA_BASCA } from '../config/politicaClube.ts';
import { temPolitica } from '../mercado/politicaClube.ts';
import type { World } from '../engine/world.ts';

export interface Proibicao { motivo: 'insolvencia' | 'divida_clubes'; texto: string; ate: string }

const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;

/** Dívida a clubes e atletas (capital dos contratos do credor «Clubes e atletas» + parcelas de transferências por pagar). */
export function dividaClubesAtletas(e: Economia, c: number): number {
  let s = 0;
  for (const k of e.dividas.de(c)) if (k.credor === 'clubes') s += k.capital;
  return s + (e.clubes.dividaParcelas[c] ?? 0);
}

export function proibicaoContratar(e: Economia | null | undefined, c: number): Proibicao | null {
  if (!e || c < 0 || c >= e.clubes.n) return null;
  const s = e.clubes;
  if (s.administracaoAte[c]) return { motivo: 'insolvencia', texto: 'Proibição de contratar: clube insolvente (em administração).', ate: 'até sair da administração (dívida ≤ 1× a receita e caixa positiva)' };
  const receita = Math.max(1, s.receitaPrevista[c]), d = dividaClubesAtletas(e, c);
  if (d > P.divida_clubes_atletas * receita) {
    return { motivo: 'divida_clubes', texto: `Proibição de contratar: dívida a clubes e atletas de ${M(d)} (${(d / receita).toFixed(2).replace('.', ',')}× a receita).`, ate: `até a dívida a clubes e atletas baixar de ${M(P.divida_clubes_atletas * receita)} (${String(P.divida_clubes_atletas).replace('.', ',')}× a receita)` };
  }
  return null;
}

/** Avisos de mercado de um clube (ficha do clube e ecrã do mercado): proibição de contratar e restrição do fair play. */
export function restricoesMercado(w: World, c: number): string[] {
  const out: string[] = [];
  if (temPolitica(w, c)) out.push(`${POLITICA_BASCA.nome}. Não vende quem conta para a equipa: remete para a cláusula de rescisão.`);
  const p = proibicaoContratar(w.economia, c);
  if (p) out.push(`${p.texto} Dura ${p.ate}. Vender e emprestar continuam possíveis.`);
  const mg = w.mercado?.margemRestricaoFfp(c);
  if (mg !== null && mg !== undefined) out.push(`Restrição de mercado do fair play: nesta janela só gasta o que vender (margem de ${M(Math.max(0, mg))}).`);
  return out;
}
