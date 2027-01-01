// Ecrã de Finanças (Prompt 12, Bloco 5): cinco separadores (visão geral, receitas e despesas, transacções, projecções,
// dívidas) e o painel da Direcção. Gráficos em SVG desenhados aqui, sem bibliotecas. Funciona a 390 px e em tablet.
import { premiosAbertos } from '../economia/balanco.ts';
import { DIA_DE_JOGO } from '../club/store.ts';
import { htmlBilhetes, htmlResultado } from './cartaoBilhetes.ts';
import { htmlDivisao } from './divisaoOrcamento.ts';
import { valStaff } from './ecraStaff.ts';
import type { VistaFinancas } from '../jogo/vistasA4.ts';
import type { ContratoUi, VistaFinancasP12 } from '../jogo/vistaFinancasP12.ts';
import { amortizarContrato, totalAPagar } from '../economia/dividas.ts';
import { penalizacaoLiquidacao } from '../economia/liquidacao.ts';
import { esc, fE, fM } from './ecras.ts';

export const TABS_FIN = ['Visão geral', 'Balanço', 'Receita', 'Transacções', 'Projecções', 'Dívidas'] as const;
export type TabFin = (typeof TABS_FIN)[number];

export interface UiFin {
  tab: TabFin;
  /** Cenários das projecções (bits: vender, bilhetes, falhar a Europa, renegociar). */
  cen: number;
  filtro: { cat: string; mes: string; min: number };
  reneg: { contrato: string; reducao: number } | null;
  liq: { contrato: string; modo: 'total' | 'prestacao' | 'prazo'; valor: number; fonte: 'caixa' | 'emprestimo' | 'doacao'; juro: number; meses: number } | null;
  mandato: boolean;
  /** Objectivo escolhido no editor do mandato (antes de delegar). */
  mobj: 'caixa' | 'total' | null;
  /** Separador "Receita": mostrar a âncora real (Prompt 20). */
  ancora?: boolean;
}
export const uiFinInicial = (): UiFin => ({ tab: 'Visão geral', cen: 0, filtro: { cat: '', mes: '', min: 0 }, reneg: null, liq: null, mandato: false, mobj: null });

/** Paleta categórica (legível no fundo escuro; a ordem é fixa por categoria). */
const PALETA = ['#4a86e8', '#3fb67a', '#e2a33a', '#9b7be0', '#3ec1c9', '#d97ab8', '#e0565b', '#9aa1ab', '#c8b35a', '#6f8fb0'];
const pct = (x: number) => `${(100 * x).toFixed(2).replace('.', ',')}%`;
const sinal = (v: number) => `${v >= 0 ? '+' : '−'}${fM(Math.abs(v))}`;
const cor = (v: number) => (v >= 0 ? 'var(--bom)' : 'var(--mau)');
const mesCurto = (m: string) => { const [a, mm] = m.split('-'); return `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(mm) - 1]} ${a.slice(2)}`; };

// ---------------------------------------------------------------- gráficos SVG

/** Anel por categoria, com o total ao centro e a legenda ao lado (ou por baixo, em ecrãs estreitos). */
function anel(itens: { nome: string; valor: number }[], titulo: string): string {
  const total = itens.reduce((a, x) => a + Math.max(0, x.valor), 0);
  if (!total) return '<div class="rot">Ainda sem movimentos nesta época.</div>';
  const R = 52, C = 2 * Math.PI * R;
  let acc = 0;
  const arcos = itens.map((x, i) => {
    const f = Math.max(0, x.valor) / total, d = `${(f * C).toFixed(2)} ${C.toFixed(2)}`;
    const s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${PALETA[i % PALETA.length]}" stroke-width="20" stroke-dasharray="${d}" stroke-dashoffset="${(-acc * C).toFixed(2)}" transform="rotate(-90 70 70)"><title>${esc(x.nome)}: ${fM(x.valor)}</title></circle>`;
    acc += f;
    return s;
  }).join('');
  return `<div class="anel"><svg viewBox="0 0 140 140" role="img" aria-label="${esc(titulo)}"><circle r="${R}" cx="70" cy="70" fill="none" stroke="var(--cartao-2)" stroke-width="20"/>${arcos}
    <text x="70" y="66" text-anchor="middle" class="anel-t">${fM(total)}</text><text x="70" y="84" text-anchor="middle" class="anel-r">total</text></svg>
    <ul class="legenda">${itens.map((x, i) => `<li><i style="background:${PALETA[i % PALETA.length]}"></i><span>${esc(x.nome.replace(/ \(.*\)$/, ''))}</span><b>${fM(x.valor)}</b><small>${Math.round((100 * Math.max(0, x.valor)) / total)}%</small></li>`).join('')}</ul></div>`;
}

/** Barras por mês (receitas e despesas lado a lado). */
function barrasMes(meses: VistaFinancasP12['meses']): string {
  if (!meses.length) return '<div class="rot">Ainda sem meses fechados.</div>';
  const W = 640, H = 200, b = 28, max = Math.max(1, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  const passo = (W - 64) / meses.length, lb = Math.min(22, passo / 2.6);
  const y = (v: number) => H - b - ((H - b - 12) * v) / max;
  const grelha = [0.5, 1].map((f) => `<line x1="60" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="g-linha"/><text x="56" y="${y(max * f) + 4}" text-anchor="end" class="g-eixo">${fM(max * f)}</text>`).join('');
  const barras = meses.map((m, i) => {
    const x = 64 + i * passo + passo / 2;
    return `<rect x="${x - lb - 1}" y="${y(m.receitas)}" width="${lb}" height="${H - b - y(m.receitas)}" rx="3" fill="var(--bom)"><title>${mesCurto(m.mes)} · receitas ${fM(m.receitas)}</title></rect>
      <rect x="${x + 1}" y="${y(m.despesas)}" width="${lb}" height="${H - b - y(m.despesas)}" rx="3" fill="var(--mau)"><title>${mesCurto(m.mes)} · despesas ${fM(m.despesas)}</title></rect>
      <text x="${x}" y="${H - 8}" text-anchor="middle" class="g-eixo">${mesCurto(m.mes)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Receitas e despesas por mês">${grelha}<line x1="60" x2="${W}" y1="${H - b}" y2="${H - b}" class="g-base"/>${barras}</svg>
    <div class="g-leg"><span><i style="background:var(--bom)"></i>Receitas</span><span><i style="background:var(--mau)"></i>Despesas</span></div>`;
}

/** Cascata: da receita da época ao resultado, despesa a despesa. */
function cascata(rec: number, despesas: { nome: string; valor: number }[]): string {
  const passos = [...despesas].sort((a, b) => b.valor - a.valor);
  const res = rec - passos.reduce((a, x) => a + x.valor, 0);
  const lin = [{ nome: 'Receitas', de: 0, ate: rec, tipo: 'r' }, ...(() => { let n = rec; return passos.map((x) => { const l = { nome: x.nome, de: n - x.valor, ate: n, tipo: 'd' }; n -= x.valor; return l; }); })(), { nome: res >= 0 ? 'Lucro' : 'Prejuízo', de: Math.min(0, res), ate: Math.max(0, res), tipo: res >= 0 ? 'l' : 'p' }];
  const lo = Math.min(0, ...lin.map((l) => l.de)), hi = Math.max(1, ...lin.map((l) => l.ate));
  const x = (v: number) => `${((100 * (v - lo)) / (hi - lo)).toFixed(2)}%`;
  const corT: Record<string, string> = { r: 'var(--bom)', d: 'var(--mau)', l: 'var(--bom)', p: 'var(--mau)' };
  return `<div class="cascata">${lin.map((l) => `<div class="cs-l ${l.tipo === 'l' || l.tipo === 'p' ? 'cs-fim' : ''}"><span class="cs-n">${esc(l.nome.replace(/ \(.*\)$/, ''))}</span><div class="cs-t"><i style="left:${x(l.de)};width:calc(${x(l.ate)} - ${x(l.de)});background:${corT[l.tipo]}"></i>${lo < 0 ? `<b style="left:${x(0)}"></b>` : ''}</div><span class="num cs-v">${l.tipo === 'd' ? '−' : l.tipo === 'p' ? '−' : ''}${fM(l.ate - l.de)}</span></div>`).join('')}</div>`;
}

const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** Valores "redondos" para o eixo (4–5 marcas). */
function marcas(lo: number, hi: number): number[] {
  const bruto = (hi - lo) / 4 || 1, p10 = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map((k) => k * p10).find((k) => k >= bruto)!;
  const out: number[] = [];
  for (let v = Math.floor(lo / passo) * passo; v <= hi + passo * 0.001; v += passo) out.push(v);
  return out;
}

/** Fluxo de caixa projectado (19/12/2026, a pedido do utilizador: barras como num fluxo mensal, sem linha): uma barra por
 *  mês com a variação do saldo — azul quando o mês fecha positivo, vermelha quando fecha negativo —, eixo com valores
 *  redondos e o zero marcado. Com cenários, o contorno tracejado mostra o mês sem eles. Resumo do saldo por cima. */
export function barrasFluxo(caixa: number, pts: number[], base: number[] | null, mes0: number): string {
  const fluxo = (vs: number[]) => vs.map((v, i) => v - (i ? vs[i - 1] : caixa));
  const f = fluxo(pts), fb = base ? fluxo(base) : null;
  const W = 360, H = 210, e = 50, d = 8, t = 12, b = 26, todos = [...f, ...(fb ?? [])];
  const vmax = Math.max(0, ...todos, 1), m = marcas(Math.min(0, ...todos), vmax);
  while (m[m.length - 1] < vmax) m.push(m[m.length - 1] + (m[1] - m[0])); // a barra mais alta cabe sempre
  const lo = m[0], hi = m[m.length - 1];
  const y = (v: number) => t + ((H - t - b) * (hi - v)) / (hi - lo || 1), y0 = y(0);
  const passo = (W - e - d) / f.length, lb = Math.max(6, passo * 0.62);
  const cx = (i: number) => e + passo * (i + 0.5);
  const eur = (v: number) => (v === 0 ? '0' : Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} M€` : `${Math.round(v / 1e3)} mil €`);
  const eixo = m.map((v) => `<line x1="${e}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? 'g-base' : 'g-linha'}"/><text x="${e - 5}" y="${y(v) + 4}" text-anchor="end" class="g-eixo">${eur(v)}</text>`).join('');
  const rect = (i: number, v: number) => { const y1 = Math.min(y(v), y0), h = Math.max(1, Math.abs(y(v) - y0)); return { x: cx(i) - lb / 2, y: y1, h }; };
  const fantasma = fb ? fb.map((v, i) => { if (Math.abs(v - f[i]) < 0.02 * Math.max(1, Math.abs(f[i]))) return ''; const r = rect(i, v); return `<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${lb.toFixed(1)}" height="${r.h.toFixed(1)}" fill="none" stroke="var(--suave)" stroke-dasharray="3 3"/>`; }).join('') : '';
  const barras = f.map((v, i) => { const r = rect(i, v); return `<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${lb.toFixed(1)}" height="${r.h.toFixed(1)}" rx="2" fill="${v < 0 ? 'var(--mau)' : 'var(--info)'}"><title>${MES3[(mes0 + i + 1) % 12]}: ${v < 0 ? '−' : '+'}${fM(Math.abs(v))} · saldo ${fM(pts[i])}</title></rect>`; }).join('');
  const meses = f.map((_, i) => `<text x="${cx(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="g-eixo g-mes">${MES3[(mes0 + i + 1) % 12]}</text>`).join('');
  const iMin = pts.reduce((a, v, i) => (v < pts[a] ? i : a), 0), vMin = pts[iMin];
  const fim = pts[pts.length - 1], dif = fim - caixa;
  const resumo = `<div class="sal-res"><div><span class="rot">Saldo hoje</span><b class="num">${fM(caixa)}</b></div>
    <div><span class="rot">Mínimo</span><b class="num" style="color:${vMin < 0 ? 'var(--mau)' : 'inherit'}">${fM(vMin)}</b><small class="muted">${MES3[(mes0 + iMin + 1) % 12]}</small></div>
    <div><span class="rot">Daqui a 12 meses</span><b class="num" style="color:${fim < 0 ? 'var(--mau)' : 'inherit'}">${fM(fim)}</b><small style="color:${dif >= 0 ? 'var(--bom)' : 'var(--mau)'}">${dif >= 0 ? '▲' : '▼'} ${fM(Math.abs(dif))}</small></div></div>`;
  return `${resumo}<svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Fluxo de caixa mensal projectado a 12 meses">${eixo}${fantasma}${barras}<line x1="${e}" x2="${W - d}" y1="${y0}" y2="${y0}" class="g-base"/>${meses}</svg>
    <div class="g-leg"><span><i style="background:var(--info)"></i>Mês positivo</span><span><i style="background:var(--mau)"></i>Mês negativo</span>${base ? '<span><i style="background:none;border:1px dashed var(--suave)"></i>Sem cenários</span>' : ''}</div>`;
}
/** Próximos pagamentos (Prompt 37): 90 dias, o que entra e sai, e a caixa prevista depois de cada um. */
export function htmlProximos(x: VistaFinancasP12['proximos']): string {
  const dt = (d: string) => `${+d.slice(8)} ${MES3[+d.slice(5, 7) - 1]}`;
  const linha = (l: (typeof x.linhas)[number]) => `<div class="pp-l"><span class="pp-d">${l.mes ? MES3[+l.dia.slice(5, 7) - 1] : dt(l.dia)}</span><span class="pp-t">${esc(l.texto)}</span><span class="pp-v num"><b style="color:${cor(l.valor)}">${sinal(l.valor)}</b><small class="${l.saldo < 0 ? 'neg' : ''}">caixa ${fM(l.saldo)}</small></span></div>`;
  const N = 10;
  return `<section class="c s12" id="fin-proximos"><h2>Próximos pagamentos <span class="rot" style="text-transform:none;letter-spacing:0">90 dias</span></h2>
    <div class="sal-res"><div><span class="rot">Entra</span><b class="num" style="color:var(--bom)">${fM(x.entra)}</b></div><div><span class="rot">Sai</span><b class="num" style="color:var(--mau)">${fM(x.sai)}</b></div>
      <div><span class="rot">Mínimo</span><b class="num" style="color:${x.min < 0 ? 'var(--mau)' : 'inherit'}">${fM(x.min)}</b><small class="muted">${dt(x.diaMin)}</small></div></div>
    <div class="linha-kv"><span class="muted">A receber (já ganho, por entrar)</span><span>${fM(x.aReceber)}</span></div>
    <div class="linha-kv"><span class="muted">A pagar no fim do mês (já devido)</span><span>${fM(x.aPagar)}</span></div>
    <div class="pp">${x.linhas.slice(0, N).map(linha).join('')}${x.linhas.length > N ? `<details><summary>Ver os outros ${x.linhas.length - N}</summary>${x.linhas.slice(N).map(linha).join('')}</details>` : ''}</div>
    <div class="rot" style="margin-top:8px">É tudo automático. As linhas só com o mês são estimativas repartidas por esse mês.</div></section>`;
}
const n0 = (x: number) => x.toLocaleString('pt-PT');
function geral(v: VistaFinancas, p: VistaFinancasP12, transfRasc: number | null): string {
  const g = p.geral, d = p.direccao, a = v.adeptos;
  const pb = Math.round((a.precoFactor - 1) * 100);
  const kpi = (t: string, val: string, sub: string, c = '') => `<section class="c fin-kpi"><h2>${t}</h2><div class="num grande" ${c ? `style="color:${c}"` : ''}>${val}</div><div class="rot">${sub}</div></section>`;
  return `<div class="fin-kpis">
      ${kpi('Caixa', fM(g.caixa), 'dinheiro que há hoje', g.caixa < 0 ? 'var(--mau)' : '')}
      ${kpi('Dívida total', fM(g.divida), `${p.dividas.contratos.length} contrato(s)`)}
      ${kpi('Resultado da época', sinal(g.resultado), `receitas ${fM(g.receitaEpoca)} · despesas ${fM(g.despesaEpoca)}`, cor(g.resultado))}
      ${kpi('Fôlego de caixa', g.folego === null ? 'Estável' : `${String(g.folego).replace('.', ',')} meses`, g.folego === null ? 'a caixa não desce ao ritmo actual' : 'até a caixa acabar ao ritmo actual', g.folego !== null && g.folego < 6 ? 'var(--aviso)' : '')}
      ${kpi('Saldo a 90 dias', fM(g.saldo90), 'previsto, com as datas reais', g.saldo90 < 0 ? 'var(--mau)' : '')}
    </div>
    <div class="grelha" style="margin-top:14px">
      ${htmlProximos(p.proximos)}
      <section class="c s7"><h2>Alertas</h2>${g.alertas.length ? `<ul class="alertas">${g.alertas.map((x) => `<li class="${x.nivel}"><span class="pt"></span>${esc(x.texto)}</li>`).join('')}</ul>` : '<div class="rot">Sem alertas: as contas estão em ordem.</div>'}</section>
      <section class="c s5"><h2>Director Financeiro${g.director ? `<span class="chip ${g.director.modo === 'delegar' ? 'info' : ''}" style="margin-left:auto">${g.director.modo === 'delegar' ? 'Delegado' : 'Faço eu'}</span>` : ''}</h2>
        ${g.director ? `<div class="dir-cab"><b>${esc(g.director.nome)}</b>${valStaff(g.director.val)}</div>
          <div class="rot" style="margin:6px 0 10px">${esc(g.director.recomendacao)}</div>
          <div class="linha-kv"><span class="muted">Reputação</span><span>${g.director.reputacao}/100</span></div>
          <div class="linha-kv"><span class="muted">Confiança da Direcção nele</span><span>${g.director.confianca}/100</span></div>
          <button class="btn" data-fin-tab="Dívidas" style="margin-top:10px;width:100%">Ver dívidas e conselho</button>`
        : '<div class="rot">Sem Director Financeiro: renegocias sem conselho nem estimativas. Contrata um no Staff.</div>'}</section>
      <section class="c s12 direccao"><h2>Painel da Direcção${d.accionista ? `<span class="rot" style="margin-left:auto;text-transform:none;letter-spacing:0">${esc(d.accionista)}</span>` : ''}</h2>
        <div class="dir-grelha">
          <div><div class="rot">Meta da época</div><b>${esc(d.meta || '—')}</b></div>
          <div><div class="rot">Directiva de vendas</div><b class="dv-${d.directiva.nivel}">${d.directiva.nivel === 'livre' ? 'Livre' : d.directiva.nivel === 'equilibrar' ? 'Equilibrar contas' : 'Vendas obrigatórias'}</b><div class="rot">${esc(d.directiva.texto)}</div></div>
          <div><div class="rot">Preço dos bilhetes avulsos</div><div style="display:flex;align-items:center;gap:6px;margin-top:4px"><button class="btn" data-bil="-1" aria-label="Baixar o preço">−</button><b style="min-width:56px;text-align:center">${pb > 0 ? '+' : ''}${pb}%</b><button class="btn" data-bil="1" aria-label="Subir o preço">+</button></div><div class="rot">ocupação ${a.ocupacao}% · ${fM(a.receitaJogo)} por jogo</div></div>
          <div><div class="rot">Pedido de verba extra</div>${d.verbaPedida ? `<div class="rot" style="margin-top:4px">${esc(d.verbaTexto || 'Já pediste nesta época.')}</div>`
            : `<div class="verba"><input type="number" min="0" step="100000" data-fin-verba-valor placeholder="valor (€)" aria-label="Valor da verba"><select data-fin-verba-destino aria-label="Destino da verba"><option value="transferencias">Transferências</option><option value="salarios">Salários</option><option value="infra">Infraestruturas</option></select><button class="btn prim" data-fin-verba="1">Pedir</button></div><div class="rot">uma vez por época · o accionista pode pôr até ${fM(d.capacidade)}</div>`}</div>
        </div></section>
      <section class="c s12"><h2>Orçamentos da época</h2><div class="grelha">${v.orcamentos.map((o) => `<div class="s3" style="min-width:0"><div class="rot">${esc(o.nome)}</div><div class="num medio" style="margin:6px 0">${fM(o.usado)} / ${fM(o.total)}</div><div class="barra"><i style="width:${o.total ? Math.min(100, (o.usado / o.total) * 100) : 0}%;${o.total && o.usado / o.total > 0.9 ? 'background:var(--aviso)' : ''}"></i></div></div>`).join('')}</div>
        ${htmlDivisao({ transferencias: v.orcTransferencias, salarios: v.orcSalarios, massa: v.orcamentos[0].usado }, transfRasc)}</section>
      <section class="c s6"><h2>Conselho e accionistas</h2>${v.dono ? `<div class="linha-kv"><span class="muted">Accionista de referência</span><span>${esc(v.dono.nome)} (${esc(v.dono.tipo)})</span></div>${v.dono.atributos.map(([k, x]) => `<div class="linha-kv"><span class="muted">${esc(k)}</span><span>${x}/20</span></div>`).join('')}` : '<div class="rot">Sem dados do conselho.</div>'}
        <div class="linha-kv"><span class="muted">Épocas seguidas a falhar o objectivo</span><span>${v.objectivoFalhado}</span></div>
        <div class="linha-kv"><span class="muted">Capital injectado nesta época</span><span>${fM(v.injeccoes)}</span></div></section>
      ${v.bil ? `<section class="c s12"><h2>Bilhetes de época e quotas ${v.bil.ano}/${String(v.bil.ano + 1).slice(2)}</h2>${htmlBilhetes(v.bil)}</section>` : v.bilRes ? `<section class="c s12"><h2>Bilhetes de época e quotas ${v.bilRes.ano}/${String(v.bilRes.ano + 1).slice(2)}</h2>${htmlResultado(v.bilRes)}<div class="rot">${esc(v.bilRes.causa)}</div></section>` : ''}
      <section class="c s6"><h2>Adeptos e sócios</h2>
        <div class="linha-kv"><span class="muted">Núcleo fiel</span><span>${n0(a.nucleo)}</span></div>
        <div class="linha-kv"><span class="muted">Casuais (região)</span><span>${n0(a.casuais)}</span></div>
        <div class="linha-kv"><span class="muted">Globais</span><span>${n0(a.globais)}</span></div>
        <div class="linha-kv"><span class="muted">Satisfação dos adeptos</span><span style="color:${a.satisfacao < 30 ? 'var(--mau)' : a.satisfacao < 45 ? 'var(--aviso)' : 'inherit'}">${a.satisfacao}/100</span></div>
        <div class="linha-kv"><span class="muted">Sócios</span><span>${n0(a.socios)} · quota ${a.quota} €/ano</span></div>
        <div class="linha-kv"><span class="muted">Bilhetes de época / estádio</span><span>${n0(a.lugaresAnuais)} / ${n0(a.capacidade)}</span></div>
        ${a.filaEspera ? `<div class="linha-kv"><span class="muted">Lista de espera</span><span>${n0(a.filaEspera)}</span></div>` : ''}
        <div class="linha-kv"><span class="muted">Ocupação ${a.ocupacaoEpoca === null ? 'prevista' : 'da época'}</span><span>${a.ocupacaoEpoca ?? a.ocupacao}%</span></div>
        <div class="linha-kv"><span class="muted">Camisolas por ano</span><span>${n0(a.camisolasAno)}</span></div></section>
      <section class="c s6"><h2>Receita comercial</h2>
        ${a.contratos.map((k) => `<div class="linha-kv"><span class="muted">${esc(k.tipo)}${k.fim !== null ? ` · até ${k.fim}/${String(k.fim + 1).slice(2)}` : ''}${k.aviso ? ' <span class="chip aviso">expira</span>' : ''}<br><small>${esc(k.clausulas.join(' · '))}</small></span><span>${fM(k.valor)}/ano</span></div>`).join('')}
        <div class="linha-kv"><span class="muted"><b>Total</b></span><span><b>${fM(a.comercialAno)}/ano</b></span></div>
        <div class="rot" style="margin-top:8px">Previsão: ${a.previsao.map((p) => `${p.epoca}/${String(p.epoca + 1).slice(2)} ${fM(p.valor)}`).join(' · ')}</div></section>
      ${htmlCamisolas(v)}
    </div>`;
}

/** Vendas de camisolas da época (17/12/2026; gráfico refeito a 18/12/2026): os 12 meses da época (Jul–Jun) com o valor
 *  em cada barra, os meses por vir a tracejado, e o top 5 em barras horizontais com a quota de cada um. */
function htmlCamisolas(v: VistaFinancas): string {
  const k = v.camisolas;
  if (!k) return '';
  const n = (x: number) => x.toLocaleString('pt-PT'), curto = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace('.', ',')} M` : x >= 1e4 ? `${Math.round(x / 1e3)} mil` : x >= 1e3 ? `${(x / 1e3).toFixed(1).replace('.', ',')} mil` : n(x));
  const ordem = ['jul', 'ago', 'set', 'out', 'nov', 'dez', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun'];
  const porMes = new Map(k.meses.map((m) => [m.mes.toLowerCase().slice(0, 3), m]));
  const ultimo = Math.max(-1, ...ordem.map((m, i) => (porMes.has(m) ? i : -1)));
  const max = Math.max(1, ...k.meses.map((m) => m.unidades));
  const W = 360, H = 170, t = 18, b = 22, lw = (W - 8) / 12;
  const barras = ordem.map((m, i) => {
    const r = porMes.get(m), cx = 4 + i * lw + lw / 2, h = r ? Math.max(2, ((H - t - b) * r.unidades) / max) : 0;
    const corpo = r ? `<rect x="${cx - lw * 0.36}" y="${H - b - h}" width="${lw * 0.72}" height="${h}" rx="3" fill="var(--acento)"><title>${m}: ${n(r.unidades)} camisolas · ${fM(r.faturacao)}</title></rect>${r.unidades ? `<text x="${cx}" y="${H - b - h - 4}" text-anchor="middle" class="g-eixo g-val">${curto(r.unidades)}</text>` : ''}`
      : i > ultimo ? `<rect x="${cx - lw * 0.36}" y="${H - b - 14}" width="${lw * 0.72}" height="14" rx="3" fill="none" stroke="var(--linha)" stroke-dasharray="3 3"/>` : '';
    return `${corpo}<text x="${cx}" y="${H - 6}" text-anchor="middle" class="g-eixo">${m}</text>`;
  }).join('');
  const totTop = Math.max(1, k.unidades);
  return `<section class="c s12"><h2>Camisolas</h2>
    <div class="sal-res"><div><span class="rot">Vendidas na época</span><b class="num">${n(k.unidades)}</b><small class="muted">ano normal: ${n(k.mediaAno)}</small></div>
      <div><span class="rot">Facturação</span><b class="num">${fM(k.faturacao)}</b><small class="muted">a ${k.preco} € cada</small></div>
      <div><span class="rot">Receita do clube</span><b class="num" style="color:var(--bom)">${fM(k.receita)}</b><small class="muted">royalties</small></div></div>
    <svg viewBox="0 0 ${W} ${H}" class="grafico" role="img" aria-label="Camisolas vendidas por mês"><line x1="4" x2="${W - 4}" y1="${H - b}" y2="${H - b}" class="g-base"/>${barras}</svg>
    <h3 class="cam-h3">Mais vendidas</h3>
    <div class="cam-top">${k.top.map((x, i) => `<div class="clic" data-jogador="${x.id}"><span class="cam-n"><b>${i + 1}.</b> ${esc(x.nome)}</span><span class="cam-b"><i style="width:${Math.max(2, Math.round((100 * x.unidades) / Math.max(1, k.top[0].unidades)))}%"></i></span><span class="num cam-v">${curto(x.unidades)} <small class="muted">${Math.round((100 * x.unidades) / totTop)}%</small></span></div>`).join('')}
      <div><span class="cam-n muted">Sem nome (só o emblema)</span><span class="cam-b"><i style="width:${Math.max(2, Math.round((100 * k.semNome) / Math.max(1, k.top[0]?.unidades ?? 1, k.semNome)))}%;background:var(--fraco)"></i></span><span class="num cam-v">${curto(k.semNome)} <small class="muted">${Math.round((100 * k.semNome) / totTop)}%</small></span></div></div></section>`;
}

/** Tabela do balanço (24/12/2026): receitas, despesas, subtotal, impostos e total; `cols` = colunas de valores. */
export function tabelaBalanco(titulos: string[], receitas: { nome: string; v: number[]; sub?: boolean; cab?: boolean }[], despesas: { nome: string; v: number[]; sub?: boolean }[], tot: { rec: number[]; desp: number[]; sub: number[]; imp: number[]; total: number[] }): string {
  const f = (x: number) => `${x < 0 ? '−' : ''}${fE(Math.abs(x))}`;
  const cel = (v: number[], cls = '') => v.map((x) => `<td class="r num ${cls}">${f(x)}</td>`).join('');
  const n = titulos.length + 1;
  return `<div class="tab-wrap"><table class="tab-balanco"><thead><tr><th></th>${titulos.map((t) => `<th class="r">${t}</th>`).join('')}</tr></thead><tbody>
    <tr class="bal-cab rec"><td colspan="${n}">Receitas</td></tr>
    ${receitas.map((x) => `<tr class="rec ${x.sub ? 'bal-sub' : ''}"><td>${x.sub ? '— ' : ''}${esc(x.nome)}</td>${x.cab ? `<td colspan="${n - 1}"></td>` : cel(x.v)}</tr>`).join('')}
    <tr class="bal-tot rec"><td>Total de receitas</td>${cel(tot.rec)}</tr>
    <tr class="bal-cab desp"><td colspan="${n}">Despesas</td></tr>
    ${despesas.map((x) => `<tr class="desp ${x.sub ? 'bal-sub' : ''}"><td>${x.sub ? '— ' : ''}${esc(x.nome)}</td>${cel(x.v)}</tr>`).join('')}
    <tr class="bal-tot desp"><td>Total de despesas</td>${cel(tot.desp)}</tr>
    <tr class="bal-subt"><td>Subtotal</td>${cel(tot.sub)}</tr>
    <tr><td>Impostos</td>${cel(tot.imp)}</tr>
    <tr class="bal-final"><td>Total (subtotal − impostos)</td>${cel(tot.total)}</tr></tbody></table></div>`;
}

function receitasDespesas(p: VistaFinancasP12): string {
  const rec = p.receitas.reduce((a, x) => a + x.valor, 0), b = p.balanco;
  const tabela = b ? tabelaBalanco(['Semana anterior', 'Total da época'],
    b.receitas.filter((x) => x.epoca || x.semana || (x.id === 'premios' && premiosAbertos(b.receitas))).map((x) => ({ nome: x.nome, v: [x.semana, x.epoca], sub: x.sub, cab: x.id === 'premios' && premiosAbertos(b.receitas) })),
    b.despesas.filter((x) => x.epoca || x.semana).map((x) => ({ nome: x.nome, v: [x.semana, x.epoca], sub: x.sub })),
    { rec: b.totalReceitas, desp: b.totalDespesas, sub: b.subtotal, imp: b.impostos, total: b.total }) : '<div class="rot">Sem livro de transacções.</div>';
  return `<div class="grelha">
    <section class="c s12"><h2>Balanço</h2>${tabela}
      <div class="rot" style="margin-top:8px">A semana anterior vai de segunda a domingo. O imposto sobre o lucro paga-se a 10 de Junho, no fecho do ano económico; o balanço da época fica guardado no Escritório. As viagens dependem da distância, do país e do conforto; há imprevistos. As multas por incidentes são raras e mais comuns em dérbis e eliminatórias.</div></section>
    <section class="c s6"><h2>Receitas da época</h2>${anel(p.receitas, 'Receitas por categoria')}</section>
    <section class="c s6"><h2>Despesas da época</h2>${anel(p.despesas, 'Despesas por categoria')}</section>
    <section class="c s12"><h2>Por mês</h2>${barrasMes(p.meses)}</section>
    <section class="c s7"><h2>Da receita ao ${p.geral.resultado >= 0 ? 'lucro' : 'prejuízo'}</h2>${cascata(rec, p.despesas)}</section>
    <section class="c s5"><h2>Financiamento e dívida <span class="rot" style="text-transform:none;letter-spacing:0">fora do resultado</span></h2>${p.financiamento.length ? p.financiamento.map((x) => `<div class="linha-kv"><span class="muted">${esc(x.nome)}</span><span style="color:${cor(x.valor)}">${sinal(x.valor)}</span></div>`).join('') : '<div class="rot">Sem empréstimos, capital nem amortizações nesta época.</div>'}
      <div class="rot" style="margin-top:10px">A caixa mexe com o resultado e com estes movimentos.</div></section>
  </div>`;
}

/** Prompt 20, Bloco 7: decomposição da receita recorrente e comparação com a âncora real. */
function receitaAncora(p: VistaFinancasP12, ver: boolean): string {
  const r = p.receita, a = r.ancora;
  const tot = r.partes.reduce((s, x) => s + x.epoca, 0), totAnt = r.partes.every((x) => x.anterior === null) ? null : r.partes.reduce((s, x) => s + (x.anterior ?? 0), 0);
  const ref: Record<string, number | null> = a ? { comercial: a.comercial, dia_jogo: a.matchday, tv: a.tv } : {};
  // Prompt 35: o dia de jogo tem quatro linhas; a âncora real compara-se com a soma delas.
  const dj = r.partes.filter((x) => (DIA_DE_JOGO as readonly string[]).includes(x.cat)), partes: (typeof r.partes[number] & { soma?: boolean })[] = [];
  for (const x of r.partes) { partes.push(x); if (x === dj.at(-1)) partes.push({ cat: 'dia_jogo', nome: 'Dia de jogo (soma)', epoca: dj.reduce((s, y) => s + y.epoca, 0), anterior: dj.every((y) => y.anterior === null) ? null : dj.reduce((s, y) => s + (y.anterior ?? 0), 0), soma: true }); }
  const desvio = (v: number, alvo: number | null | undefined) => (alvo ? `${v >= alvo ? '+' : '−'}${Math.abs(Math.round((100 * (v - alvo)) / alvo))}%` : '—');
  const linhas = partes.map((x) => `<tr${x.soma ? ' class="muted"' : ''}><td>${x.soma ? '<i>' : ''}${esc(x.nome)}${x.soma ? '</i>' : ''}</td><td class="r num">${fM(x.epoca)}</td><td class="r num">${x.anterior === null ? '—' : fM(x.anterior)}</td>${a ? `<td class="r num">${ref[x.cat] ? fM(ref[x.cat]!) : '—'}</td><td class="r num">${x.anterior !== null && ref[x.cat] ? desvio(x.anterior, ref[x.cat]) : '—'}</td>` : ''}</tr>`).join('');
  const tabela = `<div class="tab-wrap"><table class="tab-trans"><thead><tr><th>Parte</th><th class="r num">Esta época</th><th class="r num">Época passada</th>${a ? '<th class="r num">Âncora</th><th class="r num">Desvio</th>' : ''}</tr></thead><tbody>${linhas}
    <tr><td><b>Total</b></td><td class="r num"><b>${fM(tot)}</b></td><td class="r num"><b>${totAnt === null ? '—' : fM(totAnt)}</b></td>${a ? `<td class="r num"><b>${fM(a.total)}</b></td><td class="r num"><b>${totAnt !== null ? desvio(totAnt, a.total) : '—'}</b></td>` : ''}</tr></tbody></table></div>`;
  const det = a && ver ? `<section class="c s12"><h2>Âncora real</h2>
      <div class="linha-kv"><span class="muted">Clube</span><span>${esc(a.nome)}</span></div>
      <div class="linha-kv"><span class="muted">Ligação</span><span>${a.metodo === 'nome' ? 'pelo nome' : 'pela reputação'}${a.aConfirmar ? ' (a confirmar)' : ''}</span></div>
      <div class="linha-kv"><span class="muted">Época fiscal</span><span>${esc(a.ano)}</span></div>
      <div class="linha-kv"><span class="muted">Receita recorrente</span><span>${fM(a.total)}</span></div>
      <div class="linha-kv"><span class="muted">Fonte</span><span>${esc(a.fonte)} · confiança ${esc(a.confianca)}</span></div></section>` : '';
  return `<div class="grelha">
    <section class="c s4"><h2>Receita recorrente</h2>
      <div class="linha-kv"><span class="muted">Classe de receita</span><b>${esc(r.classe)}</b></div>
      <div class="linha-kv"><span class="muted">Alvo no arranque (sem Europa)</span><b class="num">${fM(r.alvo)}</b></div>
      ${a ? `<div class="linha-kv"><span class="muted">Europa esperada</span><b class="num">${fM(Math.max(0, a.total - r.alvo))}</b></div>` : ''}
      <div class="linha-kv"><span class="muted">Prevista para a época</span><b class="num">${fM(r.prevista)}</b></div>
      ${a ? `<button class="btn" data-fin-ancora="1" style="margin-top:10px">${ver ? 'Esconder âncora real' : 'Ver âncora real'}</button>` : '<div class="rot" style="margin-top:10px">Sem âncora real: receita pela classe na liga.</div>'}</section>
    <section class="c s8" style="padding:0"><h2 style="padding:16px 16px 0">Decomposição (sem transferências)</h2>${tabela}</section>
    ${det}</div>`;
}

function transaccoes(p: VistaFinancasP12, f: UiFin['filtro']): string {
  const cats = [...new Map(p.livro.map((t) => [t.cat, t.nome])).entries()];
  const meses = [...new Set(p.livro.map((t) => t.mes))];
  const lista = p.livro.filter((t) => (!f.cat || t.cat === f.cat) && (!f.mes || t.mes === f.mes) && Math.abs(t.valor) >= f.min);
  const ent = lista.filter((t) => t.valor > 0).reduce((a, t) => a + t.valor, 0), sai = lista.filter((t) => t.valor < 0).reduce((a, t) => a + t.valor, 0);
  const max = 150;
  return `<div class="filtros">
      <select data-fin-f="cat" aria-label="Categoria"><option value="">Todas as categorias</option>${cats.map(([c, n]) => `<option value="${c}" ${f.cat === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <select data-fin-f="mes" aria-label="Mês"><option value="">Todos os meses</option>${meses.map((m) => `<option value="${m}" ${f.mes === m ? 'selected' : ''}>${mesCurto(m)}</option>`).join('')}</select>
      <select data-fin-f="min" aria-label="Valor mínimo">${[0, 10e3, 100e3, 1e6].map((x) => `<option value="${x}" ${f.min === x ? 'selected' : ''}>${x ? `≥ ${fM(x)}` : 'Qualquer valor'}</option>`).join('')}</select>
    </div>
    <div class="fin-tot"><div><span class="rot">Entradas</span><b class="num" style="color:var(--bom)">${fM(ent)}</b></div><div><span class="rot">Saídas</span><b class="num" style="color:var(--mau)">${fM(-sai)}</b></div><div><span class="rot">Líquido</span><b class="num" style="color:${cor(ent + sai)}">${sinal(ent + sai)}</b></div><div><span class="rot">Movimentos</span><b class="num">${lista.length}</b></div></div>
    <section class="c" style="padding:0"><div class="tab-wrap"><table class="tab-trans"><thead><tr><th>Data</th><th>Categoria</th><th class="so-l">Descrição</th><th class="r">Valor</th></tr></thead><tbody>
      ${lista.slice(0, max).map((t) => `<tr><td class="muted">${t.dia.slice(8)}/${t.dia.slice(5, 7)}</td><td>${esc(t.nome)}<div class="rot so-m">${esc(t.texto)}</div></td><td class="so-l muted">${esc(t.texto)}</td><td class="r num" style="font-size:16px;color:${cor(t.valor)}">${sinal(t.valor)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nenhum movimento com estes filtros.</td></tr>'}
    </tbody></table></div>${lista.length > max ? `<div class="rot" style="padding:10px 14px">A mostrar os ${max} mais recentes de ${lista.length}; os totais contam todos.</div>` : ''}</section>`;
}

function projeccoes(p: VistaFinancasP12, cen: number): string {
  const pr = p.projeccoes[String(cen)], base = cen ? p.projeccoes['0'] : null;
  const nomes = ['Vender o jogador mais valioso', 'Subir os bilhetes 10%', 'Falhar a Europa', 'Renegociar como o director aconselha'];
  return `<div class="filtros cenarios" role="group" aria-label="Cenários">${nomes.map((n, i) => `<button class="chip-cen ${cen & (1 << i) ? 'on' : ''}" data-fin-cen="${1 << i}" aria-pressed="${!!(cen & (1 << i))}">${n}</button>`).join('')}</div>
    <div class="grelha">
      <section class="c s12"><h2>Fluxo de caixa — próximos 12 meses</h2>${barrasFluxo(p.geral.caixa, pr.meses.map((m) => m.saldo), base ? base.meses.map((m) => m.saldo) : null, (p.mesHoje + 11) % 12)}
        ${pr.notas.length ? `<ul class="notas">${pr.notas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '<div class="rot">Com as datas reais: TV em Setembro, Dezembro, Março e Junho; patrocínios em Julho e Janeiro; bilhetes de época a 15 de Julho; salários e custos fixos no fim do mês. Uma barra vermelha não é, por si só, um problema: olha para o saldo.</div>'}</section>
      <section class="c s7"><h2>Mês a mês</h2><div class="tab-wrap"><table><thead><tr><th>Mês</th><th class="r so-l">Receitas</th><th class="r so-l">Despesas</th><th class="r">Prestações</th><th class="r">Saldo</th></tr></thead><tbody>
        ${pr.meses.map((m) => `<tr><td>${MES3[(p.mesHoje + m.mes - 1) % 12]}</td><td class="r so-l">${fM(m.receita)}</td><td class="r so-l">${fM(m.despesa)}</td><td class="r">${fM(m.prestacoes)}</td><td class="r"><b style="color:${m.saldo < 0 ? 'var(--mau)' : 'inherit'}">${fM(m.saldo)}</b></td></tr>`).join('')}</tbody></table></div></section>
      <section class="c s5"><h2>Próximas 3 épocas</h2>${pr.epocas.map((e) => `<div class="ep-proj"><b>Época +${e.epoca}</b><div class="linha-kv"><span class="muted">Receitas</span><span>${fM(e.receita)}</span></div><div class="linha-kv"><span class="muted">Despesas</span><span>${fM(e.despesa)}</span></div><div class="linha-kv"><span class="muted">Prestações da dívida</span><span>${fM(e.prestacoes)}</span></div><div class="linha-kv"><span class="muted">Caixa no fim</span><span style="color:${e.saldo < 0 ? 'var(--mau)' : 'var(--bom)'}"><b>${fM(e.saldo)}</b></span></div></div>`).join('')}
        <div class="rot">Conta com metade das vendas de jogadores e com os prémios europeus da última época. Sem compras novas. Receitas e despesas constantes.</div></section>
    </div>`;
}

/** Simulação local de uma liquidação (as mesmas fórmulas do motor). */
function simLiq(k: ContratoUi, l: NonNullable<UiFin['liq']>, caixa: number, saldo: number, doacaoMax: number) {
  const cap = l.modo === 'total' ? k.raw.capital : Math.min(k.raw.capital, Math.max(0, l.valor));
  const pen = penalizacaoLiquidacao(k.raw, cap), custo = cap + pen;
  const dep = { ...k.raw, garantias: [...k.raw.garantias] };
  amortizarContrato(dep, cap, l.modo === 'prazo' ? 'prazo' : 'prestacao');
  const poupa = Math.max(0, totalAPagar(k.raw) - totalAPagar(dep) - cap);
  const disp = l.fonte === 'caixa' ? Math.max(0, caixa) : l.fonte === 'doacao' ? Math.min(saldo, doacaoMax) : saldo;
  return { cap, pen, custo, poupa, falta: Math.max(0, custo - disp), disp, prest: dep.meses > 0 ? dep.prestacao : 0, meses: dep.meses };
}

function dividas(p: VistaFinancasP12, ui: UiFin): string {
  const d = p.dividas;
  const tabela = `<div class="tab-wrap"><table class="tab-div"><thead><tr><th>Credor</th><th class="r">Em falta</th><th class="r">Juro/mês</th><th class="r">Prestação</th><th class="r so-l">Meses</th><th class="r so-xl">Final</th><th class="r so-xl">Juros em falta</th><th></th></tr></thead><tbody>
    ${d.contratos.map((k) => `<tr class="${ui.reneg?.contrato === k.id || ui.liq?.contrato === k.id ? 'sel' : ''}"><td><b>${esc(k.nome)}</b><div class="rot">${k.garantias.length ? `garantia: ${k.garantias.map(esc).join(', ')}` : 'sem garantia'}${k.renegociacoes ? ` · ${k.renegociacoes}× renegociado` : ''}${k.emAtraso ? ` · <span style="color:var(--mau)">${k.emAtraso >= 2 ? `${k.emAtraso} meses em atraso: sanções` : 'em atraso: aviso'}</span>` : k.atrasos ? ` · <span style="color:var(--mau)">${k.atrasos} atraso(s)</span>` : ''}${k.modo === 'delegar' ? ' · delegado' : ''}</div></td>
      <td class="r" data-l="Em falta">${fM(k.capital)}</td><td class="r" data-l="Juro/mês">${pct(k.juro)}</td><td class="r" data-l="Prestação">${fM(k.prestacao)}</td><td class="r so-l">${k.meses}</td><td class="r so-xl">${k.final ? fM(k.final) : '—'}</td><td class="r so-xl">${fM(k.jurosFalta)}</td>
      <td class="r acoes-div">${k.pendente ? `<span class="chip info">${esc(k.pendente)}</span>` : k.origem === 'carteira' ? `<button class="btn" data-fin-prazo="${k.id}" data-cap="${k.capital}" data-juro="${k.juro}">Prazo / prestação</button>` : `<button class="btn" data-fin-reneg="${k.id}" ${k.bloqueio ? `disabled title="${esc(k.bloqueio)}"` : ''}>Renegociar</button>`}<button class="btn" data-fin-liq="${k.id}">Liquidar</button></td></tr>
      ${k.bloqueio && !k.pendente ? `<tr class="sub"><td colspan="8" class="rot">${esc(k.bloqueio)}</td></tr>` : ''}`).join('') || '<tr><td colspan="8" class="muted">Sem dívidas.</td></tr>'}
    </tbody></table></div>`;
  // Painel de renegociação.
  let painel = '';
  const kR = ui.reneg && d.contratos.find((k) => k.id === ui.reneg!.contrato);
  if (kR && ui.reneg) {
    const r = ui.reneg.reducao, formas = kR.formas[String(r)] ?? [];
    painel = `<section class="c s12 painel-fin"><h2>Renegociar: ${esc(kR.nome)}<button class="btn fechar-fin" data-fin-fechar="1">Fechar</button></h2>
      <div class="rot">Prestação actual ${fM(kR.prestacao)} durante ${kR.meses} meses a ${pct(kR.juro)} (total a pagar ${fM(kR.total)}). Escolhe quanto queres baixar a prestação e a forma.</div>
      <div class="seg" role="group" aria-label="Redução da prestação" style="margin:10px 0">${Object.keys(kR.formas).map((x) => `<button data-fin-red="${x}" class="${Number(x) === r ? 'on' : ''}">−${x}%</button>`).join('')}</div>
      <div class="formas">${formas.map((f, i) => `<div class="forma ${f.viavel ? '' : 'inviavel'}"><b>${esc(f.nome)}</b>
        <div class="linha-kv"><span class="muted">Prestação</span><span>${fM(f.prestacao)} <small style="color:var(--bom)">(−${fM(kR.prestacao - f.prestacao)})</small></span></div>
        <div class="linha-kv"><span class="muted">Prazo</span><span>${f.meses} meses</span></div>
        <div class="linha-kv"><span class="muted">Juro</span><span>${pct(f.juro)}</span></div>
        ${f.entrada ? `<div class="linha-kv"><span class="muted">Entrada</span><span>${fM(f.entrada)}</span></div>` : ''}
        ${f.final ? `<div class="linha-kv"><span class="muted">Pagamento final</span><span style="color:var(--aviso)">${fM(f.final)}</span></div>` : ''}
        <div class="linha-kv"><span class="muted">Total a pagar</span><span>${fM(f.total)} <small style="color:var(--mau)">(+${fM(f.total - kR.total)})</small></span></div>
        <div class="linha-kv"><span class="muted">Probabilidade</span><span>${f.prob ? `${f.prob[0]}–${f.prob[1]}%` : 'sem director, sem estimativa'}</span></div>
        ${f.nota ? `<div class="rot" style="color:var(--aviso)">${esc(f.nota)}</div>` : ''}
        <button class="btn prim" data-fin-enviar="${i}" ${f.viavel ? '' : 'disabled'} style="width:100%;margin-top:8px">Enviar proposta</button></div>`).join('') || '<div class="rot">Nenhuma forma possível com esta redução.</div>'}</div>
      <div class="rot" style="margin-top:8px">O credor responde em 3 a 21 dias. Uma recusa obriga a esperar 90 dias; um acordo, 12 meses.</div></section>`;
  }
  const kL = ui.liq && d.contratos.find((k) => k.id === ui.liq!.contrato);
  if (kL && ui.liq) {
    const l = ui.liq, w = d.carteira, s = simLiq(kL, l, p.geral.caixa, w?.saldo ?? 0, w?.doacaoMax ?? 0);
    const fontes: [typeof l.fonte, string][] = [['caixa', 'Caixa do clube'], ...(w && kL.origem !== 'carteira' ? [['emprestimo', 'Empréstimo teu ao clube'], ['doacao', 'Doação tua']] as [typeof l.fonte, string][] : [])];
    painel = `<section class="c s12 painel-fin"><h2>Liquidar: ${esc(kL.nome)}<button class="btn fechar-fin" data-fin-fechar="1">Fechar</button></h2>
      <div class="liq-grelha"><div>
        <div class="rot">Como</div><div class="seg" role="group" style="margin:4px 0 10px">${([['total', 'Total'], ['prestacao', 'Parcial: baixar a prestação'], ['prazo', 'Parcial: encurtar o prazo']] as const).map(([m, n]) => `<button data-fin-lmodo="${m}" class="${l.modo === m ? 'on' : ''}">${n}</button>`).join('')}</div>
        ${l.modo !== 'total' ? `<label class="rot">Capital a liquidar (até ${fM(kL.capital)})<input class="in-fin" type="number" min="0" max="${kL.capital}" step="50000" data-fin-lvalor value="${l.valor}"></label>` : ''}
        <div class="rot" style="margin-top:10px">Com</div><div class="seg" role="group" style="margin:4px 0 10px">${fontes.map(([f, n]) => `<button data-fin-lfonte="${f}" class="${l.fonte === f ? 'on' : ''}">${n}</button>`).join('')}</div>
        ${l.fonte === 'emprestimo' ? `<label class="rot">Juro do teu empréstimo (0 a ${pct(w!.juroMax)}/mês)<input class="in-fin" type="number" min="0" max="${100 * w!.juroMax}" step="0.05" data-fin-ljuro value="${(100 * l.juro).toFixed(2)}"></label>` : ''}
      </div><div>
        <div class="linha-kv"><span class="muted">Capital</span><span>${fM(s.cap)}</span></div>
        <div class="linha-kv"><span class="muted">Penalização${kL.credor === 'banco' ? ' do banco' : ''}</span><span>${s.pen ? fM(s.pen) : '—'}</span></div>
        <div class="linha-kv"><span class="muted">Custo</span><span><b>${fM(s.custo)}</b></span></div>
        <div class="linha-kv"><span class="muted">Juros poupados</span><span style="color:var(--bom)">${fM(s.poupa)}</span></div>
        ${s.prest ? `<div class="linha-kv"><span class="muted">Nova prestação</span><span>${fM(s.prest)} · ${s.meses} meses</span></div>` : '<div class="linha-kv"><span class="muted">Contrato</span><span>fica liquidado</span></div>'}
        <div class="linha-kv"><span class="muted">Disponível</span><span>${fM(s.disp)}</span></div>
        ${s.falta > 0.5 ? `<div class="aviso-falta">Saldo insuficiente: faltam ${fM(s.falta)}.</div>` : ''}
        ${kL.liquidar.conselho ? `<div class="rot" style="margin-top:8px"><b>Director:</b> ${esc(kL.liquidar.conselho)}</div>` : ''}
        <button class="btn prim" data-fin-liquidar="1" ${s.falta > 0.5 || s.cap <= 0 ? 'disabled' : ''} style="width:100%;margin-top:10px">Liquidar ${fM(s.custo)}</button>
      </div></div></section>`;
  }
  // Director: modo, mandato, conselho, aprovações e relatórios.
  const m = { ...d.mandato, objectivo: ui.mobj ?? d.mandato.objectivo };
  const dir = `<section class="c s5"><h2>Director Financeiro</h2>
    ${d.temDirector ? `<div class="seg" role="group" aria-label="Modo">${(['eu', 'delegar'] as const).map((x) => `<button data-fin-modo="${x}" class="${d.modo === x ? 'on' : ''}">${x === 'eu' ? 'Faço eu (conselho)' : 'Delegar'}</button>`).join('')}</div>
      ${d.modo === 'delegar' || ui.mandato ? `<div class="mandato"><div class="rot" style="margin:10px 0 6px">Mandato: o director nunca sai disto e pede aprovação no resto.</div>
        <div class="seg" role="group" aria-label="Objectivo">${(['caixa', 'total'] as const).map((o) => `<button data-fin-mobj="${o}" class="${m.objectivo === o ? 'on' : ''}">${o === 'caixa' ? 'Aliviar a caixa' : 'Pagar menos no total'}</button>`).join('')}</div>
        <div class="mand-campos"><label class="rot">Redução máx. (%)<input class="in-fin" type="number" min="5" max="40" step="5" data-fin-m="reducaoMax" value="${Math.round(100 * m.reducaoMax)}"></label>
        <label class="rot">Juro máx. (%/mês)<input class="in-fin" type="number" min="0" max="3" step="0.05" data-fin-m="juroMax" value="${(100 * m.juroMax).toFixed(2)}"></label>
        <label class="rot">Liquidar até (€)<input class="in-fin" type="number" min="0" step="100000" data-fin-m="liquidarMax" value="${m.liquidarMax}"></label></div>
        <label class="rot chk"><input type="checkbox" data-fin-mest ${m.garantiasProibidas.includes('estadio') ? 'checked' : ''}> Proibir o estádio como garantia</label>
        <button class="btn prim" data-fin-delegar="1" style="width:100%;margin-top:8px">${d.modo === 'delegar' ? 'Actualizar o mandato' : 'Delegar com este mandato'}</button></div>` : ''}
      ${d.conselho ? `<div class="conselho"><div class="rot" style="margin-top:12px"><b>Conselho:</b> ${esc(d.conselho.resumo)}</div>${d.conselho.recomendacoes.map((r) => `<div class="rec ${r.grave ? 'grave' : ''}"><b>${esc(r.texto)}</b><div class="rot">Probabilidade estimada ${r.prob[0]}–${r.prob[1]}%</div><ul>${r.riscos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}${d.conselho.liquidarPrimeiro.map((x) => `<div class="rot">Liquidar primeiro: ${esc(x)}</div>`).join('')}</div>` : ''}
      ${d.aprovacoes.map((a) => `<div class="aprov"><b>Pede aprovação</b><div class="rot">${esc(a.motivo)} · ${esc(a.texto)}</div><div class="aprov-b"><button class="btn prim" data-fin-aprovar="${a.id}">Aprovar</button><button class="btn" data-fin-recusar="${a.id}">Recusar</button></div></div>`).join('')}`
    : '<div class="rot">Sem Director Financeiro: não há conselho, estimativas nem delegação. Contrata um no Staff.</div>'}</section>`;
  const pedidos = d.pedidos.length ? `<section class="c s7"><h2>Propostas e respostas</h2>${d.pedidos.map((x) => `<div class="pedido"><div><b>${esc(x.nome)}</b> <span class="chip ${x.estado === 'aceite' ? 'bom' : x.estado === 'recusada' ? 'mau' : 'info'}">${esc(x.resposta)}</span>${x.origem !== 'utilizador' ? ' <span class="rot">(director)</span>' : ''}<div class="rot">${esc(x.texto)}</div></div>
      ${x.contra ? `<div class="contra"><div class="rot">Contraproposta: prestação ${fM(x.contra.prestacao)}, ${x.contra.meses} meses a ${pct(x.contra.juro)}${x.contra.entrada ? `, entrada ${fM(x.contra.entrada)}` : ''}${x.contra.final ? `, final ${fM(x.contra.final)}` : ''}</div><div class="aprov-b"><button class="btn prim" data-fin-contra="${x.id}" data-r="aceitar">Aceitar</button><button class="btn" data-fin-contra="${x.id}" data-r="recusar">Recusar</button></div></div>` : ''}</div>`).join('')}</section>` : '';
  const rel = d.relatorios.length ? `<section class="c s12"><h2>Relatórios do director</h2>${d.relatorios.map((r) => `<div class="relat"><span class="muted">${r.dia.slice(8)}/${r.dia.slice(5, 7)}</span><div><b>${esc(r.titulo)}</b><div class="rot">${esc(r.texto)}</div></div></div>`).join('')}</section>` : '';
  const w = d.carteira;
  const cart = w ? `<section class="c s12"><h2>Carteira pessoal do Presidente</h2><div class="cart-grelha">
      <div><div class="rot">Saldo</div><div class="num grande">${fM(w.saldo)}</div><div class="rot">Salário de Presidente: ${fM(w.salario)}/ano (máx. ${fM(w.salarioMax)})</div></div>
      <div class="cart-acoes"><label class="rot">Valor (€)<input class="in-fin" type="number" min="0" step="100000" data-fin-cval placeholder="ex.: 1000000"></label>
        <label class="rot">Empréstimo: prazo (meses)<input class="in-fin" type="number" min="1" max="${w.mesesMax}" step="1" data-fin-cmeses placeholder="${w.mesesOmissao}"></label>
        <label class="rot">ou prestação mensal (€)<input class="in-fin" type="number" min="0" step="10000" data-fin-cprest placeholder="opcional"></label>
        <label class="rot chk"><input type="checkbox" data-fin-corc> Somar ao orçamento de transferências</label>
        <div class="aprov-b"><button class="btn" data-fin-cart="emprestar">Emprestar ao clube (0%)</button><button class="btn" data-fin-cart="doar">Doar (até ${fM(w.doacaoMax)})</button><button class="btn" data-fin-cart="salario">Definir como salário anual</button></div>
        <div class="rot">Os teus empréstimos aparecem nas dívidas, mas não contam para a insolvência nem para o tamanho da dívida.</div></div>
      <div>${w.movimentos.map((x) => `<div class="linha-kv"><span class="muted">${x.dia.slice(8)}/${x.dia.slice(5, 7)} ${esc(x.texto)}</span><span style="color:${cor(x.valor)}">${sinal(x.valor)}</span></div>`).join('')}</div></div></section>` : '';
  return `<div class="grelha">
    <section class="c s4"><h2>Por credor</h2>${anel(d.porCredor, 'Dívida por credor')}</section>
    <section class="c s8"><h2>Resumo</h2><div class="fin-tot dv-tot">
      <div><span class="rot">Prestações por mês</span><b class="num">${fM(d.mensal)}</b></div>
      <div><span class="rot">Próximo vencimento</span><b class="num">${d.proximo ? `${d.proximo.data.slice(8)}/${d.proximo.data.slice(5, 7)}` : '—'}</b><small class="rot">${d.proximo ? fM(d.proximo.valor) : ''}</small></div>
      <div><span class="rot">Juros que faltam</span><b class="num">${fM(d.jurosFalta)}</b></div>
      <div><span class="rot">Pagamentos finais</span><b class="num">${fM(d.finais.reduce((a, x) => a + x.valor, 0))}</b><small class="rot">${d.finais.map((x) => `${esc(x.nome)} ${x.data.slice(0, 4)}`).join(' · ')}</small></div></div></section>
    <section class="c s12" style="padding:0"><h2 style="padding:16px 16px 0">Contratos</h2>${tabela}</section>
    ${painel}${dir}${pedidos}${rel}${cart}</div>`;
}

export function htmlFinancasP12(v: VistaFinancas, ui: UiFin, transfRasc: number | null): string {
  const p = v.p12;
  const corS = v.saude === 'Crise' ? 'mau' : v.saude === 'Apertada' ? 'aviso' : 'bom';
  const cab = `<div class="topo"><h1>Finanças</h1><span class="sub">Época ${esc(v.epoca)}</span><div class="direita"><span class="chip ${corS}"><span class="pt"></span>${v.saude}</span>${v.fairPlay !== null ? `<span class="chip ${v.fairPlay >= 100 ? 'mau' : v.fairPlay >= 85 ? 'aviso' : ''}"><span class="pt"></span>Fair play: ${v.fairPlay}% do limite</span>` : ''}</div></div>
    <div class="tabs-fin" role="tablist">${TABS_FIN.map((t) => `<button role="tab" aria-selected="${t === ui.tab}" data-fin-tab="${t}" class="${t === ui.tab ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const corpo = ui.tab === 'Balanço' ? receitasDespesas(p) : ui.tab === 'Receita' ? receitaAncora(p, !!ui.ancora) : ui.tab === 'Transacções' ? transaccoes(p, ui.filtro) : ui.tab === 'Projecções' ? projeccoes(p, ui.cen) : ui.tab === 'Dívidas' ? dividas(p, ui) : geral(v, p, transfRasc);
  return cab + corpo;
}
