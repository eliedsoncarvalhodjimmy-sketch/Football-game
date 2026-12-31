// Trabalho do director desportivo no clube do utilizador (31/12/2026, pedido do utilizador): negoceia por ele dentro de um
// tecto, propõe e trata renovações, coloca os jogadores a mais e diz onde o staff precisa de reforço. Com autonomia, faz as
// renovações e as colocações sozinho, à segunda-feira. Usa as mesmas conversas do utilizador: nada aqui muda as regras.
import { DIRECTOR as D } from '../config/directorDesportivo.ts';
import { NEG_CLUBE as NC, NEG_JOGADOR as NJ } from '../config/negociacaoUtilizador.ts';
import { AREAS } from '../config/staffEfeitos.ts';
import { ATRIBUTOS_FM, type AtributoFM } from '../config/staffOvr.ts';
import { NOME_CARGO, type Cargo } from '../config/staff.ts';
import { eArea, eNegociacao } from '../staff/efeitos.ts';
import { salarioPedido } from '../mercado/decisaoJogador.ts';
import type { NegUtilizador, PropostaJogador } from '../mercado/mercadoUtilizador.ts';
import type { DirectorDesportivo } from './direccao.ts';
import type { World } from '../engine/world.ts';

export interface Tecto { preco: number; salario: number }
const euros = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`;
const r4 = (x: number) => Math.round(x / 1e4) * 1e4;

export function exigirDirector(w: World, c: number): DirectorDesportivo {
  const d = w.economia?.direccao.dd(c);
  if (!d) throw new Error('O clube não tem director desportivo.');
  return d;
}

function anotar(w: World, dia: number, texto: string) {
  const dr = w.economia!.direccao;
  dr.feito.unshift({ dia, texto });
  if (dr.feito.length > D.registo) dr.feito.length = D.registo;
}

// ---------------------------------------------------------------- o que propõe (só leitura)

export interface Renovavel { j: number; pede: number }
/** Contratos a acabar que vale a pena renovar, do melhor jogador para o pior. */
export function porRenovar(w: World, c: number, dia: number): Renovavel[] {
  const m = w.mercado!, st = w.jogadores!, u = m.util, k = m.contratos;
  return m.plantel(c).filter((j) => st.clube[j] === c && !k.emprestimo.has(j) && k.listado[j] === 0 && (st.fimContrato[j] - dia) / 365 <= D.renovar.anos && st.fimContrato[j] > dia
      && st.idade(j, dia) <= D.renovar.idade && !m.comprometido(j) && !m.planos.excedente(c, j) && !u?.activa(j)
      && !u?.negs.some((n) => n.jogador === j && n.tipo === 'renovacao' && dia - n.inicio < D.espera) && !m.querSair(j, c, dia))
    .sort((a, b) => st.ovrNat(b) - st.ovrNat(a) || a - b).slice(0, D.renovar.lista)
    .map((j) => ({ j, pede: Math.round(Math.max(st.salario[j], salarioPedido(w, j, m.salarioMercado(j, c, dia), dia)) / 1e3) * 1e3 }));
}

export interface Colocavel { j: number; motivo: string; listado: boolean }
/** Jogadores a mais no plano do plantel, e os que já estão à venda sem ninguém interessado. */
export function porColocar(w: World, c: number, dia: number): Colocavel[] {
  const m = w.mercado!, st = w.jogadores!, vistos = new Set<number>(), out: Colocavel[] = [];
  const serve = (j: number) => !vistos.has(j) && st.clube[j] === c && !m.contratos.emprestimo.has(j) && !m.comprometido(j) && m.vendivelEm(j) <= dia;
  for (const [j, an] of m.anuncios) if (serve(j) && !an.lista.some((x) => x.estado !== 'recusou' && x.estado !== 'desistiu')) { vistos.add(j); out.push({ j, motivo: 'à venda ou para empréstimo, sem interessados', listado: true }); }
  for (const x of m.planos.porClube.get(c)?.excedentes ?? []) if (serve(x.j) && m.contratos.listado[x.j] === 0 && !m.anuncios.has(x.j)) { vistos.add(x.j); out.push({ j: x.j, motivo: x.motivo, listado: false }); }
  return out.slice(0, D.colocar.lista);
}

/** Área do staff mais fraca que se pode reforçar, e o melhor livre para o cargo (se for melhor do que quem lá está). */
export function staffFraco(w: World, c: number): { area: string; cargo: Cargo; nomeCargo: string; livre: { id: string; nome: string } | null } | null {
  const sm = w.economia!.staff, F = w.fichas;
  const xs = (ATRIBUTOS_FM.map((a) => a.id) as AtributoFM[]).filter((a) => AREAS[a].cargo && AREAS[a].cargo !== 'dd' && sm.vagas(c, AREAS[a].cargo as Cargo)).map((a) => ({ a, e: eArea(w, c, a) })).sort((p, q) => p.e - q.e);
  if (!xs.length || xs[0].e >= 0) return null;
  const a = xs[0].a, cargo = AREAS[a].cargo as Cargo, actuais = sm.porClube[c].filter((m) => m.cargo === cargo);
  const melhor = sm.livres.filter((m) => m.cargo === cargo).sort((p, q) => F.ovrDe(q.id) - F.ovrDe(p.id) || p.id.localeCompare(q.id))[0];
  return { area: AREAS[a].nome, cargo, nomeCargo: NOME_CARGO[cargo], livre: melhor && F.ovrDe(melhor.id) > Math.max(0, ...actuais.map((m) => F.ovrDe(m.id))) ? { id: melhor.id, nome: melhor.nome } : null };
}

/** Tecto que o director sugere para uma negociação aberta. */
export function tectoSugerido(w: World, c: number, n: NegUtilizador, dia: number): Tecto {
  const m = w.mercado!, sal = n.pede?.salario ?? Math.max(w.jogadores!.salario[n.jogador], salarioPedido(w, n.jogador, m.salarioMercado(n.jogador, c, dia), dia));
  return { preco: r4(n.pedido * D.tecto.preco), salario: r4(sal * D.tecto.salario) };
}

// ---------------------------------------------------------------- o que faz

/** Regateia com o clube: começa abaixo do que ele exige, sobe por rondas e paga o exigido antes de a conversa azedar. */
function comOClube(w: World, c: number, n: NegUtilizador, tecto: number, dia: number): string | null {
  const u = w.mercado!.util!, X = D.clube, e = eNegociacao(w, c);
  for (let r = 0; r <= X.rondas && n.fase === 'clube'; r++) {
    const vf = Math.min(X.venda_futura, n.exige?.vendaFutura ?? 0), p = { valor: 0, vendaFutura: NC.venda_futura_opcoes.includes(vf) ? vf : 0, parcelas: 'vista', troca: null };
    const av = u.avaliarClube(n, p, dia);
    if (av.faltas.length) return `o clube exige ${av.faltas.join(' e ')}`;
    const exige = Math.ceil(av.exigido / 1e4) * 1e4, f = r >= X.rondas || n.tensao >= X.tensao ? 1 : Math.min(1, X.inicio - X.por_e * e + X.passo * r);
    // Fora do tecto não se ofende o clube com uma oferta curta: a decisão volta ao presidente.
    const oferta = f === 1 ? exige : r4(exige * f);
    if (oferta > tecto || (f === 1 && exige > tecto)) return `o clube não desce de ${euros(exige)}`;
    u.propostaClube(n.id, { ...p, valor: oferta }, dia);
  }
  return null;
}

/** Acerta o contrato com o jogador: tenta abaixo do pedido e cumpre o que o agente exige, até ao tecto do salário. */
function comOJogador(w: World, c: number, n: NegUtilizador, tecto: number, dia: number): string | null {
  const u = w.mercado!.util!, X = D.jogador, e = eNegociacao(w, c), idade = w.jogadores!.idade(n.jogador, dia);
  const anos = X.anos.find(([i]) => idade >= i)![1];
  for (let r = 0; r < X.rondas && n.fase === 'jogador'; r++) {
    const pe = n.pede!, ex = pe.exige, cl = ex?.clausula;
    const p: PropostaJogador = { papel: pe.papel, anos: NJ.anos_opcoes.includes(anos) ? anos : NJ.anos_opcoes[0], salario: 0, premio: Math.max(pe.premio, ex?.premio ?? 0), agente: pe.agente,
      clausula: cl ? (cl.obrigatoria ? cl.maximo : Math.min(n.clausulaInicial ?? 0, cl.maximo)) : n.clausulaInicial ?? 0, bonus: ex?.bonus ? { tipo: ex.bonus.tipo, modo: 'Por cada', n: 10, valor: ex.bonus.valor } : null };
    // O salário mais baixo que o agente deve aceitar com estas condições.
    let chega = pe.salario;
    while (chega < pe.salario * 1.3 && !u.avaliarJogador(n, { ...p, salario: chega }, dia).ok) chega += pe.salario * 0.01;
    chega = Math.ceil(chega / 1e3) * 1e3;
    const tenta = r === 0 ? Math.ceil((chega * (1 - X.desconto - X.por_e * e)) / 1e3) * 1e3 : r === 1 ? Math.ceil((chega * (1 - X.passo * 0.5)) / 1e3) * 1e3 : chega;
    if (Math.min(tenta, chega) > tecto) return `o jogador pede ${euros(chega)} por ano`;
    u.propostaJogador(n.id, { ...p, salario: Math.min(tecto, tenta) }, dia);
    if (n.fase === 'jogador' && r >= 2 && chega > tecto) return `o jogador pede ${euros(chega)} por ano`;
  }
  return n.fase === 'jogador' ? 'o agente continua a pedir mais' : null;
}

/** O director conduz uma negociação aberta até ao fim ou até ao tecto. Devolve se houve acordo (a conversa fica em aberto se
 *  faltar dinheiro: o presidente pode subir o tecto ou continuar ele próprio). */
export function negociar(w: World, c: number, id: number, t: Tecto, dia: number): boolean {
  const d = exigirDirector(w, c), u = w.mercado!.util!, n = u.negs.find((x) => x.id === id), nome = n ? w.jogadores!.nomes[n.jogador] : '';
  if (!n || (n.fase !== 'clube' && n.fase !== 'jogador')) throw new Error('Essa negociação já acabou.');
  if (n.tipo === 'emprestimo') throw new Error('Os empréstimos negoceias tu.');
  if (!(t.salario > 0) || (n.fase === 'clube' && !(t.preco > 0))) throw new Error('Diz ao director até onde pode ir.');
  n.historico.push({ dia, texto: `${d.nome} assume a conversa${n.fase === 'clube' ? ` (até ${euros(t.preco)}` : ' (até'} ${n.fase === 'clube' ? 'e ' : ''}${euros(t.salario)}/ano)` });
  let falta: string | null = null;
  // Uma regra que trava o negócio (orçamento, inscrição, fair play) é um resultado da conversa, não um erro do pedido.
  try {
    if (n.fase === 'clube') falta = comOClube(w, c, n, t.preco, dia);
    if (!falta && (n.fase as string) === 'jogador') falta = comOJogador(w, c, n, t.salario, dia);
  } catch (e) { falta = (e as Error).message.replace(/\.$/, ''); }
  const fechou = ['registo', 'concluida'].includes(n.fase), p = n.ultimaJogador;
  const texto = fechou ? `${n.tipo === 'renovacao' || n.tipo === 'novo_contrato' ? `Renovei com ${nome}` : `Acordo por ${nome}`}: ${n.acordo && n.tipo === 'transferencia' ? `${euros(n.acordo)} ao clube e ` : ''}${euros(p?.salario ?? 0)} por ano.`
    : falta ? `Não fechei com ${nome}: ${falta}.` : `As conversas por ${nome} acabaram sem acordo.`;
  anotar(w, dia, texto);
  n.historico.push({ dia, texto: `${d.nome}: "${texto}"` });
  return fechou;
}

/** Abre e conduz a renovação de um jogador até a um salário. */
export function renovar(w: World, c: number, j: number, salario: number, dia: number): boolean {
  exigirDirector(w, c);
  const u = w.mercado!.util!, n = u.activa(j) ?? u.abrir(j, 'renovacao', dia);
  if (n.tipo !== 'renovacao') throw new Error('Já há outra conversa aberta com este jogador.');
  return negociar(w, c, n.id, { preco: 0, salario }, dia);
}

/** Põe um jogador à venda (se ainda não estiver) e oferece-o aos clubes onde pode servir. */
export function colocar(w: World, c: number, j: number, dia: number) {
  exigirDirector(w, c);
  const m = w.mercado!, u = m.util!, nome = w.jogadores!.nomes[j];
  if (!m.anuncios.has(j)) u.listar(j, true, dia);
  const antes = m.anuncios.get(j)?.lista.length ?? 0;
  try { u.oferecerClubes(j, null, dia); } catch { anotar(w, dia, `Pus ${nome} à venda, mas ainda não encontrei quem o queira.`); return; }
  const k = (m.anuncios.get(j)?.lista.length ?? 0) - antes;
  anotar(w, dia, `Ofereci ${nome} a ${k} ${k === 1 ? 'clube' : 'clubes'}: respondem nos próximos dias.`);
}

/** Segunda-feira: com autonomia, trata das renovações e dos jogadores a mais sem perguntar. */
export function semanaDirector(w: World, c: number, dia: number) {
  const dr = w.economia?.direccao, d = dr?.dd(c), A = dr?.autonomia, m = w.mercado;
  if (!d || !A || !m?.util || (!A.renovacoes && !A.colocar)) return;
  const n0 = dr!.feito.length ? dr!.feito[0] : null, st = w.jogadores!, s = w.economia!.clubes;
  if (A.renovacoes) for (const x of porRenovar(w, c, dia).slice(0, D.semana.renovacoes)) {
    const tecto = Math.min(x.pede * D.semana.salario, st.salario[x.j] + Math.max(0, s.orcSalarios[c] - s.folha[c]));
    if (tecto < st.salario[x.j]) continue;
    // Sem acordo a conversa fecha-se (a mensagem diz porquê); só se volta a tentar passados `espera` dias.
    try { if (!renovar(w, c, x.j, tecto, dia)) { const n = m.util.activa(x.j); if (n) m.util.desistir(n.id, dia); } } catch { /* o agente nem conversa: fica para outra altura */ }
  }
  if (A.colocar && m.janelaAberta(c, dia)) for (const x of porColocar(w, c, dia).filter((q) => !q.listado).slice(0, D.semana.colocar)) { try { colocar(w, c, x.j, dia); } catch { /* ainda não se pode vender */ } }
  const novos = dr!.feito.slice(0, n0 ? Math.max(0, dr!.feito.indexOf(n0)) : undefined);
  if (novos.length) w.gabinete?.publicar({ dia, autor: 'director', tipo: 'director', titulo: 'O que tratei esta semana', linhas: novos.map((f) => f.texto).reverse() });
}

/** Relatório mensal: o que fez, os contratos a acabar, quem está a mais e o ponto fraco do staff. */
export function relatorioDirector(w: World, c: number, dia: number) {
  const dr = w.economia?.direccao, d = dr?.dd(c), st = w.jogadores;
  if (!d || !st || !w.mercado?.util) return;
  const ren = porRenovar(w, c, dia), col = porColocar(w, c, dia), sf = staffFraco(w, c), feito = dr!.feito.filter((f) => dia - f.dia <= 31);
  const linhas = [
    ren.length || col.length ? `${ren.length ? `${ren.length} ${ren.length === 1 ? 'contrato a tratar' : 'contratos a tratar'}` : 'Contratos em dia'} e ${col.length ? `${col.length} ${col.length === 1 ? 'jogador a colocar' : 'jogadores a colocar'}` : 'ninguém a mais'}.` : 'Contratos em dia e ninguém a mais no plantel.',
    ...(sf ? [`No staff, o ponto mais fraco é ${sf.area.toLowerCase()}${sf.livre ? `: ${sf.livre.nome} está livre e melhorava-nos (${sf.nomeCargo.toLowerCase()})` : ''}.`] : []),
    ...(feito.length ? [`Este mês: ${feito.slice(0, 4).map((f) => f.texto).join(' ')}`] : []),
  ];
  w.gabinete?.publicar({ dia, autor: 'director', tipo: 'director', titulo: 'Relatório do director desportivo', linhas, jogadores: [
    ...ren.slice(0, 5).map((x) => ({ j: x.j, texto: `Contrato até ${new Date(st.fimContrato[x.j] * 864e5).getUTCFullYear()} · deve pedir ${euros(x.pede)}/ano`, grupo: 'Para renovar' })),
    ...col.slice(0, 5).map((x) => ({ j: x.j, texto: x.motivo.charAt(0).toUpperCase() + x.motivo.slice(1), grupo: 'Para colocar noutro clube' }))] });
}
