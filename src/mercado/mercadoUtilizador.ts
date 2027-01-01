// Mercado do clube do utilizador (Prompt 5, A3): negociações ronda a ronda com o clube vendedor e com o jogador/agente,
// como no protótipo aprovado; pedidos de empréstimo; ofertas recebidas à espera de resposta; listagens e shortlist.
// Tudo determinístico (sem sorteios): as respostas dependem só do estado do mundo e das propostas, por isso os comandos
// gravados reproduzem as mesmas negociações ao carregar.
import { BOM_SENSO } from '../config/bomSenso.ts';
import { eEstrela, naoEmpresta, naoVende, precoMinimo } from './bomSenso.ts';
import { limiteFifa, oferecerA, renovarAnuncio, sincronizarAnuncios, sugestoes, type Condicoes } from './listados.ts';
import { LISTADOS as L35 } from '../config/listados.ts';
import { conselhoPreco, eNegociacao, factorSalarios, nivelFicha, rondasNegociador } from '../staff/efeitos.ts';
import { NEGOCIACAO_STAFF as NS } from '../config/staffEfeitos.ts';
import { proibicaoContratar } from '../club/proibicao.ts';
import { elegivel, recusaPolitica, soPelaClausula } from './politicaClube.ts';
import type { Direito } from './direitos.ts';
import type { Emprestimo } from './contratos.ts';
import { RENOVACAO } from '../config/negociacaoUtilizador.ts';
import { fimDeEpoca, fimEmprestimo, fimRenovacao, tectoSalario } from '../economia/contratos.ts';
import { NEG_CLUBE as NC, NEG_EMPRESTIMO as NE, NEG_JOGADOR as NJ, NEG_RESCISAO, OFERTAS_RECEBIDAS as OR, SHORTLIST as SL } from '../config/negociacaoUtilizador.ts';
import { CONHECIMENTO } from '../config/scouting.ts';
import { ESTATUTOS, EMPRESTIMOS, CONTRATO, FIM_CONTRATO } from '../config/contratosJogador.ts';
import { lesaoGrave } from './emprestados.ts';
import { mudarNumero, numeroDe } from '../players/numeros.ts';
import { NUMEROS } from '../config/numeros.ts';
import { valorMercado, precoPedido } from './valor.ts';
import { planearDireitos } from './direitos.ts';
import { DIREITOS } from '../config/contratosJogador.ts';
import { aleatorio } from '../engine/decision/rng.ts';
import { salarioPedido } from './decisaoJogador.ts';
import { POSICOES } from '../config/papeis.ts';
import { Rng } from '../core/rng.ts';
import { DECISAO, INTERESSE_VENDA as IV } from '../config/decisaoJogador.ts';
import type { Mercado, Negocio } from './mercado.ts';
import { K_MIN } from './mercado.ts';
import type { World } from '../engine/world.ts';

export type Papel = (typeof NJ.papeis)[number];
/** `opcao`: contrato com um emprestado para exercer a opção de compra; `novo_contrato`: contrato de quem chegou por obrigação
 *  de compra (31/12/2026). */
export type TipoNeg = 'transferencia' | 'emprestimo' | 'livre' | 'clausula' | 'renovacao' | 'pre_contrato' | 'opcao' | 'novo_contrato';
export type FaseNeg = 'clube' | 'jogador' | 'registo' | 'concluida' | 'rompeu' | 'rompeu_jogador' | 'desistiu' | 'falhou';

/** Evento do mercado do utilizador: uma frase e as decisões possíveis (nenhuma, num aviso). */
export interface EventoMercado { tipo: 'oferta' | 'recompra' | 'aviso'; dia: number; ref: number | null; decisoes: string[]; texto: string }

export interface PropostaClube { valor: number; vendaFutura: number; parcelas: string; troca: number | null }
/** Termos de um empréstimo (17/12/2026): % do salário paga por quem recebe, cláusula de compra (0 = sem; obrigatória ou
 *  opcional) e duração em meses (6 a 24; sem ela, até ao fim da época). */
export interface PropostaEmprestimo { salario: number; opcao: number; obrigacao?: boolean; meses?: number; /** % de futura venda se comprarem (pontos; 01/01/2027). */ vendaFutura?: number }
export type RespostaOferta = 'aceitar' | 'recusar' | { contra: number; /** % de futura venda que pedimos (pontos; 01/01/2027). */ vendaFutura?: number } | { emprestimo: PropostaEmprestimo };
export interface Bonus { tipo: (typeof NJ.bonus_tipos)[number]; modo: (typeof NJ.bonus_modos)[number]; n: number; valor: number }
export interface PropostaJogador { papel: Papel; anos: number; salario: number; premio: number; agente: number; clausula: number; bonus: Bonus | null }

/** Termos acordados pelo utilizador, levados pelo Negocio até ao registo. `trocaEntregue`: o jogador da troca já passou
 *  para o vendedor no fecho do acordo (volta se o negócio cair). */
export interface TermosUtilizador {
  parcelas: string; vendaFutura: number; troca: number | null; premio: number; agente: number; anos: number; clausula: number; bonus: Bonus | null;
  trocaEntregue?: boolean;
}

/** Exigências do clube vendedor numa contra-proposta (18/12/2026): % mínima de venda futura, fracção mínima à vista
 *  (pagando a prazo) e o jogador que pede na troca (sugestão: o utilizador pode aceitar, recusar ou oferecer outro). */
export interface ExigeClube { vendaFutura: number; vista: number; troca: number | null }
/** Exigências do agente (18/12/2026): prémio de assinatura mínimo, bónus "por cada" mínimo, cláusula de rescisão
 *  (obrigatória até um máximo, ou só um máximo). */
export interface ExigeJogador { premio?: number; bonus?: { tipo: Bonus['tipo']; valor: number }; clausula?: { obrigatoria: boolean; maximo: number; /** Salário com que abdica da exigência (01/01/2027); ausente = não abdica. */ sem?: number } }

const UNIDADE_BONUS: Record<string, string> = { Golos: 'golo', Jogos: 'jogo', 'Assistências': 'assistência', 'Jogos sem sofrer golos': 'jogo sem sofrer golos' };

/** Exigências do agente que a proposta não cumpre (em texto). */
export function faltasJogador(ex: ExigeJogador | undefined, p: PropostaJogador): string[] {
  const f: string[] = [];
  if (!ex) return f;
  if (ex.premio && p.premio < ex.premio - 1) f.push(`prémio de assinatura de ${fE(ex.premio)}`);
  if (ex.bonus && !(p.bonus && p.bonus.tipo === ex.bonus.tipo && p.bonus.modo === 'Por cada' && p.bonus.valor >= ex.bonus.valor - 1)) f.push(`bónus de ${fE(ex.bonus.valor)} por cada ${UNIDADE_BONUS[ex.bonus.tipo]}`);
  if (ex.clausula) {
    const c = p.clausula, mx = ex.clausula.maximo, sem = ex.clausula.sem;
    if ((ex.clausula.obrigatoria ? !(c > 0 && c <= mx + 1) : c > mx + 1) && !(sem && p.salario >= sem - 1)) f.push((ex.clausula.obrigatoria ? `cláusula de rescisão de no máximo ${fE(mx)}` : mx > 0 ? `cláusula de rescisão retirada ou de no máximo ${fE(mx)}` : 'sem cláusula de rescisão')
      + (sem ? ` (ou ${fE(sem)} por ano ${ex.clausula.obrigatoria ? 'sem ela ou com uma mais alta' : 'para a incluir'})` : ''));
  }
  return f;
}

export interface NegUtilizador {
  id: number; tipo: TipoNeg; jogador: number; vendedor: number; fase: FaseNeg;
  ronda: number; tensao: number; fala: string; inicio: number;
  /** O director desportivo já segurou a conversa uma vez; intervalo de valor justo que ele aconselha (Prompt 31). */
  rondaExtra?: boolean; conselho?: [number, number];
  /** Clube: pedido actual e piso; acordo (valor fechado). */
  pedido: number; piso: number; acordo: number;
  ultimaClube: PropostaClube | null;
  emprestimo: PropostaEmprestimo | null;
  /** O que o jogador pede (actualizado a cada recusa) e o pedido inicial (para o mínimo). */
  pede: { salario: number; premio: number; agente: number; papel: Papel; exige?: ExigeJogador } | null;
  pede0: { salario: number; agente: number } | null;
  ultimaJogador: PropostaJogador | null;
  negocio: number | null;
  historico: { dia: number; texto: string }[];
  /** Contra-propostas do clube (18/12/2026): exigências actuais e jogadores recusados na troca. */
  exige?: ExigeClube | null;
  recusadas?: number[];
  /** Cláusula de rescisão (21/12/2026): a que o rascunho propõe de início (a actual na renovação, a da lei em Espanha,
   *  a sugerida pelo agente) e a que o agente sugere e ainda pode deixar cair. */
  clausulaInicial?: number;
  sugereClausula?: number;
}

/** Termos de um empréstimo numa frase (duração, % do salário, cláusula de compra). */
export function termosEmprestimoTexto(t: { salario: number; opcao: number; obrigacao?: boolean; meses?: number; taxa?: number; minutos?: number; chamar?: boolean; vendaFutura?: number } | undefined | null): string {
  if (!t) return 'até ao fim da época';
  return `${t.meses ? `${t.meses} meses` : 'até ao fim da época'} · paga ${Math.round(t.salario * 100)}% do salário${t.opcao ? ` · ${t.obrigacao ? 'obrigação' : 'opção'} de compra de ${fE(t.opcao)}${t.vendaFutura ? ` com ${t.vendaFutura}% de futura venda` : ''}` : ''}${t.taxa ? ` · taxa de ${fE(t.taxa)}` : ''}${t.minutos ? ` · ${Math.round(100 * t.minutos)}% dos minutos` : ''}${t.chamar ? ' · podes chamá-lo em Janeiro' : ''}`;
}

const fE = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;
const r4 = (x: number) => Math.round(x / 1e4) * 1e4;
const r3 = (x: number) => Math.round(x / 1e3) * 1e3;

/** Proposta ao clube: o vendedor exige o pedido, menos a venda futura, mais o extra das parcelas; a troca conta x do valor.
 *  Com exigências (18/12/2026), a proposta tem também de as cumprir (faltas em texto). */
export function avaliarClube(pedido: number, p: PropostaClube, valorTroca: number, exige?: ExigeClube | null) {
  const parc = NC.parcelas.find((x) => x.id === p.parcelas) ?? NC.parcelas[0];
  const troca = p.troca !== null ? NC.troca_valor * valorTroca : 0;
  const efectivo = p.valor + troca;
  const exigido = pedido * (1 - p.vendaFutura * NC.venda_futura_por_ponto) * (1 + parc.extra);
  const faltas: string[] = [];
  if (exige?.vendaFutura && p.vendaFutura < exige.vendaFutura) faltas.push(`${exige.vendaFutura}% de venda futura`);
  if (exige?.vista && parc.n > 0 && parc.vista < exige.vista - 1e-9) faltas.push(`pelo menos ${Math.round(exige.vista * 100)}% à vista`);
  return { efectivo, exigido, troca, faltas, ok: efectivo >= exigido - 1 && !faltas.length };
}

/** Proposta ao jogador: salário pesa mais; o agente bloqueia abaixo de x da taxa; papel abaixo do pedido custa; cláusula até
 *  N × o valor agrada; bónus ajuda pouco. Aceita com pontuação ≥ 1. */
export function avaliarJogador(pe: { salario: number; premio: number; agente: number; papel: Papel; exige?: ExigeJogador }, p: PropostaJogador, valor: number, posicao: string) {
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
  const faltas = faltasJogador(pe.exige, p);
  return { sc, agenteOk, bonusInvalido, faltas, ok: agenteOk && !bonusInvalido && sc >= 1 && !faltas.length };
}

export class MercadoUtilizador {
  negs: NegUtilizador[] = [];
  /** Respostas às ofertas recebidas (id do Negocio da IA → resposta). */
  respostas = new Map<number, RespostaOferta>();
  shortlist: number[] = [];
  /** Agentes dos jogadores no último ano de contrato (21/12/2026): quando avisaram e se já oferecem o jogador. */
  agente = new Map<number, { fim: number; dia: number; oferecido: boolean }>();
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
      // 21/12/2026: com mais de 2 anos de contrato o agente nem conversa; uma estrela acima do nível do clube quer sair.
      if ((st.fimContrato[j] - dia) / 365 > RENOVACAO.anos_maximos) throw new Error(`Agente de ${st.nomes[j]}: "Ainda falta algum tempo de contrato, o meu cliente ainda não pensa em falar sobre uma possível renovação."`);
      if (m.querSair(j, c, dia)) throw new Error(`Agente de ${st.nomes[j]}: "O meu cliente quer um desafio num clube mais forte. Não vai renovar."`);
      if (m.comprometido(j)) throw new Error(`${st.nomes[j]} já assinou um pré-contrato com o ${w.clubes[m.contratos.preContrato[j]].nome}: sai no fim do contrato.`);
      const n: NegUtilizador = { id: ++this.seq, tipo, jogador: j, vendedor: c, fase: 'jogador', ronda: 1, tensao: NJ.tensao_inicial, fala: '', inicio: dia,
        pedido: 0, piso: 0, acordo: 0, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [{ dia, texto: 'Proposta de renovação' }] };
      this.paraJogador(n, dia);
      this.negs.push(n);
      return n;
    }
    if (tipo === 'opcao') return this.abrirOpcao(j, dia);
    if (tipo === 'novo_contrato') {
      if (vend !== c || !this.negs.some((x) => x.jogador === j && x.tipo === 'novo_contrato')) throw new Error('O contrato dele não está em aberto.');
      return this.contratoDepoisDaCompra(j, c, dia);
    }
    if (vend === c) throw new Error('O jogador já é do teu clube.');
    if (m.comprometido(j, c)) throw new Error(`${st.nomes[j]} já assinou um pré-contrato com o ${w.clubes[m.contratos.preContrato[j]].nome}.`);
    if (tipo === 'pre_contrato') return this.abrirPreContrato(j, dia);
    { const em = m.contratos.emprestimo.get(j); if (em) throw new Error(`O jogador está emprestado (pelo ${w.clubes[em.dono]?.nome ?? '—'} ao ${vend >= 0 ? w.clubes[vend].nome : '—'}, até ${new Date(em.ate * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}).`); }
    if ((tipo === 'transferencia' || tipo === 'clausula') && m.vendivelEm(j) > dia) throw new Error(`O jogador foi contratado há menos de 6 meses: só pode ser vendido a partir de ${new Date(m.vendivelEm(j) * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}.`);
    if (tipo === 'livre' && vend !== -3) throw new Error('O jogador não está livre.');
    if (tipo !== 'livre' && vend < 0) throw new Error('O jogador não tem clube.');
    if (tipo !== 'livre' && !m.janelaAberta(c, dia)) throw new Error('A janela de transferências está fechada.');
    if (tipo === 'clausula' && !(m.contratos.clausula[j] > 0)) throw new Error('O jogador não tem cláusula de rescisão.');
    if (tipo === 'emprestimo' && m.contratos.emprestimo.has(j)) throw new Error('O jogador já está emprestado.');
    if (tipo === 'emprestimo' && st.fimContrato[j] < fimDeEpoca(w, c, dia + 60, 1)) throw new Error('O contrato do jogador acaba antes do fim do empréstimo.');
    // Proibição de contratar (insolvência ou dívida a clubes e atletas: src/club/proibicao.ts).
    const pb = proibicaoContratar(w.economia, c);
    if (pb) throw new Error(`${pb.texto} Dura ${pb.ate}. Podes vender e emprestar.`);
    { const pol = recusaPolitica(w, c, j); if (pol) throw new Error(`Não o podes contratar: ${pol}.`); }
    const insc = m.inscricaoEntrada(j, c, tipo, true);
    if (insc) throw new Error(`Não o podes inscrever: ${insc}.`);
    if (tipo === 'clausula') this.verificarFfp(m.contratos.clausula[j]);
    // Pedir informação sobre o jogador também o dá a conhecer.
    m.scouting.conhecer(c, j, CONHECIMENTO.ganho_proposta, dia);
    const n: NegUtilizador = {
      id: ++this.seq, tipo, jogador: j, vendedor: tipo === 'livre' ? -1 : vend, fase: 'clube', ronda: 1, tensao: NC.tensao_inicial, fala: '', inicio: dia,
      pedido: 0, piso: 0, acordo: 0, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [],
      exige: null, recusadas: [],
    };
    const vn = vend >= 0 ? w.clubes[vend].nome : '';
    { const f = tipo === 'emprestimo' ? limiteFifa(this.m, j, this.st.clube[j], this.clube, dia) : null; if (f) throw new Error(`Não é possível: ${f}.`); }
    const recusa = tipo === 'emprestimo' ? this.recusaEmprestimo(j, dia) : null;
    if (recusa) {
      n.fase = 'rompeu'; n.fala = `${vn}: "Não emprestamos: ${recusa}."`;
      n.historico.push({ dia, texto: `Pedido de empréstimo ao ${vn}` }, { dia, texto: `${vn} recusa: ${recusa}` });
      this.negs.push(n);
      return n;
    }
    // Vendedor já no plantel mínimo (01/01/2027): di-lo logo, em vez de o negócio cair no registo depois de tudo acordado.
    if (tipo === 'transferencia' && m.contratos.listado[j] !== 3 && m.plantel(vend).length <= K_MIN) {
      n.fase = 'rompeu'; n.fala = `${vn}: "Não vendemos: temos o plantel no mínimo e não podemos perder mais ninguém."`;
      n.historico.push({ dia, texto: `Proposta de compra ao ${vn}` }, { dia, texto: `${vn} recusa vender: plantel no mínimo` });
      this.negs.push(n);
      return n;
    }
    // Interesse do jogador (19/12/2026): se não quer vir, o clube nem negocia; se quer sair, pressiona e o preço desce.
    const it = tipo === 'transferencia' && m.contratos.listado[j] !== 3 ? m.interesseJogador(j, c, dia, tipo) : null;
    if (it && m.recusaVenda(it, j, c, dia)) {
      const porque = it.semEspaco ? `${st.nomes[j]} não vê espaço no teu plantel` : `${st.nomes[j]} não quer ir para o ${w.clubes[c].nome}`;
      n.fase = 'rompeu'; n.fala = `${vn}: "Não vendemos: ${porque}."`;
      n.historico.push({ dia, texto: `Proposta de compra ao ${vn}` }, { dia, texto: `${vn} recusa vender: ${porque}` });
      this.negs.push(n);
      return n;
    }
    // Bom senso (01/01/2027): rivais, estrelas, jóias e o único guarda-redes quase nunca se vendem, mesmo com pressão do jogador.
    const nv = tipo === 'transferencia' ? naoVende(w, m, j, c, dia) : null;
    if (nv) {
      n.fase = 'rompeu'; n.fala = `${vn}: "Não há negócio: o clube ${nv}."`;
      n.historico.push({ dia, texto: `Proposta de compra ao ${vn}` }, { dia, texto: `${vn} recusa: o clube ${nv}${m.contratos.clausula[j] > 0 ? ' (só pela cláusula de rescisão)' : ''}` });
      this.negs.push(n);
      return n;
    }
    // Cláusula de rescisão (26/12/2026): o clube não pode recusar, mas o jogador pode não ter interesse. Nada se paga.
    const semInt = tipo === 'clausula' ? m.semInteresseClausula(j, c, dia) : null;
    if (semInt) {
      n.fase = 'rompeu'; n.fala = `${st.nomes[j]} não tem interesse em juntar-se ao ${w.clubes[c].nome}: ${semInt}.`;
      n.historico.push({ dia, texto: `Ofereces a cláusula de rescisão (${fE(m.contratos.clausula[j])})` }, { dia, texto: `${st.nomes[j]} recusa: ${semInt}. A cláusula não é paga` });
      this.negs.push(n);
      return n;
    }
    if (tipo === 'transferencia') {
      const pp = precoPedido(w, m, j, c, dia, m.interessados(j).length + 1);
      n.pedido = Math.max(it?.quer ? r4(pp.preco * (1 - (eEstrela(w, m, j, dia) ? BOM_SENSO.estrela.pressao : IV.desconto_pressao))) : pp.preco, precoMinimo(w, m, j, dia, pp.valor)); n.piso = r4(n.pedido * (soPelaClausula(w, m, j, dia) ? 1 : NC.piso));
      n.fala = `${vn}: "${it?.quer ? `${st.nomes[j]} quer sair e pressiona-nos. ` : ''}Pedimos ${fE(n.pedido)} à vista."`;
      const cp = conselhoPreco(w, c, j, pp.preco, dia); if (cp) n.conselho = [r4(cp[0]), r4(cp[1])];
      this.fugaInteresse(n, dia);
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

  /** Um director fraco deixa saber cedo do interesse: às vezes aparece um rival a sério (Prompt 31). */
  private fugaInteresse(n: NegUtilizador, dia: number) {
    const w = this.w, m = this.m, st = this.st, c = this.clube, e = eNegociacao(w, c);
    if (e >= 0 || aleatorio(`${w.semente}|fuga|${n.id}|${n.jogador}`) >= NS.fuga * -e || !m.janelaAberta(c, dia)) return;
    const j = n.jogador, orc = w.economia!.clubes.orcTransferencias;
    const cand = w.clubes.map((_, k) => k).filter((k) => k !== c && k !== n.vendedor && w.liga[k] >= 0 && Math.abs(w.reputacao[k] - w.reputacao[c]) <= NS.fuga_reputacao && orc[k] >= n.pedido && m.janelaAberta(k, dia) && !!m.planos.porClube.get(k)?.necessidades.some((x) => x.pos === POSICOES[st.posNat[j]]));
    if (!cand.length) return;
    const r = cand[Math.floor(aleatorio(`${w.semente}|fuga-rival|${n.id}`) * cand.length)];
    const ne = m.abrir('transferencia', j, r, dia + 1, r4(n.pedido * NS.fuga_oferta), r4(n.pedido), new Rng(n.id));
    if (!ne) return;
    ne.porque = 'soube do interesse de outro clube';
    n.historico.push({ dia, texto: `O nosso interesse soube-se cedo: o ${w.clubes[r].nome} também avançou por ${st.nomes[j]}` });
  }

  /** Motivo por que o dono não empresta (null = empresta). Empresta os listados, os que o plano manda emprestar e os
   *  excedentes; os outros só se não forem do onze nem titulares do plano e forem jovens. */
  recusaEmprestimo(j: number, dia: number): string | null {
    const st = this.st, d = st.clube[j], m = this.m, plano = m.planos.porClube.get(d);
    { const jo = d >= 0 ? naoEmpresta(this.w, m, j, dia) : null; if (jo) return jo; }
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

  /** % de futura venda (pontos) que o comprador aceita dar-nos por j, no máximo; 0 se já não a podemos ter. */
  maxVendaFutura(j: number, comprador: number, dia: number): number {
    const V = NC.venda_futura_comprador, st = this.st, idade = st.idade(j, dia);
    if (!this.m.direitos.podeTer(j, this.clube)) return 0;
    const x = V.base + (V.arquetipo[this.w.economia!.ia?.arquetipo[comprador] ?? ''] ?? 0)
      + (idade <= V.jovem_idade && st.pot[j] - st.ovrNat(j) >= V.jovem_margem ? V.jovem : 0) + (idade >= V.veterano_idade ? V.veterano : 0);
    return Math.max(V.minimo, Math.min(V.maximo, x));
  }

  /** Contra-proposta do utilizador a um pedido de empréstimo recebido: porque o clube que pede a recusa (null = aceita). */
  recusaContraEmprestimo(n: Negocio, t: PropostaEmprestimo): string | null {
    const ofereceu = n.emprestimo?.salario ?? 1;
    if (t.salario > Math.min(1, ofereceu + NE.contra_salario_margem) + 1e-9) return `paga no máximo ${Math.round(Math.min(1, ofereceu + NE.contra_salario_margem) * 100)}% do salário`;
    if (t.opcao > 0) {
      const valor = valorMercado(this.w, n.jogador, n.dia, this.w.economia!.inflacao);
      const vf = t.vendaFutura ?? 0, lim = this.maxVendaFutura(n.jogador, n.comprador, n.dia);
      if (vf > lim) return `aceita no máximo ${lim}% de futura venda`;
      const max = (t.obrigacao ? NE.contra_obrigacao_maxima : NE.contra_opcao_maxima) * valor * (1 - vf * NC.venda_futura_por_ponto);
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

  /** Pré-contrato (21/12/2026): um jogador de outro clube nos últimos 6 meses de contrato; sem clube vendedor, sem
   *  janela. O jogador aceita conversar em metade dos casos (quase sempre se for muito procurado). */
  pertoDoFim(j: number, dia: number) { const f = this.st.fimContrato[j]; return f > dia && (f - dia) / 30 <= CONTRATO.pre_contrato_meses; }
  private abrirPreContrato(j: number, dia: number): NegUtilizador {
    const w = this.w, st = this.st, m = this.m, c = this.clube, vend = st.clube[j];
    { const pol = recusaPolitica(w, c, j); if (pol) throw new Error(`Não o podes contratar: ${pol}.`); }
    if (vend < 0) throw new Error('O jogador não tem clube.');
    if (m.contratos.emprestimo.has(j)) throw new Error('O jogador está emprestado.');
    if (!this.pertoDoFim(j, dia)) throw new Error(`Só há pré-contrato nos últimos ${CONTRATO.pre_contrato_meses} meses de contrato.`);
    if (m.contratos.preContrato[j] >= 0) throw new Error(`${st.nomes[j]} já assinou um pré-contrato com o ${w.clubes[m.contratos.preContrato[j]].nome}.`);
    const pb = proibicaoContratar(w.economia, c);
    if (pb) throw new Error(`${pb.texto} Dura ${pb.ate}.`);
    m.scouting.conhecer(c, j, CONHECIMENTO.ganho_proposta, dia);
    const n: NegUtilizador = { id: ++this.seq, tipo: 'pre_contrato', jogador: j, vendedor: vend, fase: 'jogador', ronda: 1, tensao: NJ.tensao_inicial, fala: '', inicio: dia,
      pedido: 0, piso: 0, acordo: 0, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [{ dia, texto: 'Proposta de pré-contrato' }] };
    this.negs.push(n);
    if (aleatorio(`${w.semente}|pre-contrato|${j}|${c}`) >= m.aceitaPreContrato(j, dia)) {
      n.fase = 'rompeu_jogador'; n.fala = `Agente de ${st.nomes[j]}: "O meu cliente prefere esperar: não assina já um pré-contrato."`;
      n.historico.push({ dia, texto: `${st.nomes[j]} não quer assinar um pré-contrato` });
      return n;
    }
    this.paraJogador(n, dia);
    return n;
  }

  /** Impedimento para exercer a opção de compra de um emprestado, ou null. */
  impedimentoOpcao(j: number): string | null {
    const em = this.m.contratos.emprestimo.get(j), st = this.st, c = this.clube, w = this.w;
    if (!em || st.clube[j] !== c || em.dono === c || !(em.opcao > 0)) return 'Não tens opção de compra sobre este jogador.';
    if (em.obrigacao) return 'A compra é obrigatória: faz-se sozinha no fim do empréstimo, e a seguir negoceias o contrato com o jogador.';
    if (this.m.comprometido(j, c)) return `${st.nomes[j]} já assinou um pré-contrato com o ${w.clubes[this.m.contratos.preContrato[j]].nome}.`;
    const pb = proibicaoContratar(w.economia, c);
    return pb ? `${pb.texto} Dura ${pb.ate}.` : null;
  }

  /** Exercer a opção de compra (31/12/2026): negoceia-se primeiro o contrato com o jogador; com acordo, paga-se o valor
   *  fixado no empréstimo e ele fica. Sem acordo, nada se paga e o empréstimo continua. */
  private abrirOpcao(j: number, dia: number): NegUtilizador {
    const imp = this.impedimentoOpcao(j), em = this.m.contratos.emprestimo.get(j);
    if (imp || !em) throw new Error(imp ?? 'O jogador não está emprestado.');
    this.verificarFfp(em.opcao);
    return this.negContrato('opcao', j, em.dono, em.opcao, dia, `Opção de compra ao ${this.w.clubes[em.dono].nome}: ${fE(em.opcao)}`);
  }

  /** Contrato novo de quem chegou por obrigação de compra: a compra já está feita; sem acordo fica o contrato provisório. */
  contratoDepoisDaCompra(j: number, dono: number, dia: number): NegUtilizador {
    const n = this.negContrato('novo_contrato', j, this.clube, 0, dia, dono === this.clube ? 'Conversas retomadas' : `Obrigação de compra cumprida com o ${this.w.clubes[dono].nome}`);
    if (dono !== this.clube) {
      this.st.fimContrato[j] = fimDeEpoca(this.w, this.clube, dia + 60, EMPRESTIMOS.provisorio_anos);
      this.avisar(dia, `${this.st.nomes[j]} já é teu jogador. Negoceia agora o contrato dele: até haver acordo fica com um provisório até ${new Date(this.st.fimContrato[j] * 864e5).getUTCFullYear()}.`);
    }
    return n;
  }

  private negContrato(tipo: TipoNeg, j: number, vendedor: number, acordo: number, dia: number, texto: string): NegUtilizador {
    const n: NegUtilizador = { id: ++this.seq, tipo, jogador: j, vendedor, fase: 'jogador', ronda: 1, tensao: NJ.tensao_inicial, fala: '', inicio: dia,
      pedido: acordo, piso: acordo, acordo, ultimaClube: null, emprestimo: null, pede: null, pede0: null, ultimaJogador: null, negocio: null, historico: [{ dia, texto }] };
    this.paraJogador(n, dia);
    this.negs.push(n);
    return n;
  }

  /** Acordo com o jogador: paga-se a opção e ele assina já. */
  private exercerOpcao(n: NegUtilizador, p: PropostaJogador, dia: number) {
    const j = n.jogador, em = this.m.contratos.emprestimo.get(j), imp = this.impedimentoOpcao(j);
    if (imp || !em) return this.falhar(n, dia, imp ?? 'O empréstimo já acabou.');
    this.verificarFfp(em.opcao);
    const neg = this.m.comprarEmprestado(j, this.clube, em, dia, 'exerce a opção', Rng.de(this.w.semente, 'opcao-util', this.st.ids[j], dia), {
      termos: { parcelas: 'vista', vendaFutura: 0, troca: null, premio: p.premio, agente: p.agente, anos: p.anos, clausula: p.clausula, bonus: p.bonus }, salario: p.salario, estatuto: NJ.estatuto[p.papel] });
    n.negocio = neg.id;
    n.historico.push({ dia, texto: `Opção de compra exercida: ${fE(em.opcao)}` });
    if (neg.estado === 'recompra') { n.fase = 'registo'; n.fala = 'Acordo fechado. Outro clube tem a recompra do jogador e decide nos próximos dias.'; }
    else { n.fase = 'concluida'; n.fala = `${this.st.nomes[j]} é jogador do clube até ${new Date(this.st.fimContrato[j] * 864e5).getUTCFullYear()}.`; }
    return n;
  }

  /** O empréstimo acabou sem a opção exercida: as conversas acabam e fica o aviso. */
  fimDaOpcao(j: number, em: Emprestimo, dia: number) {
    for (const n of this.negs) if (n.jogador === j && n.tipo === 'opcao' && n.fase === 'jogador') this.falhar(n, dia, 'O empréstimo acabou sem acordo.');
    if (em.opcao > 0) this.avisar(dia, `Acabou o empréstimo de ${this.st.nomes[j]}: não exerceste a opção de compra (${fE(em.opcao)}) e ele volta ao ${this.w.clubes[em.dono].nome}.`);
  }

  /** Semana: opções de compra a acabar (uma mensagem por empréstimo, com o botão para a exercer). */
  private avisosOpcao(dia: number) {
    for (const [j, em] of this.m.contratos.emprestimo) {
      if (em.avisoOpcao || !(em.opcao > 0) || em.obrigacao || this.st.clube[j] !== this.clube || em.dono === this.clube || em.ate - dia > EMPRESTIMOS.aviso_opcao_dias) continue;
      em.avisoOpcao = true;
      const st = this.st, ate = new Date(em.ate * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' });
      this.w.gabinete?.publicar({ dia, autor: 'recrutamento', quem: j, tipo: 'opcao', titulo: `Opção de compra: ${st.nomes[j]}`, linhas: [
        `O empréstimo do ${this.w.clubes[em.dono].nome} acaba a ${ate}. Podemos ficar com ele por ${fE(em.opcao)}.`,
        'Primeiro acertas o contrato com o jogador; só pagas se houver acordo. Sem decisão tua até lá, ele volta ao dono.'] });
    }
  }

  private paraJogador(n: NegUtilizador, dia: number) {
    const st = this.st, j = n.jogador;
    let sal = salarioPedido(this.w, j, this.m.salarioMercado(j, this.clube, dia), dia);
    const papel = this.papelPedido(j, dia);
    let porque = '';
    // Renovação: nunca pede menos do que ganha, e o descontentamento encarece.
    if (n.tipo === 'renovacao' || n.tipo === 'novo_contrato') sal = Math.max(sal, st.salario[j]) * (1 + this.m.contratos.descontentamento[j] / 200);
    else ({ sal, porque } = this.salarioMudanca(j, sal, papel, n.tipo === 'livre' ? (this.m.contratos.salarioAnterior.get(j) ?? 0) : st.salario[j], n.vendedor));
    // Director desportivo (Prompt 31): ±5% no salário e na comissão (a renovação nunca desce do que ganha).
    const fdd = factorSalarios(this.w, this.clube);
    sal = n.tipo === 'renovacao' ? Math.max(sal * fdd, Math.min(sal, st.salario[j])) : sal * fdd;
    // Tecto da liga (a renovação nunca pede menos do que ganha).
    sal = r3(Math.min(n.tipo === 'renovacao' ? Math.max(tectoSalario(this.w, this.clube), st.salario[j]) : tectoSalario(this.w, this.clube), sal));
    const premio = r3(NJ.premio * sal);
    const agente = Math.min(premio, r3(Math.max(NJ.agente_fee * n.acordo, NJ.agente_salario * sal) * fdd));
    n.pede = { salario: sal, premio, agente, papel };
    n.pede0 = { salario: sal, agente };
    n.fase = 'jogador'; n.ronda = 1; n.tensao = NJ.tensao_inicial;
    n.fala = `Agente de ${st.nomes[j]}: "Ele quer ser ${papel.toLowerCase()} e pede ${fE(sal)} por ano.${porque}"`;
    // Cláusula (21/12/2026): na renovação parte-se da actual; o agente de quem quer uma
    // porta de saída sugere uma (o clube pode recusar).
    const m = this.m, c = this.clube, actual = n.tipo === 'renovacao' ? m.contratos.clausula[j] : 0;
    const pref = m.preferenciaClausula(j, c, dia);
    const sugerida = Math.round(m.valorClausula(j, c, dia, new Rng(Math.floor(aleatorio(`${this.w.semente}|clausula-util|${j}|${dia}`) * 2 ** 31))) / 1e5) * 1e5;
    n.clausulaInicial = actual;
    if (pref === 'quer' && !actual) {
      n.sugereClausula = sugerida; n.clausulaInicial = sugerida;
      n.fala = n.fala.replace(/"$/, ` Gostaríamos de uma cláusula de rescisão de ${fE(sugerida)}."`);
    } else if (pref === 'evita' && actual > 0) {
      n.clausulaInicial = 0;
      n.fala = n.fala.replace(/"$/, ` Preferimos retirar a cláusula de rescisão do contrato."`);
    }
  }

  // ---------------------------------------------------------------- propostas

  /** Avaliação da proposta ao clube (a interface usa a mesma função antes de enviar). */
  avaliarClube(n: NegUtilizador, p: PropostaClube, dia: number) {
    const troca = p.troca !== null ? valorMercado(this.w, p.troca, dia, this.w.economia!.inflacao) : 0;
    return avaliarClube(n.pedido, p, troca, n.exige);
  }

  /** Jogadores do plantel que se podem dar em troca: não emprestados (de nem para nós). */
  trocaveis(): number[] {
    const st = this.st, k = this.m.contratos;
    return this.m.plantel(this.clube).filter((x) => st.clube[x] === this.clube && !k.emprestimo.has(x));
  }

  /** O vendedor quer t na troca (18/12/2026)? Só se entrar nas contas dele: OVR perto da média dos 18 melhores, ou jovem
   *  com potencial para lá chegar; nunca acima da idade máxima. */
  interessaTroca(t: number, d: number, dia: number): boolean {
    const st = this.st, X = NC.exige, idade = st.idade(t, dia);
    if (idade > X.troca_idade_maxima || !elegivel(this.w, d, t)) return false;
    const top = this.m.plantel(d).map((x) => st.ovrNat(x)).sort((a, b) => b - a).slice(0, 18);
    const media = top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
    return st.ovrNat(t) >= media - X.troca_ovr_margem || (idade <= X.troca_idade_jovem && st.pot[t] >= media);
  }

  /** Jogador do utilizador que o vendedor pede na troca, com valor à volta de uma parte do pedido (ou null). */
  private trocaPedida(n: NegUtilizador, dia: number): number | null {
    const st = this.st, X = NC.exige, rec = n.recusadas ?? [], inf = this.w.economia!.inflacao;
    const meus = this.trocaveis();
    const prot = [...meus].sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, X.troca_protegidos);
    let melhor: number | null = null, dist = Infinity;
    for (const x of meus) {
      if (rec.includes(x) || prot.includes(x) || !this.interessaTroca(x, n.vendedor, dia)) continue;
      const v = valorMercado(this.w, x, dia, inf);
      if (v < X.troca_pedido_valor[0] * n.pedido || v > X.troca_pedido_valor[1] * n.pedido) continue;
      const dd = Math.abs(v - X.troca_pedido_alvo * n.pedido);
      if (dd < dist || (dd === dist && melhor !== null && x < melhor)) { dist = dd; melhor = x; }
    }
    return melhor;
  }

  /** % de venda futura que o vendedor pediria (0 = nenhuma): a de planearDireitos (10–25%) ou, para jovens, o mínimo;
   *  um formador ou clube-vendedor sobe-a com o potencial de um jovem, até 50%. */
  private vendaFuturaPedida(n: NegUtilizador, dia: number): number {
    const st = this.st, j = n.jogador, X = NC.exige, VF = DIREITOS.venda_futura;
    const livre = VF.limite - this.m.direitos.vendaFuturaActiva(j);
    const idade = st.idade(j, dia);
    if (idade > VF.idade_max || livre < 0.05) return 0;
    let v = planearDireitos(this.w, this.m.contratos, this.m.direitos, j, n.vendedor, this.clube, n.pedido, dia, `${this.w.semente}|negu|${n.id}`).vendaFutura || VF.pct[0];
    const arq = this.w.economia!.ia?.arquetipo[n.vendedor];
    if ((arq === 'formador' || arq === 'vendedor') && idade <= X.venda_futura_idade_jovem) v += (X.venda_futura_formador_por_potencial / 100) * 10 * Math.min(1, Math.max(0, (st.pot[j] - st.ovrNat(j)) / 15));
    return Math.min(X.venda_futura_maximo, Math.floor(livre * 20) * 5, Math.round(v * 20) * 5);
  }

  /** Fracção mínima à vista que o vendedor aceita num pagamento a prazo (pela saúde financeira e pelo arquétipo). */
  vistaMinima(d: number): number {
    const X = NC.exige, s = this.w.economia!.clubes;
    return Math.min(1, X.vista_minima[Math.min(X.vista_minima.length - 1, s.saude[d] ?? 0)] + (this.w.economia!.ia?.arquetipo[d] === 'magnata_impaciente' ? X.vista_magnata : 0));
  }

  propostaClube(id: number, p: PropostaClube, dia: number) {
    const n = this.neg(id, 'clube');
    if (n.tipo !== 'transferencia') throw new Error('Esta negociação não passa pelo clube.');
    if (!(p.valor >= 0)) throw new Error('Escreve um valor.');
    if (!NC.venda_futura_opcoes.includes(p.vendaFutura)) throw new Error('Percentagem de venda futura inválida.');
    if (p.troca !== null && !this.trocaveis().includes(p.troca)) throw new Error('O jogador da troca tem de ser do teu plantel (e não estar emprestado).');
    if (p.troca !== null && (n.recusadas ?? []).includes(p.troca)) throw new Error(`O clube já recusou ${this.st.nomes[p.troca]} na troca.`);
    this.verificarFfp(p.valor);
    const vn = this.w.clubes[n.vendedor].nome, st = this.st;
    if (st.clube[n.jogador] !== n.vendedor) return this.falhar(n, dia, 'O jogador já saiu do clube.');
    if (this.m.contratos.emprestimo.has(n.jogador)) return this.falhar(n, dia, 'O jogador está emprestado.');
    n.recusadas ??= []; n.exige ??= null;
    // Troca que não interessa ao vendedor: recusada (não conta) e fica na lista dos recusados.
    const recusaTroca = p.troca !== null && !this.interessaTroca(p.troca, n.vendedor, dia);
    if (recusaTroca) n.recusadas.push(p.troca!);
    const pp = recusaTroca ? { ...p, troca: null } : p;
    const av = this.avaliarClube(n, pp, dia);
    n.ultimaClube = p;
    if (av.ok && !recusaTroca) {
      n.acordo = p.valor;
      n.historico.push({ dia, texto: `${vn} aceita ${fE(p.valor)}${p.vendaFutura ? ` + ${p.vendaFutura}% de venda futura` : ''}${p.troca !== null ? ` + ${st.nomes[p.troca]}` : ''}` });
      this.paraJogador(n, dia);
      n.fala = `Acordo com o ${vn} por ${fE(p.valor)}${p.troca !== null ? ` e ${st.nomes[p.troca]}` : ''}. ${n.fala}`;
      return n;
    }
    const semTroca = recusaTroca ? `Não nos interessa ${st.nomes[p.troca!]}. ` : '';
    if (av.ok) {
      // Só faltava a troca recusada: o dinheiro chega, o vendedor fecha sem o jogador.
      n.ronda++;
      n.fala = `${vn}: "${semTroca}Com ${fE(p.valor)} fechamos, sem ele na troca."`;
      n.historico.push({ dia, texto: `${vn} recusa ${st.nomes[p.troca!]} na troca` });
      return n;
    }
    const falta = Math.max(0, (av.exigido - av.efectivo) / av.exigido);
    n.tensao = Math.min(100, Math.round(n.tensao + NC.tensao_base + falta * NC.tensao_por_falta));
    // Um bom director desportivo segura a conversa mais uma ronda (Prompt 31).
    if (n.tensao >= 100 && !n.rondaExtra && rondasNegociador(this.w, this.clube)) { n.rondaExtra = true; n.tensao = 99; n.historico.push({ dia, texto: 'O director desportivo segura a conversa: há mais uma ronda' }); }
    if (n.tensao >= 100) { n.fase = 'rompeu'; n.fala = `${vn}: "${semTroca}Não há acordo possível. Terminamos aqui."`; n.historico.push({ dia, texto: `${vn} termina a negociação` }); return n; }
    n.ronda++;
    const ant = n.pedido;
    n.pedido = Math.max(n.piso, r4((n.pedido + av.efectivo) / 2));
    // Contra-proposta (18/12/2026): na primeira recusa baixa o preço; depois (ou com a troca recusada) pode pedir venda
    // futura, mais à vista ou um jogador na troca, pelo arquétipo e pelo contexto.
    const parc = NC.parcelas.find((x) => x.id === p.parcelas) ?? NC.parcelas[0];
    const ex: ExigeClube = n.exige ?? { vendaFutura: 0, vista: 0, troca: null };
    const op: Record<'preco' | 'venda_futura' | 'vista' | 'troca', number> = { preco: 0, venda_futura: 0, vista: 0, troca: 0 };
    let tipo: keyof typeof op = 'preco';
    let vf = 0, vmin = 0, pedeTroca: number | null = null;
    const aPrazo = parc.n > 0 && parc.vista < this.vistaMinima(n.vendedor) - 1e-9 && (n.exige?.vista ?? 0) < this.vistaMinima(n.vendedor);
    if (n.ronda > 2 || recusaTroca || aPrazo) {
      const W = NC.exige.pesos, A = NC.exige.arquetipo[this.w.economia!.ia?.arquetipo[n.vendedor] ?? ''] ?? {};
      vf = this.vendaFuturaPedida(n, dia);
      vmin = this.vistaMinima(n.vendedor);
      pedeTroca = pp.troca === null ? this.trocaPedida(n, dia) : null;
      op.preco = W.preco * (A.preco ?? 1);
      if (vf > Math.max(ex.vendaFutura, p.vendaFutura) && n.ronda > 2) op.venda_futura = W.venda_futura * (A.venda_futura ?? 1);
      if (parc.n > 0 && parc.vista < vmin - 1e-9 && ex.vista < vmin) op.vista = W.vista * (A.vista ?? 1);
      if (pedeTroca !== null && pedeTroca !== ex.troca && (n.ronda > 2 || recusaTroca)) op.troca = W.troca * (A.troca ?? 1);
      if (recusaTroca && op.troca) tipo = 'troca';
      else {
        const tot = op.preco + op.venda_futura + op.vista + op.troca;
        let x = aleatorio(`${this.w.semente}|contra-clube|${n.id}|${n.jogador}|${n.ronda}`) * tot;
        for (const k of ['preco', 'venda_futura', 'vista', 'troca'] as const) { if (x < op[k]) { tipo = k; break; } x -= op[k]; }
      }
    }
    let fala: string;
    if (tipo === 'venda_futura') {
      n.pedido = ant; ex.vendaFutura = vf;
      fala = `Mantemos ${fE(n.pedido)}, mas queremos ${vf}% de uma venda futura: com isso fechamos por ${fE(r4(n.pedido * (1 - vf * NC.venda_futura_por_ponto) * (1 + parc.extra)))}.`;
    } else if (tipo === 'vista') {
      n.pedido = ant; ex.vista = vmin;
      fala = `A prazo, só com pelo menos ${Math.round(vmin * 100)}% à vista. O preço fica em ${fE(n.pedido)}.`;
    } else if (tipo === 'troca') {
      ex.troca = pedeTroca;
      const v = valorMercado(this.w, pedeTroca!, dia, this.w.economia!.inflacao);
      const din = Math.max(0, r4(n.pedido * (1 - Math.max(p.vendaFutura, ex.vendaFutura) * NC.venda_futura_por_ponto) * (1 + parc.extra) - NC.troca_valor * v));
      fala = `${semTroca}Fechamos por ${fE(din)} se ${st.nomes[pedeTroca!]} vier na troca. Ou ${fE(n.pedido)} sem troca.`;
    } else fala = falta > NC.falta_dura ? `${semTroca}Isso não é sério. Só baixamos para ${fE(n.pedido)}.` : `${semTroca}Estamos perto. Fechamos por ${fE(n.pedido)}.`;
    if (ex.vendaFutura || ex.vista || ex.troca !== null) n.exige = ex;
    const faltas = tipo === 'preco' ? av.faltas : [];
    n.fala = `${vn}: "${fala}${faltas.length ? ` E queremos ${faltas.join(' e ')}.` : ''}"`;
    n.historico.push({ dia, texto: `${vn} recusa ${fE(p.valor)}${recusaTroca ? ` (e ${st.nomes[p.troca!]} na troca)` : ''}; ${tipo === 'venda_futura' ? `pede ${vf}% de venda futura` : tipo === 'vista' ? `pede ${Math.round(vmin * 100)}% à vista` : tipo === 'troca' ? `pede ${st.nomes[pedeTroca!]} na troca` : `pede ${fE(n.pedido)}`}` });
    return n;
  }

  propostaEmprestimo(id: number, p: PropostaEmprestimo, dia: number) {
    const n = this.neg(id, 'clube');
    if (n.tipo !== 'emprestimo') throw new Error('Não é um pedido de empréstimo.');
    if (this.m.contratos.emprestimo.has(n.jogador)) return this.falhar(n, dia, 'O jogador está emprestado.');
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
    // Cláusula de rescisão (01/01/2027): o agente pode preferir não a ter, ou tê-la sugerido e o clube querer retirá-la ou
    // subi-la. Depende do jogador (`posturaClausula`): deixa cair, troca por salário ou faz questão.
    const exAtual = n.pede!.exige?.clausula;
    if (!exAtual) {
      const po = this.posturaClausula(n), X = NJ.exige.postura, pct = po.aumento;
      if (p.clausula > 0 && !n.sugereClausula && this.m.preferenciaClausula(n.jogador, this.clube, dia) === 'evita' && po.tipo !== 'cede') {
        const sem = po.tipo === 'negocia' ? r4(n.pede!.salario * (1 + pct * X.evita)) : undefined;
        n.pede!.exige = { ...(n.pede!.exige ?? {}), clausula: { obrigatoria: false, maximo: 0, ...(sem ? { sem } : {}) } };
        n.ultimaJogador = p;
        n.fala = `Agente: "Preferimos não incluir uma cláusula de rescisão no contrato${sem ? `. Para a aceitar, ele quer ${fE(sem)} por ano` : ''}."`;
        n.historico.push({ dia, texto: `${nome} prefere um contrato sem cláusula de rescisão` });
        return n;
      }
      if (n.sugereClausula && (!(p.clausula > 0) || p.clausula > n.sugereClausula * X.livre)) {
        const s0 = n.sugereClausula; n.sugereClausula = 0;
        if (po.tipo === 'cede') n.historico.push({ dia, texto: p.clausula > 0 ? 'O agente aceita a cláusula de rescisão mais alta' : 'O agente deixa cair o pedido de cláusula de rescisão' });
        else {
          const sem = po.tipo === 'negocia' ? r4(n.pede!.salario * (1 + pct)) : undefined, mx = r4(s0 * po.sobe);
          n.pede!.exige = { ...(n.pede!.exige ?? {}), clausula: { obrigatoria: true, maximo: mx, ...(sem ? { sem } : {}) } };
          // Já cumpre o que ele aceita (cláusula subida até ao máximo, ou salário que a compensa): a conversa segue.
          if (faltasJogador({ clausula: n.pede!.exige.clausula }, p).length) {
          n.ultimaJogador = p;
          n.fala = sem ? `Agente: "Podemos subir a cláusula até ${fE(mx)}. Sem ela, ou com uma mais alta, ele quer ${fE(sem)} por ano."` : `Agente: "O meu cliente faz questão da cláusula de rescisão: no máximo ${fE(mx)}."`;
          n.historico.push({ dia, texto: sem ? `${nome} troca a cláusula de rescisão por mais salário` : `${nome} insiste numa cláusula de rescisão` });
          return n;
          }
        }
      }
    }
    const av = this.avaliarJogador(n, p, dia);
    const anterior = n.ultimaJogador;
    n.ultimaJogador = p;
    if (av.bonusInvalido) { n.fala = `Agente: "Jogos sem sofrer golos é só para guarda-redes e defesas."`; return n; }
    if (av.ok) {
      n.historico.push({ dia, texto: `${nome} aceita: ${fE(p.salario)}/ano, ${p.papel.toLowerCase()}, ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'}` });
      if (n.tipo === 'renovacao' || n.tipo === 'novo_contrato') return this.renovar(n, p, dia);
      if (n.tipo === 'opcao') return this.exercerOpcao(n, p, dia);
      if (n.tipo === 'pre_contrato') return this.assinarPreContrato(n, p, dia);
      const u = n.ultimaClube;
      return this.registar(n, dia, { parcelas: u?.parcelas ?? 'vista', vendaFutura: u?.vendaFutura ?? 0, troca: u?.troca ?? null, premio: p.premio, agente: p.agente, anos: p.anos, clausula: p.clausula, bonus: p.bonus }, p);
    }
    const pe = n.pede!, p0 = n.pede0!, X = NJ.exige;
    // Proposta parada (igual à anterior, ou quase): o agente mantém a posição e a tensão sobe mais.
    const parado = !!anterior && p.salario <= anterior.salario + X.parado * pe.salario && p.premio <= anterior.premio && p.agente <= anterior.agente
      && p.clausula === anterior.clausula && JSON.stringify(p.bonus) === JSON.stringify(anterior.bonus) && p.papel === anterior.papel && p.anos === anterior.anos;
    n.tensao = Math.min(100, Math.round(n.tensao + NJ.tensao_base + Math.max(0, 1 - av.sc) * NJ.tensao_por_falta + (parado ? X.tensao_parado : 0)));
    if (n.tensao >= 100) { n.fase = 'rompeu_jogador'; n.fala = `Agente: "${nome} não quer vir. Acabaram as conversas."`; n.historico.push({ dia, texto: `${nome} recusa e termina as conversas` }); return n; }
    n.ronda++;
    const minSal = r3(p0.salario * NJ.minimo_salario);
    const ex: ExigeJogador = { ...(pe.exige ?? {}) };
    // Contra-proposta (18/12/2026): na primeira recusa o agente só ajusta o salário; depois pode pedir outras coisas
    // (prémio maior, bónus, cláusula) ou manter a posição, pelo perfil do jogador e pelo que a proposta deixa de fora.
    type Tipo = 'salario' | 'premio' | 'bonus' | 'clausula' | 'manter';
    let tipo: Tipo = 'salario';
    const valor = valorMercado(this.w, n.jogador, dia, this.w.economia!.inflacao);
    const pos = this.posicao(n.jogador);
    const tipoBonus: Bonus['tipo'] = ['PL', 'ED', 'EE'].includes(pos) ? 'Golos' : pos === 'MO' ? 'Assistências' : ['GR', 'DC'].includes(pos) ? 'Jogos sem sofrer golos' : 'Jogos';
    const ambicioso = st.oculto(n.jogador, 'amb') >= X.clausula_ambicao && this.w.reputacao[this.clube] < X.clausula_reputacao;
    const clausulaAlta = p.clausula > NJ.clausula_multiplo * valor;
    if (!av.agenteOk) tipo = 'salario';
    else if (parado && n.ronda > 2) tipo = 'manter';
    else if (n.ronda > 2 && av.faltas.length === 0) {
      const W = X.pesos;
      const op: Record<'salario' | 'premio' | 'bonus' | 'clausula', number> = {
        salario: W.salario,
        premio: !ex.premio && p.salario < pe.salario ? W.premio : 0,
        bonus: !ex.bonus && !p.bonus && p.salario < pe.salario ? W.bonus : 0,
        clausula: !ex.clausula && ((ambicioso && p.clausula === 0 && this.posturaClausula(n).tipo !== 'cede') || clausulaAlta) ? W.clausula * (clausulaAlta ? 2 : 1) : 0,
      };
      const tot = op.salario + op.premio + op.bonus + op.clausula;
      let x = aleatorio(`${this.w.semente}|contra-agente|${n.id}|${n.jogador}|${n.ronda}`) * tot;
      for (const k of ['salario', 'premio', 'bonus', 'clausula'] as const) { if (x < op[k]) { tipo = k; break; } x -= op[k]; }
    } else if (av.faltas.length) tipo = 'manter';
    let fala: string;
    if (tipo === 'premio') {
      // Aceita o salário proposto (até ao mínimo) se o prémio de assinatura compensar a diferença.
      const novo = Math.max(minSal, r3(p.salario));
      ex.premio = r3(pe.premio + X.premio_por_salario * (pe.salario - novo) * p.anos);
      pe.salario = novo; pe.premio = ex.premio;
      fala = `Aceitamos ${fE(pe.salario)} por ano se o prémio de assinatura subir para ${fE(ex.premio)}.`;
    } else if (tipo === 'bonus') {
      pe.salario = Math.max(minSal, r4(pe.salario - X.bonus_cede * (pe.salario - p.salario)));
      ex.bonus = { tipo: tipoBonus, valor: r3(Math.max(1000, X.bonus_valor * p0.salario)) };
      fala = `Baixamos para ${fE(pe.salario)} por ano com um bónus de ${fE(ex.bonus.valor)} por cada ${UNIDADE_BONUS[tipoBonus]}.`;
    } else if (tipo === 'clausula') {
      if (clausulaAlta) {
        ex.clausula = { obrigatoria: false, maximo: r4(NJ.clausula_multiplo * valor) };
        fala = `Com essa cláusula ele fica preso. Retirem-na ou desçam-na para ${fE(ex.clausula.maximo)}.`;
      } else {
        const po = this.posturaClausula(n), sem = po.tipo === 'negocia' ? r4(pe.salario * (1 + po.aumento)) : undefined;
        ex.clausula = { obrigatoria: true, maximo: r4(X.clausula_pedida * valor), ...(sem ? { sem } : {}) };
        fala = `${nome} quer crescer: ${sem ? 'quer' : 'só assina com'} uma cláusula de rescisão de no máximo ${fE(ex.clausula.maximo)}${sem ? `, ou ${fE(sem)} por ano sem ela` : ''}.`;
      }
      pe.salario = Math.max(minSal, r4(pe.salario * NJ.cede_salario + p.salario * (1 - NJ.cede_salario)));
      fala += ` O salário fica em ${fE(pe.salario)}.`;
    } else if (tipo === 'manter') {
      // Quem negoceia a cláusula aproxima-se a cada recusa (01/01/2027).
      const cl = ex.clausula, P = X.postura, falta = av.faltas.length > 0;
      let cedeu = false;
      if (cl?.sem && !parado && p.salario < cl.sem) {
        const novo = Math.max(r4(pe.salario * (1 + P.salario_minimo)), r4(cl.sem - P.cede_ronda * (cl.sem - p.salario)));
        if (novo < cl.sem) { ex.clausula = { ...cl, sem: novo }; cedeu = true; }
      }
      const fs = falta ? faltasJogador(ex, p) : [];
      fala = cedeu && falta ? `Fazemos um esforço: ${fE(pe.salario)} por ano${fs.length ? ` e ${fs.join(', ')}` : ''}.` : `Mantemos a nossa posição: ${fE(pe.salario)} por ano${falta ? ` e ${av.faltas.join(', ')}` : ''}.`;
    } else {
      pe.salario = Math.max(minSal, r4(pe.salario * NJ.cede_salario + p.salario * (1 - NJ.cede_salario)));
      pe.agente = Math.max(r3(p0.agente * NJ.minimo_agente), r4(pe.agente * NJ.cede_agente + p.agente * (1 - NJ.cede_agente)));
      fala = !av.agenteOk ? `A minha taxa não desce abaixo de ${fE(pe.agente * NJ.agente_minimo)}.`
        : `Podemos baixar o salário para ${fE(pe.salario)}${NJ.papeis.indexOf(p.papel) > NJ.papeis.indexOf(pe.papel) ? `, mas ele quer ser ${pe.papel.toLowerCase()}` : ''}.`;
    }
    if (ex.premio || ex.bonus || ex.clausula) pe.exige = ex;
    n.fala = `Agente: "${fala}"`;
    n.historico.push({ dia, texto: `${nome} recusa; ${tipo === 'premio' ? `pede ${fE(ex.premio!)} de prémio de assinatura` : tipo === 'bonus' ? `pede um bónus por ${UNIDADE_BONUS[tipoBonus]}` : tipo === 'clausula' ? (ex.clausula!.obrigatoria ? 'pede uma cláusula de rescisão' : 'pede que a cláusula desça ou saia') : tipo === 'manter' ? 'mantém a posição' : `pede agora ${fE(pe.salario)}/ano`}` });
    return n;
  }

  /** Postura do jogador perante a cláusula nesta negociação (01/01/2027): sorteio próprio de cada jogador e negócio, pela
   *  ambição, profissionalismo e ligação ao clube. */
  posturaClausula(n: NegUtilizador): { tipo: 'cede' | 'negocia' | 'firme'; aumento: number; sobe: number } {
    const X = NJ.exige.postura, j = n.jogador, st = this.st, ch = `${this.w.semente}|postura-clausula|${j}|${n.inicio}`;
    const firme = Math.max(X.minimo, X.firme + X.por_ambicao * (st.oculto(j, 'amb') - 10) - X.por_profissional * (st.oculto(j, 'prof') - 10));
    const cede = Math.max(X.minimo, X.cede - X.por_ambicao * (st.oculto(j, 'amb') - 10) + (this.m.contratos.formadoClube[j] === this.clube ? X.da_casa : 0));
    const x = aleatorio(ch), y = aleatorio(`${ch}|y`), tipo = x < firme ? 'firme' : x < firme + cede ? 'cede' : 'negocia';
    return { tipo, aumento: X.salario[0] + (X.salario[1] - X.salario[0]) * y, sobe: tipo === 'firme' ? X.sobe_firme : X.sobe[0] + (X.sobe[1] - X.sobe[0]) * (1 - y) };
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
    const st = this.st, k = this.m.contratos, j = n.jogador, s = this.w.economia!.clubes, novo = n.tipo === 'novo_contrato';
    if (st.clube[j] !== this.clube) return this.falhar(n, dia, 'O jogador já não é do clube.');
    if (this.m.comprometido(j)) return this.falhar(n, dia, `${st.nomes[j]} já assinou um pré-contrato com outro clube.`);
    st.salario[j] = p.salario;
    // Os anos somam-se ao contrato actual (depois de uma obrigação de compra contam-se de agora: o contrato é novo).
    st.fimContrato[j] = novo ? fimDeEpoca(this.w, this.clube, dia + 60, p.anos) : fimRenovacao(this.w, this.clube, st.fimContrato[j], dia, p.anos);
    k.estatuto[j] = ESTATUTOS.indexOf(NJ.estatuto[p.papel]);
    k.descontentamento[j] = 0;
    this.m.bonus(j);
    if (p.clausula > 0) { k.clausula[j] = p.clausula; k.clausulaDesde[j] = dia; }
    else { k.clausula[j] = 0; k.clausulaDesde[j] = 0; } // a renovação pode retirar a cláusula
    if (p.bonus && p.bonus.modo === 'Por cada') { if (p.bonus.tipo === 'Golos') k.bonusGolo[j] = p.bonus.valor; else if (p.bonus.tipo === 'Jogos') k.bonusJogo[j] = p.bonus.valor; else if (p.bonus.tipo === 'Assistências') k.bonusAssist[j] = p.bonus.valor; }
    if (p.premio) s.lancar(this.clube, 'aquisicoes', p.premio);
    if (p.agente) s.lancar(this.clube, 'agentes', p.agente);
    this.m.recalcularFolha(this.clube);
    st.moral[j] = Math.min(20, st.moral[j] + 2);
    n.fase = 'concluida';
    n.fala = `${st.nomes[j]} ${novo ? 'assinou' : 'renovou'} até ${new Date(st.fimContrato[j] * 864e5).getUTCFullYear()}.`;
    return n;
  }

  /** Pré-contrato aceite: o jogador chega quando o contrato acabar, com os termos acordados. */
  private assinarPreContrato(n: NegUtilizador, p: PropostaJogador, dia: number) {
    const st = this.st, m = this.m, j = n.jogador;
    if (st.clube[j] < 0 || m.contratos.preContrato[j] >= 0 || !this.pertoDoFim(j, dia)) return this.falhar(n, dia, 'O pré-contrato já não é possível.');
    m.contratos.preContrato[j] = this.clube;
    m.contratos.salarioPreContrato.set(j, p.salario);
    m.termosPreContrato.set(j, { parcelas: 'vista', vendaFutura: 0, troca: null, premio: p.premio, agente: p.agente, anos: p.anos, clausula: p.clausula, bonus: p.bonus });
    m.estat.preContratos++;
    n.fase = 'concluida';
    n.fala = `${st.nomes[j]} assinou o pré-contrato: chega a ${new Date(st.fimContrato[j] * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}, quando o contrato com o ${this.w.clubes[st.clube[j]].nome} acabar.`;
    n.historico.push({ dia, texto: 'Pré-contrato assinado' });
    return n;
  }

  /** Agentes (21/12/2026): no início do último ano de contrato o agente pergunta pela renovação; se o clube não abrir
   *  conversa em x semanas, se a conversa falhar ou se arrastar, oferece o jogador a outros clubes. Uma estrela que quer
   *  sair di-lo logo. Corre todas as semanas. */
  agentes(dia: number) {
    const w = this.w, st = this.st, m = this.m, c = this.clube, F = FIM_CONTRATO, g = w.gabinete;
    const data = (d: number) => new Date(d * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' });
    for (const [j, a] of this.agente) if (st.clube[j] !== c || st.fimContrato[j] !== a.fim) { this.agente.delete(j); m.oferecidoAgente.delete(j); }
    for (const j of m.plantel(c)) {
      const em = m.contratos.emprestimo.get(j);
      if (em && em.dono !== c) continue;
      const fim = st.fimContrato[j];
      if (fim <= dia || fim - dia > 365 || st.idade(j, dia) >= 34 || m.contratos.preContrato[j] >= 0) continue;
      const nome = st.nomes[j];
      let a = this.agente.get(j);
      if (!a) {
        const sair = m.querSair(j, c, dia);
        a = { fim, dia, oferecido: sair };
        this.agente.set(j, a);
        if (sair) m.oferecidoAgente.set(j, dia);
        g?.publicar({ dia, autor: 'jogador', quem: j, tipo: 'contrato', titulo: `Agente de ${nome}: ${sair ? 'não vai renovar' : 'renovação de contrato'}`, linhas: sair
          ? [`O contrato do ${nome} acaba a ${data(fim)}. O meu cliente quer um desafio num clube mais forte e não vai renovar.`, 'Vamos ouvir outros clubes. Se o quiserem vender, é agora: no fim do contrato sai a custo zero.']
          : [`O contrato do ${nome} acaba a ${data(fim)}. Querem conversar sobre uma renovação?`, `Se não houver conversa nas próximas ${F.agente_espera_semanas} semanas, vamos ouvir outros clubes.`] });
        continue;
      }
      if (a.oferecido) continue;
      const negs = this.negs.filter((n) => n.jogador === j && n.tipo === 'renovacao' && n.inicio >= a!.dia);
      const viva = negs.find((n) => n.fase === 'jogador');
      const falhou = !viva && negs.some((n) => n.fase === 'rompeu_jogador' || n.fase === 'desistiu');
      const arrasta = viva && (dia - viva.inicio) / 7 > F.agente_arrasta_semanas;
      if ((!negs.length && (dia - a.dia) / 7 >= F.agente_espera_semanas) || falhou || arrasta) {
        a.oferecido = true;
        m.oferecidoAgente.set(j, dia);
        g?.publicar({ dia, autor: 'jogador', quem: j, tipo: 'contrato', titulo: `Agente de ${nome}: vamos ouvir outros clubes`, linhas: [
          falhou ? 'As conversas sobre a renovação não deram em nada.' : arrasta ? 'As conversas sobre a renovação arrastam-se há demasiado tempo.' : 'Não houve conversa sobre a renovação.',
          `Começámos a oferecer o ${nome} a outros clubes. Ainda podem renovar, mas o contrato acaba a ${data(fim)}.`] });
      }
    }
  }

  /** Acordo completo: o negócio segue para os exames e o registo no motor do mercado (na semana seguinte). */
  private registar(n: NegUtilizador, dia: number, termos: TermosUtilizador | null, p?: PropostaJogador) {
    const m = this.m, st = this.st;
    const neg = m.abrir(n.tipo === 'renovacao' || n.tipo === 'novo_contrato' || n.tipo === 'opcao' ? 'livre' : n.tipo, n.jogador, this.clube, dia, n.acordo, n.acordo, {} as never);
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
    // A troca entrega-se já no fecho (18/12/2026); volta se o negócio cair nos exames ou no registo.
    if (termos?.troca != null) {
      m.entregarTroca(neg);
      if (neg.util?.trocaEntregue) { n.fala += ` ${st.nomes[termos.troca]} já seguiu para o ${this.w.clubes[n.vendedor].nome}.`; n.historico.push({ dia, texto: `${st.nomes[termos.troca]} segue para o ${this.w.clubes[n.vendedor].nome} na troca` }); }
    }
    return n;
  }

  /** Semana: estado dos negócios em registo (a shortlist é observada todos os dias, no simulador). */
  semana(segunda: number) {
    const m = this.m;
    this.agentes(segunda);
    this.avisosOpcao(segunda);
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
    const q = Math.max(...olheiros.map((o) => nivelFicha(this.w, o.id, 'avaliar_capacidade') ?? o.nivel));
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

  /** Avisos do mercado (Bloco D): o que aconteceu sem decisão do utilizador (recompra exercida,
   *  cláusula paga, opção de compra, direitos que vêm com um reforço). Reconstroem-se no replay dos comandos. */
  avisos: { dia: number; texto: string }[] = [];
  avisar(dia: number, texto: string) { this.avisos.push({ dia, texto }); if (this.avisos.length > 60) this.avisos.shift(); }

  /** Numa oferta por um jogador nosso: a parte da venda que é de outros clubes (% de futura venda) e o que fica. */
  private parteDeOutros(n: Negocio): string {
    const p = this.m.direitos.previsao(n.jogador, n.vendedor, n.comprador), f = p.reduce((a, x) => a + x.fraccao, 0);
    return p.length ? ` ${p.map((x) => `${Math.round(100 * x.fraccao)}% é do ${this.w.clubes[x.clube].nome}`).join(', ')}: ficas com ${fE(n.oferta * (1 - f))}.` : '';
  }

  /** Eventos do mercado para a interface: uma frase e uma decisão (ofertas recebidas e recompras à espera), mais os avisos
   *  dos últimos x dias. */
  eventos(dia: number, dias = 60): EventoMercado[] {
    const w = this.w, st = this.st, m = this.m, M = (x: number) => fE(x);
    const out: EventoMercado[] = [];
    for (const n of m.negocios) if (n.vendedor === this.clube && n.aguardaUtilizador && n.estado === 'oferta') out.push({
      tipo: 'oferta', dia: n.dia, ref: n.id, decisoes: ['aceitar', 'recusar', 'contra'],
      texto: n.tipo === 'emprestimo' ? `O ${w.clubes[n.comprador].nome} pede ${st.nomes[n.jogador]} emprestado (${termosEmprestimoTexto(n.emprestimo)}).` : `O ${w.clubes[n.comprador].nome} oferece ${M(n.oferta)} por ${st.nomes[n.jogador]}${n.direitosPlano?.vendaFutura ? ` e ${Math.round(100 * n.direitosPlano.vendaFutura)}% de futura venda` : ''}.${this.parteDeOutros(n)}`,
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
    const vf = typeof r === 'object' ? ('emprestimo' in r ? r.emprestimo.vendaFutura : r.vendaFutura) ?? 0 : 0;
    if (!NC.venda_futura_opcoes.includes(vf)) throw new Error('Percentagem de futura venda inválida.');
    if (vf && !this.m.direitos.podeTer(n.jogador, this.clube)) throw new Error('Já recebemos uma percentagem da venda deste jogador: não podemos voltar a tê-la.');
    if (typeof r === 'object' && 'emprestimo' in r) {
      if (n.tipo !== 'emprestimo') throw new Error('Não é um pedido de empréstimo.');
      const t = r.emprestimo;
      if (!(t.salario >= 0 && t.salario <= 1) || (t.meses !== undefined && !NE.duracoes.includes(t.meses)) || !(t.opcao >= 0)) throw new Error('Termos do empréstimo inválidos.');
      if (this.st.fimContrato[n.jogador] < fimEmprestimo(this.w, n.comprador, n.dia, t.meses)) throw new Error('O contrato do jogador acaba antes do fim do empréstimo: escolhe uma duração mais curta.');
    } else if (typeof r === 'object' && !(r.contra > n.oferta || (r.contra > 0 && vf > Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0))))) throw new Error('A contra-proposta tem de pedir mais dinheiro ou uma percentagem de futura venda maior.');
    this.respostas.set(id, r);
    n.aguardaUtilizador = false;
  }

  listar(j: number, listado: boolean, dia = this.m.hoje) {
    if (this.st.clube[j] !== this.clube) throw new Error('O jogador não é do teu clube.');
    const ate = this.m.vendivelEm(j);
    if (listado && ate > this.m.hoje) throw new Error(`Contratado há menos de 6 meses: só pode ser vendido a partir de ${new Date(ate * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' })}.`);
    this.m.contratos.listado[j] = listado ? 1 : 0;
    this.anunciar(j, dia);
  }

  /** Prompt 35: listar é anunciar. O interesse calcula-se logo (quem passa a servir por mudar de modo também). */
  private anunciar(j: number, dia: number) {
    const m = this.m, an = m.anuncios.get(j);
    sincronizarAnuncios(m, dia);
    if (an && m.anuncios.has(j)) renovarAnuncio(m, j, dia);
  }

  /** Condições de um jogador listado (Prompt 35, 6.2): preço, taxa, parte do salário, minutos, opção/obrigação e chamada em Janeiro. */
  condicoesLista(j: number, k: Condicoes, dia: number) {
    const an = this.m.anuncios.get(j);
    if (!an) throw new Error('Põe primeiro o jogador à venda ou para empréstimo.');
    const n = (v: number | undefined, max: number) => (v !== undefined && Number.isFinite(v) && v > 0 ? Math.min(max, v) : undefined);
    const c: Condicoes = { preco: n(k.preco, 1e9), taxa: n(k.taxa, 1e8), salario: k.salario === undefined ? undefined : Math.max(0, Math.min(1, k.salario)), minutos: n(k.minutos, 0.9), opcao: n(k.opcao, 1e9), obrigacao: !!k.obrigacao && !!n(k.opcao, 1e9) || undefined, chamar: !!k.chamar || undefined };
    for (const q of Object.keys(c) as (keyof Condicoes)[]) if (c[q] === undefined) delete c[q];
    an.cond = c; an.razao = undefined;
    renovarAnuncio(this.m, j, dia);
  }
  /** Oferece um jogador listado a clubes escolhidos, ou aos que o director desportivo escolher. */
  oferecerClubes(j: number, clubes: number[] | null, dia: number) {
    if (!this.m.anuncios.has(j)) throw new Error('Põe primeiro o jogador à venda ou para empréstimo.');
    const l = clubes ?? sugestoes(this.m, j, dia);
    if (!l.length) throw new Error('O director desportivo não encontra mais clubes a quem o jogador sirva nestas condições.');
    if (l.length > L35.oferecer.maximo) throw new Error(`No máximo ${L35.oferecer.maximo} clubes de cada vez.`);
    oferecerA(this.m, j, l, dia);
  }

  /** Porque não se pode chamar de volta um jogador emprestado (null = pode): só em Janeiro, com esse direito no acordo. */
  impedimentoChamar(j: number, dia: number): string | null {
    const em = this.m.contratos.emprestimo.get(j);
    if (!em || em.dono !== this.clube) return 'Não está emprestado por ti.';
    if (!em.chamar) return 'O acordo não deu o direito de o chamar.';
    if (new Date(dia * 864e5).getUTCMonth() !== L35.chamar_mes || !this.m.janelaAberta(this.clube, dia)) return 'Só em Janeiro, com o mercado aberto.';
    return null;
  }
  chamar(j: number, dia: number) {
    const imp = this.impedimentoChamar(j, dia);
    if (imp) throw new Error(imp);
    const c = this.st.clube[j];
    this.m.devolverEmprestado(j, dia);
    this.avisar(dia, `${this.st.nomes[j]} volta do empréstimo ao ${this.w.clubes[c].nome}: usaste o direito de o chamar.`);
  }

  /** Números pedidos pelas estrelas que chegaram (jogador → número que quer), até o utilizador decidir (17/12/2026). */
  pedidosNumero = new Map<number, number>();
  pedidoNumero(j: number, n: number, dono: number, dia: number) {
    this.pedidosNumero.set(j, n);
    this.avisar(dia, `${this.st.nomes[j]} pede a camisola ${n}, que é de ${this.st.nomes[dono]}. Decide na ficha do jogador (Acções › Mudar número), enquanto a janela estiver aberta.`);
  }
  /** Muda o número de j (comando do utilizador): quem o tinha perde moral; quem recebe o número que pediu ganha. */
  /** 25/12/2026: só com a janela de transferências aberta. */
  impedimentoNumero(dia: number): string | null {
    return this.m.janelaAberta(this.clube, dia) ? null : 'Os números só mudam com a janela de transferências aberta.';
  }
  mudarNumero(j: number, n: number, dia: number, comJanela = false) {
    const imp = comJanela ? this.impedimentoNumero(dia) : null;
    if (imp) throw new Error(imp);
    const antes = numeroDe(this.w, j);
    const dono = mudarNumero(this.w, this.clube, j, n, dia);
    // As camisolas com o número novo vendem mais nas primeiras semanas (25/12/2026).
    const cam = this.w.economia?.camisolas;
    if (cam && antes !== n) { cam.numeroMudou.set(j, dia); if (dono >= 0) cam.numeroMudou.set(dono, dia); }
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
  emprestar(j: number, sim: boolean, dia = this.m.hoje) {
    if (this.st.clube[j] !== this.clube) throw new Error('O jogador não é do teu clube.');
    if (sim && this.m.contratos.emprestimo.has(j)) throw new Error('O jogador está emprestado ao teu clube.');
    this.paraEmprestar = this.paraEmprestar.filter((x) => x !== j);
    if (sim) this.paraEmprestar.push(j);
    this.anunciar(j, dia);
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
