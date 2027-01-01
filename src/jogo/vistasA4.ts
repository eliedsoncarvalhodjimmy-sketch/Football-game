// Vistas da Parte A4 (Staff, Finanças e Conselho, Infraestruturas, Competições, Escritório): leituras do mundo para a
// interface. Nada aqui muda o estado do motor.
import { semCaixa } from '../economia/calendario37.ts';
import { orcTecnicos } from '../economia/custos37.ts';
import { comTecto } from '../coaches/assedio.ts';
import { custoCancelar, obrasEmCurso, opcoesObra, saldoComObras, type ObraEmCurso, type OpcaoObra } from '../economia/obras35.ts';
import { publicoClube, type Pub, type PublicoClube } from './vistaPublico.ts';
import { vistaBilhetes, type ResultadoBilhetes, type VistaBilhetes } from './vistaBilhetes.ts';
import { competicoesDosTitulos, historicoDaCompeticao, historicoParcial, rankingTitulos, vistaPalmares, type VistaPalmares } from '../historico/palmares.ts';
import { daNossaAcademia } from '../academia/nossaAcademia.ts';
import { vistaEntrosamento, type VistaEntrosamento } from './vistaEntrosamento.ts';
import { mesesParaIdeias } from '../equipa/entrosamento.ts';
import type { BalancoAnual } from '../economia/balanco.ts';
import { vistaFilosofiaClube, type VistaFilosofiaClube } from './vistaFilosofiaClube.ts';
import { encaixeEstilo, type Encaixe } from '../config/filosofiaJogo.ts';
import { fichaEstadio, blocosClube, recomendacoes, orcamentoProjecto, orcamentoBloco, proximaObra, obraEmCurso, coberturaScouting } from '../economia/infra23Motor.ts';
import { maxOlheiros, tectoOlheiro } from '../economia/infra23.ts';
import { precoCamisola, unidadesAno } from '../economia/camisolas.ts';
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
import { rostoDePessoa } from './rostosPack.ts';
import { SELECCIONADORES } from '../config/competicoesSelecoes.ts';
import { fotoPorNome, fotoPessoa, chaveNome } from '../players/fotosEditadas.ts';
import { generatePlayerFace } from '../players/faceGenerator.ts';
import { F, N_F, royaltiesAno, comercialAno } from '../economia/adeptos22.ts';
import { E22 } from '../config/economia22.ts';
import { vistaDireccao, type VistaDireccao } from './vistasClube.ts';
import { DD_ACEITA } from '../config/direccao.ts';
import { vistaFinancasP12, type VistaFinancasP12 } from './vistaFinancasP12.ts';
import type { World } from '../engine/world.ts';
import type { Temporada } from '../engine/season/temporada.ts';
import type { JogoR } from '../engine/competitions/base.ts';
import { CompLiga } from '../engine/competitions/liga.ts';
import { FaseLigaUEFA } from '../engine/competitions/leaguePhase.ts';
import { Taca } from '../engine/competitions/taca.ts';
import { Supertaca } from '../engine/competitions/supertaca.ts';
import { MataMata } from '../engine/competitions/matamata.ts';
import { vistaJornadas, type VistaJornadas } from './jornadas.ts';
import { cfgSupertaca } from '../config/supertacas.ts';
import { vencedor } from '../engine/competitions/base.ts';
import { POSICOES } from '../config/papeis.ts';
import { massaSalarial } from '../economia/contratos.ts';
import { PROJECAO } from '../config/projecao.ts';
import { NOME_CARGO, CARGOS, type Cargo } from '../config/staff.ts';
import { ATRIBUTOS_STAFF, EFEITOS_CARGOS, CARGO_POR_ID, NOME_DEPARTAMENTO, type Departamento } from '../config/cargos.ts';
import { NOME_ATRIBUTO_TREINADOR, ATRIBUTOS_TREINADOR } from '../config/treinadores.ts';
import { CARGOS_DO_GRUPO } from '../config/staffOvr.ts';
import type { MembroStaff } from '../staff/staff.ts';
import { fichaStaffVista, olharDe, principaisStaff, valoresStaff, vistaQuadro, type FichaStaffVista, type LinhaQuadro, type Par, type ValoresStaff } from './vistaFichaStaff.ts';
import { nomeFuncao } from '../staff/quadro.ts';
import { acharStaffFora, indemnizacaoStaff, propostaStaff, quemSai, type PropostaPessoa } from '../staff/contratar.ts';
import { EQUIPA_TECNICA } from '../config/equipaTecnica.ts';
import { DIRECTOR } from '../config/directorDesportivo.ts';
import { porColocar, porRenovar, staffFraco } from '../direccao/trabalho.ts';
import { equipaDoTreinador, equipaEmAberto, impedimentoPedir, propostaPedido } from '../staff/equipaTecnica.ts';
import { nivelDoOvr } from '../staff/fichas.ts';
import type { Treinador } from '../coaches/store.ts';
import { STAFF as S_STAFF } from '../config/staff.ts';
import { CT_MINIMO, FASES_CT, NOME_FASE_CT, QUEDA_CT } from '../config/match2d/ct.ts';
import { ctTreinador } from '../coaches/ct.ts';
import { NEGOCIACAO_STAFF } from '../config/staffEfeitos.ts';
import { ctClube, eArea, eNegociacao, efeitosClube, previsaoRegresso, ritmoTreino, textoRegresso } from '../staff/efeitos.ts';
import { vistaCarreiraTreinador, type CarreiraTreinador } from './vistaCarreira.ts';
import { mudaSeContratar, type MudaArea } from './vistaImpacto.ts';
import { ESTILO_POR_ID, type IdEstilo } from '../config/estilos.ts';
import { INFRA, TIPOS_INFRA } from '../config/infraestruturas.ts';
import { RUBRICAS, RECEITAS, N_INFRA } from '../club/store.ts';
import { custoObra, factorCustoInfra } from '../club/controlador.ts';
import { indiceRiqueza, tectoSalario, fimRenovacao } from '../economia/contratos.ts';
import { destinosPromocao } from '../staff/promocao.ts';
import { alvoRenovacao, impedimento, pedidoInicial, exigido, abrir as abrirRenov, type RespostaRenov } from '../staff/renovacao.ts';
import { RENOVACAO, RENOVACAO_STAFF, STAFF_UTILIZADOR, BILHETE_UTILIZADOR, OBRAS_UTILIZADOR } from '../config/negociacaoUtilizador.ts';
import { PREMIOS_HISTORICO, INICIO_HISTORICO, NOMES_EQUIVALENTES } from '../config/historico.ts';
import { rotuloEpoca } from '../historico/historico.ts';
import { valorMercado } from '../mercado/valor.ts';
import { salarioPedido } from '../mercado/decisaoJogador.ts';
import { zonasLiga, linhaJogador, potencialEstimado as potencialEstimadoStore } from './vistas.ts';
import { POS_AREA } from '../staff/staff.ts';
import type { Carreira } from './sessao.ts';

const DIA_MS = 864e5;
const dataPt = (dia: number) => { const d = new Date(dia * DIA_MS); return `${d.getUTCDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const anoDe = (dia: number) => new Date(dia * DIA_MS).getUTCFullYear();
const r1 = (x: number) => Math.round(x * 10) / 10;

// ---------------------------------------------------------------- Staff

/** Filosofia de jogo de um treinador ou do chefe juvenil e como encaixa na do clube (null: sem clube para comparar). */
export interface VistaFilosofia { estilo: string; esquema: string; ideia: string; encaixe: Encaixe | null }
export function vistaFilosofia(w: World, c: number, estilo: string | undefined, esquema: string | undefined): VistaFilosofia | undefined {
  const e = estilo ? ESTILO_POR_ID[estilo as IdEstilo] : undefined, doClube = c >= 0 ? w.economia?.ia?.estilo?.[c] : undefined;
  return e ? { estilo: e.nome, esquema: esquema ?? '', ideia: e.ideia, encaixe: doClube ? encaixeEstilo(doClube, e.id) : null } : undefined;
}
export interface MembroVista { filosofia?: VistaFilosofia; foto?: string | null; rosto?: string; id: string; cargo: string; cargoId: string; nome: string; idade: number; val: ValoresStaff; atributos: [string, Par][]; salario: number; fim: number; extra: string; indemnizacao: number; renov?: VistaRenov; promover?: ('principal' | 'assistente')[] }
/** Renovação negociada (15/12/2026): `pode` = porque não se pode negociar agora (null = pode); o pedido é o da negociação
 *  aberta ou o que a pessoa pediria ao abrir. */
export interface VistaRenov { pode: string | null; pedido: { salario: number; anos: number; premio: number }; exigidoPorAnos: number[]; /** Ano em que o contrato acaba com cada duração (somada ao contrato actual). */ fimPorAnos: number[]; tensao: number | null; estado: 'aberta' | 'aceite' | 'rompida' | null;
  hist: { dia: string; salario: number; anos: number; premio: number; resposta: RespostaRenov; pedido: { salario: number; anos: number; premio: number } }[] }
export interface VistaStaff {
  /** Hoje (para assinalar os contratos que acabam dentro de um ano). */
  dia: number;
  departamentos: { nome: string; sub: string; membros: MembroVista[] }[];
  entrosamento?: VistaEntrosamento;
  treinador: { filosofia?: VistaFilosofia; id: string; foto?: string | null; rosto?: string; nome: string; idade: number; reputacao: number; estilo: string; formacoes: string[]; val: ValoresStaff; atributos: [string, Par][]; salario: number; fim: number; confianca: number; moral: number; indemnizacao: number; /** O que outro clube paga para o levar. */ clausula: number; renov: VistaRenov;
    /** Conhecimento táctico por fase, com o mínimo do estilo do treinador e o que se perde abaixo dele. */
    ct: { fase: string; valor: number; min: number | null; queda: string }[] };
  custo: number; orcamento: number;
  livres: (MembroVista & { salarioPedido: number })[];
  /** Livres e seleccionadores que o clube pode tentar (`selecao`: nome da selecção; `indemnizacao` à federação). */
  treinadoresLivres: { /** Meses (estimativa) para passar as ideias a este plantel. */ meses: number; filosofia?: VistaFilosofia; foto?: string | null; rosto?: string; id: string; nome: string; idade: number; reputacao: number; estilo: string; formacao: string; val: ValoresStaff; atributos: [string, Par][]; salario: number; aceita: number; selecao?: string; indemnizacao?: number }[];
  vagas: Record<string, { tem: number; max: number }>;
  /** Pesquisa por nome ou cargo (16/12/2026): treinadores livres e staff livre que batem com o termo (todos, não só os melhores). */
  pesquisa?: { termo: string; treinadoresLivres: VistaStaff['treinadoresLivres']; livres: VistaStaff['livres'] };
  /** Prompt 16 A: director desportivo do clube e os livres que aceitam vir (reputação até à do clube + 15). */
  dd: (NonNullable<VistaDireccao['dd']> & { rosto?: string }) | null;
  ddLivres: { id: string; nome: string; idade: number; val: ValoresStaff; reputacao: number; atributos: [string, Par][] }[];
  /** Prompt 30: quem trabalha no clube sem ser titular do cargo. */
  quadro: LinhaQuadro[];
  /** Quem o treinador quer no corpo técnico (31/12/2026); null: não há lista em cima da mesa. */
  equipa: { treinador: string; ate: string; itens: PedidoStaffVista[] } | null;
}
export interface PedidoStaffVista { membro: string; nome: string; cargo: string; motivo: string; idade: number; foto?: string | null; rosto?: string; val: ValoresStaff; estado: 'aberto' | 'aceite' | 'recusado';
  salario: number; custo: number; sai: { nome: string; indemnizacao: number } | null; impedimento: string | null }
/** Trabalho do director desportivo no clube do utilizador (31/12/2026). */
export interface VistaTrabalhoDD {
  autonomia: { renovacoes: boolean; colocar: boolean }; feito: { data: string; texto: string }[];
  renovar: { id: string; nome: string; pos: string; idade: number; ovr: number; fim: number; salario: number; pede: number; tecto: number }[];
  colocar: { id: string; nome: string; pos: string; idade: number; ovr: number; motivo: string; listado: boolean }[];
  staff: { area: string; cargo: string; nomeCargo: string; livre: { id: string; nome: string } | null } | null;
}

const SUB_DEP: Record<Departamento, string> = {
  academia: 'Formação: academia, Sub-21 e Sub-18', recrutamento: 'Olheiros: 1 por cada 2 níveis do Recrutamento (máximo 5); olheiros de jovens pela reputação',
  tecnica: 'Treinadores, preparação física e departamento médico', financeiro: 'Contas, juros, previsões e negociação de transferências', comercial: 'Patrocínios, merchandising, bilheteira e adeptos',
};

/** Rosto desenhado de quem não tem foto (staff e treinadores): o mesmo gerador dos jogadores, pela idade e pela
 *  nacionalidade, com o fato de treino nas cores do clube (cinzento para os livres). */
export function rostoPessoa(w: World, id: string, pais: string | undefined, idade: number | undefined, c: number, exJogador?: string): string {
  const cores = c >= 0 ? w.clubes[c].cores : ['#4a4f57', '#c9ccd1'];
  return generatePlayerFace({ id, nome: '', nacionalidade: pais || (c >= 0 ? w.clubes[c].pais : ''), idade: idade ?? 50, posicao: 'staff', clubeId: c >= 0 ? w.clubes[c].id : '' },
    { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, ...rostoDePessoa(w, id, pais || (c >= 0 ? w.clubes[c].pais : ''), c, exJogador) });
}

function vistaRenov(w: World, c: number, membro: string, dia: number): VistaRenov | undefined {
  const a = alvoRenovacao(w, c, membro, dia);
  if (!a) return undefined;
  const n0 = w.economia!.staff.renovacoes.get(a.id);
  // Negociação acabada há mais de 30 dias (aceite) deixa de se mostrar.
  const n = n0 && !(n0.estado === 'aceite' && dia - (n0.hist.at(-1)?.dia ?? 0) > 30) ? n0 : undefined;
  const ref = n?.estado === 'aberta' ? n : abrirRenov(a.id, dia, pedidoInicial(w.semente, a.id, a.contratoFim, a.salario, a.mercado, a.idade));
  const [amin, amax] = RENOVACAO_STAFF.anos;
  return { pode: impedimento(a, n, dia), pedido: { ...ref.pedido }, exigidoPorAnos: Array.from({ length: amax - amin + 1 }, (_, k) => Math.round(exigido(ref, amin + k))),
    fimPorAnos: Array.from({ length: amax - amin + 1 }, (_, k) => new Date(fimRenovacao(w, c, a.contratoFim, dia, amin + k, 120) * 864e5).getUTCFullYear()),
    tensao: n ? Math.round(n.tensao) : null, estado: n?.estado ?? null, hist: (n?.hist ?? []).map((h) => ({ ...h, dia: dataPt(h.dia) })) };
}

export function vistaStaff(w: World, c: number, dia: number, pesquisa?: string): VistaStaff {
  const e = w.economia!, sm = e.staff, t = w.motor!.treinadores[c], mt = e.mercadoT, olhar = olharDe(w, c), F = w.fichas;
  const vista = (m: (typeof sm.porClube)[number][number], dono = c): MembroVista => ({
    foto: fotoPessoa('staff', m.id, m.exJogador) ?? fotoPorNome(m.nome, m.origem),
    rosto: rostoPessoa(w, m.id, m.pais, m.idade, dono, m.exJogador),
    id: m.id, cargo: NOME_CARGO[m.cargo] ?? m.cargo, cargoId: m.cargo, nome: m.nome, idade: m.idade, val: valoresStaff(w, olhar, m.id, dono),
    atributos: principaisStaff(w, olhar, m.id, dono),
    salario: Math.round(m.salario), fim: anoDe(m.contratoFim), extra: m.area ? `Área: ${m.area}` : '', filosofia: vistaFilosofia(w, c, m.estilo?.estilo, m.estilo?.esquema),
    indemnizacao: Math.round(indemnizacaoStaff(m, dia)),
    ...(dono === c ? { renov: vistaRenov(w, c, m.id, dia), promover: destinosPromocao(m) } : {}),
  });
  const membros = sm.porClube[c] ?? [];
  const deps = (Object.keys(NOME_DEPARTAMENTO) as Departamento[]).map((d) => ({ nome: NOME_DEPARTAMENTO[d], sub: SUB_DEP[d], membros: membros.filter((m) => CARGO_POR_ID[m.cargo]?.departamento === d).map((m) => vista(m)) }));
  const vagas: VistaStaff['vagas'] = {};
  for (const cg of CARGOS) vagas[cg] = { tem: membros.filter((m) => m.cargo === cg).length, max: sm.vagas(c, cg) };
  // Prompt 23: o Departamento de Scouting limita o nível dos olheiros que o clube atrai (filtro do mercado de staff).
  const tectoOl = tectoOlheiro(e.nivel(c, 'recrutamento'), w.reputacao[c]);
  const livres = CARGOS.flatMap((cg) => sm.livres.filter((m) => m.cargo === cg && (cg !== 'olheiro' || m.nivel <= tectoOl)).sort((a, b) => F.ovrDe(b.id) - F.ovrDe(a.id)).slice(0, 8).map((m) => ({ ...vista(m, -1), salarioPedido: Math.round(sm.salarioDe(c, m)) })));
  const estiloT = (p: string) => ESTILO_POR_ID[p as IdEstilo]?.nome ?? p;
  const sels = w.selecoes ? w.selecoes.candidatosClube(w.reputacao[c] + 15).slice(0, 10) : [];
  const termo = chaveNome(pesquisa ?? '');
  const bate = (...t: string[]) => t.some((x) => chaveNome(x).includes(termo));
  const vistaT = (x: (typeof mt.livres)[number]) => ({
    ...(x.selecao ? { selecao: w.selecoes!.nomes.get(x.selecao) ?? x.selecao, indemnizacao: Math.round(comTecto((x.salario ?? 0) * SELECCIONADORES.indemnizacao_anos)) } : {}),
    foto: fotoPessoa('treinador', x.id, x.exJogador) ?? fotoPorNome(x.nome, x.origem), rosto: rostoPessoa(w, x.id, x.pais, x.idade, -1, x.exJogador), id: x.id, nome: x.nome, idade: x.idade ?? 50, reputacao: Math.round(x.reputacao ?? 50), estilo: estiloT(x.perfil), filosofia: vistaFilosofia(w, c, x.perfil, x.formacoes[0]), meses: mesesParaIdeias(w, c, x), formacao: x.formacoes[0], val: valoresStaff(w, olhar, x.id, -1, x.reputacao), atributos: principaisStaff(w, olhar, x.id, -1), salario: Math.round(mt.salario(x, c)), aceita: Math.round(mt.probAceitar(x, c) * 100),
  });
  const porRep = (a: { reputacao?: number }, b: { reputacao?: number }) => (b.reputacao ?? 0) - (a.reputacao ?? 0);
  const treinadoresLivres = [...[...mt.livres].sort(porRep).slice(0, 25), ...sels].map(vistaT);
  const pesq = termo.length >= 2 ? {
    termo: pesquisa!,
    treinadoresLivres: [...mt.livres, ...(w.selecoes ? w.selecoes.candidatosClube(w.reputacao[c] + 15) : [])].filter((x) => bate(x.nome, 'treinador principal')).sort(porRep).slice(0, 40).map(vistaT),
    livres: sm.livres.filter((m) => bate(m.nome, NOME_CARGO[m.cargo] ?? m.cargo)).sort((a, b) => F.ovrDe(b.id) - F.ovrDe(a.id)).slice(0, 40).map((m) => ({ ...vista(m, -1), salarioPedido: Math.round(sm.salarioDe(c, m)) })),
  } : undefined;
  return { dia,
    departamentos: deps, entrosamento: vistaEntrosamento(w, c, dia),
    treinador: { id: t.id, foto: fotoPessoa('treinador', t.id, t.exJogador) ?? fotoPorNome(t.nome, t.origem), rosto: rostoPessoa(w, t.id, t.pais, t.idade, c, t.exJogador), nome: t.nome, idade: t.idade ?? 50, reputacao: Math.round(t.reputacao ?? 50), estilo: estiloT(t.perfil), filosofia: vistaFilosofia(w, c, t.perfil, t.formacoes[0]), formacoes: t.formacoes, val: valoresStaff(w, olhar, t.id, c), atributos: principaisStaff(w, olhar, t.id, c), salario: Math.round(t.salario ?? 0), fim: anoDe(t.contratoFim ?? dia),
      confianca: Math.round(e.ia.confianca[c] ?? 60), moral: Math.round(t.moral ?? 70), indemnizacao: (t.provisorioAte ?? -1) >= dia ? 0 : Math.round(comTecto(Math.max(0, ((t.contratoFim ?? dia) - dia) / 365) * (t.salario ?? 0))), clausula: Math.round(comTecto(t.clausula ?? 0)), renov: vistaRenov(w, c, 'treinador', dia)!,
      ct: ((ct, mins, quedas) => FASES_CT.map((f) => ({ fase: NOME_FASE_CT[f], valor: ct[f], min: mins?.[f] ?? null, queda: quedas?.[f] ?? '' })))(ctClube(w, c) ?? ctTreinador(t), CT_MINIMO[t.perfil as IdEstilo], QUEDA_CT[t.perfil as IdEstilo]) },
    custo: Math.round(sm.custo(c) + e.custoTreinador(c)), orcamento: Math.round(orcTecnicos(e, c)), livres, treinadoresLivres, vagas, ...(pesq ? { pesquisa: pesq } : {}),
    dd: ((dd) => (dd ? { ...dd, rosto: rostoPessoa(w, `dd:${dd.nome}`, w.clubes[c].pais, dd.idade, c) } : null))(vistaDireccao(w, c).dd),
    ddLivres: e.direccao.livres.filter((x) => x.reputacao <= w.reputacao[c] + DD_ACEITA).sort((a, b) => F.ovrDe(b.id) - F.ovrDe(a.id) || a.id.localeCompare(b.id)).slice(0, 12)
      .map((x) => ({ id: x.id, nome: x.nome, idade: x.idade, val: valoresStaff(w, olhar, x.id, -1), reputacao: x.reputacao, atributos: principaisStaff(w, olhar, x.id, -1) })),
    quadro: vistaQuadro(w, c, c), equipa: vistaEquipaPedida(w, c, dia, olhar),
  };
}

function vistaEquipaPedida(w: World, c: number, dia: number, olhar: ReturnType<typeof olharDe>): VistaStaff['equipa'] {
  const p = equipaEmAberto(w, c, dia);
  if (!p?.itens.some((x) => x.estado === 'aberto')) return null;
  const itens = p.itens.flatMap((x): PedidoStaffVista[] => {
    let a: ReturnType<typeof acharStaffFora>;
    try { a = acharStaffFora(w, x.membro); } catch { return []; }
    const { mb, o } = a, q = x.estado === 'aberto' ? propostaPedido(w, c, x) : null, s = q ? quemSai(w, c, x.cargo) : null;
    return [{ membro: x.membro, nome: x.nome, cargo: NOME_CARGO[x.cargo], motivo: x.motivo, idade: mb.idade, foto: fotoPessoa('staff', mb.id, mb.exJogador) ?? fotoPorNome(mb.nome, mb.origem), rosto: rostoPessoa(w, mb.id, mb.pais, mb.idade, o, mb.exJogador),
      val: valoresStaff(w, olhar, mb.id, o), estado: x.estado, salario: q?.salario ?? 0, custo: q?.custo ?? 0, sai: s ? { nome: s.nome, indemnizacao: Math.round(indemnizacaoStaff(s, dia)) } : null, impedimento: q?.impedimento ?? null }];
  });
  return { treinador: p.nome, ate: dataPt(p.dia + EQUIPA_TECNICA.prazo), itens };
}

// ---------------------------------------------------------------- Finanças e Conselho

const NOME_RUBRICA: Record<string, string> = {
  tv: 'Direitos de TV', bilhetes_epoca: 'Bilhetes de época', quotas: 'Quotas de sócios', bilheteira: 'Bilheteira (avulsos)', hospitalidade: 'Hospitalidade', comercial: 'Patrocínios e comercial', premios: 'Prémios', transferencias: 'Venda de jogadores', venda_futura: '% Venda de Jogador', outras: 'Outras receitas',
  salarios: 'Salários dos jogadores', staff: 'Treinador e equipa técnica', agentes: 'Agentes', manutencao: 'Manutenção', obras: 'Obras', juros: 'Juros', impostos: 'Imposto sobre o lucro (10 de Junho)', multas: 'Multas', indemnizacoes: 'Indemnizações', aquisicoes: 'Compra de jogadores',
  operacionais: 'Custos operacionais', encargos: 'Encargos sociais (Segurança Social)', outros_salarios: 'Outros salários (administração, comercial, loja, museu)', viagens: 'Viagens', bonus: 'Bónus aos jogadores (vitórias e títulos)',
};
const OBJECTIVO: Record<string, string> = { título: 'Ser campeão', 'competições europeias': 'Apurar para as competições europeias', 'metade de cima': 'Acabar na metade de cima da tabela', manutenção: 'Garantir a manutenção', subida: 'Subir de divisão' };
/** «top N» (reunião de objectivos, 19/12/2026). */
const textoObjectivo = (o: string | undefined) => (o?.startsWith('top ') ? `Acabar nos ${o.slice(4)} primeiros` : (o && OBJECTIVO[o]) ?? o);
const NOME_DONO: Record<string, string> = { socios: 'Sócios', familia: 'Família', empresario: 'Empresário', bilionario: 'Bilionário', estado: 'Fundo estatal', multiclube: 'Grupo multiclube', fundo: 'Fundo de investimento' };

export interface VistaFinancas {
  saude: string; fairPlay: number | null;
  caixa: number; divida: { banco: number; dono: number; parcelas: number; total: number; juro: number }; receitaPrevista: number; despesaPrevista: number;
  rubricas: { id: string; nome: string; valor: number; receita: boolean }[];
  orcamentos: { nome: string; usado: number; total: number }[];
  orcTransferencias: number; orcSalarios: number;
  objectivo: string; objectivoFalhado: number;
  dono: { nome: string; tipo: string; atributos: [string, number][] } | null;
  adeptos: { base: number; fidelidade: number; capacidade: number; precoFactor: number; receitaJogo: number; receitaBase: number; ocupacao: number; ocupacaoBase: number; patrocinio: number; patrocinioFim: number;
    /** Prompt 22: camadas (pessoas), satisfação, sócios, lugares anuais, lista de espera, ocupação da época, camisolas/ano, contratos e previsão. */
    nucleo: number; casuais: number; globais: number; satisfacao: number; socios: number; quota: number; lugaresAnuais: number; filaEspera: number;
    ocupacaoEpoca: number | null; camisolasAno: number; comercialAno: number;
    contratos: { tipo: string; valor: number; fim: number | null; clausulas: string[]; aviso: boolean }[]; previsao: { epoca: number; valor: number }[] };
  bilhete: { minimo: number; maximo: number; passo: number };
  /** Vendas de camisolas da época (17/12/2026; só o clube do utilizador). */
  camisolas: { preco: number; unidades: number; semNome: number; faturacao: number; receita: number; mediaAno: number;
    meses: { mes: string; unidades: number; faturacao: number }[]; top: { id: string; nome: string; unidades: number; faturacao: number }[] } | null;
  injeccoes: number; epoca: string;
  /** Prompt 35: preços por decidir (ou venda em curso) e último resultado. */
  bil: VistaBilhetes | null; bilRes: ResultadoBilhetes | null;
  /** Prompt 12: separadores do ecrã de Finanças e painel da Direcção. */
  p12: VistaFinancasP12;
}

export function vistaFinancas(w: World, c: number, dia: number, epoca: string, ano = 0, t?: Temporada): VistaFinancas {
  const e = w.economia!, s = e.clubes;
  const receita = e.estimarReceita(c), massa = e.massaSalarialReal(c);
  const conta = (k: number) => s.contas[c * RUBRICAS.length + k];
  const rubricas = RUBRICAS.map((r, k) => ({ id: r, nome: NOME_RUBRICA[r] ?? r, valor: Math.round(conta(k)), receita: k < RECEITAS.length })).filter((x) => x.valor);
  const saude = e.calcularSaude(c);
  const f = e.precoBilhete.get(c) ?? 1;
  // Receita e ocupação de um jogo médio em casa, com o preço escolhido e com o preço base.
  const base = (() => { e.precoBilhete.delete(c); const v = e.receitaJogo(c, -1, 'liga'); if (f !== 1) e.precoBilhete.set(c, f); return v; })();
  const actual = e.receitaJogo(c, -1, 'liga');
  const ocup = (v: number, pf: number) => Math.round((v / pf / Math.max(1, base)) * 100);
  const d = e.donos[c];
  const custoStaff = e.staff.custo(c) + e.custoTreinador(c);
  const obras = obrasEmCurso(e, c, dia).reduce((a, q) => a + Math.max(0, q.custo - q.pago), 0);
  const vc = e.camisolas, pc = precoCamisola(w, c);
  const camisolas = c === w.motor?.clubeUtilizador && vc.unidades ? {
    preco: pc, unidades: vc.unidades, semNome: vc.semNome, faturacao: Math.round(vc.faturacao), receita: Math.round(vc.receita), mediaAno: Math.round(unidadesAno(w, c)),
    meses: vc.meses.filter((m) => (m.mes >= 6 ? m.ano : m.ano - 1) === vc.epoca).map((m) => ({ mes: MESES_CURTOS[m.mes], unidades: m.unidades, faturacao: Math.round(m.faturacao) })),
    top: vc.top().map(([j, u]) => ({ id: w.jogadores!.ids[j], nome: w.jogadores!.nomes[j], unidades: u, faturacao: u * pc })),
  } : null;
  return {
    saude: saude === 2 ? 'Crise' : saude === 1 ? 'Apertada' : 'Saudável', fairPlay: receita > 0 ? Math.round((massa / receita / e.limiteFairPlay(c)) * 100) : null,
    caixa: Math.round(s.caixaReal(c)), divida: { banco: Math.round(s.dividaBanco[c]), dono: Math.round(s.dividaDono[c]), parcelas: Math.round(s.dividaParcelas[c]), total: Math.round(s.divida(c)), juro: r1(s.juroBanco[c] * 100) },
    receitaPrevista: Math.round(receita), despesaPrevista: Math.round(e.despesaAnual(c)),
    rubricas,
    orcamentos: [
      { nome: 'Salários', usado: Math.round(massa), total: Math.round(s.orcSalarios[c]) },
      { nome: 'Transferências (disponível)', usado: Math.round(conta(RUBRICAS.indexOf('aquisicoes'))), total: Math.round(s.orcTransferencias[c] + conta(RUBRICAS.indexOf('aquisicoes'))) },
      { nome: 'Infraestruturas', usado: Math.round(conta(RUBRICAS.indexOf('obras')) + obras), total: Math.round(s.orcInfra[c]) },
      { nome: 'Staff', usado: Math.round(custoStaff), total: Math.round(orcTecnicos(e, c)) },
    ],
    orcTransferencias: Math.round(s.orcTransferencias[c]), orcSalarios: Math.round(s.orcSalarios[c]),
    objectivo: textoObjectivo(e.objectivos[c]) ?? '', objectivoFalhado: s.objectivoFalhado[c],
    dono: d ? { nome: d.nome, tipo: NOME_DONO[d.tipo] ?? d.tipo, atributos: Object.entries(d.atributos).map(([k, v]) => [({ ambicao: 'Ambição', paciencia: 'Paciência', risco: 'Risco', gasto: 'Disposição para gastar', lealdade: 'Lealdade' } as Record<string, string>)[k] ?? k, v as number]) } : null,
    camisolas, adeptos: { base: Math.round(s.adeptos[c] * 1000), fidelidade: s.fidelidade[c], capacidade: s.capacidade[c], precoFactor: f, receitaJogo: Math.round(actual), receitaBase: Math.round(base),
      ocupacao: Math.round(100 * e.ocupacaoJogo(c, -1, 'liga')), ocupacaoBase: Math.min(100, ocup(base, 1)), patrocinio: Math.round(s.patrocinio[c]), patrocinioFim: s.patrocinioFim[c], ...adeptos22(w, c) },
    bilhete: { minimo: BILHETE_UTILIZADOR.minimo, maximo: BILHETE_UTILIZADOR.maximo, passo: BILHETE_UTILIZADOR.passo },
    injeccoes: Math.round(s.injeccoes[c]), epoca, bil: vistaBilhetes(w, c, dia, t), bilRes: e.resultadoBilhetes,
    p12: vistaFinancasP12(w, c, dia, ano, textoObjectivo(e.objectivos[c]) ?? ''),
  };
}

/** Prompt 22: adeptos, sócios, ocupação, camisolas e contratos comerciais do clube (ecrã de Finanças). */
function adeptos22(w: World, c: number) {
  const e = w.economia!, x = e.clubes.p22, o = c * N_F, ano = w.epocaPorGrupo?.ago_mai ?? w.epoca;
  const ate = (fim: number) => fim <= ano + Math.ceil(E22.comercial.aviso_meses / 12) - 1;
  const cl = (k: string[]) => k.filter(Boolean);
  const contratos = [
    { tipo: 'Patrocínio principal', valor: Math.round(x[o + F.PRINC]), fim: x[o + F.PRINC_FIM], clausulas: cl([`descida −${Math.round(100 * E22.comercial.descida[0])} a −${Math.round(100 * E22.comercial.descida[1])}%`, `sem Europa −${Math.round(100 * E22.comercial.sem_europa)}%`, `Champions +${Math.round(100 * E22.comercial.champions[0])} a +${Math.round(100 * E22.comercial.champions[1])}%`, `título +${Math.round(100 * E22.comercial.titulo[0])} a +${Math.round(100 * E22.comercial.titulo[1])}%`, x[o + F.CLAUS_DESC] ? 'cláusula de descida activa' : '', x[o + F.CLAUS_EUR] ? 'cláusula sem Europa activa' : '']) },
    { tipo: 'Patrocínios secundários e manga', valor: Math.round(x[o + F.SEC]), fim: x[o + F.SEC_FIM], clausulas: cl([`descida −${Math.round(100 * E22.comercial.descida_secundarios)}%`]) },
    { tipo: 'Equipamento', valor: Math.round(x[o + F.KIT]), fim: x[o + F.KIT_FIM], clausulas: cl([`descida −${Math.round(100 * E22.comercial.descida[0])} a −${Math.round(100 * E22.comercial.descida[1])}%`, `êxito +${Math.round(100 * E22.comercial.kit_exito[0])} a +${Math.round(100 * E22.comercial.kit_exito[1])}%`]) },
    { tipo: 'Royalties das camisolas', valor: Math.round(royaltiesAno(x, o)), fim: null, clausulas: [`${Math.round(100 * x[o + F.ROY])}% do retalho licenciado`] },
    { tipo: 'Outros (hospitalidade, museu, visitas, digital, eventos)', valor: Math.round(x[o + F.OUTROS]), fim: null, clausulas: ['indexado à inflação'] },
  ].map((k) => ({ ...k, fim: k.fim === null ? null : Math.round(k.fim), aviso: k.fim !== null && ate(k.fim) }));
  const jogos = x[o + F.JOGOS];
  return {
    nucleo: Math.round(x[o + F.N] * 1000), casuais: Math.round(x[o + F.C] * 1000), globais: Math.round(x[o + F.G] * 1000), satisfacao: Math.round(x[o + F.SAT]),
    socios: Math.round(x[o + F.SOC]), quota: Math.round(x[o + F.QUOTA]), lugaresAnuais: Math.round(x[o + F.LA]), filaEspera: Math.round(x[o + F.FILA]),
    ocupacaoEpoca: jogos ? Math.round((100 * x[o + F.OCUP_SOMA]) / jogos) : null, camisolasAno: Math.round(x[o + F.CAM]), comercialAno: Math.round(comercialAno(x, o)),
    contratos, previsao: e.previsaoComercial22(c),
  };
}

// ---------------------------------------------------------------- Infraestruturas

export interface VistaInfra {
  tamanho: 1 | 2 | 3; caixa: number; orcamento: number;
  /** Por infraestrutura (tipo antigo): nível derivado, próxima obra (estádio → renovação; instalações → bloco mais fraco). */
  infra: { tipo: string; nome: string; nivel: number; efeito: string; custo: number; semanas: number; manutencao: number; obra: { fim: string; semanas: number } | null; pode: string | null }[];
  /** Prompt 23: ficha do estádio, blocos Q/C, Departamento de Scouting e recomendações. */
  estadio: ReturnType<typeof fichaEstadio> & { fimTxt: string; prazoTxt: string; ampliar: { lugares: number; custo: number }; novo: { lugares: number; custo: number }; renovar: { custo: number } };
  blocos: (ReturnType<typeof blocosClube>[number] & { fimTxt: string })[];
  scouting: { q: number; maxOlheiros: number; tecto: number; cobertura: number; custo: number; obra: string | null };
  recomendacoes: string[];
  /** Prompt 35: obras em curso, opções do plano e saldo previsto (12 meses, com as obras em curso). */
  obras: { emCurso: (ObraEmCurso & { fimTxt: string; pct: number; mensal: number; risco: string; indemnizacao: number; devolver: number })[]; opcoes: OpcaoObra[]; saldo: number[] };
}

export function vistaInfra(w: World, c: number, dia: number): VistaInfra {
  const e = w.economia!, s = e.clubes, ind = indiceRiqueza(w, c), fc = factorCustoInfra(ind);
  const cap = s.capacidade[c];
  const efeito: Record<string, (v: number) => string> = {
    estadio: () => `${cap.toLocaleString('pt-PT')} lugares · nível derivado da capacidade, estado, idade, hospitalidade e categoria UEFA`,
    treino: (v) => `Campos de treino (evolução) e ginásio (recuperação) · nível ${v}`,
    academia: (v) => `Campos juvenis (evolução dos jovens) e residência (raio de recrutamento) · nível ${v}`,
    medico: (v) => `Clínica (dias de lesão) e reabilitação (recaídas) · nível ${v}`,
    recrutamento: (v) => `Departamento de Scouting: até ${maxOlheiros(v)} olheiros de nível ≤ ${tectoOlheiro(v, w.reputacao[c])}`,
  };
  const est = fichaEstadio(e, c);
  const orc = (t: number, l: number) => orcamentoProjecto(e, c, t, l);
  const lugAmp = Math.round((cap * 1.2) / 100) * 100, lugNovo = Math.round((cap * 1.4) / 500) * 500;
  const kr = c * N_INFRA + TIPOS_INFRA.indexOf('recrutamento'), qr = s.infra[kr];
  return {
    tamanho: cap < 15000 ? 1 : cap < 35000 ? 2 : 3, caixa: Math.round(s.caixaReal(c)), orcamento: Math.round(s.orcInfra[c]),
    infra: TIPOS_INFRA.map((tipo, k) => {
      const nivel = s.infra[c * N_INFRA + k];
      const p = proximaObra(e, c, tipo), em = obraEmCurso(e, c, tipo, dia);
      const custo = p?.custo ?? 0, semanas = tipo === 'recrutamento' ? custoObra(tipo, nivel, ind).semanas : p?.bloco !== undefined ? orcamentoBloco(e, c, p.bloco, 1).semanas : 0;
      const t = INFRA[tipo];
      return {
        tipo, nome: tipo === 'recrutamento' ? 'Departamento de Scouting' : t.nome, nivel, efeito: efeito[tipo](nivel), custo: Math.round(custo), semanas, manutencao: Math.round(fc * t.manutencao * t.base * Math.pow(t.crescimento, nivel)),
        obra: em && tipo === 'recrutamento' ? { fim: dataPt(s.obraFim[kr]), semanas: Math.ceil((s.obraFim[kr] - dia) / 7) } : em ? { fim: '', semanas: 0 } : null,
        pode: !p ? 'Nível máximo' : em ? 'Obra em curso' : s.paraPagar(c) < OBRAS_UTILIZADOR.caixa_minima * custo ? semCaixa(e, c, 'Sem caixa para arrancar.', dia) : null,
      };
    }),
    estadio: { ...est, fimTxt: est.projecto ? dataPt(est.projecto.fim) : '', prazoTxt: est.licenca.prazo ? dataPt(est.licenca.prazo) : '',
      ampliar: { lugares: lugAmp, custo: Math.round(orc(2, lugAmp).custo) }, novo: { lugares: lugNovo, custo: Math.round(orc(1, lugNovo).custo) }, renovar: { custo: Math.round(orc(3, cap).custo) } },
    blocos: blocosClube(e, c).map((b) => ({ ...b, fimTxt: b.obra ? dataPt(b.obra.fim) : '' })),
    scouting: { q: qr, maxOlheiros: maxOlheiros(qr), tecto: tectoOlheiro(qr, w.reputacao[c]), cobertura: coberturaScouting(e, c), custo: Math.round(proximaObra(e, c, 'recrutamento')?.custo ?? 0), obra: s.obraFim[kr] > dia ? dataPt(s.obraFim[kr]) : null },
    recomendacoes: recomendacoes(e, c),
    obras: { opcoes: opcoesObra(e, c), saldo: saldoComObras(e, c, dia), emCurso: obrasEmCurso(e, c, dia).map((q) => ({ ...q, fimTxt: dataPt(q.fim), pct: Math.max(0, Math.min(99, Math.round((100 * (dia - q.inicio)) / Math.max(1, q.fim - q.inicio)))), mensal: (q.semanal * 52) / 12,
      risco: q.atraso ? `Atrasada ${q.atraso} ${q.atraso === 1 ? 'mês' : 'meses'}` : q.alvo === 'scouting' ? 'Sem risco de atraso' : 'Sem atrasos', ...custoCancelar(e, c, q) })) },
  };
}

// ---------------------------------------------------------------- Competições

export interface VistaCompeticoes {
  comps: { id: string; nome: string; tipo: string; minha: boolean; grupo: string }[];
  /** Clubes do mundo (para a pesquisa das Competições: abre a ficha do clube). */
  clubes: { id: string; nome: string; cores: [string, string]; liga: string; ligaId: string; pais: string }[];
  sel: string;
  /** Tipo da competição escolhida (liga, taca, supertaca, continental, ...). */
  tipoSel: string;
  tabela: { pos: number; id: string; clube: string; cores: [string, string]; meu: boolean; j: number; v: number; e: number; d: number; gm: number; gs: number; pts: number; zona: string;
    /** Vista "Plantel e projecção" (24/12/2026): jogadores da equipa principal, nacionais, idade média, folha anual actual. */
    jog: number; nac: number; idade: number; folha: number;
    /** Projecção (fotografia fixa) e as três ordens; null antes da data da projecção. */
    proj: { pos: number; rf: number; ru: number; rs: number; nota: number } | null }[] | null;
  /** Estado da projecção da competição da tabela: data (feita ou prevista) e se é europeia. */
  projecao: { data: string; feita: boolean; europa: boolean } | null;
  jogos: { ronda: string; data: string; casa: string; fora: string; idCasa: string; idFora: string; coresCasa: [string, string]; coresFora: [string, string]; res: string; meu: boolean; pub: Pub | null }[];
  calendario: { data: string; comp: string; casa: string; fora: string; idCasa: string; idFora: string; coresCasa: [string, string]; coresFora: [string, string]; res: string; emCasa: boolean; resultado: string; pub: Pub | null }[];
  /** Público da época dos clubes da liga, por média (Prompt 35). */
  publico: PublicoClube[] | null;
  /** Todos os jogos da competição, por jornada ou fase (28/12/2026). */
  jornadas: VistaJornadas;
  marcadores: { nome: string; clube: string; cores: [string, string]; pos: string; j: number | null; g: number; a: number; meu: boolean; /** Outros clubes por que jogou nesta prova; clube actual, se já saiu. */ antes: string | null; agora: string | null }[];
  assistentes: { nome: string; clube: string; cores: [string, string]; pos: string; j: number | null; g: number; a: number; meu: boolean; /** Outros clubes por que jogou nesta prova; clube actual, se já saiu. */ antes: string | null; agora: string | null }[];
  historico: { epoca: string; campeao: string; vice: string; terceiro: string; marcador: string; final: string; fonte: string; coresCampeao: [string, string] | null; coresVice: [string, string] | null; grupo: string }[];
  /** Épocas anteriores ao início oficial da competição (à parte da lista). */
  historicoAntes: VistaCompeticoes['historico'];
  /** Lista de campeões com falhas: só se conhecem os vencedores das divisões do palmarés de 2026/27. */
  parcial: boolean;
  titulos: { clube: string; titulos: number; anteriores: number; vices: number; ultimo: string; noJogo: number; cores: [string, string] | null }[];
  inicio: number | null;
  /** Fases a eliminar das continentais (play-off, oitavos, …): uma entrada por fase, com as eliminatórias já sorteadas. */
  fases: { nome: string; eliminatorias: EliminatoriaV[] }[];
  /** Fase de liga das europeias: lugares directos aos oitavos e do play-off (para a legenda). */
  faseLiga: { directos: [number, number]; playoff: [number, number] } | null;
  premios: { id: string; nome: string; lista: { ano: number; jogador: string; clube: string; nota: string; fonte: string; cores: [string, string] | null }[] }[];
  /** Rankings da carreira (separador Rankings). */
  rankings?: import('./vistaRankings.ts').VistaRankings;
}

export interface EliminatoriaV {
  a: string; b: string; idA: string; idB: string; coresA: [string, string]; coresB: [string, string];
  /** Mãos por ordem: data e resultado visto do lado de A (vazio se por jogar). */
  jogos: { data: string; res: string; casaA: boolean }[];
  agregado: string; apurado: 'a' | 'b' | ''; meu: boolean;
  /** Decide-se num só jogo. */
  unico: boolean;
}

/** Nome da fase a eliminar pelo nº de eliminatórias da ronda. */
const NOME_RONDA_KO: Record<number, string> = { 1: 'Final', 2: 'Meias-finais', 4: 'Quartos-de-final', 8: 'Oitavos-de-final', 16: '16 avos-de-final' };
const nomeFaseKO = (sub: string, ronda: number, n: number) => (sub.endsWith('_pe') ? 'Play-off' : NOME_RONDA_KO[n] ?? `Ronda ${ronda}`);

export function vistaCompeticoes(w: World, c: number, t: Temporada | null, registos: Parameters<NonNullable<World['historico']>['competicao']>[1], sel?: string, dia = t ? t.base + t.semana * 7 : 0): VistaCompeticoes {
  const st = w.jogadores!;
  // Grupo de cada competição no selector: o país do pacote (ligas, taças e play-offs) ou "Continentais".
  const grupoDe = (id: string, tipo: string) => {
    if (tipo === 'continental' || id === 'UESC') return 'Continentais';
    const ligaSup = cfgSupertaca(id)?.liga;
    const p = w.pacotes.find((pk) => pk.manifest.piramide?.some((l) => id.startsWith(l)) || pk.manifest.tacas?.includes(id) || pk.ligas.some((li) => w.ligas[li].regras.id === id || w.ligas[li].regras.id === ligaSup));
    return p?.manifest.nome ?? 'Outras';
  };
  const comps = t ? t.comps.map((x) => ({ id: x.id, nome: x.nome, tipo: x.tipo, grupo: grupoDe(x.id, x.tipo), minha: t.jogos.some((j) => j.comp === x.id && (j.casa === c || j.fora === c)) || (x instanceof CompLiga && x.clubes.includes(c))
    || (x instanceof Taca && w.liga[c] >= 0 && x.regras.participantes.includes(w.ligas[w.liga[c]].regras.id)) || (x instanceof Supertaca && x.participantes.includes(c)) })) : [];
  const ligaMinha = w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.id : '', soTitulos = competicoesDosTitulos(w);
  const id = sel && (comps.some((x) => x.id === sel) || w.historico?.competicoes(registos).includes(sel) || soTitulos.some((x) => x.id === sel)) ? sel : ligaMinha;
  const comp = t?.comps.find((x) => x.id === id);
  let tabela: VistaCompeticoes['tabela'] = null;
  if (comp instanceof CompLiga) {
    const li = w.ligas.findIndex((l) => l.regras.id === id);
    const z = li >= 0 ? zonasLiga(w, li) : [];
    tabela = comp.classificacaoActual().map((x, i) => ({ pos: i + 1, id: w.clubes[x.clube].id, clube: w.clubes[x.clube].nome, cores: w.clubes[x.clube].cores, meu: x.clube === c, j: x.pj, v: x.v, e: x.e, d: x.d, gm: x.gm, gs: x.gs, pts: x.pts, zona: z[i] ?? '', jog: 0, nac: 0, idade: 0, folha: 0, proj: null }));
  }
  let faseLiga: VistaCompeticoes['faseLiga'] = null;
  if (comp instanceof FaseLigaUEFA) {
    const dir = comp.cfg.directos_oitavos as [number, number], po = comp.cfg.playoff as [number, number];
    faseLiga = { directos: dir, playoff: po };
    tabela = comp.classificacaoActual().map((x, i) => ({ pos: i + 1, id: w.clubes[x.clube].id, clube: w.clubes[x.clube].nome, cores: w.clubes[x.clube].cores, meu: x.clube === c, j: x.pj, v: x.v, e: x.e, d: x.d, gm: x.gm, gs: x.gs, pts: x.pts,
      zona: i + 1 >= dir[0] && i + 1 <= dir[1] ? 'oitavos' : i + 1 >= po[0] && i + 1 <= po[1] ? 'po_ko' : '', jog: 0, nac: 0, idade: 0, folha: 0, proj: null }));
  }
  // Plantel e projecção (24/12/2026): estatísticas do plantel principal (actuais) e a fotografia da projecção.
  let projecao: VistaCompeticoes['projecao'] = null;
  if (tabela && t) {
    const europa = comp instanceof FaseLigaUEFA, pj = w.projecoes?.[id];
    const feita = !!pj && pj.epoca === t.ano;
    const dt = europa ? PROJECAO.data_europa : PROJECAO.data_ligas;
    projecao = { data: dataPt(feita ? pj!.dia : Math.floor(Date.UTC(t.ano, dt.mes - 1, dt.dia) / 864e5)), feita, europa };
    const porClube = new Map(feita ? pj!.linhas.map((l) => [l.c, l]) : []);
    for (const r of tabela) {
      const k = w.clubes.findIndex((x) => x.id === r.id);
      Object.assign(r, plantelResumo(w, k, dia));
      const l = porClube.get(k);
      r.proj = l ? { pos: l.proj, rf: l.rf, ru: l.ru, rs: l.rs, nota: l.nota } : null;
    }
  }
  const res = (j: JogoR) => (j.r ? `${j.r.gc}–${j.r.gf}${j.r.pen ? ` (${j.r.pen[0]}–${j.r.pen[1]} g.p.)` : ''}` : '');
  const dataJ = (j: JogoR) => dataPt(j.diaAbs ?? (t ? t.base + j.semana * 7 + j.dia : 0));
  const jogos = t && comp && !(comp instanceof CompLiga) ? t.jogos.filter((j) => j.comp === id).slice(-60).reverse().map((j) => ({ ronda: `Ronda ${j.ronda}`, data: dataJ(j), casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, idCasa: w.clubes[j.casa].id, idFora: w.clubes[j.fora].id, coresCasa: w.clubes[j.casa].cores, coresFora: w.clubes[j.fora].cores, res: res(j), pub: j.r ? j.pub ?? null : null, meu: j.casa === c || j.fora === c })) : [];
  // Taças e supertaças (18/12/2026): eliminatórias por ronda, com o nome pela distância à final.
  const nomeTaca = (nR: number) => (r: number) => (r === nR ? 'Final' : r === nR - 1 ? 'Meias-finais' : r === nR - 2 ? 'Quartos-de-final' : r === nR - 3 ? 'Oitavos-de-final' : `${r}.ª eliminatória`);
  const nomeDaRonda = comp instanceof Taca || comp instanceof Supertaca ? nomeTaca(comp.nRondas)
    : comp instanceof MataMata ? (comp.tipo === 'playoff' ? nomeTaca(comp.nRondas) : (r: number) => (r === comp.nRondas ? (comp.tipo === 'barragem' ? 'Barragem' : 'Play-off de acesso') : `${r}.ª ronda`)) : null;
  const fases = !t || !comp ? [] : nomeDaRonda ? fasesEliminar(w, t, [id], c, dataJ, nomeDaRonda) : fasesEliminar(w, t, [`${id}_pe`, `${id}_ko`], c, dataJ);
  const jornadas = vistaJornadas(w, t, comp, c, dataPt, (sub, r, n) => (nomeDaRonda ? nomeDaRonda(r) : sub === id ? '' : nomeFaseKO(sub, r, n)));
  // Calendário do clube: jogados e os próximos já sorteados.
  const meus: JogoR[] = [];
  if (t) {
    for (const j of t.jogos) if (j.casa === c || j.fora === c) meus.push(j);
    for (let s = t.semana; s < t.semana + 40; s++) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) if ((j.casa === c || j.fora === c) && !j.r && !meus.includes(j)) meus.push(j);
  }
  const calendario = meus.map((j) => {
    const emCasa = j.casa === c;
    const gm = j.r ? (emCasa ? j.r.gc : j.r.gf) : 0, gs = j.r ? (emCasa ? j.r.gf : j.r.gc) : 0;
    return { dia: j.diaAbs ?? (t ? t.base + j.semana * 7 + j.dia : 0), data: dataJ(j), comp: t?.comps.find((x) => x.id === j.comp)?.nome ?? j.comp, casa: w.clubes[j.casa].nome, fora: w.clubes[j.fora].nome, idCasa: w.clubes[j.casa].id, idFora: w.clubes[j.fora].id, coresCasa: w.clubes[j.casa].cores, coresFora: w.clubes[j.fora].cores, res: res(j), pub: j.r ? j.pub ?? null : null, emCasa,
      resultado: !j.r ? '' : gm > gs ? 'V' : gm < gs ? 'D' : j.r.pen ? ((emCasa ? j.r.pen[0] > j.r.pen[1] : j.r.pen[1] > j.r.pen[0]) ? 'V' : 'D') : 'E' };
  }).sort((a, b) => a.dia - b.dia).map(({ dia: _d, ...x }) => x);
  // Estatísticas da competição seleccionada (22/12/2026: antes eram as da época toda, em todas as competições): golos e
  // assistências dos jogos desta prova (nas continentais, com o play-off e as eliminatórias).
  // 29/12/2026: com os jogos do jogador nesta prova; o clube é aquele por que os fez, e quem já saiu diz para onde.
  const daProva = t ? w.passagens?.daProva(id) ?? [] : [];
  const linha = (x: (typeof daProva)[number]) => {
    const k = x.clubes[x.clubes.length - 1], agora = st.clube[x.j];
    return { nome: st.nomes[x.j], clube: w.clubes[k].nome, cores: w.clubes[k].cores, pos: POSICOES[st.posNat[x.j]], j: x.jogos, g: x.golos, a: x.assist, meu: k === c,
      antes: x.clubes.length > 1 ? x.clubes.slice(0, -1).map((y) => w.clubes[y].nome).join(', ') : null, agora: agora === k ? null : agora >= 0 ? w.clubes[agora].nome : 'sem clube' };
  };
  const marcadores = daProva.filter((x) => x.golos > 0).sort((a, b) => b.golos - a.golos || a.jogos - b.jogos || b.assist - a.assist || a.j - b.j).slice(0, 20).map(linha);
  const assistentes = daProva.filter((x) => x.assist > 0).sort((a, b) => b.assist - a.assist || a.jogos - b.jogos || b.golos - a.golos || a.j - b.j).slice(0, 20).map(linha);
  const h = w.historico;
  // Logos no histórico: o nome guardado procura o clube do mundo com o mesmo nome (sem par, fica só o texto).
  const coresDe = coresHistorico(w);
  // Prompt 29: o campeão vem da mesma fonte do palmarés (títulos reais e do jogo); o histórico que já existia dá o resto.
  const campeoes = historicoDaCompeticao(w, id, registos, t), ini = INICIO_HISTORICO[id] ?? 0;
  const coresCl = (c: number | null, n: string) => (c !== null ? w.clubes[c].cores : coresDe(n));
  const historicoTodo = campeoes.map((l) => ({ coresCampeao: coresCl(l.clube, l.campeao), coresVice: coresDe(l.vice), epoca: l.epoca, campeao: l.campeao, vice: l.vice, terceiro: l.terceiro, marcador: l.melhorMarcador ? `${l.melhorMarcador}${l.clubeMarcador ? ` (${l.clubeMarcador})` : ''}${l.golos ? `, ${l.golos}` : ''}` : '', final: l.final, fonte: l.fonte, grupo: l.grupo, ano: l.ano }));
  const historico = historicoTodo.filter((l) => l.ano >= ini), historicoAntes = historicoTodo.filter((l) => l.ano < ini);
  const titulos = rankingTitulos(w, id, campeoes).map((x) => ({ clube: x.clube, titulos: x.titulos, anteriores: x.anteriores, vices: x.vices, ultimo: x.epocas[0] ?? '', noJogo: x.noJogo, cores: coresCl(x.idx, x.clube) }));
  const premios = h ? (Object.keys(PREMIOS_HISTORICO) as (keyof typeof PREMIOS_HISTORICO)[]).map((k) => ({ id: k, nome: PREMIOS_HISTORICO[k].nome, lista: h.premios(k).map((p) => ({ ano: p.ano, jogador: p.jogador, clube: p.clube, nota: p.nota, fonte: p.fonte, cores: coresDe(p.clube) })) })) : [];
  const comps2: VistaCompeticoes['comps'] = [...comps];
  for (const x of h?.competicoes(registos) ?? []) if (!comps2.some((y) => y.id === x)) comps2.push({ id: x, nome: cfgSupertaca(x)?.nome ?? x, tipo: 'historico', minha: false, grupo: 'Só histórico' });
  for (const x of soTitulos) if (!comps2.some((y) => y.id === x.id)) comps2.push({ id: x.id, nome: x.nome, tipo: 'historico', minha: false, grupo: 'Só histórico' });
  const clubesV = w.clubes.map((k, i) => ({ k, i })).filter(({ i }) => w.liga[i] >= 0).map(({ k, i }) => ({ id: k.id, nome: k.nome, cores: k.cores, liga: w.ligas[w.liga[i]].regras.nome, ligaId: w.ligas[w.liga[i]].regras.id, pais: w.pacotes.find((p) => p.ligas.includes(w.liga[i]))?.manifest.nome ?? '' }));
  const publico = comp instanceof CompLiga ? comp.clubes.map((k) => publicoClube(w, k, k === c)).filter((x): x is PublicoClube => !!x).sort((a, b) => (b.media ?? b.anterior ?? 0) - (a.media ?? a.anterior ?? 0) || b.titulares - a.titulares) : null;
  return { publico, comps: comps2, clubes: clubesV, sel: id, tipoSel: comp?.tipo ?? (cfgSupertaca(id) ? 'supertaca' : ''), tabela, jogos, calendario, jornadas, marcadores, assistentes, historico, historicoAntes, parcial: historicoParcial(w, id), titulos, inicio: INICIO_HISTORICO[id] ?? null, premios, fases, faseLiga, projecao };
}

/** Plantel principal de um clube: jogadores, nacionais (do país do clube), idade média e folha salarial anual. */
export function plantelResumo(w: World, c: number, dia: number): { jog: number; nac: number; idade: number; folha: number } {
  const st = w.jogadores;
  if (!st || c < 0) return { jog: 0, nac: 0, idade: 0, folha: 0 };
  const pl = w.plantel[c].filter((j) => st.clube[j] === c), pais = w.clubes[c].pais;
  const idade = pl.length ? pl.reduce((a, j) => a + st.idade(j, dia), 0) / pl.length : 0;
  return { jog: pl.length, nac: pl.filter((j) => st.paises[st.pais[j]] === pais).length, idade: Math.round(idade * 10) / 10, folha: Math.round(massaSalarial(w, c)) };
}

/** Eliminatórias das fases a eliminar de uma continental (ids `<id>_pe` e `<id>_ko`) ou das rondas de uma taça (`[id]`, com
 *  `nomeRonda`): jogadas e já sorteadas, agrupadas por ronda. */
function fasesEliminar(w: World, t: Temporada, sub: string[], c: number, dataJ: (j: JogoR) => string, nomeRonda?: (r: number) => string): VistaCompeticoes['fases'] {
  const todos = t.jogos.filter((j) => sub.includes(j.comp));
  for (let s = t.semana; s < t.semana + 40; s++) for (const cp of t.comps) for (const j of cp.jogosPrevistos?.(s) ?? []) if (sub.includes(j.comp) && !todos.includes(j)) todos.push(j);
  if (!todos.length) return [];
  const rondas = new Map<string, JogoR[][]>();
  for (const j of todos) {
    const k = `${j.comp}:${j.ronda}`;
    if (!rondas.has(k)) rondas.set(k, []);
    const l = rondas.get(k)!;
    const par = l.find((x) => (x[0].casa === j.fora && x[0].fora === j.casa) || (x[0].casa === j.casa && x[0].fora === j.fora));
    if (par) par.push(j); else l.push([j]);
  }
  const ordemRonda = (k: string) => (k.endsWith('_pe') || k.includes('_pe:') ? 0 : 100) + Number(k.split(':')[1]);
  const out: VistaCompeticoes['fases'] = [];
  for (const [k, ties] of [...rondas.entries()].sort(([a], [b]) => ordemRonda(a) - ordemRonda(b))) {
    const nome = nomeRonda ? nomeRonda(Number(k.split(':')[1])) : nomeFaseKO(k.split(':')[0], Number(k.split(':')[1]), ties.length);
    out.push({ nome, eliminatorias: ties.map((l) => {
      l.sort((x, y) => x.semana - y.semana || x.dia - y.dia);
      const A = l[0].casa, B = l[0].fora, cl = w.clubes;
      let ga = 0, gb = 0;
      const jogos = l.map((j) => {
        const casaA = j.casa === A;
        if (j.r) { ga += casaA ? j.r.gc : j.r.gf; gb += casaA ? j.r.gf : j.r.gc; }
        return { data: dataJ(j), casaA, res: j.r ? `${casaA ? j.r.gc : j.r.gf}–${casaA ? j.r.gf : j.r.gc}${j.r.pen ? ` (${casaA ? j.r.pen[0] : j.r.pen[1]}–${casaA ? j.r.pen[1] : j.r.pen[0]} g.p.)` : ''}` : '' };
      });
      const dec = l.find((j) => j.decisivo && j.r);
      const v = dec ? vencedor(dec) : -1;
      return { a: cl[A].nome, b: cl[B].nome, idA: cl[A].id, idB: cl[B].id, coresA: cl[A].cores, coresB: cl[B].cores, jogos, agregado: l.some((j) => j.r) && l.length > 1 ? `${ga}–${gb}` : '',
        apurado: v === A ? 'a' : v === B ? 'b' : '', unico: l.length === 1 && !!l[0].decisivo, meu: A === c || B === c };
    }) });
  }
  return out;
}

// ---------------------------------------------------------------- Escritório

export interface VistaEscritorio {
  nome: string; clube: string; cores: [string, string]; desde: string;
  carreira: Carreira | null;
  /** Palmarés do clube (28/12/2026): os títulos de antes e os ganhos na carreira. */
  palmares: VistaPalmares;
  filosofia: VistaFilosofiaClube | null;
  compras: { nome: string; de: string; valor: number; data: string }[]; vendas: { nome: string; para: string; valor: number; data: string }[];
  injeccoes: number;
  renovacoes: { id: string; nome: string; pos: string; idade: number; ovr: number; salario: number; fim: number; pedido: number; descontente: boolean; negociacao: number | null; valor: number }[];
  /** Histórico de transferências do clube por época (21/12/2026), da mais recente para a mais antiga. */
  historico: { epoca: string; linhas: LinhaHistTransf[] }[];
  /** Balanços de fim de época (24/12/2026): o fecho do ano económico a 10 de Junho, do mais recente para o mais antigo. */
  balancos: BalancoAnual[];
  /** O que a academia do clube gerou (jogadores formados no clube). */
  academia: { noPlantel: number; noPlantelIds: string[]; vendidos: number; receitas: number; emprestados: number };
}

export type TipoHistTransf = 'contratacao' | 'venda' | 'emp_chegada' | 'emp_saida';
export interface LinhaHistTransf { tipo: TipoHistTransf; id: string; nome: string; pos: string; idade: number; ovr: number; outro: string; /** Cores do outro clube (null: sem clube). */ cores: [string, string] | null; valor: number; data: string; academia: boolean }

/** Época (Julho–Junho) de um dia absoluto: 2026 para 1/7/2026 a 30/6/2027. */
function epocaDoDia(dia: number) { const d = new Date(dia * 864e5); return d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1; }

/** Histórico de transferências de um clube (contratações, vendas, empréstimos de e para), por época. Os acordos de
 *  pré-contrato não contam: conta a chegada do jogador, quando fica livre. */
export function historicoTransferencias(w: World, c: number, desde = -Infinity): VistaEscritorio['historico'] {
  const st = w.jogadores!, m = w.mercado!;
  const porEpoca = new Map<number, LinhaHistTransf[]>();
  for (const x of m.registo) {
    if (x.dia < desde || x.tipo === 'pre_contrato' || (x.de !== c && x.para !== c) || x.de === x.para) continue;
    const chega = x.para === c, emp = x.tipo === 'emprestimo';
    const tipo: TipoHistTransf = emp ? (chega ? 'emp_chegada' : 'emp_saida') : chega ? 'contratacao' : 'venda';
    const o = w.clubes[chega ? x.de : x.para], outro = o?.nome ?? 'Sem clube';
    const e = epocaDoDia(x.dia);
    const l = porEpoca.get(e) ?? [];
    l.push({ tipo, id: st.ids[x.jogador], nome: st.nomes[x.jogador], pos: POSICOES[st.posNat[x.jogador]], idade: x.idade, ovr: x.ovr, outro, cores: o?.cores ?? null, valor: x.fee, data: dataPt(x.dia), academia: daNossaAcademia(w, x.jogador) });
    porEpoca.set(e, l);
  }
  return [...porEpoca].sort((a, b) => b[0] - a[0]).map(([e, linhas]) => ({ epoca: rotuloEpoca({ grupo: 'ago_mai', epoca: e }), linhas }));
}

export function vistaEscritorio(w: World, c: number, dia: number, nome: string, carreira: Carreira | null, registos: Parameters<NonNullable<World['historico']>['competicao']>[1], t?: Temporada | null): VistaEscritorio {
  const st = w.jogadores!, m = w.mercado!, e = w.economia!;
  const inicio = carreira?.inicio ?? dia;
  const reg = m.registo.filter((x) => x.dia >= inicio);
  const compras = reg.filter((x) => x.para === c && x.tipo !== 'emprestimo').map((x) => ({ nome: st.nomes[x.jogador], de: x.de >= 0 ? w.clubes[x.de].nome : 'livre', valor: x.fee, data: dataPt(x.dia) })).sort((a, b) => b.valor - a.valor);
  const vendas = reg.filter((x) => x.de === c && x.tipo !== 'emprestimo').map((x) => ({ nome: st.nomes[x.jogador], para: x.para >= 0 ? w.clubes[x.para].nome : '', valor: x.fee, data: dataPt(x.dia) })).sort((a, b) => b.valor - a.valor);
  const renovacoes = m.plantel(c).filter((j) => st.fimContrato[j] > 0 && (st.fimContrato[j] - dia) / 365 <= RENOVACAO.anos_maximos && !m.contratos.emprestimo.has(j))
    .sort((a, b) => st.fimContrato[a] - st.fimContrato[b] || st.ovrNat(b) - st.ovrNat(a))
    .map((j) => ({ id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j), salario: st.salario[j], fim: anoDe(st.fimContrato[j]),
      pedido: Math.round(Math.min(Math.max(tectoSalario(w, c), st.salario[j]), Math.max(salarioPedido(w, j, m.salarioMercado(j, c, dia), dia), st.salario[j]) * (1 + m.contratos.descontentamento[j] / 200)) / 1000) * 1000,
      descontente: m.contratos.descontentamento[j] >= 40, negociacao: m.util?.activa(j)?.id ?? null, valor: valorMercado(w, j, dia, e.inflacao) }));
  // Academia (21/12/2026): os da nossa academia (os do selo) que estão no plantel principal, emprestados, e vendidos durante a carreira.
  const na = m.contratos.nossaAcademia;
  const formados = m.plantel(c).filter((j) => na.has(j));
  const vendAc = reg.filter((x) => x.de === c && x.tipo !== 'emprestimo' && x.tipo !== 'pre_contrato' && na.has(x.jogador));
  const academia = { noPlantel: formados.length, noPlantelIds: formados.map((j) => st.ids[j]),
    vendidos: vendAc.length, receitas: vendAc.reduce((t, x) => t + x.fee, 0), emprestados: [...m.contratos.emprestimo].filter(([j, em]) => em.dono === c && na.has(j)).length };
  return { nome, clube: w.clubes[c].nome, cores: w.clubes[c].cores, desde: dataPt(inicio), carreira, palmares: vistaPalmares(w, c, registos, t), filosofia: vistaFilosofiaClube(w, c, dia), compras, vendas, injeccoes: Math.round(e.clubes.injeccoes[c]), renovacoes, historico: historicoTransferencias(w, c, inicio), balancos: e.clubes.livroClube === c ? [...e.clubes.balancosEpoca].reverse() : [], academia };
}

export { rotuloEpoca };

// ---------------------------------------------------------------- Perfil de um membro do staff (15/12/2026)

/** Painel do perfil: texto e, se houver, uma tabela (linhas com `jogador` abrem a ficha). */
export interface PainelStaff { titulo: string; texto?: string; cab?: string[]; linhas?: { jogador?: string; cols: (string | number)[] }[] }
export interface VistaMembroStaff {
  m: MembroVista; pais: string; atributos: { nome: string; v: number; efeito: string }[]; paineis: PainelStaff[];
  /** 21/12/2026: perfil de alguém que não é do clube do utilizador (outro clube, livre ou selecção) e a proposta possível. */
  dono?: { nome: string; clube?: string; selecao?: boolean } | null;
  proposta?: PropostaPessoa;
  /** Prompt 30: OVR, POT, 22 atributos, personalidade, aptidão para outras funções e evolução. */
  ficha?: FichaStaffVista;
  /** Prompt 31: o que muda no clube se se contratar esta pessoa (e quem sairia). */
  muda?: { sai: string | null; areas: MudaArea[] };
  /** Quadro alargado do meu clube: pode passar a titular. */
  titular?: boolean;
  /** Director desportivo livre que se pode contratar. */
  ddLivre?: string;
  /** Treinador principal ou seleccionador: reputação, estilo e formações. */
  treinador?: { reputacao: number; estilo: string; formacoes: string[]; carreira: CarreiraTreinador };
  /** Treinador de fora: quem quer trazer. Treinador do clube: porque não se lhe pode pedir nomes agora (null: pode). */
  traz?: { id: string; nome: string; cargo: string; motivo: string }[];
  pedirEquipa?: string | null;
  /** O director desportivo do clube: o que tem para fazer e o que fez. */
  dd?: VistaTrabalhoDD;
}
export function vistaMembroStaff(w: World, c: number, id: string, dia: number, temporada?: Temporada | null): VistaMembroStaff {
  const e = w.economia!, sm = e.staff, st = w.jogadores!;
  if (id.startsWith('tr:')) return vistaPerfilTreinador(w, c, id.slice(3), dia, temporada);
  if (id.startsWith('dd:')) return vistaPerfilDD(w, c, id.slice(3), dia);
  const mb = (sm.porClube[c] ?? []).find((x) => x.id === id);
  if (!mb) return vistaStaffDeFora(w, c, id, dia);
  const vs = vistaStaff(w, c, dia);
  const m = vs.departamentos.flatMap((d) => d.membros).find((x) => x.id === id)!;
  const ef = EFEITOS_CARGOS[mb.cargo] ?? {};
  const atributos = Object.entries(mb.atributos).filter(([k]) => k !== 'estilo').map(([k, v]) => ({ nome: (ATRIBUTOS_STAFF as Record<string, string>)[k]?.split(' (')[0] ?? k, v: v as number, efeito: (ef as Record<string, string>)[k]?.replace(/ \(já existe[^)]*\)/, '') ?? '' }));
  const plantel = w.plantel[c].filter((j) => st.clube[j] === c);
  const linha = (j: number, esc: 'principal' | 'sub21' | 'sub18' = 'principal') => linhaJogador(w, j, dia, esc);
  const pct = (f: number) => `${f < 1 ? '−' : '+'}${Math.abs(Math.round((1 - f) * 100))}%`;
  const paineis: PainelStaff[] = [];
  const lesionados = () => {
    const l = plantel.filter((j) => st.indisponivelAte[j] > dia).sort((a, b) => st.indisponivelAte[a] - st.indisponivelAte[b]).map((j) => linha(j));
    paineis.push({ titulo: `Lesionados (${l.filter((x) => x.estado === 'lesionado').length})`, cab: ['Jogador', 'Pos.', 'Lesão', 'Previsão de regresso'],
      linhas: l.filter((x) => x.estado === 'lesionado').map((x) => ({ jogador: x.id, cols: [x.nome, x.pos, x.estadoTexto.replace(/ · [^·]*$/, '').replace(/^Lesão /, ''), textoRegresso(previsaoRegresso(w, x.j, dia))] })),
      ...(l.some((x) => x.estado === 'lesionado') ? {} : { texto: 'Ninguém lesionado.' }) });
  };
  const condicao = () => {
    const l = plantel.map((j) => linha(j)).sort((a, b) => a.condicao - b.condicao);
    paineis.push({ titulo: 'Condição física do plantel', cab: ['Jogador', 'Pos.', 'Condição', 'Estado'], linhas: l.map((x) => ({ jogador: x.id, cols: [x.nome, x.pos, `${x.condicao}%`, x.estadoTexto] })) });
  };
  const lista = (titulo: string, js: number[], esc: 'principal' | 'sub21' | 'sub18', texto?: string) => {
    const l = js.map((j) => linha(j, esc)).sort((a, b) => b.ovr - a.ovr);
    paineis.push({ titulo, ...(texto ? { texto } : {}), cab: ['Jogador', 'Pos.', 'Idade', 'OVR', 'Potencial'], linhas: l.map((x) => ({ jogador: x.id, cols: [x.nome, x.pos, x.idade, x.ovr, (x.potencial ?? potencialEstimadoStore(st, x.j)).join('–')] })) });
  };
  const ac = w.academia;
  switch (mb.cargo) {
    case 'fisioterapeuta':
      paineis.push({ titulo: 'Efeito no clube', texto: `Duração das lesões ${pct(sm.factorDiasLesao(c))} · previsão de regresso ${eArea(w, c, 'fisioterapia') >= 0.25 ? 'mais certa' : eArea(w, c, 'fisioterapia') <= -0.25 ? 'pouco certa' : 'normal'} (cada lesão também depende do centro de recuperação).` });
      lesionados(); condicao(); break;
    case 'preparador_fisico':
      paineis.push({ titulo: 'Efeito no clube', texto: `Recuperação diária dos jogadores ${pct(e.factorRecuperacao(c))} · risco de lesão ${pct(sm.factorTaxaLesao(c))} (com o cientista do desporto).` });
      condicao(); lesionados(); break;
    case 'treinador_gr':
      lista('Guarda-redes', plantel.filter((j) => POSICOES[st.posNat[j]] === 'GR'), 'principal', `Evolução dos guarda-redes ${pct(ritmoTreino(efeitosClube(w, c), true, false))} com este staff.`); break;
    case 'coach': {
      const area = mb.area ?? 'tactica';
      if (area === 'tactica') paineis.push({ titulo: 'Área: táctica', texto: `Correcções ao intervalo e evolução das decisões, da concentração e do trabalho de equipa: área ${eArea(w, c, 'tactico') >= 0.25 ? 'forte' : eArea(w, c, 'tactico') <= -0.25 ? 'fraca' : 'mediana'}.` });
      else lista(`Jogadores da área (${area})`, plantel.filter((j) => POS_AREA[area].includes(st.posNat[j])), 'principal', `Evolução dos jogadores de campo ${pct(ritmoTreino(efeitosClube(w, c), false, false))} com este staff.`);
      break;
    }
    case 'treinador_assistente': {
      const t = w.motor!.treinadores[c];
      paineis.push({ titulo: 'Apoio ao treinador principal', texto: `Atenua as fraquezas de ${t.nome}: nos atributos em que é melhor, o do principal sobe uma parte da diferença.`, cab: ['Atributo do principal', t.nome, 'Com o adjunto'],
        linhas: ATRIBUTOS_TREINADOR.map((a) => ({ cols: [NOME_ATRIBUTO_TREINADOR[a], t.atributos[a], r1(sm.atributoTreinador(c, t, a))] })) });
      break;
    }
    case 'treinador_sub21': if (ac) lista('Plantel Sub-21', ac.sub21[c] ?? [], 'sub21'); break;
    case 'treinador_sub18': if (ac) lista('Plantel Sub-18', ac.sub18[c] ?? [], 'sub18'); break;
    case 'chefe_juvenil': if (ac) { lista('Sub-21', ac.sub21[c] ?? [], 'sub21', `Coordenação da academia: ${r1(sm.coordenacaoAcademia(c))}/20.`); lista('Sub-18', ac.sub18[c] ?? [], 'sub18'); } break;
    case 'olheiro': case 'chefe_recrutamento': case 'olheiro_jovens': {
      const u = w.mercado?.util, sc = w.mercado?.scouting;
      if (u && sc) paineis.push({ titulo: `Shortlist (${u.shortlist.length})`, texto: `Cada jogador da shortlist ganha ${r1(u.ganhoDiarioShortlist())}% de conhecimento por dia.`, cab: ['Jogador', 'Pos.', 'Clube', 'Conhecimento'],
        linhas: u.shortlist.map((j) => ({ jogador: st.ids[j], cols: [st.nomes[j], POSICOES[st.posNat[j]], st.clube[j] >= 0 ? w.clubes[st.clube[j]].nome : 'Livre', `${Math.round(sc.nivel(c, j, dia))}%`] })) });
      break;
    }
    case 'diretor_financeiro':
      paineis.push({ titulo: 'Finanças do clube', texto: `Caixa ${Math.round(e.clubes.paraPagar(c) / 1e5) / 10} M€ · receita prevista ${Math.round(e.clubes.receitaPrevista[c] / 1e5) / 10} M€/época${mb.contactosTipo ? ` · contactos fortes: ${mb.contactosTipo}` : ''}. Ajuda nas renegociações de dívida e nas projecções (Finanças).` });
      break;
    case 'diretor_comercial':
      paineis.push({ titulo: 'Receitas comerciais', texto: `Receita prevista do clube ${Math.round(e.clubes.receitaPrevista[c] / 1e5) / 10} M€/época. A negociação pesa nos patrocínios; o marketing no merchandising, na bilheteira e nos adeptos.` });
      break;
  }
  return { m, pais: mb.pais ?? w.clubes[c].pais, atributos, paineis, ficha: fichaStaffVista(w, c, mb.id, c) };
}

/** Perfil de um membro do staff de outro clube ou livre (21/12/2026): atributos, nacionalidade e a proposta possível. */
function vistaStaffDeFora(w: World, c: number, id: string, dia: number): VistaMembroStaff {
  const { mb, o, quadro } = acharStaffFora(w, id), cargo = quadro >= 0 ? nomeFuncao(w.quadro.funcao[quadro]) : NOME_CARGO[mb.cargo] ?? mb.cargo;
  const m: MembroVista = {
    foto: fotoPessoa('staff', mb.id, mb.exJogador) ?? fotoPorNome(mb.nome, mb.origem), rosto: rostoPessoa(w, mb.id, mb.pais, mb.idade, o, mb.exJogador),
    id: mb.id, cargo, cargoId: mb.cargo, nome: mb.nome, idade: mb.idade, val: valoresStaff(w, olharDe(w, c), mb.id, o),
    atributos: [], salario: Math.round(mb.salario), fim: o >= 0 ? anoDe(mb.contratoFim) : 0,
    extra: mb.area ? `Área: ${mb.area}` : quadro >= 0 ? 'Quadro alargado' : '', filosofia: vistaFilosofia(w, o >= 0 ? o : c, mb.estilo?.estilo, mb.estilo?.esquema), indemnizacao: 0,
  };
  const dono = o >= 0 ? { nome: w.clubes[o].nome, clube: w.clubes[o].id } : { nome: 'Sem clube' };
  return { m, pais: mb.pais || (o >= 0 ? w.clubes[o].pais : '—'), atributos: [], paineis: [], dono, ficha: fichaStaffVista(w, c, mb.id, o),
    ...(o === c ? { titular: !!CARGOS_DO_GRUPO[w.fichas.nomeGrupo(w.fichas.linha(mb.id))] } : { proposta: propostaStaff(w, c, mb.id),
      muda: mudaSeContratar(w, c, mb.id, mb.cargo, Math.max(1, w.economia!.staff.vagas(c, mb.cargo))) }) };
}

/** O que o director poupa (ou custa) nas conversas do clube. */
function efeitoNegociacao(e: number): string {
  const p = (x: number) => `${String(Math.abs(Math.round(x * 1000) / 10)).replace('.', ',')}%`, N = NEGOCIACAO_STAFF;
  if (Math.abs(e) < 0.05) return 'Negoceia como a média: não encarece nem embaratece os negócios.';
  return e > 0 ? `Compras ${p(N.preco * e)} mais barato, vendes ${p(N.preco * e)} mais caro e os salários pedidos descem ${p(N.salario * e)}.${e >= N.rondas_a_partir ? ' Consegue mais uma ronda de conversa.' : ''}`
    : `Compras ${p(N.preco * e)} mais caro, vendes ${p(N.preco * e)} mais barato e os salários pedidos sobem ${p(N.salario * e)}. O nosso interesse sabe-se cedo mais vezes.`;
}

function vistaTrabalhoDD(w: World, c: number, dia: number): VistaTrabalhoDD {
  const st = w.jogadores!, dr = w.economia!.direccao, linha = (j: number) => ({ id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j) });
  return { autonomia: { ...dr.autonomia }, feito: dr.feito.map((f) => ({ data: dataPt(f.dia), texto: f.texto })), staff: staffFraco(w, c),
    renovar: porRenovar(w, c, dia).map((x) => ({ ...linha(x.j), fim: anoDe(st.fimContrato[x.j]), salario: Math.round(st.salario[x.j]), pede: x.pede, tecto: Math.round((x.pede * DIRECTOR.tecto.salario) / 1e3) * 1e3 })),
    colocar: porColocar(w, c, dia).map((x) => ({ ...linha(x.j), motivo: x.motivo, listado: x.listado })) };
}

/** Perfil de um director desportivo (Prompt 30). */
function vistaPerfilDD(w: World, c: number, id: string, dia: number): VistaMembroStaff {
  const dr = w.economia!.direccao, o = dr.dds.findIndex((d) => d?.id === id), d = o >= 0 ? dr.dds[o]! : dr.livres.find((x) => x.id === id);
  if (!d) throw new Error('Esse director desportivo já não existe.');
  const m: MembroVista = { rosto: rostoPessoa(w, `dd:${d.nome}`, o >= 0 ? w.clubes[o].pais : d.pais, d.idade, o), id: `dd:${d.id}`, cargo: 'Director desportivo', cargoId: 'dd', nome: d.nome, idade: d.idade, val: valoresStaff(w, olharDe(w, c), d.id, o),
    atributos: [], salario: 0, fim: 0, extra: `Reputação ${Math.round(d.reputacao)}`, indemnizacao: 0 };
  const meu = o === c && !!w.mercado?.util;
  return { m, pais: d.pais, paineis: [], ficha: fichaStaffVista(w, c, d.id, o),
    atributos: meu ? [{ nome: 'Negociação', v: d.atributos.negociacao, efeito: efeitoNegociacao(eNegociacao(w, c)) },
      { nome: 'Avaliar staff', v: w.fichas.a(w.fichas.linha(d.id), 'avaliar_staff'), efeito: 'Quanto mais alto, mais certos são os números que vês de quem podes contratar para o staff.' }] : [],
    // No teu clube não é «de fora»: tem acções próprias.
    ...(meu ? { dd: vistaTrabalhoDD(w, c, dia) } : { dono: o >= 0 ? { nome: w.clubes[o].nome, clube: w.clubes[o].id } : { nome: 'Sem clube' } }),
    ...(o < 0 && d.reputacao <= w.reputacao[c] + DD_ACEITA ? { ddLivre: d.id, muda: mudaSeContratar(w, c, d.id, 'dd') } : {}) };
}

/** Procura um treinador principal ou seleccionador pelo id (clube, livres ou selecções). */
export function acharTreinador(w: World, id: string): { t: Treinador; clube: number; selecao: string | null } | null {
  const ts = w.motor!.treinadores;
  for (let k = 0; k < ts.length; k++) if (ts[k]?.id === id) return { t: ts[k], clube: k, selecao: null };
  const l = w.economia!.mercadoT.livres.find((x) => x.id === id);
  if (l) return { t: l, clube: -1, selecao: null };
  for (const [s, t] of w.selecoes?.treinadores ?? []) if (t.id === id) return { t, clube: -1, selecao: s };
  return null;
}

/** Proposta a um treinador principal (de outro clube, livre ou seleccionador) para substituir o do utilizador. */
export function propostaTreinador(w: World, c: number, id: string): PropostaPessoa {
  const a = acharTreinador(w, id);
  if (!a) throw new Error('Esse treinador já não está disponível.');
  const mt = w.economia!.mercadoT, actual = w.motor!.treinadores[c];
  const custo = Math.round(comTecto(a.selecao ? (a.t.salario ?? 0) * SELECCIONADORES.indemnizacao_anos : a.clube >= 0 ? a.t.clausula ?? 0 : 0));
  const aceita = Math.round(mt.probAceitar(a.t, c) * 100);
  const impedimento = a.clube === c ? 'Já é o teu treinador.' : aceita < 50 ? `${a.t.nome} não aceita vir para o clube.` : w.economia!.clubes.paraPagar(c) < custo ? semCaixa(w.economia!, c, 'Não há caixa para a indemnização.') : null;
  return { tipo: 'treinador', custo, salario: Math.round(mt.salario(a.t, c)), aceita, impedimento, substitui: actual?.nome };
}

/** Perfil de um treinador principal ou seleccionador (21/12/2026). */
function vistaPerfilTreinador(w: World, c: number, id: string, dia: number, temporada?: Temporada | null): VistaMembroStaff {
  const a = acharTreinador(w, id);
  if (!a) throw new Error('Esse treinador já não existe.');
  const t = a.t, sel = a.selecao ? w.selecoes!.nomes.get(a.selecao) ?? a.selecao : null;
  const m: MembroVista = {
    foto: fotoPessoa('treinador', t.id, t.exJogador) ?? fotoPorNome(t.nome, t.origem), rosto: rostoPessoa(w, t.id, t.pais, t.idade, a.clube, t.exJogador),
    id: `tr:${t.id}`, cargo: sel ? `Seleccionador · ${sel}` : 'Treinador principal', cargoId: 'treinador', nome: t.nome, idade: t.idade ?? 50, val: valoresStaff(w, olharDe(w, c), t.id, a.clube, t.reputacao),
    atributos: [], salario: Math.round(t.salario ?? 0), fim: a.clube >= 0 || sel ? anoDe(t.contratoFim ?? dia) : 0, extra: '', filosofia: vistaFilosofia(w, a.clube >= 0 ? a.clube : sel ? -1 : c, t.perfil, t.formacoes[0]), indemnizacao: 0,
  };
  const nomeClube = (k: number) => w.clubes[k]?.nome ?? '—';
  return {
    m, pais: t.pais, atributos: [], paineis: [], ficha: fichaStaffVista(w, c, t.id, a.clube, t.reputacao),
    dono: a.clube >= 0 ? { nome: nomeClube(a.clube), clube: w.clubes[a.clube].id } : sel ? { nome: sel, selecao: true } : { nome: 'Sem clube' },
    ...(a.clube === c ? { pedirEquipa: impedimentoPedir(w, c, dia) } : { proposta: propostaTreinador(w, c, t.id), muda: mudaSeContratar(w, c, t.id, 'principal'),
      traz: equipaDoTreinador(w, c, t).map((x) => ({ id: x.membro, nome: x.nome, cargo: NOME_CARGO[x.cargo], motivo: x.motivo })) }),
    treinador: { reputacao: Math.round(t.reputacao ?? 50), estilo: ESTILO_POR_ID[t.perfil as IdEstilo]?.nome ?? t.perfil, formacoes: t.formacoes,
      carreira: vistaCarreiraTreinador(w, t, temporada) },
  };
}

/** Nome guardado no histórico → cores (e logo) do clube do mundo. 22/12/2026: «Barcelona» ligava ao Barcelona SC do
 *  Equador e «Milan» a nada; agora junta o nome exacto, as equivalências e os nomes que o contêm como palavras
 *  («FC Barcelona», «AC Milan») e fica com o de maior reputação. */
export function coresHistorico(w: World): (n: string) => [string, string] | null {
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const palavras = w.clubes.map((k) => ` ${norm(k.nome)} `);
  const cache = new Map<string, [string, string] | null>();
  const coresDe = (n: string): [string, string] | null => {
    if (!n) return null;
    if (cache.has(n)) return cache.get(n)!;
    // «Benfica / Bayern de Munique» (mudou de clube na época): o logo do primeiro.
    if (n.includes(' / ')) { const r = coresDe(n.split(' / ')[0]); cache.set(n, r); return r; }
    const canon = Object.entries(NOMES_EQUIVALENTES).find(([k, v]) => k === n || v.includes(n));
    const nomes = new Set([n, ...(canon ? [canon[0], ...canon[1]] : [])].map(norm).filter(Boolean));
    let melhor = -1, exacto = false;
    for (let c = 0; c < w.clubes.length; c++) {
      let e = false, ok = false;
      for (const q of nomes) { if (palavras[c] === ` ${q} `) { e = ok = true; break; } if (palavras[c].includes(` ${q} `)) ok = true; }
      if (!ok) continue;
      if (melhor < 0 || w.reputacao[c] > w.reputacao[melhor] || (e && !exacto && w.reputacao[c] >= w.reputacao[melhor])) { melhor = c; exacto = e; }
    }
    const r = melhor >= 0 ? w.clubes[melhor].cores : null;
    cache.set(n, r);
    return r;
  };
  return coresDe;
}
