// Separador Calendário das Competições (28/12/2026): a jornada completa, com setas e lista de jornadas, ou só os jogos do
// clube do utilizador.
import { curtoPublico } from './publico.ts';
import type { VistaCompeticoes } from '../jogo/vistasA4.ts';
import { esc } from './ecras.ts';
import { escudo } from './icones.ts';

export interface UiJornadas { calVista?: 'jornada' | 'clube'; jornada?: string }

const ESTADO = { jogada: 'Terminada', a_decorrer: 'A decorrer', por_jogar: 'Por jogar' } as const;
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

const equipa = (id: string, nome: string, cores: [string, string], lado: string) => `<span class="jor-eq ${lado}${nome.split(/[\s-]/).some((p) => p.length > 10) ? ' longo' : ''}" data-clube="${esc(id)}" role="link" tabindex="0">${escudo(cores, 26)}<b>${esc(nome)}</b></span>`;

function htmlDoClube(v: VistaCompeticoes): string {
  return `<section class="c jor"><h2>Jogos do teu clube</h2>${v.calendario.map((x) => `<div class="jor-dia">${x.data} · ${esc(x.comp)}${x.resultado ? `<span class="res ${x.resultado}">${x.resultado}</span>` : ''}</div><div class="jor-jogo">${equipa(x.idCasa, x.casa, x.coresCasa, 'casa')}<span class="jor-res">${x.res ? `<b class="num">${x.res.split(' (')[0]}</b>${x.res.includes(' (') ? `<small>${x.res.split(' (')[1].replace(')', '')}</small>` : ''}${curtoPublico(x.pub)}` : '<span class="jor-vs">VS</span>'}</span>${equipa(x.idFora, x.fora, x.coresFora, 'fora')}</div>`).join('') || '<div class="rot">Sem jogos marcados.</div>'}</section>`;
}

function htmlJornada(v: VistaCompeticoes, ui: UiJornadas): string {
  const { jornadas, clubes, actual } = v.jornadas;
  if (!jornadas.length) return '<section class="c"><div class="rot">Ainda sem jogos marcados nesta competição (ou não é desta época).</div></section>';
  const pedida = jornadas.findIndex((x) => x.id === ui.jornada), i = pedida >= 0 ? pedida : actual, j = jornadas[i];
  const seta = (k: number, s: string, rot: string) => `<button class="btn jor-seta" ${jornadas[k] ? `data-jornada="${esc(jornadas[k].id)}"` : 'disabled'} aria-label="${rot}">${s}</button>`;
  const eq = (k: number, lado: string) => equipa(clubes[k].id, clubes[k].nome, clubes[k].cores, lado);
  let dia = -1;
  const linhas = j.jogos.map((x) => {
    const cab = x.dia !== dia ? `<div class="jor-dia">${DIAS[new Date(x.dia * 864e5).getUTCDay()]}, ${x.data}</div>` : '';
    dia = x.dia;
    return `${cab}<div class="jor-jogo${x.meu ? ' meu' : ''}">${eq(x.casa, 'casa')}<span class="jor-res">${x.r ? `<b class="num">${x.r[0]}–${x.r[1]}</b>` : '<span class="jor-vs">VS</span>'}${x.nota ? x.nota.split(' · ').map((n) => `<small>${n}</small>`).join('') : ''}${curtoPublico(x.pub)}</span>${eq(x.fora, 'fora')}</div>`;
  }).join('');
  return `<section class="c jor"><div class="jor-nav">${seta(i - 1, '‹', 'Jornada anterior')}<select data-jornada-sel aria-label="Escolher jornada">${jornadas.map((x, k) => `<option value="${esc(x.id)}"${k === i ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>${seta(i + 1, '›', 'Jornada seguinte')}</div>
    <div class="jor-sub">${j.datas} · <span class="jor-${j.estado}">${ESTADO[j.estado]}</span></div>${linhas}${i !== actual ? `<div class="jor-ir"><button class="btn" data-jornada="${esc(jornadas[actual].id)}">Ir para a jornada actual</button></div>` : ''}</section>`;
}

export function htmlCalendarioComp(v: VistaCompeticoes, ui: UiJornadas): string {
  const clube = ui.calVista === 'clube';
  return `<div class="filtros"><div class="seg" role="group" aria-label="Vista do calendário"><button data-calcomp="jornada" class="${clube ? '' : 'on'}">Todos os jogos</button><button data-calcomp="clube" class="${clube ? 'on' : ''}">O meu clube</button></div></div>${clube ? htmlDoClube(v) : htmlJornada(v, ui)}`;
}
