// Mercado do clube do utilizador (Prompt 5, A3): negociações ronda a ronda com o clube vendedor e com o jogador/agente,
// como no protótipo aprovado; pedidos de empréstimo; ofertas recebidas à espera de resposta; listagens e shortlist.
// Tudo determinístico (sem sorteios): as respostas dependem só do estado do mundo e das propostas, por isso os comandos
// gravados reproduzem as mesmas negociações ao carregar.
import { proibicaoContratar } from '../club/proibicao.ts';
import type { Direito } from './direitos.ts';
import { RENOVACAO } from '../config/negociacaoUtilizador.ts';
import { fimDeEpoca, fimEmprestimo, tectoSalario } from '../economia/contratos.ts';
import { NEG_CLUBE as NC, NEG_EMPRESTIMO as NE, NEG_JOGADOR as NJ, NEG_RESCISAO, OFERTAS_RECEBIDAS as OR, SHORTLIST as SL } from '../config/negociacaoUtilizador.ts';
import { CONHECIMENTO } from '../config/scouting.ts';
import { ESTATUTOS, EMPRESTIMOS } from '../config/contratosJogador.ts';
import { lesaoGrave } from './emprestados.ts';
import { mudarNumero } from '../players/numeros.ts';
import { NUMEROS } from '../config/numeros.ts';
import { valorMercado, precoPedido } from './valor.ts';
import { salarioPedido } from './decisaoJogador.ts';
import type { Mercado, Negocio } from './mercado.ts';
import type { World } from '../engine/world.ts';

export type Papel = (typeof NJ.papeis)[number];
export type TipoNeg = 'transferencia' | 'emprestimo' | 'livre' | 'clausula' | 'renovacao';
export type FaseNeg = 'clube' | 'jogador' | 'registo' | 'concluida' | 'rompeu' | 'rompeu_jogador' | 'desistiu' | 'falhou';

/** Evento do mercado do utilizador: uma frase e as decisões possíveis (nenhuma, num aviso). */
export interface EventoMercado { tipo: 'oferta' | 'recompra' | 'aviso'; dia: number; ref: number | null; decisoes: string[]; texto: string }

export interface PropostaClube { valor: number; vendaFutura: number; parcelas: string; troca: number | null }
/** Termos de um empréstimo (17/12/2026): % do salário paga por quem recebe, cláusula de compra (0 = sem; obrigatória ou
 *  opcional) e duração em meses (6 a 24; sem ela, até ao fim da época). */
export interface PropostaEmprestimo { salario: number; opcao: number; obrigacao?: boolean; meses?: number }
export type RespostaOferta = 'aceitar' | 'recusar' | { contra: number } | { emprestimo: PropostaEmprestimo };
export interface Bonus { tipo: (typeof NJ.bonus_tipos)[number]; modo: (typeof NJ.bonus_modos)[number]; n: number; valor: number }
export interface PropostaJogador { papel: Papel; anos: number; salario: number; premio: number; agente: number; clausula: number; bonus: Bonus | null }

/** Termos acordados pelo utilizador, levados pelo Negocio até ao registo. */
export interface TermosUtilizador {
  parcelas: string; vendaFutura: number; troca: number | null; premio: number; agente: number; anos: number; clausula: number; bonus: Bonus | null;
}

export interface NegUtilizador {
  id: number; tipo: TipoNeg; jogador: number; vendedor: number; fase: FaseNeg;
  ronda: number; tensao: number; fala: string; inicio: number;
  /** Clube: pedido actual e piso; acordo (valor fechado). */
  pedido: number; piso: number; acordo: number;
  ultimaClube: PropostaClube | null;
  emprestimo: PropostaEmprestimo | null;
  /** O que o jogador pede (actualizado a cada recusa) e o pedido inicial (para o mínimo). */
  pede: { salario: number; premio: number; agente: number; papel: Papel } | null;
  pede0: { salario: number; agente: number } | null;
  ultimaJogador: PropostaJogador | null;
  negocio: number | null;
  historico: { dia: number; texto: string }[];
}

/** Termos de um empréstimo numa frase (duração, % do salário, cláusula de compra). */
export function termosEmprestimoTexto(t: { salario: number; opcao: number; obrigacao?: boolean; meses?: number } | undefined | null): string {
  if (!t) return 'até ao fim da época';
  return `${t.meses ? `${t.meses} meses` : 'até ao fim da época'} · paga ${Math.round(t.salario * 100)}% do salário${t.opcao ? ` · ${t.obrigacao ? 'obrigação' : 'opção'} de compra de ${fE(t.opcao)}` : ''}`;
}

const fE = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;
const r4 = (x: number) => Math.round(x / 1e4) * 1e4;
const r3 = (x: number) => Math.round(x / 1e3) * 1e3;

/** Proposta ao clube: o vendedor exige o pedido, menos a venda futura, mais o extra das parcelas; a troca conta x do valor. */
export function avaliarClube(pedido: number, p: PropostaClube, valorTroca: number) {
  const parc = NC.parcelas.find((x) => x.id === p.parcelas) ?? NC.parcelas[0];
  const troca = p.troca !== null ? NC.troca_valor * valorTroca : 0;
  const efectivo = p.valor + troca;
  const exigido = pedido * (1 - p.vendaFutura * NC.venda_futura_por_ponto) * (1 + parc.extra);
  return { efectivo, exigido, troca, ok: efectivo >= exigido - 1 };
}

/** Proposta ao jogador: salário pesa mais; o agente bloqueia abaixo de x da taxa; papel abaixo do pedido custa; cláusula até
 *  N × o valor agrada; bónus ajuda pouco. Aceita com pontuação ≥ 1. */
export function avaliarJogador(pe: { salario: number; premio: number; agente: number; papel: Papel }, p: PropostaJogador, valor: number, posicao: string) {
  const ip = NJ.papeis.indexOf(p.papel) - NJ.papeis.indexOf(pe.papel);
  // Prémio acima do pedido vale salário (16/12/2026); o próprio termo do prémio fica no máximo a 1.
  const eqSal = Math.min(NJ.premio_substitui * pe.salario, (NJ.premio_valor * Math.max(0, p.premio - pe.premio)) / Math.max(1, p.anos));
  let sc = NJ.peso_salario * (p.salario + eqSal) / pe.salario + NJ.peso_premio * Math.min(1, pe.premio ? p.premio / pe.premio : 1)
    + NJ.peso_agente * Math.min(NJ.tecto_extra, pe.agente ? p.agente / pe.agente : 1) + NJ.constante;
  sc -= Math.max(0, ip) * NJ.papel_abaixo; sc += Math.max(0, -ip) * NJ.papel_acima;
  if (p.anos > NJ.anos_livres) sc -= NJ.anos_custo * (p.anos - NJ.anos_livres);
  if (p.clausula > 0) sc += p.clausula <= NJ.clausula_multiplo * valor ? NJ.clausula_agrada : -NJ.clausula_desagrada;
  const bonusInvalido = !!p.bonus && p.bonus.tipo === 'Jogos sem sofrer golos' && !['GR', 'DC', 'DD', 'DE', 'ALD', 'ALE'].includes(posicao);
  if (p.bonus && !bonusInvalido) sc += Math.min(NJ.bonus_max, p.bonus.modo === 'Por cada' ? (p.bonus.valor * p.bonus.n / 1e6) * NJ.bonus_por_cada : (p.bonus.valor / 1e6) * NJ.bonus_ao_chegar);
  const agenteOk = p.agente >= pe.agente * NJ.agente_minimo;
  return { sc, agenteOk, bonusInvalido, ok: agenteOk && !bonusInvalido && sc >= 1 };
}

export class MercadoUtilizador {
  negs: NegUtilizador[] = [];
  /** Respostas às ofertas recebidas (id do Negocio da IA → resposta). */
  respostas = new Map<number, RespostaOferta>();
  shortlist: number[] = [];
  private seq = 0;

  constructor(public w: World, public m: Mercado, public clube: number) {}

  private get st() { return this.w.jogadores!; }
  activa(j: number) { return this.negs.find((n) => n.jogador === j && (n.fase === 'clube' || n.fase === 'jogador' || n.fase === 'registo')); }

  // ---------------------------------------------------------------- abrir

  /** Restrição de mercado do fair play (também para o utilizador desde 18/12/2026): só gasta o que vender na janela. */
  verificarFfp(valor: number) {
    const mg = this.m.margemRestricaoFfp(this.clube);
    if (mg !== null && valor > mg) throw new Error(`Restrição de mercado do fair play: nesta janela só podes gastar o que venderes (margem ${fE(Math.max(0, mg))}).`);
  }

  abrir(j: number, tipo: TipoNeg, dia: number): NegUtilizador {
    const w = this.w, st = this.st, m = this.m, c = this.clube;
    if (this.activa(j)) throw new Error('Já estás a negociar este jogador.');
    const vend = st.clube[j];
    if (tipo === 'renovacao') {
      if (vend !== c) throw new Error('Só renovas jogadores do teu clube.');
      if (m.contratos.emprestimo.has(j)) throw new Error('O jogador está emprestado ao teu clube.');
      if ((st.fimContrato[j] - dia) / 365 > RENOVACAO.anos_maximos) throw new Error(`Só se renova com ${RENOVACAO.anos_maximos} anos ou menos de contrato.`);
      const n: NegUtilizador = { id: ++this.seq, tipo, jogador: j, vendedor: c, fase: 'jogador', ronda: 1, tensao: NJ.tensao_inicial, fala: '', inicio: dia,
        pedido: 0, piso: 0, acordo: 0, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [{ dia, texto: 'Proposta de renovação' }] };
      this.paraJogador(n, dia);
      this.negs.push(n);
      return n;
    }
    if (vend === c) throw new Error('O jogador já é do teu clube.');
    if (tipo === 'livre' && vend !== -3) throw new Error('O jogador não está livre.');
    if (tipo !== 'livre' && vend < 0) throw new Error('O jogador não tem clube.');
    if (tipo !== 'livre' && !m.janelaAberta(c, dia)) throw new Error('A janela de transferências está fechada.');
    if (tipo === 'clausula' && !(m.contratos.clausula[j] > 0)) throw new Error('O jogador não tem cláusula de rescisão.');
    if (tipo === 'emprestimo' && m.contratos.emprestimo.has(j)) throw new Error('O jogador já está emprestado.');
    if (tipo === 'emprestimo' && st.fimContrato[j] < fimDeEpoca(w, c, dia + 60, 1)) throw new Error('O contrato do jogador acaba antes do fim do empréstimo.');
    // Proibição de contratar (insolvência ou dívida a clubes e atletas: src/club/proibicao.ts).
    const pb = proibicaoContratar(w.economia, c);
    if (pb) throw new Error(`${pb.texto} Dura ${pb.ate}. Podes vender e emprestar.`);
    const insc = m.inscricaoEntrada(j, c, tipo, true);
    if (insc) throw new Error(`Não o podes inscrever: ${insc}.`);
    if (tipo === 'clausula') this.verificarFfp(m.contratos.clausula[j]);
    // Pedir informação sobre o jogador também o dá a conhecer.
    m.scouting.conhecer(c, j, CONHECIMENTO.ganho_proposta, dia);
    const n: NegUtilizador = {
      id: ++this.seq, tipo, jogador: j, vendedor: tipo === 'livre' ? -1 : vend, fase: 'clube', ronda: 1, tensao: NC.tensao_inicial, fala: '', inicio: dia,
      pedido: 0, piso: 0, acordo: 0, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [],
    };
    const vn = vend >= 0 ? w.clubes[vend].nome : '';
    const recusa = tipo === 'emprestimo' ? this.recusaEmprestimo(j, dia) : null;
    if (recusa) {
      n.fase = 'rompeu'; n.fala = `${vn}: "Não emprestamos: ${recusa}."`;
      n.historico.push({ dia, texto: `Pedido de empréstimo ao ${vn}` }, { dia, texto: `${vn} recusa: ${recusa}` });
      this.negs.push(n);
      return n;
    }
    if (tipo === 'transferencia') {
      const pp = precoPedido(w, m, j, c, dia, m.interessados(j).length + 1);
      n.pedido = pp.preco; n.piso = r4(pp.preco * NC.piso);
      n.fala = `${vn}: "Pedimos ${fE(n.pedido)} à vista."`;
    } else if (tipo === 'emprestimo') {
      n.fala = `${vn}: "Emprestamos se pagarem pelo menos ${Math.round(this.salarioExigido(j) * 100)}% do salário."`;
    } else {
      // Livre ou cláusula: não há negociação com o clube; segue para o jogador.
      n.acordo = tipo === 'clausula' ? m.contratos.clausula[j] : 0;
      this.paraJogador(n, dia);
    }
    n.historico.push({ dia, texto: tipo === 'clausula' ? `Pagas a cláusula de rescisão (${fE(n.acordo)})` : tipo === 'livre' ? 'Abordagem a um jogador livre' : tipo === 'emprestimo' ? `Pedido de empréstimo ao ${vn}` : `Proposta de compra ao ${vn}` });
    this.negs.push(n);
    return n;
  }

  /** Motivo por que o dono não empresta (null = empresta). Empresta os listados, os que o plano manda emprestar e os
   *  excedentes; os outros só se não forem do onze nem titulares do plano e forem jovens. */
  recusaEmprestimo(j: number, dia: number): string | null {
    const st = this.st, d = st.clube[j], m = this.m, plano = m.planos.porClube.get(d);
    if (d < 0 || m.contratos.listado[j] > 0 || plano?.emprestar.includes(j) || m.planos.excedente(d, j)) return null;
    const top = (this.w.plantel[d] ?? []).filter((x) => st.clube[x] === d).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11);
    if (plano?.lugar.get(j)?.titular || top.includes(j)) return 'é titular';
    if (st.idade(j, dia) > NE.recusa_idade_maxima) return 'conta com ele no plantel';
    return null;
  }

  private salarioExigido(j: number, meses = 12): number {
    const st = this.st, d = st.clube[j];
    const top = (this.w.plantel[d] ?? []).filter((x) => st.clube[x] === d).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11);
    return Math.min(1, NE.salario_base + (top.includes(j) ? NE.salario_titular : 0) + NE.salario_por_ano_extra * Math.max(0, meses - 12) / 12);
  }

  /** Contra-proposta do utilizador a um pedido de empréstimo recebido: porque o clube que pede a recusa (null = aceita). */
  recusaContraEmprestimo(n: Negocio, t: PropostaEmprestimo): string | null {
    const ofereceu = n.emprestimo?.salario ?? 1;
    if (t.salario > Math.min(1, ofereceu + NE.contra_salario_margem) + 1e-9) return `paga no máximo ${Math.round(Math.min(1, ofereceu + NE.contra_salario_margem) * 100)}% do salário`;
    if (t.opcao > 0) {
      const valor = valorMercado(this.w, n.jogador, n.dia, this.w.economia!.inflacao);
      const max = (t.obrigacao ? NE.contra_obrigacao_maxima : NE.contra_opcao_maxima) * valor;
      if (t.opcao > max) return `a ${t.obrigacao ? 'obrigação' : 'opção'} de compra vai no máximo a ${fE(r4(max))}`;
      if (t.obrigacao && this.w.economia!.clubes.caixa[n.comprador] < t.opcao) return 'não tem dinheiro para a obrigação de compra';
    }
    return null;
  }

  private papelPedido(j: number, dia: number): Papel {
    const st = this.st, c = this.clube;
    const ordem = this.m.plantel(c).filter((x) => st.ovrNat(x) > st.ovrNat(j)).length;
    return ordem < NJ.ordem_estrela ? 'Estrela' : ordem < NJ.ordem_importante ? 'Importante' : ordem < NJ.ordem_rotacao ? 'Rotação' : st.idade(j, dia) <= NJ.idade_promessa ? 'Promessa' : 'Reserva';
  }

  /** Salário pedido numa mudança (16/12/2026): pelo papel, pelos colegas comparáveis e pelo que ganha agora. */
  private salarioMudanca(j: number, mercado: number, papel: Papel, actual: number, de: number): { sal: number; porque: string } {
    const st = this.st, c = this.clube, S = NJ.salario, o = st.ovrNat(j);
    const pl = this.m.plantel(c).filter((x) => x !== j && st.salario[x] > 0);
    let col = pl.filter((x) => Math.abs(st.ovrNat(x) - o) <= S.colegas_ovr);
    if (col.length < 2) col = pl.filter((x) => Math.abs(st.ovrNat(x) - o) <= S.colegas_ovr_largo);
    const sals = col.map((x) => st.salario[x]).sort((a, b) => a - b);
    const med = sals.length ? sals[Math.floor(sals.length / 2)] : 0;
    const ref = med ? Math.pow(mercado, 1 - S.peso_colegas) * Math.pow(med, S.peso_colegas) : mercado;
    let sal = ref * (S.papel[papel] ?? 1);
    if (actual > 0) {
      const repDe = de >= 0 ? this.w.reputacao[de] : this.w.reputacao[c] - S.salto_rep / 2;
      const salto = Math.min(1, Math.max(0, (this.w.reputacao[c] - repDe) / S.salto_rep)) * (st.oculto(j, 'amb') / 20);
      const piso = actual * (1 + S.aumento_mudanca - S.corte_maximo * salto);
      const tecto = Math.max(actual * (S.tecto[papel] ?? 1.5), S.tecto_mercado * ref, piso);
      sal = Math.min(tecto, Math.max(piso, sal));
    }
    const porque = med ? ` Os colegas com nível parecido ganham à volta de ${fE(r4(med))}${actual > 0 ? `; hoje ganha ${fE(r4(actual))}` : ''}.` : actual > 0 ? ` Hoje ganha ${fE(r4(actual))}.` : '';
    return { sal, porque };
  }

  /** Salário que um jogador livre nos pediria (a lista do mercado mostra o mesmo valor que a negociação). */
  pedidoLivre(j: number, dia: number): number {
    const sal = salarioPedido(this.w, j, this.m.salarioMercado(j, this.clube, dia), dia);
    return r3(Math.min(tectoSalario(this.w, this.clube), this.salarioMudanca(j, sal, this.papelPedido(j, dia), this.m.contratos.salarioAnterior.get(j) ?? 0, -1).sal));
  }

  private paraJogador(n: NegUtilizador, dia: number) {
    const st = this.st, j = n.jogador;
    let sal = salarioPedido(this.w, j, this.m.salarioMercado(j, this.clube, dia), dia);
    const papel = this.papelPedido(j, dia);
    let porque = '';
    // Renovação: nunca pede menos do que ganha, e o descontentamento encarece.
    if (n.tipo === 'renovacao') sal = Math.max(sal, st.salario[j]) * (1 + this.m.contratos.descontentamento[j] / 200);
    else ({ sal, porque } = this.salarioMudanca(j, sal, papel, n.tipo === 'livre' ? (this.m.contratos.salarioAnterior.get(j) ?? 0) : st.salario[j], n.vendedor));
    // Tecto da liga (a renovação nunca pede menos do que ganha).
    sal = r3(Math.min(n.tipo === 'renovacao' ? Math.max(tectoSalario(this.w, this.clube), st.salario[j]) : tectoSalario(this.w, this.clube), sal));
    const premio = r3(NJ.premio * sal);
    const agente = Math.min(premio, r3(Math.max(NJ.agente_fee * n.acordo, NJ.agente_salario * sal)));
    n.pede = { salario: sal, premio, agente, papel };
    n.pede0 = { salario: sal, agente };
    n.fase = 'jogador'; n.ronda = 1; n.tensao = NJ.tensao_inicial;
    n.fala = `Agente de ${st.nomes[j]}: "Ele quer ser ${papel.toLowerCase()} e pede ${fE(sal)} por ano.${porque}"`;
  }

  // ---------------------------------------------------------------- propostas

  /** Avaliação da proposta ao clube (a interface usa a mesma função antes de enviar). */
  avaliarClube(n: NegUtilizador, p: PropostaClube, dia: number) {
    const troca = p.troca !== null ? valorMercado(this.w, p.troca, dia, this.w.economia!.inflacao) : 0;
    return avaliarClube(n.pedido, p, troca);
  }

  propostaClube(id: number, p: PropostaClube, dia: number) {
    const n = this.neg(id, 'clube');
    if (n.tipo !== 'transferencia') throw new Error('Esta negociação não passa pelo clube.');
    if (!(p.valor >= 0)) throw new Error('Escreve um valor.');
    if (!NC.venda_futura_opcoes.includes(p.vendaFutura)) throw new Error('Percentagem de venda futura inválida.');
    if (p.troca !== null && this.st.clube[p.troca] !== this.clube) throw new Error('O jogador da troca tem de ser do teu plantel.');
    this.verificarFfp(p.valor);
    const vn = this.w.clubes[n.vendedor].nome;
    if (this.st.clube[n.jogador] !== n.vendedor) return this.falhar(n, dia, 'O jogador já saiu do clube.');
    const av = this.avaliarClube(n, p, dia);
    n.ultimaClube = p;
    if (av.ok) {
      n.acordo = p.valor;
      n.historico.push({ dia, texto: `${vn} aceita ${fE(p.valor)}${p.vendaFutura ? ` + ${p.vendaFutura}% de venda futura` : ''}${p.troca !== null ? ` + ${this.st.nomes[p.troca]}` : ''}` });
      this.paraJogador(n, dia);
      n.fala = `Acordo com o ${vn} por ${fE(p.valor)}. ${n.fala}`;
      return n;
    }
    const falta = (av.exigido - av.efectivo) / av.exigido;
    n.tensao = Math.min(100, Math.round(n.tensao + NC.tensao_base + falta * NC.tensao_por_falta));
    if (n.tensao >= 100) { n.fase = 'rompeu'; n.fala = `${vn}: "Não há acordo possível. Terminamos aqui."`; n.historico.push({ dia, texto: `${vn} termina a negociação` }); return n; }
    n.ronda++;
    n.pedido = Math.max(n.piso, r4((n.pedido + av.efectivo) / 2));
    n.fala = falta > NC.falta_dura ? `${vn}: "Isso não é sério. Só baixamos para ${fE(n.pedido)}."` : `${vn}: "Estamos perto. Fechamos por ${fE(n.pedido)}."`;
    n.historico.push({ dia, texto: `${vn} recusa ${fE(p.valor)} e pede ${fE(n.pedido)}` });
    return n;
  }

  propostaEmprestimo(id: number, p: PropostaEmprestimo, dia: number) {
    const n = this.neg(id, 'clube');
    if (n.tipo !== 'emprestimo') throw new Error('Não é um pedido de empréstimo.');
    const vn = this.w.clubes[n.vendedor].nome;
    const exig = this.salarioExigido(n.jogador, p.meses);
    const valor = valorMercado(this.w, n.jogador, dia, this.w.economia!.inflacao);
    const opMin = (p.obrigacao ? NE.obrigacao_minima : NE.opcao_minima) * valor;
    const opcaoOk = !p.opcao || p.opcao >= opMin;
    if (p.meses && this.st.fimContrato[n.jogador] < fimEmprestimo(this.w, this.clube, dia, p.meses)) throw new Error('O contrato do jogador acaba antes do fim do empréstimo: escolhe uma duração mais curta.');
    n.emprestimo = { ...p };
    if (p.salario >= exig && opcaoOk) {
      n.historico.push({ dia, texto: `${vn} aceita emprestar (${p.meses ? `${p.meses} meses, ` : ''}${Math.round(p.salario * 100)}% do salário pago por ti${p.opcao ? `, ${p.obrigacao ? 'obrigação' : 'opção'} de compra de ${fE(p.opcao)}` : ''})` });
      return this.registar(n, dia, null);
    }
    n.tensao = Math.min(100, n.tensao + NC.tensao_base * 2);
    if (n.tensao >= 100) { n.fase = 'rompeu'; n.fala = `${vn}: "Não emprestamos."`; return n; }
    n.ronda++;
    n.fala = p.salario < exig ? `${vn}: "Só emprestamos se pagarem ${Math.round(exig * 100)}% do salário."` : `${vn}: "A ${p.obrigacao ? 'obrigação' : 'opção'} de compra tem de ser pelo menos ${fE(r4(opMin))}."`;
    n.historico.push({ dia, texto: `${vn} recusa os termos do empréstimo` });
    return n;
  }

  /** Avaliação da proposta ao jogador (fórmula do protótipo; a interface usa a mesma função). */
  avaliarJogador(n: NegUtilizador, p: PropostaJogador, dia: number) {
    return avaliarJogador(n.pede!, p, valorMercado(this.w, n.jogador, dia, this.w.economia!.inflacao), this.posicao(n.jogador));
  }

  private posicao(j: number) { return ['GR', 'DC', 'DD', 'DE', 'ALD', 'ALE', 'MDC', 'MC', 'MO', 'ED', 'EE', 'PL'][this.st.posNat[j]]; }

  propostaJogador(id: number, p: PropostaJogador, dia: number) {
    const n = this.neg(id, 'jogador');
    if (!NJ.papeis.includes(p.papel) || !NJ.anos_opcoes.includes(p.anos)) throw new Error('Papel ou duração inválidos.');
    if (!(p.salario > 0)) throw new Error('Escreve o salário.');
    const st = this.st, nome = st.nomes[n.jogador];
    const av = this.avaliarJogador(n, p, dia);
    n.ultimaJogador = p;
    if (av.bonusInvalido) { n.fala = `Agente: "Jogos sem sofrer golos é só para guarda-redes e defesas."`; return n; }
    if (av.ok) {
      n.historico.push({ dia, texto: `${nome} aceita: ${fE(p.salario)}/ano, ${p.papel.toLowerCase()}, ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'}` });
      if (n.tipo === 'renovacao') return this.renovar(n, p, dia);
      const u = n.ultimaClube;
      return this.registar(n, dia, { parcelas: u?.parcelas ?? 'vista', vendaFutura: u?.vendaFutura ?? 0, troca: u?.troca ?? null, premio: p.premio, agente: p.agente, anos: p.anos, clausula: p.clausula, bonus: p.bonus }, p);
    }
    n.tensao = Math.min(100, Math.round(n.tensao + NJ.tensao_base + Math.max(0, 1 - av.sc) * NJ.tensao_por_falta));
    if (n.tensao >= 100) { n.fase = 'rompeu_jogador'; n.fala = `Agente: "${nome} não quer vir. Acabaram as conversas."`; n.historico.push({ dia, texto: `${nome} recusa e termina as conversas` }); return n; }
    n.ronda++;
    const pe = n.pede!, p0 = n.pede0!;
    pe.salario = Math.max(r3(p0.salario * NJ.minimo_salario), r4(pe.salario * NJ.cede_salario + p.salario * (1 - NJ.cede_salario)));
    pe.agente = Math.max(r3(p0.agente * NJ.minimo_agente), r4(pe.agente * NJ.cede_agente + p.agente * (1 - NJ.cede_agente)));
    n.fala = !av.agenteOk ? `Agente: "A minha taxa não desce abaixo de ${fE(pe.agente * NJ.agente_minimo)}."`
      : `Agente: "Podemos baixar o salário para ${fE(pe.salario)}${NJ.papeis.indexOf(p.papel) > NJ.papeis.indexOf(pe.papel) ? `, mas ele quer ser ${pe.papel.toLowerCase()}` : ''}."`;
    n.historico.push({ dia, texto: `${nome} recusa; pede agora ${fE(pe.salario)}/ano` });
    return n;
  }

  desistir(id: number, dia: number) {
    const n = this.negs.find((x) => x.id === id);
    if (!n || (n.fase !== 'clube' && n.fase !== 'jogador')) throw new Error('Negociação inexistente ou já terminada.');
    n.fase = 'desistiu'; n.fala = 'Terminaste a negociação.';
    n.historico.push({ dia, texto: 'Terminaste a negociação' });
  }

  private neg(id: number, fase: FaseNeg): NegUtilizador {
    const n = this.negs.find((x) => x.id === id);
    if (!n) throw new Error('Negociação inexistente.');
    if (n.fase !== fase) throw new Error('A negociação não está nesta fase.');
    return n;
  }

  private falhar(n: NegUtilizador, dia: number, motivo: string) {
    n.fase = 'falhou'; n.fala = motivo; n.historico.push({ dia, texto: motivo });
    return n;
  }

  /** Renovação aceite: contrato novo já (salário, anos, papel, cláusula, bónus); prémio e agente pagos agora. */
  private renovar(n: NegUtilizador, p: PropostaJogador, dia: number) {
    const st = this.st, k = this.m.contratos, j = n.jogador, s = this.w.economia!.clubes;
    st.salario[j] = p.salario;
    st.fimContrato[j] = fimDeEpoca(this.w, this.clube, dia + 60, p.anos);
    k.estatuto[j] = ESTATUTOS.indexOf(NJ.estatuto[p.papel]);
    k.descontentamento[j] = 0;
    this.m.bonus(j);
    if (p.clausula > 0) { k.clausula[j] = p.clausula; k.clausulaDesde[j] = dia; }
    if (p.bonus && p.bonus.modo === 'Por cada') { if (p.bonus.tipo === 'Golos') k.bonusGolo[j] = p.bonus.valor; else if (p.bonus.tipo === 'Jogos') k.bonusJogo[j] = p.bonus.valor; else if (p.bonus.tipo === 'Assistências') k.bonusAssist[j] = p.bonus.valor; }
    if (p.premio) s.lancar(this.clube, 'aquisicoes', p.premio);
    if (p.agente) s.lancar(this.clube, 'agentes', p.agente);
    this.m.recalcularFolha(this.clube);
    st.moral[j] = Math.min(20, st.moral[j] + 2);
    n.fase = 'concluida';
    n.fala = `${st.nomes[j]} renovou até ${new Date(st.fimContrato[j] * 864e5).getUTCFullYear()}.`;
    return n;
  }

  /** Acordo completo: o negócio segue para os exames e o registo no motor do mercado (na semana seguinte). */
  private registar(n: NegUtilizador, dia: number, termos: TermosUtilizador | null, p?: PropostaJogador) {
    const m = this.m, st = this.st;
    const neg = m.abrir(n.tipo === 'renovacao' ? 'livre' : n.tipo, n.jogador, this.clube, dia, n.acordo, n.acordo, {} as never);
    if (!neg) return this.falhar(n, dia, 'Já há um negócio aberto por este jogador.');
    neg.estado = 'exames';
    neg.pedido = n.acordo;
    if (p) { neg.salario = p.salario; neg.estatuto = NJ.estatuto[p.papel]; }
    else { neg.salario = st.salario[n.jogador]; }
    if (n.tipo === 'emprestimo') neg.emprestimo = { salario: n.emprestimo!.salario, opcao: n.emprestimo!.opcao, obrigacao: !!n.emprestimo!.opcao && !!n.emprestimo!.obrigacao, ...(n.emprestimo!.meses ? { meses: n.emprestimo!.meses } : {}) };
    neg.util = termos ?? undefined;
    n.negocio = neg.id;
    n.fase = 'registo';
    n.fala = 'Acordo fechado: faltam os exames médicos e o registo.';
    return n;
  }

  /** Semana: estado dos negócios em registo (a shortlist é observada todos os dias, no simulador). */
  semana(segunda: number) {
    const m = this.m;
    for (const n of this.negs) {
      if (n.fase !== 'registo' || n.negocio === null) continue;
      const neg = m.concluidos.find((x) => x.id === n.negocio) ?? m.negocios.find((x) => x.id === n.negocio);
      if (!neg) continue;
      if (neg.estado === 'concluido') { n.fase = 'concluida'; n.fala = `${this.st.nomes[n.jogador]} é jogador do clube.`; n.historico.push({ dia: neg.dia, texto: neg.rondas.at(-1)?.texto ?? 'Negócio concluído' }); }
      else if (neg.estado === 'falhou') { n.fase = 'falhou'; n.fala = `O negócio caiu: ${neg.motivo ?? ''}`; n.historico.push({ dia: neg.dia, texto: n.fala }); }
    }
  }

  /** Conhecimento diário da shortlist: 5–10% por dia, pela qualidade dos olheiros (o melhor e quantos são). */
  ganhoDiarioShortlist(): number {
    const olheiros = (this.w.economia?.staff.porClube[this.clube] ?? []).filter((x) => x.cargo === 'olheiro');
    if (!olheiros.length) return SL.diario[0];
    const q = Math.max(...olheiros.map((o) => o.atributos.avaliacao ?? o.nivel));
    const g = SL.diario[0] + ((SL.diario[1] - SL.diario[0]) * (Math.min(20, Math.max(1, q)) - 1)) / 19 + SL.por_olheiro_extra * (olheiros.length - 1);
    return Math.min(SL.diario[1], g);
  }

  /** Observações da shortlist em `dias` dias a partir de `dia` (todos os jogadores da lista); o simulador chama-a todos os dias. */
  observarShortlist(dia: number, dias: number) {
    const c = this.clube, st = this.st;
    this.shortlist = this.shortlist.filter((j) => st.clube[j] !== -2 && st.clube[j] !== c);
    const g = this.ganhoDiarioShortlist();
    // Pontos inteiros por dia com a média exacta (ex.: 7,4 → 7, 7, 8, 7, 8…), pelo dia absoluto.
    for (let d = 0; d < dias; d++) { const k = dia + d, inc = Math.floor(g * (k + 1)) - Math.floor(g * k); for (const j of this.shortlist) this.m.scouting.conhecer(c, j, inc, k, true); }
  }

  /** Avisos do mercado (Bloco D): o que aconteceu sem decisão do utilizador (venda futura recebida, recompra exercida,
   *  cláusula paga, opção de compra, direitos que vêm com um reforço). Reconstroem-se no replay dos comandos. */
  avisos: { dia: number; texto: string }[] = [];
  avisar(dia: number, texto: string) { this.avisos.push({ dia, texto }); if (this.avisos.length > 60) this.avisos.shift(); }

  /** Eventos do mercado para a interface: uma frase e uma decisão (ofertas recebidas e recompras à espera), mais os avisos
   *  dos últimos x dias. */
  eventos(dia: number, dias = 60): EventoMercado[] {
    const w = this.w, st = this.st, m = this.m, M = (x: number) => fE(x);
    const out: EventoMercado[] = [];
    for (const n of m.negocios) if (n.vendedor === this.clube && n.aguardaUtilizador && n.estado === 'oferta') out.push({
      tipo: 'oferta', dia: n.dia, ref: n.id, decisoes: ['aceitar', 'recusar', 'contra'],
      texto: n.tipo === 'emprestimo' ? `O ${w.clubes[n.comprador].nome} pede ${st.nomes[n.jogador]} emprestado (${termosEmprestimoTexto(n.emprestimo)}).` : `O ${w.clubes[n.comprador].nome} oferece ${M(n.oferta)} por ${st.nomes[n.jogador]}.`,
    });
    for (const p of this.recomprasPendentes()) out.push({
      tipo: 'recompra', dia, ref: p.negocio, decisoes: ['exercer', 'recusar'],
      texto: `O ${w.clubes[p.comprador].nome} vai comprar ${st.nomes[p.jogador]} por ${M(p.oferta)}; tens a recompra por ${M(p.preco)} até ${new Date(p.ate * 864e5).toLocaleDateString("pt-PT", { timeZone: "UTC" })}.`,
    });
    for (const a of this.avisos) if (dia - a.dia <= dias) out.push({ tipo: 'aviso', dia: a.dia, ref: null, decisoes: [], texto: a.texto });
    return out;
  }

  /** Resposta a uma oferta recebida (a IA espera; sem resposta em N dias desiste). */
  /** Recompras do utilizador: decisões tomadas (id do negócio do outro clube → exercer ou não). */
  recompras = new Map<number, 'exercer' | 'recusar'>();

  /** Notificação de recompra (Prompt 6): um clube vai comprar um jogador sobre o qual o utilizador tem a recompra. */
  respostaRecompra(n: Negocio, d: Direito, dia: number): 'aguarda' | 'exercer' | 'recusar' {
    void d; void dia;
    const r = this.recompras.get(n.id);
    if (r) { this.recompras.delete(n.id); return r; }
    return 'aguarda';
  }

  /** Recompras à espera de decisão do utilizador (dados para a interface: uma frase e uma decisão). */
  recomprasPendentes(): { negocio: number; jogador: number; comprador: number; oferta: number; preco: number; ate: number }[] {
    return this.m.negocios.filter((n) => n.estado === 'recompra').flatMap((n) => {
      const d = this.m.direitos.recompra(n.jogador, n.dia);
      return d && d.clube === this.clube ? [{ negocio: n.id, jogador: n.jogador, comprador: n.comprador, oferta: n.oferta, preco: d.preco, ate: n.recompraAte ?? n.dia }] : [];
    });
  }

  decidirRecompra(id: number, exercer: boolean) {
    if (!this.recomprasPendentes().some((p) => p.negocio === id)) throw new Error('Não há recompra pendente nesse negócio.');
    this.recompras.set(id, exercer ? 'exercer' : 'recusar');
  }

  respostaOferta(n: Negocio): RespostaOferta | 'aguarda' | 'expirou' {
    const r = this.respostas.get(n.id);
    if (r) { this.respostas.delete(n.id); return r; }
    if (n.dia - n.inicio > OR.espera_dias) return 'expirou';
    return 'aguarda';
  }

  responder(id: number, r: RespostaOferta) {
    const n = this.m.negocios.find((x) => x.id === id && x.vendedor === this.clube && x.estado === 'oferta');
    if (!n) throw new Error('A oferta já não está activa.');
    if (typeof r === 'object' && 'emprestimo' in r) {
      if (n.tipo !== 'emprestimo') throw new Error('Não é um pedido de empréstimo.');
      const t = r.emprestimo;
      if (!(t.salario >= 0 && t.salario <= 1) || (t.meses !== undefined && !NE.duracoes.includes(t.meses)) || !(t.opcao >= 0)) throw new Error('Termos do empréstimo inválidos.');
      if (this.st.fimContrato[n.jogador] < fimEmprestimo(this.w, n.comprador, n.dia, t.meses)) throw new Error('O contrato do jogador acaba antes do fim do empréstimo: escolhe uma duração mais curta.');
    } else if (typeof r === 'object' && !(r.contra > n.oferta)) throw new Error('A contra-proposta tem de ser maior do que a oferta.');
    this.respostas.set(id, r);
    n.aguardaUtilizador = false;
  }

  listar(j: number, listado: boolean) {
    if (this.st.clube[j] !== this.clube) throw new Error('O jogador não é do teu clube.');
    this.m.contratos.listado[j] = listado ? 1 : 0;
  }

  /** Números pedidos pelas estrelas que chegaram (jogador → número que quer), até o utilizador decidir (17/12/2026). */
  pedidosNumero = new Map<number, number>();
  pedidoNumero(j: number, n: number, dono: number, dia: number) {
    this.pedidosNumero.set(j, n);
    this.avisar(dia, `${this.st.nomes[j]} pede a camisola ${n}, que é de ${this.st.nomes[dono]}. Decide na ficha do jogador (Acções › Mudar número).`);
  }
  /** Muda o número de j (comando do utilizador): quem o tinha perde moral; quem recebe o número que pediu ganha. */
  mudarNumero(j: number, n: number, dia: number) {
    const dono = mudarNumero(this.w, this.clube, j, n, dia);
    if (this.pedidosNumero.get(j) === n) { this.st.moral[j] = Math.min(20, this.st.moral[j] + NUMEROS.ganho_pedido); this.pedidosNumero.delete(j); }
    if (dono >= 0) this.avisar(dia, `${this.st.nomes[j]} fica com a camisola ${n}; ${this.st.nomes[dono]} muda para a ${this.st.numero[dono]} e não gostou.`);
  }

  /** Devolver um emprestado com lesão grave ao clube dono (17/12/2026). */
  impedimentoDevolver(j: number, dia: number): string | null {
    const em = this.m.contratos.emprestimo.get(j);
    if (!em || this.st.clube[j] !== this.clube) return 'Não está emprestado ao teu clube.';
    if (!lesaoGrave(this.w, j, dia)) return `Só com lesão de ${EMPRESTIMOS.devolucao_lesao_dias} dias ou mais.`;
    return null;
  }
  devolver(j: number, dia: number) {
    const imp = this.impedimentoDevolver(j, dia);
    if (imp) throw new Error(imp);
    const dono = this.m.contratos.emprestimo.get(j)!.dono;
    this.m.devolverEmprestado(j, dia);
    this.avisar(dia, `${this.st.nomes[j]} voltou ao ${this.w.clubes[dono].nome} (lesão grave).`);
  }

  /** Custo de rescindir o contrato de j (o salário que falta, pela fracção de NEG_RESCISAO). */
  custoRescisao(j: number, dia: number): number {
    return Math.round(NEG_RESCISAO.fraccao_salario * Math.max(0, (this.st.fimContrato[j] - dia) / 365) * this.st.salario[j]);
  }

  /** Porque não se pode rescindir com j (null = pode). */
  impedimentoRescisao(j: number): string | null {
    if (this.st.clube[j] !== this.clube) return 'O jogador não é do teu clube.';
    if (this.m.contratos.emprestimo.has(j)) return 'Está emprestado ao teu clube: não se rescinde.';
    if (this.activa(j)) return 'Há uma negociação aberta com este jogador.';
    return null;
  }

  /** Rescinde o contrato (17/12/2026): o clube paga a indemnização, o jogador sai do plantel (ou dos escalões) e fica livre. */
  rescindir(j: number, dia: number) {
    const imp = this.impedimentoRescisao(j);
    if (imp) throw new Error(imp);
    const w = this.w, c = this.clube, custo = this.custoRescisao(j, dia);
    w.economia!.clubes.lancar(c, 'indemnizacoes', custo);
    for (const n of this.m.interessados(j)) this.m.falhar(n, `${this.st.nomes[j]} rescindiu com o clube`);
    w.academia?.sair(j);
    w.plantel[c] = w.plantel[c].filter((x) => x !== j);
    this.paraEmprestar = this.paraEmprestar.filter((x) => x !== j);
    this.m.tornarLivre(j, dia);
    this.m.recalcularFolha(c);
    this.avisar(dia, `Contrato de ${this.st.nomes[j]} rescindido: o clube pagou ${(custo / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 2 })} M€ de indemnização.`);
  }

  /** Jogadores do utilizador disponíveis para empréstimo: os clubes pedem-nos e o mercado procura-lhes destino. */
  paraEmprestar: number[] = [];
  emprestar(j: number, sim: boolean) {
    if (this.st.clube[j] !== this.clube) throw new Error('O jogador não é do teu clube.');
    if (sim && this.m.contratos.emprestimo.has(j)) throw new Error('O jogador está emprestado ao teu clube.');
    this.paraEmprestar = this.paraEmprestar.filter((x) => x !== j);
    if (sim) this.paraEmprestar.push(j);
  }

  marcar(j: number, sim: boolean) {
    if (sim) {
      if (this.shortlist.includes(j)) return;
      if (this.shortlist.length >= SL.maximo) throw new Error(`A shortlist está cheia (${SL.maximo}).`);
      if (this.st.clube[j] === this.clube) throw new Error('O jogador já é do teu clube.');
      this.shortlist.push(j);
    } else this.shortlist = this.shortlist.filter((x) => x !== j);
  }
}

export { ESTATUTOS };
