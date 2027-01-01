// Vistas da Parte A3 (Mercado, Scouting, Academia e Recrutamento): leituras do mundo para a interface, com o nevoeiro de
// informação do clube do utilizador (intervalos que estreitam com o conhecimento). Nada aqui muda o estado do motor.
import { chefeJuvenil, vistaAbordagem, type VistaAbordagem } from '../academia/chefeJuvenil.ts';
import { tectoSugerido } from '../direccao/trabalho.ts';
import { vistaAnuncios } from './vistaListados.ts';
import { NOME_FOCO } from '../config/focoMercado.ts';
import { olharDe, valoresStaff, type ValoresStaff } from './vistaFichaStaff.ts';
import { NOME_PERFIL, NOME_HORIZONTE } from '../scouting/planoRecrutamento.ts';
import { restricoesMercado } from '../club/proibicao.ts';
import { elegivel } from '../mercado/politicaClube.ts';
import { rostoDeJogador } from './rostosPack.ts';
import { tectoSalario, fimEmprestimo, fimRenovacao } from '../economia/contratos.ts';
import type { World } from '../engine/world.ts';
import { NXGN } from '../config/nxgn.ts';
import { grupoPos } from '../mercado/valor.ts';
import { nomeReal } from '../config/nomesReais.ts';
import { POSICOES, type Posicao } from '../config/papeis.ts';
import { NEG_CLUBE, NEG_JOGADOR, NEG_EMPRESTIMO } from '../config/negociacaoUtilizador.ts';
import { PAISES_SCOUT, PERFIS_PAIS, MISSOES, QUALIDADES } from '../config/scoutingJovem.ts';
import { CFG36 } from '../academia/olheirosJovens.ts';
import { SCOUTS } from '../config/scouting.ts';
import { ESCALOES, LIMITES_JUVENIS } from '../config/academia.ts';
import { valorMercado, precoPedido } from '../mercado/valor.ts';
import { salarioPedido } from '../mercado/decisaoJogador.ts';
import { termosEmprestimoTexto, type NegUtilizador, type EventoMercado } from '../mercado/mercadoUtilizador.ts';
import type { Negocio } from '../mercado/mercado.ts';
import { partilhaVenda, type PartilhaVista } from './partilhaVenda.ts';
import { linhaJogador, type LinhaJogador } from './vistas.ts';
import { generatePlayerFace } from '../players/faceGenerator.ts';
import { dadosMotionNeg, type DadosMotionNeg } from './motionNeg.ts';

const DIA_MS = 864e5;
const dataPt = (dia: number) => { const d = new Date(dia * DIA_MS); return `${d.getUTCDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const r1 = (x: number) => Math.round(x * 10) / 10;
const LIMITE_LISTA = 150;

/** Linha de um jogador de outro clube, visto pelo clube do utilizador. */
export interface LinhaMercado {
  id: string; nome: string; pos: string; idade: number; pais: string;
  clube: string; cores: [string, string]; liga: string;
  conh: number; ovr: [number, number]; pot: [number, number]; valor: number;
  preco?: number; salario?: number; semanasLivre?: number; emprestimoSalario?: number; clausula?: number; listado?: boolean; shortlist: boolean; negociacao: number | null;
  /** Época (todas as competições), na ficha de um clube (24/12/2026). */
  jogos?: number; golos?: number; assist?: number;
}

export function linhaMercado(w: World, c: number, j: number, dia: number): LinhaMercado {
  const st = w.jogadores!, m = w.mercado!, sc = m.scouting;
  const d = st.clube[j];
  const o = sc.estimarOVR(c, j, dia), p = sc.estimarPotencial(c, j, dia);
  const n = m.util?.activa(j);
  return {
    id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), pais: st.paises[st.pais[j]] ?? '',
    clube: d >= 0 ? w.clubes[d].nome : 'Livre', cores: d >= 0 ? w.clubes[d].cores : ['#555', '#ddd'], liga: d >= 0 && w.liga[d] >= 0 ? w.ligas[w.liga[d]].regras.nome : '',
    conh: o.conhecimento, ovr: [o.min, o.max], pot: [p.min, p.max], valor: valorMercado(w, j, dia, w.economia!.inflacao),
    clausula: m.contratos.clausula[j] > 0 ? m.contratos.clausula[j] : undefined, listado: m.contratos.listado[j] > 0,
    shortlist: !!m.util?.shortlist.includes(j), negociacao: n ? n.id : null,
  };
}

export interface OfertaRecebida { negocio: number; jogador: string; nome: string; pos: string; comprador: string; cores: [string, string]; tipo: string; oferta: number; valor: number; aguarda: boolean; estado: string; rondas: string[];
  /** Outros clubes com % desta venda (ou da opção de compra, num empréstimo). */
  partilha?: PartilhaVista;
  /** % de futura venda (pontos): a que esta oferta já inclui (ou a da opção de compra) e as que podemos pedir ([0] = já não a podemos ter). */
  vendaFutura: number; opcoesVenda: number[];
  /** O jogador quer sair e pressiona para ser vendido (19/12/2026). */
  pressao?: boolean;
  /** Pedido de empréstimo (17/12/2026): termos pedidos e durações possíveis com o contrato do jogador. */
  emprestimo?: { salario: number; opcao: number; obrigacao: boolean; meses: number | null; texto: string; duracoes: number[] } }
export interface ResumoNeg { id: number; tipo: string; jogador: string; nome: string; clube: string; fase: string; texto: string; ronda: number; tensao: number }

export interface VistaMercado {
  janela: { aberta: boolean; dias: number; nome: string };
  orcamento: { transferencias: number; salarialLivre: number; caixa: number };
  listados: LinhaMercado[]; emprestimos: LinhaMercado[]; livres: LinhaMercado[]; shortlist: LinhaMercado[];
  conhecidos: LinhaMercado[];
  recebidas: OfertaRecebida[]; feitas: ResumoNeg[];
  /** Eventos do mercado (Prompt 6, Bloco D): ofertas e recompras à espera de decisão, e avisos (uma frase cada). */
  eventos: EventoMercado[];
  meus: { id: string; nome: string; pos: string; ovr: number; valor: number; listado: boolean; emprestar: boolean; emprestado: boolean; vendivelEm?: string; partilha?: PartilhaVista }[];
  /** Prompt 35: os que estão no mercado (condições e interessados) e os emprestados que se podem chamar em Janeiro. */
  noMercado: ReturnType<typeof vistaAnuncios>;
  ligas: string[];
  /** Proibição de contratar e restrição do fair play (18/12/2026). */
  restricoes: string[];
}

/** Próxima mudança de estado da janela do clube (dias) e o nome da janela. */
function janela(w: World, c: number, dia: number) {
  const m = w.mercado!;
  const aberta = m.janelaAberta(c, dia);
  let d = dia;
  while (m.janelaAberta(c, d + 1) === aberta && d - dia < 400) d++;
  const mesAlvo = new Date((d + 1) * DIA_MS).getUTCMonth();
  const inverno = aberta ? new Date(dia * DIA_MS).getUTCMonth() <= 1 || new Date(dia * DIA_MS).getUTCMonth() === 11 : mesAlvo <= 1 || mesAlvo === 11;
  return { aberta, dias: d + 1 - dia, nome: inverno ? 'de Inverno' : 'de Verão' };
}

export function vistaMercado(w: World, c: number, dia: number): VistaMercado {
  const st = w.jogadores!, m = w.mercado!, e = w.economia!, sc = m.scouting, u = m.util;
  const ordenar = (a: LinhaMercado, b: LinhaMercado) => b.ovr[0] + b.ovr[1] - a.ovr[0] - a.ovr[1];
  // Política de origem do clube (config/politicaClube.ts): só aparecem os que ele pode contratar.
  const fora = (j: number) => st.clube[j] !== c && elegivel(w, c, j);
  const listados = m.todosListados().filter((j) => fora(j) && st.clube[j] >= 0).map((j) => {
    const l = linhaMercado(w, c, j, dia);
    l.preco = precoPedido(w, m, j, c, dia, 1).preco;
    return l;
  }).sort(ordenar).slice(0, LIMITE_LISTA);
  const emprestimos = m.todosEmprestaveis(dia).filter((j) => fora(j)).map((j) => {
    const l = linhaMercado(w, c, j, dia);
    const d = st.clube[j];
    const top = m.plantel(d).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11);
    l.emprestimoSalario = Math.min(1, NEG_EMPRESTIMO.salario_base + (top.includes(j) ? NEG_EMPRESTIMO.salario_titular : 0));
    return l;
  }).sort(ordenar).slice(0, LIMITE_LISTA);
  const livres = m.todosLivres().filter(fora).map((j) => {
    const l = linhaMercado(w, c, j, dia);
    l.salario = u ? u.pedidoLivre(j, dia) : Math.round(Math.min(tectoSalario(w, c), salarioPedido(w, j, m.salarioMercado(j, c, dia), dia)) / 1000) * 1000;
    l.semanasLivre = Math.max(0, Math.floor((dia - m.contratos.livreDesde[j]) / 7));
    return l;
  }).sort(ordenar).slice(0, LIMITE_LISTA);
  const shortlist = (u?.shortlist ?? []).map((j) => linhaMercado(w, c, j, dia));
  const conhecidos = sc.conhecidos(c).filter((j) => fora(j) && st.clube[j] >= 0 && sc.nivel(c, j, dia) >= 25).map((j) => linhaMercado(w, c, j, dia)).sort(ordenar).slice(0, 250);
  // Num empréstimo só se mostram as que o clube aceita: lá, um termo a mais faz cair o negócio.
  const opcoesVenda = (n: Negocio) => { const max = n.aguardaUtilizador && u ? u.maxVendaFutura(n.jogador, n.comprador, n.dia) : 0; return !max ? [0] : n.tipo === 'emprestimo' ? NEG_CLUBE.venda_futura_opcoes.filter((x) => x <= max) : NEG_CLUBE.venda_futura_opcoes; };
  const recebidas: OfertaRecebida[] = m.negocios.filter((n) => n.vendedor === c && n.estado !== 'concluido' && n.estado !== 'falhou').map((n) => ({
    negocio: n.id, jogador: st.ids[n.jogador], nome: st.nomes[n.jogador], pos: POSICOES[st.posNat[n.jogador]], comprador: w.clubes[n.comprador].nome, cores: w.clubes[n.comprador].cores,
    tipo: n.tipo, oferta: n.oferta, valor: valorMercado(w, n.jogador, dia, e.inflacao), aguarda: !!n.aguardaUtilizador, vendaFutura: n.emprestimo?.vendaFutura ?? Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0)), opcoesVenda: opcoesVenda(n), ...(n.pressao ? { pressao: true } : {}),
    estado: n.aguardaUtilizador ? 'à espera da tua resposta' : n.estado === 'oferta' ? 'oferta' : n.estado === 'termos' ? 'termos com o jogador' : n.estado === 'exames' ? 'exames médicos' : 'registo',
    ...((p) => (p ? { partilha: p } : {}))(n.tipo === 'emprestimo' && !n.emprestimo?.opcao ? null : partilhaVenda(w, n.jogador, c, n.comprador)),
    rondas: n.rondas.slice(-4).map((r) => `${dataPt(r.dia)} · ${r.texto}`),
    ...(n.tipo === 'emprestimo' ? { emprestimo: { salario: n.emprestimo?.salario ?? 1, opcao: n.emprestimo?.opcao ?? 0, obrigacao: !!n.emprestimo?.obrigacao, meses: n.emprestimo?.meses ?? null, texto: termosEmprestimoTexto(n.emprestimo),
      duracoes: NEG_EMPRESTIMO.duracoes.filter((ms) => st.fimContrato[n.jogador] >= fimEmprestimo(w, n.comprador, n.dia, ms)) } } : {}),
  }));
  // Concluídos recentes com jogadores do utilizador (vendas e saídas).
  for (const n of m.concluidos.slice(-200)) if (n.vendedor === c && dia - n.dia <= 60) recebidas.push({
    negocio: n.id, jogador: st.ids[n.jogador], nome: st.nomes[n.jogador], pos: POSICOES[st.posNat[n.jogador]], comprador: w.clubes[n.comprador].nome, cores: w.clubes[n.comprador].cores,
    tipo: n.tipo, oferta: n.oferta, valor: 0, aguarda: false, vendaFutura: Math.round(100 * (n.direitosPlano?.vendaFutura ?? 0)), opcoesVenda: [0], estado: n.estado === 'concluido' ? 'concluído' : `falhou: ${n.motivo ?? ''}`, rondas: n.rondas.slice(-2).map((r) => `${dataPt(r.dia)} · ${r.texto}`),
  });
  const FASE: Record<string, string> = { clube: 'a negociar com o clube', jogador: 'a negociar com o jogador', registo: 'exames e registo', concluida: 'concluída', rompeu: 'o clube rompeu', rompeu_jogador: 'o jogador recusou', desistiu: 'terminaste', falhou: 'falhou' };
  const feitas: ResumoNeg[] = (u?.negs ?? []).slice().reverse().slice(0, 30).map((n) => ({
    id: n.id, tipo: n.tipo, jogador: st.ids[n.jogador], nome: st.nomes[n.jogador], clube: n.vendedor >= 0 ? w.clubes[n.vendedor].nome : 'livre', fase: n.fase, texto: FASE[n.fase], ronda: n.ronda, tensao: n.tensao,
  }));
  const meus = m.plantel(c).map((j) => ({ id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], ovr: st.ovrNat(j), valor: valorMercado(w, j, dia, e.inflacao), listado: m.contratos.listado[j] > 0, emprestar: !!u?.paraEmprestar.includes(j), emprestado: m.contratos.emprestimo.has(j), ...((p) => (p ? { partilha: p } : {}))(partilhaVenda(w, j, c)), ...(m.vendivelEm(j) > dia ? { vendivelEm: new Date(m.vendivelEm(j) * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC' }) } : {}) }))
    .sort((a, b) => b.ovr - a.ovr);
  const ligas = [...new Set([...listados, ...emprestimos, ...conhecidos].map((x) => x.liga).filter(Boolean))].sort();
  return {
    janela: janela(w, c, dia),
    orcamento: { transferencias: Math.round(e.clubes.orcTransferencias[c]), salarialLivre: Math.round(e.clubes.orcSalarios[c] - e.clubes.folha[c]), caixa: Math.round(e.clubes.paraPagar(c)) },
    listados, emprestimos, livres, shortlist, conhecidos, recebidas, feitas, meus, noMercado: vistaAnuncios(w, dia), ligas, eventos: u?.eventos(dia) ?? [], restricoes: restricoesMercado(w, c),
  };
}

/** Uma negociação aberta, com tudo o que o ecrã precisa (incluindo os dados para avaliar a proposta antes de a enviar). */
export interface VistaNegociacao {
  neg: Omit<NegUtilizador, 'jogador' | 'vendedor'> & { jogador: string };
  jogador: LinhaMercado & { rosto: string; salarioActual: number };
  vendedor: string; coresVendedor: [string, string];
  orcamento: { transferencias: number; salarialLivre: number };
  trocas: { id: string; nome: string; pos: string; valor: number }[];
  /** Contra-propostas do clube (18/12/2026): exigências actuais (o jogador pedido na troca já com nome e valor) e os
   *  jogadores que o clube recusou na troca. */
  exigeClube: { vendaFutura: number; vista: number; troca: { id: string; nome: string; valor: number } | null } | null;
  recusadas: string[];
  parcelas: { id: string; nome: string; n: number; vista: number }[]; vendaFutura: number[];
  papeis: readonly string[]; anos: number[]; bonusTipos: readonly string[]; bonusModos: readonly string[]; bonusN: number[];
  /** Empréstimo (17/12/2026): exigido para 12 meses (+porAnoExtra por ano a mais), mínimos da opção e da obrigação, durações
   *  possíveis com o contrato do jogador. */
  emprestimo: { exigido: number; porAnoExtra: number; opcaoMinima: number; obrigacaoMinima: number; opcoes: number[]; duracoes: number[] } | null;
  posicao: string;
  /** Renovação (27/12/2026): ano em que o contrato acaba com +1, +2… anos (somados ao contrato actual). */
  fimRenovacao: number[] | null;
  /** O director desportivo pode negociar pelo presidente: tectos que sugere (null: sem director, ou empréstimo). */
  director: { nome: string; preco: number; salario: number } | null;
  /** Prompt 18, Bloco 4: dados reais para os motion graphics. */
  motion: DadosMotionNeg;
}

export function vistaNegociacao(w: World, c: number, id: number, dia: number): VistaNegociacao {
  const st = w.jogadores!, m = w.mercado!, e = w.economia!;
  const n = m.util?.negs.find((x) => x.id === id);
  if (!n) throw new Error('Negociação inexistente.');
  const j = n.jogador, d = n.vendedor;
  const lm = linhaMercado(w, c, j, dia);
  const cores = d >= 0 ? w.clubes[d].cores : (['#555', '#ddd'] as [string, string]);
  const valor = valorMercado(w, j, dia, e.inflacao);
  const top = d >= 0 ? m.plantel(d).sort((a, b) => st.ovrNat(b) - st.ovrNat(a)).slice(0, 11) : [];
  return {
    neg: { ...n, jogador: st.ids[j], historico: n.historico.map((h) => ({ ...h })), exige: null, recusadas: [], pede: n.pede ? { ...n.pede, exige: n.pede.exige ? structuredClone(n.pede.exige) : undefined } : null },
    jogador: { ...lm, rosto: generatePlayerFace({ id: st.ids[j], nome: st.nomes[j], nacionalidade: w.academia?.juventude.paisRosto(j) ?? lm.pais, idade: lm.idade, posicao: lm.pos, clubeId: d >= 0 ? w.clubes[d].id : '' }, { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, ...rostoDeJogador(w, j) }), salarioActual: st.salario[j] },
    vendedor: d >= 0 ? w.clubes[d].nome : 'Jogador livre', coresVendedor: cores,
    director: ((dd) => (dd && n.tipo !== 'emprestimo' && (n.fase === 'clube' || n.fase === 'jogador') ? { nome: dd.nome, ...tectoSugerido(w, c, n, dia) } : null))(e.direccao.dd(c)),
    orcamento: { transferencias: Math.round(e.clubes.orcTransferencias[c]), salarialLivre: Math.round(e.clubes.orcSalarios[c] - e.clubes.folha[c]) },
    trocas: (m.util?.trocaveis() ?? []).filter((x) => !(n.recusadas ?? []).includes(x)).map((x) => ({ id: st.ids[x], nome: st.nomes[x], pos: POSICOES[st.posNat[x]], valor: valorMercado(w, x, dia, e.inflacao) })).sort((a, b) => b.valor - a.valor),
    exigeClube: n.exige ? { vendaFutura: n.exige.vendaFutura, vista: n.exige.vista, troca: n.exige.troca !== null && st.clube[n.exige.troca] === c ? { id: st.ids[n.exige.troca], nome: st.nomes[n.exige.troca], valor: valorMercado(w, n.exige.troca, dia, e.inflacao) } : null } : null,
    recusadas: (n.recusadas ?? []).map((x) => st.nomes[x]),
    parcelas: NEG_CLUBE.parcelas.map((p) => ({ id: p.id, nome: p.nome, n: p.n, vista: p.vista })), vendaFutura: NEG_CLUBE.venda_futura_opcoes,
    papeis: NEG_JOGADOR.papeis, anos: NEG_JOGADOR.anos_opcoes, bonusTipos: NEG_JOGADOR.bonus_tipos, bonusModos: NEG_JOGADOR.bonus_modos, bonusN: NEG_JOGADOR.bonus_n,
    emprestimo: n.tipo === 'emprestimo' ? { exigido: Math.min(1, NEG_EMPRESTIMO.salario_base + (top.includes(j) ? NEG_EMPRESTIMO.salario_titular : 0)), porAnoExtra: NEG_EMPRESTIMO.salario_por_ano_extra, opcaoMinima: Math.round(NEG_EMPRESTIMO.opcao_minima * valor / 1e4) * 1e4, obrigacaoMinima: Math.round(NEG_EMPRESTIMO.obrigacao_minima * valor / 1e4) * 1e4, opcoes: NEG_EMPRESTIMO.opcoes_salario, duracoes: NEG_EMPRESTIMO.duracoes.filter((ms) => st.fimContrato[j] >= fimEmprestimo(w, c, dia, ms)) } : null,
    posicao: POSICOES[st.posNat[j]],
    fimRenovacao: n.tipo === 'renovacao' ? NEG_JOGADOR.anos_opcoes.map((a) => new Date(fimRenovacao(w, c, st.fimContrato[j], dia, a) * 864e5).getUTCFullYear()) : null,
    motion: dadosMotionNeg(w, c, n, dia),
  };
}

// ---------------------------------------------------------------- Scouting

/** Um jovem de um relatório (Prompt 36). */
export interface LinhaJovemRel {
  mes: number; id: string; nome: string; pos: string; idade: number; nascimento: string; altura: number; peso: number; ovr: [number, number]; pt: [number, number]; clube: string; destaque: string | null;
  estado: 'disponivel' | 'contratado' | 'indisponivel' | 'recusou'; nota: string | null; compensacao: number; pais: string; livre: boolean;
  /** Confiança do olheiro (%), etiqueta, comparação com os nossos sub-18 da mesma zona, hipótese de aceitar, rivais, prazo. */
  confianca: number | null; etiqueta: string | null; compara: string | null; aceita: number | null; rivais: string[]; prazo: string | null;
  observar: { semanas: number; custo: number } | null; observando: string | null;
}

export interface VistaScouting {
  recrutamento: number; maxLigas: number;
  equipa: { nome: string; cargo: string; idade: number; val: ValoresStaff; atributos: [string, number][]; tarefa: string }[];
  atribuicao: { id: string; nome: string; pais: string; familiaridade: number }[];
  ligasDisponiveis: { id: string; nome: string; pais: string; nivel: number; familiaridade: number }[];
  /** Plano de recrutamento da época (18/12/2026). */
  plano: { /** Abordagem de mercado do presidente. */ foco: string | null; perfil: string; horizonte: string; prioridades: string[]; orcamento: number; ligas: string[]; revisto: string | null } | null;
  /** `meses`: missões mensais (24/12/2026; sem ele, missão antiga em semanas); `mes` de cada nome: relatório mensal (0 = único). */
  missoes: { id: number; pais: string; paisNome: string; posicao: string; semanas: number; meses: number | null; relatorios: number; proximo: string | null; custo: number; estado: string; fim: string;
    resumos: { n: number; motivo?: string }[]; olheiro: string; filtro: string;
    relatorio: LinhaJovemRel[] }[];
  /** Prompt 36: olheiros de jovens livres e previsão honesta por país para cada um. */
  olheirosLivres: { id: string; nome: string; previsoes: Record<string, { texto: string; fam: number; observa: number }> }[];
  balancos: { id: string; nome: string; nivel: number; relatorios: number; nomes: number; contratados: number; principal: number; erro: number | null; razoes: string[] }[];
  perfis: string[];
  paises: { codigo: string; nome: string; zona: string; custoSemana: number; perfil: string[] }[];
  olheirosJovens: number; olheirosJovensLivres: number;
  duracoes: number[]; diasMes: number; posicoes: readonly string[];
  /** Prompt 16, Bloco B. */
  nxgn: VistaNxgn;
  conselhos: VistaConselhos;
}

export interface LinhaNxgn { rank: number; id: string; nome: string; idade: number; pos: string; clube: string; clubeId: string; pais: string; mov: string; estrelas: [number, number] | null; meu: boolean }
export interface VistaNxgn {
  nome: string; data: string;
  listas: { ano: number; entradas: LinhaNxgn[]; sairam: { id: string; nome: string; clube: string }[] }[];
  falharam: { id: string; nome: string; lista: number; clube: string; idade: number }[];
}
export interface VistaConselhos {
  qualidade: number; olheiros: number;
  itens: { id: number; tipo: string; tipoNome: string; jogador: string; nome: string; pos: string; grupo: string; idade: number; pais: string; clube: string; meu: boolean;
    preco: number | null; confianca: number; texto: string; data: string; treinador: string; seguido: boolean }[];
}

const NOME_CONSELHO: Record<string, string> = { recomendar: 'Recomendação', caro: 'Aviso: caro', oculto: 'Aviso: carácter', lesoes: 'Aviso: lesões', alternativa: 'Alternativa mais barata', perder_valor: 'Plantel: a perder valor', oportunidade: 'Oportunidade' };

export function vistaNxgn(w: World, c: number, dia: number): VistaNxgn {
  const st = w.jogadores!, sc = w.mercado!.scouting, nx = w.nxgn;
  const nomeClube = (k: number) => (k >= 0 ? w.clubes[k]?.nome ?? '—' : 'Sem clube');
  const estrela = (p: number) => Math.max(0.5, Math.min(5, Math.round((p / 20) * 2) / 2));
  const listas = (nx?.listas ?? []).slice().reverse().map((l) => ({
    ano: l.ano,
    entradas: l.entradas.map((e) => {
      const mv = nx!.movimento(l.ano, e.j);
      // Nunca o potencial exacto: só as estrelas que os meus olheiros conhecem (intervalo), e só com conhecimento suficiente.
      const conh = sc.nivel(c, e.j, dia);
      const pt = conh >= NXGN.conhecimento_potencial ? sc.estimarPotencial(c, e.j, dia) : null;
      return { rank: e.rank, id: st.ids[e.j], nome: st.nomes[e.j], idade: e.idade, pos: POSICOES[st.posNat[e.j]], clube: nomeClube(e.clube), clubeId: e.clube >= 0 ? w.clubes[e.clube].id : '',
        pais: st.paises[st.pais[e.j]] ?? '', mov: mv === 'novo' ? 'novo' : mv > 0 ? `+${mv}` : mv < 0 ? `${mv}` : '=', estrelas: pt ? [estrela(pt.min), estrela(pt.max)] as [number, number] : null, meu: st.clube[e.j] === c };
    }),
    sairam: nx!.sairam(l.ano).map((e) => ({ id: st.ids[e.j], nome: st.nomes[e.j], clube: nomeClube(st.clube[e.j]) })),
  }));
  return {
    nome: nomeReal('nxgn', w.fonte), data: `${NXGN.dia} de Agosto`, listas,
    falharam: (nx?.falharam(dia) ?? []).slice(0, 20).map((x) => ({ id: st.ids[x.e.j], nome: st.nomes[x.e.j], lista: x.lista, clube: nomeClube(st.clube[x.e.j]), idade: Math.floor(st.idade(x.e.j, dia)) })),
  };
}

export function vistaConselhos(w: World, c: number, dia: number): VistaConselhos {
  const st = w.jogadores!, m = w.mercado!, sc = m.scouting, cs = m.conselhos;
  const meus = w.plantel[c].filter((x) => st.clube[x] === c);
  const pior = (g: string) => { const n = { GR: 1, DEF: 4, MED: 3, AVA: 3 }[g] ?? 3; return meus.filter((x) => grupoPos(st.posNat[x]) === g).map((x) => st.ovrNat(x)).sort((a, b) => b - a)[n - 1] ?? 0; };
  const sl = new Set(m.util?.shortlist ?? []);
  return {
    qualidade: Math.round(cs.qualidade(c) * 10) / 10,
    olheiros: (w.economia!.staff.porClube[c] ?? []).filter((x) => x.cargo === 'olheiro').length,
    itens: cs.caixa.slice().reverse().map((x) => {
      const j = x.jogador, g = grupoPos(st.posNat[j]), meu = st.clube[j] === c;
      const est = sc.estimarOVR(c, j, dia).estimado, p = pior(g);
      const treinador = meu ? 'É do teu plantel.' : est >= p + 1 ? 'O treinador: "Seria titular."' : est >= p - 3 ? 'O treinador: "Dava jeito como alternativa no plantel."' : 'O treinador: "Não acrescenta ao que temos."';
      return { id: x.id, tipo: x.tipo, tipoNome: NOME_CONSELHO[x.tipo] ?? x.tipo, jogador: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], grupo: g, idade: Math.floor(st.idade(j, dia)),
        pais: st.paises[st.pais[j]] ?? '', clube: st.clube[j] >= 0 ? w.clubes[st.clube[j]].nome : 'Sem clube', meu, preco: x.preco ?? null, confianca: x.confianca, texto: x.texto, data: dataPt(x.semana), treinador, seguido: sl.has(j) };
    }),
  };
}

const NOME_ZONA: Record<string, string> = { GR: 'baliza', DEF: 'defesa', MED: 'meio-campo', AVA: 'ataque' };
const NOME_CARGO: Record<string, string> = { olheiro: 'Olheiro', olheiro_jovens: 'Olheiro de jovens', chefe_recrutamento: 'Chefe de recrutamento' };
const NOME_ATR: Record<string, string> = { avaliacao: 'Avaliação', scout_quantidade: 'Quantidade', adaptabilidade: 'Adaptabilidade', determinacao: 'Determinação' };

export function vistaScouting(w: World, c: number, dia: number): VistaScouting {
  const e = w.economia!, sc = w.mercado!.scouting, ac = w.academia!, mj = ac.missoes, st = w.jogadores!, olhar = olharDe(w, c);
  const ms = (e.staff.porClube[c] ?? []).filter((x) => x.cargo in NOME_CARGO);
  const olheiros = ms.filter((x) => x.cargo === 'olheiro');
  const at = sc.atribuicao[c] ?? [];
  const activas = mj.activas(c);
  const nomePais = (p: string | null) => w.pacotes.find((x) => x.manifest.id === p || x.manifest.id.toUpperCase() === p)?.manifest.nome ?? p ?? '';
  const ligaInfo = (li: number) => { const L = w.ligas[li]; const pk = w.pacotes.find((p) => p.ligas.includes(li)); return { id: L.regras.id, nome: L.regras.nome, pais: pk?.manifest.nome ?? '', nivel: L.regras.nivel, familiaridade: r1(sc.fam[c * sc.nLigas + li]) }; };
  void nomePais;
  // Os nossos sub-18 (para comparar), o nível de entrada na equipa principal e a mediana de OVR do escalão.
  const sub18 = ac.sub18[c].filter((j) => st.clube[j] === c).map((j) => ({ g: grupoPos(st.posNat[j]), pot: st.pot[j], ovr: st.ovrNat(j) })), limiar = ac.limiarPromocao(c), os = sub18.map((x) => x.ovr).sort((a, b) => a - b), ovr18 = os[os.length >> 1] ?? 0;
  return {
    plano: (() => { const p = w.mercado!.recrutamento.porClube.get(c); return p ? { foco: p.foco ? NOME_FOCO[p.foco] : null, perfil: NOME_PERFIL[p.perfil], horizonte: NOME_HORIZONTE[p.horizonte], prioridades: p.prioridades.map((x) => x.texto), orcamento: Math.max(0, Math.round(e.clubes.orcTransferencias[c])), ligas: p.ligas.map((l) => w.ligas[l]?.regras.nome ?? '').filter(Boolean), revisto: p.revisto !== p.dia ? dataPt(p.revisto) : null } : null; })(),
    recrutamento: e.nivel(c, 'recrutamento'), maxLigas: olheiros.length * SCOUTS.ligas_por_scout,
    equipa: ms.map((x) => {
      let tarefa = '';
      if (x.cargo === 'olheiro') { const li = at[olheiros.indexOf(x)]; tarefa = li !== undefined ? `A observar: ${w.ligas[li].regras.nome}` : ''; }
      if (x.cargo === 'olheiro_jovens') { const mi = activas.find((y) => y.olheiro === x.id); tarefa = mi ? `Em missão: ${PAISES_SCOUT[mi.pais]?.nome ?? mi.pais} · ${mi.posicao} · regressa a ${dataPt(mi.fim)}` : ''; }
      if (x.cargo === 'chefe_recrutamento') tarefa = 'Coordena o departamento';
      return { nome: x.nome, cargo: NOME_CARGO[x.cargo], idade: x.idade, val: valoresStaff(w, olhar, x.id, c), atributos: Object.entries(x.atributos).filter(([k]) => k in NOME_ATR).map(([k, v]) => [NOME_ATR[k], v as number] as [string, number]), tarefa };
    }),
    atribuicao: at.map(ligaInfo).map((x) => ({ id: x.id, nome: x.nome, pais: x.pais, familiaridade: x.familiaridade })),
    ligasDisponiveis: w.ligas.map((L, li) => (L.clubes.length && li !== w.liga[c] ? ligaInfo(li) : null)).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.pais.localeCompare(b.pais, 'pt') || a.nivel - b.nivel),
    missoes: mj.missoes.filter((x) => x.clube === c && !x.arquivada).slice().reverse().map((x) => ({
      id: x.id, pais: x.pais, paisNome: PAISES_SCOUT[x.pais]?.nome ?? x.pais, posicao: x.posicao, semanas: x.semanas, meses: x.meses ?? null, relatorios: x.relatorios?.length ?? 0, custo: x.custo, estado: x.estado === 'em curso' ? 'em curso' : 'concluída', fim: dataPt(x.fim),
      proximo: x.meses !== undefined && x.estado === 'em curso' ? dataPt(x.inicio + ((x.relatorios?.length ?? 0) + 1) * MISSOES.dias_por_mes) : null,
      resumos: x.resumos ?? [], olheiro: ms.find((y) => y.id === x.olheiro)?.nome ?? '', filtro: [x.idadeMax ? `até ${x.idadeMax} anos` : '', x.perfil ?? ''].filter(Boolean).join(' · '),
      relatorio: x.estado === 'em curso' && x.meses === undefined ? [] : mj.relatorio(x, dia).map((l, i) => {
        const n = x.nomes[i], id = n.chave ?? st.ids[l.jogador], vivo = l.estado === 'disponivel', cv = vivo && n.vista !== undefined ? mj.convite(c, n, dia) : null;
        const g = grupoPos(POSICOES.indexOf(l.posicao as Posicao)), iguais = sub18.filter((y) => y.g === g), pt = (n.pt[0] + n.pt[1]) / 2, melhor = iguais.filter((y) => pt > y.pot).length;
        return { mes: (n.rel ?? -1) + 1, id, nome: l.nome, pos: l.posicao, idade: l.idade, nascimento: dataPt(l.nascimento), altura: l.altura, peso: l.peso, ovr: l.ovr, pt: l.pt, clube: l.clube, destaque: l.destaque,
          estado: l.estado, nota: l.nota, livre: l.livre, compensacao: vivo ? Math.round(mj.compensacao(c, n.chave ? -1 : l.jogador, dia)) : 0, pais: n.ficha?.pais ?? st.paises[st.pais[l.jogador]] ?? x.pais,
          confianca: n.erro === undefined ? null : Math.max(20, Math.min(97, Math.round(105 - 6 * n.erro))), etiqueta: n.vista === undefined ? null : mj.etiqueta(n, limiar, ovr18),
          compara: iguais.length ? `Potencial acima de ${melhor} dos nossos ${iguais.length} sub-18 da mesma zona (${NOME_ZONA[g]})` : `Não temos sub-18 nessa zona (${NOME_ZONA[g]})`,
          aceita: cv ? Math.round(cv.chance * 100) : null, rivais: cv?.rivais ?? [], prazo: vivo && l.livre ? `Livre até ${dataPt(Math.round(l.nascimento + 18 * 365.25))}${cv?.rivais.length ? ', se nenhum rival chegar antes' : ''}` : null,
          observar: vivo && n.vista !== undefined && n.seguirAte === undefined && (n.vezes ?? 0) < CFG36.observar.vezes ? { semanas: mj.semanasObservar(c), custo: mj.custoObservar(c, x.pais) } : null,
          observando: n.seguirAte !== undefined ? dataPt(n.seguirAte) : null };
      }),
    })),
    olheirosLivres: mj.livres(c).map((o) => ({ id: o.id, nome: o.nome, previsoes: Object.fromEntries(Object.keys(PAISES_SCOUT).map((p) => { const q = mj.previsao(c, o, p); return [p, { texto: q.texto, fam: q.fam, observa: q.observa }]; })) })),
    balancos: mj.olheiros(c).map((o) => ({ id: o.id, nome: o.nome, nivel: Math.round(ac.juventude.nivelOlheiro(o)), ...mj.balanco(c, o.id, dia) })),
    perfis: Object.keys(QUALIDADES),
    paises: Object.entries(PAISES_SCOUT).map(([codigo, p]) => ({ codigo, nome: p.nome, zona: p.zona, custoSemana: mj.custoSemana(c, codigo), perfil: [...(PERFIS_PAIS[p.perfil] ?? [])] })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')),
    olheirosJovens: mj.olheiros(c).length, olheirosJovensLivres: mj.livres(c).length,
    duracoes: [...MISSOES.duracoes_meses], diasMes: MISSOES.dias_por_mes, posicoes: MISSOES.posicoes,
    nxgn: vistaNxgn(w, c, dia), conselhos: vistaConselhos(w, c, dia),
  };
}

// ---------------------------------------------------------------- Academia

export interface TabelaJuvenil { esc: string; nome: string; jornada: number; jornadas: number; linhas: { pos: number; clube: string; cores: [string, string]; meu: boolean; div: number; j: number; v: number; e: number; d: number; gm: number; gs: number; dg: number; pts: number }[];
  resultados: { casa: string; fora: string; gc: number; gf: number; meu: boolean }[]; playoff: { fase: string; casa: string; fora: string; gc: number; gf: number; pen?: [number, number] }[]; campeao: string | null;
  estatisticas: { id: string; nome: string; pos: string; idade: number; jogos: number; golos: number; assist: number; nota: number }[] }

export interface VistaAcademia {
  contagens: { intake: number; sub18: number; sub21: number; principal: number; maxSub18: number; maxSub21: number };
  nivelAcademia: number;
  prontos: (LinhaJogador & { para: string })[];
  intake: { data: string; jogadores: { id: string; nome: string; pos: string; idade: number; altura: number; peso: number; ovr: [number, number]; pt: [number, number]; personalidade: string; tom: string; rosto: string }[] };
  excedente: { jogadores: { id: string; nome: string; pos: string; idade: number; ovr: number; pot: [number, number]; /** Por que está a mais (31/12/2026). */ motivo: string }[]; prazo: string } | null;
  ligas: TabelaJuvenil[];
  /** Chefe de desenvolvimento juvenil (01/01/2027): quem é, o que faz sozinho e as abordagens por decidir. */
  chefe: { nome: string | null; promover: boolean; renovar: boolean };
  abordagens: VistaAbordagem[];
}

export function vistaAcademia(w: World, c: number, dia: number): VistaAcademia {
  const st = w.jogadores!, ac = w.academia!, lj = ac.ligas, e = w.economia!;
  const cores = w.clubes[c].cores;
  const ui = ac.ultimoIntake[c];
  const prontos: VistaAcademia['prontos'] = [];
  for (const j of [...ac.sub21[c], ...ac.sub18[c]]) {
    if (st.clube[j] !== c) continue;
    const cons = ac.conselho(j, dia);
    if (cons === 'promover_principal' || cons === 'promover_sub21') prontos.push({ ...linhaJogador(w, j, dia, ac.sub21[c].includes(j) ? 'sub21' : 'sub18'), para: cons === 'promover_principal' ? 'equipa principal' : 'Sub-21' });
  }
  const ex = ac.excedente.get(c);
  const tabela = (esc: 'sub18' | 'sub21'): TabelaJuvenil | null => {
    const L = lj.ligaDe(c, esc);
    if (!L) return null;
    const ult = L.jogos.filter((x) => x.fase === 'regular').reduce((m, x) => Math.max(m, x.jornada), 0);
    return {
      esc: esc === 'sub18' ? 'Sub-18' : 'Sub-21', nome: `Liga ${esc === 'sub18' ? 'Sub-18' : 'Sub-21'}`, jornada: ult, jornadas: L.jornadas.length,
      linhas: lj.classificacao(L).map((x, i) => ({ pos: i + 1, clube: w.clubes[x.clube].nome, cores: w.clubes[x.clube].cores, meu: x.clube === c, div: L.divisao.get(x.clube) ?? 1, j: x.j, v: x.v, e: x.e, d: x.d, gm: x.gm, gs: x.gs, dg: x.gm - x.gs, pts: x.pts })),
      resultados: L.jogos.filter((x) => x.fase === 'regular' && x.jornada === ult).map((x) => ({ casa: w.clubes[x.casa].nome, fora: w.clubes[x.fora].nome, gc: x.gc, gf: x.gf, meu: x.casa === c || x.fora === c })),
      playoff: [...L.playoff.quartos, ...L.playoff.meias, ...(L.playoff.final ? [L.playoff.final] : [])].map((x) => ({ fase: { quartos: 'Quartos de final', meias: 'Meias-finais', final: 'Final', regular: '' }[x.fase], casa: w.clubes[x.casa].nome, fora: w.clubes[x.fora].nome, gc: x.gc, gf: x.gf, pen: x.penaltis })),
      campeao: L.playoff.campeao >= 0 ? w.clubes[L.playoff.campeao]?.nome ?? null : null,
      estatisticas: lj.estatisticas(c, esc).map((x) => ({ id: st.ids[x.jogador], nome: st.nomes[x.jogador], pos: POSICOES[st.posNat[x.jogador]], idade: Math.floor(st.idade(x.jogador, dia)), jogos: x.jogos, golos: x.golos, assist: x.assist, nota: r1(x.nota) })),
    };
  };
  return {
    contagens: { intake: ui?.jogadores.length ?? 0, sub18: ac.sub18[c].length, sub21: ac.sub21[c].length, principal: (w.plantel[c] ?? []).filter((j) => st.clube[j] === c).length, maxSub18: ESCALOES.sub18.maximo, maxSub21: ESCALOES.sub21.maximo },
    nivelAcademia: e.nivel(c, 'academia'),
    prontos,
    intake: { data: ui && ui.dia >= 0 ? dataPt(ui.dia) : '', jogadores: ac.relatorioIntake(c, dia).map((x) => ({ id: st.ids[x.jogador], nome: x.nome, pos: x.posicao, idade: x.idade, altura: x.altura, peso: x.peso, ovr: x.ovr, pt: x.pt, personalidade: x.personalidade, tom: x.tom,
      rosto: generatePlayerFace({ id: st.ids[x.jogador], nome: x.nome, nacionalidade: w.academia?.juventude.paisRosto(x.jogador) ?? x.pais, idade: x.idade, posicao: x.posicao, clubeId: w.clubes[c].id }, { kit: { primaryColor: cores[0], secondaryColor: cores[1], pattern: 'lisa' }, ...rostoDeJogador(w, x.jogador) }) })) },
    excedente: ex ? { jogadores: ex.jogadores.filter((j) => st.clube[j] === c).map((j) => ({ id: st.ids[j], nome: st.nomes[j], pos: POSICOES[st.posNat[j]], idade: Math.floor(st.idade(j, dia)), ovr: st.ovrNat(j), pot: [Math.max(st.ovrNat(j), st.pot[j] - 3), st.pot[j] + 2] as [number, number],
      motivo: ac.sub18[c].includes(j) ? `Sub-18 acima de ${ESCALOES.sub18.maximo}` : !ac.sub21[c].includes(j) ? 'sem escalão' : st.idade(j, dia) >= LIMITES_JUVENIS.velhos_idade ? `Sub-21 com mais de ${LIMITES_JUVENIS.velhos_maximo} jogadores acima dos ${LIMITES_JUVENIS.velhos_idade - 1} anos` : `Sub-21 acima de ${ESCALOES.sub21.maximo}` })), prazo: ex.prazo ? dataPt(ex.prazo) : '' } : null,
    chefe: { nome: chefeJuvenil(w, c)?.nome ?? null, ...ac.chefe },
    abordagens: ac.abordagens.map((a) => vistaAbordagem(w, a, dia)),
    ligas: [tabela('sub18'), tabela('sub21')].filter((x): x is TabelaJuvenil => !!x),
  };
}
