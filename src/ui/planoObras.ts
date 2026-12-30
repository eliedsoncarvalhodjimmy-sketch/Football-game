// Prompt 35, secção 4: obras em curso (progresso, fim, risco e cancelar) e plano com várias obras de uma vez.
import type { VistaInfra } from '../jogo/vistasA4.ts';
import { grupoItem, itemDeId, saldoCom, type ItemObra, type OpcaoObra } from '../economia/obras35.ts';
import { esc, fM } from './ecras.ts';

export const UI_OBRAS = { sel: [] as string[], lugares: {} as Record<string, number> };
const prazo = (s: number) => (s < 9 ? `${s} semanas` : `${Math.round((s * 7) / 30)} meses`);

/** A opção com os lugares escolhidos (o custo do estádio é linear nos lugares). */
function comLugares(o: OpcaoObra): OpcaoObra {
  const l = UI_OBRAS.lugares[o.id];
  if (!l || !o.lugares || !o.porLugar) return o;
  const custo = o.custo + (l - o.lugares) * o.porLugar, f = custo / o.custo;
  return { ...o, lugares: l, custo, mensal: o.mensal * f, entrada: o.entrada * f };
}
export const escolhidas = (v: VistaInfra) => UI_OBRAS.sel.map((id) => v.obras.opcoes.find((o) => o.id === id)).filter((o): o is OpcaoObra => !!o && !o.bloqueio).map(comLugares);
export const itensPlano = (v: VistaInfra): ItemObra[] => escolhidas(v).map((o) => itemDeId(o.id, UI_OBRAS.lugares[o.id]));

/** Marca ou desmarca uma opção (uma por bloco; um projecto do estádio). */
export function alternarObra(id: string) {
  const tem = UI_OBRAS.sel.includes(id);
  UI_OBRAS.sel = UI_OBRAS.sel.filter((x) => grupoItem(x) !== grupoItem(id));
  if (!tem) UI_OBRAS.sel.push(id);
}

/** Botão de escolha de uma opção, para os cartões dos blocos, do scouting e do estádio. */
export function botaoObra(v: VistaInfra, id: string, rot?: string): string {
  const o0 = v.obras.opcoes.find((x) => x.id === id);
  if (!o0) return '';
  const o = comLugares(o0), on = UI_OBRAS.sel.includes(id);
  return `<button class="btn ob-op${on ? ' on' : ''}" data-ob-sel="${id}" aria-pressed="${on}" ${o.bloqueio ? 'disabled' : ''}><b>${on ? '✓ ' : ''}${esc(rot ?? o.modo)}</b><small>${o.bloqueio ? esc(o.bloqueio) : `${fM(o.custo)} · ${prazo(o.semanas)}`}</small></button>`;
}

export function resumoPlano(v: VistaInfra) {
  const l = escolhidas(v), custo = l.reduce((a, o) => a + o.custo, 0), mensal = l.filter((o) => !o.espera).reduce((a, o) => a + o.mensal, 0), saldo = saldoCom(v.obras.saldo, l);
  const min = Math.min(v.caixa, ...saldo), mes = saldo.indexOf(Math.min(...saldo)) + 1;
  return { l, custo, mensal, saldo, min, mes, negativo: min < 0, entrada: l.reduce((a, o) => a + o.entrada, 0) };
}

export function htmlObras(v: VistaInfra): string {
  const cur = v.obras.emCurso, r = resumoPlano(v);
  const curso = `<section class="c s6"><h2>Obras em curso${cur.length ? ` <span class="chip info">${cur.length}</span>` : ''}</h2>${cur.length ? cur.map((o) => `<div class="ob-cur">
      <div class="ob-tit"><b>${esc(o.nome)}</b><span class="muted">${esc(o.modo)}${o.fase === 'planeamento' ? ' · em planeamento' : ''}</span><b class="num">${o.pct}%</b></div>
      <div class="barra" role="progressbar" aria-valuenow="${o.pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${o.pct}%"></i></div>
      <div class="ob-det"><span>Fim: ${esc(o.fimTxt)}</span><span>${fM(o.mensal)}/mês</span><span>Pago ${fM(o.pago)} de ${fM(o.custo)}</span><span>${esc(o.risco)}</span></div>
      <button class="btn mini" data-ob-canc="${o.alvo}:${o.bloco}" data-nome="${esc(o.nome)}" data-ind="${Math.round(o.indemnizacao)}" data-dev="${Math.round(o.devolver)}" data-pago="${Math.round(o.pago)}">Cancelar</button></div>`).join('') : '<div class="rot">Nenhuma obra em curso. Escolhe nos cartões abaixo o que queres fazer: podes marcar várias.</div>'}</section>`;
  const linhas = r.l.map((o) => `<div class="ob-lin"><span><b>${esc(o.nome)}</b> <span class="muted">${esc(o.modo.toLowerCase())}${o.lugares && o.id !== 'e3' ? ` · ${o.lugares.toLocaleString('pt-PT')} lugares` : ''}</span></span><span class="num">${fM(o.custo)}</span><span class="muted">${fM(o.mensal)}/mês${o.espera ? ` a partir do ${o.espera + 1}.º mês` : ''} · ${prazo(o.semanas)}</span><button class="btn mini" data-ob-sel="${o.id}" aria-label="Tirar ${esc(o.nome)}">×</button></div>`).join('');
  const plano = `<section class="c s6" id="ob-plano"><h2>Plano de obras</h2>${r.l.length ? `${linhas}
      <div class="ob-tot"><div><span class="rot">Custo total</span><b class="num">${fM(r.custo)}</b></div><div><span class="rot">Já no 1.º mês</span><b class="num">${fM(r.mensal)}/mês</b></div><div><span class="rot">Saldo daqui a 12 meses</span><b class="num">${fM(r.saldo[r.saldo.length - 1] ?? v.caixa)}</b></div><div><span class="rot">Saldo mais baixo</span><b class="num" style="color:${r.negativo ? 'var(--mau)' : 'inherit'}">${fM(r.min)}</b></div></div>
      ${r.negativo ? `<div class="ob-aviso">A caixa fica negativa ${r.mes > 0 ? `daqui a ${r.mes} ${r.mes === 1 ? 'mês' : 'meses'}` : 'já'}. Podes avançar, mas vais precisar de dinheiro.</div>` : ''}
      ${r.entrada > v.caixa ? '<div class="ob-aviso">A caixa não chega para a primeira parcela de todas: as últimas ficam de fora.</div>' : ''}
      <button class="btn prim" style="width:100%;min-height:44px" data-ob-ok="1">Começar ${r.l.length === 1 ? 'a obra' : `as ${r.l.length} obras`}</button>
      ${r.l.some((o) => o.id[0] === 'e') ? '<div class="rot" style="margin-top:6px">No estádio, o saldo não conta com o dinheiro do banco, do dono ou de apoios.</div>' : ''}` : '<div class="rot">Marca uma ou mais obras nos cartões abaixo. Aqui vês o custo total, as parcelas, o prazo de cada uma e o saldo previsto antes de confirmares.</div>'}</section>`;
  return `<div class="grelha ob-topo">${curso}${plano}</div>`;
}
