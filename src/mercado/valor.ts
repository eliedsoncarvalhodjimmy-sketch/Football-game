// Valor de mercado e preço pedido (Prompt 4, Bloco A). Todos os factores limitados e em config/valor.ts.
import { PRECO as P } from '../config/valor.ts';
import { arredondarValor, valorAlvo } from './valores.ts';
import { JUNIORES as J } from '../config/academia.ts';
import { IDOLO, EFEITO_DD } from '../config/direccao.ts';
import { POSICOES, type Posicao } from '../config/papeis.ts';
import { PLANO_PLANTEL } from '../config/negociacao.ts';
import { PRECO_PEDIDO as PP } from '../config/precoPedido.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';

const GRUPO: Record<string, string> = { GR: 'GR', DC: 'DEF', DD: 'DEF', DE: 'DEF', ALD: 'DEF', ALE: 'DEF', MDC: 'MED', MC: 'MED', MO: 'MED', ED: 'AVA', EE: 'AVA', PL: 'AVA' };
export const grupoPos = (pos: number) => GRUPO[POSICOES[pos]];
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Valor de mercado (€; Prompt 25): o valor guardado da última actualização trimestral (mercado/valores.ts); quem
 *  ainda não tem (jogador novo, mundo a nascer) vale o alvo do modelo. No Sub-18 fica limitado (18/12/2026). */
export function valorMercado(w: World, j: number, dia: number, inflacao = 1): number {
  const vm = w.mercado?.valores;
  const v = vm && j < vm.cap && vm.valor[j] > 0 ? vm.valor[j] : arredondarValor(valorAlvo(w, j, dia, inflacao));
  if (w.academia && w.academia.escalao[j] === 2) return Math.min(v, J.tecto_valor_sub18 * inflacao);
  return v;
}

export interface PrecoPedido {
  valor: number;
  preco: number;
  factores: Record<string, number>;
}

/** Preço pedido pelo vendedor a um comprador (factores limitados; razão preço/valor dentro da faixa). */
export function precoPedido(w: World, m: Mercado, j: number, comprador: number, dia: number, interessados = 1): PrecoPedido {
  const st = w.jogadores!, e = w.economia!;
  const vend = st.clube[j];
  const valor = valorMercado(w, j, dia, e.inflacao);
  const f: Record<string, number> = {};
  f.necessidade = P.necessidade[e.clubes.saude[vend]] ?? 1;
  if (m.contratos.listado[j] === 3) f.necessidade = Math.min(f.necessidade, P.necessidade[3]);
  // Excedente do plano à venda: mais barato, e ainda mais nas últimas semanas da janela (vender antes de rescindir).
  if (m.contratos.listado[j] === 1 && m.planos.excedente(vend, j)) {
    const D = PLANO_PLANTEL.excedente_desconto;
    const x = m.fimJanela(vend, dia) - dia <= D.semanas_finais * 7 ? D.final : D.normal;
    // Prompt 20: o DD negoceia o desconto (um bom vende menos ao desbarato; um fraco aceita mais desconto).
    const n = vend !== w.motor?.clubeUtilizador && e.direccao ? e.direccao.ddN(vend, 'negociacao') : 0;
    f.excedente = Math.min(1, 1 - (1 - x) * (1 - EFEITO_DD.excedente_desconto * n));
  }
  // m_contrato (Prompt 25): com menos de 12 meses de contrato o vendedor perde força (0,5 a acabar … 0,9 aos 12 meses).
  const C = PP.contrato, meses = (st.fimContrato[j] - dia) / 30.44;
  if (meses < C.meses) f.fim_contrato = C.minimo + (C.maximo - C.minimo) * Math.max(0, meses) / C.meses;
  // m_estatuto: importância no plantel (chave mais cara num clube médio ou pequeno, de quem depende mais).
  const plantel = w.plantel[vend].filter((x) => st.clube[x] === vend).sort((a, b) => st.ovrNat(b) - st.ovrNat(a));
  const ordem = plantel.indexOf(j);
  const E = PP.estatuto, faixa = w.reputacao[vend] >= PP.grande_reputacao ? E.chave_grande : E.chave_medio;
  f.importancia = ordem >= 0 && ordem < 3 ? faixa[1] - ((faixa[1] - faixa[0]) * ordem) / 2 : ordem >= 0 && ordem < 11 ? E.titular : 1;
  if (!(ordem >= 0 && ordem < 3)) f.importancia *= PP.margem_negociacao;
  const casa = m.contratos.formadoClube[j] === vend && st.idade(j, dia) <= 23;
  if (casa) f.importancia *= E.jovem_casa;
  // Comprador: riqueza e liga.
  const ind = (c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.indice_riqueza : 20);
  const fd = (c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.forca_desportiva : 30);
  f.riqueza_comprador = clamp(1 + (P.riqueza_comprador * (ind(comprador) - ind(vend))) / 100, P.riqueza_limites[0], P.riqueza_limites[1]);
  f.liga_comprador = clamp(1 + P.liga_comprador * (fd(comprador) - fd(vend)), P.liga_limites[0], P.liga_limites[1]);
  f.concorrencia = Math.min(P.concorrencia_maximo, 1 + P.concorrencia * Math.max(0, interessados - 1));
  f.rivalidade = 1 + P.rivalidade * e.intensidadeRival(vend, comprador);
  if (w.liga[vend] === w.liga[comprador] && w.reputacao[comprador] > w.reputacao[vend]) f.rivalidade *= P.mesma_liga;
  // Arquétipo do vendedor.
  const arq = e.ia?.arquetipo[vend];
  f.arquetipo = 1;
  if (arq === 'vendedor') f.arquetipo = st.idade(j, dia) <= P.vendedor_jovem_idade ? P.arquetipo.vendedor_jovem : P.arquetipo.vendedor;
  else if (arq === 'formador' && casa) f.arquetipo = P.arquetipo.formador_jovem;
  // 16/12/2026: o comprador de estrelas guarda os seus jovens (≤ 21) como moeda para os grandes negócios, não os vende baratos.
  else if (arq === 'comprador_estrelas' && st.idade(j, dia) <= P.vendedor_jovem_idade) f.arquetipo = P.arquetipo.estrelas_jovem;
  else if (arq === 'tradicional' && ordem >= 0 && ordem < 5 && dia - m.contratos.chegada[j] >= P.idolo_anos * 365) f.arquetipo = P.arquetipo.tradicional_idolo;
  // Prompt 16: direcção do vendedor. O presidente protege (ou não) os ídolos; o DD negocia o preço (um bom pede mais).
  if (vend !== w.motor?.clubeUtilizador && e.direccao) {
    if (ordem >= 0 && ordem < IDOLO.top && dia - m.contratos.chegada[j] >= IDOLO.anos * 365) { const x = e.direccao.efeito(vend).idolo; if (x !== 1) f.presidente = x; }
    const n = e.direccao.ddN(vend, 'negociacao');
    if (n) f.director_desportivo = 1 + EFEITO_DD.preco_pedido * n;
  }
  // Talento de potencial absurdo num clube de menor expressão: pode sair por mais de 5× o valor.
  const T = P.talento;
  const absurdo = st.idade(j, dia) <= T.idade && st.pot[j] >= T.potencial && w.reputacao[vend] <= w.reputacao[comprador] - T.diferenca_reputacao;
  if (absurdo) f.talento = Math.min(T.factor_maximo, 1 + T.por_ponto * (st.pot[j] - T.base));
  // Marca dos prémios (Prompt 8, Bloco C): no preço pedido, nunca no valor de mercado.
  const marca = w.prestigio?.marca(j, dia) ?? 1;
  if (marca > 1) f.marca = marca;
  // Descontos e o director desportivo por inteiro; os outros prémios comprimidos (17/12/2026), excepto no jovem de
  // talento absurdo (Paragem A).
  // m_estatuto conta por inteiro (as faixas do Prompt 25); os outros prémios comprimidos.
  let preco = valor, premio = 1;
  for (const [k, x] of Object.entries(f)) { if (k === 'talento') continue; if (x < 1 || k === 'director_desportivo' || k === 'importancia') preco *= x; else premio *= x; }
  preco *= (absurdo ? premio : Math.min(P.premios.maximo, 1 + (premio - 1) * P.premios.peso)) * (f.talento ?? 1);
  preco = Math.min(P.preco_maximo, clamp(preco, P.razao[0] * valor, (absurdo ? T.razao_maxima : P.razao[1]) * valor));
  if (!absurdo) preco = tectoCaro(valor, preco);
  // Cláusula de rescisão: o comprador pode sempre pagá-la, por isso o pedido nunca passa dela.
  const cl = m.contratos.clausula[j];
  if (cl > 0 && preco > cl) { preco = cl; f.clausula = cl / valor; }
  return { valor, preco: Math.round(preco / 10000) * 10000, factores: f };
}

/** Negócios ≥ 150 M€ só por quem os justifica (valor ≥ 100 M€); os outros ficam abaixo do limiar (PRECO.caro). */
export function tectoCaro(valor: number, preco: number): number {
  const K = P.caro;
  return valor >= K.valor_min || preco < K.limiar ? preco : K.limiar - 10000;
}

/** O mesmo para um pedido de transferência (o jovem de talento absurdo fica de fora). */
export function tectoCaroJogador(w: World, j: number, dia: number, valor: number, preco: number): number {
  const st = w.jogadores!, T = P.talento;
  return st.idade(j, dia) <= T.idade + 1 && st.pot[j] >= T.potencial ? preco : tectoCaro(valor, preco);
}
