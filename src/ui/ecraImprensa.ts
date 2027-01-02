// Ecrã da Imprensa (Prompt 16, Bloco C): botão ao lado do Calendário, com contador de itens novos. Separadores
// (24/12/2026): Nacionais, Internacionais, Mercado (jornalista, transferências e rumores), Relatório semanal,
// Resultados da jornada, Top 50 e Deadline Day. Cada item liga ao ecrã respectivo.
import { curtoPublico } from './publico.ts';
import { lerFreqFinais, mostrarFinais } from '../competicoes/finaisUefa/frequencia.ts';
import type { VistaImprensa, LinhaImprensa } from '../jogo/vistaImprensa.ts';
import type { Ligacao } from '../imprensa/imprensa.ts';
import { esc } from './ecras.ts';
import { nomeClube } from './ecraClube.ts';
import { fM as dinheiro } from './ecras.ts';

declare const __FUTCEO_FM27_IMPORTADO__: boolean;
/** Fotos do jornalista: só na construção privada (fm27, pasta romano/ local); no gerado, silhueta. */
const FOTOS = typeof __FUTCEO_FM27_IMPORTADO__ !== 'undefined' && __FUTCEO_FM27_IMPORTADO__;
const SILHUETA = `<svg viewBox="0 0 64 64" class="imp-sil" aria-hidden="true"><circle cx="32" cy="24" r="12" fill="currentColor"/><path d="M10 60c2-14 12-20 22-20s20 6 22 20z" fill="currentColor"/></svg>`;
const foto = (real: boolean, f: string, cls: string) => `<span class="${cls}">${SILHUETA}${real && FOTOS ? `<img src="romano/${f}.webp" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>`;
const FASE: Record<string, string> = { interesse: 'Interesse', conversas: 'Conversas', acordo_clubes: 'Acordo entre clubes', here_we_go: 'HERE WE GO!', acordo_total: 'Acordo total', oficial: 'Oficial', caiu: 'Caiu', fuga: 'Fuga' };

export const TABS_IMPRENSA = ['Nacionais', 'Internacionais', 'Mercado', 'Relatório semanal', 'Resultados da jornada', 'Top 50', 'Deadline Day'] as const;
export type TabImprensa = (typeof TABS_IMPRENSA)[number];
export interface UiImprensa { tab: TabImprensa; comp: string; ronda: number | null; janela: string; emprestimos: boolean }
export const SELECTOR_IMP = ['imp-tab', 'imp-comp-ver', 'imp-res', 'imp-emp'].map((k) => `[data-${k}]`).join(',');

const NOME_TOM: Record<string, string> = { elogio: 'Elogio', neutro: 'Neutro', critica: 'Crítica', pressao: 'Pressão' };

/** Atributos da ligação (reutilizam os eventos que já existem: jogador, clube, ir). */
function liga(l: Ligacao | null): string {
  if (!l) return '';
  if (l.ecra === 'jogador') return ` data-jogador="${esc(l.id)}" role="link" tabindex="0"`;
  if (l.ecra === 'clube') return ` data-clube="${esc(l.id)}" role="link" tabindex="0"`;
  if (l.ecra === 'classificacao') return ` data-imp-comp-ver="${esc(l.comp)}" role="link" tabindex="0"`;
  if (l.ecra === 'mercado') return ` data-ir="mercado" role="link" tabindex="0"`;
  return ` data-imp-res="${esc(l.comp)}:${l.ronda}" role="link" tabindex="0"`;
}

const item = (x: { titulo: string; texto: string; ligacao: Ligacao | null; cat: string }, extra = '', novo = false) =>
  `<article class="imp-item imp-${esc(x.cat)}${x.ligacao ? ' clic' : ''}"${liga(x.ligacao)}><div class="imp-topo"><b>${esc(x.titulo)}</b>${novo ? '<span class="chip info">novo</span>' : ''}${extra}</div><div>${esc(x.texto)}</div></article>`;
const lista = (xs: LinhaImprensa[], vazio: string) => xs.length ? xs.map((x) => item(x, `<span class="muted">${esc(x.data)}</span>`, x.novo)).join('') : `<div class="rot">${vazio}</div>`;

export function htmlImprensa(v: VistaImprensa, ui: UiImprensa): string {
  const conta = (t: TabImprensa) => {
    const n = t === 'Mercado' ? v.mercado.novos + v.mercadoNoticias.filter((x) => x.novo).length : t === 'Nacionais' ? v.nacionais.filter((x) => x.novo).length : t === 'Internacionais' ? v.internacionais.filter((x) => x.novo).length : 0;
    return n ? ` <span class="badge-n">${n}</span>` : '';
  };
  const cab = `<div class="topo"><h1>Imprensa</h1><span class="sub">${v.novos ? `${v.novos} novos` : 'Sem novidades'}</span></div>
    <div class="filtros"><div class="seg" role="group">${TABS_IMPRENSA.map((t) => `<button data-imp-tab="${t}" class="${t === ui.tab ? 'on' : ''}">${t}${conta(t)}</button>`).join('')}</div></div>`;
  let corpo = '';
  if (ui.tab === 'Nacionais') corpo = `<section class="c"><div class="rot">O teu clube, a tua liga e as taças do país: lesões importantes, destaques, treinadores.</div>${lista(v.nacionais.filter((x) => mostrarFinais(x.fin, lerFreqFinais())), 'Ainda sem notícias: avança uma semana.')}</section>`;
  else if (ui.tab === 'Internacionais') corpo = `<section class="c"><div class="rot">Competições continentais, as grandes ligas da Europa (top 7) e os jogos das selecções.</div>${lista(v.internacionais.filter((x) => mostrarFinais(x.fin, lerFreqFinais())), 'Ainda sem notícias internacionais.')}</section>`;
  else if (ui.tab === 'Mercado') corpo = htmlMercado(v) + `<section class="c"><h2>Transferências e rumores</h2><div class="rot">Nacionais e do top 7 da Europa, com a posição no top 50 mundial. Rumores são rumores: nada confirmado.</div>${lista(v.mercadoNoticias, 'Sem notícias de mercado por agora.')}</section>`;
  else if (ui.tab === 'Top 50') corpo = htmlTop50(v, ui);
  else if (ui.tab === 'Deadline Day') corpo = htmlDeadline(v);
  else if (ui.tab === 'Relatório semanal') corpo = v.relatorios.length ? v.relatorios.slice(0, 12).map((r) => `<section class="c"><h2>Semana de ${esc(r.data)}${r.foraEpoca ? ' · fora de época' : r.pausa ? ' · sem jornada' : ''} <span class="chip tom-${r.tom}">${NOME_TOM[r.tom]}</span></h2>${r.itens.map((x) => item(x)).join('')}</section>`).join('')
    : '<section class="c"><div class="rot">O primeiro relatório sai no fim desta semana.</div></section>';
  else {
    const R = v.resultados;
    const grupos = [...new Set(R.comps.map((x) => x.grupo))];
    const sel = `<select data-imp-comp aria-label="Competição">${grupos.map((g) => `<optgroup label="${esc(g)}">${R.comps.filter((x) => x.grupo === g).map((x) => `<option value="${esc(x.id)}" ${x.id === R.comp ? 'selected' : ''}>${esc(x.nome)}${x.minha ? ' ★' : ''}</option>`).join('')}</optgroup>`).join('')}</select>`;
    const ronda = `<select data-imp-ronda aria-label="Jornada">${R.rondas.slice().reverse().map((n) => `<option value="${n}" ${n === R.ronda ? 'selected' : ''}>Jornada ${n}</option>`).join('')}</select>`;
    corpo = R.comps.length ? `<section class="c"><div class="filtros">${sel} ${ronda} <button class="btn" data-imp-comp-ver="${esc(R.comp)}">Classificação</button></div>
      <h2>${esc(R.compNome)}: jornada ${R.ronda}</h2>
      ${R.jogos.map((j) => `<div class="jogo-l${j.meu ? ' meu' : ''}"><span class="muted">${esc(j.data)}</span><span>${nomeClube(j.idCasa, j.casa, j.coresCasa)} – ${nomeClube(j.idFora, j.fora, j.coresFora)}${j.pub ? `<div>${curtoPublico(j.pub)}</div>` : ''}</span><b class="num">${esc(j.res)}</b></div>`).join('')}</section>
      <section class="c"><h2>Destaques da jornada</h2>${R.destaques.length ? R.destaques.map((x) => item(x)).join('') : '<div class="rot">Jornada sem destaques.</div>'}</section>`
      : '<section class="c"><div class="rot">Ainda não houve jogos.</div></section>';
  }
  const conf = `<section class="c imp-conf"><h2>Conferências de imprensa</h2><div class="rot">${esc(v.conferencias.texto)}</div></section>`;
  return cab + corpo + conf;
}

function htmlMercado(v: VistaImprensa): string {
  const M = v.mercado;
  const cab = `<section class="c imp-jorn">${foto(M.real, 'romano_perfil', 'imp-foto')}<div><b>${esc(M.jornalista)}</b><div class="muted">Jornalista de mercado. Publica o que sabe das negociações: interesse, conversas, acordos, "Here we go!" e oficiais. Alguns rumores não se confirmam.</div></div></section>`;
  if (!M.itens.length) return cab + '<section class="c"><div class="rot">Ainda nada do mercado. Abre-se com a janela.</div></section>';
  const linha = (x: VistaImprensa['mercado']['itens'][number]) => {
    const hwg = x.fase === 'here_we_go';
    const cartao = `<div class="imp-cartao" data-jogador="${esc(x.jogador)}" role="link" tabindex="0"><b>${esc(x.nome)}</b><span>${esc(x.pos)} · ${x.idade} anos · OVR ${esc(x.ovr)}</span>${x.idPara ? `<span>${nomeClube(x.idPara, x.para, x.coresPara)}</span>` : ''}</div>`;
    return `<article class="imp-item imp-r-${x.fase}${x.caiu ? ' imp-caiu' : ''}${hwg ? ' imp-hwg' : ''}"><div class="imp-topo"><span class="chip ${hwg ? 'ok' : x.fase === 'caiu' ? 'mau' : 'info'}">${FASE[x.fase]}</span>${x.caiu && x.fase !== 'caiu' ? '<span class="chip mau">caiu</span>' : ''}${x.novo ? '<span class="chip info">novo</span>' : ''}<span class="muted">${esc(x.data)}</span></div>
      ${hwg ? `<div class="imp-hwg-l">${foto(M.real, `romano_herewego_${x.img || 1}`, 'imp-hwg-img')}<div><div class="imp-hwg-t">HERE WE GO!</div><div>${esc(x.texto)}</div>${cartao}</div></div>` : `<div>${esc(x.texto)}</div>${x.fase === 'oficial' || x.fase === 'acordo_total' ? cartao : ''}`}</article>`;
  };
  return cab + `<section class="c">${M.itens.slice(0, 150).map(linha).join('')}</section>`;
}

function htmlTop50(v: VistaImprensa, ui: UiImprensa): string {
  const T = v.top50;
  if (!T.janelas.length) return '<section class="c"><div class="rot">Ainda não há contratações registadas.</div></section>';
  const sel = `<select data-imp-janela aria-label="Janela">${T.janelas.map((j) => `<option value="${esc(j.chave)}" ${j.chave === T.janela ? 'selected' : ''}>${esc(j.nome)} (${esc(j.epoca)})</option>`).join('')}</select>`;
  const linhas = ui.emprestimos ? T.emprestimos : T.linhas;
  const rec = T.recorde ? `<div class="imp-rec">Recorde absoluto: <b class="clic" data-jogador="${esc(T.recorde.jogador)}" role="link" tabindex="0">${esc(T.recorde.nome)}</b>, ${esc(T.recorde.de)} → ${esc(T.recorde.para)}, <b>${dinheiro(T.recorde.fee)}</b> (${esc(T.recorde.janela)})</div>` : '';
  const tab = `<div class="tab-wrap"><table class="t imp-top tc"><thead><tr><th>#</th><th>Jogador</th><th>Idade</th><th>Pos.</th><th>${ui.emprestimos ? 'Valor' : 'Preço'}</th><th>De</th><th>Para</th><th>Contrato</th><th title="O que os teus olheiros sabem">OVR (o que sabes)</th></tr></thead><tbody>
    ${linhas.map((x, i) => `<tr><td class="num">${i + 1}</td><td><span class="clic" data-jogador="${esc(x.jogador)}" role="link" tabindex="0">${esc(x.nome)}</span></td><td class="num">${x.idade}</td><td>${esc(x.posicao)}</td><td class="num">${dinheiro(ui.emprestimos ? x.valor : x.fee)}</td><td>${esc(x.de)}</td><td>${esc(x.para)}</td><td class="num">${x.anos ? `${x.anos} ${x.anos === 1 ? 'ano' : 'anos'}` : '—'}</td><td class="num">${esc(x.info)}</td></tr>`).join('')}
  </tbody></table></div>`;
  return `<section class="c"><div class="filtros">${sel} <button class="btn${ui.emprestimos ? ' on' : ''}" data-imp-emp="1">${ui.emprestimos ? 'Ver transferências' : 'Ver empréstimos'}</button></div>${rec}
    <h2>${ui.emprestimos ? 'Empréstimos' : 'Top 50'}: ${esc(T.nomeJanela)}</h2><div class="rot">Valores fixos pagos ao clube vendedor (sem bónus). Empréstimos numa lista à parte.</div>${linhas.length ? tab : '<div class="rot">Nada nesta janela.</div>'}</section>`;
}

function htmlDeadline(v: VistaImprensa): string {
  const D = v.deadline;
  if (!D.existe) return '<section class="c"><div class="rot">A tua liga não tem janela de transferências definida.</div></section>';
  if (D.diasPara > 0) return `<section class="c imp-dd"><h2>Deadline Day: ${esc(D.data)}</h2><div class="imp-contagem">Faltam <b>${D.diasPara}</b> ${D.diasPara === 1 ? 'dia' : 'dias'} para o fecho da janela.</div><div class="rot">No último dia fecham-se negócios até à meia-noite. Podes fechar os teus até ao fim: o registo tem de chegar antes do fecho.</div></section>`;
  const R = D.resumo;
  const resumo = `<div class="imp-dd-res"><div><b>${R.negocios}</b><span>negócios no dia</span></div><div><b>${R.fatia}%</b><span>da janela (${R.comPreco} de ${R.totalJanela} com preço)</span></div><div><b>${R.panico}</b><span>em pânico</span></div><div><b>${R.emprestimos}</b><span>empréstimos</span></div><div><b>${R.livres}</b><span>livres</span></div><div><b>${R.caidos}</b><span>caíram</span></div></div><div class="rot">Maior negócio do dia: ${esc(R.maior)}${R.meus ? ` · ${R.meus} negócio(s) do teu clube` : ''}</div>`;
  const linhas = D.linhas.map((l) => `<div class="imp-dd-l imp-dd-${l.tipo}${l.meu ? ' meu' : ''}${l.panico ? ' panico' : ''}"><span class="num">${esc(l.hora)}</span><span${l.jogador ? ` class="clic" data-jogador="${esc(l.jogador)}" role="link" tabindex="0"` : ''}>${esc(l.texto)}</span></div>`).join('');
  return `<section class="c imp-dd"><h2>Deadline Day: ${esc(D.data)} <span class="chip mau">FECHADA</span></h2>${resumo}</section><section class="c"><h2>Em directo, hora a hora</h2>${linhas || '<div class="rot">Dia calmo: nenhum negócio.</div>'}<div class="imp-dd-l fim"><span class="num">24:00</span><span>A janela fecha.</span></div></section>`;
}
