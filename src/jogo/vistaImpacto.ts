// Prompt 31, secção 6: ecrã «Impacto do staff» — as áreas do clube em barras (fraco → forte), a média da liga, o que
// cada uma dá em português simples, quem é o responsável e o que muda se se contratar alguém. Só lê.
import { AREAS, ECRA_STAFF as EC, EM_JOGO as J, EVOLUCAO_STAFF_JOGADORES as EVJ, EXPLICA_ATRIBUTO, LESOES_STAFF as LS, NEGOCIACAO_STAFF as NS, PREPARACAO as PR, type PapelStaff } from '../config/staffEfeitos.ts';
import { GRUPO_DO_CARGO, IFM, type AtributoFM } from '../config/staffOvr.ts';
import type { Cargo } from '../config/staff.ts';
import { FASES_CT } from '../config/match2d/ct.ts';
import { areasCom, eArea, efeitosClube, IDS_AREA, papelDoCargo } from '../staff/efeitos.ts';
import { NOME_FASE, nomeStaff, planoSemana } from '../match/staffJogo.ts';
import { hash32 } from '../core/rng.ts';
import { avaliadorStaff } from './vistaFichaStaff.ts';
import type { World } from '../engine/world.ts';

export type NivelArea = 'muito fraca' | 'fraca' | 'mediana' | 'forte' | 'muito forte';
export const nivelArea = (e: number): NivelArea => (e >= EC.muito ? 'muito forte' : e >= EC.algum ? 'forte' : e <= -EC.muito ? 'muito fraca' : e <= -EC.algum ? 'fraca' : 'mediana');
const pc = (x: number) => String(Math.round(Math.abs(x) * 1000) / 10).replace('.', ',').replace(/,0$/, '');
/** Percentagens grandes sem casas (as pequenas, do jogo, com uma). */
const ap = (x: number) => (Math.abs(x) >= 0.03 ? String(Math.round(Math.abs(x) * 100)) : pc(x));

/** O que uma área dá, em português simples e com os números do jogo. */
export function textoArea(a: AtributoFM, e: number): string {
  if (Math.abs(e) < 0.1) return 'normal, sem ganho nem perda.';
  const m = e > 0, v = (k: number) => ap(k * e);
  switch (a) {
    case 'fisioterapia': return `lesões cerca de ${v(LS.paragem)}% mais ${m ? 'curtas' : 'longas'} e ${m ? 'menos' : 'mais'} recaídas.`;
    case 'ciencia': return `risco de lesão cerca de ${v(LS.risco)}% ${m ? 'menor' : 'maior'}; ${m ? 'avisa' : 'falha alguns avisos'} antes do jogo.`;
    case 'fisico': return `recuperam cerca de ${v(LS.recuperacao)}% mais ${m ? 'depressa' : 'devagar'} e cansam-se ${v(J.desgaste)}% ${m ? 'menos' : 'mais'} em campo.`;
    case 'bolas_paradas': return `cerca de ${v(J.bolas_paradas)}% ${m ? 'mais' : 'menos'} perigo nos cantos e livres a favor e ${m ? 'menos' : 'mais'} nos contra.`;
    case 'guarda_redes': return `os guarda-redes defendem ${v(J.defesas)}% ${m ? 'mais' : 'menos'} e evoluem mais ${m ? 'depressa' : 'devagar'}.`;
    case 'jovens': return `os jovens evoluem cerca de ${ap(Math.min(1, EVJ.jovens.jovens) * EVJ.ritmo * e)}% mais ${m ? 'depressa' : 'devagar'}.`;
    case 'motivacao': return `a moral recupera cerca de ${ap(0.1 * e)}% mais ${m ? 'depressa' : 'devagar'}; ${m ? 'reage melhor' : 'reage pior'} a um golo sofrido.`;
    case 'gestao': return `a moral cai cerca de ${ap(0.1 * e)}% mais ${m ? 'devagar' : 'depressa'}; a palestra rende ${v(J.palestra_gestao)}% ${m ? 'mais' : 'menos'}.`;
    case 'autoridade': return `cerca de ${v(J.cartoes)}% ${m ? 'menos' : 'mais'} cartões por protestos.`;
    case 'determinacao': return m ? 'a equipa luta mais quando está a perder no fim.' : 'a equipa baixa os braços quando está a perder no fim.';
    case 'adaptabilidade': return m ? 'muda de plano quando é preciso.' : 'demora a mudar de plano.';
    case 'conhecimento_tactico': return `revê a táctica cerca de ${Math.round(Math.abs(J.revisao_min * e))} minutos mais ${m ? 'cedo' : 'tarde'}.`;
    case 'analise_dados': return `acerta no ponto fraco do adversário em ${Math.round(100 * (e >= 0 ? J.analise.acerta[1] + (J.analise.acerta[2] - J.analise.acerta[1]) * e : J.analise.acerta[1] + (J.analise.acerta[1] - J.analise.acerta[0]) * e))}% dos jogos.`;
    case 'negociacao': return `compra cerca de ${v(NS.preco)}% mais ${m ? 'barato' : 'caro'} e vende mais ${m ? 'caro' : 'barato'}.`;
    case 'avaliar_capacidade': return `vê com ${m ? 'mais' : 'menos'} precisão o que um jogador vale.`;
    case 'avaliar_potencial': return `vê com ${m ? 'mais' : 'menos'} precisão até onde um jovem pode chegar.`;
    case 'avaliar_staff': return `avalia ${m ? 'bem' : 'mal'} os candidatos ao staff.`;
    case 'tactico': return `corrige a equipa ${Math.abs(e) < EC.algum ? 'um pouco ' : ''}${m ? 'melhor' : 'pior'} ao intervalo; as decisões e a concentração evoluem ${m ? 'mais' : 'menos'}.`;
    default: { const oq = { ataque: 'a finalização e a movimentação', defesa: 'a marcação e o desarme', posse: 'o passe e a visão', tecnico: 'a técnica e o drible' }[a as string] ?? '';
      return `${oq} evoluem ${m ? 'mais' : 'menos'}; a semana prepara ${m ? 'melhor' : 'pior'} estas fases (até ${pc(PR.efeito * PR.por_area * e)}% no jogo).`; }
  }
}

const GRUPOS: [string, AtributoFM[]][] = [
  ['Treino e jogo', ['tactico', 'ataque', 'defesa', 'posse', 'tecnico', 'bolas_paradas', 'guarda_redes', 'conhecimento_tactico', 'analise_dados']],
  ['Físico e lesões', ['fisico', 'ciencia', 'fisioterapia']],
  ['Balneário', ['motivacao', 'gestao', 'autoridade', 'determinacao', 'adaptabilidade']],
  ['Jovens, olheiros e mercado', ['jovens', 'avaliar_capacidade', 'avaliar_potencial', 'negociacao', 'avaliar_staff']],
];
export interface AreaVista {
  id: AtributoFM; nome: string; e: number; liga: number; valor: number; nivel: NivelArea; cor: 'bom' | '' | 'mau'; texto: string; explica: string;
  responsavel: { id: string; nome: string } | null; procurar: { grupo: string; ordem: string };
}
export interface VistaImpacto {
  grupos: { nome: string; areas: AreaVista[] }[]; falta: number; plantel: number;
  /** Plano da semana: horas de cada fase (−1 a +1) e o foco que o presidente sugeriu. */
  semana: { fases: { id: string; nome: string; horas: number }[]; foco: string; sugestao: { fase: string; decisao: string } | null };
}
const idVista = (w: World, c: number, id: string) => (w.motor!.treinadores[c]?.id === id ? `tr:${id}` : w.economia?.direccao?.dds[c]?.id === id ? `dd:${id}` : id);

export function vistaImpacto(w: World, c: number, dia: number): VistaImpacto {
  const x = efeitosClube(w, c), liga = w.liga[c] >= 0 ? w.ligas[w.liga[c]].clubes : [c];
  const area = (a: AtributoFM): AreaVista => {
    const e = eArea(w, c, a), id = x.resp[IFM[a]], nome = id ? nomeStaff(w, c, id) : null, cg = AREAS[a].cargo;
    return { id: a, nome: AREAS[a].nome, e, liga: liga.reduce((s, k) => s + eArea(w, k, a), 0) / liga.length, valor: Math.round(x.valor[IFM[a]] * 10) / 10, nivel: nivelArea(e), cor: e >= EC.algum ? 'bom' : e <= -EC.algum ? 'mau' : '',
      texto: id ? textoArea(a, e) : `ninguém trabalha esta área: ${textoArea(a, e)}`, explica: EXPLICA_ATRIBUTO[a], responsavel: id && nome ? { id: idVista(w, c, id), nome } : null,
      procurar: { grupo: cg === '' ? 'treinador' : cg === 'dd' ? 'dd' : GRUPO_DO_CARGO[cg as Cargo], ordem: a } };
  };
  const { horas, foco } = planoSemana(w, c), p = w.motor!.focoTreino;
  return { grupos: GRUPOS.map(([nome, as]) => ({ nome, areas: as.map(area) })), falta: x.falta, plantel: w.plantel[c]?.length ?? 0,
    semana: { fases: FASES_CT.map((f) => ({ id: f, nome: NOME_FASE[f], horas: Math.round(horas[f] * 100) / 100 })), foco: NOME_FASE[foco], sugestao: p && p.ate >= dia ? { fase: p.fase, decisao: p.decisao } : null } };
}

export interface MudaArea { nome: string; de: NivelArea; para: NivelArea; melhor: boolean; texto: string }
/** «O que muda se o contratares», área a área. Fora do clube vê-se com o erro de quem avalia o staff (nunca o valor certo). */
export function mudaSeContratar(w: World, c: number, id: string, cargo: Cargo | 'principal' | 'dd', max = 1): { sai: string | null; areas: MudaArea[] } {
  const F = w.fichas, papel: PapelStaff | null = cargo === 'principal' || cargo === 'dd' ? cargo : papelDoCargo(cargo);
  if (!papel || F.linha(id) < 0) return { sai: null, areas: [] };
  const mesmos = cargo === 'principal' ? [w.motor!.treinadores[c]] : cargo === 'dd' ? [w.economia!.direccao.dds[c]] : (w.economia!.staff.porClube[c] ?? []).filter((m) => m.cargo === cargo);
  const sai = cargo === 'principal' || cargo === 'dd' ? mesmos[0] ?? null : mesmos.length >= max ? [...mesmos].sort((a, b) => F.ovrDe(a!.id) - F.ovrDe(b!.id))[0] ?? null : null;
  const antes = efeitosClube(w, c), depois = areasCom(w, c, { id, papel }, sai?.id ?? null), erro = Math.max(0, 1 - avaliadorStaff(w, c) / 20) * 0.35;
  const areas = IDS_AREA.map((a): (MudaArea & { d: number }) | null => {
    const k = IFM[a], d0 = depois.e[k] - antes.e[k];
    if (Math.abs(d0) < 0.02) return null;
    const d = d0 + (hash32('muda', id, a) / 2147483648 - 1) * erro, e = Math.max(-1, Math.min(1, antes.e[k] + d));
    return { nome: AREAS[a].nome, de: nivelArea(antes.e[k]), para: nivelArea(e), melhor: d > 0, texto: textoArea(a, e), d };
  }).filter((q): q is MudaArea & { d: number } => !!q && Math.abs(q.d) >= 0.08).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 8);
  return { sai: sai?.nome ?? null, areas: areas.map(({ d: _d, ...q }) => q) };
}
