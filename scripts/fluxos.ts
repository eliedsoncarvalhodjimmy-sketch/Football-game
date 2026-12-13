// Prompt 18, Bloco 3 (PARAGEM D): matriz de fluxos de transferências origem → destino por região e faixa etária,
// metas propostas, casos de jovens de fora da Europa, efeito da Champions na atractividade e benchmark.
// Uso: npx tsx scripts/fluxos.ts [épocas] [semente] [ficheiro] → docs/relatorios/prompt18_blocoD_fluxos.md
import { writeFileSync } from 'node:fs';
import { fontePacotes, pastaRelatorio } from '../src/data/fonteNode.ts';
import { carregarDados } from '../src/data/load.ts';
import { construirMundo } from '../src/engine/world.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { DATA_SOURCE } from '../src/config/fm27.ts';
import { CONFEDERACAO_PAIS } from '../src/config/paises.ts';
import { DECISAO } from '../src/config/decisaoJogador.ts';
import { ATRACTIVIDADE } from '../src/config/atractividade.ts';
import { IDADE_DECISAO } from '../src/config/scouting.ts';
import { REGIOES, regiaoClube, type Regiao } from '../src/mercado/atractividade.ts';

const N = Number(process.argv[2] ?? 3);
const semente = Number(process.argv[3] ?? 2026);
const w = construirMundo(await carregarDados(fontePacotes()), { semente, modo: 'teste' });
const sim = new Simulador(w), m = w.mercado!, st = w.jogadores!;
const ms: number[] = [];
const FAIXAS = ['≤ 21', '22–27', '28–31', '≥ 32'] as const;
const faixa = (i: number) => (i <= 21 ? 0 : i <= 27 ? 1 : i <= 31 ? 2 : 3);
type Mov = { j: number; de: number; para: number; rd: Regiao; rp: Regiao; idade: number; fee: number; ovr: number; pot: number; tipo: string; ucl: boolean; epoca: number; pacote: string };
const movs: Mov[] = [];
const europeu = (r: Regiao) => r === 'topo5' || r === 'trampolim' || r === 'europa';
let r0 = 0, ep = 0;
// Efeito da Europa: em cada Outubro, os 5 melhores de cada clube que pediram para sair, por grupo (perdeu, manteve a Champions, ganhou).
const efeito = { perdeu: [0, 0], manteve: [0, 0], ganhou: [0, 0], sem: [0, 0] } as Record<string, [number, number]>;
const exemplos: string[] = [];
let ultOut = -1;
const grupos = [...sim.temporadas.keys()];
while (grupos.some((g) => sim.historico.filter((r) => r.grupo === g).length < N)) {
  const t = performance.now(); sim.simularSemana(); ms.push(performance.now() - t);
  ep = Math.min(...grupos.map((g) => sim.historico.filter((r) => r.grupo === g).length));
  for (; r0 < m.registo.length; r0++) {
    const r = m.registo[r0];
    if (r.tipo === 'emprestimo' || r.de < 0 || r.para < 0) continue;
    const j = r.jogador;
    movs.push({ j, de: r.de, para: r.para, rd: regiaoClube(w, r.de), rp: regiaoClube(w, r.para), idade: r.idade, fee: r.fee, ovr: r.ovr, pot: st.pot[j], tipo: r.tipo, ucl: m.atractividade.europa[r.para] >= 0.6, epoca: ep, pacote: w.liga[r.para] >= 0 ? w.ligas[w.liga[r.para]].pacote : '' });
  }
  const dt = new Date(sim.segunda * 864e5);
  if (dt.getUTCMonth() === 9 && ultOut !== dt.getUTCFullYear()) {
    ultOut = dt.getUTCFullYear();
    const at = m.atractividade;
    for (let c = 0; c < w.clubes.length; c++) {
      if (w.liga[c] < 0 || w.ligas[w.liga[c]].regras.nivel !== 1) continue;
      const a = at.abril[c], b = at.europa[c];
      const g = a - b >= 0.4 ? 'perdeu' : b - a >= 0.4 ? 'ganhou' : a >= 0.8 && b >= 0.8 ? 'manteve' : 'sem';
      const top = m.plantel(c).sort((x, y) => st.ovrNat(y) - st.ovrNat(x)).slice(0, 5);
      efeito[g][0] += top.length; efeito[g][1] += top.filter((x) => m.contratos.listado[x] === 2).length;
      if ((g === 'perdeu' || g === 'ganhou') && exemplos.filter((x) => x.includes(`(${g}`)).length < 3) exemplos.push(`${w.clubes[c].nome} (${g} a Europa: peso ${a.toFixed(2)} → ${b.toFixed(2)})`);
    }
  }
}

const L: string[] = [];
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
L.push(`# Prompt 18 — PARAGEM D: fluxos de transferências (${N} épocas, semente ${semente}, modo ${DATA_SOURCE})`, '');
L.push(`${movs.length} transferências e livres entre clubes (sem empréstimos).`, '');
L.push('## 1. Matriz origem → destino (todas as idades, % da linha)', '');
L.push(`| Origem \\ destino | n | ${REGIOES.join(' | ')} |`, `|---|---|${REGIOES.map(() => '---').join('|')}|`);
for (const a of REGIOES) {
  const linha = movs.filter((x) => x.rd === a);
  if (!linha.length) continue;
  L.push(`| ${a} | ${linha.length} | ${REGIOES.map((b) => pct(linha.filter((x) => x.rp === b).length, linha.length)).join(' | ')} |`);
}
L.push('', '## 2. Por faixa etária: saídas de fora da Europa (% para a Europa)', '');
L.push(`| Origem | ${FAIXAS.join(' | ')} |`, `|---|${FAIXAS.map(() => '---').join('|')}|`);
for (const a of REGIOES.filter((r) => !europeu(r))) {
  const sai = movs.filter((x) => x.rd === a && x.rp !== a);
  if (!sai.length) continue;
  L.push(`| ${a} | ${FAIXAS.map((_, f) => { const s = sai.filter((x) => faixa(x.idade) === f); return s.length ? `${pct(s.filter((x) => europeu(x.rp)).length, s.length)}% (${s.length})` : '—'; }).join(' | ')} |`);
}

L.push('', '## 3. Indicadores (metas fixadas na Paragem D)', '');
const sulJ = movs.filter((x) => x.rd === 'sul_america' && x.rp !== 'sul_america' && x.idade <= 23);
const inter = movs.filter((x) => europeu(x.rd) !== europeu(x.rp) || (!europeu(x.rd) && x.rd !== x.rp));
L.push(`- Jovens (≤ 23) que saem da América do Sul para outra região: **${pct(sulJ.filter((x) => europeu(x.rp)).length, sulJ.length)}%** vão para a Europa (${sulJ.length} saídas).`);
{ const jp = movs.filter((x) => !europeu(x.rd) && x.rd !== x.rp && x.idade <= 23 && x.pot >= ATRACTIVIDADE.relevante_pot);
  L.push(`- Jovens de potencial (≤ 23, pot ≥ ${ATRACTIVIDADE.relevante_pot}) de fora da Europa que mudam de região: **${pct(jp.filter((x) => europeu(x.rp)).length, jp.length)}%** vão para a Europa (${jp.length}).`); }
L.push(`- Transferências intercontinentais com destino europeu: **${pct(inter.filter((x) => europeu(x.rp)).length, inter.length)}%** (${inter.length}).`);
const altos = movs.filter((x) => x.idade <= 21 && x.pot >= 80 && x.fee >= 5e6);
L.push(`- Jovens de potencial alto (≤ 21, pot ≥ 80, ≥ 5 M€) para clubes com Champions (apurados ou prováveis; ou equivalente continental): **${pct(altos.filter((x) => x.ucl).length, altos.length)}%** (${altos.length}).`);
const sulEu = movs.filter((x) => x.rd === 'sul_america' && europeu(x.rp));
L.push(`- Sul-americanos que entram na Europa por um trampolim (Portugal, Países Baixos, Bélgica, Escócia): **${pct(sulEu.filter((x) => x.rp === 'trampolim').length, sulEu.length)}%** (${sulEu.length}); trampolim → topo 5: ${movs.filter((x) => x.rd === 'trampolim' && x.rp === 'topo5').length}.`);
const sai = movs.filter((x) => europeu(x.rd) && !europeu(x.rp));
const vet = sai.filter((x) => x.idade >= 31);
const cont = (xs: Mov[]) => REGIOES.filter((r) => xs.some((x) => x.rp === r)).map((r) => `${r} ${xs.filter((x) => x.rp === r).length}`).join(', ');
L.push(`- Veteranos (≥ 31) que saem da Europa: ${vet.length}; destinos: ${cont(vet)}.`);
L.push(`- Estrelas (OVR ≥ 84, ≤ 29) que saem da Europa: ${sai.filter((x) => x.ovr >= 84 && x.idade <= 29).length}.`);
const pl = movs.filter((x) => x.pacote === 'eng' && x.rd !== 'outra');
L.push(`- Premier League compra de: ${REGIOES.filter((r) => pl.some((x) => x.rd === r)).map((r) => `${r} ${pl.filter((x) => x.rd === r).length}`).join(', ')}.`);
{ const casa = sai.filter((x) => CONFEDERACAO_PAIS[st.paises[st.pais[x.j]]] !== 'UEFA');
  L.push(`- Saídas da Europa: ${sai.length}; por tipo: ${[...new Set(sai.map((x) => x.tipo))].map((t) => `${t} ${sai.filter((x) => x.tipo === t).length}`).join(', ')}; por idade: ${FAIXAS.map((f, i) => `${f} ${sai.filter((x) => faixa(x.idade) === i).length}`).join(', ')}; não europeus (regressos): ${casa.length}; com verba: ${sai.filter((x) => x.fee > 0).length}.`);
  const rel = sai.filter((x) => x.ovr >= ATRACTIVIDADE.relevante_ovr);
  L.push(`- Dos relevantes (OVR ≥ ${ATRACTIVIDADE.relevante_ovr}): ${rel.length}; por idade: ${FAIXAS.map((f, i) => `${f} ${rel.filter((x) => faixa(x.idade) === i).length}`).join(', ')}. Os restantes são jogadores de carreira de ligas menores que saem por salário.`); }

L.push('', '## 4. Efeito da Champions na atractividade', '');
L.push('| Jogador-tipo | Champions vs sem Europa | Liga Europa vs sem | Conference vs sem | salário equivalente à Champions |', '|---|---|---|---|---|');
const at = m.atractividade, C = ATRACTIVIDADE.competicao;
for (const [idade, amb] of [[19, 14], [24, 12], [27, 10], [31, 10], [33, 8]]) {
  const v = (peso: number) => DECISAO.prestigio * ATRACTIVIDADE.peso_europa * at.factorEuropa(idade, amb) * peso;
  const fSal = Math.max(0.5, 1 + IDADE_DECISAO.salario_por_ano * (idade - IDADE_DECISAO.referencia));
  L.push(`| ${idade} anos, ambição ${amb} | +${v(C.UCL).toFixed(2)} | +${v(C.UEL).toFixed(2)} | +${v(C.UECL).toFixed(2)} | ${Math.exp(v(C.UCL) / (fSal * DECISAO.salario)).toFixed(2)}× |`);
}
const ef = (g: string) => `${efeito[g][1]} de ${efeito[g][0]} (${pct(efeito[g][1], efeito[g][0])}%)`;
L.push('', `Os 5 melhores de cada clube da 1.ª divisão que, em Outubro, pediram para sair: perdeu a Europa ${ef('perdeu')}; manteve a Champions ${ef('manteve')}; ganhou a Europa ${ef('ganhou')}; sem mudança e sem Champions ${ef('sem')}.`);
L.push('', `Exemplos: ${exemplos.join('; ')}.`);

L.push('', '## 5. Casos: jovens de fora da Europa', '');
for (const r of REGIOES.filter((x) => !europeu(x) && x !== 'outra')) {
  const c = movs.filter((x) => x.rd === r && x.rp !== r && x.idade <= 21).sort((a, b) => b.pot - a.pot || a.j - b.j)[0];
  if (!c) continue;
  L.push(`- **${st.nomes[c.j]}** (${c.idade} anos, OVR ${c.ovr}, pot ${c.pot}): ${w.clubes[c.de].nome} (${c.rd}) → ${w.clubes[c.para].nome} (${c.rp}${c.ucl ? ', com Champions' : ''}), ${(c.fee / 1e6).toFixed(1)} M€, época ${c.epoca + 1}.`);
}

L.push('', '## 6. Benchmark', '');
const media = ms.reduce((a, b) => a + b, 0) / ms.length;
L.push(`Semana: média ${Math.round(media)} ms, máximo ${Math.round(Math.max(...ms))} ms (limite 2 000 ms; 5 000 com janela).`);
const saida = process.argv[4] ?? pastaRelatorio(process.cwd() + '/docs/relatorios/prompt18_blocoD_fluxos.md');
writeFileSync(saida, L.join('\n') + '\n');
console.log(L.join('\n'));
