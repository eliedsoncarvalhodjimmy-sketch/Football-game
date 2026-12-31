// Obrigar o staff a seguir a filosofia do clube (31/12/2026). O presidente dá a ordem ao treinador principal, ao assistente, aos
// treinadores dos Sub-21 e Sub-18 e ao chefe de desenvolvimento juvenil. Cada um aceita, aceita em parte (vai para uma ideia
// próxima) ou recusa; quem aceita demora semanas a mudar. Os efeitos em campo saem do que já existe: o estilo do treinador
// (onze, táctica) e o entrosamento, que cai quando ele muda e sobe com o staff alinhado.
import { ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { CARGOS_COM_ESTILO, FAMILIAS_ESTILO, IMPOR_FILOSOFIA as I, encaixeEstilo } from '../config/filosofiaJogo.ts';
import { CARGO_POR_ID } from '../config/cargos.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';
import { IAClubes } from '../club/ia.ts';

export type RespostaFilosofia = 'segue' | 'aceita' | 'parcial' | 'recusa';
export interface PosicaoFilosofia {
  id: string; cargo: string; resposta: RespostaFilosofia;
  /** Estilo de partida e aquele para onde vai (igual ao do clube, ou um próximo se aceitou em parte). */
  de: string; para: string; dia: number;
  /** Dia em que a mudança fica feita; `feito`: já mudou. */
  fim: number; feito: boolean;
}
export interface EstadoFilosofia { clube: number; estilo: string; dia: number; pessoas: PosicaoFilosofia[]; /** Ordens recusadas por pessoa (insistir cansa). */ recusas: Record<string, number> }

interface Pessoa { id: string; nome: string; cargo: string; estilo: string; idade: number; anos: number; principal: boolean }
const sig = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Quem recebe a ordem: todos os cargos com ideias de jogo próprias. */
export function pessoasFilosofia(w: World, c: number, dia: number): Pessoa[] {
  const out: Pessoa[] = [], t = w.motor?.treinadores[c];
  if (t) out.push({ id: t.id, nome: t.nome, cargo: 'Treinador principal', estilo: t.perfil, idade: t.idade ?? 50, anos: Math.max(0, (dia - (t.carreira?.filter((x) => x.clube === c && x.ate === undefined).at(-1)?.desde ?? dia)) / 365), principal: true });
  for (const cargo of CARGOS_COM_ESTILO) for (const m of w.economia?.staff.membros(c, cargo as never) ?? [])
    if (m.estilo) out.push({ id: m.id, nome: m.nome, cargo: CARGO_POR_ID[m.cargo].nome, estilo: m.estilo.estilo, idade: m.idade, anos: m.desde ? Math.max(0, (dia - m.desde) / 365) : 3, principal: false });
  return out;
}

/** Abertura de uma pessoa à filosofia do clube (−2…2): personalidade, distância das ideias e, no treinador, a relação. */
export function abertura(w: World, c: number, p: Pessoa): number {
  const f = w.fichas, i = f.linha(p.id), tr = (k: Parameters<typeof f.traco>[1]) => (i < 0 ? 10 : f.traco(i, k)) - 10;
  let a = I.base + I.encaixe[encaixeEstilo(w.economia?.ia?.estilo?.[c], p.estilo)]
    + I.por_adaptabilidade * ((i < 0 ? 10 : f.a(i, 'adaptabilidade')) - 10) + I.por_profissionalismo * tr('professionalism') + I.por_lealdade * tr('loyalty') + I.por_temperamento * tr('temperament')
    + I.por_idade * Math.max(0, p.idade - I.idade_base) + I.por_ano_casa * Math.min(I.anos_casa_max, p.anos) + I.insistencia * (w.filosofiaStaff?.recusas[p.id] ?? 0);
  const r = p.principal ? w.motor?.relacao : null;
  if (r) a += I.capital * ((r.capital - 50) / 50) + I.autoridade * ((w.motor!.treinadores[c].autoridade ?? 10) - 10) + I.conflito * (r.conflito / 100);
  return clamp(a, -2, 2);
}
export const probabilidadesFilosofia = (a: number) => { const aceita = sig(I.inclinacao * a - I.corte), recusa = sig(-I.inclinacao * a - I.corte); return { aceita, recusa, parcial: 1 - aceita - recusa }; };

/** Meio caminho entre as ideias de uma pessoa e as do clube: um estilo próximo do do clube e, se houver, também do dela. */
export function meioCaminho(de: string, clube: string): string {
  const viz = [...new Set(FAMILIAS_ESTILO.filter((f) => f.includes(clube)).flat())].filter((e) => e !== clube && e !== de);
  return viz.find((e) => encaixeEstilo(e, de) === 'proximo') ?? viz[0] ?? clube;
}

/** Porque é que não se pode dar a ordem agora (null: pode). */
export function impedimentoImpor(w: World, c: number, dia: number): string | null {
  const e = w.filosofiaStaff, clube = w.economia?.ia?.estilo?.[c];
  if (!clube) return 'O clube ainda não tem uma filosofia.';
  if (pessoasFilosofia(w, c, dia).every((p) => p.estilo === clube)) return 'Todos já seguem a filosofia do clube.';
  if (e && e.clube === c && e.estilo === clube && dia < e.dia + I.intervalo_dias) return `A última ordem foi há pouco tempo: só podes insistir a partir de ${new Date((e.dia + I.intervalo_dias) * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' })}.`;
  return null;
}

/** Dá a ordem: cada um responde e o gabinete resume as respostas numa mensagem. */
export function imporFilosofia(w: World, c: number, dia: number): PosicaoFilosofia[] {
  const motivo = impedimentoImpor(w, c, dia);
  if (motivo) throw new Error(motivo);
  const estilo = w.economia!.ia!.estilo[c], antes = w.filosofiaStaff?.clube === c ? w.filosofiaStaff : null, recusas = { ...(antes?.recusas ?? {}) };
  const pessoas: PosicaoFilosofia[] = [], t = w.motor!.treinadores[c], r = w.motor!.relacao;
  const linhas: string[] = [];
  for (const p of pessoasFilosofia(w, c, dia)) {
    if (p.estilo === estilo) { pessoas.push({ id: p.id, cargo: p.cargo, resposta: 'segue', de: p.estilo, para: estilo, dia, fim: dia, feito: true }); continue; }
    const pr = probabilidadesFilosofia(abertura(w, c, p)), u = Rng.de(w.semente, 'impor-filosofia', p.id, dia).next();
    let resposta: RespostaFilosofia = u < pr.aceita ? 'aceita' : u < pr.aceita + pr.parcial ? 'parcial' : 'recusa';
    const enc = encaixeEstilo(estilo, p.estilo), S = I.semanas, i = w.fichas.linha(p.id);
    // Quem já joga de maneira parecida não tem meio caminho para andar: aceita, mas devagar.
    const para = resposta === 'recusa' ? p.estilo : resposta === 'parcial' && enc === 'distante' ? meioCaminho(p.estilo, estilo) : estilo;
    const sem = Math.max(S.minimo, S[enc === 'distante' ? 'distante' : 'proximo'] - S.por_adaptabilidade * ((i < 0 ? 10 : w.fichas.a(i, 'adaptabilidade')) - 10)) * (resposta === 'parcial' ? S.em_parte : 1);
    if (resposta === 'parcial' && para === p.estilo) resposta = 'recusa';
    pessoas.push({ id: p.id, cargo: p.cargo, resposta, de: p.estilo, para, dia, fim: resposta === 'recusa' ? dia : dia + Math.round(sem * 7), feito: false });
    if (resposta === 'recusa') recusas[p.id] = (recusas[p.id] ?? 0) + 1; else delete recusas[p.id];
    if (p.principal) {
      t.moral = clamp((t.moral ?? 70) - I.moral[resposta], 0, 100);
      if (r) { r.capital = clamp(r.capital - I.relacao.capital[resposta], 0, 100); r.autoridade = clamp(r.autoridade - I.relacao.autoridade[resposta], 0, 100); r.conflito = clamp(r.conflito + I.relacao.conflito[resposta], 0, 100); }
    }
    const n = Math.round(sem);
    linhas.push(resposta === 'recusa' ? `${p.nome} (${p.cargo}) recusa: continua no ${nomeEstilo(p.estilo)}.`
      : para === estilo ? `${p.nome} (${p.cargo}) ${resposta === 'aceita' ? 'aceita' : 'aceita contrariado, e vai devagar'}: cerca de ${n} semanas para mudar.`
        : `${p.nome} (${p.cargo}) aceita só em parte: vai para o ${nomeEstilo(para)}, mais perto da ideia do clube, em cerca de ${n} semanas.`);
  }
  w.filosofiaStaff = { clube: c, estilo, dia, pessoas, recusas };
  w.gabinete?.publicar({ dia, autor: 'adjunto', tipo: 'filosofia', titulo: `Filosofia do clube: respostas à ordem de jogar em ${nomeEstilo(estilo)}`, linhas });
  return pessoas;
}
export const nomeEstilo = (e: string) => ESTILO_POR_ID[e as IdEstilo]?.nome ?? e;

/** Todos os dias: as mudanças que chegam ao fim. Quem saiu do clube, ou se o clube mudou de filosofia entretanto, deixa de contar. */
export function filosofiaDia(w: World, dia: number) {
  const e = w.filosofiaStaff;
  if (!e?.pessoas.some((p) => !p.feito && p.resposta !== 'recusa')) return;
  if (w.economia?.ia?.estilo?.[e.clube] !== e.estilo) { w.filosofiaStaff = { ...e, pessoas: e.pessoas.filter((p) => p.feito || p.resposta === 'recusa') }; return; }
  const t = w.motor?.treinadores[e.clube];
  for (const p of e.pessoas) {
    if (p.feito || p.resposta === 'recusa' || dia < p.fim) continue;
    p.feito = true;
    if (t?.id === p.id) { if (t.perfil !== p.para) IAClubes.mudarEstiloTreinador(t, p.para); continue; }
    const m = w.economia!.staff.porClube[e.clube]?.find((x) => x.id === p.id), es = ESTILO_POR_ID[p.para as IdEstilo];
    if (m && es) m.estilo = { estilo: es.id, esquema: m.estilo && (es.esquemas as string[]).includes(m.estilo.esquema) ? m.estilo.esquema : es.esquemas[0] };
  }
}
