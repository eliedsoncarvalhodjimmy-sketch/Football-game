// Vista das selecções nacionais (DECISIONS 282). Só leitura.
import type { World } from '../engine/world.ts';
import { POSICOES } from '../config/papeis.ts';
import { construirSelecoes, treinadoresDisponiveis, type SelecaoNacional, type TreinadorLivreFm27 } from '../players/selecoesNacionais.ts';
import { CONVOCATORIA } from '../config/selecoesNacionais.ts';

export interface LinhaConvocado { id: string; fm_uid: number | null; nome: string; pos: string; idade: number; ovr: number; clube: string }
export interface VistaSelecao extends Omit<SelecaoNacional, 'convocados'> { convocados: LinhaConvocado[]; ovrMedio: number }
export interface VistaSelecoes { selecoes: VistaSelecao[]; tamanho: number; treinadoresLivres: TreinadorLivreFm27[]; fonte: 'gerado' | 'fm27' }

export function vistaSelecoes(w: World, dia: number): VistaSelecoes {
  const st = w.jogadores!;
  const selecoes = construirSelecoes(w, dia).map((s) => {
    const convocados = s.convocados.map((c) => ({ id: c.id, fm_uid: c.fm_uid, nome: st.nomes[c.j], pos: POSICOES[st.posNat[c.j]], idade: Math.floor(st.idade(c.j, dia)), ovr: st.ovrNat(c.j), clube: w.clubes[st.clube[c.j]].nome }));
    const onze = convocados.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 11);
    return { ...s, convocados, ovrMedio: onze.length ? Math.round(onze.reduce((t, x) => t + x.ovr, 0) / onze.length) : 0 };
  });
  return { selecoes, tamanho: CONVOCATORIA.tamanho, treinadoresLivres: treinadoresDisponiveis(), fonte: w.fonte };
}
