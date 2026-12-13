import { fontePacotes, pastaRelatorio } from '../src/data/fonteNode.ts';
// Prompt 12, PARAGEM C: o mesmo caso negociado sem director e com directores de nível 4, 10 e 19 (1000 tentativas cada),
// um exemplo de conselho e um relatório de delegação. Uso: npx tsx scripts/dividas-director.ts → docs/relatorios/dividas_paragemC.md
import { writeFileSync } from 'node:fs';
import { LocalFileSource } from '../src/data/LocalFileSource.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Rng } from '../src/core/rng.ts';
import { novoContrato, totalAPagar } from '../src/economia/dividas.ts';
import { responder, termos, aceitacao, type Proposta } from '../src/economia/renegociacao.ts';
import { aconselhar, MANDATO_PADRAO } from '../src/economia/director.ts';
import type { MembroStaff } from '../src/staff/staff.ts';

const w = construirMundo(await carregarDados(fontePacotes()), { semente: 2026, modo: 'teste' });
const e = w.economia!, s = e.clubes, g = e.gestaoDividas;
const M = (x: number) => `${(x / 1e6).toFixed(2)} M€`;
const dia0 = Math.floor(Date.UTC(2026, 9, 1) / 864e5);
// Clube de receita ~30–45 M€ (a dívida do exemplo, 89,6 M€ ao banco, põe-no em crise).
const c = w.ligas.flatMap((l) => l.clubes).find((x) => s.receitaPrevista[x] > 30e6 && s.receitaPrevista[x] < 45e6)!;
function preparar(nivel: number | null) {
  const k = novoContrato(`d${c}-900`, 'banco', 89.6e6, 0.009, 108, dia0 - 400, 'gerado');
  e.dividas.porClube[c] = [k];
  e.dividas.sincronizar(s, c);
  s.caixa[c] = 3e6;
  g.pedidos = []; g.relatorios = []; g.aprovacoes = [];
  const ms = (e.staff.porClube[c] ??= []).filter((m) => m.cargo !== 'diretor_financeiro');
  if (nivel !== null) ms.push({ id: `df${nivel}`, nome: `Director ${nivel}`, cargo: 'diretor_financeiro', nivel, atributos: { negociacao: nivel, analise_financeira: nivel, contactos: nivel, prudencia: nivel }, contactosTipo: 'banca', salario: 0, contratoFim: dia0 + 999, clube: c, idade: 50, origem: 'manual' } as MembroStaff);
  e.staff.porClube[c] = ms;
  return k;
}
const L: string[] = ['# Director Financeiro — PARAGEM C', '', `Caso: ${w.clubes[c].nome}, caixa 3 M€ (receita prevista ${M(s.receitaPrevista[c])}), dívida ao banco de 89,6 M€ a 0,90 %/mês, 108 meses (prestação 1,30 M€) — clube em crise. 1000 tentativas por linha (sementes diferentes).`, ''];
L.push('## O mesmo pedido, com directores diferentes', '', '| Director | Pedido | Aceitação (%) | Aceites/1000 | Juro do acordo | Total a pagar | Resposta (dias) |', '|---|---|---|---|---|---|---|');
for (const nivel of [null, 4, 10, 19]) {
  for (const r of [0.15, 0.40]) {
    const k = preparar(nivel), ctx = g.contexto(c, dia0);
    const p: Proposta = { reducao: r, meses: 180, entrada: 0, garantias: [], carencia: 0 };
    const t = termos(k, p, ctx), a = aceitacao(k, p, t, ctx).valor;
    let ok = 0;
    for (let sd = 0; sd < 1000; sd++) if (responder(k, p, ctx, Rng.de(sd, 'pc', r)).tipo === 'aceita') ok++;
    const dias = [3, 4, 5].map((x) => g.propor(c, k.id, p, dia0 + x)).filter((x) => typeof x !== 'string').map((x: any) => x.respostaDia - x.enviado);
    g.pedidos = [];
    L.push(`| ${nivel === null ? 'sem director' : `nível ${nivel}`} | −${Math.round(100 * r)}% (180 meses, sem entrada) | ${a.toFixed(0)} | ${ok} | ${(100 * t.juro).toFixed(3)}% | ${M(t.total)} | ${dias[0] ?? '—'} |`);
  }
}
L.push('', 'Total a pagar sem renegociar: ' + M(totalAPagar(novoContrato('x', 'banco', 89.6e6, 0.009, 108, 0, 'gerado'))) + '.', '');
L.push('## Delegação repetida 1000 vezes (6 meses, mandato padrão)', '', '| Director | Acordos | Sem acordo | Aprovações pedidas | Dias até ao acordo | Prestação média | Juro médio | Total médio a pagar |', '|---|---|---|---|---|---|---|---|');
const semente0 = w.semente;
for (const nivel of [4, 10, 19]) {
  let ac = 0, rec = 0, apr = 0, P = 0, J = 0, T = 0, D = 0;
  for (let sd = 0; sd < 1000; sd++) {
    (w as unknown as { semente: number }).semente = 7000 + sd;
    const k = preparar(nivel);
    s.caixa[c] = -1e6;
    g.definirModo(c, 'delegar', MANDATO_PADRAO);
    for (let m = 0; m < 6; m++) { g.mensal(dia0 + 30 * m); for (let d = 7; d <= 28; d += 7) g.processar(dia0 + 30 * m + d); }
    g.definirModo(c, 'eu');
    if (k.renegociacoes) { ac++; D += k.ultimaReneg - dia0; P += k.prestacao; J += k.juro; T += totalAPagar(k); } else if (g.aprovacoes.length) apr++; else rec++;
  }
  L.push(`| ${nivel === null ? 'sem director' : `nível ${nivel}`} | ${ac / 10}% | ${rec / 10}% | ${apr / 10}% | ${ac ? (D / ac).toFixed(0) : '—'} | ${ac ? M(P / ac) : '—'} | ${ac ? (100 * J / ac).toFixed(3) + '%' : '—'} | ${ac ? M(T / ac) : '—'} |`);
}
(w as unknown as { semente: number }).semente = semente0;
L.push('', 'Sem director não há delegação (o modo "Delegar" exige um Director Financeiro).', '');
L.push('## Conselho (modo "Faço eu")', '');
for (const nivel of [4, 19]) {
  preparar(nivel);
  const a = aconselhar(e, c, dia0);
  L.push(`### Director de nível ${nivel}`, '', `- ${a.resumo}`);
  for (const r of a.recomendacoes) L.push(`- ${r.texto}. Probabilidade estimada: ${r.probabilidade[0].toFixed(0)}–${r.probabilidade[1].toFixed(0)}%.`, ...r.riscos.map((x) => `  - Risco: ${x}${r.grave ? '' : ''}`));
  if (a.liquidarPrimeiro.length) L.push(...a.liquidarPrimeiro.map((x) => `- Liquidar primeiro: ${x.motivo}`));
  L.push('');
}
L.push('## Delegação (modo "Delegar")', '', `Mandato: aliviar a caixa, redução até ${Math.round(100 * MANDATO_PADRAO.reducaoMax)}%, juro até ${(100 * MANDATO_PADRAO.juroMax).toFixed(2)}%/mês, sem entrada, sem pagamento final, estádio proibido como garantia.`, '');
for (const nivel of [4, 19]) {
  preparar(nivel);
  s.caixa[c] = -1e6; // os maus directores só actuam com a caixa negativa
  g.definirModo(c, 'delegar', MANDATO_PADRAO);
  for (let m = 0; m < 6; m++) { g.mensal(dia0 + 30 * m); for (let d = 7; d <= 28; d += 7) g.processar(dia0 + 30 * m + d); }
  g.definirModo(c, 'eu');
  L.push(`### Director de nível ${nivel} (6 meses)`, '', ...g.relatorios.filter((r) => r.clube === c).map((r) => `- ${new Date(r.dia * 864e5).toISOString().slice(0, 10)} — **${r.titulo}**: ${r.texto} (custo no total: ${M(r.custo)})`), ...g.aprovacoes.filter((a) => a.clube === c).map((a) => `- Aprovação pendente: ${a.motivo}`), '');
}
writeFileSync(pastaRelatorio(new URL('../docs/relatorios/dividas_paragemC.md', import.meta.url).pathname), L.join('\n') + '\n');
console.log(L.join('\n'));
