// Curso de Gestor (25/12/2026; ecrã refeito a 02/01/2027): formação do Escritório, com o calendário da época e as lições por
// módulos. Só HTML; os dados vêm da vista (src/jogo/vistaCurso.ts) e os toques tratam-se em eventosA4.ts.
import type { DataCurso, LicaoCurso, VistaCurso } from '../jogo/vistaCurso.ts';
import type { ModuloCurso } from '../jogo/licoesCurso.ts';
import { esc } from './ecras.ts';
import { svg } from './icones.ts';

export const UI_CURSO: { tab: 'datas' | 'licoes'; tema: string; licao: string } = { tab: 'datas', tema: '', licao: '' };

// As lições já vistas ficam só no aparelho, como os blocos abertos e fechados; não entram na gravação.
const CHAVE = 'futceo-curso-lidas';
const lidas = new Set<string>();
try { for (const x of JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? '[]') as string[]) lidas.add(x); } catch { /* sem memória do aparelho */ }
export function abrirLicao(id: string) {
  UI_CURSO.licao = id; UI_CURSO.tab = 'licoes';
  if (!id || lidas.has(id)) return;
  lidas.add(id);
  try { globalThis.localStorage?.setItem(CHAVE, JSON.stringify([...lidas])); } catch { /* idem */ }
}

const TEMAS: Record<DataCurso['tema'], { nome: string; icone: string }> = {
  mercado: { nome: 'Mercado', icone: 'mercado' }, jogos: { nome: 'Jogos e finais', icone: 'taca' }, contas: { nome: 'Contas', icone: 'financas' },
  gestao: { nome: 'Gestão', icone: 'escritorio' }, premios: { nome: 'Prémios', icone: 'cont' }, selecoes: { nome: 'Selecções', icone: 'globo' },
};
const MODULOS: Record<ModuloCurso, { nome: string; foto: string }> = {
  inicio: { nome: 'Começar bem', foto: 'sala-conselho.jpg' }, dinheiro: { nome: 'Dinheiro', foto: 'negociacao-2.jpg' }, mercado: { nome: 'Mercado', foto: 'mercado.jpg' },
  equipa: { nome: 'Equipa principal', foto: 'plantel.jpg' }, pessoas: { nome: 'Academia e staff', foto: 'academia.jpg' }, clube: { nome: 'O clube', foto: 'infra/estadio-8-1.webp' },
};
const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const mes = (d: number) => MES[new Date(d * 864e5).getUTCMonth()];
const curta = (d: number) => `${new Date(d * 864e5).getUTCDate()} de ${mes(d)}`;
const intervalo = (x: DataCurso) => (x.ate !== undefined && x.ate !== x.dia ? `até ${curta(x.ate)}` : '');
const folha = (x: DataCurso) => `<time class="cu-folha"><i>${mes(x.dia).slice(0, 3)}</i><b>${new Date(x.dia * 864e5).getUTCDate()}</b></time>`;

function htmlProximas(v: VistaCurso): string {
  const [a, ...resto] = v.datas.filter((x) => x.dia >= v.hoje).slice(0, 3);
  if (!a) return '';
  const falta = (x: DataCurso) => { const n = x.dia - v.hoje; return n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Daqui a ${n} dias`; };
  const n = a.dia - v.hoje;
  return `<section class="cu-prox" aria-label="A seguir">
    <div class="cu-prim t-${a.tema}"><div class="cu-conta">${n ? `<b>${n}</b><span>${n === 1 ? 'dia' : 'dias'}</span>` : '<b class="cu-hoje">Hoje</b>'}</div><div class="cu-tx"><b>${esc(a.titulo)}</b><span>${esc(a.texto)}</span><small>${svg(TEMAS[a.tema].icone)}${[curta(a.dia), intervalo(a)].filter(Boolean).join(' ')}</small></div></div>
    ${resto.map((x) => `<div class="cu-sec t-${x.tema}">${folha(x)}<div class="cu-tx"><b>${esc(x.titulo)}</b><small>${falta(x)}</small></div></div>`).join('')}</section>`;
}

function htmlDatas(v: VistaCurso): string {
  const ds = v.datas.filter((x) => !UI_CURSO.tema || x.tema === UI_CURSO.tema), passou = (x: DataCurso) => (x.ate ?? x.dia) < v.hoje;
  const meses = (l: DataCurso[]) => {
    const ms: { nome: string; l: DataCurso[] }[] = [];
    for (const x of l) { const nome = `${mes(x.dia)} ${new Date(x.dia * 864e5).getUTCFullYear()}`; if (ms.at(-1)?.nome !== nome) ms.push({ nome, l: [] }); ms.at(-1)!.l.push(x); }
    return ms.map((m) => `<h3 class="cu-mes">${esc(m.nome)}</h3><div class="cu-lista">${m.l.map(linha).join('')}</div>`).join('');
  };
  const linha = (x: DataCurso) => `<div class="cu-data t-${x.tema}">${folha(x)}<div class="cu-tx"><b>${esc(x.titulo)}</b><span>${esc(x.texto)}</span><small>${svg(TEMAS[x.tema].icone)}${[TEMAS[x.tema].nome, intervalo(x)].filter(Boolean).join(' · ')}</small></div></div>`;
  const antes = ds.filter(passou), depois = ds.filter((x) => !passou(x));
  return `${htmlProximas(v)}
  <div class="cu-filtros" role="group" aria-label="Tema das datas">${[['', 'Todas'] as const, ...Object.entries(TEMAS).map(([k, t]) => [k, t.nome] as const)].map(([k, n]) => `<button data-curso-tema="${k}" class="${k ? `t-${k}` : ''} ${UI_CURSO.tema === k ? 'on' : ''}" aria-pressed="${UI_CURSO.tema === k}">${k ? svg(TEMAS[k as DataCurso['tema']].icone) : ''}${n}</button>`).join('')}</div>
  <section class="cu-cal" aria-label="Datas da época ${esc(v.epoca)}">${meses(depois) || '<div class="rot">Não há mais datas deste tema nesta época.</div>'}
    ${antes.length ? `<details class="cu-antes"><summary>Já passaram (${antes.length})${svg('seta')}</summary>${meses(antes)}</details>` : ''}</section>`;
}

function htmlModulos(v: VistaCurso): string {
  return `<div class="cu-mods">${(Object.keys(MODULOS) as ModuloCurso[]).map((m) => {
    const l = v.licoes.filter((x) => x.modulo === m), feitas = l.filter((x) => lidas.has(x.id)).length;
    return !l.length ? '' : `<section class="cu-mod"><header><img src="./img/${MODULOS[m].foto}" alt="" loading="lazy"><h2>${MODULOS[m].nome}</h2><span>${feitas} de ${l.length}</span></header>
      ${l.map((x) => `<button class="cu-lic" data-curso-licao="${x.id}"><i class="cu-ic">${svg(x.icone)}</i><span class="cu-tx"><b>${esc(x.titulo)}</b><small>${esc(x.resumo)}</small></span>${lidas.has(x.id) ? `<i class="cu-ok" role="img" aria-label="Já lida">${svg('certo')}</i>` : `<i class="cu-ir">${svg('seta')}</i>`}</button>`).join('')}</section>`;
  }).join('')}</div>`;
}

function htmlLicao(v: VistaCurso, l: LicaoCurso): string {
  const ordem = (Object.keys(MODULOS) as ModuloCurso[]).flatMap((m) => v.licoes.filter((x) => x.modulo === m)), i = ordem.indexOf(l), a = ordem[i - 1], s = ordem[i + 1];
  return `<article class="cu-aula"><header class="cu-capa"><img src="./img/${MODULOS[l.modulo].foto}" alt=""><div><span>${MODULOS[l.modulo].nome}</span><h2>${esc(l.titulo)}</h2><p>${esc(l.resumo)}</p></div></header>
    ${l.numeros?.length ? `<div class="cu-nums">${l.numeros.map((n) => `<div><b>${esc(n.v)}</b><span>${esc(n.t)}</span></div>`).join('')}</div>` : ''}
    <dl class="cu-pontos">${l.pontos.map((p) => `<div><dt>${esc(p.t)}</dt><dd>${esc(p.d)}</dd></div>`).join('')}</dl>
    ${l.atalho ? `<button class="btn prim cu-atalho" data-ir="${l.atalho.ecra}">Abrir ${esc(l.atalho.nome)}</button>` : ''}
    <nav class="cu-nav" aria-label="Outras lições">${a ? `<button class="btn" data-curso-licao="${a.id}"><small>Anterior</small>${esc(a.titulo)}</button>` : '<span></span>'}${s ? `<button class="btn" data-curso-licao="${s.id}"><small>Seguinte</small>${esc(s.titulo)}</button>` : '<span></span>'}</nav></article>`;
}

export function htmlCurso(v: VistaCurso): string {
  const licao = UI_CURSO.tab === 'licoes' ? v.licoes.find((x) => x.id === UI_CURSO.licao) : undefined;
  if (licao) return `<button class="btn cu-voltar" data-curso-voltar>‹ Todas as lições</button>${htmlLicao(v, licao)}`;
  const n = v.licoes.length, k = v.licoes.filter((x) => lidas.has(x.id)).length;
  return `<button class="btn cu-voltar" data-ir="escritorio">‹ Escritório</button>
  <section class="cu-topo"><img src="./img/escritorio.jpg" alt=""><div><h1>Curso de Gestor</h1><p>O que deves saber para gerir bem o ${esc(v.clube)}</p>
    <div class="cu-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${k}" aria-label="Lições lidas"><i style="width:${n ? (100 * k) / n : 0}%"></i></div><small>${k} de ${n} lições lidas</small></div></section>
  <div class="tabs-fin" role="group" aria-label="Secções do curso">${([['datas', 'Datas da época'], ['licoes', 'Lições']] as const).map(([id, t]) => `<button data-curso-tab="${id}" class="${UI_CURSO.tab === id ? 'on' : ''}" aria-pressed="${UI_CURSO.tab === id}">${t}</button>`).join('')}</div>
  ${UI_CURSO.tab === 'datas' ? htmlDatas(v) : htmlModulos(v)}`;
}
