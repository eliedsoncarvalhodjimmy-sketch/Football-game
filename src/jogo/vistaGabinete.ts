import { NOME_PATROC } from '../economia/patrociniosUtil.ts';
// Vistas das reuniões (14/12/2026): pré-temporada com o treinador e o chefe de recrutamento.
import type { World } from '../engine/world.ts';
import { POSICOES } from '../config/papeis.ts';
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
import type { Temporada } from '../engine/season/temporada.ts';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const dataCurta = (dia: number) => { const d = new Date(dia * 864e5); return `${SEMANA[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; };

export interface PessoaVista { nome: string; cargo: string; foto?: string | null; rosto?: string }

/** Treinador do clube (com foto ou rosto desenhado). */
export function pessoaTreinador(w: World, c: number): PessoaVista | null {
  const t = w.motor?.treinadores[c];
  if (!t) return null;
  return { nome: t.nome, cargo: 'Treinador', foto: fotoPessoa('treinador', t.id, t.exJogador) ?? fotoPorNome(t.nome, t.origem), rosto: rostoPessoa(w, t.id, t.pais, t.idade, c) };
}

/** Membro do staff de um cargo (o de maior nível). */
export function pessoaStaff(w: World, c: number, cargo: string, rotulo: string): PessoaVista | null {
  const m = [...(w.economia?.staff.porClube[c] ?? [])].filter((x) => x.cargo === cargo).sort((a, b) => b.nivel - a.nivel)[0];
  if (!m) return null;
  return { nome: m.nome, cargo: rotulo, foto: fotoPessoa('staff', m.id, m.exJogador) ?? fotoPorNome(m.nome, m.origem), rosto: rostoPessoa(w, m.id, m.pais, m.idade, c) };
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
      `Menos de ${PRETEMPORADA.efeito.referencia} jogos e chegamos curtos de ritmo; mais de ${PRETEMPORADA.efeito.sem_fadiga} e começamos a época cansados.`,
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
  id: number; data: string; nova: boolean; arquivada: boolean;
  autor: 'treinador' | 'recrutamento' | 'reuniao' | 'adjunto' | 'comercial' | 'jogador' | 'juvenil';
  tipo: string; titulo: string; linhas: string[];
  /** Balneário (18/12/2026): o jogador que fala (capitão ou queixoso) e o pedido com as opções de resposta. */
  quem: (PessoaVista & { id: string; capitao: boolean }) | null;
  pedido: PedidoVista | null;
  /** Propostas de patrocínio ainda por fechar (21/12/2026). */
  patroc: { tipo: string; nome: string; escolha: number; recomendada: number; opcoes: { nome: string; valor: number; anos: number; texto: string }[] }[] | null;
  jogadores: { id: string; nome: string; pos: string; idade: number; clube: string; ovr: number | null; estimado: number | null; rotulo: string; texto: string; grupo: string }[];
  onze: { id: string; nome: string; pos: string }[] | null;
  formacao: string | null;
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
  pessoas: { treinador: PessoaVista | null; recrutamento: PessoaVista | null; financeiro: PessoaVista | null; comercial: PessoaVista | null };
  aberta: (Omit<Reuniao, 'ano'> & { prazo: string; socioMax: number }) | null;
  decididos: { modo: 'presidente' | 'automatico' | null; data: string; escolha: EscolhaObjectivos; resumo: string[]; linhas: LinhaAvaliacao[] } | null;
}

export function vistaObjectivos(w: World, c: number, dia: number, t: Temporada | undefined): VistaObjectivos | null {
  const g = w.gabinete;
  if (!g) return null;
  const pessoas = { treinador: pessoaTreinador(w, c), recrutamento: pessoaStaff(w, c, 'chefe_recrutamento', 'Chefe de recrutamento'),
    financeiro: pessoaStaff(w, c, 'diretor_financeiro', 'Director financeiro'), comercial: pessoaStaff(w, c, 'diretor_comercial', 'Director comercial') };
  const r = g.reuniaoObj;
  if (r && !g.objectivos.has(r.ano)) {
    const { ano, dia: d0, ...resto } = r;
    return { epoca: rotuloEpoca({ grupo: 'ago_mai', epoca: ano }), pessoas, aberta: { ...resto, dia: d0, prazo: dataCurta(d0 + OBJECTIVOS_EPOCA.prazo_dias), socioMax: OBJECTIVOS_EPOCA.socios.maximo } as VistaObjectivos['aberta'], decididos: null };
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
  return { epoca: rotuloEpoca({ grupo: 'ago_mai', epoca: o.ano }), pessoas, aberta: null, decididos: { modo: o.modo, data: dataCurta(o.decidido), escolha: o, resumo, linhas: avaliarObjectivos(w, c, o, t, dia) } };
}

export interface VistaReunioes {
  objectivos: VistaObjectivos | null;
  pre: VistaPretemporada;
  treinador: PessoaVista | null;
  recrutamento: PessoaVista | null;
  /** Treinador adjunto (mensagens das convocatórias). */
  adjunto: PessoaVista | null;
  /** Director comercial (vendas de camisolas); sem ele, o financeiro. */
  comercial: PessoaVista | null;
  /** Chefe de desenvolvimento juvenil (relatório mensal; 18/12/2026, mensal desde 24/12); sem ele, o treinador do Sub-21. */
  juvenil: PessoaVista | null;
  mensagens: MensagemVista[];
  /** Há uma sugestão táctica do presidente à espera do próximo jogo. */
  sugestaoPendente: boolean;
}

export function vistaReunioes(w: World, c: number, dia: number, lido: number, t?: Temporada): VistaReunioes {
  const st = w.jogadores!;
  const g = w.gabinete;
  const cap = w.balneario?.capitaoActual(dia) ?? -1;
  const msgs = [...(g?.mensagens ?? [])].reverse().map((m): MensagemVista => {
    const lug = m.formacao ? FORMACAO_POR_ID[m.formacao]?.lugares : undefined;
    return {
      id: m.id, data: dataCurta(m.dia), nova: m.id > lido, arquivada: g!.arquivada(m, dia), autor: m.autor, tipo: m.tipo, titulo: m.titulo, linhas: m.linhas,
      jogadores: (m.jogadores ?? []).map((x) => ({ id: st.ids[x.j], nome: st.nomes[x.j], pos: POSICOES[st.posNat[x.j]], idade: Math.floor(st.idade(x.j, dia)), clube: st.clube[x.j] >= 0 ? w.clubes[st.clube[x.j]].nome : 'Livre',
        ovr: st.clube[x.j] === c ? st.ovrNat(x.j) : null, estimado: x.estimado ?? null, rotulo: x.rotulo ?? 'nível est.', texto: x.texto, grupo: x.grupo ?? '' })),
      onze: m.onze ? m.onze.map((j, i) => ({ id: st.ids[j], nome: st.nomes[j], pos: lug?.[i]?.pos ?? POSICOES[st.posNat[j]] })) : null,
      formacao: m.formacao ?? null,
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
  return { objectivos: vistaObjectivos(w, c, dia, t), pre, treinador: pre.treinador, recrutamento: pre.recrutamento, adjunto: pessoaStaff(w, c, 'treinador_assistente', 'Treinador adjunto'),
    comercial: pessoaStaff(w, c, 'diretor_comercial', 'Director comercial') ?? pessoaStaff(w, c, 'diretor_financeiro', 'Director financeiro'),
    juvenil: pessoaStaff(w, c, 'chefe_juvenil', 'Chefe de desenvolvimento juvenil') ?? pessoaStaff(w, c, 'treinador_sub21', 'Treinador do Sub-21'), mensagens: msgs, sugestaoPendente: !!w.motor?.sugestao };
}
