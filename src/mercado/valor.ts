// Valor de mercado e preço pedido (Prompt 4, Bloco A). Todos os factores limitados e em config/valor.ts.
import { soPelaClausula } from './politicaClube.ts';
import { hash32 } from '../core/rng.ts';
import { VALOR as V, PRECO as P } from '../config/valor.ts';
import { NXGN } from '../config/nxgn.ts';
import { JUNIORES as J } from '../config/academia.ts';
import { IDOLO } from '../config/direccao.ts';
import { precoNegociado } from '../staff/efeitos.ts';
import { POSICOES, type Posicao } from '../config/papeis.ts';
import { VALOR_MERCADO, type Curva } from '../config/valorMercado.ts';
import { PLANO_PLANTEL } from '../config/negociacao.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';
import { aperto, saudePlano } from '../economia/aperto37.ts';

const GRUPO: Record<string, string> = { GR: 'GR', DC: 'DEF', DD: 'DEF', DE: 'DEF', ALD: 'DEF', ALE: 'DEF', MDC: 'MED', MC: 'MED', MO: 'MED', ED: 'AVA', EE: 'AVA', PL: 'AVA' };
export const grupoPos = (pos: number) => GRUPO[POSICOES[pos]];
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);

/** Valor de mercado (€): OVR, potencial, idade, posição, contrato restante, inflação; comprimido acima de 20 M€ e com
 *  tecto (200 M€; 300 M€ para os 3 mais valiosos do mundo). */
export function valorMercado(w: World, j: number, dia: number, inflacao = 1): number {
  const v = valorBruto(w, j, dia, inflacao);
  const top3 = w.mercado ? v >= w.mercado.limiarTop3 : false;
  // 18/12/2026: no Sub-18 (escalão 2) o valor fica limitado, só por estar lá.
  if (w.academia && w.academia.escalao[j] === 2) return Math.min(v, J.tecto_valor_sub18 * inflacao);
  return Math.min(v, top3 ? V.tecto_top3 : V.tecto);
}

/** Escala de OVR dos dados reais (VALOR.escala_real): OVR → OVR equivalente na escala da fórmula, pelo ranking mundial
 *  (contratados). Tabela por OVR inteiro (0–120); calculada pelo mercado nos índices mensais. */
export function escalaReal(w: World): Float32Array {
  const st = w.jogadores!, cnt = new Int32Array(121);
  for (let j = 0; j < st.n; j++) if (st.clube[j] >= 0) cnt[Math.max(0, Math.min(120, st.ovrNat(j)))]++;
  const R = V.escala_real, out = new Float32Array(121);
  let acima = 0;
  for (let x = 120; x >= 0; x--) {
    const rank = acima + (cnt[x] + 1) / 2;
    acima += cnt[x];
    let eq = x;
    if (rank <= R[0][0]) eq = R[0][1];
    else if (rank < R[R.length - 1][0]) {
      let k = 1; while (R[k][0] < rank) k++;
      const [r0, o0] = R[k - 1], [r1, o1] = R[k];
      eq = o0 + ((o1 - o0) * (Math.log(rank) - Math.log(r0))) / (Math.log(r1) - Math.log(r0));
    }
    out[x] = Math.max(x, eq);
  }
  // Monotonia (OVR maior nunca vale menos).
  for (let x = 1; x <= 120; x++) if (out[x] < out[x - 1]) out[x] = out[x - 1];
  return out;
}

/** Valor sem tecto (já comprimido): para escolher o top 3 do mundo. */
export function valorBruto(w: World, j: number, dia: number, inflacao = 1): number {
  const st = w.jogadores!;
  const esc = w.mercado?.escala;
  const eq = (x: number) => (esc ? esc[Math.max(0, Math.min(120, x))] : x);
  const ovr = eq(st.ovrNat(j));
  const idade = st.idade(j, dia);
  let v = V.referencia * Math.exp(V.por_ponto_ovr * (ovr - V.ovr_referencia)) * V.idade(idade) * (V.posicao[grupoPos(st.posNat[j])] ?? 1);
  if (idade <= 24) v *= 1 + Math.min(V.potencial_maximo, Math.max(0, eq(st.pot[j]) - ovr) * V.potencial_por_ponto);
  const anos = st.clube[j] >= 0 ? Math.max(0, (st.fimContrato[j] - dia) / 365) : 0;
  v *= st.clube[j] >= 0 ? V.contrato(anos) : 0.3;
  v *= inflacao;
  // NXGN 50 (Prompt 16): estar na lista em vigor dá visibilidade.
  if (w.nxgn?.naLista(j)) v *= 1 + NXGN.valor;
  const K = V.compressao.acima;
  if (v > K) v = K * Math.pow(v / K, V.compressao.expoente);
  // Depois da compressão (17/12/2026): GR e laterais, nível da liga, propensão a lesões.
  v *= V.posicao_especifica[POSICOES[st.posNat[j]]] ?? 1;
  const lj = st.clube[j] >= 0 ? w.liga[st.clube[j]] : -1;
  if (lj >= 0) v *= V.liga[w.ligas[lj].regras.id] ?? 1;
  const les = st.oculto(j, 'les');
  if (les >= V.lesoes.a_partir) v *= Math.max(V.lesoes.minimo, 1 - V.lesoes.por_ponto * (les - V.lesoes.a_partir + 1));
  return Math.max(V.minimo, Math.round(v / 1000) * 1000);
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
  f.necessidade = P.necessidade[saudePlano(e, vend)] ?? 1;
  if (m.contratos.listado[j] === 3) f.necessidade = Math.min(f.necessidade, P.necessidade[3]);
  // Excedente do plano à venda: mais barato, e ainda mais nas últimas semanas da janela (vender antes de rescindir).
  if (m.contratos.listado[j] === 1 && (m.planos.excedente(vend, j) || aperto(e, vend) === 2)) {
    const D = PLANO_PLANTEL.excedente_desconto;
    const x = m.fimJanela(vend, dia) - dia <= D.semanas_finais * 7 ? D.final : D.normal;
    f.excedente = x;
  }
  // Pechincha: o contrato acaba e o vendedor não o vai renovar (prefere vender barato a perdê-lo a custo zero).
  if ((st.fimContrato[j] - dia) / 365 < P.fim_contrato.anos && (m.contratos.listado[j] > 0 || !m.planos.porClube.get(vend)?.lugar.has(j))) f.fim_contrato = P.fim_contrato.factor;
  // Importância no plantel e na filosofia.
  // Ordem de j no plantel por OVR (os empates pela ordem do plantel), sem ordenar a lista toda.
  const oj = st.ovrNat(j);
  let ordem = -1, melhores = 0;
  for (const x of w.plantel[vend]) {
    if (st.clube[x] !== vend) continue;
    if (x === j) ordem = 0;
    else { const o = st.ovrNat(x); if (o > oj || (o === oj && ordem < 0)) melhores++; }
  }
  if (ordem === 0) ordem = melhores;
  f.importancia = ordem >= 0 && ordem < 3 ? P.chave : ordem >= 0 && ordem < 11 ? P.titular : 1;
  const casa = m.contratos.formadoClube[j] === vend && st.idade(j, dia) <= 23;
  if (casa) f.importancia *= P.jovem_casa;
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
  // Prompt 16: o presidente do vendedor protege (ou não) os ídolos.
  if (vend !== w.motor?.clubeUtilizador && e.direccao) {
    if (ordem >= 0 && ordem < IDOLO.top && dia - m.contratos.chegada[j] >= IDOLO.anos * 365) { const x = e.direccao.efeito(vend).idolo; if (x !== 1) f.presidente = x; }
  }
  // Directores desportivos (Prompt 31): cada um puxa o preço até 6% para o lado dele.
  const dd = precoNegociado(w, vend, comprador);
  if (dd !== 1) f.director_desportivo = dd;
  // Talento de potencial absurdo num clube de menor expressão: pode sair por mais de 5× o valor.
  const T = P.talento;
  const absurdo = st.idade(j, dia) <= T.idade && st.pot[j] >= T.potencial && w.reputacao[vend] <= w.reputacao[comprador] - T.diferenca_reputacao;
  if (absurdo) f.talento = Math.min(T.factor_maximo, 1 + T.por_ponto * (st.pot[j] - T.base));
  // Marca dos prémios (Prompt 8, Bloco C): no preço pedido, nunca no valor de mercado.
  const marca = w.prestigio?.marca(j, dia) ?? 1;
  if (marca > 1) f.marca = marca;
  // Descontos e o director desportivo por inteiro; os outros prémios comprimidos (17/12/2026), excepto no jovem de
  // talento absurdo (Paragem A).
  let preco = valor, premio = 1;
  for (const [k, x] of Object.entries(f)) { if (k === 'talento') continue; if (x < 1 || k === 'director_desportivo') preco *= x; else premio *= x; }
  preco *= (absurdo ? premio : Math.min(P.premios.maximo, 1 + (premio - 1) * P.premios.peso)) * (f.talento ?? 1);
  preco = Math.min(P.preco_maximo, clamp(preco, P.razao[0] * valor, (absurdo ? T.razao_maxima : P.razao[1]) * valor));
  if (!absurdo) preco = tectoCaro(valor, preco);
  // Só vende pela cláusula quem conta para a equipa (política do clube).
  if (soPelaClausula(w, m, j, dia)) preco = Math.max(preco, m.contratos.clausula[j]);
  return { valor, preco: Math.round(preco / 10000) * 10000, factores: f };
}

// ---------------------------------------------------------------- Prompt 6B: fórmula própria (ainda não ligada)
// Qefectiva = OVR + w(idade) × (POT − OVR); V_base = V_ref × exp(β × (Q − Q_ref)) × convexidade do topo;
// Valor = V_base × F_idade × F_contrato × F_liga × F_clube × F_posição × F_visibilidade × F_forma × F_lesão × F_inflação
//         × (1 + ruído determinístico). Números em config/valorMercado.ts (hipóteses do Bloco 1, a calibrar).

/** Interpolação linear numa curva (x → y), constante fora das pontas. */
export function curva(c: Curva, x: number): number {
  if (x <= c[0][0]) return c[0][1];
  for (let k = 1; k < c.length; k++) if (x <= c[k][0]) { const [x0, y0] = c[k - 1], [x1, y1] = c[k]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return c[c.length - 1][1];
}

/** Hash determinístico (jogador, trimestre) → [−1, 1]. */
function ruido(j: number, t: number): number {
  let h = (j * 374761393 + t * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295 * 2 - 1;
}

export interface OpcoesValor {
  /** Clubes nas competições continentais desta época (F_visibilidade). */
  europa?: Set<number>;
  /** Dia de referência da inflação (início do mundo). */
  diaBase?: number;
  /** Decomposição por factor (para a calibração e os testes). */
  factores?: boolean;
}

/** Factores por clube (calculados uma vez por actualização, não por jogador). */
function factoresClube(w: World, opc: OpcoesValor) {
  const VM = VALOR_MERCADO, n = w.clubes.length;
  const liga = new Float64Array(n), rep = new Uint8Array(n), eur = new Uint8Array(n);
  for (let c = 0; c < n; c++) {
    const l = w.liga[c];
    const id = l >= 0 ? w.ligas[l].regras.id : '';
    const riq = l >= 0 ? w.ligas[l].regras.indice_riqueza : 0;
    liga[c] = VM.liga[id] ?? VM.liga_min + (1 - VM.liga_min) * Math.min(1, riq / VM.liga_riqueza_ref);
    rep[c] = w.reputacao[c];
    eur[c] = opc.europa?.has(c) ? 1 : 0;
  }
  return { liga, rep, eur };
}

/** F_clube pela reputação do clube (escalões), mais forte em jovens e mais fraco em veteranos. */
function fClube(rep: number, idade: number): number {
  const C = VALOR_MERCADO.clube;
  const base = rep >= C.gigante.rep ? C.gigante.f : rep >= C.grande.rep ? C.grande.f : rep >= C.medio.rep ? C.medio.f : C.pequeno;
  return 1 + (base - 1) * curva(VALOR_MERCADO.clube_idade, idade);
}

/** Valor de um jogador pela fórmula (Prompt 6B), com a decomposição por factor se pedida. Sem arredondamento. */
export function valorFormula(w: World, j: number, dia: number, opc: OpcoesValor = {}): { valor: number; f?: Record<string, number> } {
  const f: Record<string, number> | undefined = opc.factores ? {} : undefined;
  const valor = calcValor(w, j, dia, opc, factoresClube(w, opc), f);
  return f ? { valor, f } : { valor };
}

/** O cálculo (um número; sem objectos por jogador, salvo a decomposição pedida). */
function calcValor(w: World, j: number, dia: number, opc: OpcoesValor, fc: ReturnType<typeof factoresClube>, f?: Record<string, number>): number {
  const VM = VALOR_MERCADO, st = w.jogadores!;
  const idade = st.idade(j, dia), pos = POSICOES[st.posNat[j]] as Posicao, c = st.clube[j];
  const ovr = st.ovrNat(j), pot = Math.max(ovr, st.pot[j]);
  const q = ovr + curva(VM.peso_potencial, idade) * (pot - ovr);
  const base = VM.v_ref * Math.exp(VM.beta * (q - VM.q_ref)) * Math.exp(VM.topo.gama * Math.max(0, q - VM.topo.q));
  const fIdade = pos === 'GR' && VM.idade_gr ? curva(VM.idade_gr, idade) : curva(VM.idade, idade - (VM.desvio_idade[pos] ?? 0));
  const anos = c >= 0 ? Math.max(0, (st.fimContrato[j] - dia) / 365) : 0;
  let fContrato = c >= 0 ? curva(VM.contrato, anos) : VM.livre;
  if (c >= 0 && idade >= VM.contrato_idade_fraco) fContrato = 1 - (1 - fContrato) / 2;
  const fLiga = c >= 0 ? fc.liga[c] : VM.liga_min;
  const fCl = c >= 0 ? fClube(fc.rep[c], idade) : 1;
  const fPos = VM.posicao[pos] ?? 1;
  const V = VM.visibilidade;
  const fVis = 1 + Math.min(V.maximo, V.max_int * Math.min(1, st.internacionalizacoes[j] / V.int_ref) + (c >= 0 && fc.eur[c] ? V.europa : 0));
  const F = VM.forma, jogos = st.eJogos[j];
  let fForma = 1;
  if (jogos >= F.jogos_min) fForma += F.por_ponto_nota * (st.eNotas[j] / jogos / 10 - F.nota_ref);
  fForma = Math.max(1 - F.maximo, Math.min(1 + F.maximo, fForma));
  const fLesao = curva(VM.lesao, Math.max(0, st.indisponivelAte[j] - dia));
  const fInfl = Math.pow(1 + VM.inflacao_anual, Math.max(0, dia - (opc.diaBase ?? dia)) / 365);
  const trimestre = Math.floor(dia / 91);
  const fRuido = 1 + VM.ruido * ruido(j, trimestre);
  const valor = Math.max(VM.minimo, Math.min(VM.tecto, base * fIdade * fContrato * fLiga * fCl * fPos * fVis * fForma * fLesao * fInfl * fRuido));
  if (f) Object.assign(f, { q, base, idade: fIdade, contrato: fContrato, liga: fLiga, clube: fCl, posicao: fPos, visibilidade: fVis, forma: fForma, lesao: fLesao, inflacao: fInfl, ruido: fRuido });
  return valor;
}

/** Recálculo de todos os jogadores (arrays tipados; os factores de clube uma só vez). */
export function calcularValores(w: World, dia: number, opc: OpcoesValor = {}, out?: Float64Array): Float64Array {
  const st = w.jogadores!;
  const r = out && out.length >= st.n ? out : new Float64Array(st.n);
  const fc = factoresClube(w, opc);
  for (let j = 0; j < st.n; j++) r[j] = st.clube[j] === -2 ? 0 : calcValor(w, j, dia, opc, fc);
  return r;
}

/** Negócios ≥ 150 M€ só por quem os justifica (valor ≥ 100 M€); os outros ficam abaixo do limiar (PRECO.caro). */
export function tectoCaro(valor: number, preco: number, folga = 0): number {
  const K = P.caro;
  return valor >= K.valor_min * (1 + folga) || preco < K.limiar ? preco : K.limiar - 10000;
}

/** O mesmo para uma oferta, um pedido ou um leilão entre clubes da IA, com folga (o jovem de talento absurdo fica de fora). */
export function tectoCaroJogador(w: World, j: number, dia: number, valor: number, preco: number): number {
  return talentoAbsurdo(w, j, dia) ? preco : tectoCaro(valor, preco, P.caro.folga);
}
const talentoAbsurdo = (w: World, j: number, dia: number) => w.jogadores!.idade(j, dia) <= P.talento.idade + 1 && w.jogadores!.pot[j] >= P.talento.potencial;

/** O máximo que um clube da IA paga por um jogador (29/12/2026): até 150 M€ para todos; acima disso só quando o nível do jogador, as
 *  finanças e o arquétipo do comprador o justificam (PRECO.caro). */
export function tectoComprador(w: World, m: Mercado, j: number, c: number, dia: number, valor: number): number {
  const K = P.caro, e = w.economia!, R = e.clubes.receitaPrevista[c], abaixo = K.limiar - 10000;
  if (tectoCaroJogador(w, j, dia, valor, K.limiar) < K.limiar || e.clubes.saude[c] > 0) return abaixo;
  const estrelas = K.arquetipos.includes(e.ia?.arquetipo[c] ?? '');
  if (R < K.grande.receita || (!estrelas && R < K.grande.receita_topo)) return abaixo;
  const X = K.excepcional, epoca = w.epoca;
  const excep = estrelas && valor >= X.valor && R >= X.receita && hash32('excepcional', w.semente, epoca) / 4294967296 < X.chance
    && !m.registo.some((r) => r.fee > K.grande.tecto && r.dia > dia - 330);
  // O jovem de talento absurdo vale pelo que vai ser: o múltiplo do valor não o trava.
  return Math.max(abaixo, Math.min(excep ? X.tecto : K.grande.tecto, talentoAbsurdo(w, j, dia) ? Infinity : K.multiplo * valor));
}
