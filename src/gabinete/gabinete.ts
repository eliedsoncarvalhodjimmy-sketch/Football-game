// Gabinete do presidente (14/12/2026): mensagens do treinador e do chefe de recrutamento do clube do utilizador.
//   Treinador: antevisão de cada jogo oficial (onze e táctica que propõe, com as razões), análise depois do jogo,
//   reunião mensal com pedidos e queixas (reforços, plantel curto, descontentes, vendas).
//   Recrutamento: alvos por posição na abertura de cada janela (reunião conjunta com o treinador), relatório de jovens
//   (dia 15) e alertas de mercado (dia 8).
// Só lê o mundo (sementes próprias, sem cache partilhada), excepto a reunião de objectivos (19/12/2026), que fixa os
// orçamentos e o objectivo do dono do clube do utilizador (a decisão é dele; sem decisão, ficam as recomendações).
import { DIRECTOR } from '../config/directorDesportivo.ts';
import { mesChefeJuvenil } from '../academia/chefeJuvenil.ts';
import { relatorioDirector, semanaDirector } from '../direccao/trabalho.ts';
import { avisosCaixa37, mensagemExercicio } from './financeiro.ts';
import { RESUMO_FIN } from '../config/resumoFinanceiro.ts';
import { GABINETE as G } from '../config/gabinete.ts';
import { Rng } from '../core/rng.ts';
import { escolherOnze } from '../match/onze.ts';
import { condicaoActual, fadigaActual } from '../match/carga.ts';
import type { Lado } from '../match/rapido.ts';
import { NOME_FASE, nomeStaff, PONTO_FRACO, staffDoJogo } from '../match/staffJogo.ts';
import { avisosRisco, eArea, efeitosClube } from '../staff/efeitos.ts';
import { ECRA_STAFF, MAPA_TREINO } from '../config/staffEfeitos.ts';
import { IFM } from '../config/staffOvr.ts';
import { FASES_CT } from '../config/match2d/ct.ts';
import { ATRIBUTOS, IDX, N_ATR } from '../config/atributos.ts';
import { chamados } from '../match/criterio.ts';
import { orientacaoCompleta } from '../match/rapido.ts';
import { pesoJuventude } from '../match/juventude.ts';
import { JUVENTUDE_ONZE } from '../config/juventudeOnze.ts';
import { avisosCarga } from '../match/avisosCarga.ts';
import { avisar } from '../match/registoCarga.ts';
import { AVISOS_CARGA } from '../config/profundidade.ts';
import { NIVEIS_VIAGEM } from '../config/viagens.ts';
import { nomePais } from '../viagens/geo.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { emprestadosDe } from '../mercado/emprestados.ts';
import { precoCamisola, unidadesAno } from '../economia/camisolas.ts';
import { CAMISOLAS } from '../config/camisolas.ts';
import { F, N_F } from '../economia/adeptos22.ts';
import { NOME_PERFIL, NOME_HORIZONTE } from '../scouting/planoRecrutamento.ts';
import { JUNIORES as JN, LIMITES_JUVENIS, MAXIMO_JUVENIL } from '../config/academia.ts';
import { NOME_POSICAO, POSICOES } from '../config/papeis.ts';
import { PROPOSTAS_PATROCINIO as PP } from '../config/patrocinios.ts';
import { prepararPropostas, NOME_PATROC } from '../economia/patrociniosUtil.ts';
import { OBJECTIVOS_EPOCA as OBJ } from '../config/objectivos.ts';
import { actualizarAreas } from './objectivosAreas.ts';
import { OBJ_AREAS } from '../config/objectivosAreas.ts';
import { FOCO_MERCADO, NOME_FOCO } from '../config/focoMercado.ts';
import { aplicarPlaneamento, diaPlaneamento, proporPlaneamento, type EscolhaPlaneamento, type PlanoMercado } from './planeamento.ts';
import { prepararReuniao, aplicarObjectivos, validar, anoEpoca, naJanela, NOME_INFRA, type Reuniao, type ObjectivosEpoca } from './objectivos.ts';
import { NOME_CONT, NOME_TACA, pareceres, type EscolhaObjectivos } from './objectivosCalc.ts';
import { necessidades, necessidadeDaPosicao, nomeClubeDe, custoAlvo, alvosPara, jovensTalentos, alertas, plantelUtil, mediaOnze, type Alvo } from './recrutamento.ts';

export type TipoMensagem = 'bilhetes' | 'objectivos' | 'juvenil' | 'plano' | 'conselhos' | 'antevisao' | 'analise' | 'pedidos' | 'janela' | 'jovens' | 'alertas' | 'pretemporada' | 'convocatoria' | 'carga' | 'emprestados' | 'camisolas' | 'balneario' | 'contrato' | 'patrocinio' | 'planeamento' | 'finais' | 'opcao' | 'filosofia' | 'equipa' | 'director' | 'vendaFutura' | 'contas' | 'caixa' | 'treinador';
export interface Mensagem {
  id: number;
  dia: number;
  autor: 'treinador' | 'recrutamento' | 'reuniao' | 'adjunto' | 'comercial' | 'jogador' | 'juvenil' | 'director' | 'financeiro';
  tipo: TipoMensagem;
  /** Balneário (18/12/2026): pedido a que a mensagem responde e o jogador que fala (capitão ou queixoso). */
  pedido?: number;
  quem?: number;
  titulo: string;
  linhas: string[];
  /** Jogadores citados (índice), com o texto e o grupo (posição pedida, tipo de alerta). */
  jogadores?: { j: number; texto: string; grupo?: string; preco?: number; estimado?: number; rotulo?: string }[];
  /** Antevisão: o onze proposto (índices, pela ordem dos lugares) e a formação. */
  onze?: number[];
  formacao?: string;
  /** Antevisão (Prompt 31): preparação da semana por fase (nome, 0–100). */
  prep?: [string, number][];
  /** Patrocínios (21/12/2026): época das propostas do director comercial (as opções ficam na economia). */
  patroc?: number;
  /** Abordagem de outro clube a um jovem (01/01/2027): os botões e o resultado vêm da academia. */
  abord?: number;
  /** Outro clube quer o nosso treinador, ou ele quer sair (01/01/2027): decisão em MercadoTreinadores. */
  trein?: number;
  /** Resumo do exercício (01/01/2027): época do balanço final de onde saem os números. */
  contas?: string;
  /** Prompt 35: época dos preços por decidir (cartão) e época do resultado das vendas. */
  bil?: number;
  bilRes?: number;
  /** Prompt 28: mensagem das finais UEFA — importância (2 essencial mínima, 1 essencial, 0 pormenor) e concurso da
   *  candidatura do utilizador (botões de escolha). */
  fin?: number;
  cand?: number;
}

/** 1.º de Agosto (G.arquivo_pretemporada) seguinte ao dia `d` (ou o próprio). */
export function arquivoPretemporada(d: number): number {
  const x = new Date(d * 864e5), y = x.getUTCFullYear(), { mes, dia } = G.arquivo_pretemporada;
  const k = Date.UTC(y, mes, dia) / 864e5;
  return k >= d ? k : Date.UTC(y + 1, mes, dia) / 864e5;
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const M = (v: number) => `${(v / 1e6).toFixed(1).replace('.', ',')} M€`;

export class Gabinete {
  mensagens: Mensagem[] = [];
  /** Arquivadas pelo presidente (id → dia do arquivamento). */
  arquivadas = new Map<number, number>();
  /** Desarquivadas pelo presidente (ficam fora do arquivo automático). */
  mantidas = new Set<number>();
  private seq = 0;
  private janelaAberta = false;
  /** Relatório juvenil (18/12/2026): OVR dos juniores no último relatório; último pedido por escalão. */
  private ovrJovens = new Map<number, number>();
  /** Atributos do plantel no último relatório mensal (Prompt 31: quem evoluiu, em quê e com quem). */
  private atrPlantel = new Map<number, number[]>();
  private ultimoPedido = new Map<string, number>();
  /** Época do último resumo do exercício já enviado. */
  private ultimoExercicio = '';
  /** Dia da última proposta de saídas da academia já avisada (31/12/2026). */
  private ultimoExcedente = -1;

  /** Reunião de objectivos (19/12/2026): a aberta (com o dia) e os objectivos decididos por época. */
  reuniaoObj: (Reuniao & { dia: number }) | null = null;
  objectivos = new Map<number, ObjectivosEpoca>();
  /** Planeamento de Mercado da época: aberto a 30 de Junho depois dos objectivos; decidido ou automático. */
  planeamento: PlanoMercado | null = null;

  constructor(public w: World, public c: number) {}

  ultimoId(): number { return this.seq; }

  /** Objectivos da época ainda por fixar (o plano de recrutamento espera pela reunião). */
  objectivosPendentes(dia: number): boolean { return (naJanela(dia) || naJanela(dia + OBJ.prazo_dias)) && !this.objectivos.has(anoEpoca(dia + OBJ.prazo_dias)); }

  /** 28 de Junho: abre a reunião; sem decisão no prazo, ficam as recomendações da equipa. */
  private objectivosDia(d: number, t: Temporada | undefined) {
    const ano = anoEpoca(d);
    if (!this.objectivos.has(ano) && this.reuniaoObj?.ano !== ano && naJanela(d)) {
      const r = prepararReuniao(this.w, this.c, d, t);
      if (!r) return;
      this.reuniaoObj = { ...r, dia: d };
      const p = r.proposta, rec = r.rec, M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
      const liga = r.liga.find((o) => o.id === p.liga)!;
      this.pôr({ dia: d, autor: 'reuniao', tipo: 'objectivos', titulo: 'Reunião de objectivos da época', linhas: [
        `Presidente, reunimo-nos para fixar os objectivos da época. Pela força do plantel, o treinador conta acabar por volta do ${r.esperada}.º lugar.`,
        `Treinador: na liga proponho «${liga.nome}»${r.taca ? `; na ${r.taca.nome}, «${NOME_TACA[r.taca.rec].toLowerCase()}»` : ''}${r.cont ? `; na ${r.cont.nome}, «${NOME_CONT[r.cont.rec].toLowerCase()}»` : ''}.`,
        `Chefe de recrutamento: para estes objectivos peço ${M(rec.transferenciasChefe)} em transferências (${r.base.necessidades} ${r.base.necessidades === 1 ? 'posição a reforçar' : 'posições a reforçar'}).`,
        `Director financeiro: conto facturar ${M(rec.faturacao)}; salários até ${M(rec.salarios)} e transferências até ${M(rec.transferenciasMax)} sem tocar na reserva de ${M(rec.reserva)}.${p.infra !== 'nenhuma' ? ` Há caixa para a obra: ${NOME_INFRA[p.infra as keyof typeof NOME_INFRA].toLowerCase()}.` : ''}`,
        `Director comercial: ${rec.camisolas.toLocaleString('pt-PT')} camisolas e +${String(rec.socios).replace('.', ',')}% de sócios.`,
        `Os objectivos decide o presidente, em Reuniões. Sem decisão em ${OBJ.prazo_dias} dias, ficam estas recomendações.`,
      ] });
    }
    const r = this.reuniaoObj;
    if (r && !this.objectivos.has(r.ano) && d >= r.dia + OBJ.prazo_dias) this.decidirObjectivos(r.proposta, d, 'automatico');
    // Objectivos por áreas (24/12/2026): o que se mede na época (vendas de formados, equipas de formação, lucro…).
    const vig = this.objectivosEmVigor();
    if (vig?.areas) actualizarAreas(this.w, this.c, vig.areas, d);
    // Planeamento de Mercado: a 30 de Junho (ou logo que os objectivos fiquem fixados), dentro da janela da reunião.
    const o = this.objectivos.get(anoEpoca(d)), pm = this.planeamento;
    if (o && pm?.ano !== o.ano && naJanela(d) && d >= Math.max(diaPlaneamento(o.ano), o.decidido)) {
      const p = proporPlaneamento(this.w, this.c, d, o);
      this.planeamento = p;
      const nome = (q: { pos: string }) => (NOME_POSICAO[q.pos as keyof typeof NOME_POSICAO] ?? q.pos).toLowerCase();
      this.pôr({ dia: d, autor: 'recrutamento', tipo: 'planeamento', titulo: 'Planeamento de Mercado', linhas: [
        p.posicoes.length ? `Presidente, faltam-nos: ${p.posicoes.map((q) => `${nome(q)} (prioridade ${OBJ_AREAS.prioridade[q.prioridade - 1].toLowerCase()})`).join(', ')}.` : 'Presidente, o plantel não tem posições a precisar de reforço: ficamos atentos a oportunidades.',
        `Recomendo a abordagem «${NOME_FOCO[p.recomendado]}». ${p.recPorque}`,
        `Escolha a abordagem em Reuniões. Sem decisão em ${OBJ_AREAS.planeamento.prazo_dias} dias, fica esta.`,
      ] });
    }
    const p = this.planeamento;
    if (p && !p.decidido && d >= p.dia + OBJ_AREAS.planeamento.prazo_dias) this.decidirPlaneamento({}, d, 'automatico');
  }

  /** Decisão do Planeamento de Mercado (presidente ou automática): fica a abordagem e o chefe traz os primeiros nomes. */
  decidirPlaneamento(x: EscolhaPlaneamento, dia: number, modo: 'presidente' | 'automatico') {
    const p = this.planeamento;
    if (!p || p.decidido) throw new Error('Não há planeamento de mercado aberto.');
    aplicarPlaneamento(this.w, this.c, p, x, dia, modo);
    const jogadores: NonNullable<Mensagem['jogadores']> = [], usados = new Set<number>();
    for (const q of p.posicoes.slice(0, FOCO_MERCADO.posicoes_com_nomes)) for (const a of alvosPara(this.w, this.c, necessidadeDaPosicao(this.w, this.c, q), dia, usados)) {
      usados.add(a.j);
      jogadores.push(this.linhaAlvo(a, `${NOME_POSICAO[q.pos] ?? q.pos} — ${q.porque}`));
    }
    this.pôr({ dia, autor: 'recrutamento', tipo: 'planeamento', titulo: modo === 'presidente' ? 'Planeamento de Mercado aprovado' : 'Planeamento de Mercado: fica a recomendação do chefe', linhas: [
      `Abordagem de mercado: ${NOME_FOCO[p.foco!]}. Os olheiros e os conselhos semanais dão-lhe preferência.`,
      jogadores.length ? 'Os primeiros nomes para as posições mais urgentes:' : 'Ainda não tenho nomes ao nosso alcance; os olheiros vão procurar.',
    ], jogadores });
  }

  /** Os objectivos da última época fixada (os de área mantêm-se até à reunião seguinte). */
  objectivosEmVigor(): ObjectivosEpoca | undefined { let m = -Infinity; for (const a of this.objectivos.keys()) if (a > m) m = a; return this.objectivos.get(m); }

  /** Decisão dos objectivos (presidente ou automática): aplica e passa à reunião de contratações. */
  decidirObjectivos(x: EscolhaObjectivos, dia: number, modo: 'presidente' | 'automatico') {
    const r = this.reuniaoObj;
    if (!r || this.objectivos.has(r.ano)) throw new Error('Não há reunião de objectivos aberta.');
    validar(r, x);
    const real = { liga: r.liga.find((o) => o.id === x.liga)!.realismo, taca: r.taca?.opcoes.find((o) => o.id === x.taca)?.realismo ?? null, cont: r.cont?.opcoes.find((o) => o.id === x.continental)?.realismo ?? null };
    const ps = pareceres(r.base, x, real);
    this.objectivos.set(r.ano, aplicarObjectivos(this.w, this.c, dia, r, x, modo));
    const nome = { treinador: 'Treinador', recrutamento: 'Chefe de recrutamento', financeiro: 'Director financeiro', comercial: 'Director comercial' };
    this.pôr({ dia, autor: 'reuniao', tipo: 'objectivos', titulo: modo === 'presidente' ? 'Objectivos da época fixados' : 'Objectivos da época: ficam as recomendações', linhas: [
      modo === 'presidente' ? 'O presidente fixou os objectivos da época. Os orçamentos ficam já em vigor.' : 'Sem decisão do presidente no prazo, ficam os objectivos que a equipa recomendou. Os orçamentos ficam já em vigor.',
      ...ps.map((p) => `${nome[p.quem]} (${p.aprova ? 'aprova' : 'com reservas'}): ${p.texto}`),
      'Pode acompanhar os objectivos em Reuniões.',
    ] });
    const liga = r.liga.find((o) => o.id === x.liga)!;
    this.planoRecrutamento(dia, `Na reunião de contratações, a partir dos objectivos (${liga.nome.toLowerCase()})`);
  }


  /** Reuniões (16/12/2026): o presidente arquiva, desarquiva ou elimina mensagens. Não mexe na simulação. */
  arrumar(ids: number[], accao: 'arquivar' | 'desarquivar' | 'eliminar', dia: number) {
    const s = new Set(ids);
    if (accao === 'eliminar') this.eliminar(s);
    else for (const i of s) { if (accao === 'arquivar') { if (!this.arquivadas.has(i)) this.arquivadas.set(i, dia); this.mantidas.delete(i); } else { this.arquivadas.delete(i); this.mantidas.add(i); } }
  }

  private eliminar(s: Set<number>) {
    this.mensagens = this.mensagens.filter((m) => !s.has(m.id));
    for (const i of s) { this.arquivadas.delete(i); this.mantidas.delete(i); }
  }

  /** Dia em que a mensagem passa (passou) a arquivada: à mão; sozinha ao fim de `arquivar_apos_dias`;
   *  as de pré-temporada no 1.º de Agosto seguinte (18/12/2026). null: o presidente desarquivou-a. */
  arquivadaEm(m: Mensagem): number | null {
    const a = this.arquivadas.get(m.id);
    if (a !== undefined) return a;
    if (this.mantidas.has(m.id)) return null;
    const auto = m.dia + G.arquivar_apos_dias + 1;
    return m.tipo === 'pretemporada' || m.tipo === 'plano' ? Math.min(auto, arquivoPretemporada(m.dia)) : auto;
  }

  /** Arquivada: à mão, ou sozinha (excepto se o presidente a desarquivou). */
  arquivada(m: Mensagem, dia: number): boolean {
    const a = this.arquivadaEm(m);
    return a !== null && dia >= a;
  }

  /** Convocatórias das selecções (15/12/2026): no dia em que saem, o treinador adjunto diz quem dos nossos foi chamado. */
  convocatoria(dia: number) {
    const s = this.w.selecoes, st = this.w.jogadores, cv = s?.ultimaConvocatoria();
    if (!s || !st || !cv || cv.dia !== dia) return;
    const nossos: { j: number; texto: string; grupo: string }[] = [];
    for (const [eq, js] of cv.porSelecao) {
      if (cv.equipas && !cv.equipas.includes(eq)) continue;
      for (const j of js) if (st.clube[j] === this.c) nossos.push({ j, texto: `${st.internacionalizacoes[j]} internacionalizações`, grupo: s.nomes.get(eq) ?? eq });
    }
    nossos.sort((a, b) => a.grupo.localeCompare(b.grupo, 'pt') || st.ovrNat(b.j) - st.ovrNat(a.j));
    const n = nossos.length, pais = new Set(nossos.map((x) => x.grupo)).size;
    this.pôr({ dia, autor: 'adjunto', tipo: 'convocatoria', titulo: `Convocatórias: ${cv.nome}`, jogadores: nossos,
      linhas: [n ? `Presidente, ${n === 1 ? 'um jogador nosso foi convocado' : `${n} jogadores nossos foram convocados`}${pais > 1 ? ` por ${pais} selecções` : ''}. Voltam depois dos jogos; vou acompanhar a carga de cada um.`
        : 'Presidente, desta vez nenhum jogador nosso foi convocado. Aproveitamos a paragem para treinar com o grupo todo.'] });
  }

  /** Relatório mensal dos emprestados (17/12/2026): o treinador adjunto diz como estão a jogar os nossos jogadores
   *  emprestados (jogos, minutos, golos, assistências, lesões e o OVR desde que saíram). */
  emprestados(dia: number) {
    const w = this.w, st = w.jogadores;
    if (!st) return;
    const lista = emprestadosDe(w, this.c, dia);
    if (!lista.length) return;
    const jogadores = lista.map((x) => {
      const dOvr = x.ovr - x.ovr0;
      const les = x.lesaoDias > 0 ? `lesionado (${x.lesaoDias} dias)` : x.lesoes ? `${x.lesoes} ${x.lesoes === 1 ? 'lesão' : 'lesões'}, já recuperado` : 'sem lesões';
      return { j: x.j, grupo: w.clubes[x.clube]?.nome ?? '', texto: `${x.jogos} J · ${x.minutos}′ · ${x.golos} G · ${x.assist} A · ${les} · OVR ${x.ovr0} → ${x.ovr} (${dOvr > 0 ? '+' : ''}${dOvr})` };
    });
    const sobem = lista.filter((x) => x.ovr > x.ovr0).length, poucos = lista.filter((x) => x.lesaoDias === 0 && x.jogos <= 1).length;
    const lesionados = lista.filter((x) => x.lesaoDias > 0).length;
    const mes = MESES[new Date(dia * 864e5).getUTCMonth()];
    this.pôr({ dia, autor: 'adjunto', tipo: 'emprestados', titulo: `Emprestados: relatório de ${mes}`, jogadores,
      linhas: [`Presidente, temos ${lista.length} ${lista.length === 1 ? 'jogador emprestado' : 'jogadores emprestados'}. Desde que saíram: ${sobem} ${sobem === 1 ? 'subiu' : 'subiram'} de nível${lesionados ? `, ${lesionados} ${lesionados === 1 ? 'está lesionado' : 'estão lesionados'}` : ''}${poucos ? `, ${poucos} quase não ${poucos === 1 ? 'joga' : 'jogam'}` : ''}.`,
        'Os números são desde o início do empréstimo (na época actual). Pode vê-los no Plantel, separador Emprestados.'] });
  }

  /** Vendas de camisolas (17/12/2026): no dia 3, o director comercial faz o balanço do mês anterior e da época. */
  camisolas(dia: number) {
    const v = this.w.economia?.camisolas, st = this.w.jogadores!;
    const d = new Date((dia - 3) * 864e5), m = v?.meses.find((x) => x.ano === d.getUTCFullYear() && x.mes === d.getUTCMonth());
    if (!v || !m || !m.unidades) return;
    const preco = precoCamisola(this.w, this.c), n = (x: number) => Math.round(x).toLocaleString('pt-PT');
    const topMes = [...m.porJogador].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, CAMISOLAS.top);
    const epocaMesmo = v.meses.filter((x) => (x.mes >= 6 ? x.ano : x.ano - 1) === (m.mes >= 6 ? m.ano : m.ano - 1));
    const uEp = epocaMesmo.reduce((s, x) => s + x.unidades, 0), fEp = epocaMesmo.reduce((s, x) => s + x.faturacao, 0), rEp = epocaMesmo.reduce((s, x) => s + x.receita, 0);
    const porEp = new Map<number, number>();
    for (const x of epocaMesmo) for (const [j, u] of x.porJogador) porEp.set(j, (porEp.get(j) ?? 0) + u);
    const media = (unidadesAno(this.w, this.c) / 52) * (365 / 12 / 7);
    const contexto = m.mes === 11 ? 'O Natal é sempre o melhor mês do ano.' : m.mes === 6 || m.mes === 7 ? 'É o lançamento do equipamento novo: o pico do arranque da época.' : m.mes === 5 ? 'Junho é o mês mais fraco: sem jogos, as lojas param.' : '';
    const chegada = this.w.mercado?.contratos.chegada;
    const estrela = topMes.find(([j]) => chegada && dia - chegada[j] <= 70 && chegada[j] <= dia);
    const mes = MESES[m.mes];
    const linhas = [
      `Presidente, em ${mes} vendemos ${n(m.unidades)} camisolas a ${preco} € (${M(m.faturacao)} de facturação; ${M(m.receita)} para o clube, royalty de ${Math.round(this.w.economia!.clubes.p22[this.c * N_F + F.ROY] * 100)}% sobre o retalho licenciado).`,
      `${m.unidades >= media * 1.1 ? 'Acima' : m.unidades <= media * 0.9 ? 'Abaixo' : 'Em linha com'} o normal para o mês (${n(media)} por mês em média, pela nossa massa de adeptos). ${contexto}`.trim(),
      `Na época: ${n(uEp)} camisolas, ${M(fEp)} de facturação, ${M(rEp)} de receita para o clube.`,
    ];
    if (estrela) linhas.push(`A chegada de ${st.nomes[estrela[0]]} mexeu com as vendas: ${n(estrela[1])} camisolas com o nome dele só este mês.`);
    this.pôr({ dia, autor: 'comercial', tipo: 'camisolas', titulo: `Camisolas: vendas de ${mes}`, linhas,
      jogadores: topMes.map(([j, u], i) => ({ j, grupo: `Top ${CAMISOLAS.top} do mês`, texto: `${i + 1}.º · ${n(u)} camisolas no mês (${M(u * preco)}) · ${n(porEp.get(j) ?? u)} na época` })) });
  }

  /** Patrocínios (21/12/2026): o director comercial apresenta a renovação ou novos patrocinadores para os contratos que
   *  acabam no fim da época; o presidente escolhe (se não escolher, fica a recomendação dele). */
  patrocinios(dia: number) {
    const e = this.w.economia;
    if (!e) return;
    // As que já foram apresentadas nesta época (e a escolha do presidente) ficam como estão.
    const ps = prepararPropostas(this.w, this.c, dia).filter((q) => !e.patrocPropostas.some((p) => p.ano === q.ano && p.tipo === q.tipo));
    if (!ps.length) return;
    e.patrocPropostas = [...e.patrocPropostas, ...ps];
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const linhas = [`Presidente, ${ps.length === 1 ? 'há um contrato comercial que acaba' : `há ${ps.length} contratos comerciais que acabam`} no fim da época. Falei com o patrocinador actual e procurei alternativas, de acordo com a nossa reputação, os adeptos, a Europa e as ambições do clube.`];
    for (const p of ps) {
      linhas.push(`${NOME_PATROC[p.tipo]}:`);
      p.opcoes.forEach((op, k) => linhas.push(`  ${k === p.recomendada ? '★ ' : ''}${op.nome}: ${M(op.valor)}/ano por ${op.anos} épocas${op.ucl || op.uel || op.titulo ? ` · bónus +${pct(op.ucl)} Champions${op.uel ? `, +${pct(op.uel)} Liga Europa` : ''}, +${pct(op.titulo)} por título` : ''}`));
    }
    linhas.push(`Recomendo as opções marcadas com ★ (melhor valor esperado para o que podemos ganhar). Se não decidir até ao fim da época, avanço com elas.`);
    this.pôr({ dia, autor: 'comercial', tipo: 'patrocinio', titulo: 'Patrocínios: propostas para a próxima época', linhas, patroc: ps[0].ano });
  }

  /** Reunião de início de época (18/12/2026): o plano de recrutamento que o treinador e o chefe de recrutamento fixaram
   *  (prioridades, perfil, horizonte, orçamento e ligas); em Janeiro, a revisão. */
  planoRecrutamento(dia: number, objectivos?: string) {
    const w = this.w, p = w.mercado?.recrutamento.porClube.get(this.c);
    if (!p) return;
    const rev = p.revisto !== p.dia && !objectivos;
    const ligas = p.ligas.map((l) => w.ligas[l]?.regras.nome).filter(Boolean);
    const linhas = [
      `${rev ? 'Revimos o plano a meio da época' : objectivos ? `${objectivos}, o treinador e eu fixámos o plano de recrutamento` : 'Na reunião de início de época, o treinador e eu fixámos o plano de recrutamento'}: perfil ${NOME_PERFIL[p.perfil]}, ${NOME_HORIZONTE[p.horizonte]}.`,
      p.prioridades.length ? `Prioridades: ${p.prioridades.map((x, i) => `${i + 1}) ${x.texto}`).join('; ')}.` : 'O plantel não tem posições prioritárias: ficamos atentos a oportunidades.',
      p.orcamento > 0 ? `Orçamento de transferências: ${M(p.orcamento)}.` : 'Orçamento de transferências: ainda sem verba; procuramos livres, empréstimos e negócios que se paguem com vendas até o presidente o definir.',
      ligas.length ? `Os olheiros vão observar: ${ligas.join(', ')}. Vou mudando as ligas ao longo do ano${w.mercado!.scouting.fixas.has(this.c) ? ' (agora seguem as que o presidente escolheu)' : ''}.` : 'Não temos olheiros para enviar a outras ligas.',
    ];
    this.pôr({ dia, autor: 'reuniao', tipo: 'plano', titulo: rev ? 'Revisão do plano de recrutamento' : objectivos ? 'Reunião de contratações: plano de recrutamento' : 'Início de época: plano de recrutamento', linhas });
  }

  /** Resumo semanal dos conselhos dos olheiros pelo chefe de recrutamento (18/12/2026), à segunda-feira. */
  private ultimoConselho = 0;
  resumoConselhos(dia: number) {
    const w = this.w, st = w.jogadores!, cs = w.mercado?.conselhos;
    if (!cs) return;
    const novos = cs.caixa.filter((x) => x.id > this.ultimoConselho);
    if (!novos.length) return;
    this.ultimoConselho = Math.max(...novos.map((x) => x.id));
    const n = (t: string) => novos.filter((x) => x.tipo === t).length;
    const conta = [['recomendar', 'para contratar'], ['alternativa', 'alternativas mais baratas'], ['oportunidade', 'oportunidades'], ['caro', 'demasiado caros'], ['oculto', 'com riscos de carácter'], ['lesoes', 'com historial de lesões'], ['perder_valor', 'do nosso plantel a perder valor']]
      .filter(([t]) => n(t)).map(([t, s]) => `${n(t)} ${s}`);
    const linhas = [`Presidente, os olheiros deixaram ${novos.length} ${novos.length === 1 ? 'conselho' : 'conselhos'} esta semana: ${conta.join(', ')}.`];
    const porque: Record<string, string> = { recomendar: 'entra no onze', alternativa: 'faz o mesmo papel por menos dinheiro', oportunidade: 'pode sair barato', caro: 'pedem mais do que vale', oculto: 'pode render abaixo do que promete', lesoes: 'risco físico', perder_valor: 'vale mais vender agora' };
    for (const x of [...novos].sort((a, b) => b.confianca - a.confianca).slice(0, 3)) linhas.push(`${st.nomes[x.jogador]}: ${porque[x.tipo] ?? ''} (confiança ${x.confianca}%${x.confianca < 50 ? ', ainda os conhecemos pouco' : ''}).`);
    linhas.push('A confiança mostra quanto os conhecemos: abaixo de 50% vale a pena observá-los mais antes de avançar. Os conselhos estão no Recrutamento.');
    this.pôr({ dia, autor: 'recrutamento', tipo: 'conselhos', titulo: 'Resumo semanal dos conselhos dos olheiros', linhas });
  }

  /** Mensagem de outro módulo (a pré-temporada). */
  publicar(m: Omit<Mensagem, 'id'>) { this.pôr(m); }

  pôr(m: Omit<Mensagem, 'id'>): number {
    this.mensagens.push({ ...m, id: ++this.seq });
    if (this.mensagens.length > G.maximo_mensagens) this.mensagens.splice(0, this.mensagens.length - G.maximo_mensagens);
    return this.seq;
  }

  /** Ao começar a carreira: antevisão do 1.º jogo da semana (se houver) e estado da janela. */
  inicio(segunda: number, t: Temporada | undefined) {
    this.janelaAberta = !!this.w.mercado?.janelaAberta(this.c, segunda);
    if (this.janelaAberta) this.reuniaoJanela(segunda);
    this.antevisao(segunda, t);
  }

  /** Fim do exercício económico (10 de Junho): logo que o balanço final fica guardado, no fecho dessa semana, o director financeiro resume-o. */
  exercicio(d: number) {
    const b = this.w.economia?.clubes.balancosEpoca.at(-1);
    if (!b || b.epoca === this.ultimoExercicio || d < b.dia || d - b.dia > RESUMO_FIN.prazo_dias) return;
    this.ultimoExercicio = b.epoca; mensagemExercicio(this.w, d, b);
  }

  /** Fim de cada dia simulado (16/12/2026: no próprio dia, não à segunda-feira). `jogos` são os jogos do dia. */
  dia(d: number, jogos: JogoR[], t: Temporada | undefined) {
    const w = this.w, c = this.c;
    if (!w.jogadores || !w.motor) return;
    // 18/12/2026: arquivadas há `eliminar_arquivadas_dias` saem sozinhas.
    const velhas = new Set<number>();
    for (const m of this.mensagens) { const a = this.arquivadaEm(m); if (a !== null && d - a >= G.eliminar_arquivadas_dias) velhas.add(m.id); }
    if (velhas.size) this.eliminar(velhas);
    this.objectivosDia(d, t);
    for (const j of jogos) if (j.r && (j.casa === c || j.fora === c)) this.analise(j, d);
    const dd = new Date(d * 864e5).getUTCDate();
    if (new Date(d * 864e5).getUTCDay() === 1) { this.resumoConselhos(d); this.avisosDeCarga(d, t); semanaDirector(w, c, d); }
    if ((JN.relatorio.dias as readonly number[]).includes(dd)) { this.relatorioJuvenil(d); this.pedidosJuvenis(d); }
    this.avisoExcedente(d);
    avisosCaixa37(w, c, d);
    if (dd === 1) this.reuniaoMensal(d);
    // 24/12/2026: o recrutamento fica com o resumo semanal (segunda) e um relatório mensal (alertas + jovens talentos).
    else if (dd === 8) this.mensalRecrutamento(d);
    else if (dd === DIRECTOR.dia_relatorio) relatorioDirector(w, c, d);
    else if (dd === 2) this.emprestados(d);
    else if (dd === 3) this.camisolas(d);
    { const x = new Date(d * 864e5); if (x.getUTCMonth() === PP.aviso.mes && dd === PP.aviso.dia) this.patrocinios(d); }
    const aberta = !!w.mercado?.janelaAberta(c, d + 1);
    if (aberta && !this.janelaAberta) this.reuniaoJanela(d + 1);
    this.janelaAberta = aberta;
    // Antevisão: `antevisao_dias` antes do próximo jogo oficial (ou logo, se já estiver mais perto).
    const prox = this.proximoJogo(d + 1, t);
    if (prox && prox.dia - d <= G.antevisao_dias) this.antevisao(d + 1, t, prox);
  }

  /** Prompt 32: avisos da carga do plantel (segunda-feira), cada um no máximo uma vez por `intervalo_dias`. */
  private avisosDeCarga(d: number, t: Temporada | undefined) {
    if (!t || !this.w.carga) return;
    const prox = this.proximoJogo(d + 1, t), novos = avisosCarga(this.w, this.c, d, t.base, prox?.dia ?? d + 1).filter((a) => avisar(this.w.carga!, a.id, d, AVISOS_CARGA.intervalo_dias));
    if (novos.length) this.pôr({ dia: d, autor: 'adjunto', tipo: 'carga', titulo: 'Aviso: carga do plantel', linhas: novos.map((a) => a.texto) });
  }

  /** Próximo jogo oficial do clube a partir do dia `d` (esta semana ou a seguinte). */
  proximoJogo(d: number, t: Temporada | undefined): { j: JogoR; dia: number } | null {
    if (!t) return null;
    const s0 = Math.floor((d - t.base) / 7);
    let melhor: { j: JogoR; dia: number } | null = null;
    for (const s of [s0, s0 + 1]) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) {
      if ((j.casa !== this.c && j.fora !== this.c) || j.r) continue;
      const dia = j.diaAbs ?? t.base + j.semana * 7 + j.dia;
      if (dia >= d && (!melhor || dia < melhor.dia)) melhor = { j, dia };
    }
    return melhor;
  }

  /** Jogo da última antevisão (uma por jogo). */
  private previsto: JogoR | null = null;

  private antevisao(segunda: number, t: Temporada | undefined, prox = this.proximoJogo(segunda, t)) {
    const w = this.w, st = w.jogadores!, c = this.c;
    if (!prox || !t || prox.j === this.previsto) return;
    this.previsto = prox.j;
    const { j, dia } = prox;
    const tr = w.motor!.treinadores[c];
    const adv = j.casa === c ? j.fora : j.casa;
    const pl = plantelUtil(w, c), ch = chamados(w, c, dia, pl);
    const cx = t.contexto(j, c, dia), e = escolherOnze(st, [...pl, ...ch], tr, dia, Rng.de(w.semente, 'antevisao', w.clubes[c].id, dia), undefined, undefined, orientacaoCompleta(w, c, dia, cx));
    const onze = e.onze.jogadores;
    const nosso = mediaOnze(w, c), deles = mediaOnze(w, adv);
    const dif = nosso - deles;
    const comp = t.comps.find((x) => x.id === j.comp)?.nome ?? j.comp;
    const linhas: string[] = [];
    linhas.push(dif > 3 ? `Somos favoritos: o onze deles está ${Math.round(dif)} pontos abaixo do nosso. Quero pressão alta desde o início.`
      : dif < -3 ? `O ${w.clubes[adv].nome} é mais forte (${Math.round(-dif)} pontos acima). Vamos defender juntos e sair rápido.`
      : 'Jogo equilibrado: vai decidir-se nos pormenores e nas bolas paradas.');
    linhas.push(`Proponho o ${e.onze.formacao.id}${e.mudou ? ` (em vez do ${tr.formacoes[0]}, que encaixa pior neste plantel)` : ''}${j.casa === c ? ', em casa' : ', fora'}.`);
    const lesionados = pl.filter((x) => st.indisponivelAte[x] > dia || st.suspensao[x] > 0).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 3);
    if (lesionados.length) linhas.push(`Não posso contar com ${lesionados.map((x) => `${st.nomes[x]}${st.suspensao[x] > 0 ? ' (castigado)' : ''}`).join(', ')}.`);
    if (ch.length) linhas.push(`Faltam-me opções na equipa principal: chamo ${ch.map((x) => `${st.nomes[x]} (${w.academia!.sub21[c].includes(x) ? 'Sub-21' : 'Sub-18'})`).join(', ')} só para este jogo.`);
    const descanso = pl.filter((x) => !onze.includes(x) && !lesionados.includes(x) && st.indisponivelAte[x] <= dia && condicaoActual(st, x, dia) < G.treinador.cansado)
      .sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 2);
    if (descanso.length) linhas.push(`${descanso.map((x) => st.nomes[x]).join(' e ')} ${descanso.length > 1 ? 'estão cansados e ficam' : 'está cansado e fica'} no banco.`);
    if (cx.viagem) linhas.push(`Viagem distante: ${Math.round(cx.viagem.km).toLocaleString('pt-PT')} km até ${nomePais(cx.viagem.para)}${cx.viagem.fusos >= 1 ? ` (${Math.round(cx.viagem.fusos)} fuso${Math.round(cx.viagem.fusos) === 1 ? '' : 's'})` : ''}, ${NIVEIS_VIAGEM[cx.viagem.nivel].nome.toLowerCase()}.`);
    const jovem = onze.find((x) => st.idade(x, dia) <= 20);
    if (jovem !== undefined) linhas.push(`${st.nomes[jovem]} (${Math.floor(st.idade(jovem, dia))} anos) merece a oportunidade.`);
    const jv = pesoJuventude(st, onze, dia);
    if (jv.peso >= JUVENTUDE_ONZE.avisa) linhas.push(`Temos ${jv.jovens} titulares até aos ${JUVENTUDE_ONZE.idade} anos e ${jv.lider >= 0 ? 'pouca liderança experiente ao lado deles' : 'ninguém experiente ao lado deles'}: contem com mais altos e baixos. Um ou dois jogadores com ${JUVENTUDE_ONZE.experiente} anos ou mais e boa Liderança ajudavam a dar regularidade.`);
    // Prompt 31: preparação por fase, o que a análise encontrou e quem está em risco.
    const sf = staffDoJogo(w, { clube: c, escolha: e, mod: 0 } as unknown as Lado, adv, dia, j.casa === c);
    if (sf) {
      const ea = eArea(w, c, 'analise_dados');
      linhas.push(`Análise: o ponto fraco deles parece ser ${PONTO_FRACO[sf.analise.fase] ?? NOME_FASE[sf.analise.fase]}${ea >= 0.25 ? '; estamos bastante seguros' : ea <= -0.25 ? ', mas com pouca certeza' : ''}.`);
      const risco = avisosRisco(w, c, onze, dia, (x) => condicaoActual(st, x, dia), (x) => fadigaActual(st, x, dia));
      if (risco.length) linhas.push(`Aviso da ciência do desporto: ${risco.slice(0, 4).map((x) => st.nomes[x]).join(', ')} ${risco.length > 1 ? 'arriscam' : 'arrisca'} uma lesão muscular se ${risco.length > 1 ? 'jogarem' : 'jogar'}.`);
    }
    this.pôr({ ...(sf ? { prep: FASES_CT.map((f) => [NOME_FASE[f], Math.round(sf.prep[f])] as [string, number]) } : {}), dia: segunda, autor: 'treinador', tipo: 'antevisao', titulo: `Antevisão: ${w.clubes[j.casa].nome} – ${w.clubes[j.fora].nome} (${comp})`, linhas, onze, formacao: e.onze.formacao.id });
  }

  private analise(j: JogoR, dia: number) {
    const w = this.w, st = w.jogadores!, c = this.c, r = j.r!;
    const casa = j.casa === c, gm = casa ? r.gc : r.gf, gs = casa ? r.gf : r.gc;
    const jogaram = [...plantelUtil(w, c), ...(w.academia?.jovens(c) ?? [])].filter((x) => st.ultimoJogo[x] === dia);
    const nota = (x: number) => st.forma[x * 5 + 4] / 10;
    const ord = [...jogaram].sort((a, b) => nota(b) - nota(a) || a - b);
    const linhas: string[] = [];
    const res = gm > gs ? 'V' : gm < gs ? 'D' : 'E';
    linhas.push(res === 'V' ? (gm - gs >= 3 ? 'Exibição muito sólida, controlámos o jogo do princípio ao fim.' : 'Vitória importante, mesmo sem ser brilhante.')
      : res === 'E' ? 'Empate. Faltou-nos acutilância no último terço.' : (gs - gm >= 3 ? 'Noite para esquecer: falhámos em tudo e assumo a responsabilidade.' : 'Derrota curta: não fomos competentes nos momentos decisivos.'));
    if (j.est) { const xm = casa ? j.est.xg[0] : j.est.xg[1], xs = casa ? j.est.xg[1] : j.est.xg[0]; linhas.push(`Golos esperados ${xm.toFixed(1)} contra ${xs.toFixed(1)}: ${xm > xs + 0.5 ? 'criámos mais do que eles' : xs > xm + 0.5 ? 'eles criaram mais' : 'jogo repartido'}.`); }
    if (ord.length) linhas.push(`Destaque para ${st.nomes[ord[0]]} (${nota(ord[0]).toFixed(1)}).${ord.length > 3 && nota(ord.at(-1)!) < 6.2 ? ` ${st.nomes[ord.at(-1)!]} esteve abaixo (${nota(ord.at(-1)!).toFixed(1)}).` : ''}`);
    // Prompt 31: só quando o staff contou mesmo neste jogo.
    const sj = w.motor!.staffUltimoJogo;
    if (sj && sj.dia === dia) linhas.push(...sj.frases);
    // Prompt 32: cansaço e viagem distante, só quando contaram.
    { const g = w.carga?.jogos.at(-1); if (g && g.dia === dia) linhas.push(...g.frases); }
    this.pôr({ dia, autor: 'treinador', tipo: 'analise', titulo: `Análise: ${w.clubes[j.casa].nome} ${r.gc}–${r.gf} ${w.clubes[j.fora].nome}`, linhas });
  }

  /** Reunião mensal com o treinador: pedidos (reforços, plantel curto) e queixas (descontentes, vendas). */
  private reuniaoMensal(dia: number) {
    const w = this.w, st = w.jogadores!, c = this.c, T = G.treinador;
    const pl = plantelUtil(w, c);
    const linhas: string[] = [];
    const jogadores: NonNullable<Mensagem['jogadores']> = [];
    const ns = necessidades(w, c, dia);
    for (const n of ns) linhas.push(`${n.motivo === 'profundidade' ? 'Plantel curto' : n.motivo === 'qualidade' ? 'Peço um reforço' : 'Sucessão'}: ${n.texto}`);
    if (!ns.length) linhas.push('O plantel chega para o que queremos: não peço reforços.');
    const tristes = pl.filter((x) => st.moral[x] <= T.moral_baixa).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 3);
    for (const x of tristes) jogadores.push({ j: x, texto: `Moral em baixo (${st.moral[x]}/20): precisa de uma conversa ou de minutos.`, grupo: 'Descontentes' });
    const media = mediaOnze(w, c);
    const vender = pl.filter((x) => st.idade(x, dia) >= T.vender_idade && st.ovrNat(x) < media - T.vender_margem).sort((a, b) => st.salario[b] - st.salario[a]).slice(0, 2);
    for (const x of vender) jogadores.push({ j: x, texto: `${Math.floor(st.idade(x, dia))} anos e abaixo do nível do onze: vendia para libertar salário.`, grupo: 'Para vender' });
    if (!tristes.length && !vender.length) linhas.push('O balneário está tranquilo.');
    jogadores.push(...this.evoluiram(pl));
    this.pôr({ dia, autor: 'treinador', tipo: 'pedidos', titulo: `Reunião de ${MESES[new Date(dia * 864e5).getUTCMonth()]} com o treinador`, linhas, jogadores });
  }

  /** Quem mais evoluiu desde o relatório do mês passado, em quê e com que treinador da casa (Prompt 31). */
  private evoluiram(pl: number[]): NonNullable<Mensagem['jogadores']> {
    const w = this.w, st = w.jogadores!, c = this.c, x = efeitosClube(w, c), out: { t: number; m: NonNullable<Mensagem['jogadores']>[number] }[] = [];
    const agora = (j: number) => Array.from(st.atr.subarray(j * N_ATR, (j + 1) * N_ATR));
    for (const j of pl) {
      const antes = this.atrPlantel.get(j), hoje = agora(j);
      this.atrPlantel.set(j, hoje);
      if (!antes) continue;
      let t = 0; for (let k = 0; k < hoje.length; k++) t += hoje[k] - antes[k];
      if (t <= 0) continue;
      const g = MAPA_TREINO.map((m) => ({ m, d: m.ids.reduce((s, a) => s + Math.max(0, hoje[IDX[a]] - antes[IDX[a]]), 0) })).sort((a, b) => b.d - a.d)[0];
      if (!g || g.d <= 0) continue;
      const em = g.m.ids.filter((a) => hoje[IDX[a]] > antes[IDX[a]]).sort((a, b) => (hoje[IDX[b]] - antes[IDX[b]]) - (hoje[IDX[a]] - antes[IDX[a]])).slice(0, 2).map((a) => ATRIBUTOS[IDX[a]].nome.toLowerCase());
      const area = g.m.areas[0], id = x.resp[IFM[area]], quem = id ? nomeStaff(w, c, id) : null;
      out.push({ t, m: { j, texto: `Melhorou em ${em.join(' e ')}${quem ? `; trabalha essa área com ${quem}` : ''}.`, grupo: 'Quem mais evoluiu' } });
    }
    for (const j of [...this.atrPlantel.keys()]) if (!pl.includes(j)) this.atrPlantel.delete(j);
    return out.sort((a, b) => b.t - a.t || a.m.j - b.m.j).slice(0, ECRA_STAFF.evoluiram).map((q) => q.m);
  }

  /** Abertura de uma janela: reunião conjunta, os pedidos do treinador cruzados com os alvos do recrutamento. */
  private reuniaoJanela(dia: number) {
    const w = this.w, c = this.c;
    const ns = necessidades(w, c, dia);
    const linhas = [ns.length ? `O treinador pede reforços para ${ns.map((n) => G.plural_zona[n.zona]).join(', ')}. O chefe de recrutamento traz ${G.alvos.por_necessidade} nomes por posição, dentro do orçamento.` : 'O treinador não pede reforços; o recrutamento fica atento a oportunidades.'];
    const jogadores: NonNullable<Mensagem['jogadores']> = [];
    const usados = new Set<number>();
    for (const n of ns) {
      const al = alvosPara(w, c, n, dia, usados);
      if (!al.length) linhas.push(`${G.plural_zona[n.zona]}: com o orçamento actual não há ninguém melhor do que temos.`);
      for (const a of al) { usados.add(a.j); jogadores.push(this.linhaAlvo(a, `${G.plural_zona[n.zona][0].toUpperCase()}${G.plural_zona[n.zona].slice(1)} — ${n.texto}`)); }
    }
    this.pôr({ dia, autor: 'reuniao', tipo: 'janela', titulo: 'Janela aberta: reunião com o treinador e o recrutamento', linhas, jogadores });
  }

  private linhaAlvo(a: Alvo, grupo: string) {
    const st = this.w.jogadores!;
    return { j: a.j, texto: `${nomeClubeDe(this.w, a.j)} · ${custoAlvo(a)} · ${a.opiniao}`, grupo, preco: a.preco, estimado: a.estimado };
  }

  /** Relatório mensal (24/12/2026; era quinzenal) do chefe de desenvolvimento juvenil (18/12/2026): quem mais evoluiu, como vão as equipas nas
   *  competições juvenis e os destaques individuais (com o interesse de outros clubes). */
  relatorioJuvenil(dia: number) {
    const w = this.w, c = this.c, ac = w.academia, st = w.jogadores!;
    if (!ac) return;
    const L = ac.ligas, jovens = ac.jovens(c).filter((j) => st.clube[j] === c);
    if (!jovens.length) return;
    // O que o chefe tratou sozinho este mês (01/01/2027): promoções ao Sub-21 e renovações.
    const feito = mesChefeJuvenil(w, c, dia);
    const jogadores: NonNullable<Mensagem['jogadores']> = feito.map((f) => ({ j: f.jogador, texto: f.texto.charAt(0).toUpperCase() + f.texto.slice(1), grupo: f.grupo }));
    // Quem mais evoluiu desde o último relatório (no primeiro, desde que entrou na academia).
    const ganho = (j: number) => st.ovrNat(j) - (this.ovrJovens.get(j) ?? ac.ovrInicio[j] ?? st.ovrNat(j));
    for (const j of [...jovens].filter((j) => ganho(j) > 0).sort((a, b) => ganho(b) - ganho(a) || a - b).slice(0, JN.relatorio.evoluidos)) jogadores.push({ j, texto: `+${ganho(j)} de OVR`, grupo: 'Mais evoluíram' });
    const linhas: string[] = ['Presidente, o relatório mensal da formação.'];
    for (const esc of ['sub21', 'sub18'] as const) {
      const nome = esc === 'sub21' ? 'Sub-21' : 'Sub-18', lg = L.ligaDe(c, esc);
      if (lg) {
        const tab = L.classificacao(lg), pos = tab.findIndex((x) => x.clube === c), t = tab[pos];
        if (t && t.j) linhas.push(`${nome}: ${pos + 1}.º em ${tab.length} (${t.v}V ${t.e}E ${t.d}D, ${t.gm}-${t.gs}, ${t.pts} pts).`);
        else linhas.push(`${nome}: a liga ainda não começou.`);
      } else linhas.push(`${nome}: joga amigáveis (sem liga juvenil nesta divisão).`);
    }
    for (const j of jovens.filter((x) => ac.destaques.has(x))) {
      const n = L.jogos[j], nota = n ? (L.notas[j] / n / 10).toFixed(1).replace('.', ',') : '—', int = ac.interesse.get(j) ?? 0;
      jogadores.push({ j, texto: `${n} jogos, ${L.golos[j]} golos, nota ${nota}${int ? ` · ${int} ${int === 1 ? 'clube segue-o' : 'clubes seguem-no'}` : ''}`, grupo: 'Destaques' });
    }
    if (!jogadores.some((x) => x.grupo === 'Destaques')) linhas.push('Sem destaques individuais nas competições juvenis neste mês.');
    else linhas.push('Os destaques chamam a atenção de outros clubes: podem chegar propostas.');
    for (const j of jovens) this.ovrJovens.set(j, st.ovrNat(j));
    for (const j of [...this.ovrJovens.keys()]) if (st.clube[j] !== c || !ac.escalao[j]) this.ovrJovens.delete(j);
    this.pôr({ dia, autor: 'juvenil', tipo: 'juvenil', titulo: 'Formação: relatório mensal', linhas, jogadores });
  }

  /** Jogadores a mais nos escalões jovens (31/12/2026): a proposta da academia chega no próprio dia, com o prazo. */
  private avisoExcedente(dia: number) {
    const w = this.w, c = this.c, ac = w.academia, st = w.jogadores!;
    if (!ac) return;
    const ex = ac.excedente.get(c);
    if (ex?.prazo && ex.dia > this.ultimoExcedente) {
      this.ultimoExcedente = ex.dia;
      this.pôr({ dia, autor: 'juvenil', tipo: 'juvenil', titulo: 'Academia: jogadores a mais nos escalões',
        linhas: [`Os escalões têm limites (${MAXIMO_JUVENIL} por plantel e ${LIMITES_JUVENIS.velhos_maximo} jogadores com mais de ${LIMITES_JUVENIS.velhos_idade - 1} anos no Sub-21). Proponho a saída de ${ex.jogadores.length === 1 ? 'um jogador' : `${ex.jogadores.length} jogadores`}.`, `Decide em Academia até ${new Date(ex.prazo * 864e5).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' })}; depois disso resolvo eu: sobe quem já tem nível e os outros são libertados.`],
        jogadores: ex.jogadores.map((j) => ({ j, texto: `${Math.floor(st.idade(j, dia))} anos`, grupo: 'Proposta de saída' })) });
    }
  }

  /** Pedidos dos treinadores do Sub-21/Sub-18 ou do chefe juvenil (18/12/2026): com o escalão desequilibrado ou curto,
   *  pedem ao chefe de recrutamento que fale com o presidente, com alternativas. */
  pedidosJuvenis(dia: number) {
    const w = this.w, c = this.c, ac = w.academia, st = w.jogadores!, P = JN.pedidos;
    if (!ac) return;
    const grupo = (j: number) => { const p = POSICOES[st.posNat[j]]; return p === 'GR' ? 'GR' : p === 'DC' || p === 'DD' || p === 'DE' || p === 'ALD' || p === 'ALE' ? 'DEF' : p === 'PL' || p === 'ED' || p === 'EE' ? 'AVA' : 'MED'; };
    const NG: Record<string, string> = { GR: 'guarda-redes', DEF: 'defesas', MED: 'médios', AVA: 'avançados' };
    const faltas: { esc: 'sub21' | 'sub18'; falta: string[]; curto: boolean }[] = [];
    for (const esc of ['sub21', 'sub18'] as const) {
      const lista = (esc === 'sub21' ? ac.sub21[c] : ac.sub18[c]).filter((j) => st.clube[j] === c);
      const n: Record<string, number> = { GR: 0, DEF: 0, MED: 0, AVA: 0 };
      for (const j of lista) n[grupo(j)]++;
      const falta = Object.keys(P.minimos).filter((g) => n[g] < P.minimos[g]).map((g) => `${P.minimos[g] - n[g]} ${NG[g]}`);
      const curto = lista.length < P.minimo_escalao;
      if ((falta.length || curto) && dia - (this.ultimoPedido.get(esc) ?? -1e9) >= P.intervalo_dias) faltas.push({ esc, falta, curto });
    }
    if (!faltas.length) return;
    const quem = faltas.length > 1 ? 'O chefe de desenvolvimento juvenil' : faltas[0].esc === 'sub21' ? 'O treinador do Sub-21' : 'O treinador do Sub-18';
    const linhas = [`Presidente, ${quem.charAt(0).toLowerCase() + quem.slice(1)} pediu-me para falar consigo.`];
    const jogadores: NonNullable<Mensagem['jogadores']> = [];
    for (const f of faltas) {
      this.ultimoPedido.set(f.esc, dia);
      const nome = f.esc === 'sub21' ? 'Sub-21' : 'Sub-18';
      linhas.push(`${nome}: ${f.falta.length ? `faltam ${f.falta.join(', ')}` : ''}${f.falta.length && f.curto ? '; ' : ''}${f.curto ? `só ${(f.esc === 'sub21' ? ac.sub21[c] : ac.sub18[c]).length} jogadores (mínimo para competir: ${P.minimo_escalao})` : ''}.`);
      // Alternativas: subir do Sub-18 (para o Sub-21) ou despromover da equipa principal (≤ 21) na posição que falta.
      const gruposFalta = new Set(Object.keys(P.minimos).filter((g) => f.falta.some((x) => x.endsWith(NG[g]))));
      const fonte = f.esc === 'sub21' ? [...ac.sub18[c], ...w.plantel[c].filter((j) => st.idade(j, dia) < 22)] : [];
      for (const j of fonte.filter((j) => st.clube[j] === c && (!gruposFalta.size || gruposFalta.has(grupo(j)))).sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, P.candidatos))
        jogadores.push({ j, texto: ac.escalao[j] ? 'pode subir do Sub-18' : 'pode descer da equipa principal para ganhar ritmo', grupo: `Alternativas (${nome})` });
    }
    linhas.push('Alternativas: subir jovens do escalão de baixo, descer da equipa principal quem precisa de minutos, uma missão do olheiro de jovens nessas posições, ou contratar a um Sub-21/Sub-18 de outro clube no Mercado.');
    this.pôr({ dia, autor: 'recrutamento', tipo: 'juvenil', titulo: `Pedido da formação: ${faltas.map((f) => (f.esc === 'sub21' ? 'Sub-21' : 'Sub-18')).join(' e ')} ${faltas.length > 1 ? 'desequilibrados' : 'desequilibrado'}`, linhas, jogadores });
  }

  /** Relatório mensal do chefe de recrutamento (24/12/2026; juntou os alertas de mercado e os jovens talentos, que
   *  eram duas mensagens por mês): interesse nos nossos jogadores, contratos a acabar, clubes em crise e jovens. */
  private mensalRecrutamento(dia: number) {
    const a = alertas(this.w, this.c, dia), al = jovensTalentos(this.w, this.c, dia);
    const jogadores = [...a.contratos.map((x) => this.linhaAlvo(x, 'Contratos a acabar')), ...a.crise.map((x) => this.linhaAlvo(x, 'Clubes em crise')),
      ...al.map((x) => ({ j: x.j, texto: `~${M(x.preco)} · ${x.opiniao}`, grupo: 'Jovens talentos', preco: x.preco, estimado: x.estimado, rotulo: 'potencial est.' }))];
    if (!jogadores.length && !a.interesse.length) return;
    const linhas = ['Presidente, o relatório mensal do recrutamento.', ...(a.interesse.length ? a.interesse : ['Nenhum clube mostrou interesse nos nossos jogadores.'])];
    if (al.length) linhas.push(`${al.length} jovens que podem ser jogadores de equipa principal, ao alcance do orçamento.`);
    this.pôr({ dia, autor: 'recrutamento', tipo: 'alertas', titulo: 'Relatório mensal do recrutamento', linhas, jogadores });
  }
}

