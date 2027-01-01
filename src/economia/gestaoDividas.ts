// Gestão das renegociações em curso (Prompt 12, Bloco 2): propostas enviadas, respostas dos credores (3–21 dias),
// contrapropostas (até 3 rondas), esperas, acordos falhados e o programa de regularização do fisco.
import { Rng } from '../core/rng.ts';
import { RENEGOCIACAO as R, PROGRAMA_FISCO as PF, DEF_CREDOR, DIRECTOR as D } from '../config/dividas.ts';
import { MANDATO_PADRAO, delegarMes, directorResponde, avaliarAno, iaMes, type Mandato, type Relatorio } from './director.ts';
import { responder, diasResposta, aplicarAcordo, podeRenegociar, termos, type Proposta, type ContextoReneg, type Resposta, type Termos } from './renegociacao.ts';
import type { ContratoDivida } from './dividas.ts';
import { liquidar, type PedidoLiquidacao } from './liquidacao.ts';
import { iaVendasCrise, iaCriseFinanceira } from './projeccao.ts';
import type { Economia } from './motorEconomico.ts';

export interface Pedido {
  id: number;
  clube: number;
  contrato: string;
  proposta: Proposta;
  enviado: number;
  respostaDia: number;
  ronda: number;
  origem: 'utilizador' | 'director' | 'ia';
  estado: 'pendente' | 'aceite' | 'recusada' | 'contraproposta' | 'fechada';
  resposta?: Resposta;
  /** O utilizador enviou-a apesar de um aviso grave do director (pagamento final enorme, prestação abaixo dos juros). */
  avisoIgnorado?: boolean;
}

/** Acordo fora do mandato à espera da aprovação do utilizador. */
export interface Aprovacao { id: number; clube: number; contrato: string; proposta: Proposta | null; termos: Termos | null; motivo: string; dia: number; pedido?: number; /** Bloco 4: liquidação com a carteira pessoal. */ liquidacao?: PedidoLiquidacao }

export class GestaoDividas {
  pedidos: Pedido[] = [];
  /** Programa de regularização do fisco aberto por país (dia em que fecha). */
  programaFisco = new Map<string, number>();
  /** Reputação do gestor por clube (0–100; o do utilizador vem da carreira). */
  reputacaoGestor = new Map<number, number>();
  /** Bloco 3: modo por clube ("eu" ou "delegar") e excepções por contrato; mandato; aprovações; relatórios (caixa de entrada). */
  modo = new Map<number, 'eu' | 'delegar'>();
  excecoes = new Map<string, 'eu' | 'delegar'>();
  mandatos = new Map<number, Mandato>();
  aprovacoes: Aprovacao[] = [];
  relatorios: Relatorio[] = [];
  /** Reputação do director (por membro do staff) e confiança da direcção no director e no utilizador (0–100). */
  reputacaoDirector = new Map<string, number>();
  confiancaDirector = new Map<number, number>();
  confiancaUtilizador = new Map<number, number>();
  /** Última liquidação feita (ou pedida) pelo director, por clube. */
  ultimaLiquidacao = new Map<number, number>();
  private seq = 0;
  private aposProcessar: number[] = [];

  mandato(c: number): Mandato {
    return this.mandatos.get(c) ?? MANDATO_PADRAO;
  }

  /** Modo de um contrato: a excepção do contrato, ou o geral do clube ("eu" por omissão). */
  modoContrato(c: number, contrato: string): 'eu' | 'delegar' {
    return this.excecoes.get(contrato) ?? this.modo.get(c) ?? 'eu';
  }

  /** Delegar ou retirar a delegação (geral ou de um contrato). As propostas já enviadas seguem até à resposta. */
  definirModo(c: number, modo: 'eu' | 'delegar', mandato?: Mandato, contrato?: string) {
    if (contrato) this.excecoes.set(contrato, modo); else this.modo.set(c, modo);
    if (mandato) this.mandatos.set(c, mandato);
  }

  relatorio(r: Relatorio) {
    this.relatorios.push(r);
    if (this.relatorios.length > 400) this.relatorios.splice(0, this.relatorios.length - 400);
    this.evento(r.clube, r.dia, `Director Financeiro — ${r.titulo}: ${r.texto}`);
  }

  pedirAprovacao(c: number, contrato: string, proposta: Proposta, t: Termos, motivo: string, dia: number, pedido?: number) {
    if (this.aprovacoes.some((a) => a.clube === c && a.contrato === contrato)) return;
    this.aprovacoes.push({ id: ++this.seq, clube: c, contrato, proposta, termos: t, motivo, dia, pedido });
  }

  /** Liquidação que precisa da carteira pessoal: o director nunca a usa sem aprovação. */
  pedirAprovacaoLiquidacao(c: number, p: PedidoLiquidacao, motivo: string, dia: number): boolean {
    if (this.aprovacoes.some((a) => a.clube === c && a.contrato === p.contrato)) return false;
    this.aprovacoes.push({ id: ++this.seq, clube: c, contrato: p.contrato, proposta: null, termos: null, motivo, dia, liquidacao: p });
    return true;
  }

  /** O utilizador aprova (envia a proposta ou aceita a contraproposta) ou recusa um acordo fora do mandato. */
  aprovar(id: number, sim: boolean, dia: number): string {
    const a = this.aprovacoes.find((x) => x.id === id);
    if (!a) return 'pedido inexistente';
    this.aprovacoes = this.aprovacoes.filter((x) => x !== a);
    if (a.liquidacao) return sim ? liquidar(this.e, a.clube, a.liquidacao, dia, 'director') : '';
    if (!sim) { if (a.pedido) this.responderContraproposta(a.pedido, 'recusar', dia); return ''; }
    if (a.pedido) return this.responderContraproposta(a.pedido, 'aceitar', dia);
    const r = this.propor(a.clube, a.contrato, a.proposta!, dia, 'director');
    return typeof r === 'string' ? r : '';
  }

  constructor(private e: Economia) {}

  /** Director Financeiro do clube: nível e contactos (atributo "contactos" se existir; senão o nível). */
  director(c: number): ContextoReneg['director'] {
    const m = this.e.staff.porClube[c]?.find((x) => x.cargo === 'diretor_financeiro');
    if (!m) return null;
    const a = m.atributos as Record<string, number | undefined>;
    return { nivel: m.nivel, contactos: a.contactos ?? m.nivel, negociacao: a.negociacao ?? m.nivel, contactosTipo: m.contactosTipo };
  }

  programaAberto(c: number, dia: number): boolean {
    const fim = this.programaFisco.get(this.e.w.clubes[c].pais);
    return !!fim && dia <= fim;
  }

  contexto(c: number, dia: number): ContextoReneg {
    const s = this.e.clubes;
    return {
      saude: Math.min(2, this.e.calcularSaude(c)),
      avisos: s.avisosN[c] && dia - s.avisosDesde[c] <= 365 ? s.avisosN[c] : 0,
      reputacaoGestor: this.reputacaoGestor.get(c) ?? 50,
      director: this.director(c),
      programaFisco: this.programaAberto(c, dia),
    };
  }

  contrato(c: number, id: string): ContratoDivida | undefined {
    return this.e.dividas.de(c).find((k) => k.id === id);
  }

  pendente(c: number, id: string): Pedido | undefined {
    return this.pedidos.find((p) => p.clube === c && p.contrato === id && (p.estado === 'pendente' || p.estado === 'contraproposta'));
  }

  /** Envia uma proposta. Devolve o pedido ou o motivo pelo qual não pode ser enviada. */
  propor(c: number, contrato: string, proposta: Proposta, dia: number, origem: Pedido['origem'] = 'utilizador', ronda = 1): Pedido | string {
    const k = this.contrato(c, contrato);
    if (!k) return 'contrato inexistente';
    const bloq = podeRenegociar(k, dia);
    if (bloq) return bloq;
    if (this.pendente(c, contrato)) return 'já há uma proposta à espera de resposta';
    const t = termos(k, proposta, this.contexto(c, dia));
    if (t.impossivel) return t.impossivel;
    if (t.entrada > Math.max(0, this.e.clubes.paraPagar(c)) + 1) return `caixa insuficiente para a entrada: faltam ${Math.round(t.entrada - Math.max(0, this.e.clubes.paraPagar(c)))} €`;
    const rng = Rng.de(this.e.w.semente, 'reneg-dias', this.e.w.clubes[c].id, contrato, dia, ronda);
    const p: Pedido = { id: ++this.seq, clube: c, contrato, proposta, enviado: dia, respostaDia: dia + diasResposta(k.credor, this.director(c)?.nivel ?? null, rng), ronda, origem, estado: 'pendente' };
    // Aviso grave do director que o utilizador ignora: prestação abaixo dos juros ou pagamento final acima do limite prudente.
    if (origem === 'utilizador' && this.director(c)) {
      const prud = (this.e.staff.porClube[c]?.find((x) => x.cargo === 'diretor_financeiro')?.atributos as Record<string, number> | undefined)?.prudencia ?? 10;
      const lim = Math.max(1, this.e.clubes.receitaPrevista[c]) * Math.max(0.2, D.final_max_receita - D.final_por_ponto * prud);
      p.avisoIgnorado = t.naoCobreJuros || t.final > 0.8 * lim;
    }
    this.pedidos.push(p);
    return p;
  }

  /** Respostas que chegaram até ao dia (chamado todas as semanas). */
  processar(dia: number) {
    for (const p of this.pedidos) {
      if (p.estado !== 'pendente' || p.respostaDia > dia) continue;
      const k = this.contrato(p.clube, p.contrato);
      if (!k) { p.estado = 'fechada'; continue; }
      const ctx = this.contexto(p.clube, p.respostaDia);
      // A semente é do pedido (clube, contrato, dia de envio e ronda): recarregar o jogo não muda a resposta.
      const r = responder(k, p.proposta, ctx, Rng.de(this.e.w.semente, 'reneg', this.e.w.clubes[p.clube].id, p.contrato, p.enviado, p.ronda), p.ronda);
      p.resposta = r;
      const nome = DEF_CREDOR[k.credor].nome;
      if (r.tipo === 'aceita') {
        this.fechar(p, k, r.termos.entrada, p.proposta, p.respostaDia);
        if (p.origem === 'director') this.relatorio({ clube: p.clube, dia: p.respostaDia, titulo: `Acordo: ${nome}`, texto: `O credor aceitou: prestação ${M(r.termos.prestacao)} durante ${r.termos.meses} meses a ${(100 * r.termos.juro).toFixed(2).replace('.', ',')}%.`, custo: 0 });
        this.evento(p.clube, p.respostaDia, `${nome} aceita a renegociação: prestação ${M(r.termos.prestacao)}/mês durante ${r.termos.meses} meses a ${(100 * r.termos.juro).toFixed(2).replace('.', ',')}%${r.termos.final > 0 ? `, pagamento final ${M(r.termos.final)}` : ''}`);
      } else if (r.tipo === 'contraproposta') {
        p.estado = 'contraproposta';
        if (p.origem !== 'utilizador') this.aposProcessar.push(p.id);
        this.evento(p.clube, p.respostaDia, `${nome} faz uma contraproposta (${r.motivo}): redução de ${Math.round(100 * r.proposta.reducao)}%, juro ${(100 * r.termos.juro).toFixed(2).replace('.', ',')}%${r.proposta.entrada ? `, entrada ${M(r.proposta.entrada)}` : ''}${r.proposta.garantias.length ? `, garantia: ${r.proposta.garantias.join(', ')}` : ''}`);
      } else {
        p.estado = 'recusada';
        k.esperaAte = Math.max(k.esperaAte, p.respostaDia + R.espera_recusa);
        if (p.origem === 'director') this.relatorio({ clube: p.clube, dia: p.respostaDia, titulo: `Recusa: ${nome}`, texto: `O credor recusou (${r.motivo}). Volto a tentar daqui a ${R.espera_recusa} dias, se ainda for preciso.`, custo: 0 });
        this.evento(p.clube, p.respostaDia, `${nome} recusa a renegociação: ${r.motivo}. Nova proposta só daqui a ${R.espera_recusa} dias`);
      }
    }
    // O director responde às contrapropostas dos pedidos dele.
    for (const id of this.aposProcessar.splice(0)) directorResponde(this.e, id, dia);
    // Mantém só os pedidos dos últimos 2 anos.
    this.pedidos = this.pedidos.filter((p) => p.estado === 'pendente' || p.estado === 'contraproposta' || dia - p.enviado < 730);
  }

  /** Resposta do clube a uma contraproposta: aceitar (acordo já), recusar (espera de 90 dias) ou nova proposta (ronda seguinte). */
  responderContraproposta(pedido: number, decisao: 'aceitar' | 'recusar' | Proposta, dia: number): string {
    const p = this.pedidos.find((x) => x.id === pedido);
    if (!p || p.estado !== 'contraproposta' || p.resposta?.tipo !== 'contraproposta') return 'não há contraproposta';
    const k = this.contrato(p.clube, p.contrato);
    if (!k) return 'contrato inexistente';
    const cp = p.resposta;
    if (decisao === 'aceitar') {
      if (cp.termos.entrada > Math.max(0, this.e.clubes.paraPagar(p.clube)) + 1) return 'caixa insuficiente para a entrada';
      this.fechar(p, k, cp.termos.entrada, cp.proposta, dia);
      this.evento(p.clube, dia, `Acordo com ${DEF_CREDOR[k.credor].nome}: prestação ${M(cp.termos.prestacao)}/mês, ${cp.termos.meses} meses`);
      return '';
    }
    if (decisao === 'recusar') {
      p.estado = 'recusada';
      k.esperaAte = Math.max(k.esperaAte, dia + R.espera_recusa);
      return '';
    }
    if (p.ronda >= R.rondas) return `máximo de ${R.rondas} rondas`;
    p.estado = 'fechada';
    const r = this.propor(p.clube, p.contrato, decisao, dia, p.origem, p.ronda + 1);
    return typeof r === 'string' ? r : '';
  }

  private fechar(p: Pedido, k: ContratoDivida, entrada: number, proposta: Proposta, dia: number) {
    const s = this.e.clubes, c = p.clube;
    const t = termos(k, proposta, this.contexto(c, dia));
    s.mover(c, -entrada, 'amortizacao', `entrada do acordo — ${DEF_CREDOR[k.credor].nome}`);
    aplicarAcordo(k, t, proposta, dia);
    k.acordo = { origem: p.origem, avisoIgnorado: !!p.avisoIgnorado };
    // Confiança da direcção no director: acordo que alivia a caixa; pagamento final acima de 1× a receita pesa.
    if (p.origem === 'director') {
      const d = (D.confianca_acordo) + (t.final > s.receitaPrevista[c] ? D.confianca_final_enorme : 0);
      this.confiancaDirector.set(c, Math.max(0, Math.min(100, (this.confiancaDirector.get(c) ?? 60) + d)));
    }
    // Programa do fisco: perdão parcial das multas (fracção do capital).
    if (k.credor === 'fisco' && this.programaAberto(c, dia)) { const f = 1 - PF.perdao; k.capital *= f; k.prestacao *= f; k.final *= f; }
    this.e.dividas.sincronizar(s, c);
    p.estado = 'aceite';
  }

  /**
   * Fim do mês: um acordo renegociado com 3 prestações em atraso caduca — juro agravado e sem renegociar durante
   * 2 épocas. Em Janeiro, sorteio dos programas de regularização do fisco por país.
   */
  mensal(dia: number) {
    const w = this.e.w;
    for (let c = 0; c < this.e.clubes.n; c++) for (const k of this.e.dividas.de(c)) {
      if (!k.renegociacoes || k.caducou || k.atrasos < 3) continue;
      k.caducou = true;
      k.juro *= 1 + R.falha_agrav_juro;
      k.prestacao = Math.max(k.prestacao, k.capital * k.juro);
      k.esperaAte = dia + R.bloqueio_falha_epocas * 365;
      if (k.acordo?.origem === 'director') this.confiancaDirector.set(c, Math.max(0, (this.confiancaDirector.get(c) ?? 60) + D.confianca_caducou));
      if (k.acordo?.origem === 'utilizador' && k.acordo.avisoIgnorado) this.confiancaUtilizador.set(c, Math.max(0, (this.confiancaUtilizador.get(c) ?? 60) + D.confianca_utilizador_aviso));
      this.evento(c, dia, `O acordo com ${DEF_CREDOR[k.credor].nome} caducou (prestações em atraso): juro agravado e sem renegociações durante ${R.bloqueio_falha_epocas} épocas`);
    }
    // Delegação: o director de cada clube que delegou decide este mês.
    const delegam = new Set<number>();
    for (const [c, m] of this.modo) if (m === 'delegar') delegam.add(c);
    for (const [id, m] of this.excecoes) if (m === 'delegar') delegam.add(Number(id.slice(1, id.indexOf('-'))));
    for (const c of delegam) delegarMes(this.e, c, dia);
    // Clubes da IA (Bloco 6): as mesmas regras, com o mandato do arquétipo; um pedido de cada vez por clube.
    const ocupados = new Set(this.pedidos.filter((p) => p.estado === 'pendente' || p.estado === 'contraproposta').map((p) => p.clube));
    for (let c = 0; c < this.e.clubes.n; c++) {
      if (w.liga[c] >= 0 && this.e.controlador(c).tipo === 'ia' && !this.e.clubes.administracaoAte[c]) {
        const crise = this.e.calcularSaude(c) >= 2;
        if (crise || this.e.clubes.emFaltaCaixa(c)) iaCriseFinanceira(this.e, c, dia, crise);
        if (crise) iaVendasCrise(this.e, c, dia);
      }
      if (w.liga[c] < 0 || ocupados.has(c) || this.modo.has(c) || this.e.clubes.administracaoAte[c] || !this.e.dividas.de(c).length) continue;
      if (this.e.controlador(c).tipo !== 'ia') continue;
      iaMes(this.e, c, dia);
    }
    const d = new Date(dia * 864e5);
    if (d.getUTCMonth() === 6) avaliarAno(this.e, dia);
    if (d.getUTCMonth() !== 0) return;
    const paises = new Set(w.clubes.map((c) => c.pais));
    for (const pais of paises) {
      if ((this.programaFisco.get(pais) ?? 0) >= dia) continue;
      if (Rng.de(w.semente, 'programa-fisco', pais, d.getUTCFullYear()).chance(PF.prob_ano)) {
        this.programaFisco.set(pais, dia + PF.duracao_dias);
        for (let c = 0; c < this.e.clubes.n; c++) if (w.clubes[c].pais === pais && this.e.dividas.de(c).some((k) => k.credor === 'fisco')) this.evento(c, dia, `Programa de regularização fiscal aberto até ${new Date((dia + PF.duracao_dias) * 864e5).toISOString().slice(0, 10)}: prazos até ${PF.prazo_max} meses e perdão parcial de multas`);
      }
    }
  }

  private evento(c: number, dia: number, texto: string) {
    this.e.eventos.push({ dia, clube: c, tipo: 'divida', texto });
  }
}

const M = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toFixed(2).replace('.', ',')} M€` : `${Math.round(x / 1e3)} mil €`);
