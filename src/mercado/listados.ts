// Prompt 35, secção 6: listar é anunciar. Quem procura um jogador listado encontra-se por posição e nível (sem percorrer o
// mundo por jogador): o clube interessa-se se ele melhora o onze, a rotação ou a profundidade, cabe no salário (já com a
// parte paga por quem lista) e pode jogar nessa liga. A mesma regra para o utilizador e para a IA; tudo com semente.
import { LISTADOS as L } from '../config/listados.ts';
import { IA_MERCADO as IA, PLANO_PLANTEL } from '../config/negociacao.ts';
import { MINUTOS as MIN } from '../config/minutos.ts';
import { CONTRATO, EMPRESTIMOS } from '../config/contratosJogador.ts';
import { DECISAO, INTERESSE_VENDA as IV } from '../config/decisaoJogador.ts';
import { FAMILIARIDADE, POSICOES } from '../config/papeis.ts';
import { Rng, hash32, hashCom } from '../core/rng.ts';
import { folgaFinanciamento } from '../club/financas.ts';
import { reservaDefice, saudePlano } from '../economia/aperto37.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import type { World } from '../engine/world.ts';
import type { Mercado } from './mercado.ts';
import { europeia } from './atractividade.ts';
import { pontuarProposta } from './decisaoJogador.ts';
import { elegivel } from './politicaClube.ts';
import { valorMercado } from './valor.ts';

export type ModoLista = 'venda' | 'emprestimo';
/** Condições que o presidente define ao listar. `salario`: parte do salário que o clube que lista paga (0–1). */
export interface Condicoes { preco?: number; taxa?: number; salario?: number; minutos?: number; opcao?: number; obrigacao?: boolean; chamar?: boolean }
export type Filtro = 'nivel' | 'reputacao' | 'plantel' | 'liga' | 'orcamento' | 'salario' | 'preco' | 'minutos' | 'jogador' | 'fifa' | 'financas';
export interface Avaliacao { ok: boolean; /** Encaixa, mas a pontuação não chega à sorte deste anúncio (as contas caras não se fizeram). */ curto?: boolean; filtro?: Filtro; motivo?: string; papel: 0 | 1 | 2; pont: number; disposto: number; /** Parte do salário que o clube paga (empréstimos). */ paga: number }
export interface Interessado { c: number; dia: number; prop: number; papel: 0 | 1 | 2; modo: ModoLista; estado: 'por_vir' | 'interessado' | 'proposta' | 'recusou' | 'desistiu'; disposto: number; motivo?: string; convite?: boolean; neg?: number }
export interface Anuncio { desde: number; ronda: number; proxima: number; cond: Condicoes; lista: Interessado[]; razao?: { dia: number; texto: string } }

export const PAPEL_TXT = ['para o onze', 'para a rotação', 'para compor o plantel'] as const;
const u01 = (...x: (string | number)[]) => hash32(...x) / 4294967296;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// Formatadores guardados: `toLocaleString` com opções refaz o formatador em cada chamada, e aqui há milhares por semana.
const F1 = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }), F0 = new Intl.NumberFormat('pt-PT');
const M = (x: number) => (x >= 1e6 ? `${F1.format(x / 1e6)} M€` : `${F0.format(Math.round(x / 1e3))} mil €`);

/** Um clube visto pela posição: nível do titular mais fraco, da melhor alternativa e quantos tem para o lugar. */
interface Vaga { c: number; p: number; tit: number; alt: number; n: number; max: number }
interface Indice { dia: number; versao: number; pos: Vaga[][]; /** As mesmas vagas por clube (todas as posições). */ clube: Vaga[][]; topo: Float64Array; custo: Map<number, number>; reserva: Map<number, number> }
const indices = new WeakMap<Mercado, Indice>();

/** Índice por posição, refeito uma vez por dia de uso (os plantéis e os planos mudam devagar). */
function indice(m: Mercado, dia: number): Indice {
  const v = m.registo.length * 1e4 + m.w.epoca, tem = indices.get(m);
  if (tem && tem.dia === dia && tem.versao === v) return tem;
  // O mesmo dia com mais negócios fechados: só as contas de dinheiro mudam depressa.
  const w = m.w, st = w.jogadores!, x: Indice = { dia, versao: v, pos: POSICOES.map(() => []), clube: [], topo: new Float64Array(w.clubes.length), custo: new Map(), reserva: new Map() };
  for (let c = 0; c < w.clubes.length; c++) {
    if (w.liga[c] < 0) continue;
    const plano = m.planos.porClube.get(c), por = POSICOES.map((_, p) => ({ c, p, tit: 99, alt: 0, n: 0, max: L.mesmo_lugar - L.lugar_extra })), sal: number[] = [];
    for (const j of w.plantel[c]) if (st.clube[j] === c) { por[st.posNat[j]].n++; sal.push(st.salario[j]); if (!plano?.lugar.has(j)) continue; const l = plano.lugar.get(j)!, p = por[POSICOES.indexOf(l.pos)]; if (l.titular) { p.tit = Math.min(p.tit, st.ovrPos(j, l.pos)); p.max += L.lugar_extra; } else p.alt = Math.max(p.alt, st.ovrPos(j, l.pos)); }
    sal.sort((a, b) => b - a); x.topo[c] = sal.slice(0, 5).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(5, sal.length));
    x.clube[c] = por;
    por.forEach((p, i) => { if (p.tit < 99) x.pos[i].push(p); });
  }
  for (const l of x.pos) l.sort((a, b) => a.tit - b.tit);
  indices.set(m, x);
  return x;
}

// ---------------------------------------------------------------- regras da FIFA

/** Início da época (1 de Julho) de um dia. */
const inicioEpoca = (dia: number) => { const d = new Date(dia * 864e5); return Date.UTC(d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0), 6, 1) / 864e5; };
interface Fifa { n: number; activos: number; ini: number; ced: Map<number, number>; rec: Map<number, number>; par: Map<string, number> }
const fifas = new WeakMap<Mercado, Fifa>();
/** O empréstimo conta para os limites internacionais? (países diferentes e não é um jovem formado em casa) */
export function contaFifa(w: World, j: number, dono: number, destino: number, idade: number): boolean {
  if (dono < 0 || destino < 0 || w.clubes[dono].pais === w.clubes[destino].pais) return false;
  return !(idade <= L.fifa.idade_formado && w.mercado?.contratos.formadoClube[j] === dono);
}
export function contagemFifa(m: Mercado, dia: number): Fifa {
  const ini = inicioEpoca(dia), tem = fifas.get(m);
  if (tem && tem.n === m.registo.length && tem.activos === m.contratos.emprestimo.size && tem.ini === ini) return tem;
  const w = m.w, st = w.jogadores!, x: Fifa = { n: m.registo.length, activos: m.contratos.emprestimo.size, ini, ced: new Map(), rec: new Map(), par: new Map() }, vistos = new Set<string>();
  const somar = (j: number, de: number, para: number, idade: number) => {
    if (vistos.has(`${j}|${para}`) || !contaFifa(w, j, de, para, idade)) return;
    vistos.add(`${j}|${para}`);
    x.ced.set(de, (x.ced.get(de) ?? 0) + 1); x.rec.set(para, (x.rec.get(para) ?? 0) + 1); x.par.set(`${de}|${para}`, (x.par.get(`${de}|${para}`) ?? 0) + 1);
  };
  for (let i = m.registo.length - 1; i >= 0 && m.registo[i].dia >= ini; i--) { const r = m.registo[i]; if (r.tipo === 'emprestimo') somar(r.jogador, r.de, r.para, r.idade); }
  for (const [j, em] of m.contratos.emprestimo) somar(j, em.dono, st.clube[j], Math.floor(st.idade(j, dia)));
  fifas.set(m, x);
  return x;
}
/** Porque é que as regras da FIFA não deixam emprestar (null = deixam). */
export function limiteFifa(m: Mercado, j: number, dono: number, destino: number, dia: number): string | null {
  if (!contaFifa(m.w, j, dono, destino, Math.floor(m.w.jogadores!.idade(j, dia)))) return null;
  const x = contagemFifa(m, dia), F = L.fifa, nome = (c: number) => m.w.clubes[c].nome;
  if ((x.ced.get(dono) ?? 0) >= F.cedidos) return `o ${nome(dono)} já cedeu ${F.cedidos} jogadores para o estrangeiro esta época (limite da FIFA)`;
  if ((x.rec.get(destino) ?? 0) >= F.recebidos) return `o ${nome(destino)} já recebeu ${F.recebidos} jogadores do estrangeiro por empréstimo esta época (limite da FIFA)`;
  if ((x.par.get(`${dono}|${destino}`) ?? 0) >= F.mesmo_par) return `já há ${F.mesmo_par} empréstimos entre os dois clubes (limite da FIFA)`;
  return null;
}

// ---------------------------------------------------------------- um clube perante um jogador listado

const nao = (filtro: Filtro, motivo: string, papel: 0 | 1 | 2 = 2): Avaliacao => ({ ok: false, filtro, motivo, papel, pont: 0, disposto: 0, paga: 0 });

/** Talento visível (0–1): o potencial acima do nível actual pesa com o prestígio de quem o formou ou o tem (nevoeiro). */
export function talento(w: World, j: number, c: number, dia: number): number {
  const st = w.jogadores!;
  if (st.idade(j, dia) > 23) return 0;
  return clamp((st.pot[j] - st.ovrNat(j)) / L.peso.talento_pontos, 0, 1) * clamp((w.reputacao[c] - 35) / 45, 0.2, 1);
}

/** Posições onde ele joga pelo menos como competente (a principal primeiro); o nível conta-se em cada uma. */
export function posicoesDe(m: Mercado, j: number): number[] {
  const st = m.w.jogadores!, NP = POSICOES.length, p0 = st.posNat[j], out = [p0];
  if (POSICOES[p0] !== 'GR') for (let p = 0; p < NP; p++) if (p !== p0 && st.fam[j * NP + p] >= FAMILIARIDADE.competente) out.push(p);
  return out;
}
/** A posição em que o jogador mais sobe no clube `d`. */
function melhorVaga(m: Mercado, j: number, d: number, dia: number): Vaga | undefined {
  const x = indice(m, dia), st = m.w.jogadores!;
  let v: Vaga | undefined, q = -Infinity;
  for (const p of posicoesDe(m, j)) { const a = x.clube[d]?.[p]; if (a && a.tit < 99 && st.ovrPos(j, POSICOES[p]) - a.tit > q) { q = st.ovrPos(j, POSICOES[p]) - a.tit; v = a; } }
  return v;
}

/** O clube `d` quer este jogador? Diz o motivo verdadeiro quando não quer. */
export function avaliar(m: Mercado, j: number, d: number, modo: ModoLista, cond: Condicoes, dia: number, vaga?: Vaga, minimo = 0, calado = false): Avaliacao {
  const w = m.w, st = w.jogadores!, e = w.economia!, s = e.clubes, c = st.clube[j], x = indice(m, dia);
  const v = vaga ?? melhorVaga(m, j, d, dia), pos = POSICOES[v?.p ?? st.posNat[j]], ovr = st.ovrPos(j, pos), idade = st.idade(j, dia), nome = w.clubes[d].nome;
  if (!v) return nao('nivel', 'não joga com esta posição');
  const dif = ovr - v.tit;
  const papel: 0 | 1 | 2 = modo === 'emprestimo' ? (dif >= 0 ? 0 : 1) : dif >= -L.venda.onze ? 0 : dif >= -L.venda.rotacao || (ovr > v.alt && v.alt > 0) ? 1 : 2;
  const [baixo, alto] = modo === 'emprestimo' ? [-L.emprestimo.abaixo, L.emprestimo.acima] : [-L.venda.fundo, L.venda.acima];
  if (dif < baixo) return nao('nivel', 'não tem nível para jogar lá', papel);
  if (dif > alto) return nao('nivel', 'está muito acima do nível do clube', papel);
  const dr = w.reputacao[d] - w.reputacao[c], [r0, r1] = L.reputacao[modo];
  if (dr < r0 || dr > r1) return nao('reputacao', dr > r1 ? 'procura jogadores de clubes mais fortes' : 'está fora do alcance do clube', papel);
  if (!elegivel(w, d, j)) return nao('liga', 'a política do clube não o permite', papel);
  // Conta o lugar onde vai jogar e a posição natural dele.
  { const q = x.clube[d][st.posNat[j]], cheio = v.n >= v.max ? v : q.n >= PLANO_PLANTEL.max_mesma_posicao ? q : null; if (cheio) return nao('plantel', `já tem ${cheio.n} jogadores para a posição`, papel); }
  if (papel === 2 && m.plantel(d).length >= PLANO_PLANTEL.plantel_max) return nao('plantel', 'tem o plantel cheio', papel);
  // Quem luta pela permanência não quer jovens emprestados que não sejam logo titulares.
  if (modo === 'emprestimo' && papel !== 0 && idade <= 21 && m.planos.abaixoDaLiga(d)) return nao('nivel', 'luta pela permanência e quer jogadores feitos', papel);
  if (s.saude[d] >= (modo === 'venda' ? 2 : 3) || proibicaoContratar(e, d)) return nao('financas', 'não pode contratar agora', papel);
  // Salário, já com a parte que quem lista paga.
  const LS = L.salario, merc = m.salarioMercado(j, d, dia), vet = idade >= LS.idade_veterano && PLANO_PLANTEL.ligas_veteranos[w.ligas[w.liga[d]].regras.id] !== undefined;
  const cabe = clamp(x.topo[d] * LS.topo[papel], merc * LS.mercado, merc * LS.maximo) * (vet ? LS.veteranos : 1);
  // Empréstimo sem condição de salário: o clube propõe a parte que consegue pagar, desde que seja pelo menos o mínimo.
  const sal = st.salario[j], paga = modo === 'venda' ? 1 : cond.salario !== undefined ? 1 - cond.salario : clamp(Math.floor((10 * cabe) / Math.max(1, sal)) / 10, LS.paga_minimo, 1);
  const parte = modo === 'emprestimo' ? sal * paga : Math.max(merc, sal * LS.corte);
  if (parte > cabe) return nao('salario', calado ? '' : `o salário (${M(parte)}/ano) passa do que o ${nome} paga (até ${M(cabe)})`, papel);
  const R = s.receitaPrevista[d];
  if (!x.custo.has(d)) x.custo.set(d, m.custoPlantel(d, dia));
  if (x.custo.get(d)! + parte > IA.psr.custo_plantel_max * R && parte > LS.pequena * R) return nao('salario', `a folha salarial do ${nome} está no limite`, papel);
  // Encaixe: papel, falta no plano, talento, clube formador, treinador, liga menor, veteranos.
  const W = L.peso, plano = m.planos.porClube.get(d);
  const falta = !!plano?.todas.some((n) => n.pos === pos && ovr >= n.nivelMin - 2) || v.n < 2;
  const arq = e.ia?.arquetipo[d] ?? '', jt = (w.motor?.treinadores[d]?.atributos.jovens ?? 10) - 10, jovem = idade <= 21;
  let pont = W.papel[papel] + (falta ? W.falta : 0) + W.melhoria * clamp(dif, 0, 6);
  pont += W.talento * talento(w, j, c, dia);
  if (jovem) pont += (arq === 'formador' ? W.formador : 0) + W.treinador * jt;
  if (modo === 'emprestimo') pont += W.liga_menor * clamp(((w.ligas[w.liga[c]] ?? w.ligas[w.liga[d]]).regras.forca_desportiva - w.ligas[w.liga[d]].regras.forca_desportiva) / 20, 0, 1);
  if (modo === 'emprestimo' && w.clubes[c].pais === w.clubes[d].pais) pont += W.mesmo_pais;
  if (idade >= 31) pont += vet ? W.liga_veteranos : W.veterano;
  // Uma compra com salário acima do que o clube pagaria normalmente interessa menos.
  if (modo === 'venda' && parte > merc) pont *= 1 - W.salario_alto * clamp((parte / merc - 1) / (LS.maximo - 1), 0, 1);
  pont = clamp(pont, 0.02, 1);
  if (pont < minimo) return { ok: true, curto: true, papel, pont, disposto: 0, paga };
  // Dinheiro: o que aceita pagar face ao valor e o que tem para gastar (como nas compras).
  let disposto = 0;
  if (modo === 'venda') {
    const valor = valorMercado(w, j, dia, e.inflacao), P = L.preco;
    disposto = valor * (P.base + P.encaixe * clamp(pont, 0, 1) + P.ruido * (2 * u01(w.semente, 'disposto', st.ids[j], w.clubes[d].id) - 1));
    const pedido = cond.preco ?? valor * 0.85;
    if (pedido > disposto) return nao('preco', calado ? '' : `acha caro: vai até ${M(disposto)} e pedimos ${M(pedido)}`, papel);
    if (!x.reserva.has(d)) x.reserva.set(d, (IA.reserva_meses / 12) * e.despesaAnual(d));
    const PC = m.poderCompra(d);
    const orc = Math.min(PC.negocio * R, (PC.tecto * R - (m.gastoJanela.get(d) ?? 0)) * (IA.prudencia_saude[saudePlano(e, d)] ?? 0), Math.max(0, Math.max(0, s.caixa[d] - x.reserva.get(d)!) + folgaFinanciamento(e, d) - reservaDefice(e, d)));
    if (orc < pedido) return nao('orcamento', calado ? '' : `só tem ${M(Math.max(0, orc))} para gastar`, papel);
    disposto = Math.min(disposto, orc);
  } else if (cond.taxa && cond.taxa > Math.max(0.004 * R, 0.12 * valorMercado(w, j, dia, e.inflacao))) return nao('preco', `não paga ${M(cond.taxa)} de taxa`, papel);
  if (modo === 'emprestimo' && cond.obrigacao && cond.opcao && cond.opcao > Math.min(m.poderCompra(d).negocio * R, 1.15 * valorMercado(w, j, dia, e.inflacao))) return nao('preco', 'não assume a obrigação de compra por esse valor', papel);
  if (modo === 'emprestimo') { const f = limiteFifa(m, j, c, d, dia); if (f) return nao('fifa', f, papel); }
  const insc = m.inscricaoEntrada(j, d, modo === 'emprestimo' ? 'emprestimo' : 'transferencia', false);
  if (insc) return nao('liga', `não o pode inscrever: ${insc}`, papel);
  // Minutos: o que pedimos e o que o jogador espera (Prompt 18).
  if (modo === 'emprestimo') {
    const exp = m.minutos.expectativaDestino(j, d, dia);
    if (cond.minutos && exp < cond.minutos) return nao('minutos', `não garante ${Math.round(100 * cond.minutos)}% dos minutos (conta dar ${Math.round(100 * exp)}%)`, papel);
    if (exp < MIN.condicao_destino && m.minutos.necessidade(j, dia) >= MIN.condicao_necessidade) return nao('jogador', 'ele teria poucos minutos e não aceita', papel);
    // O empréstimo também precisa do sim do jogador: perante um não quase certo, o clube olha com menos vontade.
    const nec = m.minutos.necessidade(j, dia) >= MIN.condicao_necessidade;
    if (pontuarProposta(w, m, j, { clube: d, salario: sal, minutos: nec ? exp : CONTRATO.minutos_prometidos[papel === 0 ? 'titular' : 'rotacao'], emprestimo: true }, dia).total <= DECISAO.limiar - L.recusa[0] * DECISAO.ruido) {
      pont *= L.recusa[1];
      if (pont < minimo) return { ok: true, curto: true, papel, pont, disposto: 0, paga };
    }
  } else if (m.contratos.listado[j] !== 3) {
    const it = m.interesseJogador(j, d, dia, 'transferencia');
    if (!it.quer && it.clube < -IV.margem_recusa) return nao('jogador', 'o jogador não quer ir para lá', papel);
  }
  return { ok: true, papel, pont, disposto, paga };
}

/** Um clube na Europa e o outro fora dela. */
const outroLado = (m: Mercado, a: number, b: number) => europeia(m.atractividade.regiao[a] ?? 'outra') !== europeia(m.atractividade.regiao[b] ?? 'outra');

/** Listas de trabalho de `candidatos` (milhares de chamadas por semana, com centenas de clubes cada). */
let QS = new Float64Array(512), US = new Float64Array(512), CASA = new Int32Array(0), MONTE = new Int32Array(512);
/** Desce o elemento `i` no monte dos `n` primeiros (o de maior `QS` em cima). */
function desce(i: number, n: number) {
  for (;;) {
    let k = 2 * i + 1;
    if (k >= n) return;
    if (k + 1 < n && QS[MONTE[k + 1]] > QS[MONTE[k]]) k++;
    if (QS[MONTE[i]] >= QS[MONTE[k]]) return;
    const t = MONTE[i]; MONTE[i] = MONTE[k]; MONTE[k] = t; i = k;
  }
}

/** Clubes que olham para o anúncio, do que melhor encaixa para o que encaixa pior. `cont` recebe quantos caem em cada filtro;
 *  `todos` avalia os que servem sem parar nos primeiros; `minimo` dá a pontuação a que cada clube avança. */
export function candidatos(m: Mercado, j: number, modo: ModoLista, cond: Condicoes, dia: number, cont?: Map<Filtro | 'ok', number>, todos = false, minimo?: (c: number) => number): { c: number; a: Avaliacao }[] {
  const w = m.w, st = w.jogadores!, x = indice(m, dia), util = m.util?.clube ?? -1, dono = st.clube[j];
  const [ab, ac] = modo === 'emprestimo' ? [L.emprestimo.acima, L.emprestimo.abaixo] : [L.venda.acima, L.venda.fundo];
  const out: { c: number; a: Avaliacao }[] = [], viaveis: Vaga[] = [], olha = hashCom(w.semente, 'olha', st.ids[j]), cai = (f: Filtro | 'ok') => { if (cont) cont.set(f, (cont.get(f) ?? 0) + 1); };
  const [r0, r1] = L.reputacao[modo], rc = w.reputacao[dono];
  if (CASA.length < w.clubes.length) CASA = new Int32Array(w.clubes.length);
  for (const p of posicoesDe(m, j)) {
    const l = x.pos[p], ovr = st.ovrPos(j, POSICOES[p]);
    // Procura binária do primeiro clube com titular ≥ OVR − acima; pára em OVR + abaixo.
    let a = 0, b = l.length;
    while (a < b) { const k = (a + b) >> 1; if (l[k].tit < ovr - ab) a = k + 1; else b = k; }
    for (let k = a; k < l.length && l[k].tit <= ovr + ac; k++) {
      const v = l[k], dr = w.reputacao[v.c] - rc;
      if (v.c === dono || v.c === util) continue;
      if (dr < r0 || dr > r1) { cai('reputacao'); continue; }
      if (v.n >= v.max) { cai('plantel'); continue; }
      const lugar = CASA[v.c] - 1, u = lugar >= 0 ? US[lugar] : olha(w.clubes[v.c].id) / 4294967296;
      // Ordem barata: papel provável e proximidade; as contas caras só se fazem até haver quem chegue.
      const q = (ovr >= v.tit ? 1 : 0) + (v.n < 2 ? 1 : 0) + (modo === 'emprestimo' && w.clubes[v.c].pais === w.clubes[dono].pais ? 1 : 0) + dr / 60 + u;
      if (lugar >= 0) { if (QS[lugar] < q) { QS[lugar] = q; viaveis[lugar] = v; } continue; }
      const n = viaveis.length;
      if (n >= QS.length) { const q2 = new Float64Array(2 * n), u2 = new Float64Array(2 * n); q2.set(QS); u2.set(US); QS = q2; US = u2; MONTE = new Int32Array(2 * n); }
      QS[n] = q; US[n] = u; viaveis.push(v); CASA[v.c] = n + 1;
    }
  }
  // Com poucos clubes possíveis, quem o põe no mercado insiste com cada um: cada um olha com mais atenção.
  const [pc, pk] = L.poucos, insiste = 1 + pk * clamp(1 - viaveis.length / pc, 0, 1);
  // Do mais provável para o menos (monte: só se ordenam os que se vêem).
  const total = viaveis.length;
  for (let k = 0; k < total; k++) { MONTE[k] = k; CASA[viaveis[k].c] = 0; }
  for (let i = (total >> 1) - 1; i >= 0; i--) desce(i, total);
  for (let n = total, vistos = 0; n > 0; n--) {
    if (!todos && vistos++ >= L.avaliam) break;
    const v = viaveis[MONTE[0]];
    MONTE[0] = MONTE[n - 1]; desce(0, n - 1);
    const r = avaliar(m, j, v.c, modo, cond, dia, v, minimo ? minimo(v.c) / insiste : 0, true);
    cai(r.ok ? 'ok' : r.filtro!);
    if (r.ok) { out.push({ c: v.c, a: r }); if (!todos && out.length >= L.olham) break; }
  }
  return out.sort((p, q) => q.a.pont - p.a.pont || p.c - q.c);
}

/** Quantos clubes disputam ao mesmo tempo um listado (mais, se for um talento). */
export const maximoInteressados = (m: Mercado, j: number, dia: number) => (talento(m.w, j, m.w.jogadores!.clube[j], dia) >= L.talento_minimo ? L.maximo.talento : L.maximo.normal);

/** Quem se interessa mesmo, e quando: cada clube que olha decide pela pontuação (com semente); o dia sai de uma espera
 *  exponencial. Melhores condições nunca afastam quem já se interessava. */
export function interessados(m: Mercado, j: number, modo: ModoLista, cond: Condicoes, dia: number, ronda: number, convidados?: Set<number>): Interessado[] {
  const w = m.w, st = w.jogadores!, id = st.ids[j], out: Interessado[] = [];
  const interessa = hashCom(w.semente, 'interessa', id);
  for (const { c, a } of candidatos(m, j, modo, cond, dia, undefined, false, (d) => interessa(w.clubes[d].id, ronda, modo) / 4294967296 / (L.atencao[modo] * (modo === 'emprestimo' && w.clubes[d].pais !== w.clubes[st.clube[j]].pais ? L.peso.estrangeiro * (outroLado(m, d, st.clube[j]) ? L.peso.outro_lado : 1) : 1)))) {
    if (a.curto || convidados?.has(c)) continue;
    const cid = w.clubes[c].id;
    const espera = 1 + Math.min(L.dias_max - 1, Math.floor(-Math.log(1 - 0.999 * u01(w.semente, 'dia-int', id, cid, ronda)) * L.dias_media)), [p0, p1] = L.proposta;
    out.push({ c, dia: dia + espera, prop: dia + espera + p0 + Math.floor(u01(w.semente, 'dia-prop', id, cid, ronda) * (p1 - p0 + 1)), papel: a.papel, modo, estado: 'por_vir', disposto: a.disposto });
  }
  return out.slice(0, maximoInteressados(m, j, dia)).sort((p, q) => p.dia - q.dia);
}

/** Razão verdadeira para não haver interessados e o que mudar (contas feitas com as mesmas regras). */
export function explicar(m: Mercado, j: number, modos: ModoLista[], cond: Condicoes, dia: number): string {
  const w = m.w, st = w.jogadores!, cont = new Map<Filtro | 'ok', number>(), modo = modos[0];
  for (const q of modos) candidatos(m, j, q, cond, dia, cont, true);
  const quantos = (q: ModoLista, k: Condicoes) => candidatos(m, j, q, k, dia, undefined, true).length;
  const ok = cont.get('ok') ?? 0, pior = [...cont].filter(([k]) => k !== 'ok').sort((a, b) => b[1] - a[1])[0], valor = valorMercado(w, j, dia, w.economia!.inflacao);
  const pl = (n: number) => `há ${n} ${n === 1 ? 'candidato' : 'candidatos'}`;
  const sugestoes: string[] = [];
  // A razão principal é a que, corrigida sozinha, traz candidatos: um preço acima do valor trava todos, mesmo os que cabem no resto.
  let preco = false;
  const n50 = quantos('emprestimo', { ...cond, salario: Math.max(0.5, cond.salario ?? 0), minutos: undefined, taxa: 0 });
  if (cond.preco && cond.preco > valor && modos.includes('venda')) { const n = quantos('venda', { ...cond, preco: valor * 0.95 }); if (n > ok) preco = true, sugestoes.push(`Se pedirmos ${M(valor * 0.95)}, ${pl(n)}.`); }
  if (modo === 'emprestimo' && cond.minutos) { const n = quantos('emprestimo', { ...cond, minutos: undefined }); if (n > ok) sugestoes.push(`Sem exigir minutos, ${pl(n)}.`); }
  if (n50 > ok && (cond.salario ?? 0) < 0.5) sugestoes.push(modos.includes('emprestimo') ? `Se pagarmos 50% do salário, ${pl(n50)}.` : `Por empréstimo, a pagarmos 50% do salário, ${pl(n50)}.`);
  const n0 = pior?.[1] ?? 0, sal = st.salario[j];
  const txt: Record<Filtro, string> = {
    nivel: 'O nível dele não encaixa nos clubes que o podiam querer.', reputacao: 'Os clubes onde ele jogaria estão longe do nosso patamar.', plantel: 'Os clubes certos já têm gente a mais para o lugar dele.',
    liga: 'As regras de inscrição das ligas travam a maior parte dos clubes.', orcamento: `Os clubes que o querem não têm ${M(cond.preco ?? valor)} para gastar.`, salario: `O salário (${M(sal)}/ano) é mais do que estes clubes pagam.`,
    preco: cond.preco ? `O preço (${M(cond.preco)}) está acima do que aceitam pagar: ele vale cerca de ${M(valor)}.` : 'As condições pedem mais dinheiro do que aceitam pagar.', minutos: 'Poucos clubes garantem os minutos que pedimos.', jogador: 'Ele próprio não quer ir para os clubes que o procuram.',
    fifa: 'O limite de empréstimos internacionais da FIFA já está cheio.', financas: 'Os clubes certos não podem contratar agora.' };
  if (ok > 2) return `Há ${ok} clubes a quem serve, mas nenhum avançou ainda.${sugestoes.length ? ` ${sugestoes[0]}` : ' Oferece-o directamente a alguns.'}`;
  if (preco) return `${txt.preco} ${sugestoes.slice(0, 2).join(' ')}`;
  if (!pior) return `Não há clubes à procura de um ${POSICOES[st.posNat[j]]} deste nível.${sugestoes.length ? ` ${sugestoes[0]}` : ''}`;
  return `${txt[pior[0] as Filtro]} (${n0} ${n0 === 1 ? 'clube' : 'clubes'}).${sugestoes.length ? ` ${sugestoes.slice(0, 2).join(' ')}` : ''}`.replace('. (', ' (');
}

// ---------------------------------------------------------------- os listados do utilizador, dia a dia

/** Modos em que o jogador do utilizador está no mercado. */
export function modosDe(m: Mercado, j: number): ModoLista[] {
  const u = m.util, out: ModoLista[] = [];
  if (!u || m.w.jogadores!.clube[j] !== u.clube || m.contratos.emprestimo.has(j)) return out;
  if (u.paraEmprestar.includes(j)) out.push('emprestimo');
  if (m.contratos.listado[j] > 0 && m.vendivelEm(j) <= m.hoje) out.push('venda');
  return out;
}

/** (Re)faz o interesse por um jogador do utilizador: mantém quem já apareceu e junta os novos. */
export function renovarAnuncio(m: Mercado, j: number, dia: number) {
  const an = m.anuncios.get(j), modos = modosDe(m, j);
  if (!an) return;
  an.lista = an.lista.filter((x) => x.estado !== 'por_vir' || x.convite);
  const tem = new Set(an.lista.filter((x) => x.estado !== 'desistiu').map((x) => x.c));
  for (const q of modos) for (const x of interessados(m, j, q, an.cond, dia, an.ronda, tem)) { tem.add(x.c); an.lista.push(x); }
  an.lista.sort((a, b) => a.dia - b.dia);
}

/** Cria, actualiza ou retira os anúncios do utilizador conforme quem está listado. */
export function sincronizarAnuncios(m: Mercado, dia: number) {
  const u = m.util;
  if (!u) return;
  for (const j of [...m.anuncios.keys()]) if (!modosDe(m, j).length) m.anuncios.delete(j);
  for (const j of new Set([...m.plantel(u.clube).filter((x) => m.contratos.listado[x] > 0), ...u.paraEmprestar])) {
    if (m.anuncios.has(j) || !modosDe(m, j).length) continue;
    m.anuncios.set(j, { desde: dia, ronda: 0, proxima: dia + L.nova_ronda, cond: {}, lista: [] });
    renovarAnuncio(m, j, dia);
  }
}

/** Oferece o jogador a clubes escolhidos: cada um responde em 1 a 4 dias, com a razão quando recusa. */
export function oferecerA(m: Mercado, j: number, clubes: number[], dia: number) {
  const w = m.w, st = w.jogadores!, an = m.anuncios.get(j), modos = modosDe(m, j);
  if (!an || !modos.length) throw new Error('Põe primeiro o jogador à venda ou para empréstimo.');
  const [d0, d1] = L.oferecer.dias;
  for (const c of clubes.slice(0, L.oferecer.maximo)) {
    if (c === st.clube[j] || w.liga[c] < 0) throw new Error('Clube inválido.');
    if (an.lista.some((x) => x.c === c && (x.estado === 'interessado' || x.estado === 'proposta'))) continue;
    let av: Avaliacao | null = null, modo = modos[0];
    for (const q of modos) { const r = avaliar(m, j, c, q, an.cond, dia); if (!av || (r.ok && (!av.ok || r.pont > av.pont))) { av = r; modo = q; } }
    const resp = dia + d0 + Math.floor(u01(w.semente, 'resposta', st.ids[j], w.clubes[c].id, dia) * (d1 - d0 + 1));
    const quer = av!.ok && u01(w.semente, 'convite', st.ids[j], w.clubes[c].id, an.ronda) < 1 - Math.pow(1 - L.atencao[modo] * av!.pont, L.oferecer.olhares);
    an.lista = an.lista.filter((x) => x.c !== c);
    an.lista.push({ c, dia: resp, prop: resp + 1, papel: av!.papel, modo, estado: 'por_vir', disposto: av!.disposto, convite: true, ...(quer ? {} : { motivo: av!.ok ? 'tem outras prioridades agora' : av!.motivo }) });
  }
  an.lista.sort((a, b) => a.dia - b.dia);
}

/** Clubes que o director desportivo sugere: os que melhor encaixam e ainda não estão na lista. */
export function sugestoes(m: Mercado, j: number, dia: number, n = L.oferecer.maximo): number[] {
  const an = m.anuncios.get(j), tem = new Set(an?.lista.map((x) => x.c)), v = new Map<number, number>();
  for (const q of modosDe(m, j)) for (const x of candidatos(m, j, q, an?.cond ?? {}, dia, undefined, true)) if (!tem.has(x.c)) v.set(x.c, Math.max(v.get(x.c) ?? 0, x.a.pont));
  return [...v].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n).map(([c]) => c);
}

/** Um dia dos anúncios do utilizador: aparece o interesse, chegam as propostas (só com a janela aberta) e, ao fim de 10 dias
 *  sem ninguém, o director desportivo explica. */
export function diaAnuncios(m: Mercado, dia: number) {
  const u = m.util, w = m.w, st = w.jogadores!;
  if (!u) return;
  sincronizarAnuncios(m, dia);
  for (const [j, an] of m.anuncios) {
    if (dia >= an.proxima) { an.ronda++; an.proxima = dia + L.nova_ronda; renovarAnuncio(m, j, dia); }
    // Quem já fez proposta por iniciativa própria (procura de reforços) também conta como interessado.
    for (const n of m.interessados(j)) if (n.vendedor === u.clube && !an.lista.some((x) => x.neg === n.id)) {
      an.lista = an.lista.filter((x) => x.c !== n.comprador);
      an.lista.push({ c: n.comprador, dia: n.inicio, prop: n.inicio, papel: avaliar(m, j, n.comprador, n.tipo === 'emprestimo' ? 'emprestimo' : 'venda', an.cond, dia).papel, modo: n.tipo === 'emprestimo' ? 'emprestimo' : 'venda', estado: 'proposta', disposto: n.maximo, neg: n.id });
    }
    const novos: Interessado[] = [], saem = new Set<Interessado>();
    for (const x of an.lista) {
      if (x.estado === 'por_vir' && dia >= x.dia) {
        if (x.motivo) { x.estado = 'recusou'; continue; }
        // O mundo mudou entretanto? Só se interessa quem ainda passa nas mesmas regras.
        const r = avaliar(m, j, x.c, x.modo, an.cond, dia);
        if (!r.ok) { x.estado = x.convite ? 'recusou' : 'desistiu'; x.motivo = r.motivo; if (!x.convite) saem.add(x); continue; }
        x.estado = 'interessado'; x.papel = r.papel; x.disposto = r.disposto;
        novos.push(x);
      }
      if (x.estado === 'interessado' && dia >= x.prop && m.janelaAberta(x.c, dia) && m.janelaAberta(u.clube, dia)) propor(m, j, x, an, dia);
      if (x.estado === 'proposta' && x.neg !== undefined) { const f = m.negocios.find((n) => n.id === x.neg) ?? [...m.concluidos].reverse().find((n) => n.id === x.neg); if (f?.estado === 'falhou') { x.estado = 'desistiu'; x.motivo = f.motivo; } }
    }
    if (saem.size) an.lista = an.lista.filter((x) => !saem.has(x));
    if (novos.length) u.avisar(dia, `${novos.map((x) => w.clubes[x.c].nome).join(' e ')} ${novos.length === 1 ? 'está interessado' : 'estão interessados'} em ${st.nomes[j]} (${novos[0].modo === 'emprestimo' ? 'empréstimo' : 'compra'}).${m.janelaAberta(u.clube, dia) ? '' : ' A proposta chega quando o mercado abrir.'}`);
    if (!an.razao && dia >= an.desde + L.explica_dias && !an.lista.some((x) => x.estado === 'interessado' || x.neg !== undefined)) {
      an.razao = { dia, texto: explicar(m, j, modosDe(m, j), an.cond, dia) };
      u.avisar(dia, `Ninguém se interessou por ${st.nomes[j]} em ${L.explica_dias} dias. ${an.razao.texto}`);
    }
  }
}

/** Termos de um empréstimo pelas condições do anúncio (`salario` = parte paga por quem recebe). */
export const termosDe = (k: Condicoes, salario: number) => ({ salario: k.salario !== undefined ? Math.round(100 * (1 - k.salario)) / 100 : salario, opcao: k.opcao ?? 0, obrigacao: !!k.opcao && !!k.obrigacao, ...(k.taxa ? { taxa: k.taxa } : {}), ...(k.minutos ? { minutos: k.minutos } : {}), ...(k.chamar ? { chamar: true } : {}) });

function propor(m: Mercado, j: number, x: Interessado, an: Anuncio, dia: number) {
  const w = m.w, st = w.jogadores!, k = an.cond, sorte = u01(w.semente, 'abertura', st.ids[j], w.clubes[x.c].id), rng = Rng.de(w.semente, 'anuncio', st.ids[j], dia);
  const r = avaliar(m, j, x.c, x.modo, k, dia);
  if (!r.ok) { x.estado = 'desistiu'; x.motivo = r.motivo; return; }
  if (m.interessados(j).length >= maximoInteressados(m, j, dia)) return; // espera que a disputa abra um lugar
  m.scouting.conhecer(x.c, j, 20, dia);
  const M4 = (v: number) => Math.round(v / 1e4) * 1e4;
  if (x.modo === 'venda') {
    const valor = valorMercado(w, j, dia, w.economia!.inflacao), [a0, a1] = L.preco.abertura;
    const of = Math.min(r.disposto, Math.max(k.preco ?? 0, 0) || valor) * (a0 + (a1 - a0) * sorte), n = m.abrir('transferencia', j, x.c, dia, M4(of), M4(r.disposto), rng);
    if (!n) return void (x.estado = 'desistiu', x.motivo = 'já tem contratações a mais nesta janela');
    n.porque = `anúncio: procura um jogador ${PAPEL_TXT[r.papel]}`; x.neg = n.id;
  } else {
    const n = m.abrir('emprestimo', j, x.c, dia, 0, 0, rng);
    if (!n) return void (x.estado = 'desistiu', x.motivo = 'já tem contratações a mais nesta janela');
    n.emprestimo = termosDe(k, Math.round(100 * r.paga) / 100);
    n.porque = `anúncio: procura um jogador ${PAPEL_TXT[r.papel]}`; x.neg = n.id;
  }
  x.estado = 'proposta';
}

// ---------------------------------------------------------------- os listados da IA

/** Interesse guardado de um jogador da IA: [dia em que se avaliou, ronda, clube, dia, clube, dia, …]. */
export type ProcuraIA = number[];

/** Clube interessado mais adequado para um jogador listado da IA (−1 = ninguém), com o interesse calculado uma vez por ronda. */
export function melhorInteressado(m: Mercado, j: number, modo: ModoLista, cond: Condicoes, ate: number, segunda: number, calcular: boolean, serve: (d: number) => boolean): number {
  let x = m.procuraIA.get(j);
  if (!x || segunda - x[0] >= L.nova_ronda) {
    if (!calcular) return -1;
    const ronda = x ? x[1] + 1 : 0;
    x = [segunda, ronda, ...interessados(m, j, modo, cond, segunda, ronda).flatMap((q) => [q.c, q.dia])];
    m.procuraIA.set(j, x);
  }
  // Empréstimos: primeiro os clubes do mesmo país.
  const w = m.w, pais = w.clubes[w.jogadores!.clube[j]].pais, casa = (d: number) => modo !== 'emprestimo' || w.clubes[d].pais === pais;
  let espera = false;
  for (let k = 2; k < x.length; k += 2) if (casa(x[k]) && serve(x[k])) { if (x[k + 1] <= ate) return x[k]; espera = true; }
  // Lá fora só quando ninguém de casa está a pensar nele.
  if (!espera && modo === 'emprestimo') for (let k = 2; k < x.length; k += 2) if (x[k + 1] <= ate && !casa(x[k]) && serve(x[k])) return x[k];
  return -1;
}

/** Limite de empréstimos recebidos por clube da IA (prudência, além das regras da FIFA). */
export const MAX_RECEBIDOS = EMPRESTIMOS.max_recebidos;
