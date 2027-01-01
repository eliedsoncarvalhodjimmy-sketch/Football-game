// Mercado › Ofertas (01/01/2027): um cartão compacto por oferta, que abre ao tocar. A contra-proposta e o histórico só aparecem quando se pedem;
// as ofertas que já não esperam por nós ficam à parte.
import type { VistaMercado } from '../jogo/vistasA3.ts';
import { esc, fE, fM } from './ecras.ts';
import { escudo, svg } from './icones.ts';
import { ficaPartilha, htmlPartilha } from './partilha.ts';

type Oferta = VistaMercado['recebidas'][number];
type Feita = VistaMercado['feitas'][number];
/** Oferta aberta (null = abre-se sozinha se for a única à espera; −1 = nenhuma) e se a contra-proposta está à vista. */
export const UI_OFERTA = { aberta: null as number | null, contra: false };

/** Duração de um empréstimo em texto (6 meses, 1 ano, 18 meses, 2 anos). */
export function duracaoTxt(meses: number) { return meses === 12 ? '1 ano' : meses === 24 ? '2 anos' : `${meses} meses`; }

const TIPO: Record<string, string> = { clausula: 'cláusula de rescisão', pre_contrato: 'pré-contrato', livre: 'livre', formacao: 'formação' };
const TIPO_NEG: Record<string, string> = { transferencia: 'compra', emprestimo: 'empréstimo', livre: 'livre', clausula: 'cláusula', renovacao: 'renovação', pre_contrato: 'pré-contrato', opcao: 'opção de compra', novo_contrato: 'novo contrato' };
const ACABADAS = ['concluida', 'rompeu', 'rompeu_jogador', 'falhou', 'desistiu'];
const contraSugerida = (o: Oferta) => Math.round(Math.max(o.oferta * 1.2, o.valor) / 1e5) * 1e5;
const facto = (rot: string, v: string, cor = '') => `<div><small>${rot}</small><b class="${cor}">${v}</b></div>`;

/** Contra-proposta: o preço (com o que nos fica) ou, num empréstimo, a duração, o salário e a cláusula de compra. */
function painelContra(o: Oferta): string {
  const id = o.negocio, t = o.emprestimo;
  const venda = o.opcoesVenda.length > 1 ? `<label>% de futura venda<select data-contra-vf="${id}">${o.opcoesVenda.map((x) => `<option value="${x}" ${x === o.vendaFutura ? 'selected' : ''}>${x ? `${x}%` : 'Sem percentagem'}</option>`).join('')}</select></label>` : '';
  if (!t) return `<div class="of-contra ${venda ? 'of-2' : ''}"><label>Quanto pedes<input class="inp-eur" data-contra-val="${id}" inputmode="numeric" value="${fE(contraSugerida(o))}"></label>${venda}
    ${venda ? '<p class="rot">Recebes essa parte quando o voltarem a vender. Quanto maior for, menos pagam agora.</p>' : ''}
    ${o.partilha ? `<p class="rot" aria-live="polite">Ficas com <b data-contra-fica="${id}" data-f="${1 - o.partilha.total}">${fM(ficaPartilha(o.partilha, contraSugerida(o)))}</b>.</p>` : ''}
    <button class="btn prim" data-resp="${id}:contra">Enviar contra-proposta</button></div>`;
  const opc = <T extends string | number>(vals: T[], sel: T, txt: (x: T) => string) => vals.map((x) => `<option value="${x}" ${x === sel ? 'selected' : ''}>${txt(x)}</option>`).join('');
  const meses = t.meses ?? (t.duracoes.includes(12) ? 12 : t.duracoes[0] ?? 12);
  return `<div class="of-contra of-2"><label>Duração<select data-emp-meses="${id}">${opc(t.duracoes, meses, duracaoTxt)}</select></label>
    <label>Salário que eles pagam<select data-emp-sal="${id}">${opc([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], Math.min(1, Math.round(t.salario * 10) / 10), (x) => `${Math.round(x * 100)}%`)}</select></label>
    <label>Cláusula de compra<select data-emp-cl="${id}">${opc(['sem', 'opcional', 'obrigatoria'], !t.opcao ? 'sem' : t.obrigacao ? 'obrigatoria' : 'opcional', (x) => (x === 'sem' ? 'Sem cláusula' : x === 'opcional' ? 'Opção' : 'Obrigação'))}</select></label>
    <label>Valor da cláusula<input class="inp-eur" data-emp-op="${id}" inputmode="numeric" value="${fE(t.opcao || Math.round(o.valor * 1.2 / 1e5) * 1e5)}"></label>${venda}
    ${venda ? '<p class="rot">A percentagem só conta se comprarem o jogador. Quanto maior for, menor tem de ser o valor da cláusula.</p>' : ''}
    <button class="btn prim" data-resp="${id}:contra-emp" ${t.duracoes.length ? '' : 'disabled title="O contrato do jogador acaba antes"'}>Enviar contra-proposta</button></div>`;
}

function cartao(o: Oferta, aberta: boolean): string {
  const t = o.emprestimo, emp = o.tipo === 'emprestimo', dif = o.valor ? Math.round(100 * (o.oferta / o.valor - 1)) : 0;
  const falhou = o.estado.startsWith('falhou'), preco = emp ? t?.opcao ?? 0 : o.oferta;
  const sub = emp ? (t?.opcao ? `opção ${fM(t.opcao)}` : '') : o.partilha && !falhou ? `ficas com ${fM(ficaPartilha(o.partilha, o.oferta))}` : '';
  const vf = o.vendaFutura && !falhou ? `+ ${o.vendaFutura}% de futura venda` : '';
  const cab = `<button class="of-cab" data-of-abrir="${o.negocio}" aria-expanded="${aberta}">${escudo(o.cores, 34)}
    <span class="of-quem"><b>${esc(o.nome)}</b><small>${esc(o.comprador)}${emp || o.tipo === 'transferencia' ? '' : ` · ${TIPO[o.tipo] ?? o.tipo}`}</small>${o.pressao && o.aguarda ? '<small class="of-sair">Quer sair</small>' : ''}</span>
    <span class="of-val">${emp ? '<b class="of-emp">Empréstimo</b>' : `<b>${fM(o.oferta)}</b>`}${sub ? `<small>${sub}</small>` : ''}${vf ? `<small>${vf}</small>` : ''}</span><i class="of-seta">${svg('seta')}</i></button>`;
  if (!aberta) return `<article class="of">${cab}</article>`;
  const factos = emp && t ? facto('Duração', t.meses ? duracaoTxt(t.meses) : 'Até ao fim da época') + facto('Salário pago', `${Math.round(100 * t.salario)}%`) + facto(t.obrigacao ? 'Obrigação de compra' : 'Opção de compra', t.opcao ? fM(t.opcao) : 'Não')
    : o.valor ? facto('Valor de mercado', fM(o.valor)) + facto('A oferta está', dif === 0 ? 'no valor' : `${Math.abs(dif)}% ${dif > 0 ? 'acima' : 'abaixo'}`, dif >= 0 ? 'pj-bom' : 'pj-mau') : '';
  // O texto completo traz o que os factos não mostram (taxa, minutos, chamada em Janeiro).
  const extra = emp && t && / · (taxa|podes|\d+% dos minutos)/.test(t.texto) ? `<p class="rot">${esc(t.texto)}</p>` : '';
  const contra = UI_OFERTA.contra && o.aguarda;
  return `<article class="of on">${cab}<div class="of-corpo">
    ${o.aguarda ? '' : `<p class="of-estado">${esc(o.estado.charAt(0).toUpperCase() + o.estado.slice(1))}</p>`}
    ${factos ? `<div class="of-factos">${factos}</div>` : ''}${extra}
    ${falhou || !preco ? '' : htmlPartilha(o.partilha, preco, emp ? 'Se comprarem' : 'Oferta')}
    ${o.pressao && o.aguarda ? `<p class="rot">${esc(o.nome)} quer ir para o ${esc(o.comprador)}. Recusar baixa-lhe a moral.</p>` : ''}
    ${o.aguarda ? `<div class="of-acoes"><button class="btn" data-resp="${o.negocio}:recusar">Recusar</button>${emp && !t ? '' : `<button class="btn ${contra ? 'on' : ''}" data-of-contra="1" aria-expanded="${contra}">Contrapor</button>`}<button class="btn ${contra ? '' : 'prim'}" data-resp="${o.negocio}:aceitar">Aceitar</button></div>${contra ? painelContra(o) : ''}` : ''}
    <div class="of-pe">${o.rondas.length ? `<details><summary>Histórico</summary>${o.rondas.map((r) => `<div>${esc(r)}</div>`).join('')}</details>` : '<span></span>'}<button class="of-ver" data-jogador="${o.jogador}">Ver jogador</button></div></div></article>`;
}

/** As negociações que abrimos: as que estão a decorrer e, recolhidas, as que já acabaram. */
export function negociacoesFeitas(v: VistaMercado, titulo: string, largura: string): string {
  const linha = (n: Feita) => `<button class="of-neg" data-neg-abrir="${n.id}"><span><b>${esc(n.nome)}</b><small>${esc(n.clube)} · ${TIPO_NEG[n.tipo]}</small></span><span class="chip ${n.fase === 'concluida' ? 'bom' : ACABADAS.includes(n.fase) ? 'mau' : 'aviso'}">${esc(n.texto)}</span></button>`;
  const vivas = v.feitas.filter((n) => !ACABADAS.includes(n.fase)), fim = v.feitas.filter((n) => ACABADAS.includes(n.fase));
  return `<section class="c ${largura}"><h2>${titulo}</h2>${vivas.map(linha).join('') || `<div class="rot">${fim.length ? 'Nenhuma a decorrer.' : 'Ainda não negociaste nenhum jogador. Abre a ficha de um jogador ou usa as listas do mercado.'}</div>`}
    ${fim.length ? `<details class="of-mais"><summary>Terminadas (${fim.length})</summary>${fim.map(linha).join('')}</details>` : ''}</section>`;
}

export function htmlOfertas(v: VistaMercado): string {
  // As do mesmo jogador ficam juntas, a melhor primeiro.
  const melhor = new Map<string, number>();
  for (const o of v.recebidas) melhor.set(o.jogador, Math.max(melhor.get(o.jogador) ?? 0, o.oferta));
  const ordem = (a: Oferta, b: Oferta) => melhor.get(b.jogador)! - melhor.get(a.jogador)! || a.jogador.localeCompare(b.jogador) || b.oferta - a.oferta;
  const fechada = (o: Oferta) => o.estado === 'concluído' || o.estado.startsWith('falhou');
  const esp = v.recebidas.filter((o) => o.aguarda).sort(ordem), curso = v.recebidas.filter((o) => !o.aguarda && !fechada(o)).sort(ordem), fim = v.recebidas.filter(fechada).reverse();
  const aberta = UI_OFERTA.aberta ?? (esp.length === 1 ? esp[0].negocio : -1), lista = (l: Oferta[]) => l.map((o) => cartao(o, o.negocio === aberta)).join('');
  return `<div class="grelha"><section class="c s6"><h2>À espera da tua resposta${esp.length ? ` (${esp.length})` : ''}</h2>${lista(esp) || '<div class="rot">Nenhuma oferta por responder. Quando chegar uma, tens até 2 semanas.</div>'}
    ${curso.length ? `<h3 class="of-h">A decorrer</h3>${lista(curso)}` : ''}
    ${fim.length ? `<details class="of-mais" ${fim.some((o) => o.negocio === aberta) ? 'open' : ''}><summary>Terminadas (${fim.length})</summary>${lista(fim)}</details>` : ''}</section>
    ${negociacoesFeitas(v, 'As que fizeste', 's6')}</div>`;
}
