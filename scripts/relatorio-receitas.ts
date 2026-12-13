// Prompt 20, Bloco 8: relatório único (âncoras e calibração, TV por liga = pote, 3 épocas com prémios, fair play e
// inscrição com 10 clubes, itens [C] com defeito). Uso: npx tsx scripts/relatorio-receitas.ts [épocas] [semente]
//   → docs/relatorios/receitas_ligas_regras.md e docs/relatorios/receitas_calibracao.csv (fm27: em privado/).
import { writeFileSync } from 'node:fs';
import { fontePacotes, pastaRelatorio } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { LIGAS_ECONOMIA, calcularDistribuicao } from '../src/economia/ligasEconomia.ts';
import { PREMIOS_TACAS } from '../src/economia/premiosCompeticoes.ts';
import { squadCostClube } from '../src/club/financas.ts';
import { regrasDoPais, validarLista, validarListaEuropeia, REGRAS_INSCRICAO } from '../src/regras/inscricao.ts';
import { jogadorInscricao, plantelEuropeu } from '../src/regras/listaEuropeia.ts';
import { plantelLiga, foraDaListaLiga } from '../src/regras/listaLiga.ts';

const N = Number(process.argv[2] ?? 3), semente = Number(process.argv[3] ?? 2026);
const t0 = Date.now();
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const tMundo = Date.now() - t0;
const e = w.economia!, s = e.clubes;
const M = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')}`;
const pct = (x: number) => `${x >= 0 ? '+' : ''}${(100 * x).toFixed(1).replace('.', ',')}%`;
const L: string[] = [];
const out = (x = '') => L.push(x);
const nomeLiga = (c: number) => (w.liga[c] >= 0 ? w.ligas[w.liga[c]].regras.id : 'exterior');

// ---------------------------------------------------------------- 1. âncoras e calibração (arranque)
const ordemCoef = e.rankingCoeficiente();
const csv = ['ancora,pais,liga,clube_do_jogo,metodo,a_confirmar,motivo,ancora_eur,europa_esperada_eur,receita_prevista_eur,total_modelo_eur,desvio'];
const linhasAnc: string[] = [];
for (const lg of e.ligacoes) {
  const a = lg.ancora;
  if (lg.clube === null) { linhasAnc.push(`| ${a.clube_id} | ${a.liga} | — | ${lg.metodo} | ${lg.motivo} | ${M(a.receita_recorrente_eur)} | — | — |`); csv.push([a.clube_id, a.pais, a.liga, '', lg.metodo, '', `"${lg.motivo}"`, a.receita_recorrente_eur, '', '', '', ''].join(',')); continue; }
  const c = lg.clube;
  const eu = a.receita_recorrente_eur - (e.alvoReceita.get(c) ?? a.receita_recorrente_eur);
  const total = s.receitaPrevista[c] + eu;
  const d = total / a.receita_recorrente_eur - 1;
  linhasAnc.push(`| ${a.clube_id} | ${a.liga} | ${w.clubes[c].nome} | ${lg.metodo}${lg.aConfirmar ? ' (a confirmar)' : ''} | ${lg.motivo} | ${M(a.receita_recorrente_eur)} | ${M(total)} | ${pct(d)} |`);
  csv.push([a.clube_id, a.pais, a.liga, `"${w.clubes[c].nome}"`, lg.metodo, lg.aConfirmar ? 'sim' : 'não', `"${lg.motivo}"`, a.receita_recorrente_eur, Math.round(eu), Math.round(s.receitaPrevista[c]), Math.round(total), d.toFixed(4)].join(','));
}
writeFileSync(pastaRelatorio(new URL('../docs/relatorios/receitas_calibracao.csv', import.meta.url).pathname), csv.join('\n') + '\n');

// ---------------------------------------------------------------- 2. simulação
const sim = new Simulador(w);
const recorrente = (b: { receitas: Record<string, number> }) => ['tv', 'bilheteira', 'comercial', 'premios', 'outras'].reduce((x, k) => x + (b.receitas[k] ?? 0), 0);
const epocas: { ano: number; ucl: number; uclEuropa: number; uclTotal: number; tv: string[]; ancoras: Map<number, number> }[] = [];
const somaTV: string[] = [];
let semanas = 0, tSem = 0, maxSem = 0;
sim.aoFechar = (t, reg) => {
  if (t.grupo !== 'ago_mai') return;
  const ucl = reg.continentais.UCL?.vencedor ?? -1;
  const anc = new Map<number, number>();
  for (const lg of e.ligacoes) if (lg.clube !== null) { const b = s.balancos[lg.clube].at(-1); if (b) anc.set(lg.clube, recorrente(b)); }
  // TV: soma da distribuição com a tabela final = pote (todas as ligas fechadas nesta época).
  const tv: string[] = [];
  for (const [id, tab] of Object.entries(reg.tabelas)) {
    const cfg = LIGAS_ECONOMIA[id];
    if (!cfg) continue;
    const pote = e.tvTotal(w.ligaPorId(id).regras);
    const soma = calcularDistribuicao(cfg, e.entradasTV(tab.map((l) => l.clube), tab), pote).total.reduce((a, b) => a + b, 0);
    if (pote > 0) tv.push(`${id} ${M(pote)}/${M(soma)} (${pct(soma / pote - 1)})`);
  }
  const b = ucl >= 0 ? s.balancos[ucl].at(-1) : undefined;
  epocas.push({ ano: t.ano, ucl, uclEuropa: e.europaUltima.get(ucl) ?? 0, uclTotal: b ? recorrente(b) : 0, tv, ancoras: anc });
};
while (epocas.length < N) {
  const a = Date.now();
  sim.simularSemana();
  const d = Date.now() - a;
  semanas++; tSem += d; maxSem = Math.max(maxSem, d);
}

// ---------------------------------------------------------------- 3. relatório
out('# Prompt 20 — receitas, economia das ligas, prémios, inscrição e fair play');
out();
out(`Modo: ${process.env.FUTCEO_FONTE ?? 'defeito'} · semente ${semente} · ${N} épocas · mundo construído em ${(tMundo / 1000).toFixed(1)} s · semana média ${(tSem / semanas).toFixed(0)} ms (máx. ${maxSem} ms, inclui janelas).`);
out();
out('## 1. Âncoras de receita (Bloco 1.2 e anexo dos nomes)');
out();
out(`Ligadas por nome: ${e.ligacoes.filter((x) => x.metodo === 'nome').length} · por reputação (a confirmar): ${e.ligacoes.filter((x) => x.metodo === 'reputacao').length} · sem ligação (Bloco 1.4): ${e.ligacoes.filter((x) => x.metodo === 'nenhum').length}. "Modelo" = receita recorrente prevista no arranque + receita europeia esperada (escalão do coeficiente).`);
out();
out('| Âncora | Liga | Clube do jogo | Método | Motivo | Âncora (M€) | Modelo (M€) | Desvio |');
out('|---|---|---|---|---|---:|---:|---:|');
linhasAnc.forEach((x) => out(x));
out();
out('Receita recorrente realizada (TV + bilheteira + comercial + prémios + outras; sem transferências) das âncoras ligadas, por época (M€):');
out();
out(`| Âncora | Clube | ${epocas.map((x) => `${x.ano}/${String(x.ano + 1).slice(2)}`).join(' | ')} | Média | Âncora | Desvio da média |`);
out(`|---|---|${epocas.map(() => '---:').join('|')}|---:|---:|---:|`);
for (const lg of e.ligacoes) if (lg.clube !== null) {
  const v = epocas.map((x) => x.ancoras.get(lg.clube!) ?? 0), med = v.reduce((a, b) => a + b, 0) / v.length;
  out(`| ${lg.ancora.clube_id} | ${w.clubes[lg.clube].nome} | ${v.map(M).join(' | ')} | ${M(med)} | ${M(lg.ancora.receita_recorrente_eur)} | ${pct(med / lg.ancora.receita_recorrente_eur - 1)} |`);
}
out();
out('A receita realizada inclui os resultados desportivos da simulação (prémios europeus, título, renegociações de TV e o crescimento de 4%/ano do comercial nas renovações): o desvio de uma época isolada pode passar os 10%.');
out();
out('## 2. Receita média por liga no arranque (Bloco 1.4) e massa salarial');
out();
out('| Liga | Clubes | Pote TV (M€) | Receita média alvo (M€) | Receita média prevista (M€) | Maior | Menor | Massa/receita |');
out('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const Lg of w.ligas) {
  const r = Lg.clubes.map((c) => s.receitaPrevista[c]);
  const cfg = LIGAS_ECONOMIA[Lg.regras.id];
  out(`| ${Lg.regras.id} | ${Lg.clubes.length} | ${M(e.tvTotal(Lg.regras))} | ${cfg ? M(cfg.receita_media_eur) : '—'} | ${M(r.reduce((a, b) => a + b, 0) / r.length)} | ${M(Math.max(...r))} | ${M(Math.min(...r))} | ${Math.round(100 * Lg.clubes.reduce((a, c) => a + s.folha[c], 0) / r.reduce((a, b) => a + b, 0))}% |`);
}
out();
out(`Nenhum clube com receita 0: ${w.ligas.every((Lg) => Lg.clubes.every((c) => s.receitaPrevista[c] > 0)) ? 'sim' : 'NÃO'}.`);
out();
out('## 3. TV por liga: soma da distribuição = pote (tabela final de cada época)');
out();
out('Pote = contrato em vigor depois do fecho da época (as renegociações do fim de cada ciclo já aparecem).');
out();
for (const x of epocas) { out(`**${x.ano}/${String(x.ano + 1).slice(2)}:** ${x.tv.join(' · ')}`); out(); }
out('## 4. Prémios: campeão da Champions');
out();
out('| Época | Campeão | Prémios europeus (M€) | Receita recorrente total (M€) |');
out('|---|---|---:|---:|');
for (const x of epocas) out(`| ${x.ano}/${String(x.ano + 1).slice(2)} | ${x.ucl >= 0 ? `${w.clubes[x.ucl].nome} (${nomeLiga(x.ucl)})` : '—'} | ${M(x.uclEuropa)} | ${M(x.uclTotal)} |`);
out();
out('## 5. Contratos de TV, pára-quedas e salários ao mudar de divisão');
out();
const evTV = e.eventos.filter((x) => x.tipo === 'tv');
out(`Renegociações (${evTV.length}):`);
out();
for (const x of evTV) out(`- ${x.texto}`);
out();
const pq = w.ligas.flatMap((Lg) => Lg.clubes.filter((c) => s.paraquedasAnos[c] > 0).map((c) => `${w.clubes[c].nome} (${Lg.regras.id}): ${M(s.paraquedas[c])} M€ este ano, ${s.paraquedasAnos[c]} ano(s)${e.paraquedasFila.get(c)?.length ? `, depois ${e.paraquedasFila.get(c)!.map(M).join(' / ')}` : ''}`));
out(`Pára-quedas em curso no fim (${pq.length}):`);
out();
for (const x of pq) out(`- ${x}`);
out();
const aj = e.eventos.filter((x) => x.tipo === 'aviso' && x.texto.includes('de divisão: salários'));
out(`Ajustes salariais por subida/descida: ${aj.length} (ex.: ${aj.slice(0, 4).map((x) => `${w.clubes[x.clube].nome}: ${x.texto}`).join('; ')}).`);
out();
out('## 6. Fair play (80%) e inscrição: 10 clubes de teste');
out();
const dia = sim.segunda;
const teste = [...new Set(['ENG1', 'ESP1', 'GER1', 'ITA1', 'FRA1', 'POR1', 'TUR1', 'BRA1', 'KSA1', 'JPN1'].map((id) => [...w.ligaPorId(id).clubes].sort((a, b) => w.reputacao[b] - w.reputacao[a])[0]))];
out('| Clube | Liga | Custo do plantel / receita | Limite | Infracções | Sanções activas | Lista da liga (plantel → inscritos) | Lista europeia |');
out('|---|---|---:|---:|---:|---|---|---|');
for (const c of teste) {
  const b = s.balancos[c].at(-1)!;
  const x = squadCostClube(e, c, b, dia);
  const R = regrasDoPais(w.clubes[c].pais);
  const pl = w.plantel[c].filter((j) => w.jogadores!.clube[j] === c);
  const insc = plantelLiga(w, c, dia).map((j) => jogadorInscricao(w, j, c, dia));
  const fora = foraDaListaLiga(w, c, dia, pl).length;
  const sub21 = R.isencao_sub21 ? insc.filter((j) => j.idade < 21).length : 0;
  const avL = validarLista(insc, R, w.epoca);
  const av = [`${pl.length} → ${insc.length - sub21}${sub21 ? ` + ${sub21} sub-21` : ''}${fora ? `, ${fora} não inscritos` : ''}`, ...avL];
  const le = plantelEuropeu(w, c, w.epoca, dia).map((j) => jogadorInscricao(w, j, c, dia));
  const ave = validarListaEuropeia(le, e.listaUEFA.get(c) ?? REGRAS_INSCRICAO.europa.max_lista);
  const sanc = [e.listaUEFA.get(c) ? `lista UEFA ${e.listaUEFA.get(c)}` : '', e.restricaoMercado.has(c) ? 'restrição de mercado' : ''].filter(Boolean).join(', ') || '—';
  out(`| ${w.clubes[c].nome} | ${nomeLiga(c)} | ${Math.round(100 * x.ratio)}% | ${Math.round(100 * e.limiteFairPlay(c))}% | ${(e.infraccoesFFP.get(c) ?? []).length} | ${sanc} | ${av.join('; ')}${avL.length ? '' : ' · válida'} | ${le.length} (${le.filter((j) => j.formadoLocal).length} formados, ${le.filter((j) => j.formadoClube).length} do clube) ${ave.join('; ') || 'válida'} |`);
}
{
  const todos = w.ligas.flatMap((Lg) => Lg.clubes);
  const comFora = todos.filter((c) => foraDaListaLiga(w, c, dia).length > 0);
  const invalidas = todos.filter((c) => validarLista(plantelLiga(w, c, dia).map((j) => jogadorInscricao(w, j, c, dia)), regrasDoPais(w.clubes[c].pais), w.epoca).length > 0);
  out();
  out(`Listas da liga no mundo: ${todos.length} clubes; com jogadores não inscritos: ${comFora.length} (${comFora.reduce((a, c) => a + foraDaListaLiga(w, c, dia).length, 0)} jogadores); listas inscritas com avisos: ${invalidas.length}.`);
}
const inf = [...e.infraccoesFFP.values()].reduce((a, x) => a + x.length, 0);
out();
out(`Infracções do fair play/solvência no mundo em ${N} épocas: ${inf} (clubes: ${e.infraccoesFFP.size}); eventos de fair play: ${e.eventos.filter((x) => x.tipo === 'fair_play').length}; de solvência: ${e.eventos.filter((x) => x.tipo === 'solvencia').length}.`);
out();
out('## 7. Itens [C] que ficaram com o defeito');
out();
for (const [id, cfg] of Object.entries(LIGAS_ECONOMIA)) if (cfg.confianca.includes('C')) out(`- Liga ${id}: pote ${M(cfg.pote_tv_eur)} M€ (${cfg.fonte}) [${cfg.confianca}]`);
for (const [p, r] of Object.entries(REGRAS_INSCRICAO.ligas)) if ((r.confianca ?? '').includes('C')) out(`- Inscrição ${p}: ${r.nota_fonte} [${r.confianca}]`);
out(`- Inscrição: todos os países sem regra própria usam o defeito (${REGRAS_INSCRICAO.defeito.nota_fonte}).`);
out(`- Taças sem tabela própria (método de escala, "estimado"): todas menos ${Object.keys(PREMIOS_TACAS.tacas).join(', ')}.`);
out('- França: pára-quedas min(25% da quota, 15 M€) em 2 épocas [B/C]; AFR1 e Argentina: potes [C]; Coreia: TV de 2022 [A/C].');
writeFileSync(pastaRelatorio(new URL('../docs/relatorios/receitas_ligas_regras.md', import.meta.url).pathname), L.join('\n') + '\n');
console.log(L.join('\n'));
