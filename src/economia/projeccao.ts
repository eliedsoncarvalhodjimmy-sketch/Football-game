// Projecções do ecrã de Finanças (Prompt 12, Bloco 5): saldo mês a mês (12 meses) e por época (3 épocas), com cenários
// (vender um jogador, subir os bilhetes, falhar a Europa, renegociar como o director aconselha). As prestações saem dos
// contratos reais (juros e capital, pagamentos finais incluídos). Também o painel da Direcção: directiva de vendas e
// pedido de verba extra ao accionista de referência.
import { DESPESAS as DP } from '../config/economia.ts';
import { ECRA_FINANCAS as EF, DIRECCAO as DR, ANGARIACAO as AG } from '../config/dividas.ts';
import { Rng } from '../core/rng.ts';
import { PARAMETROS } from '../config/arquetipos.ts';
import type { ContratoDivida } from './dividas.ts';
import { aconselhar } from './director.ts';
import { valorMercado } from '../mercado/valor.ts';
import { capacidadeRestante } from '../club/financas.ts';
import type { Economia } from './motorEconomico.ts';

export interface Cenarios { vender?: boolean; bilhetes?: boolean; semEuropa?: boolean; renegociar?: boolean }
export interface MesProjectado { mes: number; receita: number; despesa: number; prestacoes: number; saldo: number }
export interface Projeccao {
  meses: MesProjectado[];
  epocas: { epoca: number; receita: number; despesa: number; prestacoes: number; saldo: number }[];
  /** Explicação de cada cenário activo (com o valor). */
  notas: string[];
}

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);
const copia = (k: ContratoDivida): ContratoDivida => ({ ...k, garantias: [...k.garantias] });

/** Prestações de um mês (juros + capital) sobre cópias dos contratos, como em Dividas.pagarMes. */
function pagarMes(ks: ContratoDivida[]): number {
  let t = 0;
  for (const k of ks) {
    if (k.meses <= 0) continue;
    const juros = k.capital * k.juro;
    let pago: number;
    if (k.carencia > 0) { pago = juros; k.carencia--; }
    else if (k.meses === 1) pago = k.capital + juros;
    else pago = k.prestacao;
    k.capital = Math.max(0, k.capital - (pago - juros));
    k.meses--;
    if (k.meses === 0) { k.capital = 0; k.final = 0; }
    t += pago;
  }
  return t;
}

/** Jogador mais valioso do plantel (para o cenário de venda). */
export function maisValioso(e: Economia, c: number, dia: number): { j: number; nome: string; valor: number; salario: number } | null {
  const st = e.w.jogadores;
  if (!st) return null;
  let melhor = -1, v = 0;
  for (let j = 0; j < st.n; j++) if (st.clube[j] === c) { const x = valorMercado(e.w, j, dia); if (x > v) { v = x; melhor = j; } }
  return melhor < 0 ? null : { j: melhor, nome: st.nomes[melhor], valor: v, salario: st.salario[melhor] };
}

/** Receita anual a mais com os bilhetes ao preço do cenário (jogos de liga em casa). */
function extraBilhetes(e: Economia, c: number): number {
  const l = e.w.liga[c];
  if (l < 0) return 0;
  const L = e.w.ligas[l];
  const jogos = ((L.clubes.length - 1) * L.regras.formato.voltas) / 2;
  const f = e.precoBilhete.get(c) ?? 1;
  const antes = e.receitaJogo(c, -1, 'liga');
  e.precoBilhete.set(c, f * EF.cenario_bilhetes);
  const depois = e.receitaJogo(c, -1, 'liga');
  if (f === 1) e.precoBilhete.delete(c); else e.precoBilhete.set(c, f);
  return jogos * (depois - antes);
}

/** Receita europeia da época passada (prémios continentais; o que se perde ao falhar a Europa). */
function receitaEuropa(e: Economia, c: number): number {
  return e.europaUltima.get(c) ?? 0;
}

export function projectar(e: Economia, c: number, dia: number, cen: Cenarios = {}): Projeccao {
  const s = e.clubes;
  const imposto = DP.outros_por_pais[e.w.clubes[c].pais] ?? DP.outros_padrao;
  let receitaAno = s.receitaPrevista[c] + receitaEuropa(e, c);
  let despesaAno = e.despesaAnual(c) - e.dividas.jurosAnuais(c);
  let caixa = s.caixa[c];
  const notas: string[] = [];
  const ks = e.dividas.de(c).map(copia);
  if (cen.vender) {
    const v = maisValioso(e, c, dia);
    if (v) { caixa += EF.cenario_venda * v.valor; despesaAno -= v.salario; notas.push(`Vender ${v.nome}: +${M(EF.cenario_venda * v.valor)} já e −${M(v.salario)}/ano de salário.`); }
  }
  if (cen.bilhetes) { const x = extraBilhetes(e, c); receitaAno += x; notas.push(`Bilhetes +${Math.round(100 * (EF.cenario_bilhetes - 1))}%: ${x >= 0 ? '+' : '−'}${M(Math.abs(x))}/ano (com a ocupação a descer).`); }
  if (cen.semEuropa) { const x = receitaEuropa(e, c); receitaAno -= x; notas.push(x ? `Falhar a Europa: −${M(x)}/ano (prémios da época passada).` : 'Falhar a Europa: sem receita europeia na época passada.'); }
  if (cen.renegociar) {
    const a = aconselhar(e, c, dia);
    for (const r of a.recomendacoes) {
      const k = ks.find((x) => x.id === r.contrato);
      if (!k) continue;
      caixa -= r.termos.entrada;
      k.capital -= r.termos.entrada;
      k.juro = r.termos.juro; k.meses = r.termos.meses; k.final = r.termos.final; k.carencia = r.proposta.carencia; k.prestacao = r.termos.prestacao;
      notas.push(`Renegociar ${r.texto}.`);
    }
    if (!a.recomendacoes.length) notas.push(e.gestaoDividas.director(c) ? 'Renegociar: o director não recomenda nenhuma renegociação.' : 'Renegociar: sem Director Financeiro não há recomendação.');
  }
  const receitaMes = (receitaAno * (1 - imposto)) / 12, despesaMes = despesaAno / 12;
  const meses: MesProjectado[] = [];
  const epocas: Projeccao['epocas'] = [];
  let acR = 0, acD = 0, acP = 0;
  for (let m = 1; m <= 36; m++) {
    const p = pagarMes(ks);
    caixa += receitaMes - despesaMes - p;
    acR += receitaMes; acD += despesaMes; acP += p;
    if (m <= 12) meses.push({ mes: m, receita: Math.round(receitaMes), despesa: Math.round(despesaMes), prestacoes: Math.round(p), saldo: Math.round(caixa) });
    if (m % 12 === 0) { epocas.push({ epoca: m / 12, receita: Math.round(acR), despesa: Math.round(acD), prestacoes: Math.round(acP), saldo: Math.round(caixa) }); acR = acD = acP = 0; }
  }
  return { meses, epocas, notas };
}

/** Saldo projectado a N dias (sem cenários) e fôlego de caixa em meses (caixa ÷ consumo mensal; null = a caixa cresce). */
export function saldoEFolego(e: Economia, c: number, dia: number): { saldo90: number; folego: number | null } {
  const p = projectar(e, c, dia);
  const meses = EF.dias_saldo / 30;
  const a = p.meses[Math.floor(meses) - 1]?.saldo ?? e.clubes.caixa[c];
  const consumo = (e.clubes.caixa[c] - (p.meses[11]?.saldo ?? e.clubes.caixa[c])) / 12;
  const folego = consumo <= 0 ? null : Math.min(EF.folego_max, Math.max(0, e.clubes.caixa[c]) / consumo);
  return { saldo90: a, folego };
}

/** Directiva de vendas da Direcção (pela saúde e pelo défice projectado). */
export function directivaVendas(e: Economia, c: number, dia: number): { nivel: 'livre' | 'equilibrar' | 'obrigatoria'; valor: number; texto: string } {
  const saude = e.calcularSaude(c);
  const p = projectar(e, c, dia);
  const defice = Math.max(0, (e.clubes.caixa[c] - (p.meses[11]?.saldo ?? 0)) / 12);
  if (saude === 0) return { nivel: 'livre', valor: 0, texto: 'Sem obrigação de vender: as vendas ficam ao teu critério.' };
  const meses = saude >= 2 ? DR.vendas_meses_crise : DR.vendas_meses_apertado;
  const valor = Math.round(defice * meses + Math.max(0, -e.clubes.caixa[c]));
  if (saude >= 2) return { nivel: 'obrigatoria', valor, texto: `A Direcção exige vendas de pelo menos ${M(valor)} nesta época (crise financeira).` };
  return { nivel: 'equilibrar', valor, texto: valor > 0 ? `A Direcção pede vendas de cerca de ${M(valor)} para equilibrar as contas.` : 'A Direcção pede contenção: vende só se compensar.' };
}

/**
 * Clubes da IA (Bloco 6): em crise cumprem a directiva de vendas obrigatória, como o utilizador. Põem à venda, do mais
 * valioso para baixo, até cobrir o valor exigido (no máximo N de cada vez), sem os 2 melhores do plantel — excepto o
 * arquétipo que em crise vende o melhor. O mercado vende-os nas janelas.
 */
export function iaVendasCrise(e: Economia, c: number, dia: number) {
  const w = e.w, st = w.jogadores, m = w.mercado;
  if (!st || !m) return;
  const dv = directivaVendas(e, c, dia);
  if (dv.nivel !== 'obrigatoria' || dv.valor <= 0) return;
  const pl = w.plantel[c].filter((j) => st.clube[j] === c && !m.contratos.emprestimo.has(j));
  const val = new Map(pl.map((j) => [j, valorMercado(w, j, dia)]));
  let ja = pl.filter((j) => m.contratos.listado[j] > 0).reduce((t, j) => t + val.get(j)!, 0);
  const arq = e.ia?.arquetipo[c];
  const protegidos = new Set(arq && PARAMETROS[arq].crise === 'vender_melhor' ? [] : [...pl].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, DR.ia_protegidos));
  let n = 0;
  for (const j of [...pl].sort((a, b) => val.get(b)! - val.get(a)!)) {
    if (ja >= dv.valor || n >= DR.ia_vendas_max) break;
    if (protegidos.has(j) || m.contratos.listado[j]) continue;
    m.contratos.listado[j] = 1;
    ja += val.get(j)!;
    n++;
  }
}

/**
 * Campanha de angariação de fundos junto dos adeptos (IA, em crise ou com a caixa negativa; uma por época). A base de
 * adeptos e a fidelidade dão o valor; nos clubes dos adeptos (50+1) a mobilização é muito maior. Devolve o valor angariado.
 */
export function iaAngariacao(e: Economia, c: number, dia: number): number {
  const s = e.clubes, w = e.w;
  const ult = e.angariacao.get(c);
  if (ult !== undefined && dia - ult < AG.intervalo_dias) return 0;
  e.angariacao.set(c, dia);
  const socios = e.donos[c]?.tipo === 'adeptos';
  const receita = Math.max(1, s.balancos[c].at(-1)?.receita ?? s.receitaPrevista[c]);
  const ruido = Math.max(0.5, 1 + AG.ruido * Rng.de(w.semente, 'angariacao', w.clubes[c].id, dia).normal(0, 1));
  const bruto = s.adeptos[c] * 1000 * AG.euros_por_adepto * (s.fidelidade[c] / 20) * (socios ? AG.multiplicador_50_1 : 1) * ruido;
  const v = Math.round(Math.min(bruto, (socios ? AG.tecto_receita_50_1 : AG.tecto_receita) * receita));
  if (!(v > 0)) return 0;
  s.lancar(c, 'outras', v, 'campanha de angariação junto dos adeptos');
  e.eventos.push({ dia, clube: c, tipo: 'divida', texto: `Campanha de angariação junto dos adeptos${socios ? ' (clube dos sócios)' : ''}: ${(v / 1e6).toFixed(2).replace('.', ',')} M€` });
  return v;
}

/**
 * Pedido de verba extra ao accionista de referência (um por época): dá até à capacidade restante dele (dentro do limite
 * de 25 % da receita), se o clube não estiver em crise ou se ele for ambicioso. A verba entra na caixa e no orçamento.
 */
export function pedirVerba(e: Economia, c: number, valor: number, destino: 'transferencias' | 'salarios' | 'infra', epoca: number, dia: number): { dado: number; texto: string } {
  const s = e.clubes, d = e.donos[c];
  if (!(valor > 0)) return { dado: 0, texto: 'valor inválido' };
  if (e.verbaPedida.get(c) === epoca) return { dado: 0, texto: 'já pediste uma verba extra nesta época' };
  if (!d) return { dado: 0, texto: 'o clube não tem accionista de referência' };
  e.verbaPedida.set(c, epoca);
  const res = (dado: number, texto: string) => { e.verbaTexto.set(c, texto); return { dado, texto }; };
  if (e.calcularSaude(c) >= 2 && d.atributos.ambicao < DR.verba_ambicao_crise) return res(0, `${d.nome} recusa: com o clube em crise não põe mais dinheiro`);
  const dado = Math.min(valor, capacidadeRestante(e, c));
  if (dado <= 0) return res(0, `${d.nome} recusa: já chegou ao limite desta época`);
  s.mover(c, dado, 'capital', `verba extra do accionista (${destino})`);
  s.injeccoes[c] += dado;
  if (destino === 'transferencias') s.orcTransferencias[c] += dado; else if (destino === 'salarios') s.orcSalarios[c] += dado; else s.orcInfra[c] += dado;
  e.eventos.push({ dia, clube: c, tipo: 'capital_dono', texto: `verba extra de ${M(dado)} para ${destino}`, valor: dado });
  return res(dado, dado < valor ? `${d.nome} dá ${M(dado)} de ${M(valor)} pedidos (limite desta época)` : `${d.nome} aprova ${M(dado)}`);
}

