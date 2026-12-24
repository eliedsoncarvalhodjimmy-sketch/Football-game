// Propostas de patrocínio do director comercial ao clube do utilizador (21/12/2026). Puro e determinístico (semente).
import { PROPOSTAS_PATROCINIO as P } from '../config/patrocinios.ts';
import { F, N_F, sPrestigio, factorRenovacao, tectoContrato } from './adeptos22.ts';
import { LIGAS_ECONOMIA } from './ligasEconomia.ts';
import { CHOQUES_22 } from '../config/economia22.ts';
import { Rng } from '../core/rng.ts';
import type { World } from '../engine/world.ts';

export type TipoPatroc = 'principal' | 'secundarios' | 'equipamento';
export interface OpcaoPatroc { id: string; nome: string; valor: number; anos: number; ucl: number; uel: number; titulo: number; esperado: number }
/** Proposta para um contrato que acaba no fim da época `ano` (2026 = 2026/27). `escolha`: índice escolhido pelo presidente. */
export interface PropostaPatroc { tipo: TipoPatroc; ano: number; dia: number; opcoes: OpcaoPatroc[]; recomendada: number; escolha: number | null; director: number }
/** Termos do contrato em vigor escolhidos pelo presidente (bónus próprios; substituem os bónus genéricos do Prompt 22). */
export interface TermosPatroc { tipo: TipoPatroc; ate: number; ucl: number; uel: number; titulo: number }

const CAMPO: Record<TipoPatroc, [number, number, number]> = { principal: [F.PRINC, F.PRINC_FIM, F.PRINC0], secundarios: [F.SEC, F.SEC_FIM, F.SEC0], equipamento: [F.KIT, F.KIT_FIM, F.KIT0] };
export const NOME_PATROC: Record<TipoPatroc, string> = { principal: 'Patrocínio principal', secundarios: 'Patrocínios secundários', equipamento: 'Equipamento' };

/** Ano da época de um dia (Julho–Junho). */
const anoEpoca = (dia: number) => { const d = new Date(dia * 864e5); return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; };

/** Contratos que acabam no fim da época do dia `dia`, com as opções do director. */
export function prepararPropostas(w: World, c: number, dia: number): PropostaPatroc[] {
  const e = w.economia!, x = e.clubes.p22, o = c * N_F;
  if (!x[o + F.INICIADO]) return [];
  const ano = anoEpoca(dia);
  const pm = e.paisMacro(c), li = w.liga[c], liga = li >= 0 ? w.ligas[li] : null;
  const cfg = liga ? LIGAS_ECONOMIA[liga.regras.id]?.economia_v22 : undefined;
  const sector = cfg ? Object.values(cfg.peso_sector).reduce((a, b) => a + b, 0) : 1;
  const fr = factorRenovacao(w.reputacao[c], sPrestigio(x, o), (e.mPatroc.get(pm) ?? 1) * (1 + (CHOQUES_22.renovacao[pm]?.[ano] ?? 0)), 1, sector) / Math.max(1e-9, x[o + F.F0]);
  const neg = e.staff.membros(c, 'diretor_comercial').length ? e.staff.atr(c, 'diretor_comercial', 'negociacao') : P.director.sem_director;
  const fDir = P.director.base + P.director.por_ponto * neg;
  // Contexto: lugar do clube na liga pela reputação, Europa nesta época, adeptos face à mediana da liga, ambição.
  const pares = liga ? [...liga.clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a]) : [c];
  const lugar = Math.max(0, pares.indexOf(c));
  const adeptos = (k: number) => e.clubes.adeptos[k] ?? 0;
  const med = [...pares].map(adeptos).sort((a, b) => a - b)[Math.floor(pares.length / 2)] ?? 0;
  const em = (id: string) => !!w.qualificados.get(id)?.some((q) => q.clube === c);
  const emUCL = em('UCL'), emUEL = !emUCL && em('UEL');
  const obj = w.gabinete?.objectivos.get(ano);
  const ambicao = obj ? (obj.alvoLiga <= 1 ? 1 : 0) + (obj.contId ? 1 : 0) : 0;
  const E = P.esperado;
  const pU = emUCL ? E.ucl_ja : E.ucl_por_lugar[lugar] ?? 0.03;
  const pE = emUEL ? E.uel_ja : E.uel_por_lugar[lugar] ?? 0.05;
  const pT = E.titulo_por_lugar[lugar] ?? 0.01;
  const N = P.novos, interesse = 1 + (emUCL || emUEL ? N.europa : 0) + (adeptos(c) > med ? N.adeptos : 0) + N.ambicao * ambicao;
  const out: PropostaPatroc[] = [];
  for (const tipo of Object.keys(CAMPO) as TipoPatroc[]) {
    const [, fimK, baseK] = CAMPO[tipo];
    if (x[o + fimK] > ano) continue;
    const rng = Rng.de(w.semente, 'patroc-util', w.clubes[c].id, tipo, ano);
    const base = x[o + baseK] * (tipo === 'equipamento' ? Math.sqrt(fr) : fr) * fDir;
    const fb = tipo === 'principal' ? 1 : P.fraccao_outros;
    const opcoes = P.opcoes.map((op, k): OpcaoPatroc => {
      const novo = k > 0 ? interesse * Math.exp(rng.normal(0, N.ruido)) : 1;
      const valor = Math.round(Math.min(base, tectoContrato(tipo, ano + 1)) * op.fixo * novo / 1e4) * 1e4;
      const ucl = op.ucl * fb, uel = tipo === 'principal' ? op.uel : 0, titulo = op.titulo * fb;
      return { id: op.id, nome: op.nome, valor, anos: rng.int(op.anos[0], op.anos[1]), ucl, uel, titulo, esperado: Math.round(valor * (1 + pU * ucl + (1 - pU) * pE * uel + pT * titulo)) };
    });
    const recomendada = opcoes.reduce((b, op, k) => (op.esperado > opcoes[b].esperado ? k : b), 0);
    out.push({ tipo, ano, dia, opcoes, recomendada, escolha: null, director: neg });
  }
  return out;
}

/** Fecho da época do clube do utilizador: aplica a opção escolhida (ou a recomendada) nos contratos que acabam. */
export function aplicarPropostas(w: World, c: number, ano: number, propostas: PropostaPatroc[], termos: TermosPatroc[]): { tipo: TipoPatroc; op: OpcaoPatroc }[] {
  const x = w.economia!.clubes.p22, o = c * N_F, feitos: { tipo: TipoPatroc; op: OpcaoPatroc }[] = [];
  for (const p of propostas) {
    if (p.ano !== ano) continue;
    const [vK, fimK] = CAMPO[p.tipo];
    const op = p.opcoes[p.escolha ?? p.recomendada];
    x[o + vK] = op.valor; x[o + fimK] = ano + op.anos;
    if (p.tipo === 'principal') { x[o + F.CLAUS_EUR] = 0; x[o + F.CLAUS_DESC] = 0; }
    const i = termos.findIndex((t) => t.tipo === p.tipo);
    const t: TermosPatroc = { tipo: p.tipo, ate: ano + op.anos, ucl: op.ucl, uel: op.uel, titulo: op.titulo };
    if (i >= 0) termos[i] = t; else termos.push(t);
    feitos.push({ tipo: p.tipo, op });
  }
  return feitos;
}

/** Bónus da época pelos termos próprios (Champions, Liga Europa, título). */
export function bonusTermos(w: World, c: number, ano: number, termos: TermosPatroc[], r: { ucl: boolean; uel: boolean; campeao: boolean }): number {
  const x = w.economia!.clubes.p22, o = c * N_F;
  let b = 0;
  for (const t of termos) {
    if (t.ate < ano) continue;
    const v = x[o + CAMPO[t.tipo][0]];
    b += v * ((r.ucl ? t.ucl : r.uel ? t.uel : 0) + (r.campeao ? t.titulo : 0));
  }
  return b;
}
