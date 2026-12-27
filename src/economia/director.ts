// Director Financeiro (Prompt 12, Bloco 3): conselho ("Faço eu") e delegação com mandato ("Delegar"), relatórios,
// evolução e confiança da direcção. Usa o motor de renegociação (renegociacao.ts) e a fila de pedidos (gestaoDividas.ts).
import { DERIVA_STAFF } from '../config/staffOvr.ts';
import { sincMembro, somarAtributoDoJogo } from '../staff/ligacao.ts';
import { Rng } from '../core/rng.ts';
import { DEF_CREDOR, DIRECTOR as D, RENEGOCIACAO as R, MANDATO_IA, MANDATO_IA_CRISE, type Credor } from '../config/dividas.ts';
import { formasDeReduzir, aceitacao, efeitoDirector, podeRenegociar, termos, type Proposta, type Termos, type ContextoReneg } from './renegociacao.ts';
import { totalAPagar, type ContratoDivida, type Garantia } from './dividas.ts';
import { liquidarDelegado } from './liquidacao.ts';
import type { Economia } from './motorEconomico.ts';

export interface Mandato {
  /** Aliviar a caixa (prestação menor) ou pagar menos no total. */
  objectivo: 'caixa' | 'total';
  reducaoMax: number;
  /** Juro mensal máximo aceite. */
  juroMax: number;
  entradaMax: number;
  garantiasProibidas: Garantia[];
  finalMax: number;
  /** Liquidação antecipada com a caixa do clube: máximo por operação (€); 0 = o director nunca liquida. A carteira pessoal nunca sem aprovação. */
  liquidarMax: number;
}

export const MANDATO_PADRAO: Mandato = { objectivo: 'caixa', reducaoMax: 0.25, juroMax: 0.015, entradaMax: 0, garantiasProibidas: ['estadio'], finalMax: 0, liquidarMax: 0 };

export interface Conselho {
  contrato: string;
  credor: Credor;
  proposta: Proposta;
  termos: Termos;
  /** Probabilidade estimada (intervalo, %): tanto mais largo quanto pior o director. */
  probabilidade: [number, number];
  riscos: string[];
  /** Risco grave (pagamento final acima do limite prudente ou prestação que não cobre os juros). */
  grave: boolean;
  texto: string;
}

export interface Aconselhamento {
  nivel: number;
  /** Folga mensal projectada (receita − despesas − capital das prestações), com o erro do director. */
  folgaMensal: number;
  recomendacoes: Conselho[];
  /** Dívidas a liquidar primeiro (juro mais alto), se a caixa der. */
  liquidarPrimeiro: { contrato: string; motivo: string }[];
  resumo: string;
}

export interface Relatorio { clube: number; dia: number; titulo: string; texto: string; custo: number }

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Garantia que o director propõe a cada credor (se não estiver já dada). */
const GARANTIA_SUGERIDA: Partial<Record<Credor, Garantia>> = { banco: 'tv', camara: 'estadio', clubes: 'bilheteira' };

/** Atributo do director (ou o nível; 0 sem director). */
function atributo(e: Economia, c: number, a: string): number {
  const m = e.staff.porClube[c]?.find((x) => x.cargo === 'diretor_financeiro');
  if (!m) return 0;
  return (m.atributos as Record<string, number | undefined>)[a] ?? m.nivel;
}

/** Folga mensal real: receita prevista − despesas (salários, staff, manutenção, juros) − capital das prestações. */
export function folgaMensal(e: Economia, c: number): number {
  const s = e.clubes;
  const juros = e.dividas.jurosAnuais(c) / 12;
  return (s.receitaPrevista[c] - e.despesaAnual(c)) / 12 - Math.max(0, e.dividas.compromissoMensal(c) - juros);
}

/**
 * Conselho do director: quanto alívio falta, que contratos renegociar primeiro (o que alivia mais com melhor
 * probabilidade e menor custo), com que redução, prazo, entrada e garantia; riscos; e que dívida liquidar primeiro.
 */
export function aconselhar(e: Economia, c: number, dia: number): Aconselhamento {
  const g = e.gestaoDividas, s = e.clubes;
  const ctx = g.contexto(c, dia);
  const nivel = ctx.director?.nivel ?? 0, ef = efeitoDirector(ctx.director ? nivel : null);
  const rng = Rng.de(e.w.semente, 'conselho', e.w.clubes[c].id, Math.floor(dia / 30));
  const receita = Math.max(1, s.receitaPrevista[c]);
  // Projecção com o erro do director (análise financeira); falta de alívio = folga negativa.
  const folga = folgaMensal(e, c) * (1 + (2 * rng.next() - 1) * ef.erro);
  let falta = Math.max(0, -folga) * (1 + Math.max(0, 10 - nivel) * D.pede_a_mais * 10);
  const prud = atributo(e, c, 'prudencia') || 10;
  const finalLimite = receita * Math.max(0.2, D.final_max_receita - D.final_por_ponto * prud);
  const reserva = D.reserva_meses * (e.despesaAnual(c) / 12);
  const livre = Math.max(0, s.caixa[c] - reserva);
  const recs: Conselho[] = [];
  const candidatos = e.dividas.de(c).filter((k) => !podeRenegociar(k, dia) && !g.pendente(c, k.id));
  // Ordem: mais alívio por ponto de aceitação perdido (o fisco fora de programas fica no fim).
  const valor = (k: ContratoDivida) => k.prestacao * (aceitacaoBase(k, ctx) + 1);
  for (const k of [...candidatos].sort((a, b) => valor(b) - valor(a))) {
    if (falta <= 0) break;
    let melhor: { r: number; f: ReturnType<typeof formasDeReduzir>[number] } | null = null;
    const alvo = falta > 0 ? falta / Math.max(1, k.prestacao) : R.reducao_min;
    // Maus directores pedem mais do que é preciso.
    const r = clamp(Math.ceil(20 * (alvo + Math.max(0, 10 - nivel) * D.pede_a_mais)) / 20, R.reducao_min, R.reducao_max);
    for (let rr = r; rr >= R.reducao_min - 1e-9 && !melhor; rr -= 0.05) {
      const formas = formasDeReduzir(k, rr, ctx, livre).filter((f) => f.viavel && !f.termos.impossivel && f.termos.final <= finalLimite);
      if (formas.length) melhor = { r: rr, f: formas.sort((a, b) => a.termos.total - b.termos.total)[0] };
    }
    if (!melhor) continue;
    const gar = GARANTIA_SUGERIDA[k.credor];
    const proposta: Proposta = { ...melhor.f.proposta, garantias: gar && !k.garantias.includes(gar) ? [gar] : [] };
    const t = termos(k, proposta, ctx);
    const p = aceitacao(k, proposta, t, ctx).valor;
    const est = p * (1 + (2 * rng.next() - 1) * ef.erro);
    const larg = Math.max(2, est * ef.erro);
    const riscos: string[] = [];
    if (t.naoCobreJuros) riscos.push('a prestação não cobre os juros: a diferença acumula e entra no pagamento final');
    if (t.final > 0) riscos.push(`pagamento final de ${M(t.final)} (${Math.round((100 * t.final) / receita)}% da receita) em ${t.meses} meses`);
    riscos.push(`paga mais ${M(t.total - totalAPagar(k))} no total`);
    if (k.renegociacoes) riscos.push(`${k.renegociacoes} renegociação(ões) anterior(es): o juro agrava-se`);
    if (k.credor === 'fisco' && !ctx.programaFisco) riscos.push('o fisco quase não aceita fora de programas especiais');
    const grave = t.naoCobreJuros || t.final > finalLimite * 0.8;
    recs.push({
      contrato: k.id, credor: k.credor, proposta, termos: t, probabilidade: [clamp(est - larg, 0, 95), clamp(est + larg, 0, 95)], riscos, grave,
      texto: `${DEF_CREDOR[k.credor].nome}: pedir −${Math.round(100 * melhor.r)}% (prestação ${M(t.prestacao)}), ${t.meses} meses a ${(100 * t.juro).toFixed(2).replace('.', ',')}%${t.entrada ? `, entrada ${M(t.entrada)}` : ''}${proposta.garantias.length ? `, garantia: ${proposta.garantias.join(', ')}` : ''}`,
    });
    falta -= k.prestacao - t.prestacao;
  }
  // Liquidar primeiro: o juro mais alto que a caixa livre consegue pagar (Bloco 4 executa).
  const liquidarPrimeiro = e.dividas.de(c).filter((k) => k.capital <= livre).sort((a, b) => b.juro - a.juro).slice(0, 2)
    .map((k) => ({ contrato: k.id, motivo: `${DEF_CREDOR[k.credor].nome} a ${(100 * k.juro).toFixed(2).replace('.', ',')}%/mês: liquidar poupa ${M(totalAPagar(k) - k.capital)} de juros` }));
  const resumo = folga >= 0
    ? `Folga mensal projectada de ${M(folga)}: não é preciso renegociar${liquidarPrimeiro.length ? '; compensa liquidar a dívida mais cara' : ''}.`
    : `Falta ${M(-folga)} por mês: ${recs.length ? `renegociar ${recs.map((x) => DEF_CREDOR[x.credor].nome).join(', ')}` : 'nenhuma renegociação possível agora'}.`;
  return { nivel, folgaMensal: folga, recomendacoes: recs, liquidarPrimeiro, resumo };
}

function aceitacaoBase(k: ContratoDivida, ctx: ContextoReneg): number {
  const p: Proposta = { reducao: 0.15, meses: k.meses, entrada: 0, garantias: [], carencia: 0 };
  return aceitacao(k, p, termos(k, p, ctx), ctx).valor;
}

/** A proposta cabe no mandato? ("" = sim; senão o que viola). */
export function foraDoMandato(m: Mandato, p: Proposta, t: Termos): string {
  if (p.reducao > m.reducaoMax + 1e-9) return `redução de ${Math.round(100 * p.reducao)}% acima do máximo (${Math.round(100 * m.reducaoMax)}%)`;
  if (t.juro > m.juroMax + 1e-12) return `juro de ${(100 * t.juro).toFixed(2).replace('.', ',')}% acima do máximo (${(100 * m.juroMax).toFixed(2).replace('.', ',')}%)`;
  if (t.entrada > m.entradaMax + 1) return `entrada de ${M(t.entrada)} acima do máximo (${M(m.entradaMax)})`;
  if (t.final > m.finalMax + 1) return `pagamento final de ${M(t.final)} acima do máximo (${M(m.finalMax)})`;
  const g = p.garantias.find((x) => m.garantiasProibidas.includes(x));
  if (g) return `garantia proibida (${g})`;
  return '';
}

/** Ajusta uma proposta ao mandato: tira garantias proibidas e procura a forma que cabe (redução ≤ máximo, sem final/entrada a mais). */
export function ajustarAoMandato(e: Economia, c: number, k: ContratoDivida, base: Proposta, m: Mandato, dia: number): { proposta: Proposta; termos: Termos } | null {
  const ctx = e.gestaoDividas.contexto(c, dia);
  const garantias = base.garantias.filter((x) => !m.garantiasProibidas.includes(x));
  for (let r = Math.min(base.reducao, m.reducaoMax); r >= R.reducao_min - 1e-9; r -= 0.05) {
    for (const f of formasDeReduzir(k, r, ctx, m.entradaMax)) {
      const p = { ...f.proposta, garantias, entrada: Math.min(f.proposta.entrada, m.entradaMax) };
      const t = termos(k, p, ctx);
      if (!t.impossivel && !foraDoMandato(m, p, t)) return { proposta: p, termos: t };
    }
  }
  return null;
}

/**
 * Delegação (todos os meses): o director escolhe o momento, o credor e os termos dentro do mandato. Bons directores
 * actuam quando a folga projectada fica negativa e esperam o momento; maus só com a caixa já negativa e pedem a mais.
 * Fora do mandato pede aprovação. Cada decisão deixa um relatório.
 */
export function delegarMes(e: Economia, c: number, dia: number) {
  const g = e.gestaoDividas, s = e.clubes, m = g.mandato(c);
  if (!g.director(c)) return; // sem director não há delegação
  const nivel = g.director(c)!.nivel;
  const tardio = nivel <= D.nivel_tardio;
  const conselho = aconselhar(e, c, dia);
  const precisa = tardio ? s.emFaltaCaixa(c) : conselho.folgaMensal < 0 || e.calcularSaude(c) >= 2;
  // Sem aperto: se o mandato deixar, liquida dívida cara com a caixa que sobra (Bloco 4).
  if (!precisa) { liquidarDelegado(e, c, dia); return; }
  if (m.objectivo === 'total' && e.calcularSaude(c) < 2) return;
  for (const rec of conselho.recomendacoes) {
    if (g.modoContrato(c, rec.contrato) !== 'delegar' || g.pendente(c, rec.contrato)) continue;
    const k = g.contrato(c, rec.contrato)!;
    const aj = ajustarAoMandato(e, c, k, rec.proposta, m, dia);
    if (!aj) {
      g.pedirAprovacao(c, rec.contrato, rec.proposta, rec.termos, foraDoMandato(m, rec.proposta, rec.termos) || 'nenhuma forma cabe no mandato', dia);
      g.relatorio({ clube: c, dia, titulo: `Pedido de aprovação: ${DEF_CREDOR[k.credor].nome}`, texto: `Só há acordo fora do mandato (${foraDoMandato(m, rec.proposta, rec.termos) || 'nenhuma forma cabe no mandato'}). Proposta sugerida: ${rec.texto}.`, custo: rec.termos.total - totalAPagar(k) });
      continue;
    }
    const r = g.propor(c, rec.contrato, aj.proposta, dia, 'director');
    if (typeof r === 'string') continue;
    g.relatorio({ clube: c, dia, titulo: `Proposta enviada: ${DEF_CREDOR[k.credor].nome}`, texto: `Folga mensal projectada ${M(conselho.folgaMensal)}. Pedi −${Math.round(100 * aj.proposta.reducao)}%: prestação ${M(aj.termos.prestacao)} durante ${aj.termos.meses} meses a ${(100 * aj.termos.juro).toFixed(2).replace('.', ',')}%. Resposta até ${new Date(r.respostaDia * 864e5).toISOString().slice(0, 10)}.`, custo: aj.termos.total - totalAPagar(k) });
    break; // um credor de cada vez
  }
}

/** Mandato do Director Financeiro de um clube da IA (Bloco 6): pelo arquétipo; mais largo em crise. */
export function mandatoIA(e: Economia, c: number): Mandato {
  const b = MANDATO_IA[e.ia.arquetipo[c] ?? ''] ?? MANDATO_IA.tradicional;
  const receita = Math.max(1, e.clubes.receitaPrevista[c]);
  const crise = e.calcularSaude(c) >= 2;
  return {
    objectivo: b.objectivo,
    reducaoMax: crise ? Math.max(b.reducaoMax, MANDATO_IA_CRISE.reducaoMax) : b.reducaoMax,
    juroMax: b.juroMax + (crise ? MANDATO_IA_CRISE.juroExtra : 0),
    entradaMax: 0,
    garantiasProibidas: b.garantiasProibidas,
    finalMax: receita * (crise ? Math.max(b.finalMax, MANDATO_IA_CRISE.finalMax) : b.finalMax),
    liquidarMax: 0,
  };
}

/**
 * Clube da IA (Bloco 6), todos os meses: as mesmas regras da delegação do utilizador, com o mandato do arquétipo.
 * O director do clube escolhe o momento (os fracos, ou sem director, só com a caixa negativa ou em crise), o credor e
 * os termos; um credor de cada vez. Fora do mandato não propõe (não há a quem pedir aprovação).
 */
export function iaMes(e: Economia, c: number, dia: number) {
  const g = e.gestaoDividas, s = e.clubes;
  const nivel = g.director(c)?.nivel ?? 0;
  const saude = e.calcularSaude(c);
  const precisa = saude >= 2 || (nivel <= D.nivel_tardio ? s.emFaltaCaixa(c) : folgaMensal(e, c) < 0);
  if (!precisa) return;
  const m = mandatoIA(e, c);
  if (m.objectivo === 'total' && saude < 2) return;
  for (const rec of aconselhar(e, c, dia).recomendacoes) {
    const aj = ajustarAoMandato(e, c, g.contrato(c, rec.contrato)!, rec.proposta, m, dia);
    if (!aj) continue;
    if (typeof g.propor(c, rec.contrato, aj.proposta, dia, 'ia') !== 'string') break;
  }
}

/** Contraproposta a um pedido do director: aceita se couber no mandato (um bom director contrapropõe quando o juro sobe muito). */
export function directorResponde(e: Economia, pedido: number, dia: number) {
  const g = e.gestaoDividas;
  const p = g.pedidos.find((x) => x.id === pedido);
  if (!p || p.resposta?.tipo !== 'contraproposta') return;
  const k = g.contrato(p.clube, p.contrato);
  if (!k) return;
  const ia = p.origem === 'ia';
  const m = ia ? mandatoIA(e, p.clube) : g.mandato(p.clube), cp = p.resposta, nivel = g.director(p.clube)?.nivel ?? 0;
  const fora = foraDoMandato(m, cp.proposta, cp.termos);
  // A IA recusa o que sai do mandato (volta a tentar depois da espera).
  if (fora && ia) { g.responderContraproposta(p.id, 'recusar', dia); return; }
  if (fora) {
    g.pedirAprovacao(p.clube, p.contrato, cp.proposta, cp.termos, fora, dia, p.id);
    g.relatorio({ clube: p.clube, dia, titulo: `Contraproposta fora do mandato: ${DEF_CREDOR[k.credor].nome}`, texto: `${fora}. Preciso da tua aprovação.`, custo: cp.termos.total - totalAPagar(k) });
    return;
  }
  const subida = cp.termos.juro / k.juro - 1;
  if (nivel >= 11 && subida > D.contra_juro_max && p.ronda < R.rondas) {
    // Bom director: tenta meio-termo (redução entre a pedida e a da contraproposta, sem o juro extra).
    const meio: Proposta = { ...cp.proposta, reducao: Math.max(R.reducao_min, (p.proposta.reducao + cp.proposta.reducao) / 2), juroExtra: 0 };
    if (!g.responderContraproposta(p.id, meio, dia)) {
      if (!ia) g.relatorio({ clube: p.clube, dia, titulo: `Nova ronda: ${DEF_CREDOR[k.credor].nome}`, texto: `A contraproposta subia o juro ${Math.round(100 * subida)}%. Propus −${Math.round(100 * meio.reducao)}% sem o juro extra.`, custo: 0 });
      return;
    }
  }
  const antes = totalAPagar(k);
  if (!g.responderContraproposta(p.id, 'aceitar', dia) && !ia) g.relatorio({ clube: p.clube, dia, titulo: `Acordo: ${DEF_CREDOR[k.credor].nome}`, texto: `Aceitei a contraproposta: prestação ${M(cp.termos.prestacao)}, ${cp.termos.meses} meses a ${(100 * cp.termos.juro).toFixed(2).replace('.', ',')}%.`, custo: totalAPagar(k) + cp.termos.entrada - antes });
}

/** Evolução anual do director e confiança da direcção (chamado em Julho). */
export function avaliarAno(e: Economia, dia: number) {
  const g = e.gestaoDividas;
  for (let c = 0; c < e.clubes.n; c++) {
    const ps = g.pedidos.filter((p) => p.clube === c && p.estado !== 'pendente' && dia - p.enviado <= 365 && p.origem !== 'ia');
    const m = e.staff.porClube[c]?.find((x) => x.cargo === 'diretor_financeiro');
    if (!ps.length || !m) continue;
    const taxa = ps.filter((p) => p.estado === 'aceite').length / ps.length;
    g.reputacaoDirector.set(m.id, clamp((g.reputacaoDirector.get(m.id) ?? 50) + D.reputacao_por_taxa * (taxa - 0.4), 0, 100));
    const rng = Rng.de(e.w.semente, 'director-evolui', m.id, Math.floor(dia / 365));
    // Prompt 30: a negociação sobe ou desce um ponto na ficha; o nível sai do OVR.
    const neg = m.atributos.negociacao ?? m.nivel, d = taxa > 0.6 ? 1 : taxa < 0.2 ? -1 : 0;
    if (d && rng.chance(D.sobe_atributo)) { somarAtributoDoJogo(e.w, e.w.fichas.linha(m.id), DERIVA_STAFF.negociacao, neg, clamp(neg + d, 1, 20)); sincMembro(e.w, m); }
  }
}

/** Probabilidade estimada pelo director para uma proposta do utilizador (intervalo, %); null sem director. */
export function estimarProbabilidade(e: Economia, c: number, k: ContratoDivida, p: Proposta, dia: number): [number, number] | null {
  const ctx = e.gestaoDividas.contexto(c, dia);
  if (!ctx.director) return null;
  const ef = efeitoDirector(ctx.director.nivel);
  const rng = Rng.de(e.w.semente, 'estimativa', e.w.clubes[c].id, k.id, Math.floor(dia / 30));
  const t = termos(k, p, ctx);
  if (t.impossivel) return [0, 0];
  const v = aceitacao(k, p, t, ctx).valor;
  const est = v * (1 + (2 * rng.next() - 1) * ef.erro), larg = Math.max(2, est * ef.erro);
  return [Math.round(clamp(est - larg, 0, 95)), Math.round(clamp(est + larg, 0, 95))];
}
