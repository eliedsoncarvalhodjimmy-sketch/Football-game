// Plano de recrutamento por época (18/12/2026; regras em config/planoRecrutamento.ts). Todos os clubes têm um: a IA
// usa-o para preferir, entre os candidatos de uma necessidade, os do perfil planeado (sem tirar candidatos: só os ordena)
// e para escolher as ligas dos olheiros; o utilizador recebe-o na reunião de início de época. Determinístico.
import { PLANO_RECRUTAMENTO as PR } from '../config/planoRecrutamento.ts';
import { NOME_POSICAO } from '../config/papeis.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from '../mercado/mercado.ts';
import type { MotivoNecessidade } from '../mercado/planoPlantel.ts';
import type { Posicao } from '../config/papeis.ts';
import type { FocoMercado } from '../config/focoMercado.ts';
import { prioridadesComFoco } from './focoMercado.ts';

export type PerfilRecrutamento = 'jovem' | 'rendimento';
export type Horizonte = 'curto' | 'medio' | 'longo';
export interface PrioridadeRecrutamento { pos: Posicao; motivo: MotivoNecessidade; perfil: PerfilRecrutamento; horizonte: Horizonte; idade: [number, number]; texto: string }
export interface PlanoRecrutamento {
  /** Ano em que a época começa. */
  ano: number; dia: number;
  perfil: PerfilRecrutamento; horizonte: Horizonte;
  prioridades: PrioridadeRecrutamento[];
  orcamento: number;
  ligas: number[];
  /** Dia da última revisão (Janeiro). */
  revisto: number;
  /** Abordagem de mercado escolhida no Planeamento de Mercado (27/12/2026; só o clube do utilizador). */
  foco?: FocoMercado | null;
}

export const NOME_PERFIL: Record<PerfilRecrutamento, string> = { jovem: 'jovem com margem de progressão', rendimento: 'rendimento imediato' };
export const NOME_HORIZONTE: Record<Horizonte, string> = { curto: 'curto prazo', medio: 'médio prazo', longo: 'longo prazo' };

import { anoEpoca } from '../gabinete/objectivos.ts';

export class PlanosRecrutamento {
  porClube = new Map<number, PlanoRecrutamento>();

  constructor(public w: World, public m: Mercado) {}

  /** Semana: plano novo na primeira semana de cada época (ou ao começar); revisão em Janeiro. Devolve os clubes cujo
   *  plano mudou (para a mensagem ao utilizador). */
  semana(segunda: number): number[] {
    const w = this.w, ano = anoEpoca(segunda), mes = new Date(segunda * 864e5).getUTCMonth();
    const mudou: number[] = [];
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0) continue;
      const p = this.porClube.get(c);
      if (!p || p.ano !== ano) { this.definir(c, segunda); mudou.push(c); }
      else if (mes === PR.mes_revisao && segunda - p.revisto > 60) { this.definir(c, segunda, true); mudou.push(c); }
    }
    return mudou;
  }

  /** Perfil global do clube: pelo arquétipo; o tradicional pela idade do onze; quem está abaixo da liga quer rendimento. */
  private perfilClube(c: number, dia: number): PerfilRecrutamento {
    const w = this.w, st = w.jogadores!;
    if (this.m.planos.abaixoDaLiga(c)) return 'rendimento';
    const arq = w.economia?.ia?.arquetipo[c] ?? '';
    const base = PR.perfil_arquetipo[arq];
    if (base) return base;
    const onze = this.m.plantel(c).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11);
    const idade = onze.length ? onze.reduce((s, j) => s + st.idade(j, dia), 0) / onze.length : 0;
    return idade > PR.idade_onze_renovar ? 'jovem' : 'rendimento';
  }

  /** `forcar` (19/12/2026): o perfil e o horizonte que saem da reunião de objectivos (ambição acima ou abaixo do esperado). */
  definir(c: number, dia: number, revisao = false, forcar?: { perfil: PerfilRecrutamento; horizonte: Horizonte }) {
    const w = this.w, e = w.economia!;
    const plano = this.m.planos.obter(c, dia);
    const perfil = forcar?.perfil ?? this.perfilClube(c, dia);
    const arq = e.ia?.arquetipo[c] ?? '';
    const horizonte: Horizonte = forcar?.horizonte ?? (perfil === 'jovem' ? 'longo' : arq === 'magnata_impaciente' ? 'curto' : 'medio');
    const prioridades: PrioridadeRecrutamento[] = plano.necessidades.slice(0, PR.maximo).map((n) => {
      const pf: PerfilRecrutamento = n.motivo === 'sucessao' ? 'jovem' : n.motivo === 'profundidade' || n.motivo === 'alternativa' ? 'rendimento' : perfil;
      const hz: Horizonte = n.motivo === 'sucessao' ? 'longo' : n.motivo === 'profundidade' || n.motivo === 'alternativa' ? 'curto' : horizonte;
      const posN = (NOME_POSICAO[n.pos as keyof typeof NOME_POSICAO] ?? n.pos).toLowerCase();
      return { pos: n.pos, motivo: n.motivo, perfil: pf, horizonte: hz, idade: [...PR.idade[pf]] as [number, number],
        texto: `${posN}: ${n.motivo === 'profundidade' ? 'falta gente' : n.motivo === 'qualidade' ? 'subir o nível do titular' : 'preparar o sucessor'}; ${NOME_PERFIL[pf]}, ${NOME_HORIZONTE[hz]}` };
    });
    const ant = this.porClube.get(c), foco = ant?.ano === anoEpoca(dia) ? ant.foco : undefined;
    // Ligas: o chefe escolhe-as pelo perfil (o utilizador pode fixá-las à mão no Recrutamento; aí ficam as dele).
    const sc = this.m.scouting;
    if (!sc.fixas.has(c)) sc.atribuir(c, Rng.de(w.semente, 'scouts-plano', w.clubes[c].id, anoEpoca(dia), revisao ? 1 : 0), perfil);
    this.porClube.set(c, { ano: anoEpoca(dia), dia: revisao && ant ? ant.dia : dia, perfil, horizonte, prioridades: prioridadesComFoco(prioridades, foco), orcamento: Math.max(0, Math.round(e.clubes.orcTransferencias[c])), ligas: [...new Set(sc.atribuicao[c] ?? [])], revisto: dia, ...(foco ? { foco } : {}) });
  }

  /** Prioridade do plano para uma posição (ou undefined). */
  prioridade(c: number, pos: Posicao): PrioridadeRecrutamento | undefined {
    return this.porClube.get(c)?.prioridades.find((p) => p.pos === pos);
  }

  bytes(): number { return this.porClube.size * 200; }
}
