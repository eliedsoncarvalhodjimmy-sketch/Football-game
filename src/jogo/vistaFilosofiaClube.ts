// Escritório → Filosofia (31/12/2026): a filosofia do clube, como cada estilo serve o plantel e quem do staff a segue.
import type { World } from '../engine/world.ts';
import { ESTILOS, ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { IMPOR_FILOSOFIA as I, encaixeEstilo, type Encaixe } from '../config/filosofiaJogo.ts';
import { abertura, impedimentoImpor, nomeEstilo, pessoasFilosofia } from '../coaches/filosofia.ts';
import { perfilPlantel } from '../equipa/entrosamento.ts';
import { fotoPessoa, fotoPorNome } from '../players/fotosEditadas.ts';
import { rostoPessoa } from './vistasA4.ts';

const diaMes = (d: number) => new Date(d * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export interface VistaFilosofiaClube {
  id: string; nome: string; ideia: string; risco: string; esquemas: string[]; desde: string;
  /** Como o plantel actual serve o estilo do clube (0–100). */
  plantel: number;
  opcoes: { id: string; nome: string; ideia: string; esquema: string; plantel: number; treinador: Encaixe | null }[];
  pessoas: { id: string; nome: string; cargo: string; foto: string | null; rosto: string; estilo: string; encaixe: Encaixe;
    /** Disponibilidade antes da ordem. */
    animo: string; tom: string;
    /** O que respondeu à última ordem e, a mudar, quanto já andou (0–100). */
    estado: string; progresso: number | null }[];
  seguem: number;
  impedimento: string | null;
}

/** −1…1 → 0–100. */
const pct = (x: number) => Math.round(50 + 50 * x);

export function vistaFilosofiaClube(w: World, c: number, dia: number): VistaFilosofiaClube | null {
  const ia = w.economia?.ia, id = ia?.estilo?.[c], e = id ? ESTILO_POR_ID[id as IdEstilo] : undefined, t = w.motor?.treinadores[c];
  if (!ia || !id || !e) return null;
  const ordem = w.filosofiaStaff?.clube === c && w.filosofiaStaff.estilo === id ? w.filosofiaStaff : null;
  const pessoas = pessoasFilosofia(w, c, dia).map((p) => {
    const r = I.rotulos.find((x) => abertura(w, c, p) >= x[0])!, o = ordem?.pessoas.find((x) => x.id === p.id), m = w.economia!.staff.porClube[c]?.find((x) => x.id === p.id);
    const encaixe = encaixeEstilo(id, p.estilo), aMudar = !!o && !o.feito && o.resposta !== 'recusa';
    const foto = (p.principal ? fotoPessoa('treinador', p.id, t?.exJogador) : fotoPessoa('staff', p.id, m?.exJogador)) ?? fotoPorNome(p.nome, p.principal ? t?.origem : m?.origem);
    return { id: p.principal ? `tr:${p.id}` : p.id, nome: p.nome, cargo: p.cargo, foto: foto ?? null, rosto: rostoPessoa(w, p.id, p.principal ? t?.pais : m?.pais, p.idade, c, p.principal ? t?.exJogador : m?.exJogador), estilo: nomeEstilo(p.estilo), encaixe,
      animo: r[1], tom: r[2],
      estado: encaixe === 'mesmo' ? 'Segue a filosofia do clube' : aMudar ? `A mudar para ${o.para === id ? 'a do clube' : nomeEstilo(o.para)} até ${diaMes(o.fim)}` : o?.resposta === 'recusa' ? `Recusou a ordem de ${diaMes(o.dia)}` : o?.resposta === 'parcial' ? 'Aceitou só em parte' : '',
      progresso: aMudar ? Math.round((100 * (dia - o.dia)) / Math.max(1, o.fim - o.dia)) : null };
  });
  return {
    id, nome: e.nome, ideia: e.ideia, risco: e.risco, esquemas: [...e.esquemas], desde: ia.estiloDesde?.[c] ? diaMes(ia.estiloDesde[c]) : '',
    plantel: pct(perfilPlantel(w, c, id)),
    opcoes: ESTILOS.map((x) => ({ id: x.id, nome: x.nome, ideia: x.ideia, esquema: x.esquemas[0], plantel: pct(perfilPlantel(w, c, x.id)), treinador: t ? encaixeEstilo(x.id, t.perfil) : null })),
    pessoas, seguem: pessoas.filter((p) => p.encaixe === 'mesmo').length, impedimento: impedimentoImpor(w, c, dia),
  };
}
