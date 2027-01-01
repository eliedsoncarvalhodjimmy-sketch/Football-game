// "Calendário e carga" e a parte física da ficha (Prompt 32, secção 6): condição, fadiga acumulada e ritmo, próximos 30 dias, pedidos ao
// treinador, viagens e resumo da época. Só HTML; os eventos vêm por atributos data-* (app.ts) e pelo gráfico (ligarGraficoCarga).
import { LEITURA } from '../config/cargaFisica.ts';
import type { LinhaJogador } from '../jogo/vistas.ts';
import type { CargaJogadorVista, EpocaCargaVista, JogoCargaVista, VistaCarga } from '../jogo/vistaCarga.ts';
import { escudo, svg } from './icones.ts';
import { esc, fM } from './ecras.ts';

const cor = (c: number) => (c >= LEITURA.verde ? 'var(--bom)' : c >= LEITURA.amarelo ? 'var(--aviso)' : 'var(--mau)');
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaMes = (d: number) => { const x = new Date(d * 864e5); return `${x.getUTCDate()}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`; };
const dataC = (d: number) => `${DIAS[new Date(d * 864e5).getUTCDay()]} ${diaMes(d)}`;
const n0 = (v: number) => Math.round(v).toLocaleString('pt-PT');
const v1 = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const dias = (n: number) => `${n} dia${n === 1 ? '' : 's'}`;

/** Condição (verde 90+, amarelo 80–89, vermelho abaixo de 80), seta do que muda até amanhã e ícone de fadiga acumulada. */
export function condCel(p: LinhaJogador): string {
  const t = p.tendencia, seta = t >= 0.5 ? '▲' : t <= -0.5 ? '▼' : '';
  return `<span class="cond-l" title="Condição ${p.condicao} · fadiga acumulada ${p.fadiga} (0 é bom) · ritmo de jogo ${p.ritmo}"><span class="cond-cel"><i style="width:${p.condicao}%;background:${cor(p.condicao)}"></i><b>${p.condicao}</b></span><i class="cond-seta" aria-label="${seta ? (t > 0 ? 'a subir' : 'a descer') : 'estável'}">${seta || '–'}</i>${fadigaIcone(p.fadiga)}</span>`;
}
function fadigaIcone(f: number): string {
  if (f < LEITURA.fadiga_alta) return '<i class="cond-fad"></i>';
  const muito = f >= LEITURA.fadiga_muito_alta;
  return `<i class="cond-fad" role="img" aria-label="Fadiga acumulada ${muito ? 'muito alta' : 'alta'}: ${f}" title="Fadiga acumulada ${muito ? 'muito alta' : 'alta'}: ${f}"><svg viewBox="0 0 16 16" width="14" height="14"><rect x="1" y="4.5" width="12" height="7" rx="1.6" fill="none" stroke="${muito ? 'var(--mau)' : 'var(--aviso)'}" stroke-width="1.5"/><rect x="13.6" y="6.5" width="1.6" height="3" rx=".6" fill="${muito ? 'var(--mau)' : 'var(--aviso)'}"/><rect x="2.9" y="6.4" width="${muito ? 2 : 4}" height="3.2" fill="${muito ? 'var(--mau)' : 'var(--aviso)'}"/></svg></i>`;
}

/** Resumo da condição física do plantel principal. */
export function resumoCondicao(l: LinhaJogador[]): string {
  const aptos = l.filter((p) => p.estado !== 'lesionado');
  if (!aptos.length) return '';
  const nomes = (x: LinhaJogador[]) => x.slice(0, 5).map((p) => `<b class="clic" data-jogador="${p.id}">${esc(p.nome)}</b>`).join(', ') + (x.length > 5 ? ` e mais ${x.length - 5}` : '');
  const media = Math.round(aptos.reduce((s, p) => s + p.condicao, 0) / aptos.length), n = (f: (p: LinhaJogador) => boolean) => aptos.filter(f);
  const verm = n((p) => p.condicao < LEITURA.amarelo).sort((a, b) => a.condicao - b.condicao), am = n((p) => p.condicao >= LEITURA.amarelo && p.condicao < LEITURA.verde), fad = n((p) => p.fadiga >= LEITURA.fadiga_alta).sort((a, b) => b.fadiga - a.fadiga), rit = n((p) => p.ritmo < 45).sort((a, b) => a.ritmo - b.ritmo);
  return `<section class="c cond-box"><h2>Condição física<span class="acao" data-ir="carga">Calendário e carga</span></h2>
    <div class="cond-resumo"><span><b class="num">${media}</b> média</span><span><i style="background:var(--bom)"></i>${aptos.length - verm.length - am.length} prontos (90+)</span><span><i style="background:var(--aviso)"></i>${am.length} a recuperar (80–89)</span><span><i style="background:var(--mau)"></i>${verm.length} cansados (abaixo de 80)</span></div>
    ${verm.length ? `<div class="rot">Cansados: ${nomes(verm)}</div>` : ''}${fad.length ? `<div class="rot">Fadiga acumulada alta: ${nomes(fad)}</div>` : ''}${rit.length ? `<div class="rot">Sem ritmo de jogo: ${nomes(rit)}</div>` : ''}
    <details class="rot"><summary>Como funciona</summary>Condição: frescura para o próximo jogo, recupera em dias. Fadiga acumulada: a carga das últimas semanas (0 é bom), desce em semanas. Ritmo: o hábito de competir, perde-se sem jogar. Viagens a outro país a 2 500 km ou mais atrasam a recuperação.</details></section>`;
}

// ---------------------------------------------------------------- Ficha

const SERIES = [['c', 'Condição', '#338ced'], ['f', 'Fadiga', '#e76624'], ['r', 'Ritmo', '#00a888']] as const;
const RISCO = { verde: ['bom', 'Baixo'], amarelo: ['aviso', 'Médio'], vermelho: ['mau', 'Alto'] } as const;

/** Gráfico das últimas 6 semanas (0–100, um só eixo) com os minutos de cada jogo por baixo. */
function grafico(h: CargaJogadorVista['hist']): string {
  const L = 340, X0 = 26, X1 = 262, Y0 = 8, Y1 = 128, B0 = 142, B1 = 172, n = h.length, x = (k: number) => X0 + ((X1 - X0) * k) / Math.max(1, n - 1), y = (v: number) => Y1 - ((Y1 - Y0) * v) / 100;
  const ult = h[n - 1], fins = SERIES.map(([k, nome, c]) => ({ nome, c, v: ult[k], y: y(ult[k]) })).sort((a, b) => a.y - b.y);
  // Etiquetas no fim das linhas sem se sobreporem.
  for (let i = 1; i < fins.length; i++) fins[i].y = Math.max(fins[i].y, fins[i - 1].y + 13);
  const passa = fins[fins.length - 1].y - (Y1 + 2); if (passa > 0) for (let i = fins.length - 1, lim = Y1 + 2; i >= 0; i--) { fins[i].y = Math.min(fins[i].y, lim); lim = fins[i].y - 13; }
  const marcas = [0, Math.floor((n - 1) / 2), n - 1].filter((k, i, a) => a.indexOf(k) === i);
  return `<div class="graf-carga" data-carga-graf='${JSON.stringify(h.map((q) => [q.d, q.c, q.f, q.r, q.min]))}'>
    <div class="legenda">${SERIES.map(([, nome, c]) => `<span><i class="traco" style="background:${c}"></i>${nome}</span>`).join('')}<span><i class="traco bloco"></i>Minutos no jogo</span></div>
    <svg viewBox="0 0 ${L} 188" role="img" aria-label="Condição, fadiga e ritmo nas últimas ${Math.max(1, Math.round(n / 7))} semanas">
      ${[0, 50, 100].map((v) => `<line x1="${X0}" x2="${X1}" y1="${y(v)}" y2="${y(v)}" class="grelha-l"/><text x="${X0 - 5}" y="${y(v) + 3.5}" class="eixo" text-anchor="end">${v}</text>`).join('')}
      ${h.map((q, k) => (q.min > 0 ? `<rect x="${(x(k) - 2).toFixed(1)}" y="${(B1 - ((B1 - B0) * Math.min(120, q.min)) / 120).toFixed(1)}" width="4" height="${(((B1 - B0) * Math.min(120, q.min)) / 120).toFixed(1)}" rx="1.5" class="barra-min"/>` : '')).join('')}
      <line x1="${X0}" x2="${X1}" y1="${B1}" y2="${B1}" class="grelha-l"/>
      ${SERIES.map(([s, , c]) => `<polyline points="${h.map((q, k) => `${x(k).toFixed(1)},${y(q[s]).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
      ${fins.map((f) => `<circle cx="${X1 + 6}" cy="${f.y}" r="3" fill="${f.c}"/><text x="${X1 + 12}" y="${f.y + 3.5}" class="eixo forte">${f.nome} ${f.v}</text>`).join('')}
      ${marcas.map((k) => `<text x="${x(k)}" y="185" class="eixo" text-anchor="${k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle'}">${diaMes(h[k].d)}</text>`).join('')}
      <line class="mira" x1="0" x2="0" y1="${Y0}" y2="${B1}" hidden/></svg><div class="dica" hidden></div></div>`;
}

/** Mira e dica do gráfico (rato ou dedo). */
export function ligarGraficoCarga(alvo: HTMLElement) {
  const mostrar = (ev: PointerEvent) => {
    const g = (ev.target as HTMLElement).closest?.<HTMLElement>('.graf-carga');
    if (!g) return;
    const h = JSON.parse(g.dataset.cargaGraf!) as number[][], s = g.querySelector('svg')!, r = s.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * 340;
    const k = Math.max(0, Math.min(h.length - 1, Math.round(((px - 26) / 236) * (h.length - 1)))), q = h[k], x = 26 + (236 * k) / Math.max(1, h.length - 1);
    const m = g.querySelector<SVGLineElement>('.mira')!, d = g.querySelector<HTMLElement>('.dica')!;
    m.removeAttribute('hidden'); m.setAttribute('x1', String(x)); m.setAttribute('x2', String(x));
    d.hidden = false;
    d.innerHTML = `<b>${dataC(q[0])}</b><span>Condição ${q[1]}</span><span>Fadiga ${q[2]}</span><span>Ritmo ${q[3]}</span>${q[4] ? `<span>${q[4]} minutos</span>` : ''}`;
    d.style.left = `${Math.max(0, Math.min(r.width - 118, (x / 340) * r.width - 59))}px`;
  };
  alvo.addEventListener('pointermove', mostrar);
  alvo.addEventListener('pointerdown', mostrar);
  alvo.addEventListener('pointerout', (ev) => {
    const g = (ev.target as HTMLElement).closest?.<HTMLElement>('.graf-carga');
    if (g && !g.contains(ev.relatedTarget as Node | null)) { g.querySelector('.mira')!.setAttribute('hidden', ''); g.querySelector<HTMLElement>('.dica')!.hidden = true; }
  });
}

export function htmlFichaCarga(v: CargaJogadorVista, p: LinhaJogador): string {
  const kv = (a: string, b: string) => `<div class="linha-kv"><span class="muted">${a}</span><span>${b}</span></div>`, r = RISCO[v.risco.nivel];
  return `<section class="c s12"><h2>Ficha física<span class="acao" data-ir="carga">Calendário e carga</span></h2><div class="carga-ficha"><div>${v.hist.length > 1 ? `${grafico(v.hist)}<details class="rot"><summary>Ver os números</summary><div class="tab-wrap"><table><thead><tr><th>Dia</th><th class="r">Condição</th><th class="r">Fadiga</th><th class="r">Ritmo</th><th class="r">Minutos</th></tr></thead><tbody>${[...v.hist].reverse().map((q) => `<tr><td>${dataC(q.d)}</td><td class="r">${q.c}</td><td class="r">${q.f}</td><td class="r">${q.r}</td><td class="r">${q.min || '–'}</td></tr>`).join('')}</tbody></table></div></details>` : '<div class="rot">O gráfico das últimas 6 semanas enche-se à medida que os dias passam.</div>'}</div>
    <div>${kv('Volta a 95 de condição', v.voltaA95 === null ? 'já lá está' : `<b>${dataC(v.voltaA95)}</b>, se não jogar`)}
      ${kv('Risco muscular se jogar hoje', `<span class="chip ${r[0]}"><span class="pt"></span>${r[1]} · × ${v1(v.risco.x)}</span>`)}
      ${v.limite < 90 ? kv('Regresso de lesão', `até ${v.limite} minutos no próximo jogo`) : ''}
      ${kv('Minutos em 6 semanas', n0(v.minutos))}${kv('Jogos na época (clube e selecção)', `${v.jogos}${v.previstos > 0 ? ` <span class="muted">· a caminho de ${v.previstos}</span>` : ''}`)}
      ${v.seguidos > 1 ? kv('Titular em jogos seguidos (menos de 5 dias)', String(v.seguidos)) : ''}
      ${kv('Viagens distantes na época', v.km ? `${n0(v.km)} km` : 'nenhuma')}
      ${v.viagens.slice(0, 5).map((g) => `<div class="rot">${dataC(g.dia)} · ${esc(g.para)} · ${n0(g.km)} km${g.fusos >= 1 ? ` · ${v1(g.fusos)} fuso${g.fusos === 1 ? '' : 's'}` : ''}</div>`).join('')}
      <div class="rot">Condição ${p.condicao}, ${p.tendencia >= 0 ? '+' : ''}${v1(p.tendencia)} até amanhã. Fadiga ${p.fadiga} (0 é bom).</div></div></div></section>`;
}

// ---------------------------------------------------------------- Calendário e carga

function jogo(g: JogoCargaVista, feito: boolean): string {
  const v = g.viagem, imp = g.importancia >= 80 ? 'muito importante' : g.importancia >= 60 ? 'importante' : g.importancia >= 45 ? 'normal' : 'menor', pouco = g.descanso !== null && g.descanso < 5;
  return `<details class="carga-jogo"><summary><span class="cg-data">${dataC(g.dia)}</span><span class="cg-adv">${escudo(g.cores, 20)}<b>${esc(g.adv)}</b><span class="muted">${g.casa ? 'casa' : 'fora'}</span>${g.res ? `<b class="num" style="white-space:nowrap">${g.res}</b>` : ''}</span>
      <span class="cg-comp muted">${esc(g.comp)}</span>
      <span class="cg-chips"><span class="chip ${pouco ? 'aviso' : ''}">${g.descanso === null ? 'sem jogo antes' : `${dias(g.descanso)} de descanso`}</span><span class="chip" title="Importância ${g.importancia} em 100"><span class="cg-imp"><i style="width:${g.importancia}%"></i></span>${g.importancia} · ${imp}</span>${v ? `<span class="chip info">✈ ${n0(v.km)} km${v.fusos >= 1 ? ` · ${v1(v.fusos)} fusos` : ''}</span>` : ''}<span class="chip"><span class="pt" style="background:${cor(g.media)}"></span>onze a ${g.media}</span>${g.sai.length ? `<span class="chip">${g.sai.length} ${g.sai.length === 1 ? 'alteração' : 'alterações'}</span>` : ''}</span></summary>
    <div class="cg-det">${v ? `<div class="rot">Viagem a ${esc(v.para)}: ${n0(v.km)} km, ${v1(v.fusos)} fuso${v.fusos === 1 ? '' : 's'}, ${esc(v.nivel.toLowerCase())}.</div>` : ''}
      <div class="rot">${feito ? 'Onze que jogou' : 'Onze previsto'} e condição à entrada</div><div class="cg-onze">${g.onze.map((j) => `<span class="clic" data-jogador="${esc(j.id)}"><span class="muted">${j.pos}</span> ${esc(j.nome)} <b style="color:${cor(j.c)}">${j.c}</b></span>`).join('')}</div>
      ${g.sai.length ? `<div class="rot" style="margin-top:8px">Alterações face ao jogo anterior</div>${g.sai.map((s, k) => `<div class="cg-troca"><span>Sai ${esc(s.nome)}${g.entra[k] ? `, entra <b>${esc(g.entra[k].nome)}</b>` : ''}</span>${s.motivo ? `<span class="muted">${esc(s.motivo)}</span>` : ''}</div>`).join('')}` : ''}
      ${g.frases.map((f) => `<div class="rot" style="margin-top:6px">${esc(f)}</div>`).join('')}</div></details>`;
}

const DEC = { aceita: ['bom', 'Aceite'], parcial: ['aviso', 'Em parte'], ignora: ['mau', 'Recusada'] } as const;
function pedidos(v: VistaCarga): string {
  const act = (tipo: string) => v.orientacoes.find((o) => o.tipo === tipo)?.alvo, seg = (tipo: string, xs: { id: string; nome: string }[]) => `<div class="seg seg-peq" role="group">${xs.map((x) => `<button data-carga-pedir="${tipo}:${x.id}" class="${act(tipo) === x.id ? 'on' : ''}">${esc(x.nome)}</button>`).join('')}</div>`;
  return `<section class="c s6"><h2>Pedir ao treinador</h2><div class="rot">Quem escolhe o onze é ${esc(v.treinador.nome)}. Cada pedido gasta capital junto do treinador, que pode recusar e diz porquê. Tendência para rodar: <b>${v.treinador.tendencia}</b> em 100.</div>
    <div class="rot" style="margin-top:10px">Rotação do plantel</div>${seg('rotacao', v.politicas)}
    <div class="rot" style="margin-top:10px">Prioridade entre competições</div>${seg('prioridade', v.prioridades)}
    <div class="rot" style="margin-top:10px">Poupar ou limitar um jogador</div>
    <div class="ori-linha"><select id="carga-jog" aria-label="Jogador">${v.plantel.lista.map((j) => `<option value="${esc(j.id)}">${j.pos} ${esc(j.nome)} · ${j.c}</option>`).join('')}</select><button class="btn" data-carga-pedir="poupar">Poupar</button>${v.minutos.map((m) => `<button class="btn" data-carga-pedir="limitar:${m}">Até ${m} min</button>`).join('')}</div>
    ${v.orientacoes.length ? `<div style="margin-top:10px">${v.orientacoes.map((o) => `<div class="linha-kv"><span>${esc(o.texto)}${o.motivo ? `<br><span class="muted">«${esc(o.motivo)}»</span>` : ''}</span><span style="white-space:nowrap"><span class="chip ${DEC[o.decisao][0]}"><span class="pt"></span>${o.ordem ? 'Ordem' : DEC[o.decisao][1]}</span> <button class="btn mini" data-carga-tirar="${o.tipo}|${esc(o.jogador ?? '')}">Retirar</button></span></div>`).join('')}</div>` : ''}</section>`;
}

function epoca(e: EpocaCargaVista, compara: boolean): string {
  const M: [string, keyof EpocaCargaVista['clube'], (n: number) => string][] = [['Jogos por titular', 'jogos', v1], ['Minutos por titular', 'minutos', n0], ['Km em viagens distantes por jogador', 'km', n0], ['Lesões no plantel', 'lesoes', v1], ['Alterações no onze por jogo', 'alteracoes', v1]];
  return `${compara ? `<div class="tab-wrap"><table class="tab-cmp"><thead><tr><th></th><th class="r">Nós</th><th class="r">Média da liga</th></tr></thead><tbody>${M.map(([n, k, f]) => `<tr><td>${n}</td><td class="r"><b>${f(e.clube[k])}</b></td><td class="r muted">${f(e.media[k])}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="tab-wrap"><table class="tab-carga"><thead><tr><th>Jogador</th><th class="r">Jogos</th><th class="r">Min.</th><th class="r">Km</th><th class="r">Lesões</th></tr></thead><tbody>${e.linhas.map((l) => `<tr><td>${esc(l.nome)}</td><td class="r">${l.jogos}</td><td class="r">${n0(l.minutos)}</td><td class="r">${l.km ? n0(l.km) : '–'}</td><td class="r">${l.lesoes || '–'}</td></tr>`).join('')}</tbody></table></div>`;
}

export function htmlCarga(v: VistaCarga): string {
  const [a, b] = v.plantel.necessarios, ok = v.plantel.prontos >= a;
  return `<div class="grelha">
    ${v.avisos.length ? `<section class="c s12"><h2>Avisos</h2>${v.avisos.map((x) => `<div class="carga-aviso">${svg('alerta')}<span>${esc(x.texto)}</span></div>`).join('')}</section>` : ''}
    <section class="c s12"><h2>Próximos ${v.dias} dias</h2>${v.proximos.length ? v.proximos.map((g) => jogo(g, false)).join('') : '<div class="rot">Sem jogos marcados nos próximos 30 dias.</div>'}<div class="rot" style="margin-top:8px">Toca num jogo para ver o onze previsto. A previsão conta com o desgaste e as viagens dos jogos anteriores, mas não com lesões, castigos ou jogos por sortear.</div></section>
    ${pedidos(v)}
    <section class="c s6"><h2>Viagens distantes</h2><div class="rot">Só contam as viagens para outro país a 2 500 km ou mais. Escolha actual: <b>${esc(v.viagem.escolha === 'auto' ? `o clube decide (${v.viagem.efectivo.toLowerCase()})` : v.viagem.efectivo)}</b>.</div>
      ${v.viagem.opcoes.map((o) => `<button class="carga-op ${o.id === v.viagem.escolha ? 'on' : ''}" data-nivel-viagem="${o.id}" aria-pressed="${o.id === v.viagem.escolha}"><b>${esc(o.nome)}</b><span class="muted">${esc(o.texto)}</span>${o.custo ? `<span class="num">≈ ${fM(o.custo)}</span>` : ''}</button>`).join('')}</section>
    <section class="c s12"><h2>Profundidade do plantel</h2><div class="linha-kv"><span class="muted">Jogadores de campo prontos para jogar</span><span class="chip ${ok ? 'bom' : 'aviso'}"><span class="pt"></span>${v.plantel.prontos} · precisas de ${a} a ${b}</span></div><div class="rot">Contas para ${v.plantel.jogos} jogos previstos na época.</div>
      <div class="carga-prof">${v.profundidade.map((p) => `<div><span class="muted">${p.pos}</span><span><b>${esc(p.titular)}</b><br>${esc(p.alternativa)}${p.jovem !== '—' ? `<br><span class="muted">jovem: ${esc(p.jovem)}</span>` : ''}</span>${p.pronta ? '<span class="chip bom"><span class="pt"></span>Coberto</span>' : '<span class="chip aviso"><span class="pt"></span>Sem alternativa pronta</span>'}</div>`).join('')}</div></section>
    ${v.feitos.length ? `<section class="c s12"><h2>Últimos jogos: quem mudou e porquê</h2>${v.feitos.map((g) => jogo(g, true)).join('')}</section>` : ''}
    ${v.actual ? `<section class="c s12"><h2>Carga da época ${esc(v.actual.epoca)}</h2>${epoca(v.actual, false)}</section>` : ''}
    ${v.epocas.map((e) => `<section class="c s12"><h2>Fim da época ${esc(e.epoca)} <span class="rot">${esc(e.liga)}</span></h2>${epoca(e, true)}</section>`).join('')}
  </div>`;
}
