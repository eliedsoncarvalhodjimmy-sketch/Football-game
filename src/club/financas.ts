// Dívida, administração, fair play financeiro, donos e venda de clubes (Prompt 3, Bloco B).
// Funções chamadas pelo motor económico: mensal (financiamento, amortização, insolvência),
// fecho de época (amortização bancária, sanções, objectivo do dono, venda, eventos raros) e abertura (objectivo, injecção, pontos).
import { Rng } from '../core/rng.ts';
import { DIVIDA as DV, ADMINISTRACAO as AD, RECUPERACAO as RJ, PONTOS_CAIXA as PC, FAIR_PLAY_AVISO as FPA, INJECCAO_MAXIMA, INJECCAO_MASSA, DIVIDA_INICIAL as DI } from '../config/divida.ts';
import { liquidar, penalizacaoLiquidacao } from '../economia/liquidacao.ts';
import { DEF_CREDOR, GERACAO_DIVIDA, ATRASOS as ATR } from '../config/dividas.ts';
import { DONOS as DN, VENDA as VD, EVENTOS_RAROS as ER } from '../config/donos.ts';
import { CONTRATOS as K } from '../config/economia.ts';
import { PARAMETROS } from '../config/arquetipos.ts';
import { INFRA, TIPOS_INFRA } from '../config/infraestruturas.ts';
import { N_INFRA, type BalancoEpoca } from './store.ts';
import { factorCustoInfra } from './controlador.ts';
import { indiceRiqueza } from '../economia/contratos.ts';
import { gerarDono, fortuna, capacidadeAnual, politicaDivida, objectivo, cumpriu, sortearTipo, type Dono } from '../donos/dono.ts';
import type { Economia } from '../economia/motorEconomico.ts';
import { FAIR_PLAY_CFG, sancaoFairPlay, squadCostRatio, datasSolvencia } from '../economia/fairPlay.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { RegistoEpoca } from '../engine/history.ts';

export type TipoEvento = 'capital_dono' | 'emprestimo_dono' | 'emprestimo_banco' | 'amortizacao' | 'administracao' | 'saida_administracao' | 'recuperacao_judicial' | 'aviso' | 'aviso_ffp' | 'limite_divida' | 'fim_proibicao' | 'venda' | 'evento_raro' | 'injeccao_anual' | 'pontos' | 'treinador_contratado' | 'treinador_despedido' | 'treinador_sai' | 'treinador_demite' | 'arquetipo' | 'crise' | 'conflito' | 'staff' | 'tv' | 'divida' | 'atraso' | 'direccao' | 'desvio' | 'fair_play' | 'solvencia';

export interface EventoClube {
  dia: number;
  clube: number;
  tipo: TipoEvento;
  texto: string;
  valor?: number;
}

const despesaMensal = (e: Economia, c: number) => Math.max(1, e.despesaAnual(c) / 12);

function evento(e: Economia, ev: EventoClube) {
  e.eventos.push(ev);
}

/** Dinheiro que o dono ainda pode pôr nesta época: a capacidade dele, até 25% da receita (capital; empréstimos à parte). */
export function capacidadeRestante(e: Economia, c: number, capital = true): number {
  const d = e.donos[c];
  if (!d) return 0;
  // Bloco 6: dono com prestações em atraso corta nas injecções desta época.
  const cap = capacidadeAnual(d) * (e.donoRetrai.get(c) === Math.floor((e.diaActual || 0) / 365) ? ATR.dono_injeccoes : 1);
  // Bloco 4: por rácio — além dos 25 % da receita, o dono pode cobrir a massa salarial acima de massa_alvo × receita.
  const rec = Math.max(1, e.clubes.receitaPrevista[c]);
  const tecto = Math.max(INJECCAO_MAXIMA, e.clubes.folha[c] / rec - INJECCAO_MASSA.massa_alvo) * rec;
  return Math.max(0, (capital ? Math.min(cap, tecto) : cap) - e.clubes.injeccoes[c]);
}

/** Dívida efectiva ÷ receita: banco + dono + parcelas + caixa negativa (salários e fornecedores em atraso). */
export function racioDivida(e: Economia, c: number): number {
  const s = e.clubes;
  return (s.divida(c) + Math.max(0, -s.caixa[c])) / Math.max(1, s.receitaPrevista[c]);
}

/** Folga herdada (Bloco 4): rácio inicial acima da referência, a descer até zero em DI.folga_anos. */
export function folgaDivida(e: Economia, c: number, dia: number): number {
  const r0 = e.racioInicial[c] ?? 0;
  if (r0 <= DI.folga_referencia) return 0;
  const passou = Math.max(0, dia - e.diaInicial) / (365 * DI.folga_anos);
  return (r0 - DI.folga_referencia) * Math.max(0, 1 - passou);
}

/** Rácio das sanções (aviso, limite, recuperação judicial, administração): o rácio da dívida menos a folga herdada. */
export function racioSancoes(e: Economia, c: number, dia: number): number {
  return racioDivida(e, c) - folgaDivida(e, c, dia);
}

/** Meses de salários em atraso: a caixa abaixo do descoberto tolerado ÷ salários mensais (DESCOBERTO, DECISIONS 263). */
export function mesesAtraso(e: Economia, c: number): number {
  const s = e.clubes;
  const falta = -s.caixa[c] - s.descoberto(c);
  return falta <= 0 ? 0 : falta / Math.max(1, s.folha[c] / 12);
}

/** Dia em que fecha a próxima janela de transferências da liga do clube (ou a actual, se estiver aberta). */
export function fimProximaJanela(e: Economia, c: number, dia: number): number {
  const l = e.w.liga[c];
  const janelas = l >= 0 ? e.w.ligas[l].regras.janelas_transferencias : [];
  if (!janelas?.length) return dia + 120;
  const ano = new Date(dia * 864e5).getUTCFullYear();
  let melhor = Infinity;
  for (const jn of janelas) for (const a of [ano - 1, ano, ano + 1]) {
    const [m, d] = jn.fecha.split('-').map(Number);
    const [ma, da] = jn.abre.split('-').map(Number);
    const abre = Math.floor(Date.UTC(a, ma - 1, da) / 864e5);
    let fecha = Math.floor(Date.UTC(a, m - 1, d) / 864e5);
    if (fecha < abre) fecha = Math.floor(Date.UTC(a + 1, m - 1, d) / 864e5);
    if (fecha > dia && fecha < melhor) melhor = fecha;
  }
  return melhor === Infinity ? dia + 120 : melhor;
}

// ---------------------------------------------------------------- mensal

/** Tecto de dívida bancária do clube (fracção da receita × receita), pela política do dono e pelo arquétipo. */
function tectoBanco(e: Economia, c: number): number {
  const d = e.donos[c];
  const arqDiv = e.ia.arquetipo[c] ? PARAMETROS[e.ia.arquetipo[c]].divida : 0;
  // Prompt 16: o presidente soma (ou tira) tolerância à dívida.
  return Math.min(DV.limite_banco, (d ? politicaDivida(d) : DV.limite_banco) + arqDiv + e.direccao.efeito(c).divida) * Math.max(1, e.clubes.receitaPrevista[c]);
}

/** Dinheiro de fora que o clube ainda consegue (Prompt 6, fecho): o que o dono pode injectar este ano (capital, pelo
 *  perfil) mais a folga até ao tecto de dívida bancária. Em crise o banco já não empresta. */
export function folgaFinanciamento(e: Economia, c: number): number {
  const s = e.clubes;
  if (s.administracaoAte[c]) return 0;
  const banco = e.calcularSaude(c) >= 2 ? 0 : Math.max(0, tectoBanco(e, c) - s.divida(c));
  return capacidadeRestante(e, c) + banco;
}

/** Falta de caixa: o clube pede dinheiro pela ordem do controlador (dono, empréstimo do dono, banco). Também chamada logo
 *  depois de uma compra, para que o pagamento não deixe a caixa negativa até ao fecho do mês. */
export function cobrirFalta(e: Economia, c: number, dia: number, rng: Rng) {
  const w = e.w, s = e.clubes;
  const reserva = DV.reserva_meses * despesaMensal(e, c);
  if (!(s.caixa[c] < reserva && !s.administracaoAte[c])) return false;
  {
    for (const via of e.controlador(c).financiamento(w, e, c, reserva - s.caixa[c])) {
      const defice = reserva - s.caixa[c];
      if (defice <= 0) break;
      const d = e.donos[c];
      if (via === 'capital_dono' && d) {
        const p = Math.max(DN.socorro_minimo, (d.atributos.lealdade + d.atributos.riqueza) / 40);
        const v = Math.min(defice, capacidadeRestante(e, c));
        if (v > 0 && rng.chance(p)) { s.mover(c, v, 'capital', 'injecção de capital do dono'); s.injeccoes[c] += v; evento(e, { dia, clube: c, tipo: 'capital_dono', texto: 'o dono injecta capital', valor: v }); }
      } else if (via === 'emprestimo_dono' && d && d.atributos.lealdade >= 12) {
        const v = Math.min(defice, capacidadeRestante(e, c, false));
        if (v > 0) { s.mover(c, v, 'emprestimos', 'empréstimo do dono'); e.dividas.emprestar(s, c, 'dono', v, dia, GERACAO_DIVIDA.dono_juro); evento(e, { dia, clube: c, tipo: 'emprestimo_dono', texto: 'empréstimo do dono', valor: v }); }
      } else if (via === 'banco') {
        const tecto = tectoBanco(e, c);
        const div = s.divida(c);
        const saude = e.calcularSaude(c);
        if (saude === 2 && div > tecto / 2) continue;
        const v = Math.min(defice, tecto - div);
        if (v > 0) {
          s.mover(c, v, 'emprestimos', 'empréstimo bancário');
          // Juro mensal pela saúde (saudável, apertado, crise) dentro do intervalo do banco.
          const [j0, j1] = DEF_CREDOR.banco.juro, j = j0 + ((j1 - j0) * Math.min(2, saude)) / 2;
          e.dividas.emprestar(s, c, 'banco', v, dia, j);
          evento(e, { dia, clube: c, tipo: 'emprestimo_banco', texto: `empréstimo bancário a ${(100 * j).toFixed(2).replace('.', ',')}%/mês`, valor: v });
        }
      }
    }
  }
  return true;
}

export function gerirMes(e: Economia, c: number, dia: number) {
  const w = e.w, s = e.clubes;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const rng = Rng.de(w.semente, 'financas-mes', w.clubes[c].id, dia);
  e.dividas.reconciliar(s, c, dia);
  // 1. Falta de caixa: o clube pede dinheiro pela ordem do controlador.
  if (cobrirFalta(e, c, dia, rng)) { /* financiado */ }
  else if (s.dividaBanco[c] > 0 && s.caixa[c] > DV.amortizar_acima_meses * despesaMensal(e, c) && e.controlador(c).tipo === 'ia') {
    // Bloco 6: a IA liquida com as regras do utilizador (liquidacao.ts: penalização do banco), a dívida mais cara primeiro.
    // O clube do utilizador só liquida por ordem dele ou do director, dentro do mandato (Bloco 4).
    let v = Math.min(s.dividaBanco[c], DV.amortizar_fraccao * (s.caixa[c] - DV.amortizar_acima_meses * despesaMensal(e, c)));
    let pago = 0;
    for (const k of e.dividas.de(c).filter((x) => x.credor === 'banco').sort((a, b) => b.juro - a.juro)) {
      if (v < 1) break;
      const x = Math.min(k.capital, v / (1 + penalizacaoLiquidacao(k, 1)));
      if (!liquidar(e, c, { contrato: k.id, valor: x, modo: x >= k.capital - 1 ? 'total' : 'prestacao', fonte: 'caixa' }, dia, 'ia')) { pago += x; v -= x * (1 + penalizacaoLiquidacao(k, 1)); }
    }
    if (pago) evento(e, { dia, clube: c, tipo: 'amortizacao', texto: 'amortiza dívida bancária', valor: pago });
  }
  const r = racioSancoes(e, c, dia);
  // 2. Administração (dívida > 3,5×) e saída quando regulariza.
  if (s.administracaoAte[c]) {
    if (r <= AD.regularizado && !s.emFaltaCaixa(c)) {
      s.administracaoAte[c] = 0;
      s.proibidoAte[c] = dia;
      s.saude[c] = e.calcularSaude(c);
      evento(e, { dia, clube: c, tipo: 'saida_administracao', texto: 'situação regularizada: sai de administração e acaba a proibição de contratar' });
    } else s.proibidoAte[c] = Math.max(s.proibidoAte[c], dia + 31);
  } else if (r > AD.divida) { entrarAdministracao(e, c, dia); return; }
  // 3. Recuperação judicial (dívida > 2,5×), a pedido do dono.
  else if (r > RJ.divida && (!s.rjUltimo[c] || dia - s.rjUltimo[c] > RJ.intervalo_anos * 365) && e.controlador(c).pedirRecuperacao(w, e, c)) recuperacaoJudicial(e, c, dia);
  // 4. Limite de dívida (> 1,5×): proibição de contratar até voltar a 1× (a multa é anual, no fecho de época).
  if (r > DV.limite_sancao && !s.banDivida[c]) {
    s.banDivida[c] = 1;
    evento(e, { dia, clube: c, tipo: 'limite_divida', texto: `dívida de ${racioDivida(e, c).toFixed(2)}× a receita: proibição de contratar até voltar a ${DV.saida_proibicao}×` });
  } else if (s.banDivida[c] && r <= DV.saida_proibicao) {
    s.banDivida[c] = 0;
    evento(e, { dia, clube: c, tipo: 'fim_proibicao', texto: 'dívida de volta a 1× a receita: acaba a proibição de contratar' });
  }
  if (s.banDivida[c]) s.proibidoAte[c] = Math.max(s.proibidoAte[c], dia + 31);
  // 5. Avisos: dívida ≥ 1,2× (uma vez por subida), caixa negativa, salários em atraso.
  if (r >= DV.aviso && !s.avisoDivida[c]) { s.avisoDivida[c] = 1; evento(e, { dia, clube: c, tipo: 'aviso', texto: `aviso: dívida de ${racioDivida(e, c).toFixed(2)}× a receita` }); }
  else if (r < DV.aviso) s.avisoDivida[c] = 0;
  // 6. Perda de pontos: caixa < −15% da receita ou mais de 2 meses de salários em atraso (um aviso por mês; 2.º −3, 3.º −9, em 12 meses).
  if (s.caixa[c] < -PC.caixa_negativa * receita || mesesAtraso(e, c) > PC.atraso_meses) {
    if (s.avisoUltimo[c] && dia - s.avisoUltimo[c] < PC.intervalo_dias) return;
    s.avisoUltimo[c] = dia;
    if (!s.avisosN[c] || dia - s.avisosDesde[c] > PC.janela_dias) { s.avisosN[c] = 0; s.avisosDesde[c] = dia; }
    const n = Math.min(PC.pontos.length, s.avisosN[c] + 1);
    s.avisosN[c] = n;
    const pts = PC.pontos[n - 1] ?? 0;
    const motivo = s.caixa[c] < -PC.caixa_negativa * receita ? `caixa de ${(s.caixa[c] / 1e6).toFixed(1).replace('.', ',')} M€` : `${mesesAtraso(e, c).toFixed(1)} meses de salários em atraso`;
    evento(e, { dia, clube: c, tipo: 'aviso', texto: `${n}.º aviso (${motivo})${pts ? `: −${pts} pontos` : ''}` });
    if (pts) e.penalizar(c, pts, 'caixa/salários em atraso', dia);
  }
}

/** Recuperação judicial: −6 pontos, proibição de contratar durante a próxima janela, dívida bancária renegociada (juro e prazo). */
export function recuperacaoJudicial(e: Economia, c: number, dia: number) {
  const s = e.clubes;
  s.rjUltimo[c] = dia;
  e.penalizar(c, RJ.pontos, 'recuperação judicial', dia);
  const fim = fimProximaJanela(e, c, dia);
  s.proibidoAte[c] = Math.max(s.proibidoAte[c], fim);
  e.dividas.reconciliar(s, c, dia);
  e.dividas.impor(s, c, 'banco', RJ.juro / 12, RJ.prazo_anos * 12, dia);
  s.juroBanco[c] = RJ.juro;
  s.prazoBanco[c] = RJ.prazo_anos;
  evento(e, { dia, clube: c, tipo: 'recuperacao_judicial', texto: `recuperação judicial: −${RJ.pontos} pontos, proibição de contratar até ${new Date(fim * 864e5).toISOString().slice(0, 10)}, dívida renegociada (${100 * RJ.juro}%, ${RJ.prazo_anos} anos)`, valor: s.divida(c) });
}

export function entrarAdministracao(e: Economia, c: number, dia: number) {
  const w = e.w, s = e.clubes, st = w.jogadores;
  const receita = Math.max(1, s.receitaPrevista[c]);
  s.administracaoAte[c] = dia;
  s.proibidoAte[c] = Math.max(s.proibidoAte[c], dia + 31);
  s.saude[c] = 3;
  e.penalizar(c, AD.pontos, 'administração', dia);
  // Venda forçada (até ao mercado do Prompt 4: saída para a lista de livres) dos salários mais altos, sem tocar nos melhores.
  let saidas = 0;
  if (st) {
    const todos = w.plantel[c].filter((j) => st.clube[j] === c);
    const melhores = new Set([...todos].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, AD.protegidos));
    let folha = todos.reduce((x, j) => x + st.salario[j], 0);
    const plantel = todos.filter((j) => !melhores.has(j)).sort((a, b) => st.salario[b] - st.salario[a]);
    let n = todos.length;
    for (const j of (w.mercado ? todos.sort((a, b) => st.salario[b] - st.salario[a]) : plantel)) {
      if (folha <= AD.massa_alvo * receita || n <= K.plantel_minimo) break;
      folha -= st.salario[j];
      // Com mercado (Prompt 4): venda forçada a preço de crise; sem mercado, saída para os livres.
      if (w.mercado) { w.mercado.contratos.listado[j] = 3; n--; saidas++; continue; }
      st.clube[j] = -3; st.salario[j] = 0; e.livres.push(j); n--; saidas++;
    }
    if (w.mercado) folha = todos.reduce((x, j) => x + st.salario[j], 0);
    w.plantel[c] = w.plantel[c].filter((j) => st.clube[j] === c);
    s.folha[c] = folha;
  }
  const antes = s.divida(c) + Math.max(0, -s.caixa[c]);
  e.dividas.reconciliar(s, c, dia);
  e.dividas.reduzir(c, 'banco', AD.perdao);
  e.dividas.reduzir(c, 'clubes', AD.perdao);
  e.dividas.reduzir(c, 'dono', 1);
  e.dividas.sincronizar(s, c);
  s.dividaParcelas[c] *= 1 - AD.perdao;
  s.mover(c, AD.caixa_nova * receita - s.caixa[c], 'ajustes', 'administração: caixa reposta');
  const d = e.donos[c];
  const texto = `entra em administração: −${AD.pontos} pontos, proibição de contratar até regularizar, ${saidas} jogadores ${w.mercado ? 'postos à venda' : 'saem'}, dívida de ${(antes / 1e6).toFixed(1)} para ${(s.divida(c) / 1e6).toFixed(1).replace('.', ',')} M€`;
  evento(e, { dia, clube: c, tipo: 'administracao', texto, valor: antes - s.divida(c) });
  // Perda do controlo do clube: novo dono por valor baixo (nos clubes de sócios, uma comissão administrativa até regularizar).
  if (d && d.tipo !== 'adeptos') trocarDono(e, c, dia, 'administração', AD.preco * receita, Rng.de(w.semente, 'administracao', w.clubes[c].id, dia));
  else if (d) evento(e, { dia, clube: c, tipo: 'evento_raro', texto: 'os sócios perdem o controlo: comissão administrativa até regularizar' });
}

// ---------------------------------------------------------------- fecho de época

export function fecharEpocaFinancas(e: Economia, t: Temporada, reg: RegistoEpoca) {
  const w = e.w, s = e.clubes;
  const dia = t.base + 51 * 7;
  const posicao = new Map<number, [string, number, number]>();
  for (const [id, tab] of Object.entries(reg.tabelas)) tab.forEach((l, i) => posicao.set(l.clube, [id, i + 1, tab.length]));
  const subidos = new Set(reg.movimentos.filter((m) => m.via !== 'exterior' && e.nivelLiga(m.para) < e.nivelLiga(m.de)).map((m) => m.clube));
  for (const [c, [id, pos, n]] of posicao) {
    if (c >= s.n) continue;
    const rng = Rng.de(w.semente, 'financas-ano', w.clubes[c].id, t.ano);
    const b = s.balancos[c].at(-1);
    const receita = Math.max(1, b?.receita ?? s.receitaPrevista[c]);
    // (O capital da dívida paga-se nas prestações mensais dos contratos: src/economia/dividas.ts.)
    // Fair play salarial: a massa acima do balizador da liga (ou perto dele) dá aviso.
    // Prompt 20, Bloco 6: Squad Cost Ratio (salários + amortizações + agentes ÷ receita + lucro de jogadores) ≤ 80%.
    if (b) fairPlayEpoca(e, c, b, dia, t.ano, id);
    // Limite de dívida: multa anual de 2% da receita enquanto durar a proibição.
    if (s.banDivida[c]) {
      s.lancar(c, 'multas', DV.multa_limite * receita);
      evento(e, { dia, clube: c, tipo: 'limite_divida', texto: `multa anual do limite de dívida (${(100 * DV.multa_limite).toFixed(0).replace('.', ',')}% da receita)`, valor: DV.multa_limite * receita });
    }
    // Dono: objectivo, venda, eventos raros.
    const d = e.donos[c];
    if (!d) continue;
    const ok = cumpriu(e.objectivos[c] ?? 'manutenção', pos, n, e.nivelLiga(id), subidos.has(c));
    s.objectivoFalhado[c] = ok ? 0 : Math.min(255, s.objectivoFalhado[c] + 1);
    if (d.idade) d.idade++;
    avaliarVenda(e, c, dia, rng);
  }
}

/** Squad Cost Ratio do clube na época fechada (Bloco 6.3). */
export function squadCostClube(e: Economia, c: number, b: BalancoEpoca, dia: number): { ratio: number; salarios: number; amortizacoes: number; agentes: number; receita: number; lucro: number } {
  const S = FAIR_PLAY_CFG.sancoes;
  const amortizacoes = Math.max(0, (e.w.mercado?.custoPlantel(c, dia) ?? 0) - e.clubes.folha[c]);
  const salarios = b.despesas.salarios ?? 0;
  const agentes = b.despesas.agentes ?? 0;
  const receita = Math.max(1, b.receita - (b.receitas.transferencias ?? 0));
  const lucro = S.lucro_fraccao_vendas * (b.receitas.transferencias ?? 0);
  return { ratio: squadCostRatio({ salarios, amortizacoes, agentes, receita, lucroJogadores: lucro }), salarios, amortizacoes, agentes, receita, lucro };
}

function fairPlayEpoca(e: Economia, c: number, b: BalancoEpoca, dia: number, ano: number, id: string) {
  const s = e.clubes, S = FAIR_PLAY_CFG.sancoes;
  const limite = e.limiteFairPlay(c);
  const x = squadCostClube(e, c, b, dia);
  if (x.ratio <= limite) {
    if (x.ratio > limite - FPA.perto) evento(e, { dia, clube: c, tipo: 'aviso_ffp', texto: `${id}: aviso do fair play (custo do plantel ${Math.round(100 * x.ratio)}% da receita, limite ${Math.round(100 * limite)}%)` });
    return;
  }
  const anteriores = (e.infraccoesFFP.get(c) ?? []).filter((a) => ano - a < S.janela_anos);
  const sc = sancaoFairPlay(x.ratio, limite, x.receita, anteriores.length, e.w.clubes[c].pais)!;
  e.infraccoesFFP.set(c, [...anteriores, ano]);
  s.ffpSeguidas[c] = Math.min(255, s.ffpSeguidas[c] + 1);
  if (sc.multa > 0) s.lancar(c, 'multas', sc.multa, 'multa do fair play');
  if (sc.listaUEFA) e.listaUEFA.set(c, sc.listaUEFA); else e.listaUEFA.delete(c);
  if (sc.restricaoMercado) e.restricaoMercado.set(c, ano + 1);
  if (sc.pontos) e.penalizar(c, sc.pontos, 'fair play', dia);
  evento(e, { dia, clube: c, tipo: 'fair_play', texto: `${id}: ${sc.texto}`, valor: sc.multa });
}

/**
 * Solvência (Bloco 6.1/6.3): nas datas de verificação (15/7, 15/10, 15/1), dívidas em atraso a credores geram a mesma
 * escala de sanções (multa); no mês anterior o director financeiro avisa. Chamado no fim de cada mês.
 */
export function solvenciaMes(e: Economia, c: number, dia: number) {
  if (!FAIR_PLAY_CFG.GLOBAL.solvencia) return;
  const mes = new Date(dia * 86400000).getUTCMonth();
  const datas = datasSolvencia();
  const atraso = e.dividas.soma(c, (k) => k.atrasos > 0) > 0;
  if (!atraso) return;
  const S = FAIR_PLAY_CFG.sancoes, s = e.clubes;
  // Fim do mês anterior à verificação: aviso. Fim do mês da verificação (depois do dia 15): sanção.
  const d = datas.find(([m]) => (m + 11) % 12 === mes);
  if (d) evento(e, { dia, clube: c, tipo: 'aviso_ffp', texto: `solvência: há prestações em atraso; a verificação é a ${d[1]}/${d[0] + 1}. Regularize antes dessa data.` });
  if (!datas.some(([m]) => m === mes)) return;
  const ano = Math.floor(dia / 365.25) + 1970;
  const anteriores = (e.infraccoesFFP.get(c) ?? []).filter((a) => ano - a < S.janela_anos);
  const esc = S.escala_infraccao[Math.min(anteriores.length + 1, S.escala_infraccao.length) - 1];
  const multa = Math.round(S.multa_solvencia_receita * esc * Math.max(1, s.receitaPrevista[c]));
  e.infraccoesFFP.set(c, [...anteriores, ano]);
  s.lancar(c, 'multas', multa, 'multa de solvência');
  evento(e, { dia, clube: c, tipo: 'solvencia', texto: `solvência: dívidas em atraso na data de verificação (${anteriores.length + 1}.ª infracção); multa de ${(multa / 1e6).toFixed(1).replace('.', ',')} M€`, valor: multa });
}

/** Preço do clube = múltiplo × receita + instalações + caixa − dívida (mínimo: fracção da receita). */
export function precoClube(e: Economia, c: number): number {
  const s = e.clubes;
  const receita = Math.max(1, s.balancos[c].at(-1)?.receita ?? s.receitaPrevista[c]);
  const fc = factorCustoInfra(indiceRiqueza(e.w, c));
  let infra = 0;
  TIPOS_INFRA.forEach((tipo, k) => { const t = INFRA[tipo]; for (let n = 1; n < s.infra[c * N_INFRA + k]; n++) infra += 0.5 * fc * t.base * Math.pow(t.crescimento, n); });
  return Math.max(VD.minimo_receita * receita, VD.multiplo_receita * receita + infra + Math.max(0, s.caixa[c]) - s.divida(c));
}

function avaliarVenda(e: Economia, c: number, dia: number, rng: Rng) {
  const w = e.w, s = e.clubes, d = e.donos[c];
  if (!d || d.tipo === 'adeptos' || dia < d.luaDeMelAte || s.administracaoAte[c]) return;
  // Eventos raros.
  if (d.idade >= ER.retira_idade && rng.chance(ER.retira)) {
    if (d.tipo === 'familia') {
      const h = gerarDono(w, c, rng, dia, 'familia');
      h.nome = `${d.nome.split(' ').slice(-1)[0]} (herdeiros)`;
      h.idade = rng.int(35, 55);
      e.donos[c] = h;
      evento(e, { dia, clube: c, tipo: 'evento_raro', texto: `o dono retira-se; os herdeiros ficam com o clube` });
      return;
    }
    trocarDono(e, c, dia, 'o dono retira-se', precoClube(e, c), rng);
    return;
  }
  if (rng.chance(ER.escandalo)) { trocarDono(e, c, dia, 'escândalo: venda forçada', 0.7 * precoClube(e, c), rng); return; }
  if (rng.chance(ER.perda_riqueza)) {
    d.atributos.riqueza = Math.max(1, d.atributos.riqueza - rng.int(3, 6));
    evento(e, { dia, clube: c, tipo: 'evento_raro', texto: 'o grupo do dono perde riqueza' });
  }
  if (w.reputacao[c] >= ER.magnata_reputacao_min && rng.chance(ER.magnata)) { trocarDono(e, c, dia, 'compra por um magnata', 1.3 * precoClube(e, c), rng, rng.chance(0.5) ? 'estado' : 'bilionario'); return; }
  // Venda por maus resultados, dívida ou perda de riqueza.
  const hist = s.historicoReputacao(c);
  const queda = hist.length >= 3 && hist[hist.length - 3] - hist[hist.length - 1] > VD.queda_reputacao;
  const maus = queda || s.objectivoFalhado[c] >= 2;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const pobre = fortuna(d) < 0.5 * Math.max(0, -s.resultadoUltimo(c));
  const zangado = e.donoRetrai.get(c) !== undefined && Math.floor(dia / 365) - e.donoRetrai.get(c)! <= 1;
  let p = (zangado ? ATR.dono_venda : 0) + VD.base + (maus ? VD.maus_resultados : 0) + (s.divida(c) > 1.2 * receita ? VD.divida : 0) + (pobre ? VD.perda_riqueza : 0);
  p = Math.min(VD.maximo, p * (1.5 - d.atributos.lealdade / 20));
  if (rng.chance(p)) trocarDono(e, c, dia, maus ? 'maus resultados' : s.divida(c) > 1.2 * receita ? 'dívida elevada' : 'venda', precoClube(e, c), rng);
}

/** Muda o dono: comprador gerado com fortuna suficiente, lua de mel, injecção, dívida, obras. */
export function trocarDono(e: Economia, c: number, dia: number, motivo: string, preco: number, rng: Rng, tipo?: Dono['tipo']) {
  const w = e.w, s = e.clubes;
  const antigo = e.donos[c];
  let novo = gerarDono(w, c, rng, dia, tipo ?? sortearTipo(w.clubes[c].pais, w.reputacao[c], rng, true));
  for (let k = 0; k < 5 && antigo && novo.nome === antigo.nome; k++) novo = gerarDono(w, c, rng, dia, novo.tipo);
  for (let k = 0; k < 6 && fortuna(novo) < VD.fortuna_preco * preco; k++) novo.atributos.riqueza = Math.min(20, novo.atributos.riqueza + 1);
  novo.luaDeMelAte = dia + VD.lua_de_mel_meses * 30;
  e.donos[c] = novo;
  const receita = Math.max(1, s.receitaPrevista[c]);
  const inj = Math.min(capacidadeRestante(e, c), (VD.injeccao_inicial * receita * novo.atributos.ambicao) / 20);
  s.mover(c, inj, 'capital', 'injecção do novo dono');
  s.injeccoes[c] += inj;
  let pago = 0;
  e.dividas.reconciliar(s, c, dia);
  if (novo.atributos.risco < 10 || fortuna(novo) > 20 * receita) pago = e.dividas.amortizarCredor(s, c, 'banco', VD.paga_divida * s.dividaBanco[c]);
  e.dividas.reduzir(c, 'dono', 1);
  e.dividas.sincronizar(s, c);
  s.orcInfra[c] *= 1 + novo.atributos.ambicao / 20;
  s.objectivoFalhado[c] = 0;
  if (e.w.motor && e.w.jogadores) e.ia.donoNovo(c, dia, rng);
  e.direccao.donoNovo(c, dia, rng);
  evento(e, { dia, clube: c, tipo: 'venda', texto: `vendido (${motivo}) por ${(preco / 1e6).toFixed(1).replace('.', ',')} M€: ${antigo ? `${antigo.nome} → ` : ''}${novo.nome} (${novo.tipo}); injecção ${(inj / 1e6).toFixed(1).replace('.', ',')} M€${pago ? `, paga ${(pago / 1e6).toFixed(1).replace('.', ',')} M€ de dívida` : ''}`, valor: preco });
}

// ---------------------------------------------------------------- abertura de época

export function abrirEpocaFinancas(e: Economia, t: Temporada) {
  const w = e.w, s = e.clubes;
  for (const p of t.pacotes) for (const li of p.ligas) for (const c of w.ligas[li].clubes) {
    if (!e.donos[c]) e.donos[c] = gerarDono(w, c, Rng.de(w.semente, 'dono', w.clubes[c].id), t.base);
    const d = e.donos[c];
    e.direccao.garantirClube(c, t.base);
    s.injeccoes[c] = 0;
    // Prompt 16: o presidente puxa o objectivo para cima (ambicioso, mediático) ou para baixo (prudente).
    e.objectivos[c] = objectivo(w, c, d, e.direccao.efeito(c).objectivo);
    // Injecção anual de um dono ambicioso.
    if (d.atributos.ambicao > DN.injeccao_limiar_ambicao && !s.administracaoAte[c]) {
      const v = Math.min(capacidadeRestante(e, c), ((d.atributos.ambicao - DN.injeccao_limiar_ambicao) / 10) * DN.injeccao_fraccao_receita * s.receitaPrevista[c]);
      if (v > 0) { s.mover(c, v, 'capital', 'injecção anual do dono'); s.injeccoes[c] += v; evento(e, { dia: t.base, clube: c, tipo: 'injeccao_anual', texto: `${d.nome} injecta capital (objectivo: ${e.objectivos[c]})`, valor: v }); }
    }
  }
  // Pontos deduzidos pendentes, na liga desta época.
  for (const [c, pts] of [...e.pontosPendentes]) {
    const l = w.liga[c];
    if (l < 0) { e.pontosPendentes.delete(c); continue; }
    const comp = t.ligas.get(w.ligas[l].regras.id);
    if (!comp) continue;
    if (comp.tabela.deduzir(c, pts)) evento(e, { dia: t.base, clube: c, tipo: 'pontos', texto: `começa a época com −${pts} pontos`, valor: pts });
    e.pontosPendentes.delete(c);
  }
}
