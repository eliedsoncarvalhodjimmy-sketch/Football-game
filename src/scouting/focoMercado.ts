// Quem corresponde à abordagem de mercado do clube do utilizador (regras em config/focoMercado.ts). Só leitura.
import { FOCO_MERCADO as F, idadeFoco, type FocoMercado } from '../config/focoMercado.ts';
import { valorMercado } from '../mercado/valor.ts';
import type { World } from '../engine/world.ts';
import type { PrioridadeRecrutamento } from './planoRecrutamento.ts';

/** A abordagem em vigor no clube (null sem ela: todos os clubes da IA). */
export const focoDe = (w: World, c: number): FocoMercado | null => w.mercado?.recrutamento.porClube.get(c)?.foco ?? null;

/** Ligas de topo do mundo (as mais fortes da 1.ª divisão). */
export function ligasTopo(w: World): Set<number> {
  return new Set(w.ligas.map((L, i) => ({ i, f: L.regras.nivel === 1 ? L.regras.forca_desportiva : -1 })).sort((a, b) => b.f - a.f || a.i - b.i).slice(0, F.ligas_alternativas.topo).map((x) => x.i));
}

/** Função que diz se um jogador corresponde à abordagem (prepara uma vez o que é comum a todos). */
export function correspondeFoco(w: World, c: number, foco: FocoMercado, dia: number): (j: number) => boolean {
  const st = w.jogadores!, m = w.mercado!;
  switch (foco) {
    case 'livres': return (j) => st.clube[j] === -3 || (st.clube[j] >= 0 && st.fimContrato[j] > dia && st.fimContrato[j] - dia <= F.livres.contrato_dias && m.contratos.preContrato[j] < 0);
    case 'emprestimos': { const s = new Set(m.todosEmprestaveis(dia)); return (j) => s.has(j); }
    case 'jovens': return (j) => st.clube[j] >= 0 && st.idade(j, dia) < F.jovens.idade + 1;
    case 'veteranos': return (j) => { const i = st.idade(j, dia); return i >= F.veteranos.idade[0] && i < F.veteranos.idade[1] + 1; };
    case 'pouco_utilizados': {
      const P = F.pouco_utilizados, min = Math.min(P.reputacao, w.reputacao[c] + P.acima), onze = new Map<number, Set<number>>();
      return (j) => {
        const k = st.clube[j];
        if (k < 0 || k === c || w.reputacao[k] < min || st.idade(j, dia) < P.idade_min) return false;
        if (st.hEpoca[j * 3] > 0 && st.hClube[j * 3] === k) return st.hMinutos[j * 3] < P.minutos;
        let o = onze.get(k);
        if (!o) onze.set(k, (o = new Set(m.plantel(k).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, P.onze))));
        return !o.has(j);
      };
    }
    case 'ligas_alternativas': { const topo = ligasTopo(w), nossa = w.liga[c]; return (j) => { const k = st.clube[j], l = k >= 0 ? w.liga[k] : -1; return l >= 0 && l !== nossa && !topo.has(l); }; }
  }
}

/** Passa a abordagem às prioridades do plano de recrutamento. */
export function prioridadesComFoco(ps: PrioridadeRecrutamento[], foco: FocoMercado | null | undefined): PrioridadeRecrutamento[] {
  return foco !== 'jovens' && foco !== 'veteranos' ? ps : ps.map((p) => ({ ...p, perfil: foco === 'jovens' ? 'jovem' as const : 'rendimento' as const, idade: idadeFoco(foco, p.idade) }));
}

/** O que o chefe de recrutamento recomenda, e porquê: pelo dinheiro, pelo perfil do plano e pelo tamanho do clube. */
export function recomendarFoco(w: World, c: number, dia: number): { foco: FocoMercado; porque: string } {
  const st = w.jogadores!, m = w.mercado!, R = F.recomendar, plano = m.recrutamento.porClube.get(c);
  const onze = m.plantel(c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, 11).map((j) => valorMercado(w, j, dia)).sort((a, b) => a - b);
  const titular = onze[Math.floor(onze.length / 2)] ?? 0, orc = Math.max(0, w.economia!.clubes.orcTransferencias[c]);
  if (orc < R.sem_dinheiro * titular) return { foco: 'livres', porque: 'O orçamento não chega para comprar um titular: os livres só custam salário e prémio.' };
  if (orc < R.pouco_dinheiro * titular) return { foco: 'emprestimos', porque: 'O orçamento é curto: por empréstimo temos já qualidade que não podemos comprar.' };
  if (plano?.perfil === 'jovem') return { foco: 'jovens', porque: 'O plano do clube é crescer: jovens com margem valorizam connosco.' };
  if (w.reputacao[c] >= F.pouco_utilizados.reputacao) return { foco: 'pouco_utilizados', porque: 'Temos nome para tirar dos grandes quem lá não joga.' };
  if (plano?.horizonte === 'curto') return { foco: 'veteranos', porque: 'Os objectivos pedem rendimento já: a experiência custa menos e entra logo.' };
  return { foco: 'ligas_alternativas', porque: 'Fora das ligas de topo o mesmo nível sai mais barato.' };
}
