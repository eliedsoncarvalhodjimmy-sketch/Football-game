// Ecrãs da Parte A3 (desenho do protótipo, dados reais do motor): Mercado (com a negociação), Academia e Recrutamento.
// Só HTML; os eventos são ligados em app.ts (delegação por atributos data-*).
import { ficaPartilha, htmlPartilha, titularesPartilha } from './partilha.ts';
import { htmlAbordagem } from './ecraReunioes.ts';
import { botoesDobras, dobra, dobraAberta } from './dobra.ts';
import { htmlListados } from './listados.ts';
import { valStaff } from './ecraStaff.ts';
import type { VistaMercado, VistaNegociacao, VistaScouting, LinhaJovemRel, VistaAcademia, LinhaMercado, TabelaJuvenil } from '../jogo/vistasA3.ts';
import { avaliarClube, avaliarJogador, faltasJogador, type PropostaJogador } from '../mercado/mercadoUtilizador.ts';
import { MAPA_MUNDO, ZOOM_MAPA } from './mapaMundo.ts';
import { esc, fE, fM } from './ecras.ts';
import { svg, escudo } from './icones.ts';

const corOvr = (o: number) => (o >= 75 ? 'qa' : o >= 68 ? 'qb' : o >= 60 ? 'qc' : 'qd');
const estrelas = (a: number, b: number) => { const s = (x: number) => '★'.repeat(Math.floor(x)) + (x % 1 ? '½' : ''); return a === b ? s(a) : `${s(a)}–${s(b)}`; };
const potE = (p: number) => Math.max(0.5, Math.min(5, Math.round(((p - 40) / 12) * 2) / 2));
const conh = (k: number) => `<span class="chip ${k >= 80 ? 'bom' : k >= 50 ? 'aviso' : 'mau'}">${k}%</span>`;
const ovrN = (o: [number, number]) => (o[0] === o[1] ? `<span class="ovr ${corOvr(o[0])}">${o[0]}</span>` : `<span class="intervalo">${o[0]}–${o[1]}</span>`);
const clubeC = (l: LinhaMercado) => `<span style="display:inline-flex;align-items:center;gap:6px">${escudo(l.cores, 16)}${esc(l.clube)}${l.liga ? ` <span class="chip">${esc(l.liga)}</span>` : ''}</span>`;
const painel = (ic: string, t: string, sub: string, total: string) => `<div class="painel-cab"><span class="ic">${svg(ic)}</span><div><h3>${t}</h3><div class="rot">${sub}</div></div><span class="total">${total}</span></div>`;
const rosto = (s: string, t: number) => `<span class="rosto" style="width:${t}px;height:${Math.round(t * 1.2)}px">${s}</span>`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const iniciais = (n: string) => n.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();

// ---------------------------------------------------------------- Mercado

export interface UiMercado { tab: string; pesquisa: string; pos: string; idade: string; liga: string; conh: string }
const GRUPOS: Record<string, string[]> = { 'Guarda-redes': ['GR'], Defesas: ['DC', 'DD', 'DE', 'ALD', 'ALE'], 'Médios': ['MDC', 'MC', 'MO'], 'Avançados': ['ED', 'EE', 'PL'] };

function filtrar(l: LinhaMercado[], ui: UiMercado) {
  return l.filter((x) => (!ui.pesquisa || x.nome.toLowerCase().includes(ui.pesquisa.toLowerCase()))
    && (!ui.pos || GRUPOS[ui.pos]?.includes(x.pos))
    && (!ui.idade || (ui.idade === '23' ? x.idade <= 23 : ui.idade === '29' ? x.idade >= 24 && x.idade <= 29 : x.idade >= 30))
    && (!ui.liga || x.liga === ui.liga)
    && (!ui.conh || x.conh >= Number(ui.conh)));
}

function filtros(v: VistaMercado, ui: UiMercado) {
  const sel = (id: string, rot: string, ops: [string, string][], val: string) => `<select data-filtrom="${id}" aria-label="${rot}">${ops.map(([k, t]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return `<div class="filtros"><input type="search" id="m-pesq" placeholder="Pesquisar…" aria-label="Pesquisar" value="${esc(ui.pesquisa)}">
    ${sel('pos', 'Posição', [['', 'Todas as posições'], ...Object.keys(GRUPOS).map((g) => [g, g] as [string, string])], ui.pos)}
    ${sel('idade', 'Idade', [['', 'Idade: todas'], ['23', 'Até 23'], ['29', '24–29'], ['30', '30+']], ui.idade)}
    ${sel('liga', 'Liga', [['', 'Todas as ligas'], ...v.ligas.map((l) => [l, l] as [string, string])], ui.liga)}
    ${sel('conh', 'Conhecimento', [['', 'Conhecimento: todos'], ['50', '≥ 50%'], ['80', '≥ 80%']], ui.conh)}</div>`;
}

const btnNeg = (l: LinhaMercado, tipo: string, txt: string, prim = false) => l.negociacao !== null ? `<button class="btn" data-neg-abrir="${l.negociacao}">Ver negociação</button>` : `<button class="btn ${prim ? 'prim' : ''}" data-negociar="${l.id}:${tipo}">${txt}</button>`;
// Fazer oferta (16/12/2026): ao tocar, escolhe-se Comprar ou Empréstimo (eventosA3, data-oferta).
const btnOferta = (l: LinhaMercado) => l.negociacao !== null ? btnNeg(l, 'transferencia', '') : `<button class="btn" data-oferta="${l.id}">Fazer oferta</button>`;
const estrela = (l: LinhaMercado) => `<button class="btn-ic ${l.shortlist ? 'on' : ''}" data-short="${l.id}:${l.shortlist ? 0 : 1}" title="${l.shortlist ? 'Tirar da shortlist' : 'Pôr na shortlist'}" aria-label="${l.shortlist ? 'Tirar da shortlist' : 'Pôr na shortlist'}">${l.shortlist ? '★' : '☆'}</button>`;

function tabelaTransf(lista: LinhaMercado[]) {
  return `<div class="tab-wrap"><table><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Clube</th><th class="r">Conhec.</th><th>OVR</th><th>Potencial</th><th class="r">Preço pedido</th><th class="r"></th></tr></thead><tbody>${lista.map((x) => `<tr class="clic" data-jogador="${x.id}"><td>${estrela(x)}</td><td><b>${esc(x.nome)}</b></td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${clubeC(x)}</td><td class="r">${conh(x.conh)}</td><td>${ovrN(x.ovr)}</td><td class="estrelas" style="font-size:13px">${estrelas(potE(x.pot[0]), potE(x.pot[1]))}</td><td class="r">${x.preco ? fM(x.preco) : '—'}</td><td class="r">${btnOferta(x)}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">Nenhum jogador com estes filtros.</td></tr>'}</tbody></table></div>`;
}
function tabelaEmpr(lista: LinhaMercado[]) {
  return `<div class="tab-wrap"><table><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Clube</th><th class="r">Conhec.</th><th>OVR</th><th class="r">Salário a pagar</th><th class="r"></th></tr></thead><tbody>${lista.map((x) => `<tr class="clic" data-jogador="${x.id}"><td>${estrela(x)}</td><td><b>${esc(x.nome)}</b></td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${clubeC(x)}</td><td class="r">${conh(x.conh)}</td><td>${ovrN(x.ovr)}</td><td class="r">${pct(x.emprestimoSalario ?? 0.5)}</td><td class="r">${btnNeg(x, 'emprestimo', 'Pedir empréstimo')}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">Nenhum jogador com estes filtros.</td></tr>'}</tbody></table></div>`;
}
function tabelaLivres(lista: LinhaMercado[]) {
  return `<div class="tab-wrap"><table><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Nac.</th><th class="r">Conhec.</th><th>OVR</th><th class="r">Salário pedido</th><th class="r">Livre há</th><th class="r"></th></tr></thead><tbody>${lista.map((x) => `<tr class="clic" data-jogador="${x.id}"><td>${estrela(x)}</td><td><b>${esc(x.nome)}</b></td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${esc(x.pais)}</td><td class="r">${conh(x.conh)}</td><td>${ovrN(x.ovr)}</td><td class="r">${x.salario ? `${fM(x.salario)}/ano` : '—'}</td><td class="r muted">${x.semanasLivre ?? 0} sem.</td><td class="r">${btnNeg(x, 'livre', 'Contratar', true)}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">Sem jogadores livres com estes filtros.</td></tr>'}</tbody></table></div>`;
}
function tabelaConhecidos(lista: LinhaMercado[]) {
  return `<div class="tab-wrap"><table><thead><tr><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Clube</th><th class="r">Conhec.</th><th>OVR</th><th>Potencial</th><th class="r">Valor</th><th class="r"></th></tr></thead><tbody>${lista.map((x) => `<tr class="clic" data-jogador="${x.id}"><td>${estrela(x)}</td><td><b>${esc(x.nome)}</b>${x.listado ? ' <span class="chip info">à venda</span>' : ''}</td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${clubeC(x)}</td><td class="r">${conh(x.conh)}</td><td>${ovrN(x.ovr)}</td><td class="estrelas" style="font-size:13px">${estrelas(potE(x.pot[0]), potE(x.pot[1]))}</td><td class="r">${fM(x.valor)}</td><td class="r">${btnOferta(x)}</td></tr>`).join('') || '<tr><td colspan="10" class="muted">Nenhum jogador.</td></tr>'}</tbody></table></div>`;
}

export function htmlMercado(v: VistaMercado, ui: UiMercado) {
  const nRec = v.recebidas.filter((x) => x.aguarda).length;
  const tabs: [string, string][] = [['geral', 'Visão geral'], ['transf', 'Transferências'], ['empr', 'Empréstimos'], ['livres', 'Jogadores livres'], ['pesquisa', 'Pesquisa'], ['short', `Shortlist (${v.shortlist.length})`], ['ofertas', `Ofertas${nRec ? ` (${nRec})` : ''}`], ['vender', 'Os meus jogadores']];
  const j = v.janela;
  const cab = `<section class="banner-mercado"><img src="./img/mercado.jpg" alt=""><div class="bm-topo"><h1>Mercado</h1><span>Transferências, empréstimos e jogadores livres</span></div>
    <div class="bm-contagem ${j.aberta ? 'aberta' : ''}"><span class="bm-estado">${j.aberta ? 'Janela aberta' : 'Janela fechada'}</span><span class="bm-dias num">${j.dias}</span><span class="bm-texto">${j.dias === 1 ? 'dia' : 'dias'} para a janela ${j.nome} ${j.aberta ? 'fechar' : 'abrir'}</span></div></section>
    <div class="filtros"><div class="seg" role="group" aria-label="Secções do mercado">${tabs.map(([k, t]) => `<button data-tabm="${k}" class="${k === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div>
      <span class="muted">Orçamento: <b>${fM(v.orcamento.transferencias)}</b> em transferências · <b>${fM(v.orcamento.salarialLivre)}</b>/ano de folga salarial</span></div>
    ${v.restricoes.map((t) => `<div class="rot" style="margin-bottom:8px"><span class="chip mau"><span class="pt"></span>Restrição</span> ${esc(t)}</div>`).join('')}`;
  const fechada = (!j.aberta ? '<div class="rot" style="margin-bottom:8px">Com a janela fechada só podes contratar jogadores livres; as compras e os empréstimos esperam pela abertura.</div>' : '');
  if (ui.tab === 'transf') return cab + filtros(v, ui) + fechada + `<section class="c">${painel('troca', 'Transferências', 'Jogadores que outros clubes puseram à venda (os agentes divulgam a lista; o OVR é o que os teus olheiros sabem)', `${v.listados.length} jogadores`)}${tabelaTransf(filtrar(v.listados, ui))}</section>`;
  if (ui.tab === 'empr') return cab + filtros(v, ui) + fechada + `<section class="c">${painel('troca', 'Empréstimos', 'Jovens de clubes grandes que não entram nas contas deles', `${v.emprestimos.length} jogadores`)}${tabelaEmpr(filtrar(v.emprestimos, ui))}</section>`;
  if (ui.tab === 'livres') return cab + filtros(v, ui) + `<section class="c">${painel('livre', 'Jogadores livres', 'Sem custo de transferência; o salário pedido desce com os meses sem clube', `${v.livres.length} jogadores`)}${tabelaLivres(filtrar(v.livres, ui))}</section>`;
  if (ui.tab === 'pesquisa') return cab + filtros(v, ui) + `<section class="c">${painel('jogador', 'Pesquisa', 'Todos os jogadores que os teus olheiros conhecem (conhecimento ≥ 25%)', `${v.conhecidos.length} jogadores`)}${tabelaConhecidos(filtrar(v.conhecidos, ui))}</section>`;
  if (ui.tab === 'short') return cab + `<section class="c">${painel('jogador', 'Shortlist', 'Os teus alvos: os olheiros observam-nos todas as semanas e o conhecimento sobe', `${v.shortlist.length} jogadores`)}${tabelaConhecidos(v.shortlist)}</section>`;
  if (ui.tab === 'ofertas') return cab + htmlOfertas(v);
  if (ui.tab === 'vender') return cab + htmlListados(v.noMercado) + `<section class="c">${painel('troca', 'Os meus jogadores', 'Põe à venda quem queres vender: os outros clubes vêem-no na lista de transferências', `${v.meus.filter((x) => x.listado).length} à venda`)}<div class="tab-wrap"><table><thead><tr><th>Jogador</th><th>Pos.</th><th class="r">OVR</th><th class="r">Valor</th><th class="r"></th></tr></thead><tbody>${v.meus.map((x) => `<tr class="clic" data-jogador="${x.id}"><td><b>${esc(x.nome)}</b>${x.listado ? ' <span class="chip info">à venda</span>' : ''}${x.emprestar ? ' <span class="chip info">para empréstimo</span>' : ''}${x.vendivelEm ? ` <span class="chip">vendável a ${x.vendivelEm}</span>` : ''}${x.partilha ? `<small class="parte-nota">Futura venda: ${esc(titularesPartilha(x.partilha))}</small>` : ''}</td><td>${x.pos}</td><td class="r"><span class="ovr ${corOvr(x.ovr)}">${x.ovr}</span></td><td class="r">${fM(x.valor)}</td><td class="r"><button class="btn" data-listar="${x.id}:${x.listado ? 0 : 1}" ${x.vendivelEm && !x.listado ? `disabled title="Contratado há menos de 6 meses: vendável a partir de ${x.vendivelEm}"` : ''}>${x.listado ? 'Retirar da venda' : 'Pôr à venda'}</button> ${x.emprestado ? '' : `<button class="btn" data-emprestar="${x.id}:${x.emprestar ? 0 : 1}">${x.emprestar ? 'Retirar do empréstimo' : 'Emprestar'}</button>`}</td></tr>`).join('')}</tbody></table></div></section>`;
  const curta = (l: LinhaMercado[], col: string) => `<div class="tab-wrap"><table><thead><tr><th>Jogador</th><th>Clube</th><th>Pos.</th><th>OVR</th><th class="r">${col}</th></tr></thead><tbody>${l.slice(0, 5).map((x) => `<tr class="clic" data-jogador="${x.id}"><td><b>${esc(x.nome)}</b></td><td>${clubeC(x)}</td><td>${x.pos}</td><td>${ovrN(x.ovr)}</td><td class="r">${col === 'Preço' ? (x.preco ? fM(x.preco) : '—') : pct(x.emprestimoSalario ?? 0.5)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhum.</td></tr>'}</tbody></table></div>`;
  return cab + `<div class="grelha">
    ${nRec ? `<section class="c s12"><div class="linha-kv"><span><span class="chip mau"><span class="pt"></span>Decisão</span> ${nRec} oferta${nRec > 1 ? 's' : ''} por jogadores teus à espera de resposta</span><button class="btn prim" data-tabm="ofertas">Responder</button></div></section>` : ''}
    <section class="c s12">${painel('livre', 'Jogadores livres', 'Contratar sem custo de transferência', `${v.livres.length} jogadores`)}${tabelaLivres(v.livres.slice(0, 5))}</section>
    <section class="c s6">${painel('troca', 'Transferências', 'Listados por outros clubes', `${v.listados.length} jogadores`)}${curta(v.listados, 'Preço')}<button class="btn" style="margin-top:10px" data-tabm="transf">Ver todas as transferências</button></section>
    <section class="c s6">${painel('troca', 'Empréstimos', 'Disponíveis para empréstimo', `${v.emprestimos.length} jogadores`)}${curta(v.emprestimos, 'Salário')}<button class="btn" style="margin-top:10px" data-tabm="empr">Ver todos os empréstimos</button></section>
    ${negociacoesFeitas(v)}
  </div>`;
}

function negociacoesFeitas(v: VistaMercado) {
  return `<section class="c s12"><h2>As tuas negociações</h2>${v.feitas.length ? v.feitas.map((n) => `<div class="linha-kv clic" data-neg-abrir="${n.id}"><span><b>${esc(n.nome)}</b> <span class="muted">${esc(n.clube)} · ${({ transferencia: 'compra', emprestimo: 'empréstimo', livre: 'livre', clausula: 'cláusula', renovacao: 'renovação', pre_contrato: 'pré-contrato', opcao: 'opção de compra', novo_contrato: 'novo contrato' } as Record<string, string>)[n.tipo]}</span></span><span class="chip ${n.fase === 'concluida' ? 'bom' : ['rompeu', 'rompeu_jogador', 'falhou', 'desistiu'].includes(n.fase) ? 'mau' : 'aviso'}">${n.texto}</span></div>`).join('') : '<div class="rot">Ainda não negociaste nenhum jogador. Abre a ficha de um jogador ou usa as listas acima.</div>'}</section>`;
}

/** Contra-proposta a um pedido de empréstimo (17/12/2026): duração, % do salário e cláusula de compra. */
function contraEmprestimo(o: VistaMercado['recebidas'][number]) {
  const t = o.emprestimo!, id = o.negocio;
  const meses = t.meses ?? (t.duracoes.includes(12) ? 12 : t.duracoes[0] ?? 12);
  const opc = (vals: (number | string)[], sel: number | string, txt: (x: never) => string) => vals.map((x) => `<option value="${x}" ${x === sel ? 'selected' : ''}>${txt(x as never)}</option>`).join('');
  const sal = Math.min(1, Math.round(t.salario * 10) / 10);
  const cl = !t.opcao ? 'sem' : t.obrigacao ? 'obrigatoria' : 'opcional';
  return `<span class="contra-emp"><select data-emp-meses="${id}" aria-label="Duração">${opc(t.duracoes, meses, (m: number) => duracaoTxt(m))}</select><select data-emp-sal="${id}" aria-label="Salário pago por eles">${opc([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], sal, (x: number) => `pagam ${Math.round(x * 100)}%`)}</select><select data-emp-cl="${id}" aria-label="Cláusula de compra">${opc(['sem', 'opcional', 'obrigatoria'], cl, (x: string) => x === 'sem' ? 'sem cláusula' : x === 'opcional' ? 'opção de compra' : 'obrigação de compra')}</select><input class="inp-eur" data-emp-op="${id}" inputmode="numeric" value="${fE(t.opcao || Math.round(o.valor * 1.2 / 1e5) * 1e5)}" aria-label="Valor da cláusula de compra"><button class="btn" data-resp="${id}:contra-emp" ${t.duracoes.length ? '' : 'disabled'}>Contra-proposta</button></span>`;
}

const contraSugerida = (o: VistaMercado['recebidas'][number]) => Math.round(Math.max(o.oferta * 1.2, o.valor) / 1e5) * 1e5;

function htmlOfertas(v: VistaMercado) {
  const tipo: Record<string, string> = { transferencia: 'compra', emprestimo: 'empréstimo', clausula: 'cláusula de rescisão', pre_contrato: 'pré-contrato', livre: 'livre', formacao: 'formação' };
  return `<div class="grelha"><section class="c s6"><h2>Recebidas</h2>${v.recebidas.length ? v.recebidas.map((o) => `<div class="oferta">
      <div class="linha-kv"><span>${escudo(o.cores, 18)} <b>${esc(o.comprador)}</b> · ${tipo[o.tipo] ?? o.tipo}${o.tipo === 'emprestimo' ? (o.emprestimo ? ` · <b>${esc(o.emprestimo.texto)}</b>` : '') : ` · <b>${fM(o.oferta)}</b>`} por <span class="clic" data-jogador="${o.jogador}"><b>${esc(o.nome)}</b></span> <span class="muted">${o.pos}${o.valor ? ` · valor ${fM(o.valor)}` : ''}</span></span><span class="chip ${o.aguarda ? 'mau' : o.estado === 'concluído' ? 'bom' : ''}">${esc(o.estado)}</span></div>
      ${o.pressao && o.aguarda ? `<div class="rot"><span class="chip aviso">Quer sair</span> ${esc(o.nome)} quer ir para o ${esc(o.comprador)} e pressiona para ser vendido: recusar baixa-lhe a moral.</div>` : ''}
      ${o.estado.startsWith('falhou') ? '' : htmlPartilha(o.partilha, o.tipo === 'emprestimo' ? o.emprestimo?.opcao ?? 0 : o.oferta, o.tipo === 'emprestimo' ? 'Opção de compra' : 'Oferta')}
      ${o.aguarda && o.partilha && o.tipo !== 'emprestimo' ? `<div class="rot parte-contra" aria-live="polite">Com a contra-proposta ficas com <b data-contra-fica="${o.negocio}" data-f="${1 - o.partilha.total}">${fM(ficaPartilha(o.partilha, contraSugerida(o)))}</b>.</div>` : ''}
      ${o.aguarda ? `<div class="oferta-acoes"><button class="btn" data-resp="${o.negocio}:recusar">Recusar</button>${o.tipo !== 'emprestimo' ? `<input class="inp-eur" data-contra-val="${o.negocio}" inputmode="numeric" value="${fE(contraSugerida(o))}" aria-label="Contra-proposta em euros"><button class="btn" data-resp="${o.negocio}:contra">Contra-proposta</button>` : o.emprestimo ? contraEmprestimo(o) : ''}<button class="btn prim" data-resp="${o.negocio}:aceitar">Aceitar</button></div>` : ''}
      ${o.rondas.length ? `<div class="rot">${o.rondas.map(esc).join('<br>')}</div>` : ''}</div>`).join('') : '<div class="rot">Nenhuma oferta por jogadores teus. As ofertas esperam pela tua resposta até 2 semanas.</div>'}</section>
    ${negociacoesFeitas(v).replace('c s12', 'c s6').replace('As tuas negociações', 'Feitas')}</div>`;
}

// ---------------------------------------------------------------- Negociação

export interface RascNeg { valor: number; vendaFutura: number; parcelas: string; troca: string | null; salarioEmp: number; opcao: number; obrigacao: boolean; meses: number; contrato: PropostaJogador | null }

/** Duração de um empréstimo em texto (6 meses, 1 ano, 18 meses, 2 anos). */
export function duracaoTxt(meses: number) { return meses === 12 ? '1 ano' : meses === 24 ? '2 anos' : `${meses} meses`; }

export function rascunhoInicial(v: VistaNegociacao): RascNeg {
  const n = v.neg;
  const uc = n.ultimaClube, uj = n.ultimaJogador;
  const pe = n.pede, ex = v.exigeClube, exj = pe?.exige;
  // Com exigências (18/12/2026), o rascunho já as cumpre (venda futura e parcela à vista); o resto fica como estava.
  const parc0 = uc?.parcelas ?? 'vista', pv = v.parcelas.find((x) => x.id === parc0);
  const parcelas = ex?.vista && pv && pv.n > 0 && pv.vista < ex.vista ? (v.parcelas.find((x) => x.n > 0 && x.vista >= ex.vista)?.id ?? 'vista') : parc0;
  const ct = uj ? { ...uj, bonus: uj.bonus ? { ...uj.bonus } : null } : null;
  if (ct && exj) {
    if (exj.premio) ct.premio = Math.max(ct.premio, exj.premio);
    if (exj.bonus && !(ct.bonus && ct.bonus.tipo === exj.bonus.tipo && ct.bonus.modo === 'Por cada' && ct.bonus.valor >= exj.bonus.valor)) ct.bonus = { tipo: exj.bonus.tipo, modo: 'Por cada', n: 10, valor: exj.bonus.valor };
    if (exj.clausula) ct.clausula = exj.clausula.obrigatoria ? (ct.clausula > 0 && ct.clausula <= exj.clausula.maximo ? ct.clausula : exj.clausula.maximo) : Math.min(ct.clausula, exj.clausula.maximo);
  }
  return {
    valor: uc?.valor ?? Math.round(n.pedido * 0.9 / 1e4) * 1e4, vendaFutura: Math.max(uc?.vendaFutura ?? 0, ex?.vendaFutura ?? 0), parcelas, troca: null,
    salarioEmp: n.emprestimo?.salario ?? v.emprestimo?.exigido ?? 0.5, opcao: n.emprestimo?.opcao ?? 0, obrigacao: !!n.emprestimo?.obrigacao,
    meses: n.emprestimo?.meses ?? (v.emprestimo?.duracoes.includes(12) ? 12 : v.emprestimo?.duracoes[0] ?? 12),
    contrato: ct ? ct : pe ? { papel: pe.papel, anos: 3, salario: Math.round(pe.salario * 0.85 / 1e4) * 1e4, premio: Math.round(pe.premio * 0.8 / 1e3) * 1e3, agente: pe.agente, clausula: n.clausulaInicial ?? 0, bonus: null } : null,
  };
}

export function htmlNegociacao(v: VistaNegociacao, r: RascNeg) {
  const n = v.neg, p = v.jogador;
  const ten = n.tensao, corT = ten >= 70 ? 'var(--mau)' : ten >= 45 ? 'var(--aviso)' : 'var(--bom)';
  const cab = `<div class="topo"><h1>Negociação</h1><span class="sub">${esc(p.nome)} · ${esc(v.vendedor)}</span><div class="direita"><button class="btn" data-voltar="1">‹ Voltar</button></div></div>`;
  // 31/12/2026: o director desportivo conduz a conversa até ao tecto que o presidente lhe dá.
  const D = v.director, campoD = (nome: string, rot: string, val: number) => `<label class="np-campo"><span>${rot}</span><input name="${nome}" inputmode="numeric" autocomplete="off" value="${fE(val)}"></label>`;
  const dir = D ? dobra('neg-director', `Deixar ${D.nome} negociar`, `<p class="muted">Ele regateia por ti e fecha se conseguir dentro destes limites. Se pedirem mais, a conversa fica em aberto e decides tu.</p>
      <div class="dd-tecto">${n.fase === 'clube' ? campoD('dd-preco', 'Até quanto pagar ao clube', D.preco) : ''}${campoD('dd-salario', 'Salário máximo por ano', D.salario)}<button class="btn prim" data-neg="director">Mandar negociar</button></div>`, { resumo: 'O director desportivo trata da conversa até ao teu limite' }) : '';
  const hist = `${dir}<section class="c s12"><h2>Histórico</h2>${n.historico.map((h) => `<div class="linha-kv"><span>${esc(h.texto)}</span></div>`).join('')}</section>`;
  const jog = `<div class="np-jog">${rosto(p.rosto, 54)}<div class="np-dados"><span>Idade: <b>${p.idade}</b></span><span><b>${p.pos}</b></span></div><div class="np-ovr"><span>OVR</span><b>${p.ovr[0] === p.ovr[1] ? p.ovr[0] : `${p.ovr[0]}–${p.ovr[1]}`}</b></div>${escudo(v.coresVendedor, 30)}</div>
    <div class="np-nome">${esc(p.nome.split(' ').slice(0, -1).join(' '))} <b>${esc(p.nome.split(' ').slice(-1)[0])}</b></div>`;
  const orc = `<div class="np-orc"><span style="width:28px;height:28px;display:grid;place-items:center;flex:none">${svg('financas')}</span><div><div class="np-l"><span>Orçamento de transferências</span><b>${fE(v.orcamento.transferencias)}</b></div><div class="np-l"><span>Folga salarial</span><b>${fE(v.orcamento.salarialLivre)}/ano</b></div></div></div>`;
  if (n.fase !== 'clube' && n.fase !== 'jogador') {
    const fim: Record<string, string> = { registo: 'Acordo fechado: faltam os exames médicos e o registo (na semana que vem).', concluida: ['renovacao', 'pre_contrato', 'opcao', 'novo_contrato'].includes(n.tipo) ? n.fala : `${p.nome} assinou pelo teu clube.`, rompeu: `${v.vendedor} terminou a negociação: a tensão chegou ao limite.`, rompeu_jogador: n.tipo === 'pre_contrato' && n.ronda <= 1 ? n.fala : n.tipo === 'novo_contrato' ? 'O agente terminou as conversas: fica com o contrato provisório.' : 'O agente terminou as conversas: o jogador não quer vir.', desistiu: 'Terminaste a negociação.', falhou: n.fala };
    return cab + `<div class="grelha"><section class="c s12"><div class="painel-cab"><span class="ic">${svg('troca')}</span><div><h3>${esc(fim[n.fase] ?? n.fala)}</h3><div class="rot">${esc(n.fala)}</div></div>${['rompeu', 'rompeu_jogador', 'desistiu', 'falhou'].includes(n.fase) ? `<button class="btn" style="margin-left:auto" data-negociar="${p.id}:${n.tipo}">Tentar de novo</button>` : ''}</div></section>${hist}</div>`;
  }
  const cena = (ops: string) => `<div class="neg2-cena"><img src="./img/negociacao-${n.ronda % 2 ? (n.fase === 'clube' ? 2 : 1) : (n.fase === 'clube' ? 1 : 2)}.jpg" alt="Negociação">
      <div class="neg2-tensao" title="Tensão da negociação"><span>Tensão</span><div class="barra"><i style="width:${ten}%;background:${corT}"></i></div></div>
      <div class="neg2-fala"><span class="chip info">${n.fase === 'jogador' ? 'Contrato · ' : ''}Ronda ${n.ronda}</span><span>${esc(n.fala)}</span></div>
      <div class="neg2-menu" role="group" aria-label="Acções da negociação"><span class="neg2-roda"></span><div class="neg2-ops">${ops}<button class="neg2-op fim" data-neg="desistir">Terminar negociação</button></div></div></div>`;
  if (n.fase === 'clube' && n.tipo === 'emprestimo') {
    const e = v.emprestimo!;
    // Termos negociáveis (17/12/2026): duração, % do salário e cláusula de compra (opcional ou obrigatória).
    const exigido = Math.min(1, e.exigido + e.porAnoExtra * Math.max(0, r.meses - 12) / 12);
    const opMin = r.obrigacao ? e.obrigacaoMinima : e.opcaoMinima;
    const ok = e.duracoes.includes(r.meses) && r.salarioEmp >= exigido - 1e-9 && (!r.opcao || r.opcao >= opMin);
    const clausula = !r.opcao ? 'sem' : r.obrigacao ? 'obrigatória' : 'opcional';
    return cab + `<div class="grelha"><section class="c s12 neg2">${cena(`<button class="neg2-op prim" data-neg="enviar" ${e.duracoes.length ? '' : 'disabled'}>Enviar pedido</button><button class="neg2-op" data-neg="meses">Duração: ${duracaoTxt(r.meses)}</button><button class="neg2-op" data-neg="salemp">Salário pago por ti: ${pct(r.salarioEmp)}</button><button class="neg2-op" data-neg="opcao">Cláusula de compra: ${clausula}</button>`)}
      <aside class="neg2-painel">${orc}<div class="np-tit">Pedido ao clube / <span>Empréstimo</span></div>${jog}
        <div class="np-l np-pad"><span>Duração</span><b>${duracaoTxt(r.meses)}</b></div>
        <div class="np-l np-pad"><span>Salário do jogador</span><b>${fE(p.salarioActual)}/ano</b></div>
        <div class="np-l np-pad"><span>Pagas</span><b>${pct(r.salarioEmp)} (${fE(p.salarioActual * r.salarioEmp)}/ano)</b></div>
        ${r.opcao ? `<label class="np-campo"><span>${r.obrigacao ? 'Obrigação' : 'Opção'} de compra</span><input data-eur="opcao" inputmode="numeric" value="${fE(r.opcao)}"></label>` : ''}
        <div class="np-dica ${ok ? 'bom' : ''}">${!e.duracoes.length ? 'O contrato do jogador acaba antes de qualquer empréstimo possível.' : !e.duracoes.includes(r.meses) ? `O contrato do jogador só permite até ${duracaoTxt(Math.max(...e.duracoes))}.` : ok ? 'O clube deve aceitar.' : r.salarioEmp < exigido - 1e-9 ? `Com ${duracaoTxt(r.meses)}, o clube quer que pagues pelo menos ${pct(exigido)} do salário.` : `A ${r.obrigacao ? 'obrigação' : 'opção'} de compra tem de ser pelo menos ${fE(opMin)}.`}</div></aside></section>${hist}</div>`;
  }
  if (n.fase === 'clube') {
    const troca = r.troca ? v.trocas.find((t) => t.id === r.troca) ?? null : null;
    const ex = v.exigeClube;
    const av = avaliarClube(n.pedido, { valor: r.valor, vendaFutura: r.vendaFutura, parcelas: r.parcelas, troca: troca ? 0 : null }, troca?.valor ?? 0, ex ? { vendaFutura: ex.vendaFutura, vista: ex.vista, troca: null } : null);
    const parc = v.parcelas.find((x) => x.id === r.parcelas)!;
    // Contra-proposta do clube (18/12/2026): o que exige e o jogador que pede na troca (aceitar = escolhê-lo e enviar).
    const exTxt = ex ? [ex.vendaFutura ? `${ex.vendaFutura}% de venda futura` : '', ex.vista ? `pelo menos ${Math.round(ex.vista * 100)}% à vista` : ''].filter(Boolean) : [];
    const exige = (exTxt.length || ex?.troca || v.recusadas.length) ? `<div class="np-sec"><span class="np-ic">!</span>Exigências do clube</div>
        ${exTxt.length ? `<div class="np-l np-pad"><span>Exige</span><b>${esc(exTxt.join(' · '))}</b></div>` : ''}
        ${ex?.troca ? `<div class="np-l np-pad"><span>Pede na troca</span><b>${esc(ex.troca.nome)} (${fM(ex.troca.valor)})</b></div>${r.troca === ex.troca.id ? '' : `<button class="btn" style="margin:4px 0 8px" data-neg="aceitar-troca">Aceitar ${esc(ex.troca.nome)} na troca</button>`}` : ''}
        ${v.recusadas.length ? `<div class="np-l np-pad"><span>Recusados na troca</span><b>${esc(v.recusadas.join(', '))}</b></div>` : ''}` : '';
    return cab + `<div class="grelha"><section class="c s12 neg2">${cena(`<button class="neg2-op prim" data-neg="enviar">Enviar proposta</button><button class="neg2-op" data-neg="venda">Venda futura: ${r.vendaFutura}%</button><button class="neg2-op" data-neg="parcelas">Pagamento: ${esc(parc.nome.toLowerCase())}</button>`)}
      <aside class="neg2-painel">${orc}<div class="np-tit">Proposta ao clube / <span>Compra</span></div>${jog}
        <div class="np-l np-pad"><span>Valor de mercado</span><b>${fE(p.valor)}</b></div>
        <div class="np-l np-pad"><span>O clube pede</span><b>${fE(n.pedido)}</b></div>${n.conselho ? `<div class="np-l np-pad"><span>O nosso director acha justo</span><b>${fE(n.conselho[0])} a ${fE(n.conselho[1])}</b></div>` : ''}
        ${exige}
        <div class="np-sec"><span class="np-ic">⇄</span>Troca de jogador</div>
        <label class="np-campo"><span>Jogador do teu plantel (conta ${80}% do valor)</span><select data-troca="1"><option value="">Nenhum</option>${v.trocas.map((t) => `<option value="${t.id}" ${t.id === r.troca ? 'selected' : ''}>${esc(t.nome)} · ${t.pos} · ${fM(t.valor)}</option>`).join('')}</select></label>
        <div class="np-sec"><span class="np-ic">€</span>Financeiro</div>
        <div class="np-l np-pad"><span>Venda futura</span><b>${r.vendaFutura ? `${r.vendaFutura}%` : '—'}</b></div>
        <div class="np-l np-pad"><span>Pagamento</span><b>${esc(parc.nome)}</b></div>
        <label class="np-soma"><span>Valor da transferência</span><input data-eur="valor" inputmode="numeric" autocomplete="off" value="${fE(r.valor)}" aria-label="Valor da transferência em euros"></label>
        <div class="np-dica ${av.ok ? 'bom' : ''}" id="neg-dica">${av.faltas.length ? `Falta: ${esc(av.faltas.join(' e '))}.` : av.ok ? `O clube deve aceitar${troca && troca.id !== ex?.troca?.id ? ` (se quiser ${esc(troca.nome)} na troca)` : ''}.` : `Abaixo do que o clube exige (${fE(Math.ceil(av.exigido - av.troca))}).`}</div></aside></section>${hist}</div>`;
  }
  const ct = r.contrato!, pe = n.pede!;
  const av = avaliarJogador(pe, ct, p.valor, v.posicao);
  const eur = (k: string, rot: string, val: number) => `<label class="np-campo"><span>${rot}</span><input data-eur="${k}" inputmode="numeric" autocomplete="off" value="${fE(val)}"></label>`;
  const b = ct.bonus, fimR = v.fimRenovacao?.[v.anos.indexOf(ct.anos)];
  // Na renovação os anos somam-se ao contrato actual (27/12/2026): mostra-se até quando fica.
  const dur = `${fimR ? '+' : ''}${ct.anos} ${ct.anos === 1 ? 'ano' : 'anos'}${fimR ? ` (até ${fimR})` : ''}`;
  return cab + `<div class="grelha"><section class="c s12 neg2">${cena(`<button class="neg2-op prim" data-neg="enviar">Enviar proposta</button><button class="neg2-op" data-neg="papel">Papel: ${ct.papel}</button><button class="neg2-op" data-neg="anos">Duração: ${dur}</button><button class="neg2-op" data-neg="clausula">Cláusula de rescisão: ${ct.clausula ? 'sim' : 'não'}</button><button class="neg2-op" data-neg="bonus">Bónus por objectivos: ${b ? 'sim' : 'não'}</button>`)}
    <aside class="neg2-painel">${orc}<div class="np-tit">${n.tipo === 'renovacao' ? 'Renovação' : n.tipo === 'pre_contrato' ? 'Pré-contrato' : n.tipo === 'opcao' ? `Opção de compra (${fM(n.acordo)})` : n.tipo === 'novo_contrato' ? 'Novo contrato' : 'Proposta ao jogador'} / <span>Contrato</span></div>${jog}
      <div class="np-l np-pad"><span>Salário actual</span><b>${p.salarioActual ? `${fE(p.salarioActual)}/ano` : '—'}</b></div>
      <div class="np-sec"><span class="np-ic">✎</span>Contrato</div>
      <div class="np-l np-pad"><span>Papel no plantel</span><b>${ct.papel} <small class="muted">(pede ${pe.papel})</small></b></div>
      <div class="np-l np-pad"><span>Duração</span><b>${dur}</b></div>
      ${ct.clausula ? eur('clausula', 'Cláusula de rescisão', ct.clausula) : ''}
      <div class="np-sec"><span class="np-ic">€</span>Financeiro</div>
      <label class="np-soma"><span>Salário por ano <small class="muted">(pede ${fE(pe.salario)})</small></span><input data-eur="salario" inputmode="numeric" autocomplete="off" value="${fE(ct.salario)}" aria-label="Salário anual em euros"><small class="np-sem">${fE(Math.round(ct.salario / 52 / 10) * 10)}/semana</small></label>
      <div class="np-sec"><span class="np-ic">+</span>Condições adicionais</div>
      ${eur('premio', `Prémio de assinatura <small class="muted">(pede ${fE(pe.premio)})</small>`, ct.premio)}
      ${eur('agente', `Taxa do agente <small class="muted">(pede ${fE(pe.agente)})</small>`, ct.agente)}
      ${b ? `<div class="np-bonus"><span class="rot">Bónus (opcional, difícil de cumprir)</span><div class="np-bonus-l"><button class="btn" data-neg="bmodo">${b.modo}</button>${b.modo === 'Ao chegar a' ? `<button class="btn" data-neg="bn">${b.n}</button>` : ''}<button class="btn" data-neg="btipo">${b.tipo.toLowerCase()}</button></div>
        ${eur('bonus', b.modo === 'Por cada' ? `Valor por cada ${({ Golos: 'golo', Jogos: 'jogo', 'Assistências': 'assistência', 'Jogos sem sofrer golos': 'jogo sem sofrer golos' } as Record<string, string>)[b.tipo]}` : `Valor ao chegar a ${b.n} ${b.tipo.toLowerCase()}`, b.valor)}</div>` : ''}
      ${pe.exige ? `<div class="np-l np-pad"><span>O agente exige</span><b>${esc(faltasJogador(pe.exige, { ...ct, premio: 0, clausula: pe.exige.clausula?.obrigatoria ? 0 : Infinity, bonus: null }).join(' · '))}</b></div>` : ''}
      <div class="np-dica ${av.ok ? 'bom' : ''}" id="neg-dica">${av.bonusInvalido ? 'Jogos sem sofrer golos é só para guarda-redes e defesas.' : !av.agenteOk ? 'O agente não aceita uma taxa tão baixa.' : av.faltas.length ? `Falta: ${esc(av.faltas.join(' e '))}.` : av.ok ? 'O jogador deve aceitar.' : 'O jogador espera mais.'}</div>
    </aside></section>${hist}</div>`;
}

// ---------------------------------------------------------------- Academia e Recrutamento

export interface UiAcademia { ala: 'academia' | 'scouting'; tab: string; escJ: number; tabJ: string; pais: string; posicao: string; /** Duração da missão em meses (24/12/2026). */ semanas: number; miIdade?: number; miPerfil?: string; miOlheiro?: string; zoom: string; excedente: string[] | null; ligasScout: string[] | null;
  /** Prompt 16, Bloco B: filtros da caixa de conselhos, ano da NXGN e conselho com a opinião do treinador aberta. */
  cfPos?: string; cfIdade?: string; cfPais?: string; cfOrc?: string; nxAno?: number; verTr?: number | null;
  /** Conselhos dos olheiros (28/12/2026): caixa aberta, conselho aberto e quantos se mostram. */
  consAberta?: boolean; consItem?: number | null; consN?: number }

function cabAcademia(ui: UiAcademia) {
  return `<div class="topo"><h1>Academia e Recrutamento</h1></div><div class="filtros"><div class="seg" role="group">${([['academia', 'Academia'], ['scouting', 'Departamento de scouting']] as const).map(([k, t]) => `<button data-ala="${k}" class="${k === ui.ala ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
}

const chefeSn = (on: boolean, valor: string, rot: string, sub: string) => `<button class="dd-auto ${on ? 'on' : ''}" data-chefe-juv="${valor}" aria-pressed="${on}"><i></i><span><b>${rot}</b><small>${sub}</small></span></button>`;

export function htmlAcademia(v: VistaAcademia, ui: UiAcademia) {
  const tabs = ['Percurso', 'Intake', 'Competições'];
  const foto = `<section class="c s12" style="padding:0;overflow:hidden;position:relative"><div style="position:relative;width:100%;aspect-ratio:1024/400;max-height:320px;overflow:hidden"><img src="./img/academia.jpg" alt="Academia" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 26%"></div><div style="position:absolute;left:16px;bottom:14px;background:rgba(11,13,16,.75);padding:8px 12px;border-radius:10px"><div class="num" style="font-size:22px">Academia · nível ${v.nivelAcademia}</div><div class="rot">Intake, Sub-18 e Sub-21</div></div></section>`;
  let corpo = '';
  if (ui.tab === 'Intake') {
    corpo = `<section class="c s12 intake-caixa"><div><h2>Intake${v.intake.data ? ` de ${v.intake.data}` : ''}</h2><div class="rot">${v.intake.jogadores.length ? `${v.intake.jogadores.length} jovens chegaram à academia e entraram no Sub-18. Relatório do chefe da academia.` : 'O próximo intake chega em Junho.'}</div></div>
      <div class="intake-grelha">${v.intake.jogadores.map((x) => `<div class="intake-j clic" data-jogador="${x.id}">${rosto(x.rosto, 56)}<div><b>${esc(x.nome)}</b><div class="rot">${x.pos} · ${x.idade} anos · ${x.altura} cm · ${x.peso} kg</div><div class="intake-n"><span>OVR <b>${x.ovr[0]}–${x.ovr[1]}</b></span><span>PT <b>${x.pt[0]}–${x.pt[1]}</b></span></div><span class="chip ${x.tom}">${esc(x.personalidade)}</span></div></div>`).join('')}</div>
      <div class="rot" style="margin-top:8px">Os intervalos estreitam com a qualidade de avaliação do chefe da academia e com os jogos.</div></section>`;
  } else if (ui.tab === 'Competições') {
    const t: TabelaJuvenil | undefined = v.ligas[ui.escJ];
    corpo = `<div class="filtros s12"><div class="seg" role="group">${v.ligas.map((l, i) => `<button data-escj="${i}" class="${i === ui.escJ ? 'on' : ''}">${l.nome}</button>`).join('')}</div><div class="seg" role="group">${['Classificação', 'Playoff', 'Resultados', 'Estatísticas'].map((x) => `<button data-tabj="${x}" class="${x === ui.tabJ ? 'on' : ''}">${x}</button>`).join('')}</div><span class="rot" style="flex-basis:100%">1.ª e 2.ª divisão juntas · uma volta${t ? ` (${t.jornadas} jornadas)` : ''} · os 8 primeiros vão ao playoff em Maio · simulada em segundo plano.</span></div>`;
    if (!t) corpo += '<section class="c s12"><div class="rot">O clube não tem liga neste escalão (3.ª e 4.ª divisão jogam amigáveis).</div></section>';
    else if (ui.tabJ === 'Resultados') corpo += `<section class="c s12"><h2>Jornada ${t.jornada} de ${t.jornadas}</h2>${t.resultados.map((x) => `<div class="linha-kv ${x.meu ? 'meu-l' : ''}"><span>${esc(x.casa)}</span><b class="num" style="font-size:18px">${x.gc} – ${x.gf}</b><span style="text-align:right">${esc(x.fora)}</span></div>`).join('') || '<div class="rot">Ainda não houve jornadas.</div>'}</section>`;
    else if (ui.tabJ === 'Estatísticas') corpo += `<section class="c s12"><h2>Os nossos jogadores · ${t.nome}</h2><div class="tab-wrap"><table><thead><tr><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th class="r">J</th><th class="r">G</th><th class="r">A</th><th class="r">Nota</th></tr></thead><tbody>${t.estatisticas.map((p) => `<tr class="clic" data-jogador="${p.id}"><td><b>${esc(p.nome)}</b></td><td>${p.pos}</td><td class="r">${p.idade}</td><td class="r">${p.jogos}</td><td class="r">${p.golos}</td><td class="r">${p.assist}</td><td class="r">${p.nota ? String(p.nota).replace('.', ',') : '—'}</td></tr>`).join('')}</tbody></table></div></section>`;
    else if (ui.tabJ === 'Playoff') {
      const q = t.linhas.length >= 8 ? [[0, 7], [3, 4], [1, 6], [2, 5]].map(([a, b]) => [t.linhas[a], t.linhas[b]]) : [];
      const eq = (x: TabelaJuvenil['linhas'][number]) => `<div class="po-eq ${x.meu ? 'meu-l' : ''}"><span class="rot">${x.pos}.º</span>${escudo(x.cores, 14)}<span>${esc(x.clube)}</span></div>`;
      corpo += t.playoff.length ? `<section class="c s12"><h2>Playoff${t.campeao ? ` · campeão: ${esc(t.campeao)}` : ''}</h2>${t.playoff.map((x) => `<div class="linha-kv"><span class="muted">${x.fase}</span><span>${esc(x.casa)} <b class="num">${x.gc} – ${x.gf}</b>${x.pen ? ` <span class="muted">(${x.pen[0]}–${x.pen[1]} g.p.)</span>` : ''} ${esc(x.fora)}</span></div>`).join('')}</section>`
        : `<section class="c s12"><h2>Playoff · Maio</h2><div class="rot" style="margin-bottom:10px">Se a fase regular acabasse hoje. Quartos e meias a uma mão, em casa do melhor classificado; final em campo neutro.</div><div class="playoff"><div class="po-col"><div class="rot">Quartos de final</div>${q.map(([a, b]) => `<div class="po-jogo">${eq(a)}${eq(b)}</div>`).join('')}</div><div class="po-col"><div class="rot">Meias-finais</div>${[0, 1].map(() => '<div class="po-jogo vazio"><div class="po-eq">—</div><div class="po-eq">—</div></div>').join('')}</div><div class="po-col"><div class="rot">Final</div><div class="po-jogo vazio"><div class="po-eq">—</div><div class="po-eq">—</div></div></div></div></section>`;
    } else corpo += `<section class="c s12"><h2>${t.nome} · jornada ${t.jornada} de ${t.jornadas}</h2><div class="tab-wrap"><table><thead><tr><th class="r">#</th><th>Clube</th><th class="r so-l">J</th><th class="r so-l">V</th><th class="r so-l">E</th><th class="r so-l">D</th><th class="r" title="Golos marcados">GM</th><th class="r" title="Golos sofridos">GS</th><th class="r">DG</th><th class="r">Pts</th></tr></thead><tbody>${t.linhas.map((x, i) => `<tr class="${x.meu ? 'meu' : ''} ${i === 7 ? 'corte-po' : ''}"><td class="r">${i < 8 ? `<span class="po-pos">${x.pos}</span>` : x.pos}</td><td><span style="display:inline-flex;gap:8px;align-items:center">${escudo(x.cores, 16)}${esc(x.clube)}${x.div === 2 ? '<span class="rot">2.ª</span>' : ''}</span></td><td class="r so-l">${x.j}</td><td class="r so-l">${x.v}</td><td class="r so-l">${x.e}</td><td class="r so-l">${x.d}</td><td class="r">${x.gm}</td><td class="r">${x.gs}</td><td class="r">${x.dg > 0 ? '+' : ''}${x.dg}</td><td class="r"><b>${x.pts}</b></td></tr>`).join('')}</tbody></table></div></section>`;
  } else {
    const c = v.contagens;
    const cad: [string, string, string, string, string][] = [['Intake', 'Junho', `${c.intake} jovens no último`, 'Os melhores entram no Sub-18', 'Intake'], ['Sub-18', `${c.sub18}/${c.maxSub18}`, '15–18 anos', 'Contrato profissional aos 18', 'sub18'], ['Sub-21', `${c.sub21}/${c.maxSub21}`, '19–21 anos', 'Até 3 podem ter mais de 21', 'sub21'], ['Equipa principal', `${c.principal}`, 'Plantel sénior', 'Os melhores sobem quando estão prontos', 'principal']];
    const ex = v.excedente;
    corpo = `<section class="c s12"><h2>O percurso de um jovem</h2><div class="cadeia">${cad.map(([t, n, a, d, ir], i) => `${i ? '<span class="cad-seta">›</span>' : ''}<button class="cad" data-cad="${ir}"><b>${t}</b><span class="num">${n}</span><small>${a}</small><span class="rot">${d}</span></button>`).join('')}</div>
      <div class="rot" style="margin-top:10px">As ligas Sub-18 e Sub-21 dão os minutos que fazem os jovens evoluir. Ao Sub-21 sobem sozinhos ou por tua ordem; à equipa principal, só por tua decisão.</div></section>
    ${v.abordagens.length ? `<section class="c s12"><h2>Outros clubes atrás dos nossos jovens</h2>${v.abordagens.map((a) => `<div class="abo-j"><button class="st-p st-traz" data-jogador="${esc(a.jogador)}"><span class="st-pn"><b>${esc(a.nome)}</b><small>${a.pos} · ${a.idade} anos · vai ser abordado pelo ${esc(a.clube)} · decide até ${a.prazo}</small></span><b class="num">${a.ovr}</b></button>${htmlAbordagem(a)}</div>`).join('')}</section>` : ''}
    <section class="c s12"><h2>O chefe da formação trata sozinho</h2>${v.chefe.nome ? `<div class="dd-autos">${chefeSn(v.chefe.promover, `${v.chefe.promover ? 0 : 1}:${v.chefe.renovar ? 1 : 0}`, 'Subir do Sub-18 ao Sub-21', 'Quem já tem nível, ou quando falta gente')}${chefeSn(v.chefe.renovar, `${v.chefe.promover ? 1 : 0}:${v.chefe.renovar ? 0 : 1}`, 'Renovar jovens', 'Os que têm futuro e acabam contrato dentro de um ano')}</div>` : '<p class="muted">O clube não tem chefe de desenvolvimento juvenil. Contrata um em Staff para ele subir e renovar jovens.</p>'}</section>
    ${ex ? `<section class="c s12"><h2>Decisão: jogadores a mais nos escalões</h2><div class="rot">A academia propõe a saída destes ${ex.jogadores.length}. Também podes promover, emprestar ou vender quem quiseres.${ex.prazo ? ` Sem decisão até ${ex.prazo}, a academia resolve: sobe quem já tem nível e liberta os outros.` : ''}</div>
      ${ex.jogadores.map((x) => `<label class="linha-kv"><span><input type="checkbox" data-exc="${x.id}" ${!ui.excedente || ui.excedente.includes(x.id) ? 'checked' : ''}> <b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade} anos · OVR ${x.ovr} · PT ${x.pot[0]}–${x.pot[1]}</span><div class="rot">${esc(x.motivo)}</div></span></label>`).join('')}
      <button class="btn prim" style="margin-top:10px" data-exc-decidir="1">Libertar os marcados</button></section>` : ''}
    <section class="c s12"><h2>Prontos para subir</h2>${v.prontos.length ? v.prontos.map((p) => `<div class="linha-kv"><span class="nome-av clic" data-jogador="${p.id}">${rosto(p.rosto, 28)}<span><b>${esc(p.nome)}</b><div class="rot">${p.pos} · ${p.idade} anos · OVR ${p.ovr} · ${p.escalao === 'sub21' ? 'Sub-21' : 'Sub-18'} → ${p.para}</div></span></span><button class="btn prim" data-promover="${p.id}" data-nome="${esc(p.nome)}" data-para="${p.para === 'Sub-21' ? 'o Sub-21' : 'a equipa principal'}">Promover</button></div>`).join('') : '<div class="rot">O gestor não sugere promoções por agora.</div>'}</section>`;
  }
  return cabAcademia(ui) + `<div class="grelha">${foto}<div class="s12 filtros"><div class="seg" role="group">${tabs.map((t) => `<button data-tabacad="${t}" class="${t === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>${corpo}</div>`;
}

export function htmlScouting(v: VistaScouting, ui: UiAcademia, shortlist: LinhaMercado[]) {
  const disponiveis = (m: VistaScouting['missoes'][number]) => m.relatorio.filter((x) => x.estado === 'disponivel').length;
  const emMissao = v.missoes.filter((m) => m.estado === 'em curso').length, porVer = v.missoes.reduce((t, m) => t + disponiveis(m), 0);
  const kpi = (n: string | number, t: string) => `<span><b>${n}</b><small>${t}</small></span>`;
  const topo = `<section class="c s12 sc-topo"><img src="./img/scouting.jpg" alt=""><div class="sc-topo-t"><h1>Departamento de scouting</h1><div class="sc-kpis">${kpi(`${v.recrutamento}/10`, 'nível')}${kpi(v.equipa.length, v.equipa.length === 1 ? 'olheiro' : 'olheiros')}${kpi(emMissao, 'em missão')}${kpi(porVer, 'jovens à espera')}</div></div></section>`;
  const pais = v.paises.find((p) => p.codigo === ui.pais) ?? v.paises[0];
  const emCurso = new Set(v.missoes.filter((m) => m.estado === 'em curso').map((m) => m.pais));
  const livre = v.olheirosJovensLivres > 0;
  const mapa = `<div class="mapa-wrap"><svg class="mapa" viewBox="${ZOOM_MAPA[ui.zoom] ?? ZOOM_MAPA.Mundo}" role="img" aria-label="Mapa-mundo: países onde o olheiro de jovens pode ir">${MAPA_MUNDO.map(([n, d, cod]) => { const p = cod ? v.paises.find((x) => x.codigo === cod) : null; return p ? `<path d="${d}" class="pais-el ${p.codigo === ui.pais ? 'sel' : ''} ${emCurso.has(p.codigo) ? 'curso' : ''}" data-mpais="${p.codigo}" tabindex="0"><title>${esc(p.nome)} · ${fE(p.custoSemana)}/semana</title></path>` : `<path d="${d}" class="pais-no"><title>${esc(n)}: sem rede de scouting</title></path>`; }).join('')}</svg>
    <div class="mapa-zoom seg" role="group">${Object.keys(ZOOM_MAPA).map((z) => `<button data-zoom="${z}" class="${z === ui.zoom ? 'on' : ''}">${z}</button>`).join('')}</div>
    <div class="mapa-leg"><span><i class="el"></i>Elegível</span><span><i class="sl"></i>Escolhido</span><span><i class="cu"></i>Missão em curso</span></div></div>`;
  const olh = v.olheirosLivres.find((o) => o.id === ui.miOlheiro) ?? v.olheirosLivres[0], prev = olh?.previsoes[pais.codigo];
  const ligasSel = ui.ligasScout ?? v.atribuicao.map((x) => x.id);
  const semNada = (t: string) => `<div class="rot">${t}</div>`;
  // 31/12/2026 (pedido do utilizador): tudo em blocos que abrem e fecham, por assunto; cada missão é um bloco.
  const missao = (m: VistaScouting['missoes'][number]) => {
    const n = disponiveis(m), curso = m.estado === 'em curso';
    return dobra(`sc-mis-${m.id}`, `${m.paisNome}${m.posicao && m.posicao !== 'Todas' ? ` · ${m.posicao}` : ''}`, `<div class="rot">${m.olheiro ? `${esc(m.olheiro)} · ` : ''}${m.filtro ? `${esc(m.filtro)} · ` : ''}custo ${fE(m.custo)}</div>${htmlRelatorioJovens(m)}${curso ? '' : `<button class="btn mini" data-eliminar-missao="${m.id}" style="margin-top:10px">Eliminar o relatório</button>`}`,
      { classe: 'sc-mis', resumo: `${m.meses ? `${m.relatorios} de ${m.meses} ${m.meses === 1 ? 'relatório' : 'relatórios'}` : `${m.semanas} semanas`} · ${curso ? (m.proximo ? `próximo a ${m.proximo}` : `regressa a ${m.fim}`) : `concluída a ${m.fim}`}`, chip: n ? `<span class="chip bom">${n} ${n === 1 ? 'jovem' : 'jovens'}</span>` : `<span class="chip ${curso ? 'info' : ''}">${curso ? 'em curso' : 'concluída'}</span>` });
  };
  const curso = v.missoes.filter((m) => m.estado === 'em curso'), feitas = v.missoes.filter((m) => m.estado !== 'em curso');
  const grupo = (t: string, extra = '') => `<div class="s12 sc-grupo"><h2>${t}</h2>${extra}</div>`;
  const n = v.nxgn, l0 = n.listas[0], meus = l0 ? l0.entradas.filter((x) => x.meu).length : 0;
  return cabAcademia(ui) + `<div class="grelha sc-ecra">${topo}
    ${grupo('Jovens', botoesDobras('sc-'))}
    ${dobra('sc-relatorios', 'Relatórios dos olheiros de jovens', v.missoes.length ? `${curso.map(missao).join('')}${feitas.length ? `${curso.length ? '<div class="sc-sub">Concluídas</div>' : ''}${feitas.map(missao).join('')}` : ''}` : semNada('Ainda não enviaste nenhuma missão.'),
      { aberta: true, resumo: v.missoes.length ? `${curso.length} em curso · ${feitas.length} ${feitas.length === 1 ? 'concluída' : 'concluídas'}` : 'Nenhuma missão ainda', chip: porVer ? `<span class="chip bom">${porVer} à espera</span>` : '' })}
    ${dobra('sc-enviar', 'Enviar um olheiro', `<div class="missao-grelha">${mapa}
        <div class="missao-lado"><div class="pais-cartao"><div class="num" style="font-size:24px">${esc(pais.nome)}</div><div class="rot">${fE(pais.custoSemana)} por semana</div>
          ${prev ? `<div class="mi-prev"><span class="rot">O que esperar de ${esc(olh!.nome)} em 10 relatórios</span><b>${esc(prev.texto.charAt(0).toUpperCase() + prev.texto.slice(1))}</b><div class="mi-fam"><span class="rot">Familiaridade ${Math.round(prev.fam * 100)}%</span><i><u style="width:${Math.round(prev.fam * 100)}%"></u></i><span class="rot">vê cerca de ${prev.observa} jovens por mês</span></div></div>` : ''}
          <div style="margin-top:8px"><span class="rot">Perfil típico</span><div class="chips">${pais.perfil.map((x) => `<span class="chip info">${esc(x)}</span>`).join('')}</div><div class="rot" style="margin-top:4px">Tendência, não regra: aparecem jogadores de todo o tipo.</div></div></div>
          <div class="missao-form">${v.olheirosLivres.length > 1 ? `<label>Olheiro<select id="mi-olh">${v.olheirosLivres.map((o) => `<option value="${o.id}" ${o.id === olh?.id ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}</select></label>` : ''}<label>País<select id="mi-pais">${v.paises.map((x) => `<option value="${x.codigo}" ${x.codigo === pais.codigo ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
            <label>Posição<select id="mi-pos">${v.posicoes.map((x) => `<option ${x === ui.posicao ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
            <label>Duração<select id="mi-sem">${v.duracoes.map((x) => `<option value="${x}" ${x === ui.semanas ? 'selected' : ''}>${x} ${x === 1 ? 'mês' : 'meses'}</option>`).join('')}</select></label>
            <label>Idade máxima<select id="mi-ida"><option value="">15 a 17 anos</option>${[15, 16].map((x) => `<option value="${x}" ${ui.miIdade === x ? 'selected' : ''}>até ${x} anos</option>`).join('')}</select></label>
            <label>Perfil<select id="mi-per"><option value="">Qualquer</option>${v.perfis.map((x) => `<option ${ui.miPerfil === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
            <div class="missao-custo"><span class="rot">Custo total</span><b>${fE(Math.round((pais.custoSemana * ui.semanas * v.diasMes) / 7))}</b></div>
            <button class="btn prim" data-missao-enviar="1" ${livre ? '' : 'disabled'}>${livre ? 'Enviar olheiro' : v.olheirosJovens ? 'Olheiros em missão' : 'Sem olheiros de jovens'}</button></div>
          <div class="rot">Um relatório no fim de cada mês: até 6 jovens sem clube e até 2 com clube, sempre nomes novos e só os que parecem melhores do que os nossos sub-18. Os filtros trazem menos nomes.</div></div></div>`, { aberta: !v.missoes.length, resumo: v.olheirosJovens ? `${v.olheirosJovensLivres} de ${v.olheirosJovens} ${v.olheirosJovens === 1 ? 'livre' : 'livres'}` : 'Sem olheiros de jovens: contrata-os em Staff' })}
    ${htmlBalancos(v)}
    ${dobra('sc-nxgn', n.nome, htmlNxgn(v, ui), { resumo: l0 ? `Os 50 jovens mais promissores do mundo · ${n.data}` : `A primeira lista sai a ${n.data}`, chip: meus ? `<span class="chip bom">${meus} ${meus === 1 ? 'teu' : 'teus'}</span>` : '' })}
    ${grupo('Mercado')}
    ${htmlConselhos(v, ui)}
    ${dobra('sc-short', 'Shortlist', `${shortlist.length ? shortlist.map((x) => `<div class="linha-kv clic" data-jogador="${x.id}"><span><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${x.idade} · ${esc(x.clube)}</span></span><span>${ovrN(x.ovr)} ${conh(x.conh)}</span></div>`).join('') : '<div class="rot">Vazia. Marca jogadores com ☆ no Mercado ou na ficha.</div>'}`, { resumo: shortlist.length ? `${shortlist.length} ${shortlist.length === 1 ? 'jogador seguido' : 'jogadores seguidos'}` : 'Vazia' })}
    ${v.plano ? dobra('sc-plano', 'Plano de recrutamento da época', `<div class="linha-kv"><span>Perfil</span><b>${esc(v.plano.perfil)} · ${esc(v.plano.horizonte)}</b></div>
      ${v.plano.foco ? `<div class="linha-kv"><span>Abordagem de mercado</span><b>${esc(v.plano.foco)}</b></div>` : ''}
      <div class="linha-kv"><span>Orçamento</span><b>${fM(v.plano.orcamento)}</b></div>
      ${v.plano.prioridades.map((t, i) => `<div class="linha-kv"><span>Prioridade ${i + 1}</span><b>${esc(t)}</b></div>`).join('') || '<div class="rot">Sem posições prioritárias.</div>'}
      <div class="linha-kv"><span>Ligas dos olheiros</span><b>${esc(v.plano.ligas.join(', ') || '—')}</b></div>`, { resumo: `${v.plano.perfil} · ${fM(v.plano.orcamento)}${v.plano.revisto ? ` · revisto a ${v.plano.revisto}` : ''}` }) : ''}
    ${grupo('Departamento')}
    ${dobra('sc-equipa', 'Equipa de olheiros', `<div class="sc-grelha">${v.equipa.map((m) => `<div class="sc-membro"><span class="avatar avatar-ini" style="width:46px;height:46px;font-size:17px">${iniciais(m.nome)}</span><div class="sc-info"><div><b>${esc(m.nome)}</b> <span class="muted">· ${m.cargo} · ${m.idade} anos</span></div><div>${valStaff(m.val)}</div>
      <div class="sc-atr">${m.atributos.map(([a, x]) => `<span class="chip ${x >= 15 ? 'bom' : x >= 10 ? '' : 'aviso'}">${a} <b>${x}</b></span>`).join('')}</div><div class="sc-tarefa">${m.tarefa ? `<span class="chip ${m.tarefa.startsWith('Em missão') ? 'aviso' : 'info'}">${esc(m.tarefa)}</span>` : '<span class="chip bom">Livre</span>'}</div></div></div>`).join('') || '<div class="rot">Sem olheiros. Contratam-se no ecrã do Staff (A4).</div>'}</div><div class="rot" style="margin-top:8px">Nível do recrutamento ${v.recrutamento}/10: +${v.recrutamento * 10}% observações por semana. Sobe nas Infraestruturas.</div>`, { resumo: `${v.equipa.length} ${v.equipa.length === 1 ? 'pessoa' : 'pessoas'}` })}
    ${dobra('sc-ligas', 'Ligas a observar', `${v.atribuicao.map((x) => `<div class="linha-kv"><span>${esc(x.nome)} <span class="muted">${esc(x.pais)}</span></span><span>familiaridade ${String(x.familiaridade).replace('.', ',')}</span></div>`).join('') || '<div class="rot">Os olheiros ainda não têm ligas atribuídas.</div>'}
      <label class="np-campo" style="padding:8px 0 0"><span>Mudar as ligas (a familiaridade com uma liga nova demora semanas a subir)</span><select data-ligas-scout="1" multiple size="6">${v.ligasDisponiveis.map((l) => `<option value="${l.id}" ${ligasSel.includes(l.id) ? 'selected' : ''}>${esc(l.pais)} · ${esc(l.nome)}</option>`).join('')}</select></label>
      <button class="btn prim" style="margin-top:8px" data-ligas-gravar="1">Atribuir</button>`, { resumo: v.atribuicao.map((x) => x.nome).join(', ') || 'Nenhuma atribuída', chip: `<span class="chip">${ligasSel.length}/${v.maxLigas}</span>` })}
  </div>`;
}

// ---------------------------------------------------------------- Prompt 36: relatório de jovens e balanço dos olheiros

const faixaJ = (r: [number, number], cls: string) => `<span class="fx ${cls}"><i style="left:${r[0]}%;width:${Math.max(2, r[1] - r[0])}%"></i></span>`;

function htmlRelatorioJovens(m: VistaScouting['missoes'][number]) {
  const meses = m.meses ? Array.from({ length: m.relatorios }, (_, i) => m.relatorios - i) : [0];
  if (m.meses && !m.relatorios) return `<div class="rot">O primeiro relatório chega a ${m.proximo ?? m.fim}.</div>`;
  const estado = (x: LinhaJovemRel) => (x.estado === 'contratado' ? '<span class="chip bom">Contratado</span>' : x.estado === 'recusou' ? '<span class="chip mau">Recusou</span>' : x.estado === 'indisponivel' ? `<span class="chip">${esc(x.nota ?? 'Indisponível')}</span>` : '');
  // Cada jovem é uma linha; ao tocar mostra a avaliação e o que se pode fazer.
  const linha = (x: LinhaJovemRel) => `<details class="dobra rj ${x.estado}" data-dobra="scj-${m.id}-${esc(x.id)}" ${dobraAberta(`scj-${m.id}-${x.id}`) ? 'open' : ''}><summary><span class="avatar avatar-ini">${iniciais(x.nome)}</span><span class="dobra-t"><b>${esc(x.nome)}</b><small>${x.pos} · ${x.idade} anos · ${esc(x.clube)}</small></span>${estado(x) || (x.etiqueta ? `<span class="chip ${x.etiqueta.startsWith('Para') ? 'bom' : x.etiqueta.startsWith('Bom') ? 'info' : 'aviso'}">${x.etiqueta}</span>` : '')}<i class="dobra-s" aria-hidden="true"></i></summary><div class="dobra-c">
    <div class="rj-n"><span>OVR</span>${faixaJ(x.ovr, 'o')}<b>${x.ovr[0]}–${x.ovr[1]}</b><span>Potencial</span>${faixaJ(x.pt, 'p')}<b>${x.pt[0]}–${x.pt[1]}</b></div>
    <p>${[`${x.altura} cm`, x.destaque ? esc(x.destaque) : '', x.confianca !== null ? `confiança do olheiro ${x.confianca}%` : ''].filter(Boolean).join(' · ')}</p>
    ${x.compara ? `<p>${esc(x.compara)}.</p>` : ''}
    ${x.estado === 'disponivel' ? `${x.aceita !== null ? `<p>Hipótese de aceitar <b>${x.aceita}%</b>${x.rivais.length ? ` · também atrás: <b>${x.rivais.map(esc).join(', ')}</b>` : ' · sem rivais conhecidos'}</p>` : ''}${x.prazo ? `<p>${x.prazo}.</p>` : ''}
    <footer><button class="btn prim" data-contratar-jovem="${x.id}" data-nome="${esc(x.nome)}" data-valor="${x.compensacao}" data-livre="${x.livre ? 1 : ''}">Convidar · ${fM(x.compensacao)}</button>${x.observando ? `<span class="chip info">Em observação até ${x.observando}</span>` : x.observar ? `<button class="btn" data-observar-jovem="${x.id}" data-nome="${esc(x.nome)}" data-valor="${x.observar.custo}" data-semanas="${x.observar.semanas}">Observar melhor · ${x.observar.semanas} sem.</button>` : ''}</footer>` : ''}</div></details>`;
  return meses.map((mes, i) => {
    const xs = m.relatorio.filter((x) => x.mes === mes), r = m.resumos[mes ? mes - 1 : 0];
    const corpo = `${r?.motivo ? `<div class="rot rj-mot">${esc(r.motivo)}</div>` : ''}<div class="rj-l">${xs.map(linha).join('')}</div>`;
    return mes ? dobra(`scm-${m.id}-${mes}`, `Mês ${mes} de ${m.meses}`, corpo, { classe: 'rj-mes', aberta: i === 0, resumo: r ? `${r.n} jovens observados · ${xs.length} ${xs.length === 1 ? 'nome' : 'nomes'}` : '', chip: i === 0 && m.estado === 'em curso' ? '<span class="chip info">novo</span>' : '' }) : corpo;
  }).join('') + '<div class="rot" style="margin-top:8px">O potencial é o que o olheiro acha que o jovem pode atingir na nossa academia. Quem tem clube custa a compensação de formação.</div>';
}

function htmlBalancos(v: VistaScouting) {
  if (!v.balancos.some((b) => b.relatorios)) return '';
  return dobra('sc-balanco', 'Balanço dos olheiros de jovens', `<div class="bal-l">${v.balancos.filter((b) => b.relatorios).map((b) => `<article class="bal"><header><b>${esc(b.nome)}</b><span class="chip">Nível a avaliar ${b.nivel}/20</span></header>
    <div class="bal-n">${([['Relatórios', b.relatorios], ['Nomes', b.nomes], ['Contratados', b.contratados], ['Na principal', b.principal], ['Erro médio', b.erro === null ? '—' : `±${b.erro.toFixed(1).replace('.', ',')}`]] as [string, string | number][]).map(([k, x]) => `<span><b>${x}</b><small>${k}</small></span>`).join('')}</div>${b.erro === null && b.relatorios ? '<p>O erro médio aparece quando houver avaliações com um ano.</p>' : ''}${b.razoes.map((r) => `<p class="bal-r">${esc(r)}</p>`).join('')}</article>`).join('')}</div>`, { resumo: `${v.balancos.reduce((t, b) => t + b.contratados, 0)} contratados em ${v.balancos.reduce((t, b) => t + b.nomes, 0)} nomes` });
}

// ---------------------------------------------------------------- Prompt 16, Bloco B: conselhos dos olheiros e NXGN 50

export function htmlConselhos(v: VistaScouting, ui: UiAcademia) {
  const c = v.conselhos;
  const orc = Number(ui.cfOrc || 0) * 1e6, idade = Number(ui.cfIdade || 0), pais = (ui.cfPais ?? '').trim().toUpperCase();
  const itens = c.itens.filter((x) => (!ui.cfPos || x.grupo === ui.cfPos) && (!idade || x.idade <= idade) && (!pais || x.pais.toUpperCase().startsWith(pais)) && (!orc || x.preco === null || x.preco <= orc));
  const paises = [...new Set(c.itens.map((x) => x.pais))].sort();
  const cor = (t: string) => (t === 'recomendar' || t === 'alternativa' || t === 'oportunidade' ? 'bom' : t === 'perder_valor' ? 'info' : 'aviso');
  // Fechada por omissão (28/12/2026): só o cabeçalho com o total; ao tocar abre a lista, e cada conselho abre ao tocar nele.
  const total = c.itens.length, aberta = !!ui.consAberta && total > 0, mostra = itens.slice(0, ui.consN ?? 10), resto = itens.length - mostra.length;
  const cab = `<button class="cons-cab" data-cons-abrir="1" aria-expanded="${aberta}" ${total ? '' : 'disabled'}><span><b>Conselhos dos olheiros</b><small>${total ? `${total} ${total === 1 ? 'conselho' : 'conselhos'} · o último a ${c.itens[0].data}` : 'Sem conselhos ainda: chegam à segunda-feira, depois de os olheiros verem jogadores.'}</small></span>${total ? '<i class="cons-seta" aria-hidden="true"></i>' : ''}</button>`;
  if (!aberta) return `<section class="c s12 cons-sec">${cab}</section>`;
  return `<section class="c s12 cons-sec">${cab}
    <div class="rot" style="margin:2px 0 10px">Qualidade do departamento ${String(c.qualidade).replace('.', ',')}/20. Os conselhos podem estar errados: a confiança mostra quanto.</div>
    <div class="filtros">
      <select data-cf="cfPos" aria-label="Posição"><option value="">Todas as posições</option>${['GR', 'DEF', 'MED', 'AVA'].map((g) => `<option ${ui.cfPos === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
      <select data-cf="cfIdade" aria-label="Idade máxima"><option value="">Qualquer idade</option>${[19, 21, 23, 25, 28, 31].map((a) => `<option value="${a}" ${ui.cfIdade === String(a) ? 'selected' : ''}>até ${a} anos</option>`).join('')}</select>
      <select data-cf="cfPais" aria-label="País"><option value="">Todos os países</option>${paises.map((p) => `<option ${ui.cfPais === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      <select data-cf="cfOrc" aria-label="Orçamento"><option value="">Qualquer preço</option>${[1, 5, 10, 25, 50].map((m) => `<option value="${m}" ${ui.cfOrc === String(m) ? 'selected' : ''}>até ${m} M€</option>`).join('')}</select>
      <span class="muted">${itens.length} de ${c.itens.length}</span></div>
    ${itens.length ? `<div class="caixa-cons">${mostra.map((x) => { const on = ui.consItem === x.id; return `<div class="cons${on ? ' on' : ''}">
      <button class="cons-topo" data-cons-item="${x.id}" aria-expanded="${on}"><span class="cons-nome"><b>${esc(x.nome)}</b><small>${x.pos} · ${x.idade} anos · ${esc(x.pais)} · ${esc(x.clube)}</small></span><span class="chip ${cor(x.tipo)}">${esc(x.tipoNome)}</span><span class="cons-conf" title="Confiança do olheiro">${x.confianca}%</span><i class="cons-seta" aria-hidden="true"></i></button>
      ${on ? `<div class="cons-corpo"><div>${esc(x.texto)}</div>
      ${ui.verTr === x.id ? `<div class="rot" style="margin-top:4px">${esc(x.treinador)}</div>` : ''}
      <div class="rot" style="margin-top:4px">${x.data}</div>
      <div class="cons-acoes">${x.meu ? `<button class="btn" data-jogador="${x.jogador}">Ver jogador</button>` : `<button class="btn prim" data-jogador="${x.jogador}">Abrir negociação</button><button class="btn" data-short="${x.jogador}:${x.seguido ? 0 : 1}">${x.seguido ? 'Deixar de seguir' : 'Seguir'}</button><button class="btn" data-ver-tr="${x.id}">Propor ao treinador</button>`}<button class="btn" data-eliminar-conselho="${x.id}" title="Eliminar o conselho">Eliminar</button></div></div>` : ''}
    </div>`; }).join('')}${resto > 0 ? `<button class="btn" data-cons-mais="${mostra.length + 10}">Mostrar mais ${Math.min(10, resto)}</button>` : ''}</div>` : '<div class="rot">Nenhum conselho com estes filtros.</div>'}
  </section>`;
}

function htmlNxgn(v: VistaScouting, ui: UiAcademia) {
  const n = v.nxgn;
  if (!n.listas.length) return `<div class="rot">A primeira lista sai a ${n.data}: os 50 jovens mais promissores do mundo (até 18 anos).</div>`;
  const l = n.listas.find((x) => x.ano === ui.nxAno) ?? n.listas[0];
  const mv = (m: string) => (m === 'novo' ? '<span class="chip info">novo</span>' : m.startsWith('+') ? `<span class="pos-sobe">▲ ${m.slice(1)}</span>` : m === '=' ? '<span class="muted">=</span>' : `<span class="pos-desce">▼ ${m.slice(1)}</span>`);
  return `<div class="rot" style="margin-bottom:8px">O potencial não é público: as estrelas são o que os teus olheiros sabem.</div>
    <div class="filtros"><select data-nxano="1" aria-label="Ano da lista">${n.listas.map((x) => `<option value="${x.ano}" ${x.ano === l.ano ? 'selected' : ''}>${x.ano}</option>`).join('')}</select></div>
    <div class="tab-wrap"><table><thead><tr><th class="r">#</th><th></th><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th>Clube</th><th>País</th><th>Potencial (olheiros)</th></tr></thead><tbody>${l.entradas.map((x) => `<tr class="clic${x.meu ? ' meu' : ''}" data-jogador="${x.id}"><td class="r"><b>${x.rank}</b></td><td>${mv(x.mov)}</td><td><b>${esc(x.nome)}</b></td><td>${x.pos}</td><td class="r">${x.idade}</td><td>${x.clubeId ? `<span data-clube="${x.clubeId}" class="clic">${esc(x.clube)}</span>` : esc(x.clube)}</td><td>${esc(x.pais)}</td><td class="estrelas">${x.estrelas ? estrelas(x.estrelas[0], x.estrelas[1]) : '<span class="muted">?</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${l.sairam.length ? `<div class="rot" style="margin-top:8px"><b>Saíram da lista:</b> ${l.sairam.map((x) => `${esc(x.nome)} (${esc(x.clube)})`).join(' · ')}</div>` : ''}
    ${n.falharam.length ? `<div class="rot" style="margin-top:6px"><b>Não confirmaram:</b> ${n.falharam.map((x) => `${esc(x.nome)} (lista de ${x.lista}, hoje ${x.idade} anos, ${esc(x.clube)})`).join(' · ')}</div>` : ''}`;
}

// ---------------------------------------------------------------- Ficha de jogador (acções do mercado)

/** Mudar o número da camisola (17/12/2026): os números ocupados mostram quem os tem (perde moral se lho tirares). */
function htmlMudarNumero(id: string, x: { ocupados: { n: number; nome: string }[]; pedido: number | null; actual: number; fechada?: string | null }) {
  const dono = new Map(x.ocupados.map((o) => [o.n, o.nome]));
  const sel = x.pedido ?? x.actual;
  const ops = Array.from({ length: 99 }, (_, k) => k + 1).map((n) => `<option value="${n}" ${n === sel ? 'selected' : ''}>${n}${n === x.actual ? ' (actual)' : dono.has(n) ? ` · ${esc(dono.get(n)!)}` : ''}${n === x.pedido ? ' · pedido' : ''}</option>`).join('');
  return `<div class="menu-num">${x.pedido ? `<span class="chip aviso">Pede o n.º ${x.pedido}</span>` : ''}<select data-num-sel="${id}" aria-label="Número da camisola" ${x.fechada ? 'disabled' : ''}>${ops}</select><button class="btn" data-mudar-numero="${id}" ${x.fechada ? `disabled title="${esc(x.fechada)}"` : ''}>Mudar número</button>${x.fechada ? `<span class="rot">${esc(x.fechada)}</span>` : ''}</div>`;
}

export function acoesJogador(m: { listado: boolean; shortlist: boolean; negociacao: number | null; clausula: number; livre: boolean; emprestavel: boolean; vendivelEm?: string; renovar?: string | null; paraEmprestar?: boolean; rescisao?: { custo: number; impedimento: string | null }; devolver?: boolean; preContrato?: boolean; opcaoCompra?: number; contratoAberto?: boolean; comprometido?: string } | null, id: string, meu: boolean, janelaAberta = true,
  numeros?: { ocupados: { n: number; nome: string }[]; pedido: number | null; actual: number; fechada?: string | null }) {
  if (!m) return '';
  // Renovação (15/12/2026): abre a negociação dos termos com o agente (a mesma do Escritório), nunca renova de imediato.
  const renov = m.negociacao !== null ? `<button class="btn prim" data-neg-abrir="${m.negociacao}">Ver negociação</button>`
    : m.renovar === undefined ? '' : `<button class="btn prim" data-negociar="${id}:renovacao" ${m.renovar ? `disabled title="${esc(m.renovar)}"` : ''}>Propor renovação</button>`;
  // Opção de compra do emprestado e contrato por acertar (31/12/2026): botão próprio, fora do menu.
  const compra = !meu || m.negociacao !== null ? '' : m.opcaoCompra ? `<button class="btn prim" data-negociar="${id}:opcao" title="Acertas o contrato com o jogador e só pagas se houver acordo">Exercer a opção de compra (${fM(m.opcaoCompra)})</button>`
    : m.contratoAberto ? `<button class="btn prim" data-negociar="${id}:novo_contrato">Negociar o contrato</button>` : '';
  // Menu «Acções» (17/12/2026): renovar, vender, emprestar e rescindir num só botão.
  if (meu) {
    const r = m.rescisao;
    const itens = [renov,
      `<button class="btn" data-listar="${id}:${m.listado ? 0 : 1}" ${m.vendivelEm && !m.listado ? `disabled title="Contratado há menos de 6 meses: vendável a partir de ${m.vendivelEm}"` : ''}>${m.listado ? 'Retirar da venda' : (m.vendivelEm ? `Vendável a ${m.vendivelEm}` : 'Pôr à venda')}</button>`,
      m.paraEmprestar === undefined ? '' : `<button class="btn" data-emprestar="${id}:${m.paraEmprestar ? 0 : 1}">${m.paraEmprestar ? 'Retirar do empréstimo' : 'Emprestar'}</button>`,
      m.listado || m.paraEmprestar ? `<button class="btn" data-ls-abrir="${id}">Interessados e condições</button>` : '',
      numeros ? htmlMudarNumero(id, numeros) : '',
      m.devolver ? `<button class="btn" data-devolver="${id}">Devolver ao clube dono (lesão grave)</button>` : '',
      '<button class="btn" data-ver-nomeacoes="1">Prémios</button>',
      r ? `<button class="btn perigo" data-rescindir="${id}" data-custo="${r.custo}" ${r.impedimento ? `disabled title="${esc(r.impedimento)}"` : ''}>Rescindir contrato</button>` : ''].filter(Boolean).join('');
    return `${compra}<details class="menu-acoes"><summary class="btn ${compra ? '' : 'prim'}">Acções ▾</summary><div class="menu-acoes-lista">${itens.replace(/class="btn prim"/g, 'class="btn"')}</div></details>`;
  }
  const neg = m.negociacao !== null ? `<button class="btn prim" data-neg-abrir="${m.negociacao}">Ver negociação</button>`
    : m.livre ? `<button class="btn prim" data-negociar="${id}:livre">Contratar (livre)</button>`
      : `<button class="btn prim" ${m.emprestavel ? `data-oferta="${id}"` : `data-negociar="${id}:transferencia"`} ${janelaAberta ? '' : 'title="A janela está fechada"'}>Fazer oferta</button>${m.clausula ? `<button class="btn" data-negociar="${id}:clausula">Pagar a cláusula (${fM(m.clausula)})</button>` : ''}${m.preContrato ? `<button class="btn" data-negociar="${id}:pre_contrato" title="Últimos 6 meses de contrato: assina já e chega a custo zero quando o contrato acabar">Propor pré-contrato</button>` : ''}`;
  return `<details class="menu-acoes"><summary class="btn">Acções ▾</summary><div class="menu-acoes-lista"><button class="btn" data-ver-nomeacoes="1">Prémios</button></div></details><button class="btn" data-short="${id}:${m.shortlist ? 0 : 1}">${m.shortlist ? '★ Na shortlist' : '☆ Shortlist'}</button>${neg}`;
}
