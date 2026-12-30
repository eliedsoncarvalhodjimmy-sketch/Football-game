// Prompt 35: o que o ecrã precisa para o cartão dos preços (decisão de Junho), a evolução da venda e o resultado de Julho.
import { BILHETES as K } from '../config/bilhetesEpoca.ts';
import { F, N_F } from '../economia/adeptos22.ts';
import type { EntradaVenda } from '../economia/bilhetes35.ts';
import { datasVenda, desvioPrevisao, entradaVenda, estadoParaVenda, larguraPrevisao, ritmoVendas, type ResultadoBilhetes } from '../economia/bilhetes35Motor.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { World } from '../engine/world.ts';
import { nomeSocio } from '../gabinete/bilhetes.ts';

export interface VistaBilhetes {
  ano: number; socio: string; liga: string; jogos: number;
  lugar: { anterior: number; recomendado: number; media: number; escolhido: number | null };
  quota: { anterior: number; recomendado: number; media: number; escolhido: number | null };
  auto: boolean; prazo: string; min: number; max: number;
  /** Para a previsão ao vivo (a mesma conta da venda). */
  estado: number[]; entrada: EntradaVenda; largura: number; desvio: number; previsor: string;
  /** Depois de decidido: evolução até ao resultado. */
  evolucao: { fraccao: number; previsto: [number, number] } | null;
}

export function vistaBilhetes(w: World, c: number, dia: number, t?: Temporada): VistaBilhetes | null {
  const e = w.economia, d = e?.decisaoBilhetes;
  if (!e || !d || w.liga[c] < 0 || e.clubes.p22[c * N_F + F.VENDA_ANO] === d.ano) return null;
  const x = e.clubes.p22, o = c * N_F, l = larguraPrevisao(e.ovrComercial(c)), D = datasVenda(w.ligas[w.liga[c]].regras.epoca.calendario, d.ano);
  const quem = (e.staff.porClube[c] ?? []).some((m) => m.cargo === 'diretor_comercial') ? 'director comercial' : (e.staff.porClube[c] ?? []).some((m) => m.cargo === 'diretor_financeiro') ? 'director financeiro' : 'departamento comercial';
  return {
    ano: d.ano, socio: nomeSocio(w, c), liga: w.ligas[d.liga]?.regras.nome ?? '', jogos: d.jogos,
    lugar: { anterior: Math.round(x[o + F.P_LA]), recomendado: d.refLugar, media: d.mediaLiga, escolhido: d.lugar },
    quota: { anterior: Math.round(x[o + F.QUOTA]), recomendado: d.refQuota, media: d.mediaQuota, escolhido: d.quota },
    auto: d.auto, prazo: `${K.datas.prazo[1]} de Julho`, min: K.limites.min, max: K.limites.max,
    estado: estadoParaVenda(e, c, d, t), entrada: entradaVenda(e, c, d.lugar ?? d.refLugar, d.quota ?? d.refQuota, d.refLugar, d.refQuota), largura: l, desvio: desvioPrevisao(e, c, d.ano, l), previsor: quem,
    evolucao: d.lugar !== null ? { fraccao: ritmoVendas(d, dia, D.resultado), previsto: d.previsto ?? [0, 0] } : null,
  };
}
export type { ResultadoBilhetes };
