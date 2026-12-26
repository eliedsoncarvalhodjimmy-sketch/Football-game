// Prompt 29: ecrã "Escolhe o teu clube" (início da carreira). Mostra um clube de cada vez, com o cartão principal, a história,
// o estádio, as finanças, a expectativa da direcção e três indicadores. As setas e o deslizar mudam de clube dentro da liga;
// tocar no país ou na liga abre o selector, com a pesquisa e os filtros. Sem equipamentos e sem o valor do clube.
// Os valores vêm todos no pedido `novoMundo` (PaisEscolha), por isso mudar de clube não espera pelo motor.
import type { ClubeEscolha, LigaEscolha, PaisEscolha } from '../jogo/sessao.ts';
import type { Grau } from '../jogo/escolhaClube.ts';
import type { VistaPalmares } from '../historico/palmares.ts';
import type { Cores } from '../data/types.ts';
import { ESCOLHA_CLUBE as K } from '../config/titulos.ts';
import { escudo, svg } from './icones.ts';
import { urlLogoClube } from './logos.ts';
import { CONTADORES, contador, htmlGruposPalmares } from './palmares.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const sem = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const dinheiro = (v: number) => (v >= 1e6 ? `€${(v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace('.', ',')} M` : v >= 1e3 ? `€${Math.round(v / 1e3)} mil` : `€${v}`);

export interface EstadoEscolha { pais: string; liga: string; clube: string }
export interface OpcoesEscolha {
  paises: PaisEscolha[];
  inicio: Partial<EstadoEscolha>;
  /** Palmarés completo (pedido ao motor só quando se abre). */
  palmares: (clube: string) => Promise<VistaPalmares>;
  mudar: (e: EstadoEscolha) => void;
  escolher: (clube: string) => void;
  voltar: () => void;
}
export interface FiltrosEscolha { texto: string; pais: string; liga: string; rep: number; fin: number }

export interface Achado { p: PaisEscolha; l: LigaEscolha; c: ClubeEscolha }
/** Clubes que passam nos filtros do selector (nome, país, liga, reputação mínima e estabilidade financeira mínima). */
export function procurar(paises: PaisEscolha[], f: FiltrosEscolha): Achado[] {
  const q = sem(f.texto.trim()), out: Achado[] = [];
  for (const p of paises) if (!f.pais || p.id === f.pais) for (const l of p.ligas) if (!f.liga || l.id === f.liga) for (const c of l.clubes)
    if ((!q || sem(c.nome).includes(q) || sem(c.cidade).includes(q)) && c.reputacao >= f.rep && (!f.fin || (c.estabilidade ?? -1) >= f.fin)) out.push({ p, l, c });
  const inicio = (a: Achado) => (q && sem(a.c.nome).split(/[\s.-]+/).some((x) => x.startsWith(q)) ? 0 : 1);
  return out.sort((a, b) => inicio(a) - inicio(b) || b.c.reputacao - a.c.reputacao);
}

/** Cor do clube legível no fundo escuro: clareia as muito escuras. */
export function corAcento(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#d63a3a';
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  for (let i = 0; i < 12 && 0.299 * r + 0.587 * g + 0.114 * b < 95; i++) [r, g, b] = [r, g, b].map((x) => Math.round(x + (255 - x) * 0.14));
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
const textoSobre = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111' : '#fff'; };

const ESTRELA = 'M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.9L12 17.8l-6.1 3.3 1.2-6.9-5-4.8 6.9-.9z';
export const htmlEstrelas = (n: number) => `<span class="ec-estrelas" role="img" aria-label="${String(n).replace('.', ',')} estrelas em 5">${[0, 1, 2, 3, 4].map((i) => {
  const f = Math.max(0, Math.min(1, n - i));
  return `<span class="ec-estrela"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ESTRELA}"/></svg>${f ? `<i style="width:${f * 100}%"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ESTRELA}"/></svg></i>` : ''}</span>`;
}).join('')}</span>`;

const tamanhoNome = (n: string) => (n.length > 26 ? 'muito-longo' : n.length > 15 || n.split(/\s+/).some((p) => p.length > 11) ? 'longo' : '');
const indicador = (nome: string, icone: string, g: Grau) => `<section class="ec-c ec-ind ${g === null ? '' : `g${g}`}"><div class="ec-ind-cab">${svg(icone)}<span class="ec-rot">${nome}</span></div>
  <b>${g === null ? '—' : K.graus[g]}</b><span class="ec-barra" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<i class="${g !== null && i <= g ? 'on' : ''}"></i>`).join('')}</span></section>`;

/** Os cartões de um clube. */
export function htmlClubeEscolha(p: PaisEscolha, l: LigaEscolha, c: ClubeEscolha): string {
  const i = l.clubes.indexOf(c), n = l.clubes.length;
  return `<section class="ec-c ec-principal" data-ec-gesto>
      <button class="ec-sel" data-ec-abrir="pais" aria-label="País: ${esc(p.nome)}. Mudar">${esc(p.nome)} <span aria-hidden="true">▾</span></button>
      <div class="ec-escudo"><button class="ec-seta" data-ec-passo="-1" aria-label="Clube anterior">${svg('seta')}</button>${escudo(c.cores, 190)}<button class="ec-seta" data-ec-passo="1" aria-label="Clube seguinte">${svg('seta')}</button></div>
      <h2 class="ec-nome ${tamanhoNome(c.nome)}">${esc(c.nome)}</h2>${htmlEstrelas(c.estrelas)}
      <button class="ec-sel" data-ec-abrir="liga" aria-label="Liga: ${esc(l.nome)}. Mudar">${esc(l.nome)} <span aria-hidden="true">▾</span></button>
      <span class="ec-pos">${i + 1} de ${n}</span></section>
    <div class="ec-meio">
      <section class="ec-c ec-hist"><div class="ec-lin"><span class="ec-rot">História</span><span>Fundado em <b>${c.fundacao ?? '—'}</b></span></div>
        <div class="ec-conts">${CONTADORES.map((x) => `<button data-ec-palmares="${x.k}" aria-label="${x.nome}: ${c.titulos[x.k] ?? 'sem dados'}. Ver o palmarés completo">${svg(x.icone)}<b>${contador(c.titulos[x.k])}</b><span>${x.nome}</span></button>`).join('')}</div></section>
      <section class="ec-c ec-est"><span class="ec-rot">Estádio</span><b class="ec-txt">${esc(c.estadio.replace(/\s*\(confirmar\)/i, '') || '—')}</b><span class="ec-sub">${c.capacidade ? `${c.capacidade.toLocaleString('pt-PT')} lugares` : '—'}</span></section>
      <section class="ec-c ec-fin"><span class="ec-rot">Finanças</span><b class="ec-num">${c.verba === null ? '—' : dinheiro(c.verba)}</b><span class="ec-sub">Verba de transferências</span></section>
      <section class="ec-c ec-exp"><span class="ec-rot">A direcção espera</span><b class="ec-txt">${esc(c.expectativa ?? '—')}</b></section>
    </div>
    <div class="ec-lado">${indicador('Apoio dos adeptos', 'staff', c.adeptos)}${indicador('Instalações da formação', 'academia', c.formacao)}${indicador('Estabilidade financeira', 'financas', c.estabilidade)}</div>`;
}

const carregados = new Set<string>();
/** Pede já o escudo de um clube (o seguinte e o anterior), para a mudança não esperar pela imagem. */
function preparar(c: ClubeEscolha | undefined) {
  const url = c && !(c.cores as Cores).img ? urlLogoClube((c.cores as Cores).logo) : null;
  if (!url || carregados.has(url)) return;
  carregados.add(url);
  const i = new Image(); i.decoding = 'async'; i.src = url;
}

export function montarEscolhaClube(raiz: HTMLElement, op: OpcoesEscolha): { fechar(): void } {
  const achar = (e: Partial<EstadoEscolha>): Achado => {
    const p = op.paises.find((x) => x.id === e.pais) ?? op.paises[0], l = p.ligas.find((x) => x.id === e.liga) ?? p.ligas[0];
    return { p, l, c: l.clubes.find((x) => x.id === e.clube) ?? l.clubes[0] };
  };
  let a = achar(op.inicio);
  const f: FiltrosEscolha = { texto: '', pais: '', liga: '', rep: 0, fin: 0 };
  raiz.innerHTML = `<div id="entrada" class="ec"><div class="ec-caixa">
    <header class="ec-topo"><div class="en-marca">FutCEO</div><h1>Escolhe o teu clube</h1><button class="btn" data-ec-abrir="texto">Procurar e filtrar</button></header>
    <div class="ec-grelha" aria-live="polite"></div>
    <footer class="ec-acoes"><button class="btn" id="en-voltar">Voltar</button><button class="btn prim" id="en-fim">Escolher este clube</button></footer></div>
    <div class="ec-folha" hidden></div></div>`;
  const el = raiz.querySelector<HTMLElement>('#entrada')!, grelha = el.querySelector<HTMLElement>('.ec-grelha')!, folha = el.querySelector<HTMLElement>('.ec-folha')!;
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const desenhar = (sentido = 0) => {
    const c1 = corAcento(a.c.cores[0]);
    el.style.setProperty('--ec-1', c1); el.style.setProperty('--ec-t', textoSobre(c1)); el.style.setProperty('--ec-2', corAcento(a.c.cores[1]));
    grelha.innerHTML = htmlClubeEscolha(a.p, a.l, a.c);
    grelha.querySelector<HTMLImageElement>('.ec-escudo img')?.setAttribute('loading', 'eager');
    if (!reduzido && sentido) grelha.querySelectorAll('.ec-escudo > .escudo, .ec-nome').forEach((x) => x.animate([{ opacity: 0, transform: `translateX(${sentido * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: K.transicao_ms, easing: 'ease-out' }));
    const L = a.l.clubes, i = L.indexOf(a.c);
    preparar(L[(i + 1) % L.length]); preparar(L[(i - 1 + L.length) % L.length]);
    op.mudar({ pais: a.p.id, liga: a.l.id, clube: a.c.id });
  };
  const passo = (d: number) => { const L = a.l.clubes; a = { ...a, c: L[(L.indexOf(a.c) + d + L.length) % L.length] }; desenhar(d); };

  // ---- folhas: selector (pesquisa e filtros) e palmarés
  const fecharFolha = () => { folha.hidden = true; folha.innerHTML = ''; };
  const abrirFolha = (titulo: string, corpo: string) => {
    folha.innerHTML = `<div class="ec-folha-caixa" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="ec-folha-cab"><h2>${esc(titulo)}</h2><button class="btn" data-ec-fechar>Fechar</button></div>${corpo}</div>`;
    folha.hidden = false;
  };
  const lista = () => {
    const r = procurar(op.paises, f), ver = f.liga ? r : r.slice(0, K.pesquisa_max);
    return ver.map((x) => `<button class="en-clube ${x.c === a.c ? 'on' : ''}" data-ec-clube="${esc(x.c.id)}" data-l="${esc(x.l.id)}" data-p="${esc(x.p.id)}">${escudo(x.c.cores, 28)}<span class="clube-info"><b>${esc(x.c.nome)}</b><small>${esc(x.l.nome)} · ${esc(x.p.nome)} · reputação ${x.c.reputacao}</small></span></button>`).join('')
      + (r.length > ver.length ? `<div class="rot">Mais ${r.length - ver.length}: escreve o nome ou escolhe a liga.</div>` : r.length ? '' : '<div class="rot">Nenhum clube com estes filtros.</div>');
  };
  const op1 = (v: string | number, t: string, on: boolean) => `<option value="${v}" ${on ? 'selected' : ''}>${esc(t)}</option>`;
  const ligasDe = () => op.paises.find((x) => x.id === f.pais)?.ligas ?? [];
  const selector = (foco: string) => {
    if (foco !== 'texto') { f.pais = a.p.id; f.liga = a.l.id; f.texto = ''; }
    abrirFolha('Procurar e filtrar', `<div class="ec-filtros"><label class="ec-pesq">Clube<input type="search" data-ec-f="texto" value="${esc(f.texto)}" placeholder="Nome do clube ou da cidade" autocomplete="off"></label>
      <label>País<select data-ec-f="pais">${op1('', 'Todos', !f.pais)}${op.paises.map((p) => op1(p.id, p.nome, p.id === f.pais)).join('')}</select></label>
      <label>Liga<select data-ec-f="liga">${op1('', 'Todas', !f.liga)}${ligasDe().map((l) => op1(l.id, l.nome, l.id === f.liga)).join('')}</select></label>
      <label>Reputação<select data-ec-f="rep">${K.reputacoes.map((r) => op1(r, r ? `${r} ou mais` : 'Qualquer', r === f.rep)).join('')}</select></label>
      <label>Finanças<select data-ec-f="fin">${K.graus.map((g, i) => op1(i, i ? `${g}${i < 4 ? ' ou melhor' : ''}` : 'Qualquer', i === f.fin)).join('')}</select></label></div><div class="en-clubes ec-lista">${lista()}</div>`);
    const alvo = folha.querySelector<HTMLElement>(`[data-ec-f="${foco}"]`); alvo?.focus();
    const refaz = () => { folha.querySelector('.ec-lista')!.innerHTML = lista(); };
    folha.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-ec-f]').forEach((x) => x.addEventListener(x.tagName === 'INPUT' ? 'input' : 'change', () => {
      const k = x.dataset.ecF as keyof FiltrosEscolha;
      if (k === 'rep' || k === 'fin') f[k] = Number(x.value); else f[k] = x.value;
      if (k === 'pais') { f.liga = ''; folha.querySelector('[data-ec-f="liga"]')!.innerHTML = op1('', 'Todas', true) + ligasDe().map((l) => op1(l.id, l.nome, false)).join(''); }
      refaz();
    }));
  };
  const abrirPalmares = async () => {
    const c = a.c;
    abrirFolha(`Palmarés · ${c.nome}`, '<div class="ec-pal"><div class="rot">A carregar…</div></div>');
    const corpo = folha.querySelector('.ec-pal')!;
    try { corpo.innerHTML = htmlGruposPalmares(await op.palmares(c.id)); } catch (e) { corpo.textContent = `Não foi possível abrir o palmarés: ${(e as Error).message}`; }
  };

  el.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button,.ec-folha');
    if (!b) return;
    const d = b.dataset;
    if (d.ecPasso) passo(Number(d.ecPasso));
    else if (d.ecAbrir) selector(d.ecAbrir);
    else if (d.ecPalmares) void abrirPalmares();
    else if (d.ecFechar !== undefined || (b === folha && ev.target === folha)) fecharFolha();
    else if (d.ecClube) { a = achar({ pais: d.p, liga: d.l, clube: d.ecClube }); fecharFolha(); desenhar(1); }
    else if (b.id === 'en-voltar') { fechar(); op.voltar(); }
    else if (b.id === 'en-fim') { fechar(); op.escolher(a.c.id); }
  });
  // Deslizar com o dedo no cartão principal.
  let x0: number | null = null, y0 = 0;
  grelha.addEventListener('pointerdown', (e) => { if ((e.target as HTMLElement).closest('[data-ec-gesto]')) { x0 = e.clientX; y0 = e.clientY; } });
  const larga = (e: PointerEvent) => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) >= K.gesto_px && Math.abs(dx) > 1.5 * Math.abs(dy)) passo(dx < 0 ? 1 : -1); };
  const teclas = (e: KeyboardEvent) => {
    if (!folha.hidden) { if (e.key === 'Escape') fecharFolha(); return; }
    if (e.key === 'ArrowRight') passo(1); else if (e.key === 'ArrowLeft') passo(-1);
  };
  const cancela = () => { x0 = null; };
  addEventListener('pointerup', larga); addEventListener('pointercancel', cancela); addEventListener('keydown', teclas);
  const fechar = () => { removeEventListener('pointerup', larga); removeEventListener('pointercancel', cancela); removeEventListener('keydown', teclas); };
  desenhar();
  return { fechar };
}
