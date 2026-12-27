// Exemplo de uma semana completa de um clube, do treino ao jogo, com a influência de cada membro do staff (Prompt 31).
// Uso: FUTCEO_FONTE=fm27 npx tsx scripts/staff-semana.ts <parte do nome do clube> → docs/relatorios/privado/staff_semana.md
// (nomes reais: a pasta está fora do git).
import { mkdirSync, writeFileSync } from 'node:fs';
import { mundo } from '../tests/helpers.ts';
import { Simulador } from '../src/engine/simulador.ts';
import { Rng } from '../src/core/rng.ts';
import { AREAS, EM_JOGO as J, EVOLUCAO_STAFF_JOGADORES as EVJ } from '../src/config/staffEfeitos.ts';
import { FASES_CT } from '../src/config/match2d/ct.ts';
import { IFM, type AtributoFM } from '../src/config/staffOvr.ts';
import { ctClube, efeitosClube, previsaoRegresso, ritmoTreino, textoRegresso } from '../src/staff/efeitos.ts';
import { NOME_FASE, PONTO_FRACO, faseStaff, nomeStaff, planoSemana, staff2D } from '../src/match/staffJogo.ts';
import { nivelArea, textoArea } from '../src/jogo/vistaImpacto.ts';
import { prepararLados, xgJogo } from '../src/match/rapido.ts';
const w = await mundo(), alvo = (process.argv[2] ?? 'Osasuna').toLowerCase(), c = w.clubes.findIndex((x, i) => w.liga[i] >= 0 && x.nome.toLowerCase().includes(alvo));
if (c < 0) throw new Error('Clube não encontrado.');
const sim = new Simulador(w); for (let k = 0; k < 12; k++) sim.simularSemana();
const st = w.jogadores!, dia = Math.max(...w.plantel[c].map((j) => st.ultimoJogo[j])) + 7, l = w.ligas[w.liga[c]].clubes, adv = l[(l.indexOf(c) + 3) % l.length];
const x = efeitosClube(w, c), t = w.motor!.treinadores[c], e = (a: AtributoFM) => x.e[IFM[a]], quem = (a: AtributoFM) => { const id = x.resp[IFM[a]]; return id ? nomeStaff(w, c, id) ?? '—' : 'ninguém (cargo vago)'; };
const linha = (a: AtributoFM) => `- **${AREAS[a].nome}** — ${quem(a)}: ${x.valor[IFM[a]].toFixed(1)}/20, ${nivelArea(e(a))} (efeito ${e(a).toFixed(2)}); ${textoArea(a, e(a))}`;
const pl = planoSemana(w, c, adv), [A] = prepararLados(w, c, adv, dia, Rng.de(1, 'semana')), s = A.staff!, d2 = staff2D(s, ctClube(w, c))!, pct = (v: number) => `${v >= 0 ? '+' : ''}${(100 * v).toFixed(1).replace('.', ',')}%`;
const lesao = w.plantel[c].find((j) => st.indisponivelAte[j] > dia), ct = ctClube(w, c)!;
const xg = [0, 0], sem = [0, 0], N = 300;
for (let k = 0; k < N; k++) { const [la, lb] = prepararLados(w, c, adv, dia, Rng.de(1, 'semana', k)), p = xgJogo(w, la, lb, false, Rng.de(2, 'x', k)); la.staff = null; const q = xgJogo(w, la, lb, false, Rng.de(2, 'x', k)); for (const n of [0, 1]) { xg[n] += p[n] / N; sem[n] += q[n] / N; } }
const o = `# Uma semana do ${w.clubes[c].nome} (${new Date(dia * 864e5).toISOString().slice(0, 10)}, contra ${w.clubes[adv].nome})

Relatório privado: tem nomes reais. Treinador principal: ${t.nome} (${t.perfil}).

## Dia a seguir ao jogo: recuperação e lesionados
${(['fisico', 'ciencia', 'fisioterapia'] as AtributoFM[]).map(linha).join('\n')}
${lesao !== undefined ? `- Exemplo: ${st.nomes[lesao]} está lesionado; previsão ${textoRegresso(previsaoRegresso(w, lesao, dia))}.` : '- Sem lesionados nesta semana.'}

## Início da semana: treino e evolução
Ritmo de evolução do plantel com este staff: ${pct(ritmoTreino(x, false, false))} (guarda-redes ${pct(ritmoTreino(x, true, false))}, jovens ${pct(ritmoTreino(x, false, true))}); tecto ±${100 * EVJ.ritmo}%.
${(['ataque', 'defesa', 'posse', 'tecnico', 'tactico', 'guarda_redes', 'jovens'] as AtributoFM[]).map(linha).join('\n')}

## Meio da semana: plano para o adversário
- Mais horas para **${NOME_FASE[pl.foco]}**.
${linha('analise_dados')}
- Aponta para ${PONTO_FRACO[s.analise.fase] ?? NOME_FASE[s.analise.fase]}: **${s.analise.certa ? 'acertou' : 'falhou'}** (${s.analise.certa ? `até ${pct(J.analise.ganho)} nessa fase` : 'sem ganho'}).
${linha('conhecimento_tactico')}

| Fase | Saber do treinador (1–20) | Preparação (0–100) | Efeito no jogo |
|---|---|---|---|
${FASES_CT.map((f) => `| ${NOME_FASE[f]} | ${ct[f]} | ${Math.round(s.prep[f])} | ${pct(faseStaff(s)[f] ?? 0)} |`).join('\n')}

## Véspera: bolas paradas, onze e palestra
${(['bolas_paradas', 'motivacao', 'gestao', 'autoridade'] as AtributoFM[]).map(linha).join('\n')}
- Palestra: tom ${s.palestra.certa ? 'certo' : 'errado'} (${pct(s.palestra.efeito)} na força).

## Jogo
${(['determinacao', 'adaptabilidade'] as AtributoFM[]).map(linha).join('\n')}
- Intervalo: corrige ${NOME_FASE[d2.correccao.fase]} (${pct(d2.correccao.mais)}); revê a táctica ${Math.abs(d2.revisao).toFixed(0)} min ${d2.revisao <= 0 ? 'mais cedo' : 'mais tarde'}; desgaste ${pct(d2.desgaste - 1)}; defesas ${pct(d2.defesas)}; penáltis ${pct(d2.penalti)}; cartões ${pct(d2.cartoes - 1)}.
- Somado: força do ataque ${pct(s.atq)}, da defesa ${pct(s.def)}; golos esperados em média ${xg[0].toFixed(2)}–${xg[1].toFixed(2)} (sem o nosso staff: ${sem[0].toFixed(2)}–${sem[1].toFixed(2)}).

## Todos os dias: olheiros, conversas e mercado
${(['avaliar_capacidade', 'avaliar_potencial', 'negociacao', 'avaliar_staff'] as AtributoFM[]).map(linha).join('\n')}
`;
mkdirSync('docs/relatorios/privado', { recursive: true }); writeFileSync('docs/relatorios/privado/staff_semana.md', o); console.log(o);
