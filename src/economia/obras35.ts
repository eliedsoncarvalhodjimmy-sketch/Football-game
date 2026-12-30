// Prompt 35, secção 4: plano de obras do presidente. Cada opção traz custo, prazo e parcela por mês; várias confirmam-se de uma
// vez. O limite é o dinheiro: quem não paga a primeira parcela fica de fora; o resto avisa-se com o saldo dos 12 meses.
import { OBRAS_UTILIZADOR } from '../config/negociacaoUtilizador.ts';
import { TIPOS_INFRA } from '../config/infraestruturas.ts';
import { INSTALACOES, BLOCOS, NOME_BLOCO } from '../config/infraestruturas/instalacoes.ts';
import { OBRAS_ESTADIO } from '../config/infraestruturas/obras.ts';
import { SCOUTING_DEP } from '../config/infraestruturas/scouting.ts';
import { custoObra } from '../club/controlador.ts';
import { N_INFRA } from '../club/store.ts';
import type { Economia } from './motorEconomico.ts';
import { indiceRiqueza } from './contratos.ts';
import { G, N23, NOME_PROJECTO } from './infra23.ts';
import { cancelarObra, custoCancelar, iniciarProjecto, obraBloco, obrasEmCurso, orcamentoBloco, orcamentoProjecto, type ObraEmCurso } from './infra23Motor.ts';
import { projectar } from './projeccao.ts';

export type ItemObra = { alvo: 'bloco'; bloco: number; modo: 1 | 2 } | { alvo: 'scouting' } | { alvo: 'estadio'; projecto: 1 | 2 | 3; lugares?: number };
export interface OpcaoObra {
  id: string; grupo: string; nome: string; modo: string; custo: number; semanas: number; mensal: number;
  /** Meses até à primeira parcela (planeamento do estádio) e o que é preciso ter em caixa para arrancar. */
  espera: number; entrada: number; risco: string; bloqueio: string | null;
  /** Estádio: lugares no fim e custo de cada lugar a mais. */
  lugares?: number; porLugar?: number;
}
export const idItem = (i: ItemObra) => (i.alvo === 'bloco' ? `b${i.bloco}:${i.modo}` : i.alvo === 'scouting' ? 'sc' : `e${i.projecto}`);
export const grupoItem = (id: string) => (id[0] === 'b' ? id.split(':')[0] : id[0] === 'e' ? 'e' : 'sc');
export function itemDeId(id: string, lugares?: number): ItemObra {
  if (id === 'sc') return { alvo: 'scouting' };
  if (id[0] === 'e') return { alvo: 'estadio', projecto: Number(id[1]) as 1 | 2 | 3, ...(lugares ? { lugares } : {}) };
  const [b, m] = id.slice(1).split(':').map(Number);
  return { alvo: 'bloco', bloco: b, modo: m as 1 | 2 };
}

const MES = 52 / 12, pc = (x: number) => `${Math.round(100 * x)}%`;

/** Opção de um item com o bloqueio próprio (já em obra, no máximo, sem dinheiro para a primeira parcela). */
export function opcaoObra(e: Economia, c: number, i: ItemObra, caixa = e.clubes.caixa[c]): OpcaoObra {
  const s = e.clubes, x = s.p23, o = c * N23;
  if (i.alvo === 'estadio') {
    const cap = s.capacidade[c], lug = i.projecto === 3 ? cap : Math.round(i.lugares ?? (i.projecto === 2 ? Math.round((cap * 1.2) / 100) * 100 : Math.round((cap * 1.4) / 500) * 500));
    const q = orcamentoProjecto(e, c, i.projecto, lug), semanas = Math.round((q.mesesObra * 30) / 7), entrada = OBRAS_UTILIZADOR.caixa_minima * q.custo * 0.2, R = OBRAS_ESTADIO.risco;
    const mais = i.projecto === 3 ? 0 : (orcamentoProjecto(e, c, i.projecto, lug + 1000).custo - q.custo) / 1000;
    return { id: idItem(i), grupo: 'e', nome: 'Estádio', modo: NOME_PROJECTO[i.projecto], custo: q.custo, semanas: semanas + Math.round((q.mesesPlan * 30) / 7), mensal: (q.custo / Math.max(1, semanas)) * MES, espera: q.mesesPlan, entrada,
      risco: `${pc(R.derrapagem_prob)} de custar mais, ${pc(R.atraso_prob)} de atrasar`, lugares: q.lugares, porLugar: mais,
      bloqueio: x[o + G.PJ_TIPO] ? 'Já há um projecto do estádio em curso' : caixa < entrada ? `Faltam ${Math.ceil((entrada - caixa) / 1e4) / 100} M€ para arrancar` : null };
  }
  const R = INSTALACOES.risco, risco = `${pc(R.derrapagem_prob)} de custar mais, ${pc(R.atraso_prob)} de atrasar`;
  if (i.alvo === 'scouting') {
    const k = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento'), q = s.infra[k], b = custoObra('recrutamento', q, indiceRiqueza(e.w, c)), [m0, m1] = SCOUTING_DEP.prazo_meses;
    const semanas = Math.round(Math.max((m0 * 30) / 7, Math.min((m1 * 30) / 7, b.semanas))), mensal = (b.custo / semanas) * MES;
    return { id: 'sc', grupo: 'sc', nome: 'Departamento de Scouting', modo: 'Melhorar', custo: b.custo, semanas, mensal, espera: 0, entrada: mensal, risco: 'preço e prazo fechados',
      bloqueio: s.obraFim[k] > 0 && s.obraSemanal[k] > 0 ? 'Já está em obra' : q >= 10 ? 'Já está no máximo' : caixa < mensal ? 'Sem dinheiro para a primeira parcela' : null };
  }
  const q = orcamentoBloco(e, c, i.bloco, i.modo), mensal = (q.custo / q.semanas) * MES;
  return { id: idItem(i), grupo: `b${i.bloco}`, nome: NOME_BLOCO[BLOCOS[i.bloco]], modo: i.modo === 1 ? 'Melhorar' : 'Renovar', custo: q.custo, semanas: q.semanas, mensal, espera: 0, entrada: mensal, risco,
    bloqueio: x[o + G.BO_FIM + i.bloco] ? 'Já está em obra' : i.modo === 1 && x[o + G.Q + i.bloco] >= 10 ? 'Já está no máximo' : caixa < mensal ? 'Sem dinheiro para a primeira parcela' : null };
}

/** Todas as opções do clube. */
export function opcoesObra(e: Economia, c: number): OpcaoObra[] {
  const l: ItemObra[] = [];
  BLOCOS.forEach((_, b) => { l.push({ alvo: 'bloco', bloco: b, modo: 1 }, { alvo: 'bloco', bloco: b, modo: 2 }); });
  l.push({ alvo: 'scouting' }, { alvo: 'estadio', projecto: 3 }, { alvo: 'estadio', projecto: 2 }, { alvo: 'estadio', projecto: 1 });
  return l.map((i) => opcaoObra(e, c, i));
}

/** O que uma obra paga em cada um dos próximos `n` meses. */
export function parcelas(o: { custo: number; mensal: number; espera: number }, n = 12): number[] {
  let falta = o.custo;
  return Array.from({ length: n }, (_, m) => { const v = m < o.espera ? 0 : Math.min(falta, o.mensal); falta -= v; return v; });
}

/** Saldo de caixa previsto nos 12 meses com as obras já em curso (sem as novas). */
export function saldoComObras(e: Economia, c: number, dia: number): number[] {
  const l = obrasEmCurso(e, c, dia).map((q) => parcelas({ custo: q.custo - q.pago, mensal: q.semanal * MES, espera: Math.max(0, Math.round((q.primeira - dia) / 30)) }));
  let soma = 0;
  return projectar(e, c, dia).meses.map((m, i) => { soma += l.reduce((a, p) => a + p[i], 0); return Math.round(m.saldo - soma); });
}

/** Junta as parcelas das opções escolhidas ao saldo previsto. */
export function saldoCom(base: number[], escolhidas: { custo: number; mensal: number; espera: number }[]): number[] {
  const l = escolhidas.map((q) => parcelas(q, base.length));
  let soma = 0;
  return base.map((v, i) => { soma += l.reduce((a, p) => a + p[i], 0); return Math.round(v - soma); });
}

/** Lança várias obras de uma vez, pela ordem dada. Cada uma guarda a sua primeira parcela; a que não couber fica de fora com a
 *  razão. Um item por bloco e um só projecto do estádio. */
export function lancarObras(e: Economia, c: number, itens: ItemObra[], dia: number): { feitas: string[]; recusadas: { nome: string; motivo: string }[] } {
  const feitas: string[] = [], recusadas: { nome: string; motivo: string }[] = [], grupos = new Set<string>();
  let livre = e.clubes.caixa[c];
  for (const i of itens) {
    const ok = i.alvo === 'scouting' || (i.alvo === 'bloco' ? i.bloco >= 0 && i.bloco < BLOCOS.length && Number.isInteger(i.bloco) && (i.modo === 1 || i.modo === 2)
      : [1, 2, 3].includes(i.projecto) && (i.projecto === 3 || i.lugares === undefined || (i.lugares > e.clubes.capacidade[c] && i.lugares <= 120000)));
    if (!ok) throw new Error('Obra inválida.');
    const q = opcaoObra(e, c, i, livre), motivo = grupos.has(q.grupo) ? 'só uma obra por bloco' : q.bloqueio;
    if (motivo) { recusadas.push({ nome: `${q.nome} (${q.modo.toLowerCase()})`, motivo }); continue; }
    grupos.add(q.grupo); livre -= q.entrada;
    if (i.alvo === 'bloco') obraBloco(e, c, i.bloco, i.modo, dia); else if (i.alvo === 'scouting') e.iniciarObra(c, 'recrutamento', dia); else iniciarProjecto(e, c, i.projecto, q.lugares!, dia, 1);
    feitas.push(`${q.nome} (${q.modo.toLowerCase()})`);
  }
  return { feitas, recusadas };
}

export { cancelarObra, custoCancelar, obrasEmCurso, type ObraEmCurso };
