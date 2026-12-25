// Curso de Gestor (25/12/2026): formação do Escritório, com o calendário da época e as lições. Só HTML; os dados vêm da
// vista (src/jogo/vistaCurso.ts) e os separadores tratam-se em eventosA4.ts.
import type { DataCurso, VistaCurso } from '../jogo/vistaCurso.ts';
import { LOGOS } from '../config/logos.ts';
import { esc } from './ecras.ts';
import { escudo } from './icones.ts';

export const UI_CURSO: { tab: 'datas' | 'licoes'; tema: string } = { tab: 'datas', tema: '' };

const TEMAS: Record<DataCurso['tema'], string> = { mercado: 'Mercado', jogos: 'Jogos e finais', premios: 'Prémios', contas: 'Contas e impostos', gestao: 'Gestão', selecoes: 'Selecções' };
const f = (d: number, o: Intl.DateTimeFormatOptions) => new Date(d * 864e5).toLocaleDateString('pt-PT', { timeZone: 'UTC', ...o });
const curta = (d: number) => f(d, { day: 'numeric', month: 'short' }).replace('.', '');

function htmlDatas(v: VistaCurso): string {
  const ds = v.datas.filter((x) => !UI_CURSO.tema || x.tema === UI_CURSO.tema);
  const acabou = (x: DataCurso) => (x.ate ?? x.dia) < v.hoje;
  const prox = v.datas.filter((x) => x.dia >= v.hoje).slice(0, 3);
  const meses: { nome: string; l: DataCurso[] }[] = [];
  for (const x of ds) { const nome = f(x.dia, { month: 'long', year: 'numeric' }); if (meses.at(-1)?.nome !== nome) meses.push({ nome, l: [] }); meses.at(-1)!.l.push(x); }
  const linha = (x: DataCurso) => `<div class="curso-data ${acabou(x) ? 'passou' : ''}"><time>${curta(x.dia)}${x.ate !== undefined && x.ate !== x.dia ? `<small>até ${curta(x.ate)}</small>` : ''}</time><div><b>${esc(x.titulo)}</b><span>${esc(x.texto)}</span></div><i class="curso-tema t-${x.tema}">${TEMAS[x.tema]}</i></div>`;
  return `${prox.length ? `<section class="c s12"><h2>A seguir</h2><div class="curso-prox">${prox.map((x) => { const n = x.dia - v.hoje; return `<div><b>${n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Daqui a ${n} dias`}</b><span>${esc(x.titulo)}</span><small>${curta(x.dia)}</small></div>`; }).join('')}</div></section>` : ''}
  <section class="c s12"><h2>Datas da época ${esc(v.epoca)}</h2>
    <div class="seg" role="group" aria-label="Tema">${[['', 'Todas'], ...Object.entries(TEMAS)].map(([k, n]) => `<button data-curso-tema="${k}" class="${UI_CURSO.tema === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${meses.map((m) => `<h3 class="curso-mes">${esc(m.nome)}</h3>${m.l.map(linha).join('')}`).join('') || '<div class="rot" style="margin-top:10px">Sem datas deste tema nesta época.</div>'}</section>`;
}

function htmlLicoes(v: VistaCurso): string {
  return v.licoes.map((l, i) => `<section class="c s6 curso-licao"><details ${i === 0 ? 'open' : ''}><summary><span class="curso-n">${i + 1}</span><span><b>${esc(l.titulo)}</b><small>${esc(l.resumo)}</small></span></summary>
    <dl>${l.pontos.map((p) => `<dt>${esc(p.t)}</dt><dd>${esc(p.d)}</dd>`).join('')}</dl>${l.atalho ? `<button class="btn" data-ir="${l.atalho.ecra}">Ir para ${esc(l.atalho.nome)}</button>` : ''}</details></section>`).join('');
}

export function htmlCurso(v: VistaCurso): string {
  return `<section class="banner-mercado banner-esc"><img src="./img/escritorio.jpg" alt=""><div class="bm-topo">${escudo(v.cores, LOGOS.tamanho_ficha, ' escudo-ficha')}<h1>Curso de Gestor</h1><span>O que deves saber para gerir bem o ${esc(v.clube)}</span></div></section>
  <div class="curso-topo"><button class="btn" data-ir="escritorio">‹ Escritório</button><div class="seg" role="group"><button data-curso-tab="datas" class="${UI_CURSO.tab === 'datas' ? 'on' : ''}">Datas importantes</button><button data-curso-tab="licoes" class="${UI_CURSO.tab === 'licoes' ? 'on' : ''}">Lições</button></div></div>
  <div class="grelha curso-grelha">${UI_CURSO.tab === 'datas' ? htmlDatas(v) : htmlLicoes(v)}</div>`;
}
