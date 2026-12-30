// Projecções do ecrã de Finanças (Prompt 12, Bloco 5): saldo mês a mês (12 meses) e por época (3 épocas), com cenários
// (vender um jogador, subir os bilhetes, falhar a Europa, renegociar como o director aconselha). As prestações saem dos
// contratos reais (juros e capital, pagamentos finais incluídos). Também o painel da Direcção: directiva de vendas e
// pedido de verba extra ao accionista de referência.
import { BILHETES } from '../config/bilhetesEpoca.ts';
import { F, N_F } from './adeptos22.ts';
import { adeptosActivos } from './adeptos.ts';
import { CUSTOS_CLUBE, DESPESAS as DP } from '../config/economia.ts';
import { ECRA_FINANCAS as EF, DIRECCAO as DR, ANGARIACAO as AG, ACCOES_CRISE as AC, ATRASOS as ATR } from '../config/dividas.ts';
import { Rng } from '../core/rng.ts';
import { PARAMETROS } from '../config/arquetipos.ts';
import type { ContratoDivida } from './dividas.ts';
import { aconselhar } from './director.ts';
import { valorMercado } from '../mercado/valor.ts';
import { capacidadeRestante, precoClube, trocarDono } from '../club/financas.ts';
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

/** Mês da projecção (1–12) em que cai a venda de 15 de Julho. */
function mesDaVenda(dia: number): number {
  const a = new Date(dia * 864e5).getUTCFullYear(), [mm, dd] = BILHETES.datas.resultado, d = (y: number) => Date.UTC(y, mm - 1, dd) / 864e5;
  const q = d(a) > dia ? d(a) : d(a + 1);
  return Math.min(12, Math.floor((q - dia) / (365 / 12)) + 1);
}

export function projectar(e: Economia, c: number, dia: number, cen: Cenarios = {}): Projeccao {
  const s = e.clubes;
  // Custos operacionais + outros salários (CUSTOS_CLUBE) e, em média, viagens, bónus, multas e imposto sobre o lucro.
  const imposto = (DP.outros_por_pais[e.w.clubes[c].pais] ?? DP.outros_padrao) * (1 + CUSTOS_CLUBE.operacionais * (e.porteOperacional(c) - 1));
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
  // Prompt 35: bilhetes de época e quotas entram de uma vez a 15 de Julho (gravações de antes: ao mês até lá).
  const x = s.p22, o = c * N_F, lote = Math.min(receitaAno, x[o + F.LA] * x[o + F.P_LA] + x[o + F.SOC] * x[o + F.QUOTA]) * (1 - imposto), mLote = mesDaVenda(dia);
  const receitaMes = (receitaAno * (1 - imposto) - lote) / 12, despesaMes = despesaAno / 12;
  const meses: MesProjectado[] = [];
  const epocas: Projeccao['epocas'] = [];
  let acR = 0, acD = 0, acP = 0;
  for (let m = 1; m <= 36; m++) {
    const p = pagarMes(ks);
    const rm = receitaMes + (m % 12 === mLote % 12 ? lote : 0);
    caixa += rm - despesaMes - p;
    acR += rm; acD += despesaMes; acP += p;
    if (m <= 12) meses.push({ mes: m, receita: Math.round(rm), despesa: Math.round(despesaMes), prestacoes: Math.round(p), saldo: Math.round(caixa) });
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


/** Caso extremo: caixa muito negativa ou prestações já em sanções. */
export function crisExtrema(e: Economia, c: number): boolean {
  const s = e.clubes;
  const receita = Math.max(1, s.receitaPrevista[c]);
  return s.caixa[c] < AG.extremo_caixa_receita * receita || e.dividas.de(c).some((k) => (k.emAtraso ?? 0) >= ATR.sancao_meses);
}

/**
 * Campanha de angariação de fundos junto dos adeptos. Participam 30–50 % dos adeptos (pela fidelidade); cada um dá em
 * geral 20–35 €, até 100 €; nos clubes dos adeptos (50+1) muito mais. `ordem` 2 = segunda campanha da época (menos adesão).
 */
export function angariar(e: Economia, c: number, dia: number, ordem = 1): number {
  const s = e.clubes, w = e.w;
  const rng = Rng.de(w.semente, 'angariacao', w.clubes[c].id, dia);
  const socios = e.donos[c]?.tipo === 'adeptos';
  const fid = Math.min(1, Math.max(0, (s.fidelidade[c] - 1) / 19));
  const part = Math.min(AG.participacao_max, Math.max(AG.participacao_min, AG.participacao_min + (AG.participacao_max - AG.participacao_min) * fid + AG.participacao_ruido * rng.normal(0, 1)));
  const euros = Math.min(AG.euros_max, Math.max(AG.euros_min, AG.euros_mediana * Math.exp(AG.euros_sigma * rng.normal(0, 1))) * (socios ? AG.multiplicador_50_1 : 1));
  const v = Math.round(Math.min(AG.tecto_receita * Math.max(0, s.receitaPrevista[c]), adeptosActivos(s.adeptos[c]) * 1000 * part * euros) * (ordem > 1 ? AG.segunda_factor : 1));
  const lista = e.angariacao.get(c) ?? [];
  lista.push(dia);
  e.angariacao.set(c, lista.filter((d) => dia - d < AG.intervalo_dias));
  if (!(v > 0)) return 0;
  s.lancar(c, 'outras', v, `${ordem > 1 ? '2.ª ' : ''}campanha de angariação junto dos adeptos`);
  e.eventos.push({ dia, clube: c, tipo: 'divida', texto: `${ordem > 1 ? '2.ª c' : 'C'}ampanha de angariação junto dos adeptos${socios ? ' (clube dos sócios)' : ''}: participam ${Math.round(part * 100)} % dos adeptos, ${Math.round(euros)} € cada em média — ${M(v)}` });
  return v;
}

/**
 * Venda de acções em crise (não 50+1): primeiro um aumento de capital com 20–49 % das acções (o dono fica); se não chega
 * ou se a crise volta a persistir, a venda da totalidade a um novo dono. Devolve o que entrou na caixa (ou o preço da venda).
 */
export function venderAccoes(e: Economia, c: number, dia: number): { tipo: 'parcial' | 'total'; valor: number } | null {
  const s = e.clubes, w = e.w, d = e.donos[c];
  if (!d || d.tipo === 'adeptos' || s.administracaoAte[c]) return null;
  const ult = e.accoesDia.get(c);
  if (ult !== undefined && dia - ult < AC.intervalo_dias) return null;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const preco = Math.max(1, precoClube(e, c));
  const vendida = e.accoesVendidas.get(c) ?? 0;
  const falta = AC.alvo_caixa_receita * receita - s.caixa[c];
  const f = Math.min(AC.parcial_max, Math.max(AC.parcial_min, falta / preco));
  e.accoesDia.set(c, dia);
  if (vendida === 0 && !(crisExtrema(e, c) && falta / preco > AC.parcial_max)) {
    const v = Math.round(f * preco);
    s.mover(c, v, 'capital', `aumento de capital: ${Math.round(f * 100)} % das acções`);
    e.accoesVendidas.set(c, f);
    e.eventos.push({ dia, clube: c, tipo: 'divida', texto: `A crise persiste: ${d.nome} vende ${Math.round(f * 100)} % das acções a um investidor (aumento de capital de ${M(v)})` });
    return { tipo: 'parcial', valor: v };
  }
  trocarDono(e, c, dia, 'venda das acções em crise', preco, Rng.de(w.semente, 'accoes-crise', w.clubes[c].id, dia));
  e.accoesVendidas.delete(c);
  return { tipo: 'total', valor: preco };
}

/**
 * Clube da IA em crise (ou com a caixa negativa): campanha de angariação (uma por época; a 2.ª só em casos extremos, 90
 * dias depois); se a crise persiste 90 dias depois da última campanha e não há outra possível, venda de acções (não 50+1).
 */
export function iaCriseFinanceira(e: Economia, c: number, dia: number, crise: boolean) {
  const dias = (e.angariacao.get(c) ?? []).filter((d) => dia - d < AG.intervalo_dias);
  if (!dias.length) { angariar(e, c, dia, 1); return; }
  const desde = dia - dias[dias.length - 1];
  if (desde < AG.segunda_espera_dias) return;
  if (dias.length === 1 && crisExtrema(e, c)) { angariar(e, c, dia, 2); return; }
  if (crise && desde >= AC.espera_dias) venderAccoes(e, c, dia);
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

