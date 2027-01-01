import { vistaAbordagemTreinador, type VistaAbordagemTreinador } from '../coaches/assedio.ts';
import { vistaBilhetes, type ResultadoBilhetes, type VistaBilhetes } from './vistaBilhetes.ts';
import { opcoesCandidatura } from '../competicoes/finaisUefa/motor.ts';
import { NOME_COMP_FINAL } from '../config/finais_uefa.ts';
import { vistaAbordagem, type VistaAbordagem } from '../academia/chefeJuvenil.ts';
import { resumoFinanceiro, type ResumoFinanceiro } from '../economia/resumoFinanceiro.ts';
import { NOME_PATROC } from '../economia/patrociniosUtil.ts';
// Vistas das reuniões (14/12/2026): pré-temporada com o treinador e o chefe de recrutamento.
import type { World } from '../engine/world.ts';
import { POSICOES, NOME_POSICAO } from '../config/papeis.ts';
import { FORMACAO_POR_ID } from '../config/tacticas.ts';
import { PRETEMPORADA } from '../config/pretemporada.ts';
import { rotuloEpoca } from '../historico/historico.ts';
import { fotoPessoa, fotoPorNome } from '../players/fotosEditadas.ts';
import { rostoPessoa } from './vistasA4.ts';
import { linhaJogador } from './vistas.ts';
import { OPCOES, type TipoPedido, type EstadoPedido } from '../balneario/balneario.ts';
import type { Avaliacao, LocalAmigavel } from '../gabinete/pretemporada.ts';
import { arquivoPretemporada } from '../gabinete/gabinete.ts';
import { falaRecrutamentoPretemporada } from '../gabinete/recrutamento.ts';
import { avaliarObjectivos, anoEpoca, NOME_INFRA, type Reuniao, type LinhaAvaliacao } from '../gabinete/objectivos.ts';
import { NOME_CONT, NOME_TACA, type EscolhaObjectivos } from '../gabinete/objectivosCalc.ts';
import { OBJECTIVOS_EPOCA } from '../config/objectivos.ts';
import { AREAS, OBJ_AREAS, type Area } from '../config/objectivosAreas.ts';
import type { FocoMercado } from '../config/focoMercado.ts';
import { avaliarArea, confianca, rotuloOpcao, NOME_OBJ_AREA, type LinhaArea, type ObjArea } from '../gabinete/objectivosAreas.ts';
import type { Realismo } from '../gabinete/objectivosCalc.ts';
import type { Temporada } from '../engine/season/temporada.ts';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const dataCurta = (dia: number) => { const d = new Date(dia * 864e5); return `${SEMANA[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };

export interface PessoaVista { nome: string; cargo: string; foto?: string | null; rosto?: string }

/** Treinador do clube (com foto ou rosto desenhado). */
export function pessoaTreinador(w: World, c: number): PessoaVista | null {
  const t = w.motor?.treinadores[c];
  if (!t) return null;
  return { nome: t.nome, cargo: 'Treinador', foto: fotoPessoa('treinador', t.id, t.exJogador) ?? fotoPorNome(t.nome, t.origem), rosto: rostoPessoa(w, t.id, t.pais, t.idade, c, t.exJogador) };
}

/** Membro do staff de um cargo (o de maior nível). */
export function pessoaStaff(w: World, c: number, cargo: string, rotulo: string): PessoaVista | null {
  const m = [...(w.economia?.staff.porClube[c] ?? [])].filter((x) => x.cargo === cargo).sort((a, b) => b.nivel - a.nivel)[0];
  if (!m) return null;
  return { nome: m.nome, cargo: rotulo, foto: fotoPessoa('staff', m.id, m.exJogador) ?? fotoPorNome(m.nome, m.origem), rosto: rostoPessoa(w, m.id, m.pais, m.idade, c, m.exJogador) };
}

export interface LinhaAmigavel { adversario: string; nome: string; cores: [string, string]; pais: string; reputacao: number; dia: number; data: string; local: LocalAmigavel; razao: string; resultado: string | null }
export interface VistaPretemporada {
  existe: boolean;
  epoca: string;
  estado: 'proposta' | 'aprovado' | 'automatico' | null;
  treinador: PessoaVista | null;
  recrutamento: PessoaVista | null;
  falaTreinador: string[];
  falaRecrutamento: string[];
  amigaveis: LinhaAmigavel[];
  proposta: { adversario: string; dia: number; local: LocalAmigavel }[];
  /** Datas ainda livres para marcar (incluindo as dos amigáveis por jogar). */
  datas: { dia: number; data: string }[];
  candidatos: { grupo: string; clubes: { id: string; nome: string; reputacao: number; pais: string }[] }[];
  reputacao: number;
  digressaoPossivel: boolean;
  receitas: number;
  relatorio: { jogador: string; nome: string; pos: string; idade: number; nota: number; jogos: number; tipo: Avaliacao['tipo']; conselho: Avaliacao['conselho'] }[] | null;
  /** Primeiro dia que ainda se pode marcar (amigáveis antes disso ficam como estão). */
  hoje: number;
}

export function vistaPretemporada(w: World, c: number, dia: number): VistaPretemporada {
  const pt = w.pretemporada, t = pt?.t, p = t ? pt!.plano(t.ano) : undefined;
  const st = w.jogadores!;
  const vazio: VistaPretemporada = { existe: false, epoca: '', estado: null, treinador: pessoaTreinador(w, c), recrutamento: pessoaStaff(w, c, 'chefe_recrutamento', 'Chefe de recrutamento'), falaTreinador: [], falaRecrutamento: [], amigaveis: [], proposta: [], datas: [], candidatos: [], reputacao: Math.round(w.reputacao[c]), digressaoPossivel: false, receitas: 0, relatorio: null, hoje: dia };
  if (!pt || !t || !p) return vazio;
  // 18/12/2026: a reunião de pré-temporada arquiva-se no 1.º de Agosto seguinte à abertura.
  if (dia >= arquivoPretemporada(p.aberto)) return vazio;
  const linha = (a: { adv: number; dia: number; local: LocalAmigavel; razao: string; resultado?: { gm: number; gs: number } }): LinhaAmigavel => {
    const k = w.clubes[a.adv];
    return { adversario: k.id, nome: k.nome, cores: k.cores, pais: k.pais, reputacao: Math.round(w.reputacao[a.adv]), dia: a.dia, data: dataCurta(a.dia), local: a.local, razao: a.razao, resultado: a.resultado ? `${a.resultado.gm}-${a.resultado.gs}` : null };
  };
  const cand = pt.candidatos();
  const lista = (l: number[]) => l.map((k) => ({ id: w.clubes[k].id, nome: w.clubes[k].nome, reputacao: Math.round(w.reputacao[k]), pais: w.clubes[k].pais }));
  const n = p.proposta.length, tour = p.proposta.some((a) => a.local === 'neutro');
  const tr = w.motor!.treinadores[c];
  const fala: string[] = p.relatorio
    ? [`Fizemos ${p.amigaveis.length} amigáveis: ${p.amigaveis.filter((a) => a.resultado && a.resultado.gm > a.resultado.gs).length} vitórias, ${p.amigaveis.filter((a) => a.resultado && a.resultado.gm === a.resultado.gs).length} empates e ${p.amigaveis.filter((a) => a.resultado && a.resultado.gm < a.resultado.gs).length} derrotas.`,
      'Deixo a minha avaliação de quem jogou, com o que aconselho para os jovens.']
    : [`Presidente, para a pré-temporada proponho ${n} jogos${tour ? ', com uma digressão' : ''}. A ideia é subir a carga aos poucos e chegar à 1.ª jornada com as rotinas do ${tr.formacoes[0]} afinadas.`,
      `Menos de ${PRETEMPORADA.conselho.minimo} jogos e chegamos curtos de ritmo; mais de ${PRETEMPORADA.conselho.maximo_bom} e começamos a época cansados.`,
      `Quero testar todo o plantel principal e chamo ${pt.convocados(dia).length} jovens dos Sub-21 e Sub-18: na 2.ª parte de cada jogo entra quem jogou menos.`];
  const rel = p.relatorio?.map((x) => ({ jogador: st.ids[x.j], nome: st.nomes[x.j], pos: POSICOES[st.posNat[x.j]], idade: Math.floor(st.idade(x.j, dia)), nota: x.nota, jogos: x.jogos, tipo: x.tipo, conselho: x.conselho })) ?? null;
  const porJogar = p.amigaveis.filter((a) => !a.resultado).map((a) => a.dia);
  const livres = new Set([...pt.datas(t, dia), ...porJogar.filter((d) => d >= dia)]);
  return {
    ...vazio, existe: true, epoca: rotuloEpoca({ grupo: t.grupo, epoca: t.ano }), estado: p.estado,
    falaTreinador: fala, falaRecrutamento: falaRecrutamentoPretemporada(w, c, dia),
    amigaveis: p.amigaveis.map(linha),
    proposta: p.proposta.filter((a) => a.dia >= dia).map((a) => ({ adversario: w.clubes[a.adv].id, dia: a.dia, local: a.local })),
    datas: [...livres].sort((a, b) => a - b).map((d) => ({ dia: d, data: dataCurta(d) })),
    candidatos: [{ grupo: 'Da casa', clubes: lista(cand.casa) }, { grupo: 'Do nosso nível', clubes: lista(cand.medida) }, { grupo: 'Mais fortes', clubes: lista(cand.forte) }, ...(cand.digressao.length ? [{ grupo: 'Digressão', clubes: lista(cand.digressao) }] : [])],
    digressaoPossivel: w.reputacao[c] >= PRETEMPORADA.digressao.reputacao_minima,
    receitas: p.receitas, relatorio: rel,
  };
}

export interface MensagemVista {
  id: number; data: string; /** Dias desde que chegou. */ ha: number; nova: boolean; arquivada: boolean;
  autor: 'treinador' | 'recrutamento' | 'reuniao' | 'adjunto' | 'comercial' | 'jogador' | 'juvenil' | 'director' | 'financeiro';
  tipo: string; titulo: string; linhas: string[];
  /** Balneário (18/12/2026): o jogador que fala (capitão ou queixoso) e o pedido com as opções de resposta. */
  quem: (PessoaVista & { id: string; capitao: boolean }) | null;
  pedido: PedidoVista | null;
  /** Prompt 35: cartão dos preços (só a mensagem da época em decisão) e resultado das vendas. */
  bil: VistaBilhetes | null; bilRes: ResultadoBilhetes | null;
  /** Resumo do exercício, tirado do balanço final guardado. */
  contas: ResumoFinanceiro | null;
  /** Propostas de patrocínio ainda por fechar (21/12/2026). */
  patroc: { tipo: string; nome: string; escolha: number; recomendada: number; opcoes: { nome: string; valor: number; anos: number; texto: string }[] }[] | null;
  jogadores: { id: string; nome: string; pos: string; idade: number; clube: string; ovr: number | null; estimado: number | null; rotulo: string; texto: string; grupo: string }[];
  onze: { id: string; nome: string; pos: string }[] | null;
  formacao: string | null;
  /** Abordagem de outro clube a um jovem (01/01/2027): por decidir, ou o que aconteceu. */
  abord: VistaAbordagem | null; abordRes: string | null;
  /** O nosso treinador cobiçado ou a querer sair (01/01/2027). */
  trein: VistaAbordagemTreinador | null;
  /** Antevisão: preparação da semana por fase (0–100). */
  prep: [string, number][] | null;
  /** Prompt 28: importância nas finais UEFA (filtro de frequência) e a candidatura (botões). */
  fin: number | null;
  cand: { concurso: number; escolha: string | null; fechada: boolean; opcoes: { comp: string; ano: number; nome: string; elegivel: boolean; falta: string | null }[] } | null;
}
export interface PedidoVista {
  id: number; tipo: TipoPedido; estado: EstadoPedido; resposta: string | null; prazo: string;
  opcoes: { id: string; rotulo: string }[];
  /** Bónus: expectativas por titular e reserva, máximo total, nº de reservas e a proposta feita (com a satisfação). */
  bonus: { ex: number; ey: number; maximo: number; reservas: number; jogo: string; x: number | null; y: number | null; satisfacao: number | null } | null;
}

/** Reunião de objectivos (19/12/2026): aberta (com as opções e as contas) ou decidida (com o andamento). */
export interface VistaObjectivos {
  epoca: string;
  pessoas: { treinador: PessoaVista | null; recrutamento: PessoaVista | null; financeiro: PessoaVista | null; comercial: PessoaVista | null; juvenil?: PessoaVista | null };
  aberta: (Omit<Reuniao, 'ano'> & { prazo: string; socioMax: number; vArea?: VistaAreasAberta | null }) | null;
  decididos: { modo: 'presidente' | 'automatico' | null; data: string; escolha: EscolhaObjectivos; resumo: string[]; linhas: LinhaAvaliacao[]; vArea?: VistaAreasDecididas | null } | null;
}

/** Objectivos por áreas (24/12/2026) na reunião: opções de cada objectivo e o parecer do staff por área. */
export interface ObjAreaVista { id: string; area: Area; nome: string; opcoes: { rot: string; real: Realismo }[]; rec: number; escolha: number }
export interface VistaAreasAberta { prioridades: number[]; lista: ObjAreaVista[]; pareceres: Record<Area, { quem: PessoaVista | null; cargo: string; texto: string }> }
export interface VistaAreasDecididas { prioridades: number[]; linhas: LinhaArea[]; confianca: { total: number; porArea: Record<Area, number | null> } }

const rotEp = (ano: number) => rotuloEpoca({ grupo: 'ago_mai', epoca: ano });

/** Parecer do staff em cada área (pelo estado do clube no dia da reunião). */
function pareceresAreas(w: World, c: number, r: Reuniao, lista: readonly ObjArea[], p: VistaObjectivos['pessoas']): VistaAreasAberta['pareceres'] {
  const e = w.economia!, s = e.clubes, M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
  const nOlh = e.staff.membros(c, 'olheiro_jovens').length;
  const vend = lista.find((o) => o.tipo === 'vendas_formados');
  const fin = p.financeiro, com = p.comercial;
  return {
    base: { quem: p.juvenil ?? null, cargo: 'Chefe das categorias de base', texto: `${nOlh ? `Temos ${nOlh} ${nOlh === 1 ? 'olheiro' : 'olheiros'} de jovens; cada missão manda um relatório por mês com nomes novos.` : 'Não temos olheiros de jovens: sem eles não há captação lá fora.'}${vend ? ` Vender ${M(vend.opcoes[vend.rec])} em formados pede pelo menos uma venda no Verão.` : ' Ainda não há formados com valor para vender.'}` },
    infra: { quem: fin, cargo: 'Director financeiro', texto: r.recInfra !== 'nenhuma' ? `A obra de ${NOME_INFRA[r.recInfra].toLowerCase()} cabe no orçamento deste ano. As grandes obras do estádio pedem financiamento e vários anos.` : 'Este ano não há folga para obras sem tocar na reserva; ficam para a próxima época.' },
    financeiro: { quem: fin ?? com, cargo: fin ? 'Director financeiro' : 'Director comercial', texto: `Conto facturar ${M(r.rec.faturacao)}. Para manter a reserva de ${M(r.rec.reserva)}, as transferências ficam até ${M(r.rec.transferenciasMax)}.${s.dividaBanco[c] + s.dividaOutros[c] > 1e6 ? ` A dívida está em ${M(s.dividaBanco[c] + s.dividaOutros[c])}.` : ''}` },
    nacional: { quem: p.treinador, cargo: 'Treinador', texto: `Pela força do plantel acabamos por volta do ${r.esperada}.º lugar.${r.esperada > 1 ? ' Subir mais pede reforços no onze.' : ' Somos favoritos.'}` },
    continental: { quem: p.treinador, cargo: 'Treinador', texto: r.cont ? `Na ${r.cont.nome}, «${NOME_CONT[r.cont.rec].toLowerCase()}» já é uma boa época.` : 'Esta época não jogamos as provas continentais; o objectivo é lá chegar.' },
  };
}

function vistaAreasAberta(w: World, c: number, r: Reuniao, p: VistaObjectivos['pessoas']): VistaAreasAberta | null {
  if (!r.areas) return null;
  const lista = r.areas.lista.map((o): ObjAreaVista => ({ id: o.id, area: o.area, nome: NOME_OBJ_AREA[o.tipo], rec: o.rec, escolha: o.escolha, opcoes: o.opcoes.map((v, k) => ({ rot: rotuloOpcao(o, v), real: o.real[k] })) }));
  return { prioridades: r.areas.prioridades, lista, pareceres: pareceresAreas(w, c, r, r.areas.lista, p) };
}

export function vistaObjectivos(w: World, c: number, dia: number, t: Temporada | undefined): VistaObjectivos | null {
  const g = w.gabinete;
  if (!g) return null;
  const pessoas = { treinador: pessoaTreinador(w, c), recrutamento: pessoaStaff(w, c, 'chefe_recrutamento', 'Chefe de recrutamento'),
    financeiro: pessoaStaff(w, c, 'diretor_financeiro', 'Director financeiro'), comercial: pessoaStaff(w, c, 'diretor_comercial', 'Director comercial'),
    juvenil: pessoaStaff(w, c, 'chefe_juvenil', 'Chefe das categorias de base') ?? pessoaStaff(w, c, 'treinador_sub21', 'Treinador do Sub-21') };
  const r = g.reuniaoObj;
  if (r && !g.objectivos.has(r.ano)) {
    const { ano, dia: d0, ...resto } = r;
    return { epoca: rotuloEpoca({ grupo: 'ago_mai', epoca: ano }), pessoas, aberta: { ...resto, dia: d0, prazo: dataCurta(d0 + OBJECTIVOS_EPOCA.prazo_dias), socioMax: OBJECTIVOS_EPOCA.socios.maximo, vArea: vistaAreasAberta(w, c, r, pessoas) } as VistaObjectivos['aberta'], decididos: null };
  }
  // A época em curso (ou a anterior, se a desta ainda não foi fixada).
  const o = g.objectivos.get(anoEpoca(dia)) ?? g.objectivos.get(anoEpoca(dia) - 1);
  if (!o) return null;
  const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M€`;
  const resumo = [
    `Liga: ${o.liga === 'titulo' ? 'ser campeão' : `acabar até ao ${o.alvoLiga}.º`} (lugar esperado: ${o.esperada}.º)`,
    ...(o.taca ? [`Taça: ${NOME_TACA[o.taca].toLowerCase()}`] : []),
    ...(o.continental ? [`Prova continental: ${NOME_CONT[o.continental].toLowerCase()}`] : []),
    `Orçamentos: salários ${M(o.salarios)} · transferências ${M(o.transferencias)}`,
    `Comercial: ${Math.round(o.camisolas).toLocaleString('pt-PT')} camisolas · +${String(o.socios).replace('.', ',')}% de sócios · facturação ${M(o.faturacao)}`,
    `Infraestruturas: ${NOME_INFRA[o.infra as keyof typeof NOME_INFRA] ?? o.infra}`,
  ];
  const linhas = avaliarObjectivos(w, c, o, t, dia);
  const la = (o.areas ?? []).map((x) => avaliarArea(x, dia));
  const pr = o.prioridades ?? [...OBJ_AREAS.padrao];
  const vArea: VistaAreasDecididas | null = o.areas ? { prioridades: pr, linhas: la, confianca: confianca(pr, linhas, la) } : null;
  return { epoca: rotuloEpoca({ grupo: 'ago_mai', epoca: o.ano }), pessoas, aberta: null, decididos: { modo: o.modo, data: dataCurta(o.decidido), escolha: o, resumo, linhas, vArea } };
}

/** Planeamento de Mercado (simplificado a 27/12/2026): as posições e perfis que faltam e a abordagem de mercado. */
export interface VistaPlaneamento {
  epoca: string; aberto: boolean; prazo: string; data: string; modo: 'presidente' | 'automatico' | null;
  posicoes: { pos: string; nome: string; prioridade: number; porque: string; perfil: 'jovem' | 'rendimento'; idade: [number, number] }[];
  recomendado: FocoMercado; recPorque: string; foco: FocoMercado | null;
  recrutamento: PessoaVista | null;
}

export function vistaPlaneamento(w: World, c: number, dia: number): VistaPlaneamento | null {
  const p = w.gabinete?.planeamento;
  if (!p || anoEpoca(dia) !== p.ano || (p.decidido && dia > p.decidido + 30)) return null;
  return { epoca: rotEp(p.ano), aberto: !p.decidido, prazo: dataCurta(p.dia + OBJ_AREAS.planeamento.prazo_dias), data: dataCurta(p.decidido || p.dia), modo: p.modo,
    posicoes: p.posicoes.map((q) => ({ pos: q.pos, nome: NOME_POSICAO[q.pos] ?? q.pos, prioridade: q.prioridade, porque: q.porque, perfil: q.perfil, idade: [...q.idade] })),
    recomendado: p.recomendado, recPorque: p.recPorque, foco: p.foco, recrutamento: pessoaStaff(w, c, 'chefe_recrutamento', 'Chefe de recrutamento') };
}

export interface VistaReunioes {
  objectivos: VistaObjectivos | null;
  planeamento?: VistaPlaneamento | null;
  pre: VistaPretemporada;
  treinador: PessoaVista | null;
  recrutamento: PessoaVista | null;
  /** Treinador adjunto (mensagens das convocatórias). */
  adjunto: PessoaVista | null;
  /** Director comercial (vendas de camisolas); sem ele, o financeiro. */
  comercial: PessoaVista | null;
  /** Chefe de desenvolvimento juvenil (relatório mensal; 18/12/2026, mensal desde 24/12); sem ele, o treinador do Sub-21. */
  juvenil: PessoaVista | null;
  director: (PessoaVista & { id: string }) | null;
  /** Director financeiro (% de vendas e resumo do exercício); sem ele, o departamento. */
  financeiro: PessoaVista;
  mensagens: MensagemVista[];
  /** Há uma sugestão táctica do presidente à espera do próximo jogo. */
  sugestaoPendente: boolean;
}

/** O resumo de um exercício, com o anterior para comparar. */
function resumoDe(w: World, epoca?: string): ResumoFinanceiro | null {
  const l = w.economia?.clubes.balancosEpoca ?? [], k = epoca ? l.findIndex((x) => x.epoca === epoca) : -1;
  return k < 0 ? null : resumoFinanceiro(l[k], l[k - 1]);
}

export function vistaReunioes(w: World, c: number, dia: number, lido: number, t?: Temporada): VistaReunioes {
  const bil = vistaBilhetes(w, c, dia, t);
  const st = w.jogadores!;
  const g = w.gabinete;
  const cap = w.balneario?.capitaoActual(dia) ?? -1;
  const msgs = [...(g?.mensagens ?? [])].reverse().map((m): MensagemVista => {
    const lug = m.formacao ? FORMACAO_POR_ID[m.formacao]?.lugares : undefined;
    return {
      id: m.id, data: dataCurta(m.dia), ha: dia - m.dia, nova: m.id > lido, arquivada: g!.arquivada(m, dia), autor: m.autor, tipo: m.tipo, titulo: m.titulo, linhas: m.linhas,
      jogadores: (m.jogadores ?? []).map((x) => ({ id: st.ids[x.j], nome: st.nomes[x.j], pos: POSICOES[st.posNat[x.j]], idade: Math.floor(st.idade(x.j, dia)), clube: st.clube[x.j] >= 0 ? w.clubes[st.clube[x.j]].nome : 'Livre',
        ovr: st.clube[x.j] === c ? st.ovrNat(x.j) : null, estimado: x.estimado ?? null, rotulo: x.rotulo ?? 'nível est.', texto: x.texto, grupo: x.grupo ?? '' })),
      onze: m.onze ? m.onze.map((j, i) => ({ id: st.ids[j], nome: st.nomes[j], pos: lug?.[i]?.pos ?? POSICOES[st.posNat[j]] })) : null,
      formacao: m.formacao ?? null, prep: m.prep ?? null,
      fin: m.fin ?? null,
      cand: (() => {
        const cc = m.cand !== undefined ? w.finais?.concursos.find((x) => x.id === m.cand) : undefined;
        if (!cc || !w.finais) return null;
        const u = w.finais.util?.concurso === cc.id ? w.finais.util : null;
        return { concurso: cc.id, escolha: u?.escolha ?? null, fechada: cc.fase === 'dossiers' || cc.fase === 'decidido',
          opcoes: opcoesCandidatura(w, w.finais, cc).map((o) => ({ ...o, nome: `${NOME_COMP_FINAL[o.comp]} ${o.ano}` })) };
      })(),
      bil: m.bil !== undefined && m.bil === bil?.ano ? bil : null,
      abord: ((a) => (a ? vistaAbordagem(w, a, dia) : null))(m.abord !== undefined ? w.academia?.abordagens.find((a) => a.id === m.abord) : undefined),
      abordRes: m.abord !== undefined ? w.academia?.resolvidas.find((a) => a.id === m.abord)?.texto ?? null : m.trein !== undefined ? w.economia?.mercadoT.resolvidasT.find((a) => a.id === m.trein)?.texto ?? null : null,
      trein: ((a) => (a ? vistaAbordagemTreinador(a, w) : null))(m.trein !== undefined ? w.economia?.mercadoT.abordagensT.find((a) => a.id === m.trein) : undefined),
      contas: resumoDe(w, m.contas),
      bilRes: m.bilRes !== undefined && w.economia?.resultadoBilhetes?.ano === m.bilRes ? w.economia.resultadoBilhetes : null,
      patroc: m.patroc !== undefined ? (w.economia?.patrocPropostas ?? []).filter((p) => p.ano === m.patroc).map((p) => ({ tipo: p.tipo, nome: NOME_PATROC[p.tipo], escolha: p.escolha ?? p.recomendada, recomendada: p.recomendada,
        opcoes: p.opcoes.map((o) => ({ nome: o.nome, valor: o.valor, anos: o.anos, texto: [o.ucl ? `+${Math.round(o.ucl * 100)}% Champions` : '', o.uel ? `+${Math.round(o.uel * 100)}% Liga Europa` : '', o.titulo ? `+${Math.round(o.titulo * 100)}% título` : ''].filter(Boolean).join(' · ') })) })) : null,
      quem: m.quem !== undefined && st.clube[m.quem] >= 0 ? { id: st.ids[m.quem], nome: st.nomes[m.quem], cargo: `${POSICOES[st.posNat[m.quem]]}${cap === m.quem ? ' · Capitão' : ''}`, rosto: linhaJogador(w, m.quem, dia).rosto, capitao: cap === m.quem } : null,
      pedido: (() => {
        const p = m.pedido !== undefined ? w.balneario?.pedidos.find((x) => x.id === m.pedido) : undefined;
        if (!p) return null;
        return { id: p.id, tipo: p.tipo, estado: p.estado, resposta: p.resposta ?? null, prazo: dataCurta(p.prazo), opcoes: OPCOES[p.tipo],
          bonus: p.tipo === 'bonus' ? { ex: p.ex!, ey: p.ey!, maximo: p.maximo!, reservas: p.reservas!, jogo: p.jogo!.nome, x: p.x ?? null, y: p.y ?? null, satisfacao: p.satisfacao ?? null } : null };
      })(),
    };
  });
  const pre = vistaPretemporada(w, c, dia);
  return { objectivos: vistaObjectivos(w, c, dia, t), planeamento: vistaPlaneamento(w, c, dia), pre, treinador: pre.treinador, recrutamento: pre.recrutamento, adjunto: pessoaStaff(w, c, 'treinador_assistente', 'Treinador adjunto'),
    director: ((d) => (d ? { id: d.id, nome: d.nome, cargo: 'Director desportivo', rosto: rostoPessoa(w, `dd:${d.nome}`, w.clubes[c].pais, d.idade, c) } : null))(w.economia?.direccao.dd(c)),
    comercial: pessoaStaff(w, c, 'diretor_comercial', 'Director comercial') ?? pessoaStaff(w, c, 'diretor_financeiro', 'Director financeiro'),
    financeiro: pessoaStaff(w, c, 'diretor_financeiro', 'Director financeiro') ?? { nome: 'Departamento financeiro', cargo: 'Sem director financeiro' },
    juvenil: pessoaStaff(w, c, 'chefe_juvenil', 'Chefe de desenvolvimento juvenil') ?? pessoaStaff(w, c, 'treinador_sub21', 'Treinador do Sub-21'), mensagens: msgs, sugestaoPendente: !!w.motor?.sugestao };
}
