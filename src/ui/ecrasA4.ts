// Ecrãs da Parte A4 (desenho do protótipo, dados reais do motor): Staff, Finanças e Conselho, Infraestruturas,
// Competições e Escritório. Só HTML; os eventos são ligados em eventosA4.ts.
import { maisEncargos } from './encargosUi.ts';
import type { Par, ValoresStaff } from '../jogo/vistaFichaStaff.ts';
import type { MembroVista, PainelStaff } from '../jogo/vistasA4.ts';
import { botaoObra, htmlObras } from './planoObras.ts';
import { curtoPublico, htmlTabelaPublico } from './publico.ts';
import type { VistaEntrosamento } from '../jogo/vistaEntrosamento.ts';
import { tabelaBalanco } from './ecraFinancas.ts';
import { premiosAbertos } from '../economia/balanco.ts';
import { avatarPessoa } from './avatarPessoa.ts';
import { htmlFilosofiaClube } from './ecraFilosofia.ts';
import type { VistaFilosofia, VistaMembroStaff, VistaTrabalhoDD, VistaRenov, VistaStaff, VistaInfra, VistaCompeticoes, VistaEscritorio } from '../jogo/vistasA4.ts';
import { esc, fE, fM } from './ecras.ts';
import type { CarreiraTreinador } from '../jogo/vistaCarreira.ts';
import { atrsStaff, htmlFichaStaff, htmlMuda, htmlQuadro, ovrPar, setaStaff, parTxt } from './ecraStaff.ts';
import { svg, escudo, escudoGenerico, logoCompeticao } from './icones.ts';
import { urlLogoCompeticao } from './logos.ts';
import { LOGOS } from '../config/logos.ts';
import { PROJECAO } from '../config/projecao.ts';
import { htmlSeletorComp, nomeClube } from './ecraClube.ts';
import { htmlCalendarioComp, type UiJornadas } from './ecraJornadas.ts';
import { htmlFaseKO } from './ecraMataMata.ts';
import { htmlPalmaresEscritorio } from './palmares.ts';

const corN = (v: number) => (v >= 15 ? 'qa' : v >= 13 ? 'qb' : v >= 11 ? 'qc' : 'qd');
const av = avatarPessoa;

// ---------------------------------------------------------------- Staff

export interface UiStaff { /** Equipa ou Contratar (31/12/2026). */ tab?: 'equipa' | 'contratar'; /** O que se procura em Contratar: 'treinador', 'dd' ou o cargo. */ cargo: string;
  /** Separador do perfil aberto (volta ao Resumo noutra pessoa). */ perfil?: { id: string; tab: string }; motivo: 'mutuo_acordo' | 'resultados';
  /** Renovação aberta no ecrã: id do membro do staff ou 'treinador' (15/12/2026). */
  renovar?: string | null;
  /** Pesquisa do staff por nome ou cargo (16/12/2026). */
  pesquisa?: string }

const FALA_RENOV: Record<string, (p: { salario: number; anos: number; premio: number }, nome: string) => string> = {
  aceita: (_p, n) => `${n}: «Aceito. Está fechado.»`,
  contra: (p, n) => `${n}: «Assim não. Fico por ${fM(p.salario)}/ano, ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'} e ${fM(p.premio)} de prémio de assinatura.»`,
  recusa: (_p, n) => `${n}: «Isso nem é uma proposta séria.»`,
  rompe: (_p, n) => `${n}: «Não vale a pena continuar. Voltamos a falar daqui a uns meses.»`,
};
const botaoRenov = (id: string, r: VistaRenov | undefined) => !r ? '' : r.estado === 'aberta' ? `<button class="btn prim" data-renov-abrir="${esc(id)}">Ver renovação</button>`
  : `<button class="btn" data-renov-abrir="${esc(id)}" ${r.pode ? `disabled title="${esc(r.pode)}"` : ''}>Renovar</button>`;

/** Caixa da negociação de renovação (staff ou treinador). */
function htmlRenov(id: string, nome: string, salario: number, fim: number, r: VistaRenov) {
  const ten = r.tensao ?? 0, corT = ten >= 70 ? 'var(--mau)' : ten >= 45 ? 'var(--aviso)' : 'var(--bom)';
  const acabou = r.estado === 'aceite' || r.estado === 'rompida';
  return `<section class="c s12 renov-box"><h2>Renovação de contrato — ${esc(nome)}</h2>
    <div class="rot">Contrato actual: ${fM(salario)}/ano até ${fim}.${r.estado === 'aberta' || r.estado === null ? ` Pede <b>${fM(r.pedido.salario)}/ano</b>${maisEncargos(r.pedido.salario, 'tecnico')}, <b>${r.pedido.anos} ${r.pedido.anos === 1 ? 'ano' : 'anos'}</b> e <b>${fM(r.pedido.premio)}</b> de prémio de assinatura (cada ano a mais ou a menos encarece o pedido; o prémio conta repartido pelos anos, por isso mais prémio compensa menos salário e vice-versa).` : ''}</div>
    ${r.tensao !== null ? `<div class="renov-tensao" title="Tensão da negociação"><span>Tensão</span><div class="barra"><i style="width:${Math.min(100, ten)}%;background:${corT}"></i></div></div>` : ''}
    ${r.hist.length ? `<ul class="renov-hist">${r.hist.map((h) => `<li><span class="rot">${esc(h.dia)}</span> Proposta: ${fM(h.salario)}/ano, ${h.anos} ${h.anos === 1 ? 'ano' : 'anos'}, prémio ${fM(h.premio)}<br>${esc(FALA_RENOV[h.resposta](h.pedido, nome))}</li>`).join('')}</ul>` : ''}
    ${acabou ? `<div class="rot">${r.estado === 'aceite' ? 'Renovação fechada.' : esc(r.pode ?? 'Negociação rompida.')}</div><div class="filtros"><button class="btn" data-renov-fechar="1">Fechar</button></div>`
      : `<div class="filtros renov-form"><label>Salário (€/ano) <input type="number" name="renov-sal" min="0" step="1000" value="${r.pedido.salario}"></label>
      <label>Prémio de assinatura (€) <input type="number" name="renov-premio" min="0" step="1000" value="${r.pedido.premio}"></label>
      <label>Anos <select name="renov-anos">${r.exigidoPorAnos.map((_x, k) => `<option value="${k + 1}" ${k + 1 === r.pedido.anos ? 'selected' : ''}>+${k + 1} (até ${r.fimPorAnos[k]})</option>`).join('')}</select></label>
      <button class="btn prim" data-renov-enviar="${esc(id)}" ${r.pode ? `disabled title="${esc(r.pode)}"` : ''}>Enviar proposta</button>
      ${r.estado === 'aberta' ? `<button class="btn" data-renov-desistir="${esc(id)}">Desistir</button>` : ''}<button class="btn" data-renov-fechar="1">Fechar</button></div>`}
  </section>`;
}


/** Perfil de um membro do staff (15/12/2026): como a ficha dos jogadores, com informação do cargo. */
/** Carreira do treinador (31/12/2026): uma linha por passagem, com os títulos (e o ano de cada um) por baixo. */
export function htmlCarreiraTreinador(k: CarreiraTreinador) {
  if (!k.linhas.length) return '<section class="c s12"><h2>Carreira</h2><div class="rot">Ainda não treinou nenhuma equipa.</div></section>';
  const parcial = k.linhas.some((l) => l.semGolos && !l.semJogos), semNumeros = k.linhas.some((l) => l.semJogos);
  const nums = (x: { j: number; v: number; e: number; d: number; gm: number; gs: number; semGolos?: true; semJogos?: true }) => [...[x.j, x.v, x.e, x.d].map((n) => (x.semJogos && !x.j ? '–' : n)), x.semGolos && !x.gm ? '–' : x.gm, x.semGolos && !x.gs ? '–' : x.gs].map((n) => `<td class="r num">${n}</td>`).join('');
  const anos = (l: CarreiraTreinador['linhas'][number]) => (l.desde === null ? (l.ate === null ? 'actual' : `até ${l.ate}`) : l.ate === l.desde ? `${l.desde}` : `${l.desde}–${l.ate ?? ''}`);
  const linhas = k.linhas.map((l) => `<tr class="${l.titulos.length ? 'com-tit' : ''}"><td>${l.clube ? `<b class="clic" data-clube="${esc(l.clube)}" role="link" tabindex="0">${esc(l.nome)}</b>` : `<b>${esc(l.nome)}</b>`}<div class="rot">${l.selecao ? 'Selecção · ' : ''}${anos(l)}</div></td>${nums(l)}</tr>${l.titulos.length
    ? `<tr class="car-tit"><td colspan="7">${l.titulos.map((t) => `<div><span class="car-taca">${svg('taca')}</span><b>${t.anos.length > 1 ? `${t.anos.length}× ` : ''}${esc(t.comp)}</b> <span class="rot">${t.anos.join(', ')}</span></div>`).join('')}</td></tr>` : ''}`).join('');
  const n = k.total.titulos;
  return `<section class="c s12"><h2>Carreira</h2><div class="tab-wrap"><table class="carreira-tr"><thead><tr><th>Clube</th><th class="r" title="Jogos">J</th><th class="r" title="Vitórias">V</th><th class="r" title="Empates">E</th><th class="r" title="Derrotas">D</th><th class="r" title="Golos marcados">GM</th><th class="r" title="Golos sofridos">GS</th></tr></thead><tbody>${linhas}</tbody>
    <tfoot><tr><td><b>Total</b><div class="rot">${n ? `${n} ${n === 1 ? 'título' : 'títulos'}` : k.semDados.length ? '' : 'Sem títulos'}</div></td>${nums({ ...k.total, ...(parcial || semNumeros ? { semGolos: true as const } : {}), ...(semNumeros ? { semJogos: true as const } : {}) })}</tr></tfoot></table></div>
    ${parcial || semNumeros ? `<div class="rot" style="margin-top:8px">Nas passagens com «–» não se conhecem os ${semNumeros ? 'números' : 'golos'}: o total soma só os conhecidos.</div>` : ''}
    ${k.contaDesde ? `<div class="rot" style="margin-top:8px">Os jogos e os golos contam desde ${esc(k.contaDesde)}, quando começou a tua carreira.${k.semDados.length ? ` Não há dados dos títulos anteriores: ${esc(k.semDados.join(', '))}.` : ''}</div>` : ''}</section>`;
}

const barraAtr = ([nome, x]: [string, Par]) => { const v = (x[0] + x[1]) / 2; return `<div class="st-b"><span>${esc(nome)}</span><i><u class="${corN(v)}" style="width:${v * 5}%"></u></i><b>${parTxt(x)}</b></div>`; };
const tabelaPainel = (p: PainelStaff) => `<section class="c s12"><h2>${esc(p.titulo)}</h2>${p.texto ? `<div class="rot" style="margin-bottom:6px">${esc(p.texto)}</div>` : ''}${p.linhas?.length ? `<div class="tab-wrap"><table><thead><tr>${(p.cab ?? []).map((h, k) => `<th class="${k ? 'r' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${p.linhas.map((l) => `<tr${l.jogador ? ` class="clic" data-jogador="${esc(l.jogador)}"` : ''}>${l.cols.map((x, k) => `<td class="${k ? 'r' : ''}">${k ? esc(String(x)) : `<b>${esc(String(x))}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</section>`;

/** O que o treinador do clube sabe por fase do jogo, com o mínimo que o estilo dele pede. */
function htmlFasesTreinador(t: VistaStaff['treinador']) {
  const falta = t.ct.filter((f) => f.min !== null && f.valor < f.min);
  return `<section class="c s12"><h2>Conhecimento táctico</h2><div class="ct-fases">${t.ct.map((f) => `<span class="chip ${falta.includes(f) ? 'mau' : f.valor >= 15 ? 'bom' : ''}">${esc(f.fase)} <b>${f.valor}</b>${f.min !== null ? `<span class="rot">/${f.min}</span>` : ''}</span>`).join('')}</div>
    <div class="rot" style="margin-top:8px">${falta.length ? `Abaixo do mínimo do estilo ${esc(t.estilo)}: ${falta.map((f) => `<b>${esc(f.fase)}</b>, ${esc(f.queda)}`).join(' · ')}.` : `Cumpre o que o estilo ${esc(t.estilo)} pede em todas as fases.`}</div></section>`;
}

/** Perfil (refeito a 31/12/2026, pedido do utilizador): retrato e o essencial em cima; o resto por separadores. */
export function htmlMembroStaff(v: VistaMembroStaff, ui: UiStaff, clube: VistaStaff | null) {
  const m = v.m, fora = v.dono !== undefined, p = v.proposta, tr = v.treinador;
  const t = clube && m.id === `tr:${clube.treinador.id}` ? clube.treinador : null, dd = clube?.dd && m.id === `dd:${clube.dd.id}` ? clube.dd : null;
  // 21/12/2026: alguém de outro clube, livre ou seleccionador — proposta em vez de renovar/despedir.
  const accoes = t ? `${botaoRenov('treinador', t.renov)}<button class="btn" data-pedir-equipa="1" ${v.pedirEquipa ? `disabled title="${esc(v.pedirEquipa)}"` : ''}>Pedir nomes para o staff</button><button class="btn" data-trocar-treinador="1">Trocar de treinador</button>`
    : dd || v.dd ? `<button class="btn" data-despedir-dd="1" data-nome="${esc(m.nome)}">Despedir</button>`
      : fora || tr ? `${p ? `<button class="btn prim" ${p.impedimento ? `disabled title="${esc(p.impedimento)}"` : ''} ${p.tipo === 'staff' ? `data-contratar-fora="${esc(m.id)}"` : `data-contratar-tr="${esc(m.id.slice(3))}"`} data-nome="${esc(m.nome)}" data-custo="${p.custo}" data-sal="${p.salario}">${p.tipo === 'staff' ? 'Fazer proposta' : `Contratar${p.substitui ? ` (sai ${esc(p.substitui)})` : ''}`}</button>` : ''}${v.titular ? `<button class="btn prim" data-titular-staff="${esc(m.id)}" data-nome="${esc(m.nome)}">Tornar titular</button>` : ''}${v.ddLivre ? `<button class="btn prim" data-contratar-dd="${esc(v.ddLivre)}" data-nome="${esc(m.nome)}">Contratar</button>` : ''}`
        : `${botaoRenov(m.id, m.renov)}${(m.promover ?? []).map((d) => `<button class="btn" data-promover-staff="${esc(m.id)}:${d}" data-nome="${esc(m.nome)}" data-ind="${clube?.treinador.indemnizacao ?? 0}" data-principal="${esc(clube?.treinador.nome ?? '')}">${d === 'principal' ? 'Promover a principal' : 'Promover a adjunto'}</button>`).join('')}<button class="btn" data-despedir-staff="${m.id}" data-nome="${esc(m.nome)}" data-custo="${m.indemnizacao}">Despedir</button>`;
  const kv = (rot: string, x: string) => `<span><small>${rot}</small><b>${x}</b></span>`;
  const salario = t?.salario ?? m.salario, fim = t?.fim ?? m.fim;
  const factos = [kv('Idade', `${m.idade} anos`), v.pais ? kv('Nacionalidade', esc(v.pais)) : '', fim ? kv('Contrato', `até ${fim}`) : '', salario ? kv('Salário', `${fM(salario)}/ano`) : '',
    t?.clausula ? kv('Cláusula de rescisão', fM(t.clausula)) : '',
    tr ? kv('Reputação', String(tr.reputacao)) : dd ? kv('Reputação', String(dd.reputacao)) : '', t ? kv('Confiança do conselho', `${t.confianca}/100`) : '', t ? kv('Moral', `${t.moral}/100`) : '', v.ficha ? kv('Personalidade', esc(v.ficha.personalidade)) : ''].filter(Boolean).join('');
  const renov = ui.renovar === 'treinador' && t ? htmlRenov('treinador', t.nome, t.salario, t.fim, t.renov) : ui.renovar === m.id && m.renov ? htmlRenov(m.id, m.nome, m.salario, m.fim, m.renov) : '';
  const f = m.filosofia, formas = tr?.formacoes.slice(0, 3).join(', ');
  const resumo = `${p ? `<section class="c s12"><h2>Proposta</h2><div class="st-factos">${kv(p.tipo === 'staff' ? 'Compensação ao clube' : 'Cláusula ou indemnização', p.custo ? fM(p.custo) : 'Nenhuma')}${kv('Salário pedido', `${fM(p.salario)}${maisEncargos(p.salario, 'tecnico')} por ano`)}${kv('Probabilidade de aceitar', `${p.aceita}%`)}</div>${p.impedimento ? `<p class="st-imp">${esc(p.impedimento)}</p>` : ''}</section>` : ''}
    ${v.traz?.length ? `<section class="c s12"><h2>Quem quer trazer</h2><p class="muted">Se o contratares, vai pedir-te estas pessoas para o corpo técnico. Decides nome a nome.</p><div class="st-lista">${v.traz.map((x) => `<button class="st-p st-traz" data-membro-staff="${esc(x.id)}"><span class="st-pn"><b>${esc(x.nome)}</b><small>${esc(x.cargo)} · ${esc(x.motivo)}</small></span></button>`).join('')}</div></section>` : ''}
    ${htmlMuda(v.muda)}
    ${f ? `<section class="c s6"><h2>Ideias de jogo</h2><b class="st-ideia">${esc(f.estilo)}</b><p class="st-p1">${esc(f.ideia)}</p>${formas || f.esquema ? `<div class="rot">Esquemas: ${esc(formas || f.esquema)}</div>` : ''}${f.encaixe ? `<div class="chip ${ENCAIXE[f.encaixe][0]}" style="margin-top:8px">${f.encaixe === 'mesmo' ? 'A filosofia do clube' : f.encaixe === 'proximo' ? 'Próxima da filosofia do clube' : 'Diferente da filosofia do clube'}</div>` : ''}</section>` : ''}
    ${m.atributos.length ? `<section class="c ${f ? 's6' : 's12'}"><h2>O que mais conta na função</h2>${m.atributos.map(barraAtr).join('')}</section>` : ''}`;
  const trabalho = `${t ? `${clube!.entrosamento ? `<section class="c s12"><h2>Entrosamento da equipa</h2>${htmlEntrosamento(clube!.entrosamento)}</section>` : ''}${htmlFasesTreinador(t)}` : ''}
    ${v.atributos.length && !v.dd ? `<section class="c s12"><h2>O que faz no cargo</h2>${v.atributos.map((a) => `<div class="st-ef"><b class="${corN(a.v)}-t">${a.v}</b><span><b>${esc(a.nome)}</b><small>${esc(a.efeito)}</small></span></div>`).join('')}</section>` : ''}${v.paineis.map(tabelaPainel).join('')}`;
  const tabs: [string, string, string][] = [['dd', 'O que faz', v.dd ? htmlTrabalhoDD(v.dd, v.atributos) : ''], ['resumo', 'Resumo', resumo], ['atributos', 'Atributos', v.ficha ? htmlFichaStaff(v.ficha) : ''], ['carreira', 'Carreira', tr ? htmlCarreiraTreinador(tr.carreira) : ''], ['trabalho', 'No clube', trabalho]];
  const com = tabs.filter((x) => x[2].trim()), sel = com.find((x) => ui.perfil?.id === m.id && x[0] === ui.perfil.tab) ?? com[0];
  return `<div class="topo"><h1>${tr ? 'Treinador' : 'Staff'}</h1><div class="direita"><button class="btn" data-ir-staff="1">‹ Voltar</button></div></div>
  <div class="grelha">${renov}
    <section class="c s12 st-heroi"><div class="st-foto">${av(m.nome, 116, m.foto, m.rosto)}</div><div class="st-quem"><h2>${esc(m.nome)}</h2><p>${esc(m.cargo)}${m.extra && !/^Reputação/.test(m.extra) ? ` · ${esc(m.extra)}` : ''}${v.dono ? ` · ${v.dono.clube ? `<span class="clic" data-clube="${esc(v.dono.clube)}" role="link" tabindex="0">${esc(v.dono.nome)}</span>` : esc(v.dono.nome)}` : ''}</p>
      <div class="st-notas"><span><b>${ovrPar(m.val.ovr)}${setaStaff(m.val.seta)}</b><small>OVR</small></span><span><b>${ovrPar(m.val.pot, 'Potencial (1–100)')}</b><small>Potencial</small></span></div></div>
      <div class="st-factos">${factos}</div>${accoes ? `<div class="st-accoes">${accoes}</div>` : ''}</section>
    ${com.length > 1 ? `<div class="s12 tabs-fin st-tabs" role="group" aria-label="Secções do perfil">${com.map(([id, n]) => `<button data-st-perfil="${id}" data-id="${esc(m.id)}" class="${id === sel[0] ? 'on' : ''}" aria-pressed="${id === sel[0]}">${n}</button>`).join('')}</div>` : ''}
    ${sel?.[2] ?? ''}
  </div>`;
}

/** Director desportivo do clube (31/12/2026): o que tem em mãos, com um botão para o mandar tratar de cada coisa. */
function htmlTrabalhoDD(d: VistaTrabalhoDD, atr: VistaMembroStaff['atributos']): string {
  const A = d.autonomia, sn = (on: boolean, valor: string, rot: string, sub: string) => `<button class="dd-auto ${on ? 'on' : ''}" data-dd-auto="${valor}" aria-pressed="${on}"><i></i><span><b>${rot}</b><small>${sub}</small></span></button>`;
  const jog = (x: { id: string; nome: string; pos: string; idade: number; ovr: number }, sub: string, botao: string) => `<div class="st-l"><button class="st-p st-traz" data-jogador="${esc(x.id)}"><span class="st-pn"><b>${esc(x.nome)}</b><small>${x.pos} · ${x.idade} anos · ${sub}</small></span><b class="num">${x.ovr}</b></button>${botao}</div>`;
  const vazio = (t: string) => `<p class="muted">${t}</p>`;
  return `<section class="c s12"><h2>Pode tratar disto sozinho</h2><div class="dd-autos">${sn(A.renovacoes, `${A.renovacoes ? 0 : 1}:${A.colocar ? 1 : 0}`, 'Renovações', 'Uma por semana, sem passar muito do que o agente pede')}${sn(A.colocar, `${A.renovacoes ? 1 : 0}:${A.colocar ? 0 : 1}`, 'Jogadores a mais', 'Procura-lhes clube quando o mercado está aberto')}</div></section>
    <section class="c s6"><h2>Contratos a tratar</h2>${d.renovar.length ? `<div class="st-lista">${d.renovar.map((x) => jog(x, `até ${x.fim}<br>deve pedir ${fM(x.pede)}/ano`, `<button class="btn mini" data-dd-renovar="${esc(x.id)}" data-nome="${esc(x.nome)}" data-tecto="${x.tecto}">Mandar renovar</button>`)).join('')}</div>` : vazio('Nenhum contrato importante perto do fim.')}</section>
    <section class="c s6"><h2>Jogadores a colocar</h2>${d.colocar.length ? `<div class="st-lista">${d.colocar.map((x) => jog(x, esc(x.motivo), `<button class="btn mini" data-dd-colocar="${esc(x.id)}" data-nome="${esc(x.nome)}">${x.listado ? 'Oferecer a clubes' : 'Procurar clube'}</button>`)).join('')}</div>` : vazio('Ninguém a mais no plantel.')}</section>
    ${d.staff ? `<section class="c s12"><h2>Onde o staff é mais fraco</h2><div class="linha-kv"><span><b>${esc(d.staff.area)}</b> <span class="muted">${esc(d.staff.nomeCargo)}</span></span>${d.staff.livre ? `<button class="btn mini" data-membro-staff="${esc(d.staff.livre.id)}">Ver ${esc(d.staff.livre.nome)}</button>` : `<button class="btn mini" data-staff-tab="contratar" data-cargo="${esc(d.staff.cargo)}" data-ir-staff="1">Procurar</button>`}</div></section>` : ''}
    <section class="c s12"><h2>O que já fez</h2>${d.feito.length ? d.feito.map((f) => `<div class="linha-kv"><span>${esc(f.texto)}</span><span class="rot">${esc(f.data)}</span></div>`).join('') : vazio('Ainda nada. Numa negociação também o podes mandar regatear por ti, até ao limite que lhe deres.')}</section>
    <section class="c s12"><h2>O que vale nas conversas</h2>${atr.map((a) => `<div class="st-ef"><b class="${corN(a.v)}-t">${a.v}</b><span><b>${esc(a.nome)}</b><small>${esc(a.efeito)}</small></span></div>`).join('')}</section>`;
}

/** Quem o treinador quer no corpo técnico: aceitar ou recusar nome a nome (ou todos). */
function htmlEquipaPedida(q: NonNullable<VistaStaff['equipa']>): string {
  const ab = q.itens.filter((x) => x.estado === 'aberto'), pode = ab.filter((x) => !x.impedimento), custoDe = (x: (typeof ab)[number]) => x.custo + (x.sai?.indemnizacao ?? 0);
  const linha = (x: (typeof ab)[number]) => `<div class="st-l st-ped"><button class="st-p" data-membro-staff="${esc(x.membro)}">${av(x.nome, 44, x.foto, x.rosto)}<span class="st-pn"><b>${esc(x.nome)}</b><small>${esc(x.cargo)} · ${x.idade} anos<br>${esc(x.motivo)}</small></span>${ovrPar(x.val.ovr)}</button>
      <div class="st-ped-p">${x.estado !== 'aberto' ? `<span class="chip ${x.estado === 'aceite' ? 'bom' : ''}">${x.estado === 'aceite' ? 'Contratado' : 'Recusado'}</span>` : `<small>${x.impedimento ? `<span class="nao">${esc(x.impedimento)}</span>` : `${fM(x.salario)}/ano${x.custo ? ` · ${fM(x.custo)} ao clube dele` : ''}${x.sai ? ` · sai ${esc(x.sai.nome)}${x.sai.indemnizacao >= 1000 ? ` (${fM(x.sai.indemnizacao)})` : ''}` : ' · lugar vago'}`}</small>
      <span>${x.impedimento ? '' : `<button class="btn mini prim" data-equipa-sim="${esc(x.membro)}" data-nome="${esc(x.nome)}" data-custo="${custoDe(x)}">Aceitar</button>`}<button class="btn mini" data-equipa-nao="${esc(x.membro)}">Recusar</button></span>`}</div></div>`;
  return `<section class="c s12 st-equipa"><h2>${esc(q.treinador)} quer trabalhar com</h2><p class="muted">Espera pela tua resposta até ${esc(q.ate)}. Aceitar agrada-lhe; recusar baixa-lhe um pouco a moral.</p>${q.itens.map(linha).join('')}
    ${ab.length > 1 ? `<div class="st-accoes">${pode.length > 1 ? `<button class="btn prim" data-equipa-sim="${esc(pode.map((x) => x.membro).join(','))}" data-nome="${pode.length} pessoas" data-custo="${pode.reduce((s, x) => s + custoDe(x), 0)}">Aceitar ${pode.length === ab.length ? 'todos' : `os ${pode.length} possíveis`}</button>` : ''}<button class="btn" data-equipa-nao="${esc(ab.map((x) => x.membro).join(','))}">Recusar todos</button></div>` : ''}</section>`;
}

const ENCAIXE: Record<string, [string, string]> = { mesmo: ['bom', 'é a do clube'], proximo: ['info', 'próxima da do clube'], distante: ['aviso', 'diferente da do clube'] };
/** Filosofia de jogo (estilo · esquema), com a cor de como encaixa na do clube. */
/** Entrosamento da equipa (25/12/2026): total e as quatro componentes (Plantel → Entrosamento e Staff). */
export const htmlEntrosamento = (e?: VistaEntrosamento) => (e ? `<div class="linha-kv" style="align-items:center"><span><b class="num" style="font-size:28px">${e.total}</b><span class="rot">/100</span> <span class="chip ${e.cor}">${esc(e.nivel)}</span></span><span class="rot">Efeito no jogo: <b>${e.efeito > 0 ? '+' : ''}${String(e.efeito).replace('.', ',')}%</b></span></div>
  <div class="entro">${e.partes.map((p) => `<div class="entro-l" title="${esc(p.ajuda)}"><span>${esc(p.nome)} <span class="rot">${p.peso}%</span></span><div class="ped-barra" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.valor}" aria-label="${esc(p.nome)}"><i style="width:${p.valor}%;background:var(${p.valor >= 70 ? '--bom' : p.valor >= 50 ? '--aviso' : '--mau'})"></i></div><b class="num">${p.valor}</b></div>`).join('')}</div>
  <div class="rot" style="margin-top:8px">${esc(e.treinador.nome)} está no clube há ${esc(e.treinador.tempo)}; passa as ideias ${esc(e.treinador.ritmo)}. Ideias ${esc(e.treinador.ideias)}.</div>` : '');
export const htmlFilosofia = (f?: VistaFilosofia) => (f ? `<span class="chip ${f.encaixe ? ENCAIXE[f.encaixe][0] : ''}" title="${esc(f.ideia)}${f.encaixe ? ` Filosofia ${ENCAIXE[f.encaixe][1]}.` : ''}">Filosofia: <b>${esc(f.estilo)}</b>${f.esquema ? ` · ${esc(f.esquema)}` : ''}</span>` : '');

const semAcentos = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Staff (refeito a 31/12/2026, pedido do utilizador): Equipa mostra só quem é quem; Contratar, quem se pode ir buscar. O resto está no perfil. */
export function htmlStaff(v: VistaStaff, ui: UiStaff) {
  const t = v.treinador, contratar = ui.tab === 'contratar';
  const acaba = (fim: number) => fim > 0 && Date.UTC(fim, 5, 30) / 864e5 - v.dia <= 365;
  const pessoa = (id: string, nome: string, cargo: string, val: ValoresStaff, foto: string | null | undefined, rosto: string | undefined, aviso = '') => `<button class="st-p" data-membro-staff="${esc(id)}">${av(nome, 48, foto, rosto)}<span class="st-pn"><b>${esc(nome)}</b><small>${esc(cargo)}</small>${aviso}</span>${ovrPar(val.ovr)}</button>`;
  const avisoC = (fim: number, r?: VistaRenov) => (r?.estado === 'aberta' ? '<em class="info">renovação em curso</em>' : acaba(fim) ? `<em>contrato acaba em ${fim}</em>` : '');
  const mr = ui.renovar && ui.renovar !== 'treinador' ? v.departamentos.flatMap((d) => d.membros).find((m) => m.id === ui.renovar) : null;
  const caixa = ui.renovar === 'treinador' ? htmlRenov('treinador', t.nome, t.salario, t.fim, t.renov) : mr?.renov ? htmlRenov(mr.id, mr.nome, mr.salario, mr.fim, mr.renov) : '';
  const topo = `<div class="topo"><h1>Staff</h1><span class="sub">${fM(v.custo)} por ano, de um orçamento de ${fM(v.orcamento)}</span></div>
  <div class="tabs-fin" role="group" aria-label="Secções do Staff">${([['equipa', 'Equipa'], ['contratar', 'Contratar']] as const).map(([k, n]) => `<button data-staff-tab="${k}" class="${contratar === (k === 'contratar') ? 'on' : ''}" aria-pressed="${contratar === (k === 'contratar')}">${n}</button>`).join('')}<button data-ir-impacto="1">Impacto</button></div>`;
  if (contratar) return topo + htmlContratar(v, ui);
  return topo + `<div class="grelha">${caixa}
    <button class="c s12 st-tr" data-membro-staff="tr:${esc(t.id)}">${av(t.nome, 92, t.foto, t.rosto)}<span class="st-pn"><small>Treinador principal</small><b>${esc(t.nome)}</b>${t.filosofia ? `<span>${esc(t.filosofia.estilo)}</span>` : ''}${avisoC(t.fim, t.renov)}</span><span class="st-tr-o">${ovrPar(t.val.ovr)}<small>OVR</small></span></button>
    ${v.equipa ? htmlEquipaPedida(v.equipa) : ''}
    ${[...(v.dd ? [{ nome: 'Direcção', membros: [] as MembroVista[], dd: v.dd }] : []), ...v.departamentos.map((d) => ({ ...d, dd: null }))].map((d) => `<section class="s12 st-dep"><h2>${esc(d.nome)}</h2><div class="st-grelha">${d.dd ? pessoa(`dd:${d.dd.id}`, d.dd.nome, 'Director desportivo', d.dd.val, null, d.dd.rosto) : ''}${d.membros.map((m) => pessoa(m.id, m.nome, `${m.cargo}${m.extra ? ` · ${m.extra}` : ''}`, m.val, m.foto, m.rosto, avisoC(m.fim, m.renov))).join('') || (d.dd ? '' : '<p class="muted">Ninguém neste departamento.</p>')}</div></section>`).join('')}
    ${v.dd ? '' : '<section class="c s12"><div class="linha-kv"><span>O clube não tem director desportivo.</span><button class="btn" data-staff-tab="contratar" data-cargo="dd">Escolher</button></div></section>'}
    ${htmlQuadro(v.quadro, true)}
  </div>`;
}

function htmlContratar(v: VistaStaff, ui: UiStaff): string {
  const linha = (id: string, nome: string, sub: string, val: ValoresStaff, foto: string | null | undefined, rosto: string | undefined, botao: string) => `<div class="st-l"><button class="st-p" data-membro-staff="${esc(id)}">${av(nome, 44, foto, rosto)}<span class="st-pn"><b>${esc(nome)}</b><small>${sub}</small></span>${ovrPar(val.ovr)}</button>${botao}</div>`;
  const linhaTL = (x: VistaStaff['treinadoresLivres'][number]) => linha(`tr:${x.id}`, x.nome, `${x.selecao ? `Seleccionador · ${esc(x.selecao)} · ` : ''}${x.idade} anos · ${esc(x.filosofia?.estilo ?? x.estilo)}<br>${fM(x.salario)}/ano${x.indemnizacao ? ` + ${fM(x.indemnizacao)} à federação` : ''} · ${x.aceita >= 50 ? `aceita ${x.aceita}%` : `<span class="nao">não aceita vir (${x.aceita}%)</span>`}`, x.val, x.foto, x.rosto,
    x.aceita >= 50 ? `<button class="btn mini" data-contratar-tr="${x.id}" data-nome="${esc(x.nome)}">Contratar</button>` : '');
  const linhaSL = (m: VistaStaff['livres'][number]) => { const cheio = !!v.vagas[m.cargoId] && v.vagas[m.cargoId].tem >= v.vagas[m.cargoId].max; return linha(m.id, m.nome, `${esc(m.cargo)} · ${m.idade} anos<br>${fM(m.salarioPedido)}/ano${cheio ? ' · cargo cheio' : ''}`, m.val, m.foto, m.rosto, cheio ? '' : `<button class="btn mini" data-contratar-staff="${m.id}" data-nome="${esc(m.nome)}" data-sal="${m.salarioPedido}">Contratar</button>`); };
  const membros = v.departamentos.flatMap((d) => d.membros), nomeCargo = (id: string) => v.livres.find((x) => x.cargoId === id)?.cargo ?? membros.find((x) => x.cargoId === id)?.cargo ?? id;
  // Pesquisa por nome ou cargo: o staff do clube (filtrado aqui) e os livres que o motor encontrou (todos, não só os melhores).
  const pq = v.pesquisa, tq = semAcentos(ui.pesquisa ?? '');
  const doClube = pq ? membros.filter((m) => [m.nome, m.cargo].some((x) => semAcentos(x).includes(tq))) : [];
  const bloco = (titulo: string, xs: string[]) => (xs.length ? `<h3>${titulo}</h3><div class="st-lista">${xs.join('')}</div>` : '');
  const achados = pq ? bloco('No teu clube', doClube.map((m) => linha(m.id, m.nome, `${esc(m.cargo)} · ${m.idade} anos`, m.val, m.foto, m.rosto, ''))) + bloco('Treinadores livres', pq.treinadoresLivres.map(linhaTL)) + bloco('Staff livre', pq.livres.map(linhaSL)) || `<p class="muted">Ninguém com «${esc(pq.termo)}» no nome ou no cargo.</p>` : '';
  const c = ui.cargo, op = (k: string, n: string) => `<option value="${k}" ${k === c ? 'selected' : ''}>${esc(n)}</option>`;
  const lista = c === 'treinador' ? `<div class="filtros"><div class="seg" role="group" aria-label="Como sai o actual">${([['mutuo_acordo', 'Mútuo acordo'], ['resultados', 'Por resultados']] as const).map(([k, n]) => `<button data-motivo="${k}" class="${k === ui.motivo ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <p class="muted">${esc(v.treinador.nome)} sai com indemnização de ${ui.motivo === 'resultados' ? 'tudo o que falta do contrato' : 'parte do que falta do contrato'} (até ${fM(v.treinador.indemnizacao)}).${ui.motivo === 'resultados' ? ' Despedir por resultados estraga a imagem do clube junto dos treinadores.' : ''}</p>${bloco('Livres e seleccionadores', v.treinadoresLivres.map(linhaTL)) || '<p class="muted">Nenhum disponível.</p>'}`
    : c === 'dd' ? bloco('Directores desportivos livres', v.ddLivres.map((x) => linha(`dd:${x.id}`, x.nome, `${x.idade} anos · reputação ${x.reputacao}`, x.val, null, undefined, `<button class="btn mini" data-contratar-dd="${x.id}" data-nome="${esc(x.nome)}">Contratar</button>`))) || '<p class="muted">Nenhum disponível que aceite o clube.</p>'
      : c ? bloco('Os melhores livres', v.livres.filter((m) => m.cargoId === c).map(linhaSL)) || '<p class="muted">Sem livres neste cargo.</p>' : '';
  return `<div class="grelha"><section class="c s12 st-contratar">
      <label class="st-campo"><span>Cargo</span><select data-cargo-staff="1">${op('', 'Escolhe o cargo…')}${op('treinador', 'Treinador principal')}${op('dd', 'Director desportivo')}${Object.keys(v.vagas).map((k) => op(k, `${nomeCargo(k)} (${v.vagas[k].tem} de ${v.vagas[k].max})`)).join('')}</select></label>
      <label class="st-campo"><span>Nome ou cargo</span><input type="search" data-pesq-staff="1" value="${esc(ui.pesquisa ?? '')}" placeholder="Procurar entre o teu staff e os livres"></label>
      <div class="st-accoes"><button class="btn" data-abrir-procura="procura">Procurar no mundo</button><button class="btn" data-abrir-procura="melhores">Melhores treinadores</button></div>
      ${achados}${lista}</section></div>`;
}

// ---------------------------------------------------------------- Finanças e Conselho

// ---------------------------------------------------------------- Infraestruturas

export function htmlInfra(v: VistaInfra) {
  const img = (k: string, n: number) => `<img class="infra-3d" src="./img/infra/${k === 'estadio' ? `estadio-${Math.max(1, n)}-${v.tamanho}` : `${k}-${Math.max(1, n)}`}.webp" alt="${esc(k)} nível ${n}" loading="lazy" decoding="async">`;
  const e = v.estadio, pct = (x: number) => `${Math.round(100 * x)}%`, n2 = (x: number) => x.toFixed(2).replace('.', ',');
  const barra = (x: number) => `<div style="height:8px;border-radius:4px;background:var(--linha,#ddd);overflow:hidden;margin-top:4px"><div style="height:100%;width:${Math.round(Math.max(0, Math.min(100, x)))}%;background:${x < 40 ? 'var(--mau,#c0392b)' : x < 60 ? 'var(--aviso,#e1a100)' : 'var(--bom,#2e8b57)'}"></div></div>`;
  const kv = (a: string, b: string) => `<div class="linha-kv"><span class="muted">${esc(a)}</span><span>${b}</span></div>`;
  const nomeProp: Record<string, string> = { proprio: 'Próprio', municipal: 'Municipal (renda)', partilhado: 'Partilhado', terceiros: 'De terceiros (renda)' };
  const pj = e.projecto;
  const estadio = `<section class="c s8"><h2>Estádio — ${esc(e.nome)}${pj ? `<span class="chip info" style="margin-left:auto">${esc(pj.tipo)} · ${esc(pj.fase)}</span>` : ''}</h2>
    ${img('estadio', e.nivel)}
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px"><span class="num grande">${e.capacidade.toLocaleString('pt-PT')}</span><span class="muted">lugares · nível ${e.nivel}/10 (derivado)</span></div>
    ${kv('Estado', `${Math.round(e.estado)}/100`)}${barra(e.estado)}
    ${kv('Construído / última reforma', `${e.anoConstrucao}${e.anoReforma ? ` / ${e.anoReforma}` : ''}`)}
    ${kv('Propriedade', esc(nomeProp[e.propriedade] ?? e.propriedade) + (e.partilha ? ` · partilha com ${esc(e.partilha)}` : ''))}
    ${kv('Naming', e.naming > 0 ? `${esc(e.namingNome || 'contrato')} · ${fM(e.naming)}/ano até ${e.namingFim}` : '—')}
    ${kv('Categoria UEFA · relvado · pista', `${e.uefa} · ${esc(e.relvado)} · ${e.pista ? 'com pista' : 'sem pista'}`)}
    <div class="rot">Finais UEFA: categoria 4 e ≥30 000 lugares para a Conference League (UEL ≥40 000, Champions ≥55 000). <button class="btn" data-ir="finais">Finais UEFA</button></div>
    ${kv('Hospitalidade', pct(e.hospitalidade) + ' dos lugares')}
    ${kv(e.renda > 0 ? 'Renda anual' : 'Manutenção necessária/ano', fM(e.renda > 0 ? e.renda : e.manutencaoAno))}
    ${kv('Pressão de lotação (procura/lugares)', `${n2(e.pressaoActual)} esta época${e.pressao.length ? ` · últimas: ${e.pressao.map(n2).join(' / ')}` : ''}`)}
    ${kv('Ocupação média · esgotados (última época)', `${pct(e.ocupacao)} · ${pct(e.esgotados)}`)}
    ${pj ? `<h3 style="margin-top:12px">${esc(pj.tipo)}</h3>
      ${kv('Fase · conclusão prevista', `${esc(pj.fase)} · ${esc(e.fimTxt)}${pj.atraso ? ` (atraso ${pj.atraso} meses)` : ''}`)}
      ${kv('Orçamento · custo actual · pago', `${fM(pj.orcamento)} · ${fM(pj.custo)} · ${fM(pj.pago)}`)}
      ${pj.lugares && pj.tipo !== 'Renovação' ? kv('Lugares no fim', pj.lugares.toLocaleString('pt-PT')) : ''}
      ${kv('Durante a obra', pj.aluga ? 'joga num estádio alugado (70% dos lugares)' : pj.reducao ? `−${pct(pj.reducao)} de lugares` : 'sem perda de lugares')}
      ${kv('Financiamento', ['caixa', 'banco', 'dono', 'naming', 'publico', 'outros'].map((k) => [k, (pj.financiamento as Record<string, number>)[k]] as const).filter(([, x]) => x > 0).map(([k, x]) => `${({ caixa: 'tesouraria', banco: 'banco', dono: 'dono', naming: 'adiantamento de naming', publico: 'apoio público', outros: 'venda do antigo/obrigações' } as Record<string, string>)[k]} ${fM(x)}`).join(' · ') || '—')}`
    : `<h3 style="margin-top:12px">Projectos</h3><div class="ob-ops">${botaoObra(v, 'e3')}${botaoObra(v, 'e2')}${botaoObra(v, 'e1')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn" data-ob-lug="e2">Lugares da ampliação</button><button class="btn" data-ob-lug="e1">Lugares do estádio novo</button>
      <button class="btn" data-fechar-sect="1">Fechar sectores</button></div>`}
    <h3 style="margin-top:12px">Licenciamento</h3>
    ${kv('Situação', `${esc(e.licenca.estado)}${e.licenca.codigo ? ` · prazo ${esc(e.prazoTxt)}` : ''}`)}
    ${e.licenca.motivos ? kv('Incumprimento', esc(e.licenca.motivos)) : ''}
    ${e.licenca.requisitos ? kv('Requisitos da liga', `${e.licenca.requisitos.capacidade.toLocaleString('pt-PT')} lugares · estado ≥ ${e.licenca.requisitos.estado}${e.licenca.requisitos.proibe_sintetico ? ' · sem sintético' : ''}${e.licenca.requisitos.condicao_instalacoes ? ` · CT/academia ≥ ${e.licenca.requisitos.condicao_instalacoes}` : ''}`) : ''}
  </section>`;
  const rec = `<section class="c s4"><h2>Recomendações</h2>${v.recomendacoes.length ? v.recomendacoes.map((r) => `<div class="rot" style="margin-top:6px">• ${esc(r)}</div>`).join('') : '<div class="rot">Nada urgente.</div>'}
    <h3 style="margin-top:12px">Departamento de Scouting</h3>
    ${kv('Qualidade', `${v.scouting.q}/10`)}${kv('Olheiros (máx.) · nível máximo atraído', `${v.scouting.maxOlheiros} · ${v.scouting.tecto}/20`)}${kv('Cobertura', pct(v.scouting.cobertura))}
    ${v.scouting.obra ? kv('Obra pronta', esc(v.scouting.obra)) : `<div class="ob-ops">${botaoObra(v, 'sc')}</div>`}
  </section>`;
  const blocos = v.blocos.map((b, i) => `<section class="c s4"><h2>${esc(b.nome)}${b.obra ? `<span class="chip info" style="margin-left:auto">${b.obra.modo === 1 ? 'a melhorar' : 'a renovar'} · ${esc(b.fimTxt)}</span>` : ''}</h2>
    <div style="display:flex;align-items:center;gap:8px"><span class="num grande">${b.q}</span><span class="muted">qualidade / 10 · nível efectivo ${b.nivel.toFixed(1).replace('.', ',')}</span></div>
    ${kv('Condição', `${Math.round(b.c)}/100`)}${barra(b.c)}
    <div class="ob-ops">${botaoObra(v, `b${i}:1`)}${botaoObra(v, `b${i}:2`)}</div></section>`).join('');
  return `<div class="topo"><h1>Estádio e infraestruturas</h1><span class="sub">Caixa ${fM(v.caixa)} · orçamento de infraestruturas ${fM(v.orcamento)}/época</span></div>
  ${htmlObras(v)}
  <div class="grelha">${estadio}${rec}</div>
  <div class="topo" style="margin-top:16px"><h1 style="font-size:1.2em">Instalações</h1><span class="sub">Cada bloco: Qualidade 1–10 (obra para subir) e Condição 0–100 (gasta-se 3–5/ano; renovar repõe). Efeito = máximo × f(Q) × f(C).</span></div>
  <div class="grelha">${blocos}</div>`;
}

// ---------------------------------------------------------------- Competições

export interface UiComp extends UiJornadas { comp: string; tab: string; premio: string; pesq: string; aberto: boolean;
  /** Rankings da carreira (18/12/2026): âmbito e período. */
  rank?: 'liga' | 'pais' | 'mundo'; periodo?: 'carreira' | 'epoca';
  /** Fase escolhida nas continentais ('' = fase de liga ou a primeira). */
  fase?: string;
  /** Tabela (24/12/2026): vista clássica ou "Plantel e projecção", e o clube com o porquê da projecção aberto. */
  vistaTab?: 'class' | 'proj' | 'pub'; projDet?: string }
const ZONA_TL: Record<string, string> = { oitavos: 'ucl', po_ko: 'playoff', ucl: 'ucl', uel: 'uel', uecl: 'uecl', cont: 'ucl', sobe: 'ucl', po_sobe: 'uel', po_desce: 'playoff', desce: 'desc' };

export function htmlCompeticoes(v: VistaCompeticoes, ui: UiComp) {
  const tabs = ['Classificação', 'Calendário', 'Estatísticas', 'Rankings', 'Histórico de campeões', 'Prémios'];
  const nomeSel = v.comps.find((x) => x.id === v.sel)?.nome ?? v.sel;
  const cab = `<div class="topo"><h1>Competições</h1><span class="sub">${urlLogoCompeticao(v.sel) ? `${logoCompeticao(v.sel, nomeSel, 40)} ` : ''}${esc(nomeSel)}</span><div class="direita"><button class="btn" data-ir="finais">Sedes das finais</button></div></div>
    <div class="filtros">${htmlSeletorComp(v, ui)}
    <div class="seg" role="group">${tabs.map((t) => `<button data-tabc="${t}" class="${t === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  if (ui.tab === 'Calendário') return cab + htmlCalendarioComp(v, ui);
  if (ui.tab === 'Estatísticas') {
    const notas = (x: VistaCompeticoes['marcadores'][number]) => (x.antes ? `<div class="muted">antes: ${esc(x.antes)}</div>` : '') + (x.agora ? `<div class="muted">agora: ${esc(x.agora)}</div>` : '');
    // No telemóvel estreito o clube passa para baixo do nome (os jogos e os golos ficam sempre à vista).
    const t = (l: VistaCompeticoes['marcadores'], k: 'g' | 'a', tit: string) => `<section class="c s6"><h2>${tit}</h2><div class="tab-wrap"><table class="est-comp"><thead><tr><th class="r">#</th><th>Jogador</th><th class="clb">Clube</th><th class="r">Jogos</th><th class="r">${k === 'g' ? 'Golos' : 'Assist.'}</th><th class="r">${k === 'g' ? 'Assist.' : 'Golos'}</th></tr></thead><tbody>${l.map((x, i) => {
      const clb = `<span class="clb-n">${escudo(x.cores, 18)}<span>${esc(x.clube)}</span></span>${notas(x)}`;
      return `<tr class="${x.meu ? 'meu' : ''}"><td class="r">${i + 1}</td><td><b>${esc(x.nome)}</b> <span class="muted">${x.pos}</span><div class="clb-sob">${clb}</div></td><td class="clb">${clb}</td><td class="r">${x.j}</td><td class="r"><b class="num" style="font-size:18px">${x[k]}</b></td><td class="r">${k === 'g' ? x.a : x.g}</td></tr>`;
    }).join('') || '<tr><td colspan="6" class="muted">Ainda sem dados.</td></tr>'}</tbody></table></div></section>`;
    return cab + `<div class="grelha">${t(v.marcadores, 'g', 'Melhores marcadores')}${t(v.assistentes, 'a', 'Melhores assistentes')}</div><div class="rot" style="margin-top:6px">Jogos, golos e assistências só nesta competição e nesta época, pelo clube por que foram feitos (as de todas as competições estão na ficha de cada jogador).</div>`;
  }
  if (ui.tab === 'Rankings') return cab + htmlRankings(v, ui);
  if (ui.tab === 'Histórico de campeões') {
    const ehLiga = v.historico.some((l) => l.terceiro || l.marcador);
    const linhaH = (l: VistaCompeticoes['historico'][number]) => `<tr class="${l.fonte === 'jogo' ? 'meu' : ''}"><td>${esc(l.epoca)}${l.grupo ? ` <span class="muted">${esc(l.grupo)}</span>` : ''}${l.fonte === 'jogo' ? ' <span class="chip info">jogo</span>' : ''}</td><td><span class="comp-clube">${l.coresCampeao ? escudo(l.coresCampeao, 20) : ''}<b>${esc(l.campeao || '—')}</b></span></td><td class="muted"><span class="comp-clube">${l.coresVice ? escudo(l.coresVice, 18) : ''}${esc(l.vice)}</span></td>${ehLiga ? `<td class="muted so-l">${esc(l.terceiro)}</td><td class="so-l">${esc(l.marcador)}</td>` : `<td>${esc(l.final)}</td>`}</tr>`;
    return cab + `<div class="grelha"><section class="c s7"><h2>Campeões${v.inicio ? ` · desde ${v.inicio}` : ''}<span class="acao" style="color:var(--suave)">${v.historico.length} épocas</span></h2><div class="tab-wrap" style="max-height:560px;overflow-y:auto"><table><thead><tr><th>Época</th><th>Campeão</th><th>Vice</th>${ehLiga ? '<th class="so-l">3.º</th><th class="so-l">Melhor marcador</th>' : '<th>Final</th>'}</tr></thead><tbody>${v.historico.map(linhaH).join('') || '<tr><td colspan="5" class="muted">Sem histórico: começa com o jogo.</td></tr>'}</tbody></table></div>${v.historicoAntes.length ? `<details class="hist-antes"><summary>Antes de ${v.inicio} (${v.historicoAntes.length} épocas)</summary><div class="tab-wrap" style="max-height:400px;overflow-y:auto"><table><tbody>${v.historicoAntes.map(linhaH).join('')}</tbody></table></div></details>` : ''}${v.parcial ? '<div class="rot" style="margin-top:8px">Antes da carreira só estão os títulos dos clubes que hoje jogam nas divisões cobertas; os anos em falta foram ganhos por outros.</div>' : ''}</section>
      <section class="c s5"><h2>Títulos por clube</h2><div class="tab-wrap" style="max-height:560px;overflow-y:auto"><table><thead><tr><th class="r">#</th><th>Clube</th><th class="r">Títulos</th>${v.inicio ? `<th class="r so-l">Antes de ${v.inicio}</th>` : ''}<th class="r">Vices</th></tr></thead><tbody>${v.titulos.map((x, i) => `<tr><td class="r">${i + 1}</td><td><span class="comp-clube">${x.cores ? escudo(x.cores, 20) : ''}<b>${esc(x.clube)}</b></span></td><td class="r"><b class="num" style="font-size:18px">${x.titulos}</b>${x.noJogo ? ` <span class="chip info" title="Ganhos no jogo">+${x.noJogo}</span>` : ''}</td>${v.inicio ? `<td class="r so-l muted">${x.anteriores || ''}</td>` : ''}<td class="r">${x.vices}</td></tr>`).join('')}</tbody></table></div></section></div>`;
  }
  if (ui.tab === 'Prémios') {
    const p = v.premios.find((x) => x.id === ui.premio) ?? v.premios[0];
    return cab + `<div class="filtros"><div class="seg" role="group">${v.premios.map((x) => `<button data-premio="${x.id}" class="${x.id === p?.id ? 'on' : ''}">${esc(x.nome)}</button>`).join('')}</div></div>
      <section class="c"><div class="tab-wrap" style="max-height:600px;overflow-y:auto"><table class="tab-premio"><thead><tr><th>Ano</th><th>Vencedor</th><th>Clube</th><th>Nota</th></tr></thead><tbody>${(p?.lista ?? []).map((x) => `<tr class="${x.fonte === 'jogo' ? 'meu' : ''}"><td>${x.ano}${x.fonte === 'jogo' ? ` <span class="chip info">jogo</span> <button class="btn mini" style="min-height:26px" data-ver-cerimonia="${x.ano}">Ver cerimónia</button>` : ''}</td><td><b>${esc(x.jogador || '—')}</b></td><td><span class="comp-clube">${x.cores ? escudo(x.cores, 18) : ''}${esc(x.clube)}</span></td><td class="muted">${esc(x.nota)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  // Continentais: filtro da fase (fase de liga, play-off, oitavos, …).
  const FASES_UEFA = ['Fase de liga', 'Play-off', 'Oitavos-de-final', 'Quartos-de-final', 'Meias-finais', 'Final'];
  // Taças, supertaças, play-offs e barragens: só as rondas; continentais: os jogos (ou a fase de liga) e as fases a eliminar.
  // Abre na fase mais recente já sorteada.
  const taca = ['taca', 'supertaca', 'playoff', 'barragem'].includes(v.tipoSel) || (v.tipoSel === 'continental' && v.sel.endsWith('_PO'));
  const nomesF = v.faseLiga ? FASES_UEFA : taca ? v.fases.map((f) => f.nome) : v.fases.length ? ['Jogos', ...v.fases.map((f) => f.nome)] : [];
  const fase = nomesF.includes(ui.fase ?? '') ? ui.fase! : v.fases.at(-1)?.nome ?? nomesF[0] ?? '';
  const filtroF = nomesF.length > 1 ? `<div class="filtros"><div class="seg" role="group" aria-label="Fase">${nomesF.map((n) => `<button data-fasec="${esc(n)}" class="${n === fase ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>` : '';
  if (nomesF.length && fase !== 'Fase de liga' && fase !== 'Jogos') return cab + filtroF + htmlFaseKO(v.sel, nomeSel, fase, v.fases.find((x) => x.nome === fase)?.eliminatorias ?? []);
  if (v.publico && ui.vistaTab === 'pub') return cab + filtroF + segTabela(ui, true) + htmlTabelaPublico(v.publico, escudo, esc);
  if (v.tabela && ui.vistaTab === 'proj') return cab + filtroF + segTabela(ui, !!v.publico) + htmlTabelaProjecao(v, ui);
  if (v.tabela) return cab + filtroF + segTabela(ui, !!v.publico) + `<section class="tabela-liga">
    <div class="tl-linha tl-cab"><span class="tl-pos">Pos</span><span class="tl-clube"></span><span>J</span><span>V</span><span>E</span><span>D</span><span class="tl-g" title="Golos marcados">GM</span><span class="tl-g" title="Golos sofridos">GS</span><span title="Diferença de golos">DG</span><span class="tl-pts">Pts</span></div>
    ${v.tabela.map((t) => `<div class="tl-linha ${t.meu ? 'meu' : ''}"><span class="tl-pos z-${ZONA_TL[t.zona] ?? 'nada'}">${String(t.pos).padStart(2, '0')}</span><span class="tl-clube clube-lig" data-clube="${esc(t.id)}" role="link" tabindex="0">${escudo(t.cores, 22)}<b>${esc(t.clube)}</b></span><span>${t.j}</span><span>${t.v}</span><span>${t.e}</span><span>${t.d}</span><span class="tl-g">${t.gm}</span><span class="tl-g">${t.gs}</span><span>${t.gm - t.gs > 0 ? '+' : ''}${t.gm - t.gs}</span><span class="tl-pts">${t.pts}</span></div>`).join('')}
  </section>${v.faseLiga ? `<div class="tl-leg"><span><i class="z-ucl"></i>${v.faseLiga.directos[0]}.º–${v.faseLiga.directos[1]}.º: oitavos-de-final</span><span><i class="z-playoff"></i>${v.faseLiga.playoff[0]}.º–${v.faseLiga.playoff[1]}.º: play-off</span><span><i class="z-nada"></i>Eliminados</span></div>` : ''}`;
  if (taca && !v.fases.length) return cab + `<section class="c"><div class="rot">${v.tipoSel === 'supertaca' ? 'Supertaça sem participantes nesta época.' : v.tipoSel === 'taca' ? 'A taça ainda não começou: as eliminatórias aparecem aqui à medida que são sorteadas.' : 'Ainda sem participantes: as eliminatórias aparecem aqui quando forem conhecidos.'}</div></section>`;
  return cab + filtroF + `<section class="c"><h2>Jogos</h2>${v.jogos.map((x) => `<div class="jogo-l ${x.meu ? 'meu-l' : ''}"><span class="muted">${x.data}<div class="rot">${x.ronda}</div></span><span>${nomeClube(x.idCasa, x.casa, x.coresCasa, 20)} – ${nomeClube(x.idFora, x.fora, x.coresFora, 20)}${x.pub ? `<div>${curtoPublico(x.pub)}</div>` : ''}</span><span><b class="num" style="font-size:18px">${x.res || '—'}</b></span></div>`).join('') || '<div class="rot">Ainda sem jogos nesta competição (ou não é desta época).</div>'}</section>`;
}

/** Alternador da tabela (24/12/2026): Classificação | Plantel e projecção. */
const segTabela = (ui: UiComp, pub: boolean) => `<div class="filtros"><div class="seg" role="group" aria-label="Vista da tabela"><button data-vtab="class" class="${ui.vistaTab !== 'proj' && !(pub && ui.vistaTab === 'pub') ? 'on' : ''}">Classificação</button><button data-vtab="proj" class="${ui.vistaTab === 'proj' ? 'on' : ''}">Plantel e projecção</button>${pub ? `<button data-vtab="pub" class="${ui.vistaTab === 'pub' ? 'on' : ''}">Público</button>` : ''}</div></div>`;

/** Vista "Plantel e projecção": posição projectada (fixa desde a data da projecção) contra a actual, tamanho do plantel,
 *  nacionais, idade média e folha salarial actual. Tocar na projecção mostra o porquê (três ordens e a nota). */
function htmlTabelaProjecao(v: VistaCompeticoes, ui: UiComp): string {
  const p = v.projecao!, n = v.tabela!.length;
  const dec = (x: number) => x.toFixed(1).replace('.', ',');
  const ord = (x: number) => `${x}.º`;
  const linhas = v.tabela!.map((t) => {
    const d = t.proj ? t.proj.pos - t.pos : 0;
    const seta = !t.proj ? '' : d > 0 ? `<small class="pj-d pj-bom" title="${d} acima da projecção">▲${d}</small>` : d < 0 ? `<small class="pj-d pj-mau" title="${-d} abaixo da projecção">▼${-d}</small>` : '<small class="pj-d">=</small>';
    const det = t.proj && ui.projDet === t.id ? `<div class="pj-det"><b>${esc(t.clube)} — ${ord(t.proj.pos)} projectado</b>
      <div class="pj-barra"><span style="flex:${PROJECAO.pesos.forca * 100}" class="pj-f"></span><span style="flex:${PROJECAO.pesos.ultima * 100}" class="pj-u"></span><span style="flex:${PROJECAO.pesos.folha * 100}" class="pj-s"></span></div>
      Força do plantel e treinador (${PROJECAO.pesos.forca * 100}%): <b>${ord(t.proj.rf)}</b> · ${p.europa ? 'Ranking UEFA' : 'Última posição'} (${PROJECAO.pesos.ultima * 100}%): <b>${ord(t.proj.ru)}</b> · Folha salarial (${PROJECAO.pesos.folha * 100}%): <b>${ord(t.proj.rs)}</b> → nota ${dec(t.proj.nota)} → <b>${ord(t.proj.pos)}</b> de ${n}</div>` : '';
    return `<div class="tl-linha tl-pl ${t.meu ? 'meu' : ''}"><span class="tl-pos z-${ZONA_TL[t.zona] ?? 'nada'}">${String(t.pos).padStart(2, '0')}</span><span class="tl-clube clube-lig" data-clube="${esc(t.id)}" role="link" tabindex="0">${escudo(t.cores, 22)}<b>${esc(t.clube)}</b></span><span class="pj${t.proj ? ' clic' : ''}"${t.proj ? ` data-proj-det="${esc(t.id)}" role="button" tabindex="0" title="Porquê esta projecção"` : ''}><b>${t.proj ? ord(t.proj.pos) : '—'}</b>${seta}</span><span>${t.jog}</span><span>${t.nac}</span><span>${dec(t.idade)}</span><span class="tl-folha">${dec(t.folha / 1e6)} M€</span></div>${det}`;
  }).join('');
  const nota = p.feita
    ? `Projecção feita a ${esc(p.data)}: fica fixa toda a época. Toca na projecção de um clube para ver o porquê.`
    : `Projecção a ${esc(p.data)}: até lá a coluna Proj. fica vazia.`;
  return `<section class="tabela-liga"><div class="tl-linha tl-cab tl-pl"><span class="tl-pos">Pos</span><span class="tl-clube"></span><span title="Posição projectada">Proj.</span><span title="Jogadores da equipa principal">Jog.</span><span title="${p.europa ? 'Jogadores do país do clube' : 'Jogadores do país da liga'}">Nac.</span><span title="Idade média">Idade</span><span class="tl-folha" title="Folha salarial anual actual">Folha</span></div>${linhas}</section>
    <div class="rot" style="margin:8px 2px">${nota} Folha salarial actual (anual, equipa principal): muda com as transferências, a projecção não. Nac. = jogadores do país ${p.europa ? 'do clube' : 'da liga'}. Pesos: força do plantel e treinador ${PROJECAO.pesos.forca * 100}%, ${p.europa ? 'ranking UEFA de clubes' : 'última posição'} ${PROJECAO.pesos.ultima * 100}%, folha salarial ${PROJECAO.pesos.folha * 100}%.</div>`;
}

// ---------------------------------------------------------------- Escritório

export function htmlEscritorio(v: VistaEscritorio) {
  const k = v.carreira;
  const kpi = (ic: string, rot: string, val: string | number, sub = '') => `<div class="car-k"><span class="car-ic">${ic}</span><span class="rot">${rot}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const soma = (l: { valor: number }[]) => l.reduce((t, x) => t + x.valor, 0);
  const mc = v.compras[0], mv = v.vendas[0];
  const pctV = k && k.jogos ? Math.round((k.v / k.jogos) * 100) : 0;
  const topo = `<section class="banner-mercado banner-esc"><img src="./img/escritorio.jpg" alt=""><div class="bm-topo">${escudo(v.cores, LOGOS.tamanho_ficha, ' escudo-ficha')}<h1>Escritório</h1><span>A carreira de ${esc(v.nome)} · Presidente do ${esc(v.clube)} desde ${v.desde}</span></div></section>
  <div class="tabs-fin" role="group" aria-label="Secções do Escritório">${([['geral', 'Visão geral'], ['filosofia', 'Filosofia'], ['palmares', 'Palmarés']] as const).map(([id, t]) => `<button data-esc-tab="${id}" class="${UI_ESCRITORIO.tab === id ? 'on' : ''}" aria-pressed="${UI_ESCRITORIO.tab === id}">${t}</button>`).join('')}</div>`;
  if (UI_ESCRITORIO.tab === 'filosofia') return topo + htmlFilosofiaClube(v.filosofia);
  if (UI_ESCRITORIO.tab === 'palmares') return topo + htmlPalmaresEscritorio(v.palmares, v.clube);
  return `${topo}<button class="cu-entrada" data-ir="curso"><i class="cu-ic">${svg('academia')}</i><span class="cu-tx"><b>Curso de Gestor</b><small>As datas da época e lições curtas de finanças, mercado, equipa e clube</small></span><i class="cu-ir">${svg('seta')}</i></button>
  <div class="grelha">
    <section class="c s12"><h2>Resultados</h2><div class="car-res">${kpi(svg('classificacao'), 'Jogos', k?.jogos ?? 0)}${kpi('V', 'Vitórias', k?.v ?? 0, `${pctV}%`)}${kpi('E', 'Empates', k?.e ?? 0)}${kpi('D', 'Derrotas', k?.d ?? 0)}${kpi(svg('taca'), 'Títulos', v.palmares.noJogo, v.palmares.noJogo ? 'vê quais no Palmarés' : 'ainda à espera do primeiro')}</div>
      ${k ? `<div class="rot" style="margin-top:8px">Golos: ${k.gm} marcados, ${k.gs} sofridos${k.maiorVitoria ? ` · maior vitória: ${esc(k.maiorVitoria.texto)}` : ''}</div>` : ''}</section>
    <section class="c s6"><h2>Mercado</h2>
      ${kpi('↓', 'Maior contratação', mc ? esc(mc.nome) : '—', mc ? `vindo do ${esc(mc.de)} por ${fE(mc.valor)}` : '')}
      ${kpi('↑', 'Maior venda', mv ? esc(mv.nome) : '—', mv ? `para o ${esc(mv.para)} por ${fE(mv.valor)}` : '')}
      <div class="car-par">${kpi('€', 'Total em contratações', fE(soma(v.compras)), `${v.compras.length} jogador(es)`)}${kpi('€', 'Total em vendas', fE(soma(v.vendas)), `${v.vendas.length} jogador(es)`)}</div></section>
    <section class="c s6"><h2>Clube</h2>
      ${kpi('€', 'Capital injectado pelos accionistas', fE(v.injeccoes))}
      ${kpi(svg('plantel'), 'Melhor marcador numa época', k?.melhorMarcador ? esc(k.melhorMarcador.nome) : '—', k?.melhorMarcador ? `${k.melhorMarcador.golos} golos em ${k.melhorMarcador.jogos} jogos · ${k.melhorMarcador.epoca}` : '')}</section>
    ${htmlHistTransf(v)}
    ${htmlBalancos(v)}
    <section class="c s12"><h2>Renovações de contrato<span class="rot" style="margin-left:10px;text-transform:none;letter-spacing:0;font-weight:400">Os contratos que acabam e não renovas saem a custo zero no fim da época.</span></h2>
      <div class="tab-wrap"><table class="tc"><thead><tr><th>Jogador</th><th>Pos.</th><th class="r">Idade</th><th class="r">OVR</th><th class="r">Salário</th><th class="r">Fim</th><th class="r">Pede (estimado)</th><th class="r">Valor</th><th class="r"></th></tr></thead><tbody>${v.renovacoes.map((x) => `<tr class="clic" data-jogador="${x.id}"><td><b>${esc(x.nome)}</b>${x.descontente ? ' <span class="chip mau">descontente</span>' : ''}</td><td>${x.pos}</td><td class="r">${x.idade}</td><td class="r"><span class="ovr ${x.ovr >= 75 ? 'qa' : x.ovr >= 68 ? 'qb' : x.ovr >= 60 ? 'qc' : 'qd'}">${x.ovr}</span></td><td class="r">${fM(x.salario)}/ano</td><td class="r">${x.fim}</td><td class="r">${fM(x.pedido)}/ano</td><td class="r">${fM(x.valor)}</td><td class="r">${x.negociacao !== null ? `<button class="btn" data-neg-abrir="${x.negociacao}">Ver negociação</button>` : `<button class="btn prim" data-negociar="${x.id}:renovacao">Renovar</button>`}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">Nenhum contrato a acabar nos próximos 2 anos.</td></tr>'}</tbody></table></div></section>
  </div>`;
}

/** Balanços de fim de época (24/12/2026): o fecho do ano económico (10 de Junho) de cada época, com o selo da época. */
function htmlBalancos(v: VistaEscritorio): string {
  if (!v.balancos.length) return '<section class="c s12"><h2>Balanços de fim de época</h2><div class="rot">O primeiro balanço fica guardado a 10 de Junho, no fecho do ano económico.</div></section>';
  const b = v.balancos.find((x) => x.epoca === UI_ESCRITORIO.balanco) ?? v.balancos[0];
  const filtro = `<div class="seg" role="group">${v.balancos.map((x) => `<button data-esc-balanco="${esc(x.epoca)}" class="${x.epoca === b.epoca ? 'on' : ''}">${esc(x.epoca)}</button>`).join('')}</div>`;
  const rec = b.linhas.filter((x) => x.tipo === 'receita'), desp = b.linhas.filter((x) => x.tipo === 'despesa'), sub = b.receitas - b.despesas;
  const tabela = tabelaBalanco(['Valores (€)'], rec.map((x) => ({ nome: x.nome, v: [x.valor], sub: x.sub, cab: x.id === 'premios' && premiosAbertos(rec) })), desp.map((x) => ({ nome: x.nome, v: [x.valor], sub: x.sub })),
    { rec: [b.receitas], desp: [b.despesas], sub: [sub], imp: [b.impostos], total: [b.total] });
  return `<section class="c s12" id="esc-balancos"><h2>Balanços de fim de época <span class="chip info" style="margin-left:8px">Época ${esc(b.epoca)}</span></h2>${filtro}<div style="margin-top:10px">${tabela}</div><div class="rot" style="margin-top:6px">Fecho do ano económico a ${new Date(b.dia * 864e5).toLocaleDateString('pt-PT')}.</div></section>`;
}

/** Filtro do histórico de transferências do Escritório ('' = todas as épocas). */
export const UI_ESCRITORIO: { epoca: string; balanco: string; tab: 'geral' | 'filosofia' | 'palmares'; /** Ao desenhar, desce até aos balanços (vindo do resumo do director financeiro). */ ir?: boolean } = { epoca: '', balanco: '', tab: 'geral' };

const TIPO_HIST: Record<string, [string, string, string]> = { contratacao: ['Contratação', 'bom', 'De'], venda: ['Venda', 'mau', 'Para'], emp_chegada: ['Emprestado a nós', 'info', 'De'], emp_saida: ['Cedido', '', 'Para'] };
export const SELO_BASCO = '<span class="chip selo-academia" title="Basco ou formado no País Basco: o Athletic Club pode contratá-lo">Basco</span>';
export const SELO_ACADEMIA = '<span class="chip selo-academia" title="Formado na nossa academia">Jovem da Academia</span>';

/** Histórico de transferências por época (21/12/2026; desenho novo a 28/12/2026): saldo com barras, movimentos por
 *  tipo, academia e uma linha por jogador, que cabe no telemóvel sem deslizar para o lado. */
export function htmlHistTransf(v: Pick<VistaEscritorio, 'historico' | 'academia'>): string {
  const epocas = v.historico.map((h) => h.epoca), sel = epocas.includes(UI_ESCRITORIO.epoca) ? UI_ESCRITORIO.epoca : '';
  const mostra = v.historico.filter((h) => !sel || h.epoca === sel), linhas = mostra.flatMap((h) => h.linhas);
  type L = typeof linhas;
  const n = (t: string) => linhas.filter((l) => l.tipo === t).length;
  const soma = (l: L, t: string) => l.filter((x) => x.tipo === t).reduce((a, x) => a + x.valor, 0);
  const gasto = soma(linhas, 'contratacao'), recebido = soma(linhas, 'venda'), max = Math.max(gasto, recebido, 1);
  const saldo = (x: number) => `<b class="ht-v ${x > 0 ? 'bom' : x < 0 ? 'mau' : ''}">${x > 0 ? '+' : x < 0 ? '−' : ''}${fM(Math.abs(x))}</b>`;
  const filtro = epocas.length ? `<div class="seg" role="group" aria-label="Época"><button data-esc-epoca="*" class="${sel ? '' : 'on'}">Todas</button>${epocas.map((e) => `<button data-esc-epoca="${esc(e)}" class="${e === sel ? 'on' : ''}">${esc(e)}</button>`).join('')}</div>` : '';
  const barra = (rot: string, x: number, cor: string) => `<div class="ht-barra"><span>${rot}</span><i><em class="${cor}" style="width:${Math.round((100 * x) / max)}%"></em></i><b>${fM(x)}</b></div>`;
  const num = (x: number, rot: string) => `<div><b>${x}</b><span>${rot}</span></div>`;
  const ac = v.academia;
  const resumo = `<div class="ht-res"><div class="ht-cx"><div class="ht-saldo"><span>Saldo das transferências</span>${saldo(recebido - gasto)}</div>${barra('Compras', gasto, 'mau')}${barra('Vendas', recebido, 'bom')}</div>
    <div class="ht-cx"><div class="ht-nums">${num(n('contratacao'), n('contratacao') === 1 ? 'Contratação' : 'Contratações')}${num(n('venda'), n('venda') === 1 ? 'Venda' : 'Vendas')}${num(n('emp_chegada'), 'Emprestados a nós')}${num(n('emp_saida'), n('emp_saida') === 1 ? 'Cedido' : 'Cedidos')}</div>
      <div class="ht-acad"><span>Da nossa academia</span><span><b>${ac.noPlantel}</b> no plantel</span><span><b>${ac.emprestados}</b> ${ac.emprestados === 1 ? 'emprestado' : 'emprestados'}</span><span><b>${ac.vendidos}</b> ${ac.vendidos === 1 ? 'vendido' : 'vendidos'}${ac.receitas ? ` por ${fM(ac.receitas)}` : ''}</span></div></div></div>`;
  const linha = (l: L[number]) => { const [tipo, cor, prep] = TIPO_HIST[l.tipo]; return `<div class="ht-l" data-jogador="${l.id}" role="link" tabindex="0">${l.cores ? escudo(l.cores, 30) : escudoGenerico(undefined, 30)}
      <div class="ht-t"><div><b>${esc(l.nome)}</b>${l.academia ? ` ${SELO_ACADEMIA}` : ''}</div><small>${l.cores ? `${prep} ${esc(l.outro)}` : esc(l.outro)} · <span class="ht-data">${l.data}</span></small><small>${l.pos} · ${l.idade} anos · OVR ${l.ovr}</small></div>
      <div class="ht-d">${l.tipo.startsWith('emp') ? '' : `<b>${l.valor ? fM(l.valor) : 'Livre'}</b>`}<span class="chip ${cor}">${tipo}</span></div></div>`; };
  const lista = mostra.map((h) => `${sel || mostra.length < 2 ? '' : `<div class="ht-ep"><span>${esc(h.epoca)}</span>${saldo(soma(h.linhas, 'venda') - soma(h.linhas, 'contratacao'))}</div>`}${h.linhas.map(linha).join('')}`).join('');
  return `<section class="c s12"><h2>Histórico de transferências</h2>${filtro}${resumo}<div class="ht-lista">${lista || '<div class="rot">Sem transferências desde que chegaste.</div>'}</div></section>`;
}

/** Rankings da carreira (18/12/2026): marcadores de sempre, internacionalizações e marcadores pelas selecções. */
function htmlRankings(v: VistaCompeticoes, ui: UiComp): string {
  const r = v.rankings;
  if (!r) return '<section class="c"><div class="rot">A carregar…</div></section>';
  const per = ui.periodo ?? 'carreira';
  const seg = (k: string, opcoes: [string, string][], actual: string) => `<div class="seg" role="group">${opcoes.map(([id, t]) => `<button data-${k}="${id}" class="${id === actual ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;
  const filtros = `<div class="filtros">${seg('rank-amb', [['liga', r.liga || 'Liga'], ['pais', r.pais ? `Jogadores de ${r.pais}` : 'País'], ['mundo', 'Mundo']], r.ambito)}${seg('rank-per', [['carreira', 'Carreira'], ['epoca', 'Esta época']], per)}</div>`;
  const tab = (t: NonNullable<VistaCompeticoes['rankings']>['tabelas'][number]) => `<section class="c s4"><h2>${esc(t.titulo)}</h2><div class="tab-wrap"><table><thead><tr><th class="r">#</th><th>Jogador</th><th>Clube</th><th class="r">${t.id === 'internacionalizacoes' ? 'Jogos' : 'Golos'}</th></tr></thead><tbody>${t.linhas.map((x, i) => `<tr class="clic ${x.meu ? 'meu' : ''}" data-jogador="${x.id}"><td class="r">${i + 1}</td><td><b>${esc(x.nome)}</b> <span class="muted">${x.pos} · ${esc(x.pais)}</span></td><td><span style="display:inline-flex;align-items:center;gap:6px">${x.cores ? escudo(x.cores, 18) : ''}${esc(x.clube)}</span></td><td class="r"><b class="num">${x.v}</b>${x.estimado ? ' <span class="muted" title="Internacionalizações anteriores estimadas (os dados não as trazem)">est.</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Ainda sem dados.</td></tr>'}</tbody></table></div></section>`;
  return `${filtros}<div class="grelha">${r.tabelas.map(tab).join('')}</div><div class="rot" style="margin-top:6px">Jogos oficiais (liga, taças, supertaças, provas europeias) e da selecção A (qualificações, fases finais, Liga das Nações, amigáveis). Golos e jogos contados desde o início do jogo; «est.»: internacionalizações anteriores estimadas (os dados não as trazem).</div>`;
}
